from __future__ import annotations

import json
import time
import zipfile
from io import BytesIO
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app


def _png_bytes(w=64, h=64) -> bytes:
    img = Image.new("RGB", (w, h), color=(90, 120, 75))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_models_endpoints():
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert "hardware" in body

        m_res = client.get("/api/models")
        assert m_res.status_code == 200
        models = m_res.json()
        assert any(m["id"] == "realesrgan_x4plus" for m in models)


def test_reject_invalid_upload():
    with TestClient(app) as client:
        res = client.post(
            "/api/jobs",
            files={"file": ("bad.png", b"not-an-image", "image/png")},
            data={"options": "{}"},
        )
        assert res.status_code == 400
        assert res.json()["detail"]["code"] == "INVALID_IMAGE"


def test_end_to_end_job_sse_and_export_when_weights_cached():
    with TestClient(app) as client:
        models = client.get("/api/models").json()
        ready = [m["id"] for m in models if m["downloaded"] and m["type"] == "upscaler"]
        if not ready:
            return

        model_id = "realesr_general_x4v3" if "realesr_general_x4v3" in ready else ready[0]
        opts = json.dumps({"upscale_mode": "4k", "model_id": model_id, "output_format": "png"})
        res = client.post(
            "/api/jobs",
            files={"file": ("specimen.png", _png_bytes(80, 60), "image/png")},
            data={"options": opts},
        )
        assert res.status_code == 200
        job_id = res.json()["job_id"]

        stages: list[str] = []
        with client.stream("GET", f"/api/jobs/{job_id}/events") as stream:
            for line in stream.iter_lines():
                if line.startswith("data: "):
                    ev = json.loads(line[6:])
                    stages.append(ev["stage"])
                    if ev["status"] in ("completed", "failed", "cancelled"):
                        break

        poll = client.get(f"/api/jobs/{job_id}").json()
        assert poll["status"] == "completed", poll.get("error")
        assert poll["metrics"]["enhanced_width"] == 2880
        assert poll["metrics"]["enhanced_height"] == 2160
        assert "Reconstructing details" in stages

        dl_webp = client.get(
            f"/api/jobs/{job_id}/download?format=webp&quality=90&filename=specimen_4k"
        )
        assert dl_webp.status_code == 200
        assert dl_webp.headers["content-type"] == "image/webp"
        with Image.open(BytesIO(dl_webp.content)) as out_im:
            assert out_im.size == (2880, 2160)


def test_batch_queue_and_zip_download():
    with TestClient(app) as client:
        models = client.get("/api/models").json()
        ready = [m["id"] for m in models if m["downloaded"] and m["type"] == "upscaler"]
        if not ready:
            return

        model_id = "realesr_general_x4v3" if "realesr_general_x4v3" in ready else ready[0]
        opts = json.dumps({"upscale_mode": "2x", "model_id": model_id, "output_format": "png"})
        br = client.post(
            "/api/batch",
            files=[
                ("files", ("one.png", _png_bytes(48, 48), "image/png")),
                ("files", ("two.png", _png_bytes(48, 48), "image/png")),
            ],
            data={"options": opts},
        )
        assert br.status_code == 200
        jids = [j["job_id"] for j in br.json()["jobs"]]

        for _ in range(90):
            statuses = [client.get(f"/api/jobs/{jid}").json()["status"] for jid in jids]
            if all(s == "completed" for s in statuses):
                break
            time.sleep(0.25)

        assert all(s == "completed" for s in statuses), statuses

        zres = client.get("/api/batch/download-zip", params=[("job_ids", j) for j in jids])
        assert zres.status_code == 200
        with zipfile.ZipFile(BytesIO(zres.content)) as zf:
            assert len(zf.namelist()) == 2

        cl = client.post("/api/health/cleanup")
        assert cl.status_code == 200
