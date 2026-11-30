from pathlib import Path
import base64
import io
import logging
import os
import re
import time
from urllib.parse import quote

import qrcode
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.responses import JSONResponse, Response
from qrcode.image.svg import SvgImage
try:
    from qr_service.pdf_generator import generate_shop_qr_pdf
except ImportError:
    from pdf_generator import generate_shop_qr_pdf

app = FastAPI(title='TastyTeasy QR Service')
logger = logging.getLogger(__name__)
IS_PRODUCTION = os.getenv('APP_ENV', 'development').lower() == 'production'
GENERAL_RATE_LIMIT = int(os.getenv('GENERAL_API_RATE_LIMIT', '60'))
if GENERAL_RATE_LIMIT < 1:
    raise RuntimeError('GENERAL_API_RATE_LIMIT must be a positive integer.')
configured_origins = os.getenv('CORS_ORIGINS', '')
allowed_origins = [origin.strip().rstrip('/') for origin in configured_origins.split(',') if origin.strip()]
if not allowed_origins and not IS_PRODUCTION:
    allowed_origins = ['http://localhost:5173', 'http://127.0.0.1:5173']
if IS_PRODUCTION and not allowed_origins:
    raise RuntimeError('CORS_ORIGINS must contain the production website origin.')
if '*' in allowed_origins:
    raise RuntimeError('CORS_ORIGINS must list explicit origins.')
app.add_middleware(CORSMiddleware, allow_origins=allowed_origins, allow_methods=['GET', 'POST'], allow_headers=['Content-Type'])
DATA_DIR = Path(__file__).parent / 'generated'
DATA_DIR.mkdir(exist_ok=True)
PUBLIC_APP_URL = os.getenv('PUBLIC_APP_URL', 'http://localhost:5173')
SERVICE_URL = os.getenv('QR_SERVICE_URL', 'http://localhost:8000')
scan_counts = {}
rate_windows = {}
redis_client = None
redis_module = None
try:
    import redis
    redis_module = redis
    redis_url = os.getenv('REDIS_URL')
    if redis_url:
        redis_client = redis.from_url(redis_url, decode_responses=True)
except ImportError:
    redis_client = None


RATE_LIMIT_SCRIPT = """
local now = tonumber(ARGV[1])
local cutoff = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', cutoff)
if redis.call('ZCARD', KEYS[1]) >= limit then
    return 0
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('EXPIRE', KEYS[1], 61)
return 1
"""


def allow_request(key: str, limit: int) -> bool:
    if redis_client:
        now = time.time()
        try:
            return bool(redis_client.eval(
                RATE_LIMIT_SCRIPT,
                1,
                f'ratelimit:qr:{key}',
                now,
                now - 60,
                limit,
                f'{now}:{time.time_ns()}',
            ))
        except redis_module.exceptions.RedisError as error:
            logger.error('Shared QR rate limiter unavailable; refusing request.', exc_info=error)
            raise HTTPException(status_code=503, detail='Request protection is temporarily unavailable.') from error
    if IS_PRODUCTION:
        logger.critical('Production QR rate limiting requires Redis.')
        raise HTTPException(status_code=503, detail='Request protection is temporarily unavailable.')
    now = time.time()
    window = now - 60
    entries = [stamp for stamp in rate_windows.get(key, []) if stamp > window]
    if len(entries) >= limit:
        rate_windows[key] = entries
        return False
    rate_windows[key] = entries + [now]
    return True


if IS_PRODUCTION:
    if redis_module is None or redis_client is None:
        raise RuntimeError('Redis is required for production QR rate limiting.')

    @app.on_event('startup')
    def verify_production_redis():
        try:
            redis_client.ping()
        except redis_module.exceptions.RedisError as error:
            logger.critical('Redis is unavailable; refusing to start production QR service.', exc_info=error)
            raise RuntimeError('Redis is required for production QR rate limiting and must be reachable.') from error


@app.middleware('http')
async def rate_limit(request: Request, call_next):
    path = request.url.path
    if path.startswith('/qr-pdf/') or path.startswith('/qr-data/'):
        limit, bucket = 10, 'resource-heavy'
    elif path.startswith('/qr/'):
        limit, bucket = 20, 'qr'
    else:
        limit, bucket = GENERAL_RATE_LIMIT, 'general'
    client_ip = request.client.host if request.client else 'unknown'
    key = f'{client_ip}:{bucket}'
    if not allow_request(key, limit):
        return JSONResponse({'detail': 'Rate limit exceeded'}, status_code=429, headers={'Retry-After': '60'})
    return await call_next(request)


