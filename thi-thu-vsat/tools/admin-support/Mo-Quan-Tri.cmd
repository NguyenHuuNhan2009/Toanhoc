@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "THITHU_MODE="
if /i "%~1"=="--check" set "THITHU_MODE=--check"
if /i "%~1"=="--check-local" set "THITHU_MODE=--check-local"
if /i "%~1"=="--no-browser" set "THITHU_MODE=--no-browser"
if not "%~1"=="" if not defined THITHU_MODE goto usage
if not "%~2"=="" goto usage
if not defined THITHU_MODE title ThiThu - Dong bo truc tiep qua CMD
set "THITHU_SYNC=%~dp0dong-bo.cjs"
if not exist "%THITHU_SYNC%" goto missing
set "THITHU_PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%THITHU_PS%" goto missingps
rem Keep paths as data. Never read or pass the administrator's JSON file.
rem Explorer may have neither Node nor Git on PATH. Prefer the installed runtime.
"%THITHU_PS%" -NoLogo -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; $node=$null; $git=$null;" ^
  "function Find-Tools([string]$root) {" ^
  "  if (!$root) { return };" ^
  "  $n=Join-Path $root 'dependencies\node\bin\node.exe'; $g=Join-Path $root 'dependencies\native\git\cmd\git.exe';" ^
  "  if ((Test-Path -LiteralPath $n -PathType Leaf) -and (Test-Path -LiteralPath $g -PathType Leaf)) { $script:node=$n; $script:git=$g }" ^
  "};" ^
  "try {" ^
  "  $selection=Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\selected-framework';" ^
  "  if (Test-Path -LiteralPath $selection -PathType Leaf) {" ^
  "    $root=[IO.File]::ReadAllText($selection).Trim();" ^
  "    $apps=Join-Path $env:ProgramFiles 'WindowsApps';" ^
  "    if ([IO.Path]::GetDirectoryName($root) -eq $apps -and [IO.Path]::GetFileName($root) -match '^OpenAI\.CodexPrimaryRuntime[.0-9a-z_-]*__3k8sg7r9htsxt$') { Find-Tools $root }" ^
  "  }" ^
  "} catch {};" ^
  "if (!$node) { try {" ^
  "  foreach ($entry in (Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction Stop | Sort-Object Version -Descending)) {" ^
  "    Find-Tools $entry.InstallLocation; if ($node) {break}" ^
  "  }" ^
  "} catch {} };" ^
  "if (!$node) {$node=(Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source};" ^
  "if (!$git) {$git=(Get-Command git.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source};" ^
  "if (!$node -or !$git) {Write-Host 'Can Node.js 20 tro len va Git for Windows. Kiem tra lai ban cai tren may.'; exit 2};" ^
  "$version=(& $node --version); if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 20) {Write-Host 'Can Node.js tu phien ban 20 tro len.'; exit 2};" ^
  "$gitVersion=(& $git --version); if ($LASTEXITCODE -ne 0) {Write-Host 'Khong chay duoc Git for Windows.'; exit 2};" ^
  "if ($env:THITHU_MODE -eq '--check-local') {" ^
  "  & $node --check $env:THITHU_SYNC; if ($LASTEXITCODE -ne 0) {exit 3};" ^
  "  Write-Host ('OK | Node.js '+$version+' | '+$gitVersion+' | dong-bo.cjs'); exit 0" ^
  "};" ^
  "if (!$env:THITHU_MODE) {" ^
  "  Write-Host 'ThiThu V-SAT | Quan tri ma hoc sinh' -ForegroundColor Cyan;" ^
  "  Write-Host 'Giu the cu neu co ban cho. Dang nhap o trang Quan tri tren may de nhan ban cho.';" ^
  "  & $node $env:THITHU_SYNC $git" ^
  "} else { & $node $env:THITHU_SYNC $git $env:THITHU_MODE };" ^
  "exit $LASTEXITCODE"
set "THITHU_RESULT=%ERRORLEVEL%"
if "%THITHU_RESULT%"=="0" exit /b 0
goto failed

:missing
echo Thieu dong-bo.cjs. Hay giai nen ca thu muc ThiThu-QuanTri va mo lai.
set "THITHU_RESULT=3"
goto failed

:missingps
echo Khong tim thay Windows PowerShell tren may nay.
set "THITHU_RESULT=2"

:failed
if defined THITHU_MODE exit /b %THITHU_RESULT%
echo.
echo Chua the bat dong bo. Xem Huong-dan.txt hoac mo trang quan tri thu cong:
echo https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?quantri=1
pause
exit /b %THITHU_RESULT%

:usage
echo Mo-Quan-Tri.cmd [--check-local ^| --check ^| --no-browser]
echo   --check-local   Kiem tra Node.js, Git va dong-bo.cjs tren may.
echo   --check         Kiem tra ket noi voi GitHub, khong thay doi danh sach.
echo   --no-browser    Bat dong bo va giu nguyen the quan tri dang mo.
if /i "%~1"=="--help" exit /b 0
exit /b 64
