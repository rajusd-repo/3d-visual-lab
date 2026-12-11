@echo off
rem Independent Answerly bridge + static host for TrueScale standalone.
cd /d "%~dp0"
title TrueScale — Answerly Bridge

where node >nul 2>&1 || call :refresh_path
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Install LTS from https://nodejs.org then run Setup TrueScale.bat.
  pause
  exit /b 1
)

if not exist "answerly.js" (
  echo [FAIL] answerly.js missing.
  pause
  exit /b 1
)
if not exist "answerly-server.js" (
  echo [FAIL] answerly-server.js missing.
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { $a=Invoke-RestMethod http://127.0.0.1:5185/answerly/health -TimeoutSec 2; if($a.ok -and $a.app -eq 'truescale') { exit 0 }; exit 2 } catch { exit 1 }"
if %ERRORLEVEL%==0 (
  echo TrueScale bridge already running on http://127.0.0.1:5185
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0free-port.ps1" >nul 2>&1

echo.
echo Starting TrueScale + Answerly bridge on http://127.0.0.1:5185
echo Leave this window open while working.
echo App:    http://127.0.0.1:5185/
echo Health: http://127.0.0.1:5185/answerly/health
echo.
node answerly-server.js
echo.
echo Answerly bridge stopped.
pause
exit /b

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
exit /b 0
