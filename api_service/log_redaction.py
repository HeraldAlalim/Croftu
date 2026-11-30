"""Log redaction filter to scrub credentials, JWTs, bearer tokens, and sensitive PII from server logs."""
import logging
import re

PATTERNS = [
    # Authorization header or Bearer tokens
    (re.compile(r"(?i)(authorization|bearer|token)\s*[:=]\s*['\"]?(bearer\s+)?[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_=]*['\"]?"), r"\1: [REDACTED_TOKEN]"),
    # Passwords or secrets in JSON or query params
    (re.compile(r"(?i)(password|current_password|new_password|secret|jwt_secret|api_key|access_token|refresh_token)\s*[:=]\s*['\"][^'\"]+['\"]"), r'\1: "[REDACTED]"'),
    # Session cookies
    (re.compile(r"(?i)(tt_session|tt_refresh)=[^;\s&]+"), r"\1=[REDACTED_COOKIE]"),
    # Credit card / PAN numbers
    (re.compile(r"\b(?:\d[ -]*?){13,16}\b"), r"[REDACTED_PAN]"),
]

class RedactionFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            for pattern, replacement in PATTERNS:
                record.msg = pattern.sub(replacement, record.msg)
        if record.args:
            args = list(record.args)
            for idx, arg in enumerate(args):
                if isinstance(arg, str):
                    for pattern, replacement in PATTERNS:
                        arg = pattern.sub(replacement, arg)
                    args[idx] = arg
            record.args = tuple(args)
        return True

def install_log_redaction():
    redaction_filter = RedactionFilter()
    root_logger = logging.getLogger()
    for handler in root_logger.handlers:
        handler.addFilter(redaction_filter)
    # Also attach to uvicorn and fastapi loggers
    for logger_name in ("uvicorn", "uvicorn.access", "uvicorn.error", "fastapi", "api_service"):
        l = logging.getLogger(logger_name)
        l.addFilter(redaction_filter)
