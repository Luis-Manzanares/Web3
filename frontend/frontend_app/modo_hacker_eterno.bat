@echo off
echo ==========================================================
echo   CONFIGURANDO CONSOLA VERDE NEON (PERMANENTE)
echo ==========================================================
echo.
echo   Cambiando el registro de Windows para el usuario actual...

REM El valor 0x0a significa: 0 (Fondo Negro) y a (Texto Verde Claro/Neon)
reg add "HKCU\Console" /v ScreenColors /t REG_DWORD /d 0x0a /f

echo.
echo   [LISTO] Ahora cierra esta ventana.
echo   La proxima vez que abras CUALQUIER cmd, sera verde.
echo.
pause