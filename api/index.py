"""Vercel Serverless Function entrypoint for the TastyTeasy FastAPI backend."""

from api_service.main import app

__all__ = ["app"]
