import asyncio
import base64
import html
import io
import logging
import os
import re
import socket
import time
import uuid
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote, urlsplit

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import redis
except ImportError:
    redis = None
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from starlette.concurrency import run_in_threadpool
from starlette.types import ASGIApp, Message, Receive, Scope, Send

if __package__:
    from api_service import field_crypto, private_media
    from api_service.account_review import (
        approved_identity,
        database_connection,
        router as account_review_router,
        verified_identity,
    )
    from api_service.community_moderation import router as community_moderation_router
    from api_service.log_redaction import install_log_redaction
    from api_service.menu_ocr import parse_menu_document_or_text
    from api_service.request_audit import write_request_audit_record
else:
    import field_crypto
    import private_media
    from account_review import (
        approved_identity,
        database_connection,
        router as account_review_router,
        verified_identity,
    )
    from community_moderation import router as community_moderation_router
    from log_redaction import install_log_redaction
    from menu_ocr import parse_menu_document_or_text
    from request_audit import write_request_audit_record

install_log_redaction()

MAX_UPLOAD_BYTES = int(os.getenv('MAX_UPLOAD_BYTES', str(5 * 1024 * 1024)))
GENERAL_API_RATE_LIMIT = int(os.getenv('GENERAL_API_RATE_LIMIT', '60'))
REQUEST_AUDIT_LOGGING = os.getenv('REQUEST_AUDIT_LOGGING', 'false').strip().lower()
IS_PRODUCTION = os.getenv('APP_ENV', '').strip().lower() == 'production'
# Enable Connect automatically on Vercel (uses HTTP polling fallback since Vercel lacks WebSockets).
CONNECT_ENABLED = os.getenv(
    'CONNECT_ENABLED',
    'true' if os.getenv('VERCEL', '').strip() == '1' else 'false',
).strip().lower() == 'true'
logger = logging.getLogger(__name__)
if GENERAL_API_RATE_LIMIT < 1:
    raise RuntimeError('GENERAL_API_RATE_LIMIT must be a positive integer.')
if REQUEST_AUDIT_LOGGING not in {'true', 'false'}:
    raise RuntimeError('REQUEST_AUDIT_LOGGING must be true or false.')

# Fail fast when DATA_ENCRYPTION_KEY is missing/malformed (mandatory in production).
field_crypto.check_configuration()


class RequestBodySizeLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope['type'] != 'http':
            await self.app(scope, receive, send)
            return

        request_headers = dict(scope.get('headers', []))

        async def send_with_security_headers(message: Message) -> None:
            if message['type'] == 'http.response.start':
                headers = dict(message.get('headers', []))
                for name, value in SECURITY_HEADERS.items():
                    headers.setdefault(name.lower().encode(), value.encode())
                origin = request_headers.get(b'origin', b'').decode('latin-1')
                if origin in allowed_origins:
                    headers.setdefault(b'access-control-allow-origin', origin.encode())
                    headers.setdefault(b'access-control-allow-credentials', b'true')
                    vary = headers.get(b'vary', b'')
                    if b'origin' not in vary.lower():
                        headers[b'vary'] = b', '.join(part for part in (vary, b'Origin') if part)
                message['headers'] = list(headers.items())
            await send(message)

        is_upload = scope.get('path', '').startswith('/api/upload-image')
        max_body_bytes = MAX_UPLOAD_BYTES * 2 if is_upload else 1_048_576
        detail = 'Image is too large.' if is_upload else 'Request body is too large.'
        content_length = dict(scope.get('headers', [])).get(b'content-length')
        if content_length is not None:
            try:
                declared_bytes = int(content_length)
            except ValueError:
                response = JSONResponse({'detail': 'Invalid Content-Length header.'}, status_code=400)
                await response(scope, receive, send_with_security_headers)
                return
            if declared_bytes > max_body_bytes:
                response = JSONResponse({'detail': detail}, status_code=413, headers=SECURITY_HEADERS)
                await response(scope, receive, send_with_security_headers)
                return

        received_bytes = 0

        async def limited_receive() -> Message:
            nonlocal received_bytes
            message = await receive()
            if message['type'] == 'http.request':
                received_bytes += len(message.get('body', b''))
                if received_bytes > max_body_bytes:
                    raise HTTPException(status_code=413, detail=detail)
            return message

        await self.app(scope, limited_receive, send_with_security_headers)


