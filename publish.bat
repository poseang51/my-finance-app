@echo off
rem ============================================================
rem  MY FINANCE APP - publish the latest version to the website
rem  Double-click this file. It checks the app, saves your changes
rem  and sends them to GitHub. About 2 minutes later the website
rem  https://poseang51.github.io/my-finance-app/ is updated.
rem ============================================================
title MY FINANCE APP - Publish
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it from https://git-scm.com and try again.
  goto fail
)
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and try again.
  goto fail
)
if not exist "node_modules" (
  echo Installing packages, please wait...
  call npm install
  if errorlevel 1 goto fail
)

echo.
echo [1/3] Checking that the app builds without errors...
call npm run build >build-check.log 2>&1
if errorlevel 1 (
  type build-check.log
  del build-check.log
  echo.
  echo The app has an error, so nothing was published. Send this window to Claude.
  goto fail
)
del build-check.log
echo       OK

echo.
echo [2/3] Saving changes...
git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -q -m "Update %date% %time:~0,5%"
  echo       Saved new changes.
) else (
  echo       No new changes to save.
)

echo.
echo [3/3] Sending to GitHub...
git push origin main
if errorlevel 1 (
  echo.
  echo Sending failed. Check the internet, or sign in to GitHub if a window asks, then run this again.
  goto fail
)

echo.
echo ============================================================
echo  Done! The website updates in about 2 minutes:
echo  https://poseang51.github.io/my-finance-app/
echo  On phones and other computers: open the app, then close and
echo  open it again (or press Ctrl+Shift+R) to get the new version.
echo ============================================================
start "" "https://github.com/poseang51/my-finance-app/actions"
pause
exit /b 0

:fail
echo.
pause
exit /b 1