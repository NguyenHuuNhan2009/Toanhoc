@echo off
setlocal EnableExtensions DisableDelayedExpansion
title ThiThu - Dang video bai giang
set "THITHU_VIDEO_SCRIPT=%~dp0video-publisher.cjs"
if not exist "%THITHU_VIDEO_SCRIPT%" goto missing
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command ^
  "$ErrorActionPreference='Stop'; $videoNode=$null; $videoGit=$null;" ^
  "foreach ($pkg in (Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Version -Descending)) {" ^
  "  $n=Join-Path $pkg.InstallLocation 'dependencies\node\bin\node.exe'; $g=Join-Path $pkg.InstallLocation 'dependencies\native\git\cmd\git.exe';" ^
  "  if ((Test-Path -LiteralPath $n) -and (Test-Path -LiteralPath $g)) {$videoNode=$n; $videoGit=$g; break}" ^
  "};" ^
  "if (!$videoNode) {$videoNode=(Get-Command node.exe -ErrorAction SilentlyContinue).Source};" ^
  "if (!$videoGit) {$videoGit=(Get-Command git.exe -ErrorAction SilentlyContinue).Source};" ^
  "if (!$videoNode -or !$videoGit) {Write-Host 'Can cai Node.js 22+ va Git for Windows.'; exit 2};" ^
  "Write-Host 'Giu cua so nay mo. Dang nhap quan tri tren web, vao Video bai giang > Tai video len.' -ForegroundColor Cyan;" ^
  "& $videoNode $env:THITHU_VIDEO_SCRIPT $videoGit; exit $LASTEXITCODE"
pause
exit /b
:missing
echo Hay giai nen ca thu muc truoc khi mo Mo-Dang-Video.cmd.
pause