RATE_LIMIT_SCRIPT = """
local now = tonumber(ARGV[1])
local cutoff = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', cutoff)
if redis.call('ZCARD', KEYS[1]) >= limit then
    return 0
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('EXPIRE', KEYS[1], tonumber(ARGV[5]))
return 1
"""

app = FastAPI(
    title='TastyTeasy API',
    docs_url=None if IS_PRODUCTION else '/docs',
    redoc_url=None if IS_PRODUCTION else '/redoc',
    openapi_url=None if IS_PRODUCTION else '/openapi.json',
)
IS_VERCEL = os.getenv('VERCEL', '').strip() == '1'
configured_origins = os.getenv('CORS_ORIGINS')
if configured_origins:
    allowed_origins = [origin.strip().rstrip('/') for origin in configured_origins.split(',') if origin.strip()]
elif IS_VERCEL:
    vercel_hosts = [
        os.getenv('VERCEL_PROJECT_PRODUCTION_URL', '').strip(),
        os.getenv('VERCEL_BRANCH_URL', '').strip(),
        os.getenv('VERCEL_URL', '').strip(),
    ]
    allowed_origins = [f'https://{host}' for host in dict.fromkeys(h for h in vercel_hosts if h)]
elif IS_PRODUCTION:
    allowed_origins = []
else:
    allowed_origins = ['http://localhost:5173', 'http://127.0.0.1:5173']

if not IS_PRODUCTION:
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith('127.'):
                lan_origin = f'http://{ip}:5173'
                if lan_origin not in allowed_origins:
                    allowed_origins.append(lan_origin)
    except OSError:
        pass
if '*' in allowed_origins:
    raise RuntimeError('CORS_ORIGINS must list explicit origins when credentialed requests are enabled.')
for origin in allowed_origins:
    parsed_origin = urlsplit(origin)
    if (
        parsed_origin.scheme not in ({'https'} if IS_PRODUCTION else {'http', 'https'})
        or not parsed_origin.hostname
        or parsed_origin.username
        or parsed_origin.password
        or parsed_origin.path
        or parsed_origin.query
        or parsed_origin.fragment
    ):
        raise RuntimeError(f'CORS origin is invalid or insecure for this environment: {origin}')
if IS_PRODUCTION and not allowed_origins:
    raise RuntimeError('CORS_ORIGINS must contain the production website origin.')
if IS_PRODUCTION:
    if not os.getenv('JWT_SECRET'):
        raise RuntimeError('JWT_SECRET must be configured in production.')
    if not os.getenv('REDIS_URL'):
        raise RuntimeError('REDIS_URL is required in production for shared rate limiting.')
    if redis is None:
        raise RuntimeError('The Redis dependency is required in production.')
    redis_url = urlsplit(os.environ['REDIS_URL'])
    is_render_private_redis = (
        os.getenv('RENDER', '').strip().lower() == 'true'
        and redis_url.scheme == 'redis'
        and (redis_url.hostname or '').startswith('red-')
    )
    if not is_render_private_redis:
        if not redis_url.password and not redis_url.username:
            raise RuntimeError('REDIS_URL must use Redis authentication in production.')
        redis_password = redis_url.password or ''
        if len(redis_password) < 32 or 'replace_with' in redis_password.casefold():
            raise RuntimeError('REDIS_PASSWORD must be a generated secret of at least 32 characters.')
    postgres_url_password = urlsplit(os.getenv('DATABASE_URL', '')).password or ''
    postgres_password = os.getenv('PGPASSWORD') or os.getenv('POSTGRES_PASSWORD') or postgres_url_password
    if len(postgres_password) < 32 or 'replace_with' in postgres_password.casefold():
        raise RuntimeError('PostgreSQL password must be a generated secret of at least 32 characters.')
