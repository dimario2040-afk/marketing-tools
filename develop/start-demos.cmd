@echo off
rem Запуск обоих демо-кейсов витрины /develop вживую.
rem Закройте открывшиеся окна консолей, чтобы остановить серверы.

setlocal
echo [1/3] Кейс 1 «Поток» (React, dev-сервер :5173)...
start "demo-1 Potok :5173" cmd /k "cd /d %~dp0ai-automation && npm run dev -- --host 127.0.0.1"

echo [2/3] Кейс 6 «Белая линия» (Express :4300)...
start "demo-6 dental :4300" cmd /k "cd /d %~dp0dental-network && npm start"

echo [3/3] Открываю в браузере...
timeout /t 8 /nobreak >nul
start http://127.0.0.1:5173
start http://127.0.0.1:4300

echo.
echo Готово. Оба демо запущены:
echo   Кейс 1 «Поток»       -^>  http://127.0.0.1:5173
echo   Кейс 6 «Белая линия» -^>  http://127.0.0.1:4300
echo.
echo Остановка: закройте оба окна консолей серверов.
endlocal
