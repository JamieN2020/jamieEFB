@echo off
rem Starts the desktop version of JamieEFB. The first run downloads Electron.
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo JamieEFB desktop needs Node.js. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)
if not exist "node_modules\electron" (
  echo Setting up. This happens once and can take a few minutes.
  call npm ci
  if errorlevel 1 (
    echo Setup failed. Check your internet connection and run this again.
    pause
    exit /b 1
  )
)
call npm start
if errorlevel 1 pause
