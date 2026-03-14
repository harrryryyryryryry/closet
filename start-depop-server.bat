@echo off
title Depop Puppeteer Server
echo Starting Depop Puppeteer Server...
echo.
cd /d "%~dp0"
node depop-puppeteer-server.mjs
pause
