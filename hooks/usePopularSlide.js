import { useEffect, useState } from "react";
import { API_BASE, gatewayHeaders } from "../services/apiClient";
import { memoGet, memoSet } from "../utils/memoCache";
import { getRegion } from "../utils/region";

const COLORS = ["#4E1B2A", "#BF2F6B"];

const withTimeout = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

function countryName(code) {
  try {
    const n = new Intl.DisplayNames(["en"], { type: "region" }).of(code);
    if (n) return n;
  } catch {}
  return code;
}

// Apple's free per-country chart feed (no key). Returns [] on any failure.
async function fetchChart(code) {
  try {
    const url = `https://rss.applemarketingtools.com/api/v2/${code.toLowerCase()}/music/most-played/25/songs.json`;
    const res = await withTimeout(fetch(url), 6000);
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data && data.feed && data.feed.results) || [];
    return list.map((r) => ({
      title: r.name,
      artist: r.artistName,
      artwork: r.artworkUrl100 ? r.artworkUrl100.replace("100x100bb", "600x600bb") : null,
    }));
  } catch {
    return [];
  }
}

// Turn chart entries into playable tracks via the same search the Mix uses.
async function resolveQueue(items) {
  const found = await Promise.all(
    items.slice(0, 10).map(async (item) => {
      try {
        const params = new URLSearchParams({ q: `${item.artist} ${item.title}`, limit: "1" });
        const res = await fetch(`${API_BASE}/api/apicache/api/music/search?${params.toString()}`, {
          headers: gatewayHeaders(),
        });
        const data = await res.json();
        return data.tracks && data.tracks[0] ? data.tracks[0] : null;
      } catch {
        return null;
      }
    })
  );
  return found.filter(Boolean);
}

// Returns a hero slide for "Popular in <your country>", or null.
export default function usePopularSlide(onTrackPress) {
  const [pop, setPop] = useState(memoGet("heroPopular") || null);

  useEffect(() => {
    if (pop) return;
    let cancelled = false;
    (async () => {
      try {
        const region = await getRegion();
        let code = region;
        let items = await fetchChart(code);
        if (items.length === 0 && code !== "US") {
          code = "US"; // region has no chart, fall back
          items = await fetchChart(code);
        }
        if (cancelled || items.length === 0) return;
        setPop(memoSet("heroPopular", { code, items: items.slice(0, 15) }));
      } catch {
        // no slide if anything fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!pop) return null;
  const top = pop.items[0];

  return {
    key: "popularRegion",
    label: `POPULAR IN ${countryName(pop.code).toUpperCase()}`,
    title: top.title,
    tagline: `${top.artist} · ${pop.items.length} popular tracks`,
    artwork: top.artwork,
    colors: COLORS,
    onPlay: async () => {
      const queue = await resolveQueue(pop.items);
      if (queue.length > 0 && onTrackPress) onTrackPress(queue[0], queue);
    },
  };
}
