@echo off
rem PixelParfait setup for Windows. Double-click this file.
rem The work is done by windows\install.ps1 (PowerShell is part of every Windows).
if not exist "%~dp0windows\install.ps1" (
  echo The PixelParfait files are missing.
  echo Unzip the whole PixelParfait folder first: right-click the zip ^> Extract All.
  echo Then double-click install_windows.bat inside the unzipped folder.
  echo.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\install.ps1"
