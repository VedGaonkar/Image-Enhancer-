from __future__ import annotations

from dataclasses import asdict
from fastapi import APIRouter, Request

from ..services.cleanup import clear_all_temp_files


router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
async def get_health(request: Request) -> dict:
    settings = request.app.state.settings
    model_manager = request.app.state.model_manager
    hw = model_manager.refresh_hardware()
    return {
        "status": "ok",
        "app": settings.app_name,
        "hardware": asdict(hw),
        "models_ready": model_manager.list_ready_models(),
        "limits": {
            "max_upload_mb": settings.max_upload_mb,
            "max_input_pixels": settings.max_input_pixels,
            "max_output_pixels": settings.max_output_pixels,
            "max_output_dimension": settings.max_output_dimension,
            "temp_ttl_seconds": settings.temp_ttl_seconds,
        },
    }


@router.post("/cleanup")
async def trigger_cleanup(request: Request) -> dict:
    settings = request.app.state.settings
    removed = clear_all_temp_files(settings)
    return {"removed": removed}
