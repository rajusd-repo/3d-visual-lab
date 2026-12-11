@echo off
rem Answerly bridge + static host for PanelPDP.
cd /d "%~dp0"
title PanelPDP — Answerly Bridge

where node >nul 2>&1 || call :refresh_path
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Install LTS from https://nodejs.org then run Setup PanelPDP.bat.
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

powershell -NoProfile -Command "try { $a=Invoke-RestMethod http://127.0.0.1:5186/answerly/health -TimeoutSec 2; if($a.ok -and $a.app -eq 'panelpdp') { exit 0 }; exit 2 } catch { exit 1 }"
if %ERRORLEVEL%==0 (
  echo PanelPDP bridge already running on http://127.0.0.1:5186
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0free-port.ps1" >nul 2>&1

echo.
echo Starting PanelPDP + Answerly bridge on http://127.0.0.1:5186
echo Leave this window open while working.
echo App:    http://127.0.0.1:5186/
echo Health: http://127.0.0.1:5186/answerly/health
echo.
node answerly-server.js
echo.
echo Answerly bridge stopped.
pause
exit /b

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
exit /b 0
