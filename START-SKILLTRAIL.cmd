@echo off
setlocal
cd /d "%~dp0"
title SkillTrail - local workspace
echo Starting SkillTrail. Leave this window open while you use the app.
if not exist "dist\index.html" (
  echo Extract the entire ZIP first. Keep the SkillTrail folder together.
  pause
  exit /b 1
)
if exist "runtime\node.exe" (
  "runtime\node.exe" "server.mjs" --open
) else (
  where node >nul 2>nul
  if errorlevel 1 (
    echo The runtime is missing. Extract the full Windows ZIP or install Node.js 24.
    pause
    exit /b 1
  )
  node "server.mjs" --open
)
if errorlevel 1 pause
