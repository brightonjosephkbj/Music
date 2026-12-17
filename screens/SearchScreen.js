import SponsoredPill from "../components/SponsoredPill";
import { searchOnlineLocalFirst } from "../services/ytLocal/search";
import { createDownload } from "../services/ytLocal/localDownload";
import { friendlyError } from "../utils/friendlyError";
import React, { useState, useEffect, useRef } from "react";
import { Animated as RNAnimated } from "react-native";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
} from "react-native";
import { BlurView } from "expo-blur";
import HomeBackground from "../components/home/HomeBackground";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { finalizeDownload } from "../services/mediaConvert";
import { getDownloads, saveDownloads, addDownloadEntry } from "../data/libraryStorage";
import { useDownloads } from "../context/DownloadsContext";
import { playNext, addToQueue } from "../services/queueBridge";
import useSuggestions from "../hooks/useSuggestions";

import { authedHeaders } from "../services/apiClient";
import { lightningExtract } from "../services/urlFetchClient";
import { buildLibraryFilename } from "../utils/libraryFileNaming";
import { saveDownloadToSharedStorage } from "../data/mediaLibrarySave";
import { reportScrollY } from "../utils/shellScroll";
import { fetchWithTimeout } from "../utils/fetchWithTimeout";
import { musicSearchThroth, searchThroth, musicDownloadThroth } from "../modules/throth-media";
import { cleanTracks, cleanSearch } from "../utils/throthClean";
import { resolveMusicTrack } from "../components/tv/musicActions";

const API_BASE = "https://gateway-b0tx.onrender.com";
const SEARCH_TIMEOUT_MS = 20000;
const JET_BLACK = "#0D0E10";
const ORCHID = "#D97757";
const GLASS_BG = "rgba(25,26,29,0.92)";
const GLASS_BORDER = "rgba(255,255,255,0.10)";
const TEXT_PRIMARY = "#F1EFEA";
const TEXT_SECONDARY = "#999A9D";
const ACCENT = "#D97757";
const ACCENT_ON = "#0D0E10";

const SOURCES = [
  { key: "online", label: "Online" },
  { key: "soundcloud", label: "SoundCloud" },
  { key: "youtube", label: "YouTube" },
  { key: "both", label: "Both" },
];

const TRENDING = [
  { label: "Afrobeats hits", q: "afrobeats hits" },
  { label: "Amapiano mix", q: "amapiano mix" },
  { label: "Slowed and reverb", q: "slowed and reverb" },
];

function formatDuration(sec) {
  if (!sec && sec !== 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function trackKey(t) {
  return `${t.provider || 'unknown'}-${t.id || t.url || Math.random()}`;
}

const QUALITY_OPTIONS = [
  { key: "audio_high", mode: "audio", quality: "high", ext: "mp3", label: "Audio - High Quality (MP3)" },
  { key: "audio_medium", mode: "audio", quality: "medium", ext: "mp3", label: "Audio - Medium Quality (MP3)" },
  { key: "video_720", mode: "video", quality: "medium", ext: "mp4", label: "Video - 720p (MP4)" },
];

const LONG_SECS = 20 * 60;
const MOVIE_WORDS = /\b(full movie|movie|film|episode|season|documentary|trailer)\b/i;
const MIX_WORDS = /\b(mix|mixtape|megamix|non[- ]?stop|playlist|dj set|live set|jukebox|compilation|hour|hours|hrs|full album|podcast|radio|lofi|lo-fi|best of|hits)\b/i;

function classifyVideo(item) {
  const dur = (item && item.duration) || 0;
  if (dur < LONG_SECS) return "short";
  const title = (item && item.title) || "";
  if (MOVIE_WORDS.test(title)) return "movie";
  if (MIX_WORDS.test(title)) return "mix";
  return "movie";
}

const RECENTS_KEY = "b24_recent_searches_v1";
const MOODS = [
  { label: "Afrobeats", q: "afrobeats", icon: "flame", fg: "#FFB86B", bg: "rgba(255,150,60,0.18)", border: "rgba(255,170,90,0.35)" },
  { label: "Chill", q: "chill vibes", icon: "moon", fg: "#9CB8FF", bg: "rgba(90,130,255,0.18)", border: "rgba(120,160,255,0.35)" },
  { label: "Workout", q: "workout mix", icon: "barbell", fg: "#FF8A8A", bg: "rgba(255,90,90,0.18)", border: "rgba(255,120,120,0.35)" },
  { label: "Love songs", q: "love songs", icon: "heart", fg: "#FF9AD5", bg: "rgba(255,90,180,0.18)", border: "rgba(255,130,200,0.35)" },
  { label: "Throwbacks", q: "throwback hits", icon: "sparkles", fg: "#C89BFF", bg: "rgba(160,100,255,0.18)", border: "rgba(190,140,255,0.35)" },
  { label: "Party", q: "party mix", icon: "musical-notes", fg: "#8CE0A0", bg: "rgba(80,220,130,0.16)", border: "rgba(120,230,160,0.35)" },
];

const QUICK_DL = { key: "audio_medium", mode: "audio", quality: "medium", ext: "mp3", label: "Audio - Medium Quality (MP3)" };

const dlStyles = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ACCENT, alignItems: "center", justifyContent: "center", marginLeft: 10 },
  btnBusy: { backgroundColor: "transparent", borderWidth: 2, borderColor: ACCENT },
  btnDone: { backgroundColor: "#2E9E5B" },
  btnPct: { color: TEXT_PRIMARY, fontSize: 11, fontWeight: "800" },
  topLabel: { color: ORCHID, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  card: { backgroundColor: GLASS_BG, borderWidth: 1, borderColor: GLASS_BORDER, borderRadius: 16, padding: 12, marginBottom: 10, marginHorizontal: 4 },
  cardTop: { flexDirection: "row", justifyContent: "space-between" },
  cardTitle: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: "700" },
  cardPct: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: "700" },
  bar: { height: 5, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 3, marginVertical: 9, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: ACCENT, borderRadius: 3 },
  cardSub: { color: TEXT_SECONDARY, fontSize: 11.5 },
});

function DlCard({ progress, preparing }) {
  const a = useRef(new RNAnimated.Value(0)).current;
  useEffect(() => {
    RNAnimated.timing(a, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [a]);
  const pct = Math.round(progress * 100);
  return (
    <RNAnimated.View style={[dlStyles.card, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] }]}>
      <View style={dlStyles.cardTop}>
        <Text style={dlStyles.cardTitle}>{preparing ? "Preparing…" : "Downloading"}</Text>
        <Text style={dlStyles.cardPct}>{preparing ? "" : pct + "%"}</Text>
      </View>
      <View style={dlStyles.bar}><View style={[dlStyles.barFill, { width: pct + "%" }]} /></View>
      <Text style={dlStyles.cardSub}>MP3 · saves to your library</Text>
    </RNAnimated.View>
  );
}

