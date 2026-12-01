import re

# 1) ytHook.js: drop the iOS/Android innertube clients
p = 'utils/ytHook.js'
s = open(p).read()
new, n = re.subn(r"var CLIENTS = \[.*?\];",
                 "var CLIENTS = []; // iOS/Android urls die after ~1MB (need PO token)",
                 s, count=1, flags=re.S)
assert n == 1, "NO MATCH: CLIENTS array in ytHook.js"
open(p, 'w').write(new)
print('ytHook patched')

# 2) urlFetchClient.js: also check the END of the file
p = 'services/urlFetchClient.js'
s = open(p).read()
assert 'probeEnd' not in s, "already patched"
old = 'const ok = looksLikeMedia(b);'
assert s.count(old) == 1, "NO MATCH: looksLikeMedia call"
s = s.replace(old, 'const ok = looksLikeMedia(b) && (await probeEnd(url));')
s = s.rstrip() + '''

// Request the LAST 1 KB. Urls that only work for the first ~1 MB fail here.
async function probeEnd(url) {
  const m = url.match(/[?&]clen=(\\d+)/);
  if (!m) return true; // cannot tell the length, do not block
  const total = parseInt(m[1], 10);
  if (!(total > 4096)) return true;
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    let u = url.replace(/([?&])range=[^&]*/, "");
    u += (u.indexOf("?") < 0 ? "?" : "&") + "range=" + (total - 1024) + "-" + (total - 1);
    const r = await fetch(u, { signal: c.signal });
    console.log("yt probe end status", r.status);
    return r.status === 200 || r.status === 206;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(t);
  }
}
'''
open(p, 'w').write(s)
print('urlFetchClient patched')
