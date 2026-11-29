import { popularAny, searchAny, detailsAny, withTypes } from '../utils/movieSource';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, RefreshControl, TouchableOpacity, StyleSheet, Keyboard, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { popularMoviesThroth, searchMoviesThroth, movieDetailsThroth } from '../modules/throth-media';
import { cleanMovies, cleanDetails } from '../utils/throthClean';
import { reportScrollY } from '../utils/shellScroll';
import PosterCard from '../components/tv/PosterCard';
import ErrorBox from '../components/tv/ErrorBox';
import { Skel, PosterGridSkeleton } from '../components/tv/Skeleton';
import { C } from '../components/tv/tvTheme';
import MovieDetailScreen from './MovieDetailScreen';
import FootballPlayer from '../components/tv/FootballPlayer';

const IDLE = { status: 'idle', items: [], error: null };
const ROW_COUNT = 8;
const CACHE_KEY = '@throth_tv_details_v1';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

// Module-level memory cache
const memCache = new Map(); // link -> { data, time }
let storageCache = null;
let storageLoaded = false;

async function getStorageCache() {
  if (storageLoaded) return storageCache;
  storageLoaded = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const now = Date.now();
      storageCache = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.data && (now - (v.time || 0) < CACHE_TTL)) {
          storageCache[k] = v;
          memCache.set(k, v);
        }
      }
    }
  } catch (e) {}
  storageCache = storageCache || {};
  return storageCache;
}

