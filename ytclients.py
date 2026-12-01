import sys, re, json, urllib.request, urllib.error

arg = sys.argv[1]
VID = (re.search(r'(?:youtu\.be/|[?&]v=|/shorts/)([\w-]{11})', arg) or re.match(r'^([\w-]{11})$', arg)).group(1)

CLIENTS = {
 "ANDROID_VR": ({"clientName": "ANDROID_VR", "clientVersion": "1.62.27", "deviceMake": "Oculus",
   "deviceModel": "Quest 3", "osName": "Android", "osVersion": "12L", "androidSdkVersion": 32, "hl": "en"},
   "com.google.android.apps.youtube.vr.oculus/1.62.27 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip", "28"),
 "ANDROID_MUSIC": ({"clientName": "ANDROID_MUSIC", "clientVersion": "7.27.52", "osName": "Android",
   "osVersion": "11", "androidSdkVersion": 30, "hl": "en"},
   "com.google.android.apps.youtube.music/7.27.52 (Linux; U; Android 11) gzip", "21"),
 "IOS (control)": ({"clientName": "IOS", "clientVersion": "20.10.4", "deviceMake": "Apple",
   "deviceModel": "iPhone16,2", "osName": "iPhone", "osVersion": "18.3.2.22D82", "hl": "en"},
   "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)", "5"),
}

def player(ctx, ua, cid):
    body = json.dumps({"videoId": VID, "contentCheckOk": True, "racyCheckOk": True,
                       "context": {"client": ctx}}).encode()
    req = urllib.request.Request("https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false",
        data=body, headers={"Content-Type": "application/json", "User-Agent": ua,
        "X-YouTube-Client-Name": cid, "X-YouTube-Client-Version": ctx["clientVersion"]})
    return json.loads(urllib.request.urlopen(req, timeout=20).read())

def rng(url, ua, a, b):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url + "&range=%d-%d" % (a, b), headers={"User-Agent": ua}), timeout=40)
        return "HTTP %s, %d bytes" % (r.status, len(r.read()))
    except urllib.error.HTTPError as e:
        return "HTTP %s" % e.code
    except Exception as e:
        return "ERR %s" % e

for name, (ctx, ua, cid) in CLIENTS.items():
    print("\n=== %s ===" % name)
    try:
        pr = player(ctx, ua, cid)
    except Exception as e:
        print("player request failed:", e); continue
    ps = pr.get("playabilityStatus", {})
    print("playability:", ps.get("status"), ps.get("reason", ""))
    af = (pr.get("streamingData") or {}).get("adaptiveFormats", [])
    au = [f for f in af if f.get("url") and str(f.get("mimeType", "")).startswith("audio/")]
    f = next((x for x in au if x.get("itag") == 140), au[0] if au else None)
    if not f:
        print("no direct audio url"); continue
    url, total = f["url"], int(f.get("contentLength") or 0)
    print("itag", f.get("itag"), "len", total)
    print("start  0-1023        ", rng(url, ua, 0, 1023))
    print("end    last 1 KB     ", rng(url, ua, total - 1024, total - 1))
    print("full   0-end         ", rng(url, ua, 0, total - 1))
