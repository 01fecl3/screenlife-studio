#!/bin/sh
set -eu
cd "$(dirname "$0")"
test "$(uname -sm)" = 'Darwin arm64'
mkdir -p dist
version=$(node -p "require('./package.json').version")
stage="$(mktemp -d "${TMPDIR:-/tmp}/screenlife-build.XXXXXX")"
trap 'rm -rf "$stage"' EXIT
app="$stage/ScreenlifeStudio.app"
runtime="${STUDIO_ELECTRON_APP:-node_modules/electron/dist/Electron.app}"
if [ ! -d "$runtime" ]; then
  npm exec --no -- electron --version
fi
ditto "$runtime" "$app"
res="$app/Contents/Resources"
mkdir "$res/app"
mkdir "$res/app/examples"
cp examples/ApplicationTour.screenlife "$res/app/examples/"
cp package.json main.cjs preload.cjs encoder.cjs apps.js app-paint.js engine.js studio.js index.html style.css "$res/app/"
if [ ! -x build/encoder/ffmpeg ]; then sh scripts/build-encoder.sh; fi
cp build/encoder/ffmpeg "$res/ffmpeg"
cp README.md README.en.md README.ja.md "$res/"
mkdir -p "$res/docs"
cp docs/applications.jpg "$res/docs/"
cp LICENSE THIRD_PARTY.md "$res/"
cp examples/WindowStudy.screenlife "$res/app/examples/"
ln -s app/examples "$res/examples"
iconset="$stage/studio.iconset"
mkdir "$iconset"
sips -s format png docs/icon.svg --out "$stage/icon.png" >/dev/null
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$stage/icon.png" --out "$iconset/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z "$double" "$double" "$stage/icon.png" --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$res/studio.icns"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIconFile studio.icns' "$app/Contents/Info.plist"
mkdir "$res/ThirdParty"
cp LICENSE THIRD_PARTY.md build/encoder/COPYING.LGPLv2.1 build/encoder/ffmpeg-7.1.3.tar.xz scripts/build-encoder.sh "$res/ThirdParty/"
cp "$(dirname "$runtime")/LICENSE" "$res/ThirdParty/Electron-LICENSE"
cp "$(dirname "$runtime")/LICENSES.chromium.html" "$res/ThirdParty/"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $version" "$app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $version" "$app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName Screenlife Studio' "$app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier local.screenlife.studio' "$app/Contents/Info.plist"
mv "$app/Contents/MacOS/Electron" "$app/Contents/MacOS/ScreenlifeStudio"
/usr/libexec/PlistBuddy -c 'Set :CFBundleExecutable ScreenlifeStudio' "$app/Contents/Info.plist"
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict "$app"
archive="ScreenlifeStudio-$version-mac-arm64.zip"
ditto -c -k --keepParent "$app" "$stage/$archive"
mv "$stage/$archive" dist/
