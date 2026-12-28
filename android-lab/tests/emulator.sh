#!/usr/bin/env bash
# Each phase runs on the same disposable Linux runner. Never target a phone.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${RUNNER_TEMP:?Use the CI runner}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_SERIAL=emulator-5554
# SDK tools can default to different locations on Linux. Use an explicit
# home for both the AVD index and the virtual phone's data.
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
mkdir -p "$ANDROID_AVD_HOME"
avd="$ANDROID_AVD_HOME/blokoria_ci.avd"
case "$1" in
  prepare)
    image="system-images;android-35;google_apis;x86_64"
    timeout 240 sdkmanager "$image" "emulator" > "$RUNNER_TEMP/sdk.log"
    echo no | timeout 30 avdmanager create avd --name blokoria_ci --package "$image" --device pixel_6 --path "$avd" --force
    test -s "$avd/config.ini"
    # Reduce the native SwiftShader framebuffer too. A wm override alone
    # still leaves the Pixel 6 compositor allocating full-size surfaces.
    sed -i -E '/^(hw.lcd.(width|height|density)|skin.(name|path|dynamic))[[:space:]]*=/d' "$avd/config.ini"
    printf 'hw.lcd.width=540\nhw.lcd.height=1080\nhw.lcd.density=240\nskin.dynamic=yes\nskin.name=540x1080\nskin.path=540x1080\n' >> "$avd/config.ini"
    printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-35\n' "$avd" > "$ANDROID_AVD_HOME/blokoria_ci.ini"
    emulator -list-avds | grep -Fx blokoria_ci
    emulator -accel-check
    ;;
  boot)
    adb start-server
    nohup emulator -avd blokoria_ci -port 5554 -no-metrics -no-boot-anim -no-window -no-audio -no-snapshot -gpu swiftshader -memory 3072 \
      >"$RUNNER_TEMP/emulator.log" 2>&1 < /dev/null &
    emu=$!
    for i in {1..80}; do
      kill -0 "$emu"
      if [[ "$(timeout 4 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then exit 0; fi
      sleep 2
    done
    exit 1
    ;;
  previous)
    adb shell input keyevent 82
    adb shell wm size 540x1080
    adb shell wm density 240
    timeout 45 adb install "$RUNNER_TEMP/previous/android-lab/out/BLOKORIA-2.0-LAB.apk"
    timeout 45 adb install -r out/tests.apk
    adb shell dumpsys package pl.blokoria.lab | grep -F 'versionCode=10 '
    timeout 135 adb shell am instrument -w -e mode previous pl.blokoria.lab.tests/.LabTest | tee "$RUNNER_TEMP/test-previous.log"
    grep -Fq PASS-previous "$RUNNER_TEMP/test-previous.log"
    adb shell am force-stop pl.blokoria.lab
    ;;
  install)
    timeout 90 java -jar out/bundletool.jar install-apks --apks=out/BLOKORIA-2.0-LAB.apks \
      --adb="$ANDROID_HOME/platform-tools/adb" --device-id="$ANDROID_SERIAL"
    adb shell pm path pl.blokoria.lab | grep -F 'base.apk'
    version=$(python3 -c 'import xml.etree.ElementTree as ET; print(int(ET.parse("AndroidManifest.xml").getroot().attrib["{http://schemas.android.com/apk/res/android}versionCode"]))')
    adb shell dumpsys package pl.blokoria.lab | grep -F "versionCode=$version "
    echo 'PASS installed APKs selected from the Android App Bundle'
    timeout 45 adb install -r out/tests.apk
    ;;
  solo|online|shortcut)
    if [[ "$1" == solo ]]; then
      adb shell svc wifi disable
      adb shell svc data disable
      sleep 3
    else
      adb shell am force-stop pl.blokoria.lab
      # Rotate a small virtual phone without the cost of full-size software rendering.
      adb shell wm size 540x1080
      adb shell wm density 240
      adb shell settings put global window_animation_scale 0
      adb shell settings put global transition_animation_scale 0
      adb shell settings put global animator_duration_scale 0
      adb shell svc wifi enable
      adb shell svc data enable
      sleep 10
    fi
    timeout 185 adb shell am instrument -w -e mode "$1" pl.blokoria.lab.tests/.LabTest | tee "$RUNNER_TEMP/test-$1.log"
    grep -Fq "PASS-$1" "$RUNNER_TEMP/test-$1.log"
    ;;
  finish)
    tail -30 "$RUNNER_TEMP/emulator.log" || true
    timeout 8 adb logcat -d -t 800 AndroidRuntime:E chromium:E '*:S' | tail -65 || true
    timeout 8 adb emu kill || true
    ;;
  *) exit 2 ;;
esac
