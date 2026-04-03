@echo off
chcp 65001 > nul
echo.
echo =============================================
echo   미국 주식 대시보드 시작 중...
echo =============================================
echo.
cd /d "%~dp0"
python server.py
pause
