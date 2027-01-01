@echo off
setlocal
title ThiThu - Kiem tra dong bo
echo Kiem tra ket noi den GitHub. Khong thay doi danh sach hoc sinh.
call "%~dp0Mo-Quan-Tri.cmd" --check
set "THITHU_RESULT=%ERRORLEVEL%"
if "%THITHU_RESULT%"=="0" (
  echo Da doc va xac minh danh sach. Day la phep thu chi doc, khong gui ma.
) else (
  echo Kiem tra mang, Node.js va Git theo tep Huong-dan.txt.
)
if not "%~1"=="--quiet" pause
endlocal & exit /b %THITHU_RESULT%
