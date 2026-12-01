p = 'services/urlFetchClient.js'
s = open(p).read()

old = 'if (r && r.stream_url) return r;'
assert s.count(old) == 1, "NO MATCH"
new = '''if (r && r.stream_url) {
        if (await probeStream(r.stream_url)) return r;
        console.warn("webview url rejected by probe, using server");
      }'''
s = s.replace(old, new)

# GET the first bytes, check status + content-type, then abort so we don't download the whole file
s += '''
async function probeStream(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(url, { headers: { Range: "bytes=0-1023" }, signal: c.signal });
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    const ok = (r.status === 200 || r.status === 206) && /audio|video|octet/.test(ct);
    console.log("yt probe", r.status, ct);
    return ok;
  } catch (e) {
    console.warn("yt probe failed", e && e.message);
    return false;
  } finally {
    clearTimeout(t);
    try { c.abort(); } catch (e) {}
  }
}
'''
open(p, 'w').write(s)
print('patched')
