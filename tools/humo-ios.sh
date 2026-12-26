#!/usr/bin/env bash
# Compila para el simulador, abre la app y comprueba que siga viva.
set -eu
mkdir -p capturas
cd ios
xcodebuild -project MercadoYComuna.xcodeproj -scheme MercadoYComuna -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build-sim CODE_SIGNING_ALLOWED=NO -quiet build
cd ..
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
print([x['udid'] for k,v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$ID" || true
xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" ios/build-sim/Build/Products/Release-iphonesimulator/MercadoYComuna.app
xcrun simctl launch "$ID" ar.mercadoycomuna.juego
sleep 25
xcrun simctl io "$ID" screenshot capturas/ios-menu.png
xcrun simctl terminate "$ID" ar.mercadoycomuna.juego
xcrun simctl launch "$ID" ar.mercadoycomuna.juego -vista observar
sleep 40
xcrun simctl io "$ID" screenshot capturas/ios-partida.png
xcrun simctl spawn "$ID" launchctl list | grep mercadoycomuna
