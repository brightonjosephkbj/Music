# 1) ytHook.js: stop appending the full-file range
p = 'utils/ytHook.js'
s = open(p).read()
old = "if (f.contentLength && url.indexOf('range=') < 0) url += '&range=0-' + (parseInt(f.contentLength, 10) - 1);"
if old in s:
    s = s.replace(old, "// full-file range removed: yt rejects huge ranges")
    open(p, 'w').write(s)
    print('ytHook patched')
else:
    print('ytHook: range line not found (already patched?)')

# 2) urlFetchClient.js: tag which path produced the URL
p = 'services/urlFetchClient.js'
s = open(p).read()
assert 'PATH_TAG' not in s, "already patched"
old = 'if (await probeStream(r.stream_url)) return r;'
assert s.count(old) == 1, "NO MATCH probe line"
s = s.replace(old, 'if (await probeStream(r.stream_url)) { console.log("PATH_TAG webview"); return r; }')
old2 = 'return serverExtract(pageUrl, mode, quality);'
assert s.count(old2) == 1, "NO MATCH server line"
s = s.replace(old2, 'console.log("PATH_TAG server"); return serverExtract(pageUrl, mode, quality);')
open(p, 'w').write(s)
print('urlFetchClient patched')
