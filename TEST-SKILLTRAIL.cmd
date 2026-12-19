@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" --test tests/campus.test.mjs tests/server.test.mjs tests/identity.test.mjs tests/studio.test.mjs tests/removal.test.mjs tests/kit.test.mjs tests/hosted.test.mjs tests/classes.test.mjs tests/tour.test.mjs tests/whatsapp.test.mjs tests/learning.test.mjs tests/deployment.test.mjs tests/streaks.test.mjs tests/render.test.mjs
) else (
  node --test tests/campus.test.mjs tests/server.test.mjs tests/identity.test.mjs tests/studio.test.mjs tests/removal.test.mjs tests/kit.test.mjs tests/hosted.test.mjs tests/classes.test.mjs tests/tour.test.mjs tests/whatsapp.test.mjs tests/learning.test.mjs tests/deployment.test.mjs tests/streaks.test.mjs tests/render.test.mjs
)
pause
