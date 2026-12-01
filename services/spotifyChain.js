import * as FileSystem from "expo-file-system/legacy";
import { musicSearchThroth, musicDownloadThroth } from "../modules/throth-media";
import { cleanTracks } from "../utils/throthClean";
import { saveDownloadToSharedStorage } from "../data/mediaLibrarySave";

const MIN_SECONDS = 60;                 // drop previews / snippets
const MAX_TRIES = 3;                    // candidates to try per song
const BAD_WORDS = /\b(cover|karaoke|instrumental|type beat|slowed|sped up|8d|nightcore|reverb|remix contest|mixtape|megamix|mega mix|non[- ]?stop|dj set|live set|full album|podcast|compilation|playlist|jukebox|hour|hours|hrs|session|vol\.? ?\d+)\b/i;
const HARD_LENGTH = true; // reject by length, not just score

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

function wantSeconds(t) {
  const d = Number(t.duration_ms ? t.duration_ms / 1000 : t.duration) || 0;
  return d > 3600 ? d / 1000 : d; // guard: value was in ms
}

// Search SoundCloud and return the best candidates, best first.
export async function soundcloudCandidates(track) {
  const title = track.title || track.name || "";
  const artist = track.artist || (Array.isArray(track.artists) ? track.artists[0] : "") || "";
  const raw = await musicSearchThroth(`${title} ${artist}`.trim());
  const list = cleanTracks(raw);
  const want = wantSeconds(track);
  const wantTitle = norm(title).split(" ").filter(Boolean);
  const wantArtist = norm(artist);
  const wantsBad = BAD_WORDS.test(title);

  return list
    .filter((c) => c.url && (c.duration || 0) >= MIN_SECONDS)
    .filter((c) => {
      const d = c.duration || 0;
      if (want > 0) {
        const hi = Math.max(want * 1.5, want + 45);
        if (d > hi || d < want * 0.6) return false;
      }
      return d <= Math.max(600, want * 1.5); // never over 10 min unless the song itself is
    })
    .filter((c) => wantsBad || !BAD_WORDS.test(c.title || ""))
    .map((c) => {
      let score = 0;
      const ct = norm(c.title);
      if (wantTitle.length) score += (wantTitle.filter((w) => ct.includes(w)).length / wantTitle.length) * 5;
      if (wantArtist && norm(`${c.title} ${c.artist}`).includes(wantArtist)) score += 3;
      if (want && c.duration) {
        const diff = Math.abs(c.duration - want);
        score += diff <= 5 ? 4 : diff <= 15 ? 2 : diff <= 40 ? 1 : -3;
      }
      return { c, score };
    })
    .filter((x) => x.score > 2)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);
}

// Download one Spotify track from SoundCloud. Returns an entry-like object
// (localUri, title, artist, ...) or throws. DRM tracks are skipped.
export async function downloadTrackFromSoundCloud(track) {
  const cands = (await soundcloudCandidates(track)).slice(0, MAX_TRIES);
  if (!cands.length) throw new Error("No match on SoundCloud");

  const outDir = (FileSystem.documentDirectory || "").replace(/^file:\/\//, "") + "throth_downloads/";
  let lastErr = null;
  for (const c of cands) {
    try {
      const res = await musicDownloadThroth(c.url, c.title, outDir);
      if (!res || !res.path) throw new Error("empty result");
      const uri = /^file:\/\//.test(res.path) ? res.path : "file://" + res.path;
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists || !info.size || info.size < 20000) throw new Error("file too small");
      await saveDownloadToSharedStorage(uri);
      return {
        localUri: uri,
        title: track.title || track.name || c.title,
        artist: track.artist || c.artist || "",
        artwork: track.art || track.artwork || track.image || c.artwork || null,
        duration: c.duration || 0,
        source: "soundcloud",
        source_url: c.url,
      };
    } catch (e) {
      lastErr = e;               // DRM, bad file, network: try the next candidate
    }
  }
  throw new Error("SoundCloud failed: " + String((lastErr && lastErr.message) || lastErr));
}

// Run `worker` over `items` with at most `limit` running at once.
export async function runPool(items, limit, worker) {
  let i = 0;
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: n }, async () => {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      await worker(items[idx], idx);
    }
  }));
}