app.state.allowed_origins = frozenset(allowed_origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allow_headers=['Content-Type', 'X-Requested-With'],
)
app.add_middleware(RequestBodySizeLimitMiddleware)


@app.middleware('http')
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault('X-Content-Type-Options', 'nosniff')
    response.headers.setdefault('X-Frame-Options', 'DENY')
    response.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
    if request.url.path.startswith('/api/'):
        response.headers.setdefault('Cache-Control', 'no-store')
    return response
windows: dict[str, list[float]] = defaultdict(list)
redis_client = redis.from_url(os.environ['REDIS_URL'], decode_responses=True) if redis and os.getenv('REDIS_URL') else None

# Only PUBLIC images are mounted. Verification evidence lives in private_uploads/ (outside this
# mount, encrypted at rest) and is served solely by the authenticated /api/admin/verifications route.
PUBLIC_UPLOAD_ROOT = Path(
    os.getenv("PUBLIC_UPLOAD_DIR", "/tmp/uploads" if os.getenv("VERCEL", "").strip() == "1" else "uploads")
)
UPLOAD_DIR = PUBLIC_UPLOAD_ROOT / "images"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads/images", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.include_router(account_review_router)
app.include_router(community_moderation_router)

if CONNECT_ENABLED:
    if __package__:
        from api_service.connect_service import router as connect_router
    else:
        from connect_service import router as connect_router
    app.include_router(connect_router)

if REQUEST_AUDIT_LOGGING == 'true':
    from psycopg import Error as PsycopgError

    @app.middleware('http')
    async def request_audit_log(request: Request, call_next):
        response = await call_next(request)
        if request.url.path not in {'/healthz', '/readyz'}:
            try:
                await run_in_threadpool(write_request_audit_record, request, response)
            except (PsycopgError, RuntimeError) as error:
                logger.error('Request audit record could not be stored.', exc_info=error)
        return response


if IS_PRODUCTION:
    if __package__:
        from api_service.auth_core import session_secret
    else:
        from auth_core import session_secret

    session_secret()

    @app.on_event('startup')
    def verify_production_redis():
        try:
            redis_client.ping()
        except redis.exceptions.RedisError as error:
            logger.critical('Redis is unavailable; refusing to start production API.', exc_info=error)
            raise RuntimeError('Redis is required for production rate limiting and must be reachable.') from error

        if __package__:
            from api_service.db_adapter import init_postgres_schema
        else:
            from db_adapter import init_postgres_schema
        init_postgres_schema()


def allow_request(key: str, limit: int) -> bool:
    if redis_client:
        bucket = f'ratelimit:{key}'
        now = time.time()
        try:
            return bool(redis_client.eval(
                RATE_LIMIT_SCRIPT,
                1,
                bucket,
                now,
                now - 60,
                limit,
                f'{now}:{time.time_ns()}',
                61,
            ))
        except redis.exceptions.RedisError as error:
            logger.error('Shared rate limiter unavailable; refusing request.', exc_info=error)
            raise HTTPException(status_code=503, detail='Request protection is temporarily unavailable.') from error
    cutoff = time.time() - 60
    windows[key] = [stamp for stamp in windows[key] if stamp > cutoff]
    if len(windows[key]) >= limit:
        return False
    windows[key].append(time.time())
    return True


app.state.allow_request = allow_request


SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    'Cache-Control': 'no-store',
    **({'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload'} if IS_PRODUCTION else {}),
    'Cross-Origin-Resource-Policy': 'same-site',
    'Cross-Origin-Opener-Policy': 'same-origin',
    # Fonts and images are self-hosted now: no third-party origins are needed.
    'Content-Security-Policy': (
        "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; "
        "form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'"
    ),
}


def client_ip(request: Request) -> str:
    # Behind Caddy, uvicorn --proxy-headers resolves request.client.host.
    # On Vercel serverless, read the client address from X-Forwarded-For.
    if IS_VERCEL:
        forwarded = request.headers.get('x-forwarded-for', '')
        if forwarded:
            first_ip = forwarded.split(',')[0].strip()
            if first_ip:
                return first_ip
    return request.client.host if request.client else 'unknown'


