@echo off
rem ============================================================
rem  MY FINANCE APP - start the app on this computer
rem  Double-click this file. The app opens in your browser at
rem  http://localhost:5173  Close this window to stop the app.
rem ============================================================
title MY FINANCE APP
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo First start: installing packages, please wait...
  call npm install
  if errorlevel 1 (
    echo Installing packages failed.
    pause
    exit /b 1
  )
)

echo Starting MY FINANCE APP... the browser opens by itself.
echo Keep this window open while you use the app. Close it to stop.
call npm run dev -- --open
pause
