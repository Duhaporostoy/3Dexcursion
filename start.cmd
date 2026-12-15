@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || goto fail
)
if not exist ".venv\ready" (
  .venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
  echo ok>.venv\ready
)
echo http://localhost:8080
.venv\Scripts\python.exe server.py
if errorlevel 1 goto fail
exit /b
:fail
pause
