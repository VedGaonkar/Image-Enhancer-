from __future__ import annotations

import asyncio
import json
from io import BytesIO
from fastapi import APIRouter, File, Form, Query, Request, UploadFile
from fastapi.responses import FileResponse, Response, StreamingResponse
from PIL import Image

from ..errors import ResolveError, to_http_exception
from ..schemas import EnhancementOptions, JobResponse
from ..security import compute_target_dimensions, sanitize_filename, validate_and_inspect_image


router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("", response_model=JobResponse)
async def create_job(
    request: Request,
    file: UploadFile = File(...),
    options: str = Form("{}"),
) -> JobResponse:
    settings = request.app.state.settings
    queue = request.app.state.job_queue

    try:
        parsed_opts = EnhancementOptions.model_validate_json(options)
    except Exception as exc:
        raise to_http_exception(ResolveError("INVALID_OPTIONS", f"Invalid enhancement options: {exc}", 422)) from exc

    raw = await file.read()
    try:
        orig_w, orig_h, _, _ = validate_and_inspect_image(raw, file.filename or "upload.png", settings)
        compute_target_dimensions(orig_w, orig_h, parsed_opts, settings)
    except ResolveError as err:
        raise to_http_exception(err) from err

    record = await queue.create_job(
        raw_bytes=raw,
        filename=file.filename or "upload.png",
        orig_w=orig_w,
        orig_h=orig_h,
        options=parsed_opts,
    )
    return record.to_response()


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(job_id: str, request: Request) -> JobResponse:
    queue = request.app.state.job_queue
    try:
        return queue.get_job(job_id).to_response()
    except ResolveError as err:
        raise to_http_exception(err) from err


@router.post("/{job_id}/reprocess", response_model=JobResponse)
async def reprocess_job(
    job_id: str,
    options: EnhancementOptions,
    request: Request,
) -> JobResponse:
    settings = request.app.state.settings
    queue = request.app.state.job_queue
    try:
        record = queue.get_job(job_id)
        compute_target_dimensions(
            record.metrics.original_width,
            record.metrics.original_height,
            options,
            settings,
        )
        updated = await queue.reprocess_job(job_id, options)
        return updated.to_response()
    except ResolveError as err:
        raise to_http_exception(err) from err


@router.post("/{job_id}/{action}", response_model=JobResponse)
async def control_job(job_id: str, action: str, request: Request) -> JobResponse:
    queue = request.app.state.job_queue
    try:
        updated = await queue.control_job(job_id, action)
        return updated.to_response()
    except ResolveError as err:
        raise to_http_exception(err) from err


@router.delete("/{job_id}")
async def delete_job(job_id: str, request: Request) -> dict:
    queue = request.app.state.job_queue
    try:
        queue.delete_job(job_id)
        return {"deleted": True, "job_id": job_id}
    except ResolveError as err:
        raise to_http_exception(err) from err


@router.get("/{job_id}/events")
async def stream_job_events(job_id: str, request: Request) -> StreamingResponse:
    queue = request.app.state.job_queue
    try:
        record = queue.get_job(job_id)
    except ResolveError as err:
        raise to_http_exception(err) from err

    sub_q: asyncio.Queue = asyncio.Queue()
    record.subscribers.append(sub_q)

    async def event_generator():
        try:
            # Emit current state immediately
            initial = record.to_event()
            yield f"data: {initial.model_dump_json()}\n\n"
            if initial.status in ("completed", "failed", "cancelled"):
                return
            while True:
                if await request.is_disconnected():
                    break
                try:
                    ev = await asyncio.wait_for(sub_q.get(), timeout=15.0)
                    yield f"data: {ev.model_dump_json()}\n\n"
                    if ev.status in ("completed", "failed", "cancelled"):
                        break
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            if sub_q in record.subscribers:
                record.subscribers.remove(sub_q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{job_id}/input")
async def get_input_image(job_id: str, request: Request) -> FileResponse:
    queue = request.app.state.job_queue
    try:
        record = queue.get_job(job_id)
    except ResolveError as err:
        raise to_http_exception(err) from err
    if not record.input_path.exists():
        raise to_http_exception(ResolveError("NOT_FOUND", "Input file expired.", 404))
    return FileResponse(record.input_path)


@router.get("/{job_id}/output")
async def get_output_image(job_id: str, request: Request) -> FileResponse:
    queue = request.app.state.job_queue
    try:
        record = queue.get_job(job_id)
    except ResolveError as err:
        raise to_http_exception(err) from err
    if record.status != "completed" or not record.output_path.exists():
        raise to_http_exception(ResolveError("NOT_READY", "Output image not ready yet.", 404))
    return FileResponse(record.output_path)


@router.get("/{job_id}/download")
async def download_output_image(
    job_id: str,
    request: Request,
    filename: str | None = Query(default=None),
    format: str | None = Query(default=None),
    quality: int = Query(default=95, ge=1, le=100),
) -> Response:
    queue = request.app.state.job_queue
    try:
        record = queue.get_job(job_id)
    except ResolveError as err:
        raise to_http_exception(err) from err
    if record.status != "completed" or not record.output_path.exists():
        raise to_http_exception(ResolveError("NOT_READY", "Output image not ready yet.", 404))

    target_fmt = (format or record.options.output_format).lower()
    if target_fmt not in ("png", "jpg", "webp"):
        target_fmt = record.options.output_format

    safe_stem = sanitize_filename(
        filename or record.options.custom_filename or f"{record.original_filename}_resolve",
        fallback="resolve_enhanced",
    )
    dl_name = f"{safe_stem}.{target_fmt}"

    if target_fmt == record.options.output_format and format is None:
        return FileResponse(
            record.output_path,
            filename=dl_name,
            media_type=f"image/{'jpeg' if target_fmt == 'jpg' else target_fmt}",
        )

    # Re-encode cleanly to requested format if caller asked for a different export format
    buf = BytesIO()
    with Image.open(record.output_path) as im:
        if target_fmt == "jpg":
            im.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
        elif target_fmt == "webp":
            im.save(buf, format="WEBP", quality=quality, lossless=(quality == 100))
        else:
            im.save(buf, format="PNG", compress_level=4)

    return Response(
        content=buf.getvalue(),
        media_type=f"image/{'jpeg' if target_fmt == 'jpg' else target_fmt}",
        headers={"Content-Disposition": f'attachment; filename="{dl_name}"'},
    )
