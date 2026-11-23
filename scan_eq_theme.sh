echo "=== EQ files ==="
ls -la equalizerSettings.js screens/EqualizerScreen.js components/EqualizerScreen.js 2>&1
echo "=== who imports EqualizerScreen ==="
grep -rn "EqualizerScreen" --include=*.js . --exclude-dir=node_modules --exclude-dir=_backups
echo "=== equalizerSettings.js ==="
cat equalizerSettings.js 2>/dev/null || cat utils/equalizerSettings.js
echo "=== theme/colors files ==="
ls -la context/ utils/ | grep -i -E "theme|color"
grep -rln "useColorScheme\|ThemeContext\|colors\.js" --include=*.js . --exclude-dir=node_modules --exclude-dir=_backups | head -20
