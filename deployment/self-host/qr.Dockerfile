FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY qr_service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --uid 10002 --no-create-home qruser \
    && mkdir -p /app/generated \
    && chown -R qruser:qruser /app
COPY --chown=qruser:qruser qr_service/main.py ./main.py
COPY --chown=qruser:qruser qr_service/pdf_generator.py ./pdf_generator.py
USER 10002:10002
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips=172.16.0.0/12,10.0.0.0/8,192.168.0.0/16", "--timeout-keep-alive", "5", "--timeout-graceful-shutdown", "20"]
