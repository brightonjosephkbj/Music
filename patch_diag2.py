p = 'utils/ytHook.js'
s = open(p).read()
assert 'withUrl=' not in s, "already patched"
old = "if (Date.now() - started > 16000) return post({ error: 'yt: no stream found' });"
assert s.count(old) == 1, "NO MATCH timeout line"
new = """if (Date.now() - started > 16000) {
      var pr = window.ytInitialPlayerResponse, sd = pr && pr.streamingData;
      var af = (sd && sd.adaptiveFormats) || [];
      var gv = 0, sb = 0;
      try { performance.getEntriesByType('resource').forEach(function(e){ if (/googlevideo/.test(e.name)) { gv++; if (e.name.indexOf('sabr=1') > -1) sb++; } }); } catch(e){}
      return post({ error: 'yt: no stream found | status=' + (pr && pr.playabilityStatus && pr.playabilityStatus.status) + ' fmts=' + af.length + ' withUrl=' + af.filter(function(x){ return x.url; }).length + ' sabrUrl=' + !!(sd && sd.serverAbrStreamingUrl) + ' gvReq=' + gv + ' gvSabr=' + sb });
    }"""
s = s.replace(old, new)
open(p, 'w').write(s)
print("patched")
