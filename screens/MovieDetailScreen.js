import { detailsAny, seriesAny } from '../utils/movieSource';
import SeriesPicker from '../components/tv/SeriesPicker';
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
import { Skel } from '../components/tv/Skeleton';
import { C } from '../components/tv/tvTheme';
import { scrapeMovie } from '../utils/webviewScraper';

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
  const isSeries = movie.type === 'series';
  const [series, setSeries] = useState(null);
  const [seriesBusy, setSeriesBusy] = useState(false);
  const [seriesErr, setSeriesErr] = useState(null);
  const [epUrl, setEpUrl] = useState(isSeries ? movie.link : null);
  const [epLabel, setEpLabel] = useState(movie.episode ? movie.episode.replace('.', '') : '');
  const playLink = isSeries && epUrl ? epUrl : movie.link;
  const playTitle = isSeries && epLabel ? movie.movie_name + ' ' + epLabel : movie.movie_name;

  useEffect(() => {
    if (!isSeries) return;
    setSeriesBusy(true);
    seriesAny(movie.link).then((d) => {
      if (!alive.current) return;
      setSeries(d);
      const cur = (d.episodes || []).find((e) => e.current);
      if (cur) { setEpUrl(cur.url); setEpLabel('S' + (d.season || 1) + 'E' + cur.n); }
    }).catch((e) => { if (alive.current) setSeriesErr(e); })
      .finally(() => { if (alive.current) setSeriesBusy(false); });
  }, [movie.link]);

  const pickEpisode = (e) => {
    setEpUrl(e.url);
    setEpLabel('S' + ((series && series.season) || 1) + 'E' + e.n);
    setActionError(null);
  };
  const pickSeason = async (sn) => {
    setSeriesBusy(true); setSeriesErr(null);
    try {
      const d = await seriesAny(sn.url);
      if (!alive.current) return;
      if (!d.episodes || !d.episodes.length) throw new Error('No episodes');
      setSeries({ ...d, seasons: d.seasons && d.seasons.length ? d.seasons : (series ? series.seasons : []) });
      const first = d.episodes[0];
      setEpUrl(first.url);
      setEpLabel('S' + (d.season || sn.n) + 'E' + first.n);
    } catch (e) { if (alive.current) setSeriesErr(e); }
    finally { if (alive.current) setSeriesBusy(false); }
  };

  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);

  const loadInfo = useCallback(async () => {
    if (movie.type === 'series') return;
    setLoadingInfo(true);
    setInfoError(null);
    try {
      const d = cleanDetails(await detailsAny(movie.link));
      if (!alive.current) return;
      setInfo((p) => ({ cast: d.cast.length ? d.cast : p.cast, duration: d.duration || p.duration }));
    } catch (e) {
      if (alive.current) setInfoError(e);
    } finally {
      if (alive.current) setLoadingInfo(false);
    }
  }, [movie.link]);

  useEffect(() => {
    if (!movie.cast || !movie.cast.length || !movie.duration) loadInfo();
  }, [movie, loadInfo]);

  const watch = async () => {
    if (watchBusy) return;
    setWatchBusy(true);
    setActionError(null);
    try {
      const url = await resolveStream(playLink);
      if (!url) throw new Error('No stream URL');
      onTrackPress && onTrackPress({
        provider: 'throth',
        id: playLink,
        type: 'video',
        title: playTitle,
        artist: formatMovieDuration(info.duration),
        artwork: movie.poster,
        stream_url: url,
      });
    } catch (e) {
      if (alive.current) {
        try {
          setActionError(friendlyError(e, 'Could not start the movie'));
        } catch (err) {
          setActionError('Could not start the movie');
        }
      }
    } finally {
      if (alive.current) setWatchBusy(false);
    }
  };

  const download = async () => {
    if (dl.phase !== 'idle') return;
    const key = 'throth-' + String(playLink).replace(/[^a-zA-Z0-9]/g, '').slice(-40);
    setActionError(null);
    setDl({ phase: 'resolving', pct: 0 });
    let started = false;
    let saved = false;
    try {
      const url = await resolveStream(playLink);
      if (!url) throw new Error('No stream URL');
      startDownload(key, { title: playTitle });
      started = true;
      if (alive.current) setDl({ phase: 'downloading', pct: 0 });
      let localUri = FileSystem.documentDirectory + buildLibraryFilename(playTitle, 'Movie', key, 'mp4');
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
        title: playTitle,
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
        if (alive.current) {
          try {
            setActionError(friendlyError(e, 'Download failed'));
          } catch (err) {
            setActionError('Download failed');
          }
        }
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

  const hasUpdate = infoError ? needsUpdate(infoError) : false;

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
          {!!dur && (
            <View style={s.chipRow}>
              <View style={s.chip}>
                <Ionicons name="time-outline" size={13} color={C.text} />
                <Text style={s.chipText}>{dur}</Text>
              </View>
            </View>
          )}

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
          {!!actionError && <Text style={s.error}>{isSeries && <SeriesPicker series={series} busy={seriesBusy} error={seriesErr} epUrl={epUrl} onEpisode={pickEpisode} onSeason={pickSeason} />}
        {actionError}</Text>}

          {(loadingInfo || info.cast.length > 0 || infoError) && <Text style={s.section}>Cast</Text>}
          {loadingInfo && !info.cast.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[0, 1, 2, 3].map((i) => (
                <Skel key={i} style={{ width: 80, height: 32, borderRadius: 16 }} />
              ))}
            </View>
          ) : info.cast.length > 0 ? (
            <View style={s.castWrap}>
              {info.cast.map((n, i) => (
                <View key={`${n}-${i}`} style={s.castChip}>
                  <Text style={s.castText}>{n}</Text>
                </View>
              ))}
            </View>
          ) : infoError ? (
            <TouchableOpacity style={s.errorBox} onPress={hasUpdate ? undefined : loadInfo}>
              <Ionicons name="alert-circle-outline" size={18} color={C.danger} />
              <Text style={s.errorBoxText}>
                {hasUpdate ? 'Update the app to see the cast.' : 'Cast could not be loaded. Tap to retry.'}
              </Text>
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
  castWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  castChip: { backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  castText: { color: C.text, fontSize: 13, fontWeight: '600' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,80,80,0.12)', borderWidth: 1, borderColor: 'rgba(255,80,80,0.3)', borderRadius: 14, padding: 12 },
  errorBoxText: { color: C.danger, fontSize: 13, flex: 1 },
  back: { position: 'absolute', left: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(14,11,20,0.7)', alignItems: 'center', justifyContent: 'center' },
});

async function resolveStream(link) {
  try { return toStreamUrl(await extractMovieThroth(link)); }
  catch (e) { return await scrapeMovie(link); }
}