@app.get('/healthz')
def healthz():
    redis_ok = True
    if redis_client:
        try:
            redis_client.ping()
        except redis_module.exceptions.RedisError as error:
            logger.error('Redis health check failed.', exc_info=error)
            redis_ok = False
    if not redis_ok:
        return JSONResponse({'status': 'degraded', 'redis': False}, status_code=503)
    return {'status': 'ok', 'redis': True}


def review_target(shop_email: str) -> str:
    return f'{PUBLIC_APP_URL}/#/social?shop={quote(shop_email)}'


def qr_target(shop_email: str) -> str:
    return f'{SERVICE_URL}/scan/{quote(shop_email)}'


def qr_path(shop_email: str) -> Path:
    safe_identifier = re.sub(r'[^A-Za-z0-9_-]+', '_', shop_email).strip('_') or 'shop'
    return DATA_DIR / f'{safe_identifier}.png'


def qr_payload(shop_email: str, image_format: str = 'png') -> tuple[bytes, str]:
    factory = SvgImage if image_format == 'svg' else None
    image = qrcode.make(qr_target(shop_email), image_factory=factory) if factory else qrcode.make(qr_target(shop_email))
    output = io.BytesIO()
    image.save(output)
    content_type = 'image/svg+xml' if image_format == 'svg' else 'image/png'
    return output.getvalue(), content_type


@app.get('/qr/{shop_email:path}')
def shop_qr(shop_email: str, format: str = 'png'):
    if format == 'svg':
        payload, content_type = qr_payload(shop_email, 'svg')
        return Response(payload, media_type=content_type, headers={'Content-Disposition': 'inline; filename="shop-review-qr.svg"'})
    path = qr_path(shop_email)
    if not path.exists():
        payload, _ = qr_payload(shop_email, 'png')
        path.write_bytes(payload)
    return FileResponse(path, media_type='image/png', headers={'Content-Disposition': 'inline; filename="shop-review-qr.png"'})


@app.get('/qr-data/{shop_email:path}')
def shop_qr_data(shop_email: str, format: str = 'svg'):
    payload, content_type = qr_payload(shop_email, 'svg' if format == 'svg' else 'png')
    encoded = base64.b64encode(payload).decode('ascii')
    return {'shop_email': shop_email, 'format': format, 'content_type': content_type, 'data_url': f'data:{content_type};base64,{encoded}'}


@app.get('/qr-pdf/{shop_email:path}')
def shop_qr_pdf(shop_email: str, shop_name: str = ''):
    target = review_target(shop_email)
    pdf_bytes = generate_shop_qr_pdf(shop_name=shop_name, shop_email=shop_email, qr_target_url=target)
    safe_name = re.sub(r'[^A-Za-z0-9_-]+', '_', shop_email).strip('_')
    filename = f"shop-qr-{safe_name}.pdf"
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )


@app.get('/scan/{shop_email:path}')
def record_scan(shop_email: str):
    scan_counts[shop_email] = scan_counts.get(shop_email, 0) + 1
    return RedirectResponse(review_target(shop_email), status_code=307)


@app.get('/analytics/{shop_email:path}')
def scan_analytics(shop_email: str):
    return {'shop_email': shop_email, 'total_scans': scan_counts.get(shop_email, 0)}


class ShopRegistration(BaseModel):
    shop_email: str


@app.post('/shops')
def register_shop(payload: ShopRegistration):
    path = qr_path(payload.shop_email)
    if not path.exists():
        qrcode.make(qr_target(payload.shop_email)).save(path, format='PNG')
    return {'shop_email': payload.shop_email, 'qr_png': f'/qr/{quote(payload.shop_email)}', 'qr_svg': f'/qr/{quote(payload.shop_email)}?format=svg'}


@app.post('/api/shops/{shop_id}/rebuild-qr')
def rebuild_qr(shop_id: str):
    path = qr_path(shop_id)
    qrcode.make(qr_target(shop_id)).save(path, format='PNG')
    return {'shop_id': shop_id, 'qr_png': f'/qr/{quote(shop_id)}', 'qr_svg': f'/qr/{quote(shop_id)}?format=svg'}
