"""Lightweight Vercel Serverless Function entrypoint dedicated solely to Connect Hub (/api/connect/*).

Avoids importing auth, moderation, OCR, PDF, or image-processing modules when Connect is in use.
"""
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api_service.connect_service import router as connect_router

app = FastAPI(title="Croftu Connect API", docs_url=None, redoc_url=None, openapi_url=None)

IS_VERCEL = os.getenv("VERCEL", "").strip() == "1"
configured_origins = os.getenv("CORS_ORIGINS")
if configured_origins:
    allowed_origins = [origin.strip().rstrip("/") for origin in configured_origins.split(",") if origin.strip()]
elif IS_VERCEL:
    vercel_hosts = [
        os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "").strip(),
        os.getenv("VERCEL_BRANCH_URL", "").strip(),
        os.getenv("VERCEL_URL", "").strip(),
    ]
    allowed_origins = [f"https://{host}" for host in dict.fromkeys(h for h in vercel_hosts if h)]
else:
    allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.state.allowed_origins = frozenset(allowed_origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)
app.include_router(connect_router)
