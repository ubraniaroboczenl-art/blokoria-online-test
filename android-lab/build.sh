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
manifest=AndroidManifest.xml
# An optional store build changes only the compiled manifest. The checked-in
# LAB manifest stays untouched and remains usable for existing testers.
if [[ -n "${BLOKORIA_STORE_PACKAGE:-}" ]]; then
    python3 - "$manifest" "$work/store-manifest.xml" <<'PY'
import os,re,sys,xml.etree.ElementTree as ET
app_id=os.environ['BLOKORIA_STORE_PACKAGE']
version=os.environ.get('BLOKORIA_STORE_VERSION_CODE','')
version_name=os.environ.get('BLOKORIA_STORE_VERSION_NAME','')
if not re.fullmatch(r'[a-z][a-z0-9_]*(?:\\.[a-z][a-z0-9_]*){2,}',app_id):
    raise SystemExit('Invalid or missing store package ID')
if not version.isdigit() or not (95<=int(version)<2100000000):
    raise SystemExit('Store versionCode must be an integer >=95')
if not re.fullmatch(r'[0-9]+(?:\\.[0-9]+){1,3}(?:[-.][A-Za-z0-9]+)*',version_name):
    raise SystemExit('Invalid store versionName')
A='{http://schemas.android.com/apk/res/android}'
ET.register_namespace('android','http://schemas.android.com/apk/res/android')
root=ET.parse(sys.argv[1]).getroot()
root.set('package',app_id)
root.set(A+'versionCode',version)
root.set(A+'versionName',version_name)
application=root.find('application')
application.set(A+'label','BLOKORIA')
activity=application.find('activity')
if activity.get(A+'name')!='.GameActivity':
    raise SystemExit('Unexpected Android activity')
activity.set(A+'name','pl.blokoria.lab.GameActivity')
ET.ElementTree(root).write(sys.argv[2],encoding='utf-8',xml_declaration=True)
PY
    manifest="$work/store-manifest.xml"
fi
mkdir "$work/classes" "$work/dex"
"$bt/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$bt/aapt2" link -I "$api" --manifest "$manifest" -A "$work/assets" -o "$work/app.apk" "$work/res.zip"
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
