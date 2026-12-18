# RESOLVE

**RESOLVE** is a local-first AI image enhancement studio for enlarging and restoring images on your own computer. It combines a React/Vite interface with a FastAPI backend and Real-ESRGAN/SwinIR/GFPGAN model support.

Everything runs locally after setup. Uploaded images and generated outputs stay on your machine.

## Features

- **Local AI processing** — no cloud upload or API key required
- **Single-image Studio** — compare original and enhanced images with a draggable slider
- **Batch processing** — enhance multiple images and download them as a ZIP
- **Multiple upscale modes** — 2×, 3×, 4×, 1080p, 2K, and 4K fit
- **Content presets** — general photography, portraits, old photos, anime, documents, and products
- **Export options** — PNG, JPG, and WebP with adjustable quality
- **Model management** — download model weights from the Settings page
- **Hardware-aware inference** — automatically prefers CUDA when available and falls back to CPU
- **Job controls** — monitor progress, cancel active jobs, reprocess, or delete results
- **Safe local storage** — temporary files are automatically cleaned after one hour by default

## Requirements

- **Python 3.11**
- **Node.js 22** with npm
- A recent Windows, macOS, or Linux system
- Internet access during initial setup and model download

GPU acceleration is optional. NVIDIA CUDA-capable systems can use GPU inference; other systems run on CPU.

## Quick Start

Clone the repository and open a terminal in its root folder.

### Windows (PowerShell)

```powershell
py -3.11 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
.\start-resolve.ps1
```

### macOS or Linux

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
bash start-resolve.sh
```

Keep the terminal open while using RESOLVE. Open:

- **Studio:** http://127.0.0.1:5173/studio
- **Frontend:** http://127.0.0.1:5173
- **API documentation:** http://127.0.0.1:8000/docs

The first enhancement may take longer because the selected model weights are downloaded automatically into `backend/models/`.

## Using RESOLVE

1. Open **Studio** and upload a JPG, PNG, or WebP image.
2. Choose an upscale mode and preset.
3. Click **Enhance Image**.
4. Drag the comparison slider to inspect the result.
5. Choose **Export** to save the enhanced image.

For several images, open **Batch**, add the files, run enhancement, and download the completed results as a ZIP.

The Settings page also lets you:

- Change the interface theme and motion preferences
- Set default Studio/Batch options
- Inspect detected hardware and model status
- Download model weights manually
- Clear temporary processing files

## Supported Models

| Model | Scale | Best for |
| --- | ---: | --- |
| Real-ESRGAN x4 Plus | 4× | General photography, portraits, products |
| Real-ESRGAN x2 Plus | 2× | High-fidelity 2× enlargement |
| Real-ESRGAN Anime 6B | 4× | Anime, illustrations, digital art |
| Real-ESR General v3 | 4× | Text, documents, screenshots |
| SwinIR Real-SR x4 | 4× | Vintage photos, compression, complex textures |
| GFPGAN v1.4 | 1× | Face restoration and portrait recovery |

Model weights are downloaded from their official upstream releases. The default model is `realesrgan_x4plus`.

## Project Structure

```text
RESOLVE/
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI routes
│   │   ├── services/     # inference, models, jobs, hardware
│   │   ├── schemas.py    # API request/response models
│   │   └── main.py       # application entry point
│   ├── scripts/          # model download utilities
│   ├── tests/            # backend tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/   # reusable UI
│   │   ├── pages/        # Studio, Batch, History, Settings
│   │   └── lib/          # API client
│   └── package.json
├── start-resolve.ps1     # Windows launcher
├── start-resolve.sh      # macOS/Linux launcher
└── README.md
```

## Configuration

Copy `backend/.env.example` to `backend/.env` to override backend settings. All variables use the `RESOLVE_` prefix.

```dotenv
RESOLVE_DEVICE_PREFERENCE=auto
RESOLVE_USE_FP16=true
RESOLVE_AUTO_DOWNLOAD_MODELS=true
RESOLVE_MAX_UPLOAD_MB=40
RESOLVE_MAX_INPUT_PIXELS=32000000
RESOLVE_MAX_OUTPUT_PIXELS=64000000
RESOLVE_MAX_OUTPUT_DIMENSION=12288
RESOLVE_TEMP_TTL_SECONDS=3600
RESOLVE_TILE_SIZE=0
RESOLVE_TILE_PAD=32
RESOLVE_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173
```

- `RESOLVE_DEVICE_PREFERENCE`: `auto`, `cuda`, or `cpu`
- `RESOLVE_USE_FP16`: enable half-precision inference on supported CUDA devices
- `RESOLVE_AUTO_DOWNLOAD_MODELS`: automatically download missing model weights
- `RESOLVE_TILE_SIZE`: `0` enables hardware-aware automatic tiling
- `RESOLVE_MAX_*`: safety limits for upload size, input pixels, output pixels, and output dimensions
- `RESOLVE_TEMP_TTL_SECONDS`: lifetime of temporary image and job files

## Development

Run the backend and frontend in separate terminals.

### Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

```bash
cd backend
.venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

```bash
cd frontend
npm run dev
```

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`.

### Tests and Build

```bash
# Backend tests
cd backend
.venv/bin/python -m pytest

# Production frontend build
cd ../frontend
npm run build
```

On Windows, replace `.venv/bin/python` with `.venv\Scripts\python.exe`.

## Troubleshooting

### The backend virtual environment is missing

Create it again with the setup commands above, then reinstall `backend/requirements.txt`.

### A model cannot be downloaded

Check internet access and firewall rules. You can also open **Settings** and use the model download button. Model weights are stored in `backend/models/`.

### Processing is slow

CPU inference is supported but slower than CUDA. Use a CUDA-capable NVIDIA GPU where available, and keep `RESOLVE_DEVICE_PREFERENCE=auto`.

### Port 5173 or 8000 is already in use

Stop the process using that port, or update the launch command and Vite proxy target to use different ports.

### The app does not load

Confirm both the FastAPI server and Vite development server are running. The frontend requires the backend API at `/api`.

## Privacy and Storage

RESOLVE processes images locally. The backend stores temporary input/output files under `backend/temp/` and model weights under `backend/models/`. Temporary files expire automatically according to `RESOLVE_TEMP_TTL_SECONDS`.

The repository ignores virtual environments, npm dependencies, generated builds, model weights, temporary files, and local `.env` configuration.
