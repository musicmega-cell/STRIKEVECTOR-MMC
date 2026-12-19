@echo off
setlocal
cd /d "%~dp0"
set NODE_ENV=production

if not exist "node_modules" (
  echo [STRIKEVECTOR] Dependencies not installed yet. Running npm install --omit=dev...
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo [STRIKEVECTOR] Failed to install dependencies. Make sure Node.js 20+ is installed.
    pause
    exit /b 1
  )
)

echo [STRIKEVECTOR] Starting game server...
echo [STRIKEVECTOR] Press Ctrl+C to stop.
node dist-server/server.mjs
if errorlevel 1 (
  echo [STRIKEVECTOR] Server exited with an error.
  pause
)
