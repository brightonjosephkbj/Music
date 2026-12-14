import { getAudioUrlLocal, youtubeId } from "./extract.js";

let localDisabledUntil = 0;
const sizes = new Map();
const ids = new Map();

export function resetCooldown() { localDisabledUntil = 0; }
export function localSizeFor(url) { return sizes.get(url) || 0; }
export function videoIdFor(url) { return ids.get(url) || null; }

// serverFn(pageUrl, mode, quality) is the app's existing server call.
export async function resolveAudio(pageUrl, serverFn, quality) {
  const vid = youtubeId(pageUrl);
  if (vid && Date.now() > localDisabledUntil) {
    try {
      const r = await getAudioUrlLocal(vid);
      if (!r.size) throw new Error("no size");
      sizes.set(r.url, r.size);
      ids.set(r.url, vid);
      return {
        job_id: null,
        stream_url: r.url,
        size: r.size,
        title: r.title,
        mimetype: "audio/mp4",
        ext: "m4a",
        estimated_seconds: 0,
        local: true,
      };
    } catch (e) {
      localDisabledUntil = Date.now() + 10 * 60 * 1000;
    }
  }
  return serverFn(pageUrl, "audio", quality || "medium");
}
