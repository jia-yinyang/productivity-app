@echo off
setlocal
cd /d "%~dp0"

if not exist "dist\index.html" (
    echo Building FlowState production bundle...
    call npm.cmd run build
)

echo Launching FlowState production server on http://127.0.0.1:3001 ...
set HOST=127.0.0.1
set PORT=3001
set MAX_MEMORY_MB=256
set IDLE_TIMEOUT_MIN=15
start "FlowState Server" /B node --max-old-space-size=192 src\server\server.js
ping 127.0.0.1 -n 2 >nul
start http://127.0.0.1:3001
