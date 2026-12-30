#!/usr/bin/env bash
# Generate the Xcode project. Requires macOS, Xcode, XcodeGen, sips.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v xcodegen >/dev/null || { echo "Install XcodeGen first (brew install xcodegen)." >&2; exit 1; }
command -v sips >/dev/null || { echo "Requires macOS with sips." >&2; exit 1; }
mkdir -p ios-store/Assets.xcassets/AppIcon.appiconset
sips --resampleHeightWidth 1024 1024 play-lab/icon-512.png --out ios-store/Assets.xcassets/AppIcon.appiconset/Icon-1024.png >/dev/null
xcodegen generate --spec ios-store/project.yml --project ios-store/BLOKORIA.xcodeproj
echo "Generated unsigned iOS project. App Store signature requires Apple Developer team and provisioning."