const chipStyles = StyleSheet.create({
  row: { marginTop: 4, marginBottom: 8 },
  rowContent: { paddingRight: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, marginRight: 8,
    backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)",
  },
  chipOn: { backgroundColor: ORCHID, borderColor: ORCHID },
  chipText: { color: "rgba(255,255,255,0.65)", fontSize: 13, fontWeight: "700" },
  chipTextOn: { color: "#fff" },
  empty: { color: "rgba(255,255,255,0.5)", fontSize: 13, paddingVertical: 14, textAlign: "center" },
});

const CATEGORY_LABELS = {
  music: "Music",
  podcast: "Podcasts",
  lecture: "Lectures",
  audiobook: "Audiobooks",
};
function categoryLabel(key) {
  return CATEGORY_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
}

export default function SearchScreen({ onTrackPress, onPasteLinkPress }) {
  const { startDownload, updateProgress, finishDownload, registerControls, isCancelled } = useDownloads();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("online");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [categories, setCategories] = useState({});
  const [searched, setSearched] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const suggestions = useSuggestions(showSuggest ? query : "");

  const [downloadingKey, setDownloadingKey] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadedIds, setDownloadedIds] = useState(() => new Set());

  const [ytResults, setYtResults] = useState([]);
  const [scResults, setScResults] = useState([]);
  const [throthBothNote, setThrothBothNote] = useState(null);

  const [ytFilter, setYtFilter] = useState("songs");
  const searchRequestId = useRef(0);
  const searchAbortController = useRef(null);
  const [resolvingIds, setResolvingIds] = useState(() => new Set());

  const [sheetItem, setSheetItem] = useState(null);
  const sheetVisible = !!sheetItem;
  const [showAllFormats, setShowAllFormats] = useState(false);
  const sheetKind = sheetItem ? classifyVideo(sheetItem) : "short";
  const sheetOptions = (() => {
    const video = QUALITY_OPTIONS.filter((o) => o.mode === "video");
    const audio = QUALITY_OPTIONS.filter((o) => o.mode === "audio");
    if (sheetKind === "movie") return showAllFormats ? [...video, ...audio] : video;
    return [...audio, ...video];
  })();

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [batchSheetOpen, setBatchSheetOpen] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const [recents, setRecents] = useState([]);
  useEffect(() => () => {
    searchRequestId.current += 1;
    searchAbortController.current?.abort();
    searchAbortController.current = null;
  }, []);
  useEffect(() => {
    AsyncStorage.getItem(RECENTS_KEY)
      .then((raw) => { if (raw) setRecents(JSON.parse(raw)); })
      .catch(() => {});
  }, []);
  const saveRecent = (q) => {
    const next = [q, ...recents.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    setRecents(next);
    AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next)).catch(() => {});
  };
  const clearRecents = () => {
    setRecents([]);
    AsyncStorage.removeItem(RECENTS_KEY).catch(() => {});
  };

  const runSearch = async (override) => {
    const q = (typeof override === "string" ? override : query).trim();
    setShowSuggest(false);
    if (typeof override === "string") setQuery(override);
    if (!q) {
      searchRequestId.current += 1;
      searchAbortController.current?.abort();
      searchAbortController.current = null;
      setLoading(false);
      return;
    }
    const requestId = ++searchRequestId.current;
    searchAbortController.current?.abort();
    const requestController = new AbortController();
    searchAbortController.current = requestController;
    saveRecent(q);
    setLoading(true);
    setError(null);
    setSearched(true);
    setThrothBothNote(null);

    try {
      if (source === "soundcloud") {
        const raw = await musicSearchThroth(q);
        if (requestId !== searchRequestId.current) return;
        const tracks = cleanTracks(raw);
        setScResults(tracks);
        setYtResults([]);
        setCategories({});
        syncDownloadedIds([], [], tracks);
      } else if (source === "youtube") {
        const raw = await searchThroth(q);
        if (requestId !== searchRequestId.current) return;
        const list = cleanSearch(raw).filter((i) => i.url && i.duration >= 60 && i.duration <= 720);
        setYtResults(list);
        setScResults([]);
        setCategories({});
        syncDownloadedIds([], list, []);
      } else if (source === "both") {
        const [scRes, ytRes] = await Promise.allSettled([
          musicSearchThroth(q),
          searchThroth(q)
        ]);
        if (requestId !== searchRequestId.current) return;

        let scList = [];
        let ytList = [];
        const failedSources = [];

        if (scRes.status === "fulfilled") {
          scList = cleanTracks(scRes.value);
        } else {
          failedSources.push("SoundCloud");
        }

        if (ytRes.status === "fulfilled") {
          ytList = cleanSearch(ytRes.value).filter((i) => i.url && i.duration >= 60 && i.duration <= 720);
        } else {
          failedSources.push("YouTube");
        }

        if (failedSources.length > 0) {
          setThrothBothNote(`${failedSources.join(" and ")} search failed, showing available results from the other source.`);
        }

        setScResults(scList);
        setYtResults(ytList);
        setCategories({});
        syncDownloadedIds([], ytList, scList);
      } else {
        // "online" (existing backend search unchanged)
        const params = new URLSearchParams({ q });
        const headers = await authedHeaders();
        if (requestId !== searchRequestId.current) return;

        const withCap = (pr, ms) => Promise.race([
          pr,
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)),
        ]);
        const [libraryRes, ytRes, scRes] = await Promise.allSettled([
          fetchWithTimeout(
            `${API_BASE}/api/apicache/api/music/search?${params.toString()}`,
            { headers, signal: requestController.signal },
            SEARCH_TIMEOUT_MS,
            async (response) => {
              if (!response.ok) throw new Error(`Server responded with status ${response.status}`);
              return response.json();
            }
          ),
          searchOnlineLocalFirst(q, () => fetchWithTimeout(
            `${API_BASE}/api/downloads/remote/search?${params.toString()}`,
            { headers, signal: requestController.signal },
            SEARCH_TIMEOUT_MS,
            async (response) => {
              if (!response.ok) throw new Error(`Server responded with status ${response.status}`);
              return response.json();
            }
          )),
          withCap(musicSearchThroth(q), 12000),
        ]);
        if (requestId !== searchRequestId.current) return;

        let catList = [];
        let ytList = [];
        const failures = [];
        if (
          libraryRes.status === "fulfilled" &&
          libraryRes.value?.categories &&
          typeof libraryRes.value.categories === "object" &&
          !Array.isArray(libraryRes.value.categories)
        ) {
          const data = libraryRes.value;
          const cats = data.categories || {};
          setCategories(cats);
          catList = Object.values(cats).flat();
        } else {
          setCategories({});
          failures.push(libraryRes.status === "rejected" ? libraryRes.reason : new Error("Music search returned an invalid response"));
        }

        if (ytRes.status === "fulfilled" && ytRes.value?.ok && Array.isArray(ytRes.value.data)) {
          ytList = ytRes.value.data;
          setYtResults(ytList);
        } else {
          setYtResults([]);
          failures.push(ytRes.status === "rejected" ? ytRes.reason : new Error(ytRes.value?.error || "Remote search returned an invalid response"));
        }

        let scList = [];
        const extraFails = [];
        if (scRes.status === "fulfilled") {
          scList = cleanTracks(scRes.value);
        } else {
          extraFails.push("SoundCloud");
        }
        setScResults(scList);
        const got = catList.length + ytList.length + scList.length;
        if (failures.length === 2 && got === 0) {
          setError(friendlyError(failures[0], "Search failed"));
        } else if (failures.length === 1) {
          setError("Some search sources are unavailable. Showing results from the sources that responded.");
        }
        if (extraFails.length) {
          setThrothBothNote(`${extraFails.join(" and ")} search unavailable, showing the rest.`);
        }
        syncDownloadedIds(catList, ytList, scList);
      }
    } catch (err) {
      if (requestId === searchRequestId.current) {
        setError(friendlyError(err, "Search failed"));
        setCategories({});
        setYtResults([]);
        setScResults([]);
      }
    } finally {
      if (requestId === searchRequestId.current) {
        searchAbortController.current = null;
        setLoading(false);
      }
    }
  };

  const syncDownloadedIds = async (catItems, ytItems, scItems) => {
    try {
      const existing = await getDownloads();
      const existingIds = new Set(existing.map((d) => d.id));
      const next = new Set();
      catItems.forEach((t) => {
        const k = trackKey(t);
        if (existingIds.has(k)) next.add(k);
      });
      ytItems.forEach((yt) => {
        QUALITY_OPTIONS.forEach((opt) => {
          const k = `youtube-${yt.id}-${opt.key}`;
          if (existingIds.has(k)) next.add(k);
        });
      });
      scItems.forEach((sc) => {
        const k = trackKey(sc);
        if (existingIds.has(k)) next.add(k);
      });
      if (next.size > 0) {
        setDownloadedIds((prev) => new Set([...prev, ...next]));
      }
    } catch {}
  };

  const downloadTrack = async (track) => {
    const key = trackKey(track);
    if (downloadingKey) return;
    setDownloadingKey(key);
    setDownloadProgress(0);
    startDownload(key, { title: track.title });
    try {
      const localUri = FileSystem.documentDirectory + buildLibraryFilename(track.title, track.artist, key, "mp3");

      const downloadResumable = createDownload(
        track.download_url,
        localUri,
        {},
        (progressEvent) => {
          const pct =
            progressEvent.totalBytesExpectedToWrite > 0
              ? progressEvent.totalBytesWritten / progressEvent.totalBytesExpectedToWrite
              : 0;
          setDownloadProgress(pct);
          updateProgress(key, pct);
        }
      );
      registerControls(key, {
        pause: () => downloadResumable.pauseAsync().catch(() => {}),
        resume: () => downloadResumable.resumeAsync().catch(() => {}),
        cancel: async () => {
          try { await downloadResumable.pauseAsync(); } catch {}
          try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        },
      });
      await downloadResumable.downloadAsync();
      if (isCancelled(key)) {
        try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        return;
      }
      await saveDownloadToSharedStorage(localUri);

      const entry = {
        id: key,
        type: "audio",
        title: track.title,
        artist: track.artist,
        artwork: track.artwork,
        localUri,
        duration: track.duration || 0,
        source: track.provider,
        source_url: track.download_url || null,
        fromSearch: true,
        addedAt: Date.now(),
      };
      const existing = await getDownloads();
      await saveDownloads([...existing, entry]);
      setDownloadedIds((prev) => new Set(prev).add(key));
    } catch (err) {
      if (!isCancelled(key)) setError(friendlyError(err, "Download failed"));
    } finally {
      setDownloadingKey(null);
      if (!isCancelled(key)) finishDownload(key);
    }
  };

  // SoundCloud track play with DRM / fallback handler
  const playSoundCloudTrack = async (item) => {
    const key = trackKey(item);
    if (downloadingKey) return;
    setResolvingIds((prev) => new Set(prev).add(key));
    try {
      const track = await resolveMusicTrack(item);
      onTrackPress && onTrackPress(track);
    } catch (e) {
      const msg = String(e && e.message || e);
      if (/protected|drm/i.test(msg)) {
        // Automatically search YouTube for title + creator
        try {
          const searchQ = `${item.title || ""} ${item.artist || ""}`.trim();
          const ytRaw = await searchThroth(searchQ);
          const ytList = cleanSearch(ytRaw).filter((i) => i.url && i.duration >= 60 && i.duration <= 720);
          
          if (ytList.length > 0) {
            const targetDur = item.duration || 180;
            const best = ytList.find((y) => Math.abs((y.duration || 0) - targetDur) / targetDur <= 0.2) || ytList[0];
            
            Alert.alert("Playing from YouTube", "SoundCloud track is protected (DRM). Playing YouTube version instead.");
            
            const streamInfo = await lightningExtract(best.url, "audio", "medium");
            if (streamInfo && streamInfo.stream_url) {
              const ytTrack = {
                provider: "youtube",
                id: best.id,
                type: "audio",
                title: streamInfo.title || best.title,
                artist: best.uploader,
                artwork: best.thumbnail,
                duration: best.duration,
                downloadable: true,
                download_url: streamInfo.stream_url,
                stream_url: streamInfo.stream_url,
              };
              onTrackPress && onTrackPress(ytTrack);
              return;
            }
          }
        } catch (subErr) {
          console.warn("SoundCloud fallback to YT failed:", subErr);
        }
        Alert.alert("Protected Track", "This SoundCloud track is DRM-protected and no matching YouTube version was found.");
      } else {
        setError(friendlyError(e, "Could not play SoundCloud track"));
      }
    } finally {
      setResolvingIds((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  // SoundCloud download with musicDownloadThroth + fallback
  const downloadSoundCloudTrack = async (item) => {
    const key = trackKey(item);
    if (downloadingKey) return;
    setDownloadingKey(key);
    setDownloadProgress(0);
    let ok = false;
    startDownload(key, { title: item.title });

    try {
      const outDir = (FileSystem.documentDirectory || "").replace(/^file:\/\//, "") + "throth_downloads/";
      const res = await musicDownloadThroth(item.url, item.title, outDir);
      // res returns { path, format_id }
      if (!res || !res.path) throw new Error("Download failed");

      let localUri = /^file:\/\//.test(res.path) ? res.path : "file://" + res.path;
      await saveDownloadToSharedStorage(localUri);

      const entry = {
        id: key,
        type: "audio",
        title: item.title,
        artist: item.artist,
        artwork: item.artwork,
        localUri,
        duration: item.duration || 0,
        source: "soundcloud",
        source_url: item.url,
        fromSearch: true,
        addedAt: Date.now(),
      };
      const existing = await getDownloads();
      await saveDownloads([...existing, entry]);
      setDownloadedIds((prev) => new Set(prev).add(key));
      ok = true;
    } catch (err) {
      const msg = String(err && err.message || err);
      if (/protected|drm/i.test(msg)) {
        Alert.alert("Protected Track", "This SoundCloud track is DRM-protected (protected).");
      } else if (!isCancelled(key)) {
        setError(friendlyError(err, "Download failed"));
      }
    } finally {
      setDownloadingKey(null);
      if (!isCancelled(key)) finishDownload(key, { success: ok });
    }
  };

  const openQualitySheet = (ytItem) => { setShowAllFormats(false); setSheetItem(ytItem); };
  const closeQualitySheet = () => setSheetItem(null);

  const resolveAtQuality = async (ytItem, option) => {
    const id = `${ytItem.id}-${option.key}`;
    setResolvingIds((prev) => new Set(prev).add(id));
    try {
      return await lightningExtract(ytItem.url, option.mode, option.quality);
    } catch (err) {
      setError(friendlyError(err, "Could not load that track"));
      return null;
    } finally {
      setResolvingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleSheetPlay = async (option, itemOverride) => {
    const ytItem = itemOverride || sheetItem;
    closeQualitySheet();
    if (!ytItem) return;
    const streamInfo = await resolveAtQuality(ytItem, option);
    if (!streamInfo) return;

    const track = {
      provider: "youtube",
      id: ytItem.id,
      type: option.mode === "video" ? "video" : "audio",
      title: streamInfo.title || ytItem.title,
      artist: ytItem.uploader,
      artwork: ytItem.thumbnail,
      duration: ytItem.duration,
      downloadable: true,
      download_url: streamInfo.stream_url,
      stream_url: streamInfo.stream_url,
    };
    onTrackPress && onTrackPress(track);
  };

  const handleSheetDownload = async (option, itemOverride) => {
    const ytItem = itemOverride || sheetItem;
    closeQualitySheet();
    if (!ytItem) return;
    const key = `youtube-${ytItem.id}-${option.key}`;
    if (downloadingKey) return;

    const streamInfo = await resolveAtQuality(ytItem, option);
    if (!streamInfo) return;
    if (!streamInfo.stream_url) {
      setError(`No stream URL returned for "${ytItem.title}" (${option.label})`);
      return;
    }

    setDownloadingKey(key);
    setDownloadProgress(0);
    startDownload(key, { title: streamInfo.title || ytItem.title });
    try {
      let localUri = FileSystem.documentDirectory + buildLibraryFilename(streamInfo.title || ytItem.title, ytItem.uploader, key, streamInfo.ext || option.ext);

      const downloadResumable = createDownload(
        streamInfo.stream_url,
        localUri,
        {},
        (progressEvent) => {
          const pct =
            progressEvent.totalBytesExpectedToWrite > 0
              ? progressEvent.totalBytesWritten / progressEvent.totalBytesExpectedToWrite
              : 0;
          setDownloadProgress(pct);
          updateProgress(key, pct);
        }
      );
      registerControls(key, {
        pause: () => downloadResumable.pauseAsync().catch(() => {}),
        resume: () => downloadResumable.resumeAsync().catch(() => {}),
        cancel: async () => {
          try { await downloadResumable.pauseAsync(); } catch {}
          try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        },
      });
      const dlRes = await downloadResumable.downloadAsync();
      if (dlRes && dlRes.status >= 400) {
        try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        throw new Error(`Download failed (HTTP ${dlRes.status})`);
      }
      if (isCancelled(key)) {
        try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        return;
      }
      const dlInfo = await FileSystem.getInfoAsync(localUri);
      if (!dlInfo.exists || !dlInfo.size || dlInfo.size < 4096) {
        try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
        throw new Error("Download failed (file was empty)");
      }
      localUri = await finalizeDownload(localUri, option.mode);
      await saveDownloadToSharedStorage(localUri);

      const entry = {
        id: `youtube_${Date.now()}`,
        type: option.mode === "video" ? "video" : "audio",
        title: streamInfo.title || ytItem.title,
        artist: ytItem.uploader,
        artwork: ytItem.thumbnail,
        localUri,
        duration: ytItem.duration || 0,
        source: "youtube",
        fromSearch: true,
        addedAt: Date.now(),
        source_url: ytItem.url || `https://youtu.be/${ytItem.id}`,
      };
      await addDownloadEntry(entry);
      setDownloadedIds((prev) => new Set(prev).add(key));
    } catch (err) {
      if (!isCancelled(key)) setError(friendlyError(err, "Download failed"));
    } finally {
      setDownloadingKey(null);
      if (!isCancelled(key)) finishDownload(key);
    }
  };

  const openBatchQualitySheet = () => setBatchSheetOpen(true);
  const closeBatchQualitySheet = () => setBatchSheetOpen(false);

  const handleBatchDownload = async (option) => {
    closeBatchQualitySheet();
    const items = ytResults.filter((yt) => selectedIds.has(yt.id));
    if (items.length === 0) return;

    setBatchRunning(true);
    setBatchProgress({ current: 0, total: items.length });

    for (let i = 0; i < items.length; i++) {
      const ytItem = items[i];
      setBatchProgress({ current: i + 1, total: items.length });

      const key = `youtube-${ytItem.id}-${option.key}`;
      if (downloadedIds.has(key)) continue;

      const streamInfo = await resolveAtQuality(ytItem, option);
      if (!streamInfo) continue;

      setDownloadingKey(key);
      setDownloadProgress(0);

      try {
        let localUri = FileSystem.documentDirectory + buildLibraryFilename(streamInfo.title || ytItem.title, ytItem.uploader, key, streamInfo.ext || option.ext);
        const downloadResumable = createDownload(
          streamInfo.stream_url,
          localUri,
          {},
          (progressEvent) => {
            const pct =
              progressEvent.totalBytesExpectedToWrite > 0
                ? progressEvent.totalBytesWritten / progressEvent.totalBytesExpectedToWrite
                : 0;
            setDownloadProgress(pct);
          }
        );
        const dlRes = await downloadResumable.downloadAsync();
        if (dlRes && dlRes.status >= 400) {
          try { await FileSystem.deleteAsync(localUri, { idempotent: true }); } catch {}
          throw new Error(`Download failed (HTTP ${dlRes.status})`);
        }
        localUri = await finalizeDownload(localUri, option.mode);
        await saveDownloadToSharedStorage(localUri);

        const entry = {
          id: key,
          type: option.mode === "video" ? "video" : "audio",
          title: streamInfo.title || ytItem.title,
          artist: ytItem.uploader,
          artwork: ytItem.thumbnail,
          localUri,
          duration: ytItem.duration || 0,
          source: "youtube",
          source_url: ytItem.url || `https://youtu.be/${ytItem.id}`,
          fromSearch: true,
          addedAt: Date.now(),
        };
        const existing = await getDownloads();
        await saveDownloads([...existing, entry]);
        setDownloadedIds((prev) => new Set(prev).add(key));
      } catch (err) {
        console.warn(`Batch download failed for "${ytItem.title}":`, err);
      } finally {
        setDownloadingKey(null);
      }
    }

    setBatchRunning(false);
    setSelectedIds(new Set());
  };

  const renderSoundCloudRow = (item) => {
    const key = trackKey(item);
    const isDownloading = downloadingKey === key;
    const isDownloaded = downloadedIds.has(key);
    const isResolving = resolvingIds.has(key);

    return (
      <View key={key} style={styles.glassCard}>
        <TouchableOpacity
          style={styles.rowBody}
          onPress={() => playSoundCloudTrack(item)}
        >
          <Image source={item.artwork ? { uri: item.artwork } : undefined} style={styles.rowArt} />
          <View style={styles.rowTextWrap}>
            <Text numberOfLines={2} style={styles.rowTitle}>{item.title}</Text>
            <View style={styles.rowMetaRow}>
              <Text numberOfLines={1} style={styles.rowArtist}>{item.artist}</Text>
              <Text style={styles.providerBadge}>SOUNDCLOUD</Text>
            </View>
          </View>
          <Text style={styles.rowDuration}>{formatDuration(item.duration)}</Text>
        </TouchableOpacity>

        {isDownloading || isResolving ? (
          <View style={[dlStyles.btn, dlStyles.btnBusy]}>
            {isDownloading ? (
              <Text style={dlStyles.btnPct}>{Math.round(downloadProgress * 100)}</Text>
            ) : (
              <ActivityIndicator color={ACCENT} size="small" />
            )}
          </View>
        ) : isDownloaded ? (
          <TouchableOpacity onPress={() => onTrackPress && onTrackPress(item)} style={[dlStyles.btn, dlStyles.btnDone]}>
            <Ionicons name="checkmark" size={20} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => downloadSoundCloudTrack(item)}
            disabled={!!downloadingKey}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[dlStyles.btn, !!downloadingKey && { opacity: 0.4 }]}
          >
            <Ionicons name="arrow-down" size={20} color={ACCENT_ON} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderYoutubeRow = (ytItem, isTop) => {
    const isSelected = selectedIds.has(ytItem.id);
    const selecting = selectedIds.size > 0;
    const prefix = `youtube-${ytItem.id}-`;
    const isDownloading = !!downloadingKey && downloadingKey.startsWith(prefix);
    const isDownloaded = [...downloadedIds].some((k) => k.startsWith(prefix));
    const isResolving = resolvingIds.has(`${ytItem.id}-${QUICK_DL.key}`);
    const kind = classifyVideo(ytItem);
    const playDownloaded = () =>
      onTrackPress &&
      onTrackPress({
        provider: "youtube",
        id: ytItem.id,
        type: "audio",
        title: ytItem.title,
        artist: ytItem.uploader,
        artwork: ytItem.thumbnail,
        duration: ytItem.duration,
      });

    return (
      <View key={`youtube-${ytItem.id}`}>
        {isTop && <Text style={dlStyles.topLabel}>Top result</Text>}
        <View style={styles.glassCard}>
          {selecting && (
            <TouchableOpacity
              onPress={() => toggleSelected(ytItem.id)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[styles.checkbox, isSelected && styles.checkboxChecked]}
            >
              {isSelected && <Text style={styles.checkboxMark}>✓</Text>}
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.rowBody}
            onPress={() => (selecting ? toggleSelected(ytItem.id) : openQualitySheet(ytItem))}
            onLongPress={() => toggleSelected(ytItem.id)}
            delayLongPress={300}
          >
            <Image
              source={ytItem.thumbnail ? { uri: ytItem.thumbnail } : undefined}
              style={[styles.rowArt, isTop && { width: 72, height: 72, borderRadius: 14 }]}
            />
            <View style={styles.rowTextWrap}>
              <Text numberOfLines={2} style={[styles.rowTitle, isTop && { fontSize: 16 }]}>{ytItem.title}</Text>
              <View style={styles.rowMetaRow}>
                <Text numberOfLines={1} style={[styles.rowArtist, { flexShrink: 1 }]}>
                  {ytItem.uploader} · {formatDuration(ytItem.duration)}
                </Text>
                <Text style={styles.providerBadge}>YOUTUBE</Text>
                {kind === "movie" && <Text style={styles.providerBadge}>MOVIE</Text>}
                {kind === "mix" && <Text style={styles.providerBadge}>MIX</Text>}
              </View>
            </View>
          </TouchableOpacity>

          {isDownloading || isResolving ? (
            <View style={[dlStyles.btn, dlStyles.btnBusy]}>
              {isDownloading ? (
                <Text style={dlStyles.btnPct}>{Math.round(downloadProgress * 100)}</Text>
              ) : (
                <ActivityIndicator color={ACCENT} size="small" />
              )}
            </View>
          ) : isDownloaded ? (
            <TouchableOpacity onPress={playDownloaded} style={[dlStyles.btn, dlStyles.btnDone]}>
              <Ionicons name="checkmark" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => handleSheetDownload(QUICK_DL, ytItem)}
              disabled={!!downloadingKey}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[dlStyles.btn, !!downloadingKey && { opacity: 0.4 }]}
            >
              <Ionicons name="arrow-down" size={20} color={ACCENT_ON} />
            </TouchableOpacity>
          )}
        </View>
        {(isResolving || isDownloading) && (
          <DlCard progress={isDownloading ? downloadProgress : 0} preparing={!isDownloading} />
        )}
      </View>
    );
  };

  const renderRow = (track) => {
    const key = trackKey(track);
    const isDownloading = downloadingKey === key;
    const isDownloaded = downloadedIds.has(key);

    return (
      <TouchableOpacity
        key={key}
        style={styles.glassCard}
        onPress={() => onTrackPress && onTrackPress(track)}
        onLongPress={() => {
          Alert.alert(track.title || "Track", "Queue", [
            { text: "Play Next", onPress: () => playNext(track) },
            { text: "Add to Queue", onPress: () => addToQueue(track) },
            { text: "Cancel", style: "cancel" },
          ]);
        }}
      >
        <Image source={track.artwork ? { uri: track.artwork } : undefined} style={styles.rowArt} />
        <View style={styles.rowTextWrap}>
          <Text numberOfLines={1} style={styles.rowTitle}>{track.title}</Text>
          <View style={styles.rowMetaRow}>
            <Text numberOfLines={1} style={styles.rowArtist}>{track.artist}</Text>
            <Text style={styles.providerBadge}>{(track.provider || "").toUpperCase()}</Text>
          </View>
        </View>
        <Text style={styles.rowDuration}>{formatDuration(track.duration)}</Text>

        {track.downloadable && (
          isDownloading ? (
            <View style={styles.downloadWrap}>
              <ActivityIndicator color={ORCHID} size="small" />
              <Text style={styles.downloadPct}>{Math.round(downloadProgress * 100)}%</Text>
            </View>
          ) : isDownloaded ? (
            <Text style={styles.downloadedGlyph}>Saved</Text>
          ) : (
            <TouchableOpacity
              onPress={() => downloadTrack(track)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.downloadTouch}
            >
              <Text style={styles.downloadGlyph}>Download</Text>
            </TouchableOpacity>
          )
        )}
      </TouchableOpacity>
    );
  };

  const categoryEntries = Object.entries(categories).filter(([, items]) => items.length > 0);

  return (
    <View style={styles.root}>
      <HomeBackground />
      
      <ScrollView onScroll={(e) => reportScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Search</Text>
        <SponsoredPill style={{ marginBottom: 10 }} />

        <View style={styles.inputRow}>
          <TextInput
            value={query}
            onChangeText={(t) => { setQuery(t); setShowSuggest(true); }}
            onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
            onSubmitEditing={() => runSearch()}
            placeholder="Songs, artists, or paste a link"
            placeholderTextColor={TEXT_SECONDARY}
            returnKeyType="search"
            style={styles.input}
          />
          <TouchableOpacity onPress={() => runSearch()} style={styles.searchButton}>
            <Text style={styles.searchButtonText}>Search</Text>
          </TouchableOpacity>
        </View>

        {showSuggest && suggestions.length > 0 && (
            <View style={styles.suggestWrap}>
              <BlurView intensity={35} tint="dark" style={StyleSheet.absoluteFill} />
              {suggestions.slice(0, 6).map((sg, i) => {
                const q = query.trim();
                const match = q && sg.toLowerCase().startsWith(q.toLowerCase());
                return (
                  <View key={sg} style={[styles.suggestRow2, i === 0 && { borderTopWidth: 0 }]}>
                    <TouchableOpacity style={styles.suggestMain} onPress={() => runSearch(sg)}>
                      <Ionicons name="search" size={16} color={TEXT_SECONDARY} />
                      <Text numberOfLines={1} style={styles.suggestText2}>
                        {match ? (
                          <>
                            <Text style={styles.suggestTyped}>{sg.slice(0, q.length)}</Text>
                            {sg.slice(q.length)}
                          </>
                        ) : sg}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => { setQuery(sg); setShowSuggest(true); }}
                      style={styles.suggestFill}
                    >
                      <Ionicons name="arrow-up" size={18} color={TEXT_SECONDARY} style={{ transform: [{ rotate: "-45deg" }] }} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

        {loading && <ActivityIndicator color={ORCHID} style={{ marginTop: 24 }} />}

        {!!error && <Text style={styles.errorText}>{error}</Text>}
        {!!throthBothNote && <Text style={styles.noteText}>{throthBothNote}</Text>}

        {!loading && searched && !error && categoryEntries.length === 0 && ytResults.length === 0 && scResults.length === 0 && (
          <Text style={styles.emptyText}>No results for "{query}".</Text>
        )}

        {!searched && !loading && (
          <View>
            {!!onPasteLinkPress && (
              <TouchableOpacity
                onPress={onPasteLinkPress}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Paste a link to download"
                style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 24, padding: 12, borderRadius: 14, backgroundColor: "rgba(217,119,87,0.14)", borderWidth: 1, borderColor: ORCHID }}
              >
                <Ionicons name="link-outline" size={22} color={ORCHID} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: TEXT_PRIMARY, fontSize: 14, fontWeight: "600" }}>Got a link?</Text>
                  <Text style={{ color: TEXT_SECONDARY, fontSize: 12, marginTop: 2 }}>YouTube, Spotify, or a playlist</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={TEXT_SECONDARY} />
              </TouchableOpacity>
            )}
            {recents.length > 0 && (
              <View style={{ marginTop: 28 }}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Recent</Text>
                  <TouchableOpacity onPress={clearRecents} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={styles.clearText}>Clear</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.recentWrap}>
                  {recents.map((r) => (
                    <TouchableOpacity key={r} style={styles.recentChip} onPress={() => runSearch(r)}>
                      <Ionicons name="time-outline" size={14} color={TEXT_SECONDARY} />
                      <Text numberOfLines={1} style={styles.recentText}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            {TRENDING.length > 0 && (
              <View style={{ marginTop: 28 }}>
                <Text style={styles.sectionTitle}>Trending now</Text>
                <View style={{ backgroundColor: GLASS_BG, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: GLASS_BORDER }}>
                  {TRENDING.map((t, i) => (
                    <TouchableOpacity
                      key={t.q}
                      onPress={() => runSearch(t.q)}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: GLASS_BORDER }}
                    >
                      <Text style={{ width: 16, color: ORCHID, fontWeight: "700", fontSize: 14 }}>{i + 1}</Text>
                      <Text style={{ flex: 1, color: TEXT_PRIMARY, fontSize: 14 }}>{t.label}</Text>
                      <Ionicons name="trending-up" size={16} color={TEXT_SECONDARY} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            <View style={{ marginTop: 28 }}>
              <Text style={styles.sectionTitle}>Browse</Text>
              <View style={styles.tileGrid}>
                {MOODS.map((mo) => (
                  <TouchableOpacity
                    key={mo.label}
                    style={[styles.tile, { backgroundColor: mo.bg, borderColor: mo.border }]}
                    onPress={() => runSearch(mo.q)}
                  >
                    <Ionicons name={mo.icon} size={22} color={mo.fg} />
                    <Text style={styles.tileText}>{mo.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}

        {(() => {
          const words = query.toLowerCase().split(/\s+/).filter(Boolean);
          const norm = (t) => (t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          const rank = (title, who, dur, idx) => {
            const t = ((title || "") + " " + (who || "")).toLowerCase();
            let sc = words.length ? words.filter((w) => t.includes(w)).length / words.length : 0;
            if (dur && dur > 12 * 60) sc -= 0.6;
            return sc - idx * 0.002;
          };
          const all = [];
          scResults.forEach((it, i) => all.push({ kind: "sc", it, s: 2 + rank(it.title, it.artist || it.uploader || it.user, it.duration, i) }));
          ytResults.forEach((it, i) => {
            if (classifyVideo(it) !== "movie") all.push({ kind: "yt", it, s: 2 + rank(it.title, it.uploader, it.duration, i) });
          });
          categoryEntries.forEach(([, items]) => items.forEach((it, i) => all.push({ kind: "lib", it, s: rank(it.title, it.artist, it.duration, i) })));
          all.sort((a, b) => b.s - a.s);
          const seen = new Set();
          const list = all.filter((x) => {
            const k = norm(x.it.title);
            if (!k) return true;
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          if (list.length === 0) return null;
          return (
            <View style={{ marginTop: 20 }}>
              <Text style={styles.sectionTitle}>Results</Text>
              {selectedIds.size > 0 && (
                <View style={styles.batchBar}>
                  {batchRunning ? (
                    <>
                      <ActivityIndicator color={ORCHID} size="small" />
                      <Text style={styles.batchBarText}>
                        Downloading {batchProgress.current}/{batchProgress.total}...
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.batchBarText}>{selectedIds.size} selected</Text>
                      <TouchableOpacity onPress={openBatchQualitySheet} style={styles.batchButton}>
                        <Text style={styles.batchButtonText}>Download Selected</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}
              {list.map((x, i) => (
                <React.Fragment key={x.kind + "-" + (x.it.id || x.it.url || i)}>
                  {x.kind === "yt" ? renderYoutubeRow(x.it) : x.kind === "sc" ? renderSoundCloudRow(x.it) : renderRow(x.it, i)}
                </React.Fragment>
              ))}
            </View>
          );
        })()}

        {/* SoundCloud Results */}
        {false && scResults.length > 0 && (
          <View style={{ marginTop: 20 }}>
            <Text style={styles.sectionTitle}>SoundCloud Results</Text>
            {scResults.map(renderSoundCloudRow)}
          </View>
        )}

        {/* YouTube Results */}
        {false && ytResults.length > 0 && (
          <View style={{ marginTop: 20 }}>
            {(scResults.length > 0 || categoryEntries.length > 0) && <Text style={styles.sectionTitle}>YouTube Results</Text>}
            {selectedIds.size > 0 && (
              <View style={styles.batchBar}>
                {batchRunning ? (
                  <>
                    <ActivityIndicator color={ORCHID} size="small" />
                    <Text style={styles.batchBarText}>
                      Downloading {batchProgress.current}/{batchProgress.total}...
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.batchBarText}>{selectedIds.size} selected</Text>
                    <TouchableOpacity onPress={openBatchQualitySheet} style={styles.batchButton}>
                      <Text style={styles.batchButtonText}>Download Selected</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}

            {(() => {
              const groups = { songs: [], mixes: [], movies: [] };
              ytResults.forEach((yt) => {
                const k = classifyVideo(yt);
                (k === "movie" ? groups.movies : k === "mix" ? groups.mixes : groups.songs).push(yt);
              });
              const shown = ytFilter === "all" ? ytResults : groups[ytFilter];
              const chips = [["songs", "Songs"], ["mixes", "Mixes"], ["movies", "Movies"], ["all", "All"]];
              return (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={chipStyles.row} contentContainerStyle={chipStyles.rowContent}>
                    {chips.map(([key, label]) => (
                      <TouchableOpacity key={key} onPress={() => setYtFilter(key)} style={[chipStyles.chip, ytFilter === key && chipStyles.chipOn]}>
                        <Text style={[chipStyles.chipText, ytFilter === key && chipStyles.chipTextOn]}>
                          {label}{key !== "all" ? " " + groups[key].length : ""}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  {shown.length === 0 && <Text style={chipStyles.empty}>Nothing here. Try another filter above.</Text>}
                  {ytFilter === "songs" && selectedIds.size === 0 && shown.length > 0 ? (
                    <>
                      {renderYoutubeRow(shown[0], true)}
                      {shown.slice(1).map((yt) => renderYoutubeRow(yt))}
                    </>
                  ) : (
                    shown.map((yt) => renderYoutubeRow(yt))
                  )}
                </>
              );
            })()}
          </View>
        )}

        {false && categoryEntries.map(([cat, items]) => (
          <View key={cat} style={{ marginTop: 20 }}>
            <Text style={styles.sectionTitle}>{categoryLabel(cat)}</Text>
            {items.map(renderRow)}
          </View>
        ))}
      </ScrollView>

      {/* Quality/format picker sheet */}
      <Modal visible={sheetVisible} transparent animationType="fade" onRequestClose={closeQualitySheet}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeQualitySheet}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        </Pressable>
        <View style={styles.sheetCenterWrap} pointerEvents="box-none">
          <View style={styles.sheetCard}>
            {sheetItem && (
              <>
                <Text numberOfLines={2} style={styles.sheetTitle}>{sheetItem.title}</Text>
                <Text style={styles.sheetSubtitle}>
                  {sheetKind === "movie"
                    ? "Looks like a movie - saving as video"
                    : sheetKind === "mix"
                    ? "Long mix - audio suggested"
                    : "Choose a format and quality"}
                </Text>
                {sheetKind === "movie" && (
                  <TouchableOpacity onPress={() => setShowAllFormats((v) => !v)} style={{ marginBottom: 8 }}>
                    <Text style={styles.sheetLink}>
                      {showAllFormats ? "Hide audio options" : "Save as audio (MP3) instead"}
                    </Text>
                  </TouchableOpacity>
                )}

                {sheetOptions.map((option) => {
                  const resolving = resolvingIds.has(`${sheetItem.id}-${option.key}`);
                  const optionKey = `youtube-${sheetItem.id}-${option.key}`;
                  const optionDownloaded = downloadedIds.has(optionKey);
                  return (
                    <View key={option.key} style={styles.sheetOptionRow}>
                      <Text style={styles.sheetOptionLabel}>{option.label}</Text>
                      {resolving ? (
                        <ActivityIndicator color={ORCHID} size="small" />
                      ) : (
                        <View style={styles.sheetOptionActions}>
                          <TouchableOpacity onPress={() => handleSheetPlay(option)} style={styles.sheetActionButton}>
                            <Text style={styles.sheetActionText}>Play</Text>
                          </TouchableOpacity>
                          {!optionDownloaded && (
                            <TouchableOpacity onPress={() => handleSheetDownload(option)} style={styles.sheetActionButton}>
                              <Text style={styles.sheetActionText}>Save</Text>
                            </TouchableOpacity>
                          )}
                          {optionDownloaded && <Text style={styles.downloadedGlyph}>Saved</Text>}
                        </View>
                      )}
                    </View>
                  );
                })}
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Batch download quality/format picker */}
      <Modal visible={batchSheetOpen} transparent animationType="fade" onRequestClose={closeBatchQualitySheet}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeBatchQualitySheet}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        </Pressable>
        <View style={styles.sheetCenterWrap} pointerEvents="box-none">
          <View style={styles.sheetCard}>
            <Text style={styles.sheetTitle}>{selectedIds.size} songs selected</Text>
            <Text style={styles.sheetSubtitle}>Choose a format and quality for all of them</Text>

            {QUALITY_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.key}
                style={styles.sheetOptionRow}
                onPress={() => handleBatchDownload(option)}
              >
                <Text style={styles.sheetOptionLabel}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const TOP_PAD = ((require("react-native").StatusBar.currentHeight) || 24) + 32;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: JET_BLACK },
  content: { paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 150 },

  title: { color: TEXT_PRIMARY, fontSize: 28, fontWeight: "700", letterSpacing: -0.5, marginBottom: 16 },

  inputRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  input: {
    flex: 1,
    backgroundColor: GLASS_BG,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: TEXT_PRIMARY,
    fontSize: 15,
  },
  searchButton: { backgroundColor: ACCENT, borderRadius: 20, paddingHorizontal: 20, justifyContent: "center" },
  searchButtonText: { color: ACCENT_ON, fontWeight: "700", fontSize: 14 },

  suggestWrap: {
    marginTop: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    backgroundColor: "rgba(20,20,25,0.6)",
    overflow: "hidden",
  },
  suggestRow2: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
  },
  suggestMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  suggestText2: { flex: 1, color: TEXT_PRIMARY, fontSize: 15, fontWeight: "700" },
  suggestTyped: { color: TEXT_SECONDARY, fontWeight: "400" },
  suggestFill: { paddingLeft: 12, paddingVertical: 14 },
  sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  clearText: { color: TEXT_SECONDARY, fontSize: 12, fontWeight: "600" },
  recentWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  recentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    backgroundColor: GLASS_BG,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  recentText: { color: TEXT_PRIMARY, fontSize: 13, flexShrink: 1 },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  tile: {
    width: "48%",
    height: 72,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    justifyContent: "space-between",
  },
  tileText: { color: TEXT_PRIMARY, fontSize: 14, fontWeight: "700" },
  emptyText: { color: TEXT_SECONDARY, fontSize: 13, marginTop: 24, textAlign: "center" },
  errorText: {
    color: TEXT_PRIMARY,
    backgroundColor: "rgba(200,50,50,0.35)",
    borderWidth: 1,
    borderColor: "rgba(255,100,100,0.3)",
    padding: 12,
    borderRadius: 14,
    marginTop: 16,
  },
  noteText: {
    color: TEXT_PRIMARY,
    backgroundColor: "rgba(139,61,255,0.25)",
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    padding: 12,
    borderRadius: 14,
    marginTop: 16,
    fontSize: 13,
  },

  sectionTitle: {
    color: ORCHID,
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },

  glassCard: {
    backgroundColor: GLASS_BG,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    borderRadius: 20,
    padding: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  rowBody: { flex: 1, flexDirection: "row", alignItems: "center" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: GLASS_BORDER,
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxChecked: { backgroundColor: ACCENT, borderColor: ACCENT },
  checkboxMark: { color: ACCENT_ON, fontSize: 13, fontWeight: "700" },

  batchBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GLASS_BG,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 8,
  },
  batchBarText: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: "600" },
  batchButton: { backgroundColor: ACCENT, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  batchButtonText: { color: ACCENT_ON, fontWeight: "700", fontSize: 12 },

  rowArt: { width: 56, height: 56, borderRadius: 12, backgroundColor: GLASS_BG, marginRight: 14 },
  rowTextWrap: { flex: 1, marginRight: 8 },
  rowTitle: { color: TEXT_PRIMARY, fontWeight: "600", fontSize: 15, marginBottom: 4 },
  rowMetaRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rowArtist: { color: TEXT_SECONDARY, fontSize: 13, flexShrink: 1 },
  providerBadge: {
    color: ORCHID,
    fontSize: 10,
    fontWeight: "700",
    backgroundColor: "rgba(139,61,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.2)",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rowDuration: { color: TEXT_SECONDARY, fontSize: 12, marginRight: 8 },

  downloadWrap: { flexDirection: "row", alignItems: "center", gap: 4 },
  downloadPct: { color: TEXT_PRIMARY, fontSize: 10 },
  downloadTouch: {
    backgroundColor: ACCENT,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  downloadGlyph: { color: ACCENT_ON, fontSize: 10, fontWeight: "700" },
  downloadedGlyph: { color: "#8CE0A0", fontSize: 11, fontWeight: "700" },

  sheetCenterWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  sheetCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "rgba(24,19,34,0.95)",
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    borderRadius: 24,
    padding: 20,
  },
  sheetTitle: { color: TEXT_PRIMARY, fontSize: 16, fontWeight: "700", marginBottom: 6 },
  sheetSubtitle: { color: TEXT_SECONDARY, fontSize: 13, marginBottom: 16 },
  sheetLink: { color: ORCHID, fontSize: 13, fontWeight: "700", marginBottom: 8 },
  sheetOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: GLASS_BORDER,
  },
  sheetOptionLabel: { color: TEXT_PRIMARY, fontSize: 14, flex: 1, marginRight: 12 },
  sheetOptionActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  sheetActionButton: { backgroundColor: ACCENT, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  sheetActionText: { color: ACCENT_ON, fontSize: 12, fontWeight: "700" },
});
