#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}"
bt="$sdk/build-tools/36.0.0"
api="$sdk/platforms/android-36/android.jar"
keys="${BLOKORIA_TEST_KEYS:-$HOME/.blokoria-android-lab}"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/classes" "$work/dex"
"$bt/aapt2" link -I "$api" --manifest tests/AndroidManifest.xml -o "$work/tests.apk"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$bt/core-lambda-stubs.jar:$api" -d "$work/classes" tests/*.java
"$bt/d8" --min-api 26 --lib "$api" --output "$work/dex" "$work"/classes/pl/blokoria/lab/tests/*.class
(cd "$work/dex" && zip -q -X "$work/tests.apk" classes.dex)
"$bt/zipalign" -f 4 "$work/tests.apk" "$work/aligned.apk"
"$bt/apksigner" sign --ks "$keys/lab.p12" --ks-pass "file:$keys/lab.pass" --out out/tests.apk "$work/aligned.apk"
"$bt/apksigner" verify out/tests.apk
