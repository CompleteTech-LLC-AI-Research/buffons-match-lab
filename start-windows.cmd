@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer, then run this file again.
 pause
 exit /b 1
)
set NEED_DEPS=0
if not exist node_modules\three\build\three.module.js set NEED_DEPS=1
if not exist node_modules\@dimforge\rapier3d-compat\rapier.es.js set NEED_DEPS=1
if "%NEED_DEPS%"=="1" (
 echo Installing pinned 3D rendering and rigid-body physics dependencies...
 call npm install --ignore-scripts --no-audit --no-fund
 if errorlevel 1 echo Dependency installation failed. The mathematical lab will still run in Canvas preview mode.
)
node scripts\serve.mjs --open
pause
