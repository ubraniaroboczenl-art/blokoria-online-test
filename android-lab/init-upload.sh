#!/usr/bin/env bash
# Explicit one-time enrollment. Never silently replace a missing upload key.
set -euo pipefail
umask 077
dir="${BLOKORIA_UPLOAD_KEYS:?Set BLOKORIA_UPLOAD_KEYS to a new private directory outside the git checkout}"
repo="$(cd "$(dirname "$0")/.." && pwd -P)"
dir="$(realpath -m "$dir")"
case "$dir/" in "$repo/"*) echo 'Keep upload credentials outside the checkout' >&2; exit 1 ;; esac
mkdir -m 700 -- "$dir"
python3 -c 'import secrets;print(secrets.token_hex(32))' > "$dir/upload.pass"
keytool -genkeypair -alias upload -keystore "$dir/upload.p12" -storetype PKCS12 \
  -storepass:file "$dir/upload.pass" -keyalg RSA -keysize 3072 -validity 10000 \
  -dname "CN=BLOKORIA Android Upload"
keytool -exportcert -alias upload -keystore "$dir/upload.p12" \
  -storepass:file "$dir/upload.pass" -rfc -file "$dir/upload.pem"
