const CHROME = "Mozilla/5.0 (Linux; Android 14; SM-A065F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const CLIENTS = [
  { name: "VISIONOS", id: "101", version: "0.1", ua: CHROME,
    ctx: { deviceMake: "Apple", deviceModel: "RealityDevice14,1", osName: "visionOS", osVersion: "1.3.21O771" } },
  { name: "ANDROID_VR", id: "28", version: "1.60.19",
    ua: "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
    ctx: { deviceMake: "Oculus", deviceModel: "Quest 3", androidSdkVersion: 32, osName: "Android", osVersion: "12L" } },
  { name: "IOS", id: "5", version: "20.11.6",
    ua: "com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)",
    ctx: { deviceMake: "Apple", deviceModel: "iPhone16,2", osName: "iPhone", osVersion: "18.1.0.22B83" } },
];

function timed(promise, ms, label) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(label + " timeout")), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

export function youtubeId(url) {
  const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i);
  return m ? m[1] : null;
}

let visitor = "";
async function getVisitorData() {
  if (visitor) return visitor;
  try {
    const r = await timed(fetch("https://www.youtube.com/", { headers: { "User-Agent": CHROME, "Accept-Language": "en-US,en;q=0.9" } }), 15000, "visitor");
    const m = (await timed(r.text(), 15000, "visitor")).match(/"visitorData":"([^"]+)"/);
    visitor = m ? m[1] : "";
  } catch (e) {}
  return visitor;
}

async function tryClient(c, videoId, vd) {
  const client = { clientName: c.name, clientVersion: c.version, hl: "en", gl: "US", ...c.ctx };
  const headers = { "Content-Type": "application/json", "User-Agent": c.ua, "X-YouTube-Client-Name": c.id, "X-YouTube-Client-Version": c.version };
  if (vd) { client.visitorData = vd; headers["X-Goog-Visitor-Id"] = vd; }

  const res = await timed(fetch("https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST", headers,
    body: JSON.stringify({ videoId, contentCheckOk: true, racyCheckOk: true, context: { client } }),
  }), 15000, "player request");
  if (!res.ok) throw new Error("player http " + res.status);

  const data = await res.json();
  const st = data.playabilityStatus;
  if (!st || st.status !== "OK") throw new Error("playability: " + (st && st.status) + " " + ((st && st.reason) || ""));

  const a = ((data.streamingData && data.streamingData.adaptiveFormats) || [])
    .filter(f => f.url && /^audio\/mp4/.test(f.mimeType || ""))
    .sort((x, y) => (y.bitrate || 0) - (x.bitrate || 0))[0];
  if (!a) throw new Error("no direct audio url");

  const size = Number(a.contentLength) || 0;
  if (size) {
    const p = await timed(fetch(a.url, { headers: { Range: `bytes=${size - 1}-${size - 1}` } }), 15000, "probe");
    if (p.status !== 206) throw new Error("probe http " + p.status);
  }

  const v = data.videoDetails || {};
  return { url: a.url, client: c.name, mime: a.mimeType, bitrate: a.bitrate || 0, size,
    duration: Number(v.lengthSeconds) || 0, title: v.title || "", author: v.author || "" };
}

export async function getAudioUrlLocal(videoId) {
  const vd = await getVisitorData();
  const errors = [];
  for (const c of CLIENTS) {
    try {
      return await tryClient(c, videoId, vd);
    } catch (e) {
      errors.push(c.name + ": " + e.message);
    }
  }
  visitor = "";
  throw new Error(errors.join(" | "));
}
