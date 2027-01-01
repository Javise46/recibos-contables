@echo off
chcp 65001 >nul
title Instalar Acceso Directo - Recibos Contables Guatemala
cd /d "%~dp0"

echo ==============================================================
echo   Recibos Contables Guatemala - Configuracion de Acceso Directo
echo ==============================================================
echo.
echo Carpeta actual de la aplicacion:
echo   %CD%
echo.
echo Actualizando el acceso directo con la ruta de esta computadora
echo y creando el icono en el Escritorio...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\generar-lanzador.ps1" -CrearEnEscritorio
if errorlevel 1 (
  echo.
  echo [ERROR] No se pudo crear el acceso directo automaticamente.
  echo Puede iniciar la aplicacion directamente con Iniciar-Recibos.bat.
  echo.
  pause
  exit /b 1
)

echo.
set "TIENE_NODE="
where node >nul 2>&1 && set "TIENE_NODE=1"
if not defined TIENE_NODE if exist "%ProgramFiles%\nodejs\node.exe" set "TIENE_NODE=1"
if not defined TIENE_NODE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "TIENE_NODE=1"

if defined TIENE_NODE (
  echo [OK] Node.js detectado correctamente en este equipo.
) else (
  echo [AVISO] No se detecto Node.js instalado en esta computadora.
  echo Para abrir la aplicacion desde el acceso directo, instale Node.js
  echo gratis desde: https://nodejs.org/
)

echo.
echo ==============================================================
echo   Listo! Ya puede abrir "Recibos Contables" desde el Escritorio
echo   o desde esta carpeta.
echo ==============================================================
echo.
pause
