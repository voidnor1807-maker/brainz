@echo off
REM Stops only the BRAINZ server (the process listening on port 4317).
REM Leaves every other node / VS Code process untouched.
setlocal
set FOUND=
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":4317" ^| findstr LISTENING') do (
  taskkill /f /pid %%p >nul 2>&1
  set FOUND=1
)
if defined FOUND (echo BRAINZ server stopped.) else (echo BRAINZ was not running.)
timeout /t 2 >nul
