import sys, re, json, urllib.request, urllib.error

arg = sys.argv[1] if len(sys.argv) > 1 else ""
m = re.search(r'(?:youtu\.be/|[?&]v=|/shorts/)([\w-]{11})', arg) or re.match(r'^([\w-]{11})$', arg)
if not m:
    sys.exit("usage: python yttest.py <youtube url or 11-char id>")
VID = m.group(1)

CLIENTS = {
  "IOS": ({"clientName": "IOS", "clientVersion": "20.10.4", "deviceMake": "Apple",
           "deviceModel": "iPhone16,2", "osName": "iPhone", "osVersion": "18.3.2.22D82", "hl": "en"},
          "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)", "5"),
  "ANDROID": ({"clientName": "ANDROID", "clientVersion": "20.10.38", "androidSdkVersion": 30,
               "osName": "Android", "osVersion": "11", "hl": "en"},
              "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip", "3"),
}

def player(name):
    ctx, ua, cid = CLIENTS[name]
    body = json.dumps({"videoId": VID, "contentCheckOk": True, "racyCheckOk": True,
                       "context": {"client": ctx}}).encode()
    req = urllib.request.Request("https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false",
        data=body, headers={"Content-Type": "application/json", "User-Agent": ua,
                            "X-YouTube-Client-Name": cid, "X-YouTube-Client-Version": ctx["clientVersion"]})
    return json.loads(urllib.request.urlopen(req, timeout=20).read())

def kind(b):
    if len(b) < 8: return "TOO SHORT"
    if b[4:8] in (b"ftyp", b"styp"): return "mp4/m4a OK"
    if b[:4] == b"\x1aE\xdf\xa3": return "webm OK"
    if b[:3] == b"ID3": return "mp3 OK"
    return "NOT MEDIA: " + repr(b[:40])

def get(url, ua, rng_header=None):
    h = {"User-Agent": ua}
    if rng_header: h["Range"] = rng_header
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=20)
        data = r.read(65536)                      # only read the first 64 KB
        return "HTTP %s, %d bytes, %s" % (r.status, len(data), kind(data))
    except urllib.error.HTTPError as e:
        return "HTTP %s" % e.code
    except Exception as e:
        return "ERR %s" % e

for name in CLIENTS:
    print("\n=== client", name, "===")
    try:
        pr = player(name)
    except Exception as e:
        print("player request failed:", e); continue
    ps = pr.get("playabilityStatus", {})
    print("playability:", ps.get("status"), ps.get("reason", ""))
    af = (pr.get("streamingData") or {}).get("adaptiveFormats", [])
    au = [f for f in af if f.get("url") and str(f.get("mimeType", "")).startswith("audio/")]
    f = next((x for x in au if x.get("itag") == 140), au[0] if au else None)
    if not f:
        print("no direct audio url (probably needs a PO token / signature)"); continue
    url, clen = f["url"], f.get("contentLength")
    print("itag", f.get("itag"), "len", clen)
    cua = CLIENTS[name][1]
    tests = [
      ("A no range, client UA",          url, cua, None),
      ("B Range header 0-1023",          url, cua, "bytes=0-1023"),
      ("C &range=0-1023 in url",         url + "&range=0-1023", cua, None),
      ("D &range=0-1MB in url",          url + "&range=0-1048575", cua, None),
      ("E &range=0-FULL in url (app)",   url + "&range=0-%d" % (int(clen) - 1) if clen else url, cua, None),
      ("F no range, okhttp UA (app dl)", url, "okhttp/4.12.0", None),
      ("G &range=0-FULL, okhttp UA",     url + "&range=0-%d" % (int(clen) - 1) if clen else url, "okhttp/4.12.0", None),
    ]
    for label, u, ua, rh in tests:
        print("%-32s %s" % (label, get(u, ua, rh)))
