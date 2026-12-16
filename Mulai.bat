@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
 py -3.12 -m venv .venv || python -m venv .venv || goto gagal
)
if not exist .venv\ready (
 .venv\Scripts\python.exe -m pip install -r requirements.txt || goto gagal
 echo ok>.venv\ready
)
start "EL-PARKIR" .venv\Scripts\python.exe -m streamlit run parking_slot.py --server.port 8501 --server.address localhost --browser.gatherUsageStats=false
echo Buka http://localhost:8501
pause
exit /b
:gagal
echo Pastikan Python 3.12 tersedia dan internet tersambung.
pause
