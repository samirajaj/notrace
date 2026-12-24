#!/usr/bin/env bash
set -euo pipefail

: "${ANDROID_HOME:?Set ANDROID_HOME}"
: "${NOTRACE_KEYSTORE:?Set the absolute keystore path}"
: "${NOTRACE_STORE_PASSWORD:?Missing store password}"
: "${NOTRACE_KEY_PASSWORD:?Missing key password}"
: "${NOTRACE_KEY_ALIAS:?Missing key alias}"
: "${NOTRACE_CERT_SHA256:?Set the trusted signing certificate digest}"

tools="$ANDROID_HOME/build-tools/37.0.0"
input=android/app/build/outputs/apk/release/app-release-unsigned.apk
version=$(node -p "require('./package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "${GITHUB_REF_NAME:-v$version}" == "v$version" ]]
badging=$("$tools/aapt" dump badging "$input")
grep -Fq "package: name='me.samirajaj.notrace'" <<<"$badging"
grep -Fq "versionName='$version'" <<<"$badging"
if grep -Eq "application-debuggable|android.permission.(QUERY_ALL_PACKAGES|POST_NOTIFICATIONS)" <<<"$badging"; then
  echo "Rejected release manifest" >&2
  exit 1
fi
"$tools/zipalign" -c -P 16 4 "$input"
mkdir -p dist
name="Notrace-$version.apk"
temp=$(mktemp -d)
trap 'rm -f "$temp/$name" "$temp/$name.idsig"; rmdir "$temp"' EXIT
"$tools/apksigner" sign --ks "$NOTRACE_KEYSTORE" --ks-key-alias "$NOTRACE_KEY_ALIAS" \
  --ks-pass env:NOTRACE_STORE_PASSWORD --key-pass env:NOTRACE_KEY_PASSWORD \
  --out "$temp/$name" "$input"
report=$("$tools/apksigner" verify --verbose --print-certs "$temp/$name")
grep -Fxq 'Number of signers: 1' <<<"$report"
actual=$(awk '/^(V[0-9.]+ Signer:|Signer #[0-9]+) certificate SHA-256 digest:/{print $NF}' <<<"$report")
[[ "$actual" =~ ^[[:xdigit:]]{64}$ && "${actual,,}" == "${NOTRACE_CERT_SHA256,,}" ]]
if grep -Eq 'CN=Android Debug|^Signer #2 certificate' <<<"$report"; then
  echo "Rejected debug or unexpected additional signing identity" >&2
  exit 1
fi
mv "$temp/$name" "dist/$name"
(cd dist && sha256sum "$name" > "$name.sha256" && sha256sum -c "$name.sha256")