@app.middleware('http')
async def request_limits(request: Request, call_next):
    path = request.url.path
    if (
        path.startswith('/api/')
        and request.method in {'POST', 'PUT', 'PATCH', 'DELETE'}
        and request.headers.get('origin') not in allowed_origins
    ):
        return JSONResponse(
            {'detail': 'Request origin is not allowed.'},
            status_code=403,
            headers=SECURITY_HEADERS,
        )
    is_authentication = path in {'/api/auth/login', '/api/auth/register'}
    is_resource_heavy = path.startswith('/api/qr-pdf/') or path == '/api/menu-ocr'
    if is_authentication:
        limit = 5
        bucket = 'authentication'
    elif is_resource_heavy:
        limit = 10
        bucket = 'resource-heavy'
    elif path.startswith('/api/reviews'):
        limit = 5
        bucket = 'reviews'
    elif path.startswith('/api/upload-image'):
        limit = 20
        bucket = 'upload'
    elif path.startswith('/api/auth/mfa') or path.startswith('/api/accounts/me/deletion-request'):
        limit = 10
        bucket = 'sensitive-account'
    elif path.startswith('/api/connect/http/'):
        limit = 180
        bucket = 'connect-http'
    else:
        limit = GENERAL_API_RATE_LIMIT
        bucket = 'general'
    if not allow_request(f'{client_ip(request)}:{bucket}', limit):
        return JSONResponse({'detail': 'Rate limit exceeded'}, status_code=429, headers={'Retry-After': '60', **SECURITY_HEADERS})
    response = await call_next(request)
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    return response


@app.get('/healthz')
def healthz():
    return {'status': 'ok'}


@app.get('/readyz')
def readyz():
    with database_connection() as conn:
        conn.execute('SELECT 1')
        if IS_PRODUCTION:
            conn.execute('SELECT id FROM app_sessions LIMIT 0')
            legacy_moderator = conn.execute(
                "SELECT id FROM app_users WHERE role = 'Dev' AND is_verified IS NOT TRUE LIMIT 1"
            ).fetchone()
            if legacy_moderator:
                logger.critical('Unverified legacy moderator accounts remain; apply migration 003.')
                raise HTTPException(
                    status_code=503,
                    detail='Production account-security migration is required.',
                )
    if redis_client:
        redis_client.ping()
    return {'status': 'ready'}


def current_session(identity: dict = Depends(verified_identity)):
    # Authenticated user session via self-hosted JWT / cookie.
    return identity


def sanitize(value: str, max_length: int = 5000) -> str:
    return html.escape(value.strip())[:max_length]


MAX_IMAGE_SIDE = 4096
ALLOWED_IMAGE_FORMATS = private_media.ALLOWED_FORMATS  # photos only: no SVG/GIF/other
UPLOAD_CATEGORIES = {
    'general', 'post', 'avatar', 'shop_cover', 'food', 'product', 'service',
} | private_media.PRIVATE_CATEGORIES


class ImageUploadBase64Payload(BaseModel):
    model_config = ConfigDict(extra='forbid')

    image_base64: str = Field(max_length=int(MAX_UPLOAD_BYTES * 4 / 3) + 1024)
    category: str = Field(default='general', pattern=r'^[a-z_]{1,32}$')
    filename: str | None = Field(default=None, max_length=200)


