echo "=== who uses equalizer settings ==="
grep -rn "equalizerSettings\|subscribeEqualizerSettings\|loadEqualizerSettings" --include=*.js . --exclude-dir=node_modules --exclude-dir=_backups --exclude-dir=dist_ota --exclude-dir=dist_ota_expo
echo "=== how playback is created ==="
grep -n "createVideoPlayer\|useVideoPlayer\|expo-video\|expo-audio\|audioSession" hooks/usePlaybackEngine.js | head -20
echo "=== native module functions ==="
grep -n "Function(\|AsyncFunction(" modules/b24-media/android/src/main/java/*/*/*/B24MediaModule.kt 2>/dev/null || find modules/b24-media -name "*.kt"
echo "=== hardcoded colors per file (top 15) ==="
grep -rc "#[0-9a-fA-F]\{6\}\|rgba\?(" --include=*.js screens components app widget 2>/dev/null | grep -v ":0$" | sort -t: -k2 -nr | head -15
