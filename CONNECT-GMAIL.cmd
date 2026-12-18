@echo off
setlocal
cd /d "%~dp0"
if not defined OWNER_EMAIL set /p "OWNER_EMAIL=Administrator email  "
node tools\connect-gmail.mjs
pause
