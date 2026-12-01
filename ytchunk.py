import sys, re, json, urllib.request, urllib.error

arg = sys.argv[1]
VID = (re.search(r'(?:youtu\.be/|[?&]v=|/shorts/)([\w-]{11})', arg) or re.match(r'^([\w-]{11})$', arg)).group(1)
ctx = {"clientName": "IOS", "clientVersion": "20.10.4", "deviceMake": "Apple", "deviceModel": "iPhone16,2",
       "osName": "iPhone", "osVersion": "18.3.2.22D82", "hl": "en"}
UA = "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)"
req = urllib.request.Request("https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false",
    data=json.dumps({"videoId": VID, "contentCheckOk": True, "racyCheckOk": True, "context": {"client": ctx}}).encode(),
    headers={"Content-Type": "application/json", "User-Agent": UA,
             "X-YouTube-Client-Name": "5", "X-YouTube-Client-Version": "20.10.4"})
pr = json.loads(urllib.request.urlopen(req, timeout=20).read())
af = pr["streamingData"]["adaptiveFormats"]
f = next(x for x in af if x.get("itag") == 140 and x.get("url"))
url, total = f["url"], int(f["contentLength"])
print("total bytes:", total)

def rng(a, b):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url + "&range=%d-%d" % (a, b), headers={"User-Agent": UA}), timeout=30)
        return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""

print("\n-- max single range from 0 --")
for kb in (512, 1024, 2048, 2700, 4096, 10240):
    end = min(kb * 1024, total) - 1
    st, d = rng(0, end)
    print("%6d KB -> HTTP %s, got %d bytes" % (kb, st, len(d)))

print("\n-- chunked download, 1 MB pieces --")
CH = 1024 * 1024
out, pos, ok = b"", 0, True
while pos < total:
    end = min(pos + CH, total) - 1
    st, d = rng(pos, end)
    print("  %d-%d -> HTTP %s, %d bytes" % (pos, end, st, len(d)))
    if st not in (200, 206) or not d:
        ok = False; break
    out += d; pos += len(d)
print("\nreassembled:", len(out), "of", total, "| header:", out[4:8], "| OK" if ok and len(out) == total else "| FAILED")
open("yt_test.m4a", "wb").write(out)
print("saved yt_test.m4a (try: play it with any player to confirm)")
