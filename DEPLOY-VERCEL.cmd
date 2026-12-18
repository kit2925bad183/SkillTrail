@echo off
setlocal
cd /d "%~dp0"
echo SkillTrail KIT production setup
echo Read VERCEL-SETUP.txt first. Keep your owner key and all student records outside this folder.
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 including npm, then reopen this file.
  pause
  exit /b 1
)
node tools\deploy.mjs
if errorlevel 1 echo Hosting did not finish. Read the message above before retrying.
pause
