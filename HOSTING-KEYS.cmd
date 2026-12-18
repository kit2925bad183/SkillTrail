@echo off
setlocal
cd /d "%~dp0"
node tools\hosting-keys.mjs
pause
