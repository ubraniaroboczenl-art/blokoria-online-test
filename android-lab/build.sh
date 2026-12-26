#!/usr/bin/env bash
# Build a test APK from the checked-out client. Never use a Play signing key.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}"
bt="$sdk/build-tools/36.0.0"
api="$sdk/platforms/android-36/android.jar"
out="$PWD/out"
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
python3 prepare.py "$work"
mkdir "$work/classes" "$work/dex"
"$bt/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$bt/aapt2" link -I "$api" --manifest AndroidManifest.xml -A "$work/assets" -o "$work/app.apk" "$work/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$bt/core-lambda-stubs.jar:$api" -d "$work/classes" src/*.java
"$bt/d8" --min-api 26 --lib "$api" --output "$work/dex" "$work"/classes/pl/blokoria/lab/*.class
(cd "$work/dex" && zip -q -X "$work/app.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$work/app.apk" "$work/aligned.apk"
# Keep the LAB identity across local updates, outside the working tree.
umask 077
keys="${BLOKORIA_TEST_KEYS:-$HOME/.blokoria-android-lab}"
mkdir -p "$keys"
if [[ ! -e "$keys/lab.p12" ]]; then
    python3 -c 'import secrets; print(secrets.token_hex(24))' > "$keys/lab.pass"
    keytool -genkeypair -alias lab -keystore "$keys/lab.p12" -storetype PKCS12 \
      -storepass:file "$keys/lab.pass" -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=BLOKORIA LAB Test"
fi
apk="$out/BLOKORIA-2.0-LAB.apk"
"$bt/apksigner" sign --ks "$keys/lab.p12" --ks-pass "file:$keys/lab.pass" \
    --v4-signing-enabled false --out "$apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$apk"
"$bt/zipalign" -c 4 "$apk"
"$bt/aapt2" dump badging "$apk" > "$out/manifest.txt"
grep -E '^(package:|minSdkVersion|targetSdkVersion|uses-permission:|launchable-activity:)' "$out/manifest.txt"
sha256sum "$apk"
