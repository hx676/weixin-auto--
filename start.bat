@echo off
setlocal

cd /d "%~dp0"
title WeChat Layout Assistant

echo.
echo ========================================
echo   WeChat Layout Assistant - Startup
echo ========================================
echo.

where node.exe >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Please install Node.js 18+ first.
  echo.
  pause
  exit /b 1
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Please check your Node.js installation.
  echo.
  pause
  exit /b 1
)

if not exist "package.json" (
  echo [ERROR] package.json was not found in the current directory.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] node_modules not found. Installing dependencies first...
  echo.

  if exist "package-lock.json" (
    call npm.cmd ci
  ) else (
    call npm.cmd install
  )

  if errorlevel 1 (
    echo.
    echo [ERROR] Failed to install dependencies.
    echo.
    pause
    exit /b 1
  )
)

echo [INFO] Starting development environment...
echo [INFO] Close the window or press Ctrl+C to stop.
echo.

call npm.cmd run dev
set EXIT_CODE=%ERRORLEVEL%

echo.
if not "%EXIT_CODE%"=="0" (
  echo [ERROR] Startup failed with exit code: %EXIT_CODE%
) else (
  echo [INFO] Process exited normally.
)
echo.
pause
exit /b %EXIT_CODE%
