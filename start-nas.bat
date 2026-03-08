@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title NAS Web App - Server and Tunnel

echo =========================================
echo       Starting NAS Web Application
echo =========================================
echo.

:: Kill any stale processes from a previous run
echo [CLEANUP] Stopping any previous NAS processes...
taskkill /IM ngrok.exe > nul 2>&1
ping 127.0.0.1 -n 3 > nul
taskkill /IM ngrok.exe /F > nul 2>&1
taskkill /IM node.exe /F > nul 2>&1
ping 127.0.0.1 -n 4 > nul

:: Check for ngrok
if not exist "ngrok.exe" (
    echo [INFO] ngrok.exe not found in current directory.
    echo Downloading ngrok...
    powershell -Command "Invoke-WebRequest -Uri 'https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-amd64.zip' -OutFile 'ngrok.zip'"
    
    if exist "ngrok.zip" (
        echo Extracting ngrok...
        powershell -Command "Expand-Archive -Path 'ngrok.zip' -DestinationPath '.' -Force"
        del ngrok.zip
    ) else (
        echo [ERROR] Failed to download ngrok. Please download it manually from https://ngrok.com/
        pause
        exit /b 1
    )
)

:: Read ngrok_api_key from .env if it exists
if exist ".env" (
    for /f "tokens=1,2 delims==" %%A in (.env) do (
        if "%%A"=="ngrok_api_key" (
            set RAW_KEY=%%~B
            set RAW_KEY=!RAW_KEY:"=!
            for /f "tokens=* delims= " %%C in ("!RAW_KEY!") do set NGROK_API_KEY=%%C
        )
    )
)

if defined NGROK_API_KEY (
    echo [INFO] Authenticating ngrok using token from .env...
    ngrok.exe config add-authtoken "!NGROK_API_KEY!"
) else (
    echo [WARNING] No ngrok_api_key found in .env. Tunnel may require authentication.
)

echo.
echo 1. Starting local Node.js server in the background...
start "NAS Server" /B cmd /c "node server.js"

echo 2. Waiting for server to initialize...
ping 127.0.0.1 -n 4 > nul

echo.
echo 3. Starting Ngrok Tunnel on port 3000...
echo.
echo [=================================== IMPORTANT ===================================]
echo  Your NAS URL will be sent to your phone via ntfy automatically.
echo  Press CTRL+C at any time to stop the tunnel.
echo [=============================================================================]
echo.

ngrok.exe http 3000

echo.
echo Ngrok closed. Stopping background Node.js server...
taskkill /IM node.exe /F > nul 2>&1
echo Done.
pause
