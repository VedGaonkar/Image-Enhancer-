from __future__ import annotations

import asyncio
import shutil
import time
from pathlib import Path

from ..config import Settings


def purge_expired_temp_files(settings: Settings, max_age_seconds: int | None = None) -> int:
    ttl = settings.temp_ttl_seconds if max_age_seconds is None else max_age_seconds
    now = time.time()
    removed = 0
    if not settings.temp_dir.exists():
        return 0
    for entry in settings.temp_dir.iterdir():
        try:
            mtime = entry.stat().st_mtime
            if now - mtime >= ttl:
                if entry.is_dir():
                    shutil.rmtree(entry, ignore_errors=True)
                else:
                    entry.unlink(missing_ok=True)
                removed += 1
        except Exception:
            continue
    return removed


def clear_all_temp_files(settings: Settings) -> int:
    return purge_expired_temp_files(settings, max_age_seconds=0)


async def cleanup_loop(settings: Settings) -> None:
    while True:
        try:
            purge_expired_temp_files(settings)
        except Exception:
            pass
        await asyncio.sleep(settings.cleanup_interval_seconds)
