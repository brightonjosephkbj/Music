rm -rf dist_ota_expo
npx expo export --platform android --output-dir dist_ota_expo --no-bytecode > export.log 2>&1
echo "exit code: $?"
echo "=== last 40 lines ==="
tail -40 export.log
echo "=== lines with error ==="
grep -n -i "error\|unable to resolve\|syntaxerror\|cannot find\|killed\|heap" export.log | head -20
