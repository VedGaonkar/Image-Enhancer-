$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Backend venv missing at $VenvPython. See README.md for setup instructions."
}

Write-Host "Starting RESOLVE Backend on http://127.0.0.1:8000 ..."
$BackendProc = Start-Process -FilePath $VenvPython -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory $BackendDir -PassThru

Write-Host "Starting RESOLVE Frontend on http://127.0.0.1:5173 ..."
$FrontendProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173" -WorkingDirectory $FrontendDir -PassThru

Write-Host "RESOLVE is running at http://127.0.0.1:5173 (API: http://127.0.0.1:8000)"
Write-Host "Press Ctrl+C to stop both processes."

try {
    Wait-Process -Id $BackendProc.Id, $FrontendProc.Id
} finally {
    if (-not $BackendProc.HasExited) { Stop-Process -Id $BackendProc.Id -Force }
    if (-not $FrontendProc.HasExited) { Stop-Process -Id $FrontendProc.Id -Force }
}
