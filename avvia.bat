@echo off
cd /d "%~dp0"
echo Apri http://localhost:3000 nel browser. Chiudi questa finestra per spegnere il server.
".tools\node\node.exe" server\index.js
pause
