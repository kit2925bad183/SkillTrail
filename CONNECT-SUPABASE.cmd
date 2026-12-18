@echo off
setlocal
cd /d "%~dp0"
node tools\connect-supabase.mjs
pause
