@echo off
chcp 65001 >nul
title Recibos Contables Guatemala - Logs del Servidor
cd /d "%~dp0"

echo ======================================================
echo   Recibos Contables Guatemala
echo   Iniciando servidor local con logs visibles...
echo ======================================================
echo.

set "NODE_BIN="
where node >nul 2>&1 && set "NODE_BIN=node"
if not defined NODE_BIN if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_BIN if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles(x86)%\nodejs\node.exe"

if not defined NODE_BIN (
  echo [ERROR] No se encontro Node.js instalado en este equipo.
  echo Por favor instale Node.js desde https://nodejs.org/ y vuelva a intentar.
  echo.
  pause
  exit /b 1
)

"%NODE_BIN%" server.js --abrir
echo.
pause
