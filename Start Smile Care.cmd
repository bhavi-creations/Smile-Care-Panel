@echo off
setlocal
cd /d "%~dp0"
title Smile Care Panel
if not exist "node_modules\pg\package.json" (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 goto failure
)
node server.js
if errorlevel 1 goto failure
exit /b 0

:failure
echo.
echo Could not start Smile Care. Check the message above and README-DEVELOPER.md.
pause
exit /b 1
