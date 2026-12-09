@echo off
setlocal
cd /d "%~dp0"

where pythonw.exe >nul 2>&1
if %ERRORLEVEL%==0 (
    start "" pythonw.exe "%~dp0control-panel\flowstate_panel.py"
) else (
    call npm.cmd run dev:electron
)
