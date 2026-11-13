@echo off
rem Runs PixelParfait straight from this folder, without installing.
cd /d "%~dp0app"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 pixelpret.py %*
) else (
  python pixelpret.py %*
)
