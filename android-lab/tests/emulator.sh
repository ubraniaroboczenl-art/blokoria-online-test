#!/usr/bin/env bash
# Run only inside a fresh CI emulator, never on a connected user's phone.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image="system-images;android-35;google_apis;x86_64"
sdkmanager "$image" "emulator" > "$RUNNER_TEMP/sdk.log"
echo no | avdmanager create avd --name blokoria_ci --package "$image" --device pixel_6 --force
emulator -avd blokoria_ci -port 5554 -no-boot-anim -no-window -no-audio -no-snapshot -gpu swiftshader_indirect -memory 3072 >"$RUNNER_TEMP/emulator.log" 2>&1 &
emu=$!
export ANDROID_SERIAL=emulator-5554
trap 'kill "$emu" 2>/dev/null || true' EXIT
trap 'tail -35 "$RUNNER_TEMP/emulator.log"; adb logcat -d -t 350 AndroidRuntime:E chromium:E "*:S" | tail -65' ERR
timeout 150 adb wait-for-device
for i in {1..100}; do
  if [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
adb shell input keyevent 82
adb shell wm size 720x1440
adb shell wm density 300
adb install -r out/BLOKORIA-2.0-LAB.apk
adb install -r out/tests.apk
run_game_test() {
  adb shell am instrument -w -e mode "$1" pl.blokoria.lab.tests/.LabTest | tee "$RUNNER_TEMP/test-$1.log"
  grep -Fq "PASS-$1" "$RUNNER_TEMP/test-$1.log"
}
adb shell svc wifi disable
adb shell svc data disable
sleep 3
run_game_test solo
adb shell am force-stop pl.blokoria.lab
adb shell svc wifi enable
adb shell svc data enable
sleep 10
run_game_test online
