from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api import routes_batch, routes_health, routes_jobs, routes_models
from .config import get_settings
from .errors import ResolveError
from .services.cleanup import cleanup_loop
from .services.job_queue import JobQueueManager
from .services.model_manager import ModelManager


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    model_manager = ModelManager(settings)
    job_queue = JobQueueManager(settings, model_manager)

    app.state.settings = settings
    app.state.model_manager = model_manager
    app.state.job_queue = job_queue

    loop = asyncio.get_running_loop()
    job_queue.start(loop)
    cleanup_task = asyncio.create_task(cleanup_loop(settings))

    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="RESOLVE AI Image Upscaler API",
        version="1.0.0",
        lifespan=lifespan,
    )

    origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins or ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ResolveError)
    async def resolve_error_handler(_request: Request, exc: ResolveError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": {"code": exc.code, "message": exc.message, "detail": exc.detail}},
        )

    app.include_router(routes_health.router, prefix=settings.api_prefix)
    app.include_router(routes_models.router, prefix=settings.api_prefix)
    app.include_router(routes_jobs.router, prefix=settings.api_prefix)
    app.include_router(routes_batch.router, prefix=settings.api_prefix)

    return app


app = create_app()
