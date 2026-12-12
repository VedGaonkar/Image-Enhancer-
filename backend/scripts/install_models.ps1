param(
    [switch]$All
)

$ErrorActionPreference = "Stop"
$BackendDir = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Backend virtual environment not found at $VenvPython. Run python -m venv .venv and pip install -r requirements.txt first."
}

if ($All) {
    & $VenvPython (Join-Path $PSScriptRoot "download_models.py") --models all
} else {
    & $VenvPython (Join-Path $PSScriptRoot "download_models.py") --models realesrgan_x4plus realesrgan_x2plus realesrgan_anime_6b realesr_general_x4v3 swinir_realsr_x4
}
