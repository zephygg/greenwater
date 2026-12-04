@echo off
title AquaHydro Dev Server
cd /d "%~dp0"

REM If the server is already running on port 4317, just open the browser and exit cleanly
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:4317' -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop; if ($r.StatusCode -ge 200) { Start-Process 'http://localhost:4317'; exit 0 } } catch {}; exit 1"
if %errorlevel% equ 0 exit /b 0

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

echo Starting AquaHydro on http://localhost:4317 ...
start "" powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 90; $i++) { Start-Sleep -Milliseconds 500; try { $r = Invoke-WebRequest -Uri 'http://localhost:4317' -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop; if ($r.StatusCode -ge 200) { Start-Process 'http://localhost:4317'; break } } catch {} }"

call npm run dev
if errorlevel 1 pause
