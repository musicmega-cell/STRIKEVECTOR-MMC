@echo off
setlocal

if exist "%~dp0package.json" (
  cd /d "%~dp0"
) else if exist "%~dp0..\..\package.json" (
  cd /d "%~dp0..\.."
) else (
  echo [STRIKEVECTOR] Could not locate repository root ^(package.json not found^).
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [STRIKEVECTOR] Node.js 20+ is required to build the Electron .exe.
  echo [STRIKEVECTOR] Install Node.js from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist "node_modules\electron" (
  echo [STRIKEVECTOR] Installing dependencies ^(including Electron & electron-builder^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [STRIKEVECTOR] Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo [STRIKEVECTOR] Building standalone Windows Electron .exe ^(npm run package:exe^)...
call npm run package:exe
if errorlevel 1 (
  echo [STRIKEVECTOR] Electron .exe build failed.
  pause
  exit /b 1
)

echo.
echo [STRIKEVECTOR] Build complete! Look inside release\strikevector-exe\:
dir /b "release\strikevector-exe"
echo.
pause
