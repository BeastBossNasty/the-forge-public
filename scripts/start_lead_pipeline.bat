@echo off
REM Start the SIO lead pipeline: poller + Forge watcher
REM Run this on login via Windows Task Scheduler
REM
REM The poller runs as a background thread, the watcher runs in the foreground.
REM This keeps the batch process alive so Task Scheduler can monitor and restart it.

echo Starting Voltage SIO Lead Pipeline...
echo.

REM Kill any existing poller/watcher processes to prevent duplicates on restart
taskkill /f /fi "WINDOWTITLE eq SIO Lead Poller" >nul 2>&1
for /f "tokens=2" %%a in ('wmic process where "commandline like '%%lead_poller.py%%--daemon%%'" get processid /value 2^>nul ^| find "="') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=2" %%a in ('wmic process where "commandline like '%%lead_watcher.py%%--daemon%%'" get processid /value 2^>nul ^| find "="') do taskkill /f /pid %%a >nul 2>&1

REM Start the lead poller in a minimized window (polls Meta every 10 min)
start "SIO Lead Poller" /min cmd /c "cd /d C:\path\to\sio-project && python lead_poller.py --daemon"

REM Wait for poller to initialize
timeout /t 5 /nobreak > nul

REM Run the Forge watcher in the FOREGROUND so this process stays alive.
REM If the watcher exits, the batch file exits, and Task Scheduler can restart it.
cd /d "C:\path\to\the-forge"
python scripts\lead_watcher.py --daemon
