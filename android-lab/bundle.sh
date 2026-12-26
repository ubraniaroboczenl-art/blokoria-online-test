#!/usr/bin/env bash
# Rebuild from source and create the upload bundle and a separate LAB-signed APK set.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}"
bt="$sdk/build-tools/36.0.0"
upload="${BLOKORIA_UPLOAD_KEYS:?Set BLOKORIA_UPLOAD_KEYS outside the checkout}"
keys="${BLOKORIA_TEST_KEYS:-$HOME/.blokoria-android-lab}"
out="$PWD/out"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$out"
jar="${BUNDLETOOL_JAR:-$out/bundletool.jar}"
if [[ -z "${BUNDLETOOL_JAR:-}" ]]; then
  curl -fsSL --retry 3 --max-time 120 \
    https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar -o "$jar"
fi
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $jar" | sha256sum -c -
case "$(realpath "$upload")/" in "$(cd .. && pwd -P)/"*) echo 'Unsafe upload key path' >&2; exit 1 ;; esac
ks=(-keystore "$upload/upload.p12" -storepass:file "$upload/upload.pass")
keytool -exportcert -alias upload "${ks[@]}" -rfc | cmp - "$upload/upload.pem"
bash build.sh
keytool -exportcert -alias lab -keystore "$keys/lab.p12" -storepass:file "$keys/lab.pass" -rfc > "$work/lab.pem"
if cmp -s "$work/lab.pem" "$upload/upload.pem"; then echo 'Separate upload key required' >&2; exit 1; fi

# Convert compiled LAB resources to proto format. Only app payload belongs in base.
"$bt/aapt2" convert --output-format proto -o "$work/proto.apk" "$out/BLOKORIA-2.0-LAB.apk"
mkdir -p "$work/base/dex" "$work/base/manifest"
unzip -q "$work/proto.apk" 'AndroidManifest.xml' 'resources.pb' 'classes.dex' 'assets/*' 'res/*' -d "$work/base"
mv "$work/base/AndroidManifest.xml" "$work/base/manifest/"
mv "$work/base/classes.dex" "$work/base/dex/"
(cd "$work/base" && zip -q -X -r "$work/base.zip" manifest dex assets res resources.pb)
name=BLOKORIA-2.0-LAB
aab="$work/$name.aab"
java -jar "$jar" build-bundle --modules="$work/base.zip" --output="$work/unsigned.aab"
signer=(java -m jdk.jartool/sun.security.tools.jarsigner.Main)
"${signer[@]}" "${ks[@]}" -signedjar "$aab" "$work/unsigned.aab" upload
"${signer[@]}" -verify -strict "${ks[@]}" "$aab" upload
java -jar "$jar" validate --bundle="$aab"
java -jar "$jar" dump manifest --bundle="$aab" --module=base > "$work/manifest.xml"
java -jar "$jar" build-apks --bundle="$aab" --output="$work/$name.apks" \
  --ks="$keys/lab.p12" --ks-pass="file:$keys/lab.pass" --ks-key-alias=lab \
  --key-pass="file:$keys/lab.pass" --aapt2="$bt/aapt2"
python3 verify-bundle.py "$work" "$out/$name.apk" "$bt"
cp "$work/$name.aab" "$work/$name.apks" "$work/manifest.xml" "$upload/upload.pem" "$out/"
(cd "$out" && sha256sum "$name.aab" > "$name.aab.sha256" && sha256sum -c "$name.aab.sha256")
