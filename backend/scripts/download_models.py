from __future__ import annotations

import argparse
import sys
import urllib.request
from pathlib import Path

from tqdm import tqdm

# Allow running directly as a script
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.config import get_settings
from app.services.model_registry import MODEL_REGISTRY, ModelSpec


def download_file(spec: ModelSpec, dest_dir: Path, force: bool = False) -> Path:
    dest_dir.mkdir(parents=True, exist_ok=True)
    target = dest_dir / spec.filename
    if target.exists() and target.stat().st_size > 100_000 and not force:
        print(f"[skip] {spec.id} already exists at {target}")
        return target

    tmp = dest_dir / f"{spec.filename}.part"
    print(f"[download] {spec.name} ({spec.approx_size_mb:.1f} MB) -> {target}")

    req = urllib.request.Request(
        spec.url,
        headers={"User-Agent": "RESOLVE-Model-Downloader/1.0"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        total = int(resp.headers.get("Content-Length") or 0)
        with (
            open(tmp, "wb") as f,
            tqdm(total=total, unit="B", unit_scale=True, desc=spec.filename) as bar,
        ):
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                f.write(chunk)
                bar.update(len(chunk))

    tmp.replace(target)
    print(f"[ok] Saved {target}")
    return target


def main() -> int:
    parser = argparse.ArgumentParser(description="Download AI super-resolution models for RESOLVE.")
    parser.add_argument(
        "--models",
        nargs="*",
        default=["realesrgan_x4plus", "realesrgan_x2plus", "realesr_general_x4v3"],
        help="Model IDs to download, or 'all' for every supported model.",
    )
    parser.add_argument("--force", action="store_true", help="Re-download existing files.")
    args = parser.parse_args()

    settings = get_settings()
    if "all" in args.models:
        selected = list(MODEL_REGISTRY.keys())
    else:
        selected = args.models

    for mid in selected:
        if mid not in MODEL_REGISTRY:
            print(f"[error] Unknown model id '{mid}'. Available: {', '.join(MODEL_REGISTRY.keys())}")
            return 1
        download_file(MODEL_REGISTRY[mid], settings.models_dir, force=args.force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