@app.post("/api/upload-image")
def upload_image_base64(payload: ImageUploadBase64Payload, identity: dict = Depends(verified_identity)):
    if payload.category not in UPLOAD_CATEGORIES:
        return JSONResponse({'detail': 'Unknown upload category.'}, status_code=422)
    is_private = payload.category in private_media.PRIVATE_CATEGORIES
    # Pending owners must be able to upload their verification evidence; every PUBLIC upload
    # requires an approved, active account (enforced here, not just in the UI).
    if not is_private and (identity.get('approval_status') != 'approved' or identity.get('account_status', 'active') != 'active'):
        return JSONResponse({'detail': 'Your account must be approved before you can upload public images.'}, status_code=403)
    if not allow_request(f'upload-user:{identity["sub"]}', 20):
        return JSONResponse({'detail': 'Upload limit reached. Try again in a minute.'}, status_code=429, headers={'Retry-After': '60'})

    raw_data = payload.image_base64
    if raw_data.startswith('data:'):
        _, separator, raw_data = raw_data.partition(';base64,')
        if not separator:
            return JSONResponse({'detail': 'Unsupported image encoding.'}, status_code=400)
    try:
        image_bytes = base64.b64decode(raw_data, validate=True)
    except ValueError:
        return JSONResponse({'detail': 'Invalid image data.'}, status_code=400)
    if not image_bytes:
        return JSONResponse({'detail': 'Invalid image data.'}, status_code=400)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        return JSONResponse({'detail': f'Image must be {MAX_UPLOAD_BYTES // (1024 * 1024)} MB or smaller.'}, status_code=413)

    if is_private:
        try:
            with database_connection() as conn:
                stored = private_media.store_private_image(conn, identity['id'], payload.category, image_bytes)
                conn.commit()
        except private_media.InvalidImage as error:
            status = 415 if 'Only JPEG' in str(error) else 400
            return JSONResponse({'detail': str(error)}, status_code=status)
        return {'status': 'success', **stored, 'private': True}

    try:
        clean_bytes, image_format = private_media.sanitize_image(image_bytes)
    except private_media.InvalidImage as error:
        status = 415 if 'Only JPEG' in str(error) else 400
        return JSONResponse({'detail': str(error)}, status_code=status)

    file_id = str(uuid.uuid4())
    filename = f"{file_id}.{ALLOWED_IMAGE_FORMATS[image_format]}"
    url = f"/uploads/images/{filename}"
    (UPLOAD_DIR / filename).write_bytes(clean_bytes)
    with database_connection() as conn:
        conn.execute(
            """INSERT INTO uploaded_images
                   (id, user_id, image_url, filename, mime_type, size_bytes, category, is_private)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
            (file_id, identity['id'], url, filename, private_media.MIME[image_format],
             len(clean_bytes), payload.category, False),
        )
        conn.commit()
    return {
        "status": "success",
        "id": file_id,
        "url": url,
        "filename": filename,
        "category": payload.category,
        "size_bytes": len(clean_bytes),
        "private": False,
    }


class ReviewPayload(BaseModel):
    model_config = ConfigDict(extra='forbid')

    rating: int = Field(default=1, ge=1, le=5)
    comment: str = Field(default='', max_length=2000)


@app.post('/api/reviews')
def submit_review(payload: ReviewPayload, session=Depends(approved_identity)):
    return {'status': 'PENDING_VERIFICATION', 'comment': sanitize(payload.comment), 'rating': payload.rating}


class ShopVerificationPayload(BaseModel):
    model_config = ConfigDict(extra='forbid')

    shop_id: str = Field(max_length=200)
    offering_types: list[str] = Field(min_length=1, max_length=3)
    social_media_link: HttpUrl
    verification_images: list[str] = Field(default_factory=list, max_length=10)
    business_intro: str = Field(min_length=1, max_length=5000)


@app.post('/api/shop-verifications')
def submit_shop_verification(payload: ShopVerificationPayload, session=Depends(current_session)):
    # Pending owners submit this to GET approved, so it uses the plain verified identity.
    if session.get('role') != 'Owner':
        return JSONResponse({'detail': 'Only shop owner accounts can submit verification.'}, status_code=403)
    allowed_types = {'Food', 'Products', 'Services'}
    if not set(payload.offering_types).issubset(allowed_types):
        return JSONResponse({'detail': 'Unsupported offering type'}, status_code=422)
    # Evidence must be references to files this owner uploaded to the private store.
    for ref in payload.verification_images:
        match = private_media.PRIVATE_URL_RE.match(ref)
        if not match:
            return JSONResponse({'detail': 'Evidence must be uploaded through the secure upload.'}, status_code=422)
        with database_connection() as conn:
            owned = conn.execute(
                "SELECT 1 FROM uploaded_images WHERE id = %s AND user_id = %s AND is_private = %s",
                (match.group(1), session['id'], True),
            ).fetchone()
        if not owned:
            return JSONResponse({'detail': 'Evidence file not found.'}, status_code=422)
    return {
        'shop_id': sanitize(payload.shop_id, 200),
        'offering_types': payload.offering_types,
        'social_media_link': str(payload.social_media_link),
        'verification_images': payload.verification_images,
        'business_intro': sanitize(payload.business_intro),
        'status': 'Submitted'
    }


# ─── SHOP QR CODE & PRINTABLE PDF GENERATION ENDPOINTS ───
# Shops are addressed by their public share_slug; owner e-mail addresses are never used in URLs.
_vercel_prod_host = os.getenv('VERCEL_PROJECT_PRODUCTION_URL', '').strip()
_default_public_url = f'https://{_vercel_prod_host}' if (IS_VERCEL and _vercel_prod_host) else 'http://localhost:5173'
PUBLIC_APP_URL = os.getenv('PUBLIC_APP_URL', _default_public_url).rstrip('/')
SLUG_RE = re.compile(r'^[a-z0-9][a-z0-9._-]{1,78}[a-z0-9]$')


def get_qr_target(slug: str) -> str:
    return f"{PUBLIC_APP_URL}/#/shop/{quote(slug, safe='')}"


def _shop_for_slug(slug: str) -> dict:
    slug = slug.strip().lower()
    if not SLUG_RE.match(slug):
        raise HTTPException(status_code=404, detail='Shop not found.')
    with database_connection() as conn:
        row = conn.execute(
            """SELECT s.share_slug, s.name, s.owner_id
                 FROM shops s JOIN app_users u ON u.id = s.owner_id
                WHERE s.share_slug = %s AND u.approval_status = 'approved' AND u.account_status = 'active'""",
            (slug,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail='Shop not found.')
    return dict(row)


@app.get('/api/qr/{slug}')
def api_shop_qr(slug: str):
    import qrcode
    shop = _shop_for_slug(slug)
    image = qrcode.make(get_qr_target(shop['share_slug']))
    buf = io.BytesIO()
    image.save(buf, format='PNG')
    return Response(content=buf.getvalue(), media_type='image/png', headers={'Content-Disposition': 'inline; filename="shop-qr.png"'})


@app.get('/api/qr-pdf/{slug}')
def api_shop_qr_pdf(slug: str, identity: dict = Depends(approved_identity)):
    try:
        from qr_service.pdf_generator import generate_shop_qr_pdf
    except ImportError:
        try:
            from pdf_generator import generate_shop_qr_pdf
        except ImportError:
            generate_shop_qr_pdf = None
    if not generate_shop_qr_pdf:
        return JSONResponse({'detail': 'PDF generator unavailable'}, status_code=500)
    shop = _shop_for_slug(slug)
    if identity['role'] != 'Dev' and str(shop['owner_id']) != str(identity['id']):
        raise HTTPException(status_code=404, detail='Shop not found.')
    target = get_qr_target(shop['share_slug'])
    pdf_bytes = generate_shop_qr_pdf(shop_name=shop['name'][:120], shop_email='', qr_target_url=target)
    filename = f"shop-qr-{shop['share_slug']}.pdf"
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )


class MenuOCRPayload(BaseModel):
    model_config = ConfigDict(extra='forbid')

    image_base64: str | None = Field(default=None, max_length=10)  # image OCR is not implemented; text only
    raw_text: str | None = Field(default=None, max_length=20_000)
    merchant_name: str = Field(default="My Restaurant", max_length=120)


@app.post("/api/menu-ocr")
def api_menu_ocr(payload: MenuOCRPayload, identity: dict = Depends(approved_identity)):
    """
    Vision OCR and Data Structuring Assistant endpoint for merchants.
    Parses menu text / document into categories, items, prices, variations,
    dietary labels, and confidence check flags. Requires an approved account.
    """
    if identity['role'] not in {'Owner', 'Dev'}:
        raise HTTPException(status_code=403, detail='Only shop owners can use menu import.')
    text_content = payload.raw_text or ""
    return parse_menu_document_or_text(text_content, merchant_name=payload.merchant_name)
