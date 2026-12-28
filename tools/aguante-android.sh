#!/usr/bin/env bash
# Instala el APK, lo abre, mira una partida y sale y vuelve seis veces. Dice en qué paso se cortó y cuánta memoria usa.
set -u
A=ar.mercadoycomuna
vivo() {
  if ! pgrep -f 'qemu-system' >/dev/null || ! adb shell true 2>/dev/null; then
    echo "CORTE en: $1 (se cayó el emulador)"; free -m | head -2; sudo dmesg | grep -iE 'oom|killed|segfault' | tail -5; exit 1
  fi
  local p; p=$(adb shell pidof $A | tr -d '\r')
  [ -n "$p" ] || { echo "CORTE en: $1 (se cerró el juego)"; adb logcat -d | grep -E 'FATAL|lowmemorykiller|Fatal signal' | tail -8; exit 1; }
  echo "bien $1 | juego: $(adb shell dumpsys meminfo $A | grep -m1 'TOTAL PSS' | awk '{print int($3/1024)}') MB | emulador: $(ps -o rss= -p "$(pgrep -of qemu-system)" | awk '{print int($1/1024)}') MB"
}
adb install -r "$1" >/dev/null && adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am start -W -n $A/.MainActivity >/dev/null; sleep 25; vivo menu
adb shell am force-stop $A; adb shell am start -W -n $A/.MainActivity --es vista observar >/dev/null; sleep 40; vivo partida
for i in 1 2 3 4 5 6; do
  adb shell input keyevent KEYCODE_HOME; sleep 4; adb shell am start -n $A/.MainActivity >/dev/null 2>&1; sleep 6; vivo "vuelta $i"
done
echo "AGUANTE COMPLETO"
