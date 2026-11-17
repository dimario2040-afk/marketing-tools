@echo off
rem Запуск всех демо-кейсов витрины /develop вживую.
rem Закройте открывшиеся окна консолей, чтобы остановить серверы.

setlocal
echo [1/5] Кейс 1 «Поток» (React, dev-сервер :5173)...
start "demo-1 Potok :5173" cmd /k "cd /d %~dp0ai-automation && npm run dev -- --host 127.0.0.1"

echo [2/5] Кейс 2 «69°» арктический отель (:4400)...
start "demo-2 arctic :4400" cmd /k "cd /d %~dp0arctic-hotel && npm start"

echo [3/5] Кейс 3 «ФОРМА» архбюро (:4500)...
start "demo-3 forma :4500" cmd /k "cd /d %~dp0architecture-studio && npm start"

echo [4/5] Кейс 6 «Белая линия» (Express :4300)...
start "demo-6 dental :4300" cmd /k "cd /d %~dp0dental-network && npm start"

echo [5/5] Открываю в браузере...
timeout /t 8 /nobreak >nul
start http://127.0.0.1:5173
start http://127.0.0.1:4400
start http://127.0.0.1:4500
start http://127.0.0.1:4300

echo.
echo Готово. Все демо запущены:
echo   Кейс 1 «Поток»       -^>  http://127.0.0.1:5173
echo   Кейс 2 «69°»         -^>  http://127.0.0.1:4400
echo   Кейс 3 «ФОРМА»       -^>  http://127.0.0.1:4500
echo   Кейс 6 «Белая линия» -^>  http://127.0.0.1:4300
echo.
echo Остановка: закройте окна консолей серверов.
endlocal
