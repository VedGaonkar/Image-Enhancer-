from __future__ import annotations

import asyncio
import shutil
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from ..config import Settings
from ..errors import ModelUnavailableError, ResolveError
from ..schemas import EnhancementOptions, ImageMetrics, JobProgressEvent, JobResponse, JobStatus
from ..security import sanitize_filename
from .model_manager import ModelManager
from .upscaler import JobCancelledError, run_enhancement_pipeline


@dataclass
class JobRecord:
    job_id: str
    batch_id: str | None
    original_filename: str
    input_path: Path
    output_path: Path
    options: EnhancementOptions
    metrics: ImageMetrics
    status: JobStatus = "queued"
    stage: str = "Queued"
    stage_index: int = 0
    progress: float = 0.0
    message: str = "Waiting in processing queue..."
    error: str | None = None
    analysis: dict | None = None
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    pause_event: threading.Event = field(default_factory=threading.Event)
    cancel_flag: bool = False
    subscribers: list[asyncio.Queue[JobProgressEvent]] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.pause_event.set()  # Not paused initially

    def to_response(self) -> JobResponse:
        return JobResponse(
            job_id=self.job_id,
            batch_id=self.batch_id,
            original_filename=self.original_filename,
            status=self.status,
            stage=self.stage,
            stage_index=self.stage_index,
            progress=round(self.progress, 1),
            message=self.message,
            options=self.options,
            metrics=self.metrics,
            input_url=f"/api/jobs/{self.job_id}/input",
            output_url=f"/api/jobs/{self.job_id}/output" if self.status == "completed" else None,
            download_url=f"/api/jobs/{self.job_id}/download" if self.status == "completed" else None,
            created_at=self.created_at,
            updated_at=self.updated_at,
            error=self.error,
            analysis=self.analysis,
        )

    def to_event(self) -> JobProgressEvent:
        return JobProgressEvent(
            job_id=self.job_id,
            status=self.status,
            stage=self.stage,
            stage_index=self.stage_index,
            total_stages=5,
            progress=round(self.progress, 1),
            message=self.message,
            error=self.error,
        )


