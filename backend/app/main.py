from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from .auth import DB, api

app = FastAPI(
    title="AI Engineering Hub",
    version="1.0",
    openapi_url="/api/v1/openapi.json",
    docs_url=None,
    redoc_url=None,
)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        if (
            request.headers.get("x-hub") != "1"
            or request.headers.get("sec-fetch-site") == "cross-site"
        ):
            return JSONResponse({"detail": "Request blocked"}, 403)
        size = request.headers.get("content-length", "0")
        if (
            request.headers.get("transfer-encoding")
            or not size.isdecimal()
            or len(size) > 8
            or int(size) > 524288
        ):
            return JSONResponse(
                {"detail": "Body missing length or larger than 512 KiB"}, 413
            )
    response = await call_next(request)
    response.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
        }
    )
    return response


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse(
        {
            "detail": " • ".join(
                ".".join(map(str, e["loc"])) + " " + e["msg"] for e in exc.errors()[:6]
            )
        },
        422,
    )


@app.exception_handler(SQLAlchemyError)
async def failure(request, exc):
    if isinstance(exc, IntegrityError):
        return JSONResponse({"detail": "Conflicting record. Refresh and retry."}, 409)
    return JSONResponse({"detail": "Database unavailable"}, 503)


@api.get("/health")
def health(db: DB):
    db.execute(text("SELECT 1"))
    return {"ok": True}


from . import exchange as exchange
from . import jobs as jobs
from . import planning as planning
from . import records as records
from . import team as team
from . import templates as templates

app.include_router(api)
