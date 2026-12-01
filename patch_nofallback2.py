import re
p = 'services/urlFetchClient.js'
s = open(p).read()
assert '__YT_NO_SERVER' not in s, "already patched"

def sub(pattern, repl, label):
    global s
    new, n = re.subn(pattern, lambda m: repl, s, count=1)
    print(("ok   " if n else "SKIP ") + label)
    if n: s = new

# the probe-rejected warning (either wording) -> throw with the reason
sub(r'console\.warn\("(?:yt url failed probe|webview url rejected by probe)[^"]*"\);',
    'throw new Error("probe failed (" + (globalThis.__ytProbe || "bad bytes") + ")");',
    "probe rejected -> throw")

# remember why a probe failed
sub(r'console\.warn\("yt probe status", r\.status\);',
    'globalThis.__ytProbe = "start http " + r.status; console.warn("yt probe status", r.status);',
    "record start status")
sub(r'console\.log\("yt probe end status", r\.status\);',
    'globalThis.__ytProbe = "end http " + r.status; console.log("yt probe end status", r.status);',
    "record end status")

# webview errors: rethrow instead of falling back
sub(r'console\.warn\("webview extract failed, using server:", e && e\.message\);',
    'if (globalThis.__YT_NO_SERVER) throw new Error("WebView: " + (e && e.message)); console.warn("webview extract failed, using server:", e && e.message);',
    "webview catch -> rethrow")

# last line of lightningExtract: block the server for youtube
sub(r'return serverExtract\(pageUrl, mode, quality\);\s*\}\s*$',
    'if (globalThis.__YT_NO_SERVER && /youtube\\.com|youtu\\.be/i.test(pageUrl)) throw new Error("WebView: no stream found");\n  return serverExtract(pageUrl, mode, quality);\n}',
    "block server for youtube")
if 'WebView: no stream found' not in s:
    sub(r'return serverExtract\(pageUrl, mode, quality\);',
        'if (globalThis.__YT_NO_SERVER && /youtube\\.com|youtu\\.be/i.test(pageUrl)) throw new Error("WebView: no stream found"); return serverExtract(pageUrl, mode, quality);',
        "block server (fallback match)")

s = 'globalThis.__YT_NO_SERVER = true;\n' + s
open(p, 'w').write(s)
print("written")
