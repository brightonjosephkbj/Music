import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Keyboard, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { popularMoviesThroth, searchMoviesThroth } from '../modules/throth-media';
import { cleanMovies } from '../utils/throthClean';
import { reportScrollY } from '../utils/shellScroll';
import PosterCard from '../components/tv/PosterCard';
import ErrorBox from '../components/tv/ErrorBox';
import { Skel, PosterGridSkeleton } from '../components/tv/Skeleton';
import { C } from '../components/tv/tvTheme';
import MovieDetailScreen from './MovieDetailScreen';

const IDLE = { status: 'idle', items: [], error: null };
const ROW_COUNT = 8; // posters in the horizontal "Popular" row; the rest go in the grid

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
  const popSeq = useRef(0);
  const movSeq = useRef(0);

  const loadPopular = useCallback(
    () => load(setPopular, popSeq, async () => {
      const raw = await popularMoviesThroth();
      const list = Array.isArray(raw) ? raw : [];
      const kept = cleanMovies(list, { requirePoster: false });
      global.__popDebug = 'raw ' + list.length + ' / kept ' + kept.length + ' / posters ' + kept.filter((m) => m.poster).length;
      return kept;
    }),
    []
  );
  useEffect(() => { loadPopular(); }, [loadPopular]);

  const runMovies = (q) => {
    setMovieQ(q);
    load(setMovieRes, movSeq, async () => cleanMovies(await searchMoviesThroth(q), { requirePoster: false }));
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => reportScrollY(e.nativeEvent.contentOffset.y)}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 150 }}
      >
        <View style={[s.header, s.pad]}>
          <Text style={s.h1}>TV</Text>
          <TouchableOpacity style={s.iconBtn} onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))} accessibilityLabel={searchOpen ? 'Close search' : 'Search'}>
            <Ionicons name={searchOpen ? 'close' : 'search'} size={20} color={C.text} />
          </TouchableOpacity>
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
