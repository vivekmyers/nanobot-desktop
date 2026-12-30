#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo 'This preview targets Apple Silicon Macs.' >&2; exit 1; }
node node_modules/electron/install.js
bash scripts/bundle-gateway.sh
version=$(node -p 'require("./package.json").version')
mkdir -p build dist
stage=$(mktemp -d "$PWD/build/package.XXXXXX")
trap 'rm -rf "$stage"' EXIT
app="$stage/Nanobot Desktop.app"
electron=node_modules/electron/dist
ditto "$electron/Electron.app" "$app"
mv "$app/Contents/MacOS/Electron" "$app/Contents/MacOS/Nanobot Desktop"
resources="$app/Contents/Resources"
rm -rf "$resources/default_app.asar"
mkdir -p "$resources/app" "$resources/notices"
cp main.js connection.js preload.js launcher.{html,css,js} package.json "$resources/app/"
cp "$electron/LICENSE" "$resources/notices/Electron-LICENSE.txt"
cp "$electron/LICENSES.chromium.html" "$resources/notices/LICENSES.chromium.html"
cp LICENSE "$resources/notices/Wrapper-LICENSE.txt"
cp gateway-lock.txt "$resources/notices/gateway-lock.txt"
ditto build/gateway "$resources/gateway"
/usr/libexec/PlistBuddy \
  -c 'Set :CFBundleExecutable Nanobot Desktop' \
  -c 'Set :CFBundleName Nanobot Desktop' \
  -c 'Set :CFBundleDisplayName Nanobot Desktop' \
  -c 'Set :CFBundleIdentifier com.vivekmyers.nanobot-desktop' \
  -c "Set :CFBundleShortVersionString $version" \
  -c "Set :CFBundleVersion $version" "$app/Contents/Info.plist"
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict "$app"
"$resources/gateway/python/bin/python3.14" -I -m nanobot --version
asset="nanobot-desktop-$version-macos-arm64.zip"
ditto -c -k --keepParent "$app" "$stage/$asset"
mv "$stage/$asset" "dist/$asset"
(cd dist && shasum -a 256 "$asset" > "$asset.sha256")
