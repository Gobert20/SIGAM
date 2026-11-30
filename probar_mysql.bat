@echo off
title Bateria de Pruebas MySQL - Servicios Agricolas
echo =======================================================
echo   Ejecutando Bateria de Pruebas Automatizadas
echo   Base de Datos: servicios_agricolas (MySQL / MariaDB)
echo =======================================================
echo.
cd /d "%~dp0"
node backend\ejecutar_bateria_pruebas.js
echo.
pause
