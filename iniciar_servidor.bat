@echo off
title Servidor SIGAM - Agricola Santa Marta y Zuniga (MySQL)
echo =======================================================
echo   Iniciando Servidor SIGAM (Node.js + MySQL / MariaDB)
echo =======================================================
echo.

:: Verificar si MySQL de XAMPP está corriendo
netstat -ano | findstr :3306 >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Iniciando motor MySQL local de XAMPP...
    if exist "C:\Users\admin\Desktop\XAMPP\mysql\bin\mysqld.exe" (
        start "" /b "C:\Users\admin\Desktop\XAMPP\mysql\bin\mysqld.exe" --defaults-file="C:\Users\admin\Desktop\XAMPP\mysql\bin\my.ini" --standalone --console
        timeout /t 3 /nobreak >nul
    ) else if exist "C:\xampp\mysql\bin\mysqld.exe" (
        start "" /b "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini" --standalone --console
        timeout /t 3 /nobreak >nul
    )
)

cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    node backend\server.js
) else (
    if exist "C:\Program Files\nodejs\node.exe" (
        "C:\Program Files\nodejs\node.exe" backend\server.js
    ) else if exist "C:\laragon\bin\nodejs\node-v22\node.exe" (
        "C:\laragon\bin\nodejs\node-v22\node.exe" backend\server.js
    ) else (
        echo [ERROR] No se encontro Node.js instalado en el sistema.
        echo Por favor instale Node.js o verifique el PATH.
        pause
        exit /b 1
    )
)
pause
