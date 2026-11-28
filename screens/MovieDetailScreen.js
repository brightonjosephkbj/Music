import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, BackHandler, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import { movieDetailsThroth, extractMovieThroth } from '../modules/throth-media';
import { cleanDetails, toStreamUrl, friendlyError, needsUpdate, formatMovieDuration } from '../utils/throthClean';
import { useDownloads } from '../context/DownloadsContext';
import { finalizeDownload } from '../services/mediaConvert';
import { addDownloadEntry } from '../data/libraryStorage';
import { saveDownloadToSharedStorage } from '../data/mediaLibrarySave';
import { buildLibraryFilename } from '../utils/libraryFileNaming';
import CastAvatar from '../components/tv/CastAvatar';
import { Skel } from '../components/tv/Skeleton';
import { C } from '../components/tv/tvTheme';

// Movie detail, drawn over the TV screen. Watch Now plays through the app's
// player (onTrackPress -> App.js playTrack); Download uses the DownloadsContext
// pipeline exactly like SearchScreen.
export default function MovieDetailScreen({ movie, onClose, onTrackPress }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { startDownload, updateProgress, finishDownload, registerControls, isCancelled } = useDownloads();
  const [info, setInfo] = useState({ cast: movie.cast || [], duration: movie.duration || null });
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [infoError, setInfoError] = useState(null);
  const [watchBusy, setWatchBusy] = useState(false);
  const [dl, setDl] = useState({ phase: 'idle', pct: 0 });
  const [actionError, setActionError] = useState(null);
  const alive = useRef(true);

  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);

  const loadInfo = useCallback(async () => {
    setLoadingInfo(true);
    setInfoError(null);
    try {
      const d = cleanDetails(await movieDetailsThroth(movie.link));
      if (!alive.current) return;
      setInfo((p) => ({ cast: d.cast.length ? d.cast : p.cast, duration: d.duration || p.duration }));
    } catch (e) {
      if (alive.current) setInfoError(e);
    } finally {
      if (alive.current) setLoadingInfo(false);
    }
  }, [movie.link]);

  // Popular items have no cast/duration: fetch them on open.
  useEffect(() => {
    if (!movie.cast || !movie.cast.length || !movie.duration) loadInfo();
  }, [movie, loadInfo]);

  const watch = async () => {
    if (watchBusy) return;
    setWatchBusy(true);
    setActionError(null);
    try {
      const url = toStreamUrl(await extractMovieThroth(movie.link)); // resolve right before playing
      if (!url) throw new Error('No stream URL');
      onTrackPress && onTrackPress({
        provider: 'throth',
        id: movie.link,
        type: 'video',
        title: movie.movie_name,
        artist: formatMovieDuration(info.duration),
        artwork: movie.poster,
        stream_url: url,
      });
    } catch (e) {
      if (alive.current) setActionError(friendlyError(e, 'Could not start the movie'));
    } finally {
      if (alive.current) setWatchBusy(false);
    }
  };

  const download = async () => {
    if (dl.phase !== 'idle') return;
    const key = 'throth-' + String(movie.link).replace(/[^a-zA-Z0-9]/g, '').slice(-40);
    setActionError(null);
    setDl({ phase: 'resolving', pct: 0 });
    let started = false;
    let saved = false;
    try {
      const url = toStreamUrl(await extractMovieThroth(movie.link));
      if (!url) throw new Error('No stream URL');
      startDownload(key, { title: movie.movie_name });
      started = true;
      if (alive.current) setDl({ phase: 'downloading', pct: 0 });
      let localUri = FileSystem.documentDirectory + buildLibraryFilename(movie.movie_name, 'Movie', key, 'mp4');
      const resumable = FileSystem.createDownloadResumable(url, localUri, {}, (ev) => {
        const pct = ev.totalBytesExpectedToWrite > 0 ? ev.totalBytesWritten / ev.totalBytesExpectedToWrite : 0;
        if (alive.current) setDl({ phase: 'downloading', pct });
        updateProgress(key, pct);
      });
      registerControls(key, {
        pause: () => resumable.pauseAsync().catch(() => {}),
        resume: () => resumable.resumeAsync().catch(() => {}),
        cancel: async () => {
          try { await resumable.pauseAsync(); } catch {}
          try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        },
      });
      await resumable.downloadAsync();
      if (isCancelled(key)) {
        try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        if (alive.current) setDl({ phase: 'idle', pct: 0 });
        return;
      }
      localUri = await finalizeDownload(localUri, 'video');
      await saveDownloadToSharedStorage(localUri);
      await addDownloadEntry({
        id: `throth_${Date.now()}`,
        type: 'video',
        title: movie.movie_name,
        artist: '',
        artwork: movie.poster,
        localUri,
        duration: 0,
        source: 'throth',
        fromSearch: true,
        addedAt: Date.now(),
      });
      saved = true;
      if (alive.current) setDl({ phase: 'done', pct: 1 });
    } catch (e) {
      if (!started || !isCancelled(key)) {
        if (alive.current) setActionError(friendlyError(e, 'Download failed'));
      }
      if (alive.current) setDl({ phase: 'idle', pct: 0 });
    } finally {
      if (started && !isCancelled(key)) finishDownload(key, { success: saved });
    }
  };

  const posterW = Math.min(width * 0.58, 250);
  const dur = formatMovieDuration(info.duration);
  const dlLabel =
    dl.phase === 'resolving' ? 'Preparing…' :
    dl.phase === 'downloading' ? `${Math.round(dl.pct * 100)}%` :
    dl.phase === 'done' ? 'Saved' : 'Download';

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingTop: insets.top + 56, alignItems: 'center' }}>
          {!!movie.poster && <Image source={{ uri: movie.poster }} blurRadius={40} style={s.backdrop} />}
          <LinearGradient colors={['rgba(14,11,20,0.2)', C.bg]} style={s.backdrop} />
          <View style={[s.poster, { width: posterW, height: Math.round(posterW * 1.5) }]}>
            {!!movie.poster && <Image source={{ uri: movie.poster }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
          </View>
        </View>

        <View style={s.pad}>
          <Text style={s.title}>{movie.movie_name}</Text>
          <View style={s.chipRow}>
            {loadingInfo && !dur ? <Skel style={{ width: 70, height: 26, borderRadius: 13 }} /> : null}
            {!!dur && (
              <View style={s.chip}>
                <Ionicons name="time-outline" size={13} color={C.text} />
                <Text style={s.chipText}>{dur}</Text>
              </View>
            )}
          </View>

          <View style={s.btnRow}>
            <TouchableOpacity style={[s.watch, watchBusy && { opacity: 0.7 }]} onPress={watch} disabled={watchBusy} activeOpacity={0.85}>
              {watchBusy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="play" size={18} color="#fff" />}
              <Text style={s.watchText}>{watchBusy ? 'Loading…' : 'Watch Now'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.dl} onPress={download} disabled={dl.phase !== 'idle'} activeOpacity={0.85}>
              <Ionicons name={dl.phase === 'done' ? 'checkmark' : 'download-outline'} size={18} color={C.text} />
              <Text style={s.dlText}>{dlLabel}</Text>
            </TouchableOpacity>
          </View>
          {!!actionError && <Text style={s.error}>{actionError}</Text>}

          {(loadingInfo || info.cast.length > 0 || infoError) && <Text style={s.section}>Cast</Text>}
          {loadingInfo && !info.cast.length ? (
            <View style={{ flexDirection: 'row' }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={{ width: 76, alignItems: 'center', marginRight: 10 }}>
                  <Skel style={{ width: 60, height: 60, borderRadius: 30 }} />
                  <Skel style={{ width: 52, height: 9, marginTop: 8, borderRadius: 4 }} />
                </View>
              ))}
            </View>
          ) : info.cast.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {info.cast.map((n, i) => <CastAvatar key={`${n}-${i}`} name={n} />)}
            </ScrollView>
          ) : infoError ? (
            <TouchableOpacity onPress={needsUpdate(infoError) ? undefined : loadInfo}>
              <Text style={s.muted}>{needsUpdate(infoError) ? 'Update the app to see the cast.' : 'Cast could not be loaded. Tap to retry.'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>

      <TouchableOpacity style={[s.back, { top: insets.top + 10 }]} onPress={onClose} accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={C.text} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: C.bg, zIndex: 20 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 420, opacity: 0.9 },
  poster: { borderRadius: 20, overflow: 'hidden', backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, elevation: 12 },
  pad: { paddingHorizontal: 20, marginTop: 20 },
  title: { color: C.text, fontSize: 24, fontWeight: '800', textAlign: 'center', lineHeight: 30 },
  chipRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 10, minHeight: 26 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.surface2, borderRadius: 999, paddingHorizontal: 12, height: 26 },
  chipText: { color: C.text, fontSize: 12, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 22 },
  watch: { flex: 1.5, height: 50, borderRadius: 25, backgroundColor: C.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  watchText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  dl: { flex: 1, height: 50, borderRadius: 25, borderWidth: 1.5, borderColor: C.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dlText: { color: C.text, fontSize: 14, fontWeight: '700' },
  error: { color: C.danger, fontSize: 13, textAlign: 'center', marginTop: 12 },
  section: { color: C.text, fontSize: 17, fontWeight: '800', marginTop: 28, marginBottom: 12 },
  muted: { color: C.muted, fontSize: 13 },
  back: { position: 'absolute', left: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(14,11,20,0.7)', alignItems: 'center', justifyContent: 'center' },
});
