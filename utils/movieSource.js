import { movieDetailsThroth, popularMoviesThroth, searchMoviesThroth } from '../modules/throth-media';
import { popularAll, searchAll, detailsWeb, seriesWeb } from './webviewScraper';

export async function popularAny() {
  try { return await popularAll(); } catch (e) { return popularMoviesThroth(); }
}
export async function searchAny(q) {
  try { return await searchAll(q); } catch (e) { return searchMoviesThroth(q); }
}
export async function detailsAny(link) {
  try { return await detailsWeb(link); } catch (e) { return movieDetailsThroth(link); }
}
export const seriesAny = (link) => seriesWeb(link);

// cleanMovies may drop our extra fields; put type/episode back by link
export function withTypes(raw, cleaned) {
  const m = new Map((raw || []).map((x) => [x.link, x]));
  return (cleaned || []).map((c) => {
    const r = m.get(c.link);
    return r && r.type ? { ...c, type: r.type, episode: r.episode || null } : c;
  });
}
