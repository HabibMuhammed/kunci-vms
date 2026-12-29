@echo off
REM KUNCI VMS working prototype — starts the local server and opens the app.
REM Requires Python 3 with the `segno` package (pip install segno).
cd /d "%~dp0"
start "" http://localhost:8787/login.html
python server.py
pause
