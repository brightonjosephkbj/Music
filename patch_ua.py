p = 'utils/webviewScraper.js'
s = open(p).read()
old = 'userAgent={UA}'
assert s.count(old) == 1, "NO MATCH: userAgent={UA} (count=%d)" % s.count(old)
s = s.replace(old, "userAgent={job && job.phase === 'yt' ? undefined : UA}")
open(p, 'w').write(s)
print("patched")
