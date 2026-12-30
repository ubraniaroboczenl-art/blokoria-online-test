#!/usr/bin/env bash
# Produce a Play Store candidate with the publisher's existing stable upload key.
# Never generates or rotates the signing key.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
: "${BLOKORIA_STORE_PACKAGE:?Set the exact package already reserved in Play Console}"
: "${BLOKORIA_STORE_VERSION_CODE:?Set the next unused Play versionCode}"
: "${BLOKORIA_STORE_VERSION_NAME:?Set the reviewed release versionName}"
: "${BLOKORIA_UPLOAD_KEYS:?Point to a protected directory OUTSIDE this repository}"
: "${BLOKORIA_UPLOAD_CERT_SHA256:?Set Play Console's expected upload-certificate SHA-256}"
for f in upload.p12 upload.pass upload.pem;do
    [[ -s "$BLOKORIA_UPLOAD_KEYS/$f" ]] || { echo "Missing upload credential $f" >&2; exit 1; }
done
actual=$(keytool -list -v -alias upload -keystore "$BLOKORIA_UPLOAD_KEYS/upload.p12" -storepass:file "$BLOKORIA_UPLOAD_KEYS/upload.pass" | sed -n 's/^.*SHA256: //p' | head -n1 | tr -d ':' | tr '[:lower:]' '[:upper:]')
expected=$(printf '%s' "$BLOKORIA_UPLOAD_CERT_SHA256" | tr -d ':' | tr '[:lower:]' '[:upper:]')
[[ -n "$expected" && "$actual" == "$expected" ]] || { echo "Upload certificate does NOT match Play Console; refusing to build." >&2; exit 1; }
bash android-lab/bundle.sh
mkdir -p release/out
bundle=android-lab/out/BLOKORIA-2.0-LAB.aab
cp "$bundle" release/out/BLOKORIA-Play-upload.aab
(cd release/out && sha256sum BLOKORIA-Play-upload.aab > BLOKORIA-Play-upload.aab.sha256 && sha256sum -c BLOKORIA-Play-upload.aab.sha256)
cp "$BLOKORIA_UPLOAD_KEYS/upload.pem" release/out/BLOKORIA-upload-public.pem
echo "Play Store candidate created. Not uploaded to Play Console."
