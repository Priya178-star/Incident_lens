@echo off
title IncidentLens Launcher
cd /d "%~dp0"
echo Starting IncidentLens (Backend + Frontend)...
start "IncidentLens Browser" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:5173"
npm start
pause
