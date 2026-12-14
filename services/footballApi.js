import { useEffect, useState } from "react";
// Football fixtures + artwork, served by the gateway (Api-cache weather.py,
// which now proxies TheSportsDB). Cached in memory so screens can share it.
import { gatewayFetch } from "./apiClient";

const BASE = "/api/apicache/api/weather";
const TTL_MS = 10 * 60 * 1000;
const cache = {};

async function get(path) {
  const hit = cache[path];
  if (hit && Date.now() - hit.t < TTL_MS) return hit.v;
  try {
    const res = await gatewayFetch(`${BASE}${path}`);
    if (!res.ok) throw new Error(`football ${res.status}`);
    const v = await res.json();
    cache[path] = { t: Date.now(), v };
    return v;
  } catch (e) {
    if (hit) return hit.v; // stale beats nothing
    throw e;
  }
}

// Server times are UTC; Date converts to the phone's local time (Kampala).
export function kickoffOf(m) {
  if (!m || !m.date) return null;
  const d = new Date(`${m.date}T${m.time || "00:00:00"}Z`);
  return isNaN(d.getTime()) ? null : d;
}

export function formatKickoff(m) {
  const d = kickoffOf(m);
  if (!d) return "";
  const day = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const t = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day} · ${t}`;
}

export async function getMatches(leagueId = "4328") {
  const data = await get(`/matches?league=${encodeURIComponent(leagueId)}`);
  return (data.matches || []).map((m) => ({ ...m, kickoff: kickoffOf(m) }));
}

export async function getTeam(id) {
  return get(`/team?id=${encodeURIComponent(id)}`);
}

// Upcoming matches across leagues, soonest first. Skips matches that kicked
// off more than ~2h ago.
export async function getUpcoming(leagueIds = ["4328"], limit = 20) {
  const lists = await Promise.all(
    leagueIds.map((id) => getMatches(id).catch(() => []))
  );
  const cutoff = Date.now() - 2 * 3600 * 1000;
  return lists
    .flat()
    .filter((m) => m.kickoff && m.kickoff.getTime() >= cutoff)
    .sort((a, b) => a.kickoff - b.kickoff)
    .slice(0, limit);
}

export const LEAGUES = ["4328", "4335", "4332", "4331", "4334", "4480"];

export function matchInfo(m) {
  const name = (x) => (x && x.name) || x || "";
  const parts = String(m.strEvent || m.event || m.title || "").split(/ vs /i);
  return {
    home: name(m.home || m.homeTeam || m.home_team || m.strHomeTeam || parts[0]),
    away: name(m.away || m.awayTeam || m.away_team || m.strAwayTeam || parts[1]),
    league: m.league || m.strLeague || "Football",
    image: m.banner || m.strBanner || m.image || m.thumb || m.strThumb || m.poster,
    live: !!m.kickoff && m.kickoff.getTime() <= Date.now(),
    time: formatKickoff(m),
    kickoff: m.kickoff,
  };
}

const clean = (t) => ` ${String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").replace(/\b(fc|cf|afc|sc|ac)\b/g, "")
  .replace(/\bman (utd|united)\b/, "manchester united").replace(/\bman city\b/, "manchester city")
  .replace(/\bspurs\b/, "tottenham").replace(/\bpsg\b/, "paris saint germain")
  .replace(/\s+/g, " ").trim()} `;

export function findBanner(title, fixtures) {
  if (/\b(women|u19|u21|u23)\b/i.test(title)) return null;
  const sides = title.split(/\s+(?:vs?\.?|-|–|x)\s+/i).map(clean);
  if (sides.length !== 2) return null;
  const same = (a, b) => a.trim() && b.trim() && (a.includes(b) || b.includes(a));
  for (const m of fixtures) {
    const i = matchInfo(m);
    if (i.image && same(sides[0], clean(i.home)) && same(sides[1], clean(i.away))) return i.image;
  }
  return null;
}

export function useNextMatch() {
  const [match, setMatch] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => getUpcoming(LEAGUES, 1).then((v) => alive && setMatch(v[0] ? matchInfo(v[0]) : null));
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return match;
}
