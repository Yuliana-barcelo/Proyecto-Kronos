@echo off
cd /d "%~dp0"
echo ================================================
echo   KRONOS - Instalacion y ejecucion
echo   Subred Norte E.S.E.
echo ================================================
echo.

python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python no esta instalado.
    echo Descargalo desde https://www.python.org/downloads/
    pause
    exit /b
)

echo Instalando dependencias...
pip install flask flask-cors requests --quiet

echo.
echo ------------------------------------------------
echo  Elige como ejecutar KRONOS:
echo   1) Interfaz WEB  (recomendada)
echo   2) Interfaz CLI  (terminal)
echo ------------------------------------------------
set /p opcion="Opcion (1 o 2): "

if "%opcion%"=="1" (
    echo.
    echo Iniciando servidor web...
    echo Abre tu navegador en: http://localhost:5000
    echo.
    python "%~dp0server.py"
) else (
    echo.
    echo Iniciando interfaz de terminal...
    echo.
    python "%~dp0main.py"
)

pause
