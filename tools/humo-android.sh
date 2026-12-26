#!/usr/bin/env bash
# Instala el APK en el emulador, lo abre y comprueba que no se cierre.
set -eu
mkdir -p capturas
adb install -r salida/mercado-y-comuna.apk
adb logcat -c
adb shell am start -W -n ar.mercadoycomuna/.MainActivity
sleep 25
adb exec-out screencap -p > capturas/android-menu.png
adb shell am force-stop ar.mercadoycomuna
adb shell am start -W -n ar.mercadoycomuna/.MainActivity --es vista muestra
sleep 40
adb exec-out screencap -p > capturas/android-muestra.png
adb shell pidof ar.mercadoycomuna
adb logcat -d | grep -o "MUESTRA .*" | tail -3
adb logcat -d | grep -E "chromium.*(CONSOLE|ERROR)|AndroidRuntime" | tail -30 || true
! adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught"