async function saveToCache(link, data) {
  const item = { data, time: Date.now() };
  memCache.set(link, item);
  try {
    const cache = await getStorageCache();
    cache[link] = item;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (e) {}
}

// Shared queue with concurrency 1
class FetchQueue {
  constructor() {
    this.queue = [];
    this.active = false;
  }
  add(task) {
    return new Promise((resolve, reject) => {
      this.queue.push({ task, resolve, reject });
      this.next();
    });
  }
  async next() {
    if (this.active || this.queue.length === 0) return;
    this.active = true;
    const { task, resolve, reject } = this.queue.shift();
    try {
      const res = await task();
      resolve(res);
    } catch (e) {
      reject(e);
    } finally {
      this.active = false;
      this.next();
    }
  }
}

const fetchQueue = new FetchQueue();
const inFlight = new Set();
const failedLinks = new Set(); // links that failed after retry

async function fetchDetailsWithRetry(link) {
  if (memCache.has(link)) return memCache.get(link).data;
  const cache = await getStorageCache();
  if (cache[link]) {
    memCache.set(link, cache[link]);
    return cache[link].data;
  }
  if (failedLinks.has(link)) return null;

  try {
    const raw = await fetchQueue.add(() => detailsAny(link));
    const details = cleanDetails(raw);
    await saveToCache(link, details);
    return details;
  } catch (e1) {
    // Retry once after 10 seconds
    await new Promise((r) => setTimeout(r, 10000));
    try {
      const raw2 = await fetchQueue.add(() => detailsAny(link));
      const details2 = cleanDetails(raw2);
      await saveToCache(link, details2);
      return details2;
    } catch (e2) {
      failedLinks.add(link);
      return null;
    }
  }
}

async function load(setState, seq, fn) {
  const id = ++seq.current;
  setState({ status: 'loading', items: [], error: null });
  try {
    const items = await fn();
    if (seq.current === id) setState({ status: 'ok', items, error: null });
  } catch (e) {
    if (seq.current === id) setState({ status: 'error', items: [], error: e });
  }
}

// ---- List caches (Popular + search). Bump the version to clear everything. ----
const LIST_CACHE_VERSION = 'v1';
const POP_KEY = 'tv_popular_' + LIST_CACHE_VERSION;
const SEARCH_KEY = 'tv_search_' + LIST_CACHE_VERSION;
const POP_TTL = 6 * 60 * 60 * 1000;     // drop Popular cache after 6h
const POP_FRESH = 60 * 60 * 1000;       // refresh in background after 1h
const SEARCH_TTL = 30 * 60 * 1000;      // search results live 30 min
const SEARCH_MAX = 20;                  // keep the last 20 queries
let memPopular = null;                  // { items, time }
const memSearch = new Map();            // query -> { items, time }
let searchLoading = null;

async function readPopularCache() {
  try {
    const raw = await AsyncStorage.getItem(POP_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && Array.isArray(v.items) && v.items.length && Date.now() - (v.time || 0) < POP_TTL) return v;
  } catch (e) {}
  return null;
}

async function writePopularCache(items, time) {
  if (!Array.isArray(items) || !items.length) return; // never cache an empty list
  try { await AsyncStorage.setItem(POP_KEY, JSON.stringify({ items, time: time || Date.now() })); } catch (e) {}
}

function ensureSearchLoaded() {
  if (!searchLoading) {
    searchLoading = (async () => {
      try {
        const raw = await AsyncStorage.getItem(SEARCH_KEY);
        const obj = raw ? JSON.parse(raw) : {};
        Object.keys(obj).forEach((k) => memSearch.set(k, obj[k]));
      } catch (e) {}
    })();
  }
  return searchLoading;
}

async function readSearchCache(key) {
  await ensureSearchLoaded();
  const v = memSearch.get(key);
  if (v && Array.isArray(v.items) && v.items.length && Date.now() - (v.time || 0) < SEARCH_TTL) return v;
  return null;
}

async function writeSearchCache(key, items, keepTime) {
  if (!Array.isArray(items) || !items.length) return; // never cache an empty result
  await ensureSearchLoaded();
  const old = memSearch.get(key);
  memSearch.delete(key);
  memSearch.set(key, { items, time: keepTime && old ? old.time : Date.now() });
  while (memSearch.size > SEARCH_MAX) memSearch.delete(memSearch.keys().next().value);
  try { await AsyncStorage.setItem(SEARCH_KEY, JSON.stringify(Object.fromEntries(memSearch))); } catch (e) {}
}

export default function TVScreen({ onTrackPress }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gridW = Math.floor((width - 40 - 24) / 3);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [movieQ, setMovieQ] = useState('');
  const [popular, setPopular] = useState(IDLE);
  const [movieRes, setMovieRes] = useState(IDLE);
  const [selected, setSelected] = useState(null);
  const [footballOpen, setFootballOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const popSeq = useRef(0);
  const movSeq = useRef(0);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const loadPopular = useCallback(async (force = false) => {
    const id = ++popSeq.current;
    const cached = force ? null : ((memPopular && memPopular.items.length) ? memPopular : await readPopularCache());
    if (!isMounted.current || popSeq.current !== id) return;
    if (cached) {
      memPopular = cached;
      setPopular({ status: 'ok', items: cached.items, error: null });
      if (Date.now() - (cached.time || 0) < POP_FRESH) return; // fresh enough
    } else {
      setPopular((prev) => (prev.items.length ? prev : { status: 'loading', items: [], error: null }));
    }
    try {
      const raw = await popularAny();
      const list = Array.isArray(raw) ? raw : [];
      const kept = withTypes(list, cleanMovies(list, { requirePoster: false }));
      global.__popDebug = 'raw ' + list.length + ' / kept ' + kept.length + ' / posters ' + kept.filter((m) => m.poster).length;
      if (!isMounted.current || popSeq.current !== id) return;
      if (kept.length) {
        memPopular = { items: kept, time: Date.now() };
        writePopularCache(kept, memPopular.time);
        setPopular({ status: 'ok', items: kept, error: null });
      } else {
        setPopular((prev) => (prev.items.length ? prev : { status: 'ok', items: [], error: null }));
      }
    } catch (e) {
      if (!isMounted.current || popSeq.current !== id) return;
      setPopular((prev) => (prev.items.length ? prev : { status: 'error', items: [], error: e }));
    }
  }, []);
  useEffect(() => { loadPopular(); }, [loadPopular]);

  // Save lazily fetched posters/durations back into the cache (keeps the original timestamp).
  useEffect(() => {
    if (popular.status !== 'ok' || !popular.items.length) return;
    const t = setTimeout(() => {
      const time = (memPopular && memPopular.time) || Date.now();
      memPopular = { items: popular.items, time };
      writePopularCache(popular.items, time);
    }, 1500);
    return () => clearTimeout(t);
  }, [popular]);

  useEffect(() => {
    if (movieRes.status !== 'ok' || !movieRes.items.length || !movieQ) return;
    const key = movieQ.trim().toLowerCase();
    const t = setTimeout(() => writeSearchCache(key, movieRes.items, true), 1500);
    return () => clearTimeout(t);
  }, [movieRes]);

  const runMovies = async (q, force = false) => {
    setMovieQ(q);
    const key = q.trim().toLowerCase();
    const id = ++movSeq.current;
    const hit = force ? null : await readSearchCache(key);
    if (!isMounted.current || movSeq.current !== id) return;
    if (hit) {
      setMovieRes({ status: 'ok', items: hit.items, error: null });
      return;
    }
    setMovieRes((prev) => (prev.items.length ? prev : { status: 'loading', items: [], error: null }));
    try {
      const items = (await (async () => { const r = await searchAny(q); return withTypes(r, cleanMovies(r, { requirePoster: false })); })());
      if (!isMounted.current || movSeq.current !== id) return;
      if (items.length) writeSearchCache(key, items);
      setMovieRes({ status: 'ok', items, error: null });
    } catch (e) {
      if (!isMounted.current || movSeq.current !== id) return;
      setMovieRes((prev) => (prev.items.length ? prev : { status: 'error', items: [], error: e }));
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      if (searchOpen && movieQ) await runMovies(movieQ, true);
      else await loadPopular(true);
    } finally {
      if (isMounted.current) setRefreshing(false);
    }
  };

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    Keyboard.dismiss();
    runMovies(q);
  };

  const closeSearch = () => {
    movSeq.current++;
    setSearchOpen(false); setQuery(''); setMovieQ('');
    setMovieRes(IDLE);
  };

  // Lazy poster fetcher for currently active items + 3 ahead
  const activeItems = searchOpen && movieQ ? movieRes.items : popular.items;
  const activeSeqRef = searchOpen && movieQ ? movSeq : popSeq;

  useEffect(() => {
    if (!activeItems || activeItems.length === 0) return;

    // Estimate visible range based on scrollY
    // Row height ~ math.round(132 * 1.5) + title height ~ 220px for horizontal row, plus grid
    // Approximate index calculation or simply fetch the first N items where N covers visible + 3 ahead.
    // Since it's a ScrollView, let's determine visible items + 3 ahead generously (e.g. up to 15 items ahead of scroll).
    const approxIndex = Math.max(0, Math.floor(scrollY / 120) * 3);
    const countToFetch = approxIndex + 12; // visible + 3 ahead + buffer
    const batch = activeItems.slice(0, countToFetch);

    const currentSeqId = activeSeqRef.current;

    batch.forEach((movie) => {
      if (!movie || !movie.link) return;
      if (movie.poster && movie.duration) return; // already has poster & duration
      if (memCache.has(movie.link) || inFlight.has(movie.link) || failedLinks.has(movie.link)) {
        // If in memory cache, apply immediately if missing in state
        const cached = memCache.get(movie.link);
        if (cached && cached.data && (!movie.poster || !movie.duration)) {
          const d = cached.data;
          if (isMounted.current && activeSeqRef.current === currentSeqId) {
            const updater = (prev) => ({
              ...prev,
              items: prev.items.map((m) => m.link === movie.link ? { ...m, poster: m.poster || d.poster, duration: m.duration || d.duration, cast: m.cast?.length ? m.cast : d.cast } : m)
            });
            if (searchOpen && movieQ) setMovieRes(updater);
            else setPopular(updater);
          }
        }
        return;
      }

      inFlight.add(movie.link);
      fetchDetailsWithRetry(movie.link).then((d) => {
        inFlight.delete(movie.link);
        if (!isMounted.current || activeSeqRef.current !== currentSeqId) return;
        if (d && (d.poster || d.duration || d.cast?.length)) {
          const updater = (prev) => ({
            ...prev,
            items: prev.items.map((m) => m.link === movie.link ? { ...m, poster: m.poster || d.poster, duration: m.duration || d.duration, cast: m.cast?.length ? m.cast : d.cast } : m)
          });
          if (searchOpen && movieQ) setMovieRes(updater);
          else setPopular(updater);
        }
      }).catch(() => {
        inFlight.delete(movie.link);
      });
    });
  }, [activeItems, scrollY, searchOpen, movieQ]);

  const grid = (items) => (
    <View style={s.grid}>
      {items.map((m, i) => <PosterCard key={`${m.link}-${i}`} movie={m} width={gridW} onPress={setSelected} />)}
    </View>
  );

  const renderMovies = () => {
    if (searchOpen && movieQ) {
      return (
        <View style={s.pad}>
          <Text style={s.section}>Results for “{movieQ}”</Text>
          {movieRes.status === 'loading' && (
            <>
              <Text style={s.hint}>Searching… this can take up to a minute.</Text>
              <PosterGridSkeleton width={gridW} count={6} />
            </>
          )}
          {movieRes.status === 'error' && <ErrorBox error={movieRes.error} fallback="Search failed" onRetry={() => runMovies(movieQ)} />}
          {movieRes.status === 'ok' && (movieRes.items.length ? grid(movieRes.items) : <Text style={s.hint}>No movies found.</Text>)}
        </View>
      );
    }
    const rowItems = popular.items.slice(0, ROW_COUNT);
    const gridItems = popular.items.slice(ROW_COUNT);
    return (
      <View>
        <Text style={[s.section, s.pad]}>Popular</Text>
        {popular.status === 'loading' && (
          <View style={s.pad}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[0, 1, 2].map((i) => <Skel key={i} style={{ width: 132, height: 198, borderRadius: 16 }} />)}
            </View>
            <View style={{ height: 20 }} />
            <PosterGridSkeleton width={gridW} count={3} />
          </View>
        )}
        {popular.status === 'error' && <ErrorBox error={popular.error} fallback="Could not load movies" onRetry={loadPopular} />}
        {popular.status === 'ok' && !popular.items.length && <Text style={[s.hint, s.pad]}>No movies right now.{global.__popDebug ? ' (' + global.__popDebug + ')' : ''}</Text>}
        {popular.status === 'ok' && popular.items.length > 0 && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {rowItems.map((m, i) => <PosterCard key={`${m.link}-${i}`} movie={m} width={132} onPress={setSelected} />)}
            </ScrollView>
            {gridItems.length > 0 && <View style={[s.pad, { marginTop: 24 }]}>{grid(gridItems)}</View>}
          </>
        )}
      </View>
    );
  };

  return (
    <View style={s.root}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#8B3DFF" />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          setScrollY(y);
          reportScrollY(y);
        }}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 150 }}
      >
        <View style={[s.header, s.pad]}>
          <Text style={s.h1}>TV</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => setFootballOpen(true)}
              style={{
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 20,
                backgroundColor: C.surface2,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Ionicons name="football" size={17} color={C.accent} />
              <Text style={{ color: C.text, fontSize: 12, fontWeight: '700' }}>Live Football</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.iconBtn} onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))} accessibilityLabel={searchOpen ? 'Close search' : 'Search'}>
              <Ionicons name={searchOpen ? 'close' : 'search'} size={20} color={C.text} />
            </TouchableOpacity>
          </View>
        </View>

        {searchOpen && (
          <View style={[s.searchBar, s.padMargin]}>
            <Ionicons name="search" size={18} color={C.muted} />
            <TextInput
              style={s.input}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={submit}
              autoFocus
              returnKeyType="search"
              placeholder="Search movies"
              placeholderTextColor={C.muted}
              selectionColor={C.accent}
            />
          </View>
        )}

        <View style={{ marginTop: 20 }}>{renderMovies()}</View>
      </ScrollView>

      {selected && <MovieDetailScreen movie={selected} onClose={() => setSelected(null)} onTrackPress={onTrackPress} />}
    <FootballPlayer visible={footballOpen} onClose={() => setFootballOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { paddingHorizontal: 20 },
  padMargin: { marginHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { color: C.text, fontSize: 30, fontWeight: '800' },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, borderRadius: 23, paddingHorizontal: 16, marginTop: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  input: { flex: 1, color: C.text, fontSize: 15, paddingVertical: 0 },
  section: { color: C.text, fontSize: 19, fontWeight: '800', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  hint: { color: C.muted, fontSize: 14, textAlign: 'center', marginVertical: 14 },
});
