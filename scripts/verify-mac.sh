#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
target=$(mktemp -d "${TMPDIR:-/tmp}/screenlife-verify.XXXXXX")
trap 'rm -rf "$target"' EXIT
ditto -x -k "dist/ScreenlifeStudio-$version-mac-arm64.zip" "$target"
app="$target/ScreenlifeStudio.app"
codesign --verify --deep --strict "$app"
for project in WindowStudy ApplicationTour; do
  STUDIO_SMOKE_PROJECT="$PWD/examples/$project.screenlife" STUDIO_SMOKE_OUT="$target/$project.mp4" "$app/Contents/MacOS/ScreenlifeStudio" --studio-smoke
  test -s "$target/$project.mp4"
done
STUDIO_SMOKE_VIDEO="$PWD/tests/av-sample.mp4" STUDIO_SMOKE_OUT="$target/imported-video.mp4" "$app/Contents/MacOS/ScreenlifeStudio" --studio-smoke
test -s "$target/imported-video.mp4"
