import { isRawErrors } from './friendlyError';
// Helpers for cleaning Throth data and handling native errors.

// Fix mojibake ("TimothÃ©e") and double-escaped apostrophes ("O\\'Hara").
export function fixText(s) {
  if (typeof s !== 'string') return s;
  let out = s.replace(/\\+'/g, "'");
  if (/[ÃÂ]/.test(out)) {
    try { out = decodeURIComponent(escape(out)); } catch (e) {}
  }
  return out.trim();
}

// Cast can be ["Name", ...] or [{name: "Name"}, ...].
export function castNames(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((c) => (typeof c === 'string' ? c : c && c.name))
    .map(fixText)
    .filter(Boolean);
}

// Drop "Access denied" items (and, by default, items without a poster).
export function cleanMovies(list, { requirePoster = true } = {}) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((m) => m && typeof m.movie_name === 'string' && m.link)
    .filter((m) => !m.movie_name.startsWith('Access denied'))
    .filter((m) => !requirePoster || !!m.poster)
    .map((m) => ({
      ...m,
      movie_name: fixText(m.movie_name),
      duration: m.duration || null,
      cast: castNames(m.cast),
    }));
}

// movieDetailsThroth(link) result -> { cast, duration, poster }
export function cleanDetails(d) {
  const x = (d && (d.movie || d.details)) || d || {};
  return {
    cast: castNames(x.cast),
    duration: x.duration || null,
    poster: (typeof x.poster === 'string' && x.poster.trim()) ? x.poster.trim() : null,
  };
}

function ytVideoId(u) {
  const x = String(u || '');
  const m = x.match(/[?&]v=([\w-]{6,})/) || x.match(/youtu\.be\/([\w-]{6,})/) || x.match(/\/shorts\/([\w-]{6,})/);
  return m ? m[1] : null;
}

// SoundCloud results: add the field names the search rows and downloads read.
export function cleanTracks(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((t) => t && t.url && typeof t.title === 'string')
    .map((t) => {
      const creator = fixText(t.creator || '');
      return {
        ...t,
        title: fixText(t.title),
        creator,
        id: t.id || t.url,
        artist: creator,
        artwork: t.artwork_url || null,
        duration: t.duration_ms ? Math.round(t.duration_ms / 1000) : 0,
      };
    });
}

// YouTube results from searchThroth -> the shape the YouTube rows already use.
export function cleanSearch(raw) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.results) ? raw.results : []);
  return list
    .filter((t) => t && t.url && typeof t.title === 'string')
    .map((t) => {
      const creator = fixText(t.creator || '');
      return {
        ...t,
        id: t.id || ytVideoId(t.url) || t.url,
        title: fixText(t.title),
        creator,
        uploader: creator,
        thumbnail: t.artwork_url || t.thumbnail || null,
        duration: t.duration_ms ? Math.round(t.duration_ms / 1000) : (t.duration || 0),
      };
    });
}

// extractMovieThroth returns a URL, sometimes as a JSON-quoted string.
export function toStreamUrl(x) {
  let v = x;
  if (typeof v === 'string') {
    v = v.trim();
    if (v.startsWith('"') || v.startsWith('{')) { try { v = JSON.parse(v); } catch (e) {} }
  }
  if (v && typeof v === 'object') v = v.url || v.stream_url || v.direct_url || v.link || null;
  return typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;
}

// musicStreamThroth result -> best format: progressive mp3, then aac_160k, then aac_96k.
export function pickMusicFormat(res) {
  const list = Array.isArray(res && res.formats)
    ? res.formats.filter((f) => f && f.direct_url && f.format_id !== 'abr_sq' && !/encrypted/i.test(f.container || ''))
    : [];
  const isHls = (f) => /\.m3u8(?:$|[?#])/i.test(f.direct_url) || /mpegurl/i.test(f.mime_type || '');
  const mp3 = list.find(
    (f) => !isHls(f) && (/mp3|mpeg/i.test(f.container || '') || /mpeg|mp3/i.test(f.mime_type || '') || /\.mp3(?:$|[?#])/i.test(f.direct_url))
  );
  return mp3 || list.find((f) => f.format_id === 'aac_160k') || list.find((f) => f.format_id === 'aac_96k') || null;
}

// True when the installed APK lacks the native function.
export function needsUpdate(e) {
  return /is not a function/i.test(String((e && e.message) || e));
}

export function friendlyError(e, fallback) {
  if (isRawErrors()) {
    const o = e && e.original ? e.original : e;
    return String((o && o.message) || o || fallback || 'Unknown error');
  }
  if (needsUpdate(e)) return 'Update the app to use this feature';
  return (fallback || 'Something went wrong') + '. Please try again.';
}

export function formatDurationMs(ms) {
  if (!ms || ms < 0) return '';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Movie duration is shown as given; a bare number is guessed (>=600 = seconds, else minutes).
export function formatMovieDuration(d) {
  if (d == null || d === '') return '';
  if (typeof d === 'number') {
    const mins = d >= 600 ? Math.round(d / 60) : Math.round(d);
    return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  }
  return String(d).trim();
}

export function initials(name) {
  const p = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}
