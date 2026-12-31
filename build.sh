#!/bin/bash
# Builds BetterBookmarks.app in this folder. Usage: ./build.sh [--install] [--zip] [--publish]
#   --install  copy into /Applications
#   --zip      make BetterBookmarks.zip (Apple silicon + Intel)
#   --publish  release it on GitHub; everyone's installed copy offers the update
set -euo pipefail
cd "$(dirname "$0")"
APP=BetterBookmarks.app
# GitHub repo whose releases installed copies check for updates ("" = this Mac only).
RELEASE_REPO="andymerritt07/betterbookmarks"

UNIVERSAL=0
for arg in "$@"; do [[ "$arg" == --zip || "$arg" == --publish ]] && UNIVERSAL=1; done

CONFIG="${CONFIG:-release}"   # CONFIG=debug ./build.sh adds the test hook in DebugRun.swift
swift build -c "$CONFIG"
BIN="$(swift build -c "$CONFIG" --show-bin-path)/BetterBookmarks"
if [[ $UNIVERSAL == 1 ]]; then
    # Shared copies must run on Intel Macs too. Newer Swift versions build both to the same path, so each is copied first.
    PARTS="$(mktemp -d)"
    for arch in arm64 x86_64; do
        swift build -c "$CONFIG" --triple "$arch-apple-macosx14.0"
        cp "$(swift build -c "$CONFIG" --triple "$arch-apple-macosx14.0" --show-bin-path)/BetterBookmarks" "$PARTS/$arch"
    done
    lipo -create "$PARTS/arm64" "$PARTS/x86_64" -output "$PARTS/BetterBookmarks"
    BIN="$PARTS/BetterBookmarks"
fi

# Version: builds are ordered by build time, so installed copies can tell when a newer one exists.
BUILD_NUM="$(date +%Y%m%d%H%M%S)"
SHORT_VERSION="0.1.$(git rev-list --count HEAD 2>/dev/null || echo 0)"

# Local builds update from this folder. Shared ones leave it out, since it names a folder on this Mac.
SOURCE_KEY="    <key>UpdateSourcePath</key><string>$(pwd)/$APP</string>"
[[ $UNIVERSAL == 1 ]] && SOURCE_KEY=""

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/BetterBookmarks"
strip -S "$APP/Contents/MacOS/BetterBookmarks" 2>/dev/null   # no build folder names in shared copies
cp -R web "$APP/Contents/Resources/web"

ICONSET="$(mktemp -d)/AppIcon.iconset"
mkdir -p "$ICONSET"
swift scripts/make-icon.swift "$ICONSET"
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key><string>BetterBookmarks</string>
    <key>CFBundleDisplayName</key><string>BetterBookmarks</string>
    <key>CFBundleIdentifier</key><string>local.betterbookmarks.app</string>
    <key>CFBundleExecutable</key><string>BetterBookmarks</string>
    <key>CFBundleIconFile</key><string>AppIcon</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleShortVersionString</key><string>$SHORT_VERSION</string>
    <key>CFBundleVersion</key><string>$BUILD_NUM</string>
$SOURCE_KEY
    <key>UpdateGitHubRepo</key><string>$RELEASE_REPO</string>
    <key>LSMinimumSystemVersion</key><string>14.5</string>
    <key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
    <key>NSHighResolutionCapable</key><true/>
    <key>CFBundleURLTypes</key><array><dict>
        <key>CFBundleURLName</key><string>local.betterbookmarks.app</string>
        <key>CFBundleURLSchemes</key><array><string>betterbookmarks</string></array>
    </dict></array>
    <key>NSAppleEventsUsageDescription</key><string>BetterBookmarks reads the address and title of the tab you're on when you save it.</string>
</dict>
</plist>
PLIST

codesign --force --deep --sign - "$APP" >/dev/null
echo "Built $(pwd)/$APP"

for arg in "$@"; do
    case "$arg" in
        --install)
            rm -rf "/Applications/$APP"
            cp -R "$APP" /Applications/
            echo "Installed to /Applications/$APP" ;;
        --zip)
            rm -f BetterBookmarks.zip
            ditto -c -k --keepParent "$APP" BetterBookmarks.zip
            echo "Zipped to $(pwd)/BetterBookmarks.zip" ;;
        --publish)
            [[ -n "$RELEASE_REPO" ]] || { echo "Set RELEASE_REPO in build.sh first."; exit 1; }
            scripts/publish-release.sh "$APP" "$SHORT_VERSION" "$BUILD_NUM" "$RELEASE_REPO" ;;
    esac
done
