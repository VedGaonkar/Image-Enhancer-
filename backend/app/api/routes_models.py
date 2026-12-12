from __future__ import annotations

import asyncio
from fastapi import APIRouter, Request

from ..errors import ResolveError, to_http_exception
from ..schemas import ModelInfo
from ..services.model_registry import MODEL_REGISTRY


router = APIRouter(prefix="/models", tags=["models"])


def _build_model_info(model_id: str, downloaded: bool) -> ModelInfo:
    spec = MODEL_REGISTRY[model_id]
    return ModelInfo(
        id=spec.id,
        name=spec.name,
        architecture=spec.architecture,
        scale=spec.scale,
        description=spec.description,
        best_for=list(spec.best_for),
        filename=spec.filename,
        file_size_mb=spec.approx_size_mb,
        downloaded=downloaded,
        required_for_default=spec.required_for_default,
        type="face" if spec.model_type == "face" else "upscaler",
    )


@router.get("", response_model=list[ModelInfo])
async def list_models(request: Request) -> list[ModelInfo]:
    mm = request.app.state.model_manager
    return [
        _build_model_info(mid, mm.is_downloaded(mid))
        for mid in MODEL_REGISTRY
    ]


@router.post("/{model_id}/download", response_model=ModelInfo)
async def download_model(model_id: str, request: Request) -> ModelInfo:
    if model_id not in MODEL_REGISTRY:
        raise to_http_exception(ResolveError("UNKNOWN_MODEL", f"Unknown model '{model_id}'", 404))
    mm = request.app.state.model_manager
    try:
        # Force download even if auto_download_models is false in config
        from scripts.download_models import download_file

        await asyncio.to_thread(download_file, MODEL_REGISTRY[model_id], mm.settings.models_dir)
    except Exception as exc:
        raise to_http_exception(
            ResolveError("DOWNLOAD_FAILED", f"Failed to download model '{model_id}': {exc}", 502)
        ) from exc
    return _build_model_info(model_id, mm.is_downloaded(model_id))
