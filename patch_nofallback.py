p = 'services/urlFetchClient.js'
s = open(p).read()
assert '__YT_NO_SERVER' not in s, "already patched"

# 1) switch (remove this line later to bring the server back)
s = 'globalThis.__YT_NO_SERVER = true;\n' + s

# 2) record why a probe failed
old = 'console.warn("yt probe status", r.status);'
assert s.count(old) == 1, "NO MATCH probe status"
s = s.replace(old, 'globalThis.__ytProbe = "start http " + r.status; console.warn("yt probe status", r.status);')
old = 'console.log("yt probe end status", r.status);'
assert s.count(old) == 1, "NO MATCH probe end"
s = s.replace(old, 'globalThis.__ytProbe = "end http " + r.status; console.log("yt probe end status", r.status);')

# 3) probe failure -> throw with the reason
old = 'console.warn("yt url failed probe, using server");'
assert s.count(old) == 1, "NO MATCH probe warn"
s = s.replace(old, 'throw new Error("probe failed (" + (globalThis.__ytProbe || "bad bytes") + ")");')

# 4) rethrow webview errors instead of falling back
old = 'console.warn("webview extract failed, using server:", e && e.message);'
assert s.count(old) == 1, "NO MATCH webview catch"
s = s.replace(old, 'if (globalThis.__YT_NO_SERVER) throw new Error("WebView: " + (e && e.message)); console.warn("webview extract failed, using server:", e && e.message);')

# 5) no stream at all -> throw
old = 'console.log("PATH_TAG server");'
assert s.count(old) == 1, "NO MATCH path tag"
s = s.replace(old, 'if (globalThis.__YT_NO_SERVER && /youtube\\.com|youtu\\.be/i.test(pageUrl)) throw new Error("WebView: no stream found"); console.log("PATH_TAG server");')

open(p, 'w').write(s)
print('patched')
