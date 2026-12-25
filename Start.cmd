@echo off
setlocal
cd /d "%~dp0"
set "TRIP_BROWSER=--open"
if /i "%~1"=="--no-open" set "TRIP_BROWSER="

node.exe -e "require('node:sqlite')" >nul 2>&1
if not errorlevel 1 (
  node.exe "%~dp0server.cjs" %TRIP_BROWSER%
  goto :done
)

for /f "usebackq delims=" %%N in (`powershell.exe -NoProfile -Command "foreach ($pkg in (Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*')) { $candidate=Join-Path $pkg.InstallLocation 'dependencies/node/bin/node.exe'; if (Test-Path -LiteralPath $candidate) { $candidate; break } }"`) do set "TRIP_NODE=%%N"
if defined TRIP_NODE (
  "%TRIP_NODE%" "%~dp0server.cjs" %TRIP_BROWSER%
  goto :done
)

if defined TRIP_BROWSER start "" "%~dp0public\index.html"
exit /b 0

:done
if errorlevel 1 pause
