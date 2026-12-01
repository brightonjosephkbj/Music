// Direct YouTube stream resolver: plain fetch, no WebView, no server.
// Returns { stream_url, title, ext, mime, duration, bytes, height, client, headers, expires, id, uploader, thumbnail }.
// Throws on failure so the caller can fall back to the server.
const CLIENTS = [
  {
    name: "ANDROID_VR", id: 28, ver: "1.60.19",
    ua: "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
    ctx: { clientName: "ANDROID_VR", clientVersion: "1.60.19", deviceMake: "Oculus", deviceModel: "Quest 3", osName: "Android", osVersion: "12L", androidSdkVersion: 32 },
  },
  {
    name: "IOS", id: 5, ver: "20.10.4",
    ua: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
    ctx: { clientName: "IOS", clientVersion: "20.10.4", deviceMake: "Apple", deviceModel: "iPhone16,2", osName: "iPhone", osVersion: "18.3.2.22D82" },
  },
];

export function ytVideoId(input) {
  const s = String(input || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

async function fetchPlayer(client, id, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      signal: ctl.signal,
      headers: {
        "Content-Type": "application/json",
        "User-Agent": client.ua,
        "X-YouTube-Client-Name": String(client.id),
        "X-YouTube-Client-Version": client.ver,
        Origin: "https://www.youtube.com",
      },
      body: JSON.stringify({
        context: { client: { ...client.ctx, hl: "en", gl: "US" } },
        videoId: id, contentCheckOk: true, racyCheckOk: true,
      }),
    });
    if (!res.ok) throw new Error("player http " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function pickAudio(formats) {
  const audio = formats.filter((f) => f.url && /^audio\//.test(f.mimeType || ""));
  const mp4 = audio.filter((f) => /^audio\/mp4/.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  if (mp4.length) return { f: mp4[0], ext: "m4a" };
  const webm = audio.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  if (webm.length) return { f: webm[0], ext: "webm" };
  return null;
}

// muxed (video+audio) mp4 only; adaptive video-only streams would need merging
function pickVideo(muxed) {
  const v = muxed.filter((f) => f.url && /^video\/mp4/.test(f.mimeType || "") && /mp4a/.test(f.mimeType || "")).sort((a, b) => (b.height || 0) - (a.height || 0));
  return v.length ? { f: v[0], ext: "mp4" } : null;
}

export async function ytDirectExtract(urlOrId, mode = "audio", quality = "medium") {
  const id = ytVideoId(urlOrId);
  if (!id) throw new Error("ytDirect: not a YouTube link");
  let lastErr = null;
  for (const c of CLIENTS) {
    try {
      const j = await fetchPlayer(c, id, 15000);
      const ps = j.playabilityStatus || {};
      if (ps.status !== "OK") { lastErr = new Error("ytDirect " + c.name + ": " + (ps.status || "no status") + (ps.reason ? " " + ps.reason : "")); continue; }
      const sd = j.streamingData || {};
      const pick = mode === "video" ? pickVideo(sd.formats || []) : pickAudio([...(sd.formats || []), ...(sd.adaptiveFormats || [])]);
      if (!pick) { lastErr = new Error("ytDirect " + c.name + ": no usable format"); continue; }
      const f = pick.f;
      const d = j.videoDetails || {};
      let expires = 0;
      try { expires = Number(new URL(f.url).searchParams.get("expire")) || 0; } catch {}
      const bytes = Number(f.contentLength) || 0;
      const su = bytes ? f.url + (f.url.includes("?") ? "&" : "?") + "range=0-" + (bytes - 1) : f.url;
      return {
        stream_url: su, title: d.title || id, ext: pick.ext,
        mime: String(f.mimeType || "").split(";")[0],
        duration: Number(d.lengthSeconds) || 0, bytes: Number(f.contentLength) || 0,
        height: f.height || 0, client: c.name, headers: { "User-Agent": c.ua },
        expires, id, uploader: d.author || "", thumbnail: (d.thumbnail && d.thumbnail.thumbnails && d.thumbnail.thumbnails.slice(-1)[0] && d.thumbnail.thumbnails.slice(-1)[0].url) || "",
      };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("ytDirect: all clients failed");
}
