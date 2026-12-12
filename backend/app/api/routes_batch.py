from __future__ import annotations

import uuid
import zipfile
from io import BytesIO
from fastapi import APIRouter, File, Form, Query, Request, UploadFile
from fastapi.responses import StreamingResponse

from ..errors import ResolveError, to_http_exception
from ..schemas import EnhancementOptions, JobResponse
from ..security import compute_target_dimensions, sanitize_filename, validate_and_inspect_image


router = APIRouter(prefix="/batch", tags=["batch"])


@router.post("")
async def create_batch(
    request: Request,
    files: list[UploadFile] = File(...),
    options: str = Form("{}"),
    batch_id: str | None = Form(None),
) -> dict:
    settings = request.app.state.settings
    queue = request.app.state.job_queue

    if not files:
        raise to_http_exception(ResolveError("EMPTY_BATCH", "At least one image file is required.", 400))

    try:
        parsed_opts = EnhancementOptions.model_validate_json(options)
    except Exception as exc:
        raise to_http_exception(ResolveError("INVALID_OPTIONS", f"Invalid enhancement options: {exc}", 422)) from exc

    resolved_batch_id = batch_id or uuid.uuid4().hex[:12]
    created: list[JobResponse] = []

    for f in files:
        raw = await f.read()
        try:
            orig_w, orig_h, _, _ = validate_and_inspect_image(raw, f.filename or "upload.png", settings)
            compute_target_dimensions(orig_w, orig_h, parsed_opts, settings)
        except ResolveError as err:
            raise to_http_exception(err) from err

        rec = await queue.create_job(
            raw_bytes=raw,
            filename=f.filename or "upload.png",
            orig_w=orig_w,
            orig_h=orig_h,
            options=parsed_opts,
            batch_id=resolved_batch_id,
        )
        created.append(rec.to_response())

    return {"batch_id": resolved_batch_id, "jobs": created}


@router.get("/download-zip")
async def download_batch_zip(
    request: Request,
    job_ids: list[str] = Query(...),
) -> StreamingResponse:
    queue = request.app.state.job_queue
    buf = BytesIO()
    added = 0

    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for idx, jid in enumerate(job_ids, start=1):
            try:
                rec = queue.get_job(jid)
            except ResolveError:
                continue
            if rec.status != "completed" or not rec.output_path.exists():
                continue
            stem = sanitize_filename(rec.original_filename, fallback=f"image_{idx}")
            arcname = f"{stem}_resolve.{rec.options.output_format}"
            zf.write(rec.output_path, arcname=arcname)
            added += 1

    if added == 0:
        raise to_http_exception(ResolveError("NO_COMPLETED_JOBS", "No completed images found for ZIP export.", 404))

    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="resolve_batch.zip"'},
    )


@router.get("/{batch_id}", response_model=list[JobResponse])
async def get_batch(batch_id: str, request: Request) -> list[JobResponse]:
    queue = request.app.state.job_queue
    return [j.to_response() for j in queue.get_batch_jobs(batch_id)]
