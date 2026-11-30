@echo off
title Transferir Base de Datos a MySQL - Servicios Agricolas
echo =======================================================
echo   Exportando y transfiriendo Base de Datos a MySQL
echo   Base de Datos destino: servicios_agricolas
echo =======================================================
echo.
cd /d "%~dp0"
node backend\migrar_sqlite_a_mysql.js
pause
