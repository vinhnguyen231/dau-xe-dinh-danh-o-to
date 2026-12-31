@echo off
cd /d "%~dp0"
where pyw >nul 2>nul
if errorlevel 1 (start "" /min py dau_xe.py) else (start "" pyw dau_xe.py)
