import { FiltersEngine, Request } from '@ghostery/adblocker';

let engine = null;
let loading = null;

const SAFE_HOSTS = [
  'total-sport.org',
  'redirectus.net',
];

export function preloadAdBlocker() {
  if (engine) return Promise.resolve(engine);
  if (loading) return loading;

  loading = FiltersEngine.fromPrebuiltAdsOnly(fetch)
    .then(result => {
      engine = result;
      console.log('[Obsidian] Ghostery filters loaded');
      return engine;
    })
    .catch(error => {
      loading = null;
      console.warn('[Obsidian] Ghostery failed:', error);
      return null;
    });

  return loading;
}

export function shouldBlockAd(url, sourceUrl) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (SAFE_HOSTS.some(
      safe => host === safe || host.endsWith('.' + safe)
    )) return false;

    if (!engine) return false;

    const request = Request.fromRawDetails({
      url,
      sourceUrl: sourceUrl || 'https://total-sport.org/',
      type: 'main_frame',
    });

    return Boolean(engine.match(request));
  } catch (_) {
    return false;
  }
}
