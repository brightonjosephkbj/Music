cd ~/B24music_release
echo "=== state ==="
grep -c "probeEnd" services/urlFetchClient.js | sed 's/^/probeEnd (sniff patch): /'
grep -c "__YT_NO_SERVER" services/urlFetchClient.js | sed 's/^/no-fallback patch: /'
grep -c "var CLIENTS = \[\]" utils/ytHook.js | sed 's/^/iOS/Android clients removed: /'

echo; echo "=== applying what is missing ==="
grep -q "probeEnd" services/urlFetchClient.js || python patch_sniff.py
grep -q "__YT_NO_SERVER" services/urlFetchClient.js || python patch_nofallback2.py

echo; echo "=== webview settings ==="
grep -nE "mediaPlaybackRequiresUserAction|allowsInlineMediaPlayback|userAgent|<WebView|injectedJavaScript|onShouldStartLoad|domStorageEnabled" utils/webviewScraper.js | head -n 20