class JobQueueManager:
    def __init__(self, settings: Settings, model_manager: ModelManager) -> None:
        self.settings = settings
        self.model_manager = model_manager
        self.jobs: dict[str, JobRecord] = {}
        self._queue: asyncio.Queue[str] = asyncio.Queue()
        self._worker_task: asyncio.Task | None = None
        self._loop: asyncio.AbstractEventLoop | None = None

    def start(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop
        if self._worker_task is None or self._worker_task.done():
            self._worker_task = loop.create_task(self._worker())

    def _broadcast(self, record: JobRecord) -> None:
        ev = record.to_event()
        if self._loop is None:
            return
        for q in list(record.subscribers):
            self._loop.call_soon_threadsafe(q.put_nowait, ev)

    async def create_job(
        self,
        raw_bytes: bytes,
        filename: str,
        orig_w: int,
        orig_h: int,
        options: EnhancementOptions,
        batch_id: str | None = None,
    ) -> JobRecord:
        job_id = uuid.uuid4().hex[:16]
        job_dir = self.settings.temp_dir / job_id
        job_dir.mkdir(parents=True, exist_ok=True)

        ext = Path(filename or "image.png").suffix.lower() or ".png"
        input_path = job_dir / f"input{ext}"
        input_path.write_bytes(raw_bytes)
        output_path = job_dir / f"output.{options.output_format}"

        metrics = ImageMetrics(
            original_width=orig_w,
            original_height=orig_h,
            original_size_bytes=len(raw_bytes),
            original_megapixels=round((orig_w * orig_h) / 1_000_000, 2),
            output_format=options.output_format,
        )

        record = JobRecord(
            job_id=job_id,
            batch_id=batch_id,
            original_filename=sanitize_filename(filename) + ext,
            input_path=input_path,
            output_path=output_path,
            options=options,
            metrics=metrics,
        )
        self.jobs[job_id] = record
        await self._queue.put(job_id)
        return record

    async def reprocess_job(self, job_id: str, options: EnhancementOptions) -> JobRecord:
        record = self.get_job(job_id)
        if not record.input_path.exists():
            raise ResolveError("JOB_EXPIRED", "Original uploaded image is no longer in temporary storage.", 410)
        record.options = options
        record.output_path = record.input_path.parent / f"output.{options.output_format}"
        record.status = "queued"
        record.stage = "Queued"
        record.stage_index = 0
        record.progress = 0.0
        record.error = None
        record.cancel_flag = False
        record.pause_event.set()
        record.message = "Re-queued with updated settings..."
        record.updated_at = time.time()
        await self._queue.put(job_id)
        self._broadcast(record)
        return record

    def get_job(self, job_id: str) -> JobRecord:
        if job_id not in self.jobs:
            raise ResolveError("JOB_NOT_FOUND", f"Job '{job_id}' was not found.", 404)
        return self.jobs[job_id]

    def get_batch_jobs(self, batch_id: str) -> list[JobRecord]:
        return [j for j in self.jobs.values() if j.batch_id == batch_id]

    async def control_job(self, job_id: str, action: str) -> JobRecord:
        record = self.get_job(job_id)
        if action == "pause":
            if record.status in ("queued", "processing"):
                record.pause_event.clear()
                record.status = "paused"
                record.message = "Paused by user."
        elif action == "resume":
            if record.status == "paused":
                record.pause_event.set()
                record.status = "processing"
                record.message = "Resuming..."
        elif action == "cancel":
            record.cancel_flag = True
            record.pause_event.set()
            if record.status in ("queued", "paused"):
                record.status = "cancelled"
                record.message = "Cancelled by user."
        elif action == "retry":
            if record.status in ("failed", "cancelled"):
                return await self.reprocess_job(job_id, record.options)
        else:
            raise ResolveError("INVALID_ACTION", f"Unsupported action: {action}", 400)
        record.updated_at = time.time()
        self._broadcast(record)
        return record

    def delete_job(self, job_id: str) -> None:
        record = self.get_job(job_id)
        record.cancel_flag = True
        record.pause_event.set()
        shutil.rmtree(record.input_path.parent, ignore_errors=True)
        self.jobs.pop(job_id, None)

    async def _worker(self) -> None:
        while True:
            job_id = await self._queue.get()
            try:
                record = self.jobs.get(job_id)
                if record is None or record.cancel_flag or record.status == "cancelled":
                    continue

                record.status = "processing"
                record.updated_at = time.time()
                self._broadcast(record)

                def on_progress(stage: str, stage_idx: int, pct: float, msg: str) -> None:
                    record.stage = stage
                    record.stage_index = stage_idx
                    record.progress = pct
                    record.message = msg
                    record.updated_at = time.time()
                    self._broadcast(record)

                def control_check() -> None:
                    if record.cancel_flag:
                        raise JobCancelledError("Cancelled by user.")
                    record.pause_event.wait()
                    if record.cancel_flag:
                        raise JobCancelledError("Cancelled by user.")

                metrics, analysis = await asyncio.to_thread(
                    run_enhancement_pipeline,
                    record.input_path,
                    record.output_path,
                    record.options,
                    self.settings,
                    self.model_manager,
                    on_progress,
                    control_check,
                )
                record.metrics = metrics
                record.analysis = analysis
                record.status = "completed"
                record.progress = 100.0
                record.stage = "Finalising output"
                record.stage_index = 5
                record.message = "Enhancement complete."
                record.updated_at = time.time()
                self._broadcast(record)

            except JobCancelledError:
                if job_id in self.jobs:
                    r = self.jobs[job_id]
                    r.status = "cancelled"
                    r.message = "Cancelled by user."
                    r.updated_at = time.time()
                    self._broadcast(r)
            except (ModelUnavailableError, ResolveError) as exc:
                if job_id in self.jobs:
                    r = self.jobs[job_id]
                    r.status = "failed"
                    r.error = exc.message
                    r.message = exc.message
                    r.updated_at = time.time()
                    self._broadcast(r)
            except Exception as exc:
                if job_id in self.jobs:
                    r = self.jobs[job_id]
                    r.status = "failed"
                    r.error = str(exc)
                    r.message = f"Processing error: {exc}"
                    r.updated_at = time.time()
                    self._broadcast(r)
            finally:
                self._queue.task_done()
