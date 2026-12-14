#!/usr/bin/env bash
# Deploys the LV24 SEO Optimizer docs to https://seo.lv24.by/ (LV24 edge
# nginx, static).
#
# usage: scripts/deploy-prod.sh [ssh-host]      (default host: lv24)
#
# Builds at the site root, runs the gates, prints the hashes of the stable
# inline scripts and, when deploy/csp-hashes.txt exists, checks that the edge
# CSP still allows every one of them. Uploads dist/ into a staging directory
# and switches the vhost root atomically.
#
# Set DOCS_SITE_URL to build for another origin (default https://seo.lv24.by).
#
# Rollback: restore /opt/lv24-sites/lv24-seo-site/root.prev-<ts>; see
# deploy/README.md.
set -euo pipefail

HOST="${1:-lv24}"
SITE_URL="${DOCS_SITE_URL:-https://seo.lv24.by}"
SITE_URL="${SITE_URL%/}"
SITE_ROOT=/opt/lv24-sites/lv24-seo-site
ARCHIVE=lv24-seo-docs.tgz
HASH_FILE=deploy/csp-hashes.txt

cd "$(dirname "$0")/.."

npm ci
npm run lint
npm test
DOCS_SITE_URL="$SITE_URL" npm run docs:build

echo "inline script hashes for the CSP (unique across the built HTML):"
hashes="$(node -e '
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const hashes = new Set();
for (const file of walk("docs/.vitepress/dist")) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [
    ...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
  ].map((m) => m[1]);
  for (const js of scripts) {
    hashes.add("sha256-" + crypto.createHash("sha256").update(js).digest("base64"));
  }
}
for (const hash of [...hashes].sort()) console.log(hash);
')"
printf '%s\n' "$hashes"

if [ ! -f "$HASH_FILE" ]; then
  echo "CSP allowlist $HASH_FILE is missing; refusing to deploy without a reviewed hash check." >&2
  echo "Add the hashes above to $HASH_FILE and the nginx vhost first." >&2
  exit 1
fi

# Normalize CRLF so a file created on Windows still compares byte-for-byte.
expected_file="$(mktemp)"
trap 'rm -f "$expected_file"' EXIT
tr -d '\r' < "$HASH_FILE" > "$expected_file"

for hash in $hashes; do
  if ! grep -Fxq -- "$hash" "$expected_file"; then
    echo "CSP hash is missing from $HASH_FILE: $hash" >&2
    echo "Update $HASH_FILE and the CSP in the nginx vhost first." >&2
    exit 1
  fi
done
while IFS= read -r expected || [ -n "$expected" ]; do
  case "$expected" in
    '' | '#'*) continue ;;
  esac
  found=0
  for hash in $hashes; do
    [ "$hash" = "$expected" ] && found=1
  done
  if [ "$found" -ne 1 ]; then
    echo "CSP allowlist $HASH_FILE lists a hash this build no longer uses: $expected" >&2
    echo "Update $HASH_FILE and the CSP in the nginx vhost first." >&2
    exit 1
  fi
done < "$expected_file"

tar -czf "/tmp/$ARCHIVE" -C docs/.vitepress/dist .
scp "/tmp/$ARCHIVE" "$HOST:/tmp/$ARCHIVE"
rm -f "/tmp/$ARCHIVE"

ssh "$HOST" "sudo bash -s" <<EOF
set -euo pipefail
[ -d "$SITE_ROOT" ] || { echo "missing $SITE_ROOT; create it first (deploy/README.md)" >&2; exit 1; }
rm -rf "$SITE_ROOT/root.new"
mkdir -p "$SITE_ROOT/root.new"
tar -C "$SITE_ROOT/root.new" -xzf /tmp/$ARCHIVE
chmod -R a+rX "$SITE_ROOT/root.new"
chmod -R go-w "$SITE_ROOT/root.new"
cd "$SITE_ROOT"
ts=\$(date -u +%Y%m%dT%H%M%SZ)
if [ -d root ]; then mv root "root.prev-\$ts"; fi
if ! mv root.new root; then
  if [ -d "root.prev-\$ts" ]; then mv "root.prev-\$ts" root; fi
  echo "swap failed; restored the previous root" >&2
  exit 1
fi
rm -f /tmp/$ARCHIVE
echo "deployed root -> $SITE_ROOT/root (previous: root.prev-\$ts, if any)"
EOF

curl -fsS -o /dev/null "$SITE_URL/"
curl -fsS -o /dev/null "$SITE_URL/ru/"
curl -fsS -o /dev/null "$SITE_URL/zh/"
curl -fsS -o /dev/null "$SITE_URL/reference/cli/"
live_csp="$(curl -fsSI "$SITE_URL/" | tr -d '\r' | awk 'BEGIN{IGNORECASE=1} /^content-security-policy:/{sub(/^[^:]*:[[:space:]]*/,""); print; exit}')"
if [ -z "$live_csp" ]; then
  echo "live response from $SITE_URL/ has no Content-Security-Policy header" >&2
  exit 1
fi
for hash in $hashes; do
  if ! printf '%s' "$live_csp" | grep -Fq -- "'$hash'"; then
    echo "live CSP header from $SITE_URL/ does not allow required hash: $hash" >&2
    exit 1
  fi
done
echo "verified $SITE_URL/ (4 routes, headers and CSP hashes)"
