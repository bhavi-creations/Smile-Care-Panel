@echo off
setlocal
cd /d "%~dp0"
title Smile Care Panel
rem Local XAMPP only: starts the private PostgreSQL database in .local and opens the panel.
rem The live server does not need this file. It uses the database in .env.

set "PGBIN=%PG_BIN%"
if not defined PGBIN for /d %%v in ("%ProgramFiles%\PostgreSQL\*") do set "PGBIN=%%v\bin"
set "DBPORT=55432"
if exist ".local\postgres-port.txt" set /p DBPORT=<".local\postgres-port.txt"
for %%I in (.) do set "FOLDER=%%~nxI"

if exist ".env" goto open
if not exist ".local\postgres\PG_VERSION" (
  echo No local database found in .local\postgres.
  echo Copy .env.example to .env and enter your PostgreSQL details.
  goto failure
)
"%PGBIN%\pg_ctl.exe" -D ".local\postgres" status >nul 2>&1
if not errorlevel 1 goto open
"%PGBIN%\pg_ctl.exe" -D ".local\postgres" -l ".local\postgres.log" -o "-p %DBPORT% -h 127.0.0.1" -w start
if errorlevel 1 goto failure

:open
start "" "http://localhost/%FOLDER%/"
exit /b 0

:failure
echo.
echo Could not start Smile Care. Check the message above and README-DEVELOPER.md.
pause
exit /b 1
