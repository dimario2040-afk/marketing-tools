@echo off
rem Запуск всех демо-кейсов витрины /develop вживую.
rem Закройте открывшиеся окна консолей, чтобы остановить серверы.

setlocal
echo [1/11] Кейс 1 «Поток» (React, dev-сервер :5173)...
start "demo-1 Potok :5173" cmd /k "cd /d %~dp0ai-automation && npm run dev -- --host 127.0.0.1"

echo [2/11] Кейс 2 «БЕРЕГ» морской глампинг (:4400)...
start "demo-2 arctic :4400" cmd /k "cd /d %~dp0arctic-hotel && npm start"

echo [3/11] Кейс 3 NEON LAB архбюро (:4500)...
start "demo-3 neon :4500" cmd /k "cd /d %~dp0architecture-studio && npm start"

echo [4/11] Кейс 4 «СИГНАЛ» AI-лидогенерация (:4600)...
start "demo-4 signal :4600" cmd /k "cd /d %~dp0lead-signal && npm start"

echo [5/11] Кейс 5 «КАРТРИДЖ» генератор 8-битных игр (:4700)...
start "demo-5 cartridge :4700" cmd /k "cd /d %~dp0cartridge && npm start"

echo [6/11] Кейс 6 «Белая линия» (Express :4300)...
start "demo-6 dental :4300" cmd /k "cd /d %~dp0dental-network && npm start"

echo [7/11] Кейс 7 «ЗДОРОВО ЖИТЬ» еда и привычки (:4900)...
start "demo-7 healthy :4900" cmd /k "cd /d %~dp0healthy-living && npm start"

echo [8/11] Кейс 8 «МОСТОСТРОЙ-19» мосты, метро и тоннели (:5000)...
start "demo-8 mostostroy :5000" cmd /k "cd /d %~dp0mostostroy-19 && npm start"

echo [9/11] Кейс 9 «ОБЖИГ» керамическая мастерская (:4950)...
start "demo-9 obzhig :4950" cmd /k "cd /d %~dp0obzhig && npm start"

echo [10/11] Кейс 10 «ТИХИЙ ДВОР» приют и чайная (:4800)...
start "demo-10 shelter :4800" cmd /k "cd /d %~dp0animal-shelter && npm start"

echo [11/11] Открываю в браузере...
timeout /t 8 /nobreak >nul
start http://127.0.0.1:5173
start http://127.0.0.1:4400
start http://127.0.0.1:4500
start http://127.0.0.1:4600
start http://127.0.0.1:4700
start http://127.0.0.1:4300
start http://127.0.0.1:4900
start http://127.0.0.1:5000
start http://127.0.0.1:4950
start http://127.0.0.1:4800

echo.
echo Готово. Все демо запущены:
echo   Кейс 1 «Поток»         -^>  http://127.0.0.1:5173
echo   Кейс 2 «БЕРЕГ»         -^>  http://127.0.0.1:4400
echo   Кейс 3 NEON LAB        -^>  http://127.0.0.1:4500
echo   Кейс 4 «СИГНАЛ»        -^>  http://127.0.0.1:4600
echo   Кейс 5 «КАРТРИДЖ»      -^>  http://127.0.0.1:4700
echo   Кейс 6 «Белая линия»   -^>  http://127.0.0.1:4300
echo   Кейс 7 «ЗДОРОВО ЖИТЬ»  -^>  http://127.0.0.1:4900
echo   Кейс 8 «МОСТОСТРОЙ-19» -^>  http://127.0.0.1:5000
echo   Кейс 9 «ОБЖИГ»         -^>  http://127.0.0.1:4950
echo   Кейс 10 «ТИХИЙ ДВОР»   -^>  http://127.0.0.1:4800
echo.
echo Остановка: закройте окна консолей серверов.
endlocal
