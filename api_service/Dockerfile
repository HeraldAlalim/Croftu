FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY api_service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --uid 10001 --no-create-home appuser
COPY api_service/main.py ./main.py
COPY api_service/auth_core.py ./auth_core.py
COPY api_service/account_review.py ./account_review.py
COPY api_service/account_schemas.py ./account_schemas.py
COPY api_service/community_moderation.py ./community_moderation.py
COPY api_service/connect_service.py ./connect_service.py
COPY api_service/field_crypto.py ./field_crypto.py
COPY api_service/log_redaction.py ./log_redaction.py
COPY api_service/menu_ocr.py ./menu_ocr.py
COPY api_service/private_media.py ./private_media.py
COPY api_service/request_audit.py ./request_audit.py
COPY api_service/db_adapter.py ./db_adapter.py
COPY qr_service/pdf_generator.py ./pdf_generator.py
RUN mkdir -p /app/uploads/images /app/private_uploads && chown -R appuser /app/uploads /app/private_uploads
USER appuser
EXPOSE 8000
# --proxy-headers lets rate limiting see the real client IP forwarded by Caddy.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips=172.16.0.0/12,10.0.0.0/8,192.168.0.0/16", "--timeout-keep-alive", "5", "--timeout-graceful-shutdown", "20", "--ws-max-size", "65536", "--ws-max-queue", "16"]
