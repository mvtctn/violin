@echo off
rem VibeGit CLI: goi vgit da cai tren may (%USERPROFILE%\.vibegit\bin). Co the commit hoac xoa file nay.
if exist "%USERPROFILE%\.vibegit\bin\vgit.cmd" (
  call "%USERPROFILE%\.vibegit\bin\vgit.cmd" %*
  exit /b %errorlevel%
)
echo [VibeGit] May nay chua cai vgit. Mo PowerShell va chay:
echo   irm https://api.vigebit.com/install.ps1 ^| iex
exit /b 1
