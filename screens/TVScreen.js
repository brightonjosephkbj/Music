import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Keyboard, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { popularMoviesThroth, searchMoviesThroth, musicSearchThroth } from '../modules/throth-media';
import { cleanMovies, cleanTracks } from '../utils/throthClean';
import { reportScrollY } from '../utils/shellScroll';
import PosterCard from '../components/tv/PosterCard';
import MusicRow from '../components/tv/MusicRow';
import ErrorBox from '../components/tv/ErrorBox';
import { Skel, PosterGridSkeleton } from '../components/tv/Skeleton';
import { resolveMusicTrack } from '../components/tv/musicActions';
import { C } from '../components/tv/tvTheme';
import MovieDetailScreen from './MovieDetailScreen';

const IDLE = { status: 'idle', items: [], error: null };
const ROW_COUNT = 8; // posters in the horizontal "Popular" row; the rest go in the grid

// Runs fn, ignoring results of older calls (seq), and stores status/items/error.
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

// TV tab: Movies | Music. onTrackPress is App.js playTrack (passed by MainTabs).
export default function TVScreen({ onTrackPress }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gridW = Math.floor((width - 40 - 24) / 3);

  const [mode, setMode] = useState('movies');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [movieQ, setMovieQ] = useState('');
  const [musicQ, setMusicQ] = useState('');
  const [popular, setPopular] = useState(IDLE);
  const [movieRes, setMovieRes] = useState(IDLE);
  const [musicRes, setMusicRes] = useState(IDLE);
  const [selected, setSelected] = useState(null);
  const [busyUrl, setBusyUrl] = useState(null);
  const [playError, setPlayError] = useState(null);
  const popSeq = useRef(0);
  const movSeq = useRef(0);
  const musSeq = useRef(0);

  const loadPopular = useCallback(
    () => load(setPopular, popSeq, async () => cleanMovies(await popularMoviesThroth())),
    []
  );
  useEffect(() => { loadPopular(); }, [loadPopular]);

  const runMovies = (q) => {
    setMovieQ(q);
    load(setMovieRes, movSeq, async () => cleanMovies(await searchMoviesThroth(q), { requirePoster: false }));
  };
  const runMusic = (q) => {
    setMusicQ(q);
    load(setMusicRes, musSeq, async () => cleanTracks(await musicSearchThroth(q)));
  };

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    Keyboard.dismiss();
    setPlayError(null);
    if (mode === 'movies') runMovies(q); else runMusic(q);
  };

  const closeSearch = () => {
    movSeq.current++; musSeq.current++;
    setSearchOpen(false); setQuery(''); setMovieQ(''); setMusicQ('');
    setMovieRes(IDLE); setMusicRes(IDLE); setPlayError(null);
  };

  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setQuery('');
    setPlayError(null);
  };

  const playMusic = async (item) => {
    if (busyUrl) return;
    setBusyUrl(item.url);
    setPlayError(null);
    try {
      const track = await resolveMusicTrack(item); // resolved right before playing (links expire)
      onTrackPress && onTrackPress(track);
    } catch (e) {
      setPlayError(/is not a function/i.test(String(e && e.message)) ? 'Update the app to use this feature' : 'Could not play this song. Try again.');
    } finally {
      setBusyUrl(null);
    }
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
        {popular.status === 'ok' && !popular.items.length && <Text style={[s.hint, s.pad]}>No movies right now.</Text>}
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

  const renderMusic = () => {
    if (!searchOpen || !musicQ) {
      return (
        <View style={s.empty}>
          <Ionicons name="musical-notes-outline" size={34} color={C.muted} />
          <Text style={s.hint}>Tap the search icon to find a song or artist.</Text>
        </View>
      );
    }
    return (
      <View style={s.pad}>
        {!!playError && (
          <TouchableOpacity onPress={() => setPlayError(null)}>
            <Text style={s.error}>{playError}</Text>
          </TouchableOpacity>
        )}
        {musicRes.status === 'loading' && [0, 1, 2, 3, 4].map((i) => <Skel key={i} style={{ height: 96, borderRadius: 16, marginBottom: 10 }} />)}
        {musicRes.status === 'error' && <ErrorBox error={musicRes.error} fallback="Search failed" onRetry={() => runMusic(musicQ)} />}
        {musicRes.status === 'ok' && !musicRes.items.length && <Text style={s.hint}>No songs found.</Text>}
        {musicRes.status === 'ok' && musicRes.items.map((t, i) => (
          <MusicRow key={`${t.url}-${i}`} item={t} busy={busyUrl === t.url} onPlay={playMusic} />
        ))}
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
              placeholder={mode === 'movies' ? 'Search movies' : 'Search songs or artists'}
              placeholderTextColor={C.muted}
              selectionColor={C.accent}
            />
          </View>
        )}

        <View style={[s.seg, s.padMargin]}>
          {[['movies', 'Movies'], ['music', 'Music']].map(([k, label]) => (
            <TouchableOpacity key={k} style={[s.segBtn, mode === k && s.segOn]} onPress={() => switchMode(k)} activeOpacity={0.85}>
              <Text style={[s.segText, mode === k && s.segTextOn]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ marginTop: 20 }}>{mode === 'movies' ? renderMovies() : renderMusic()}</View>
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
  seg: { flexDirection: 'row', marginTop: 16, backgroundColor: C.surface, borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.accent },
  segText: { color: C.muted, fontSize: 14, fontWeight: '700' },
  segTextOn: { color: '#fff' },
  section: { color: C.text, fontSize: 19, fontWeight: '800', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  hint: { color: C.muted, fontSize: 14, textAlign: 'center', marginVertical: 14 },
  error: { color: C.danger, fontSize: 13, textAlign: 'center', marginBottom: 12 },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30, gap: 8 },
});
