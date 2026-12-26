#!/usr/bin/env bash
# Juega en un iPhone del simulador y deja capturas y el informe en capturas/.
set -u
mkdir -p capturas
CAPTURAS="$PWD/capturas"
cd ios
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
print([x['udid'] for k,v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$ID" || true
xcrun simctl bootstatus "$ID" -b
TEST_RUNNER_CAPTURAS="$CAPTURAS" xcodebuild test -project MercadoYComuna.xcodeproj -scheme Recorridos \
  -destination "id=$ID" -derivedDataPath build-recorridos CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- > "$CAPTURAS/xcodebuild.log" 2>&1
RES=$?
grep -E "error:|Test Case|\*\* TEST" "$CAPTURAS/xcodebuild.log" | tail -60
cat "$CAPTURAS/ios.txt"
exit $RES
