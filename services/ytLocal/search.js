// On-device YouTube search. No dependencies. Tries several clients in order.
const CLIENTS = [
  {
    name: "WEB", id: "1", version: "2.20250120.01.00",
    ua: "Mozilla/5.0 (Linux; Android 14; SM-A065F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    client: { clientName: "WEB", clientVersion: "2.20250120.01.00", hl: "en", gl: "US" },
  },
  {
    name: "MWEB", id: "2", version: "2.20250120.01.00",
    ua: "Mozilla/5.0 (Linux; Android 14; SM-A065F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    client: { clientName: "MWEB", clientVersion: "2.20250120.01.00", hl: "en", gl: "US" },
  },
  {
    name: "IOS", id: "5", version: "20.11.6",
    ua: "com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)",
    client: { clientName: "IOS", clientVersion: "20.11.6", deviceMake: "Apple", deviceModel: "iPhone16,2", osName: "iPhone", osVersion: "18.1.0.22B83", hl: "en", gl: "US" },
  },
];

function withTimeout(promise, ms, label) {
  let t;
  const timeout = new Promise(function (_, rej) {
    t = setTimeout(function () { rej(new Error(label + " timeout")); }, ms);
  });
  return Promise.race([promise, timeout]).finally(function () { clearTimeout(t); });
}

function parseDuration(s) {
  if (!s) return 0;
  const p = String(s).split(":").map(Number);
  if (p.some(isNaN)) return 0;
  let sec = 0;
  for (const n of p) sec = sec * 60 + n;
  return sec;
}

function collect(node, out) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) { for (const n of node) collect(n, out); return; }
  if (node.videoRenderer) out.push(node.videoRenderer);
  for (const k in node) { if (k !== "videoRenderer") collect(node[k], out); }
}

function text(o) {
  if (!o) return "";
  if (o.simpleText) return o.simpleText;
  if (o.runs) return o.runs.map(function (r) { return r.text; }).join("");
  return "";
}

function toItem(v) {
  const thumbs = (v.thumbnail && v.thumbnail.thumbnails) || [];
  return {
    provider: "youtube",
    id: v.videoId,
    url: "https://www.youtube.com/watch?v=" + v.videoId,
    title: text(v.title),
    uploader: text(v.ownerText) || text(v.longBylineText),
    duration: parseDuration(text(v.lengthText)),
    thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url.split("?")[0] : "https://i.ytimg.com/vi/" + v.videoId + "/hqdefault.jpg",
    views: text(v.viewCountText),
  };
}

async function searchWith(c, query) {
  const res = await withTimeout(
    fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": c.ua,
        "X-YouTube-Client-Name": c.id,
        "X-YouTube-Client-Version": c.version,
      },
      body: JSON.stringify({ query: query, context: { client: c.client } }),
    }),
    12000,
    "search request"
  );
  if (!res.ok) throw new Error("http " + res.status);
  const data = await res.json();
  const raw = [];
  collect(data, raw);
  const seen = new Set();
  const items = [];
  for (const v of raw) {
    if (!v.videoId || seen.has(v.videoId)) continue;
    seen.add(v.videoId);
    items.push(toItem(v));
  }
  return items;
}

// Returns { client, items }. Throws only if every client fails.
export async function searchYoutubeLocal(query, limit) {
  let lastErr = null;
  for (const c of CLIENTS) {
    try {
      const items = await searchWith(c, query);
      if (items.length) return { client: c.name, items: items.slice(0, limit || 20) };
      lastErr = new Error(c.name + ": no results");
    } catch (e) {
      lastErr = new Error(c.name + ": " + e.message);
    }
  }
  throw lastErr || new Error("search failed");
}

// Drop-in for the server's remote/search call: returns { ok, data } like the server.
// serverCall() is the app's existing server request, used only if the phone fails.
export async function searchOnlineLocalFirst(q, serverCall) {
  try {
    const r = await searchYoutubeLocal(q, 20);
    try { require("react-native").ToastAndroid.show("ytSearch: phone (" + r.client + ")", 0); } catch (e) {}
    return { ok: true, data: r.items, local: true };
  } catch (e) {
    try { require("react-native").ToastAndroid.show("ytSearch: server (" + e.message + ")", 1); } catch (e2) {}
    return serverCall();
  }
}
