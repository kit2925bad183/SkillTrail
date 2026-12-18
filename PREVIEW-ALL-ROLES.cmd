@echo off
cd /d "%~dp0"
if not exist "dist\index.html" (
 echo In this source directory run npm ci and npm run build first.
 pause
 exit /b 1
)
node tools\preview.mjs --open
pause
