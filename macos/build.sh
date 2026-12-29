#!/bin/bash
# Builds "Copy Page PDF Helper.app" (universal) and a DMG. Requires macOS with Swift (Xcode or Command Line Tools).
set -euo pipefail
cd "$(dirname "$0")"
VERSION="${VERSION:-1.0.0}"
APP="build/Copy Page PDF Helper.app"
rm -rf build && mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
for arch in arm64 x86_64; do
  swiftc -O -target "$arch-apple-macos11" main.swift -o "build/helper-$arch"
done
lipo -create build/helper-arm64 build/helper-x86_64 -output "$APP/Contents/MacOS/CopyPagePDFHelper"
sed "s/__VERSION__/$VERSION/g" Info.plist > "$APP/Contents/Info.plist"
[[ -f AppIcon.icns ]] && cp AppIcon.icns "$APP/Contents/Resources/"
codesign --force --deep -s - "$APP"   # ad-hoc signature (not notarized)
mkdir -p build/dmg && cp -R "$APP" build/dmg/ && ln -s /Applications build/dmg/Applications
hdiutil create -volname "Copy Page PDF Helper" -srcfolder build/dmg -ov -format UDZO "build/CopyPagePDFHelper-$VERSION.dmg"
echo "built build/CopyPagePDFHelper-$VERSION.dmg"
