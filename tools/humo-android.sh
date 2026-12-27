#!/usr/bin/env bash
# Instala el APK en el emulador, lo abre y comprueba que no se cierre.
set -eu
mkdir -p capturas
adb install -r salida/lucha-de-clases.apk
adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c
adb shell am start -W -n ar.mercadoycomuna/.MainActivity
sleep 25
adb exec-out screencap -p > capturas/android-menu.png
# El menú tiene la campaña y dice la misma versión que el paquete.
MENU=$(adb logcat -d | grep -o 'MENU 2\.0\.[0-9]* [^"]*' | tail -1)
echo "$MENU"
echo "$MENU" | grep -q 'Campa'
V=$(adb shell dumpsys package ar.mercadoycomuna | grep -o 'versionName=.*' | head -1 | cut -d= -f2 | tr -d '\r')
echo "$MENU" | grep -qF "MENU $V "
adb shell am force-stop ar.mercadoycomuna
adb shell am start -W -n ar.mercadoycomuna/.MainActivity --es vista observar
sleep 45
adb exec-out screencap -p > capturas/android-partida.png
adb shell pidof ar.mercadoycomuna
adb logcat -d | grep -o "RITMO .*" | tail -3
adb logcat -d | grep -E "chromium.*(CONSOLE|ERROR)|AndroidRuntime" | tail -30 || true
! adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught"
