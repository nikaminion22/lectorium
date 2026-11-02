@echo off
REM Portable toolchain: Node lives outside the system PATH.
REM Run from the repo folder: corepack picks the pnpm version from the package.json
REM next to the current directory, and this wrapper is also called from the parent folder.
cd /d "%~dp0"
set "NODE_HOME=C:\Users\1\.tooling\node-v24.20.0-win-x64"
set "PATH=%NODE_HOME%;%PATH%"
"%NODE_HOME%\pnpm.CMD" --dir "%~dp0apps\web" %*
