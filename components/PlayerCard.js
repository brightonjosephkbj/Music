import { friendlyError } from "../utils/friendlyError";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../themes/ThemeContext";
import ThemePicker from "../themes/ThemePicker";
import useArtworkAccent from "../hooks/useArtworkAccent";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Animated,
  ActivityIndicator,
  TextInput,
  Alert,
  PanResponder,
  Modal,
  FlatList,
  StatusBar,
  Platform,
  useWindowDimensions,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import { getCurrentUser, listFriends, sendShare } from "../services/shareClient";
import { addDownload, isDownloaded, getPlaylists, createPlaylist, addTrackToPlaylist } from "../data/libraryStorage";
import { buildLibraryFilename, B24_ALBUM_NAME } from "../utils/libraryFileNaming";
import { gatewayHeaders } from "../services/apiClient";
import { fetchLyrics, activeLyricIndex, saveLyrics } from "../services/lyricsClient";
import LyricsFallback from "./LyricsFallback";
import ConfigureAudioScreen from "../screens/ConfigureAudioScreen";
import { trackKey } from "../data/audioSettings";
import {
  EQUALIZER_PRESETS,
  loadEqualizerSettings,
  subscribeEqualizerSettings,
  loadCustomPresets,
} from "../equalizerSettings";

const API_BASE = "https://gateway-b0tx.onrender.com";
const CARD_TABS = ["Up next", "Lyrics", "Related"];
const SLEEP_OPTIONS = [null, 15, 30, 45, 60];
const RATES = [1, 1.25, 1.5, 2, 0.75];
let SAVED_RATE = 1;
const BARS = 56;

// Bone paper + ink + signal orange. No shadows, no elevation.
const C_DEFAULT = {
  bg: "#F2EFE8",
  ink: "#16140F",
  muted: "#6B665C",
  line: "#D9D4C7",
  chip: "#E6E1D6",
  accent: "#E8472B",
  accentText: "#B8341A",
  bar: "#CFC9BB",
};


const GRAD_END = { crimson: "#2A0C14", aurora: "#1A1446" };

const EXTRA = {
  midnight: { playFill: true, playGlow: 1 },
  arctic:   { playFill: true, playGlow: 0 },
  crimson:  { playFill: true, playGlow: 0.6 },
  aurora:   { playFill: true, playGlow: 1 },
  ambient:  { playFill: true, playGlow: 1 },
  frosted:  { playFill: true, playGlow: 1, progress: "slider", card: true },
};

const STRUCT = {
  midnight: { coverRadius: 30, coverGlow: 1, barW: 3, barR: 2, titleSize: 28, titleWeight: "800" },
  arctic:   { coverRadius: 12, coverGlow: 0, barW: 2, barR: 1, titleSize: 24, titleWeight: "600" },
  crimson:  { coverRadius: 4,  coverGlow: 0.6, barW: 4, barR: 0, titleSize: 27, titleWeight: "900" },
  aurora:   { coverRadius: 36, coverGlow: 1, barW: 3, barR: 2, titleSize: 27, titleWeight: "700" },
  ambient:  { coverRadius: 26, coverGlow: 1, barW: 3, barR: 2, titleSize: 28, titleWeight: "800" },
  frosted:  { coverRadius: 30, coverGlow: 1, barW: 3, barR: 2, titleSize: 28, titleWeight: "800" },
  bone:     { coverRadius: 20, coverGlow: 0, barW: 3, barR: 2, titleSize: 26, titleWeight: "800" },
};

function buildC(theme, art) {
  const c = { ...theme, ...(STRUCT[theme.id] || STRUCT.bone), ...(EXTRA[theme.id] || {}) };
  if (theme.bgMode === "artwork" && art) {
    c.accent = art.solid;
    c.accentText = art.solid;
    c.waveFrom = art.solid;
    c.waveTo = art.glow;
    c.wash = art.tint;
  }
  if (theme.bgMode === "gradient") c.gradEnd = GRAD_END[theme.id];
  return c;
}

// Blend two #rrggbb colours; anything else (hsl etc.) just returns the first.
function mixColor(a, b, t) {
  const p = (h) => (/^#[0-9a-f]{6}$/i.test(h || "") ? parseInt(h.slice(1), 16) : null);
  const x = p(a), y = p(b);
  if (x === null || y === null) return a;
  const ch = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return "#" + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

function FadeLine({ text, active, scrollY, viewH, color, activeColor, shadow, onY }) {
  const [box, setBox] = useState(null);
  const F = Math.min(70, viewH * 0.2);
  let opacity = 0;
  if (box) {
    const fade = scrollY.interpolate({
      inputRange: [box.y - viewH, box.y - viewH + F, box.y + box.h - F, box.y + box.h],
      outputRange: [0, 1, 1, 0],
      extrapolate: "clamp",
    });
    opacity = Animated.multiply(fade, active ? 1 : 0.6);
  }
  return (
    <Animated.Text
      onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout;
        onY(y);
        setBox((b) => (b && b.y === y && b.h === height ? b : { y, h: height }));
      }}
      style={{
        color: active ? activeColor : color,
        fontSize: active ? 21 : 16,
        fontWeight: active ? "800" : "600",
        textAlign: "center",
        marginVertical: 7,
        opacity,
        textShadowColor: shadow ? "rgba(0,0,0,0.38)" : "transparent",
        textShadowRadius: shadow ? 8 : 0,
        textShadowOffset: { width: 0, height: 1 },
      }}
    >
      {text}
    </Animated.Text>
  );
}

function formatTime(sec) {
  if (!sec && sec !== 0) return "0:00";
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function hashStr(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Stable pseudo-waveform per track (streams give no real peak data).
function waveBars(seed) {
  const base = hashStr(seed || "x") || 1;
  let h = base;
  const out = [];
  for (let i = 0; i < BARS; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) | 0;
    const r = ((h >>> 8) & 255) / 255;
    const env = 0.5 + 0.5 * Math.sin(i * 0.22 + (base % 7));
    out.push(Math.round(8 + 30 * (0.4 * r + 0.6 * env)));
  }
  return out;
}

export default function PlayerCard({
  track,
  engine,
  onCollapse,
  onNext,
  onPrev,
  onPlayTrack,
  onShuffleToggle,
  shuffleOn: initialShuffleOn,
  playMode,
  onCycleMode,
  queue,
  queueIndex,
  onPlayQueueItem,
  onRemoveQueueItem,
  onClearQueue,
}) {
  const { theme } = useTheme();
  const art = useArtworkAccent(theme.bgMode === "artwork" ? track?.artwork : null, null);
  const C = useMemo(() => buildC(theme, art), [theme, art]);
  const styles = useMemo(() => makeStyles(C), [C]);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [showLyricsCover, setShowLyricsCover] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 300, left: 100 });
  const menuBtnRef = useRef(null);
  const openMenu = () => {
    if (menuBtnRef.current && menuBtnRef.current.measureInWindow) {
      menuBtnRef.current.measureInWindow((x, y, w) => {
        setMenuPos({ top: Math.max(40, y - 216), left: Math.max(8, x + w - 230) });
        setMenuOpen(true);
      });
    } else setMenuOpen(true);
  };
  const coverScrollRef = useRef(null);
  const coverLineYs = useRef({});
  const coverScrollY = useRef(new Animated.Value(0)).current;
  const [equalizerVisible, setEqualizerVisible] = useState(false);
  const [eqLabel, setEqLabel] = useState("");
  useEffect(() => {
    let alive = true;
    const label = async (st) => {
      if (!st || !st.enabled) { if (alive) setEqLabel(""); return; }
      const all = { ...EQUALIZER_PRESETS, ...(await loadCustomPresets()) };
      const hit = Object.keys(all).find(
        (n) => all[n].bass === st.bass && all[n].levels.every((v, i) => v === st.levels[i])
      );
      if (alive) setEqLabel(hit === "Normal" ? "" : hit || "Custom");
    };
    loadEqualizerSettings().then(label);
    const unsub = subscribeEqualizerSettings(label);
    return () => { alive = false; unsub(); };
  }, [equalizerVisible]);
  const openPlaylistPicker = async () => {
    const list = await getPlaylists();
    setPlaylists(list || []);
    setNewPlaylistName("");
    setPlaylistPicker(true);
  };

  const handleAddToPlaylist = async (playlistId) => {
    if (!track?.id) return;
    await addTrackToPlaylist(playlistId, track.id);
    setPlaylistPicker(false);
  };

  const handleCreateAndAdd = async () => {
    const name = newPlaylistName.trim();
    if (!name || !track?.id) return;
    const pl = await createPlaylist(name);
    await addTrackToPlaylist(pl.id, track.id);
    setPlaylistPicker(false);
  };

  const [playlistPicker, setPlaylistPicker] = useState(false);
  const [playlists, setPlaylists] = useState([]);
  const [newPlaylistName, setNewPlaylistName] = useState("");

  const { width: W, height: H } = useWindowDimensions();
  const topPad = (StatusBar.currentHeight || 28) + 6;
  const NAV_CLEAR = Platform.OS === "android" ? 44 : 0;

  // Cover is sized from the space it actually gets (no hard-coded estimate).
  const [box, setBox] = useState({ w: 0, h: 0 });
  const coverSize = Math.max(100, Math.min(box.w, box.h));

  const [panel, setPanel] = useState(0);
  const scrollRef = useRef(null);
  const lyricsScrollRef = useRef(null);
  const lineYs = useRef([]);

  const [sleepMinutes, setSleepMinutes] = useState(null);
  const sleepTimerRef = useRef(null);
  const sleepEndRef = useRef(null);
  const [showConfig, setShowConfig] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(SAVED_RATE);
  const [shuffleOn, setShuffleOn] = useState(!!initialShuffleOn);

  const [lyrics, setLyrics] = useState([]);
  const [lyricsLoading, setLyricsLoading] = useState(true);
  const [hasSynced, setHasSynced] = useState(false);
  const [lyricsRetry, setLyricsRetry] = useState(false);
  const retryLyrics = async (artist, title) => {
    if (!artist || !title) {
      Alert.alert("Missing info", "Fill in both title and artist.");
      return;
    }
    setLyricsRetry(true);
    try {
      const d = await fetchLyrics({ ...track, artist, title });
      if (d && Array.isArray(d.lyrics) && d.lyrics.length > 0) {
        setLyrics(d.lyrics);
        setHasSynced(!!d.hasSynced);
        saveLyrics(track, d);
      } else {
        Alert.alert("Still not found", "Try a different spelling, or import a file.");
      }
    } catch (e) {
      Alert.alert("Search failed", "Check your connection and try again.");
    } finally {
      setLyricsRetry(false);
    }
  };
  const importLyrics = (parsed) => {
    setLyrics(parsed.lyrics);
    setHasSynced(!!parsed.hasSynced);
    saveLyrics(track, parsed);
  };
  const [lyricDisplayMode, setLyricDisplayMode] = useState("line");

  const [related, setRelated] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(true);

  const [libDownloading, setLibDownloading] = useState(false);
  const [libDownloaded, setLibDownloaded] = useState(false);

  const [shareSheetVisible, setShareSheetVisible] = useState(false);
  const [shareFriends, setShareFriends] = useState([]);
  const [shareLoading, setShareLoading] = useState(false);
  const [sharingToId, setSharingToId] = useState(null);

  // Always-current values for PanResponders (created once).
  const L = useRef({});
  L.current = { engine, onCollapse, onNext, onPrev, height: H };

  const dragY = useRef(new Animated.Value(0)).current;
  const playScale = useRef(new Animated.Value(1)).current;

  // Smooth entrance when the expanded player mounts.
  // Keep dragY separate so existing swipe gestures continue to work.
  const entranceOpacity = useRef(new Animated.Value(0)).current;
  const entranceY = useRef(new Animated.Value(26)).current;
  const coverOpacity = useRef(new Animated.Value(0)).current;
  const coverScale = useRef(new Animated.Value(0.92)).current;
  const detailsOpacity = useRef(new Animated.Value(0)).current;
  const detailsY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(entranceOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(entranceY, {
        toValue: 0,
        speed: 18,
        bounciness: 3,
        useNativeDriver: true,
      }),
      Animated.timing(coverOpacity, {
        toValue: 1,
        duration: 320,
        delay: 70,
        useNativeDriver: true,
      }),
      Animated.spring(coverScale, {
        toValue: 1,
        speed: 14,
        bounciness: 4,
        delay: 50,
        useNativeDriver: true,
      }),
      Animated.timing(detailsOpacity, {
        toValue: 1,
        duration: 260,
        delay: 120,
        useNativeDriver: true,
      }),
      Animated.spring(detailsY, {
        toValue: 0,
        speed: 16,
        bounciness: 3,
        delay: 100,
        useNativeDriver: true,
      }),
    ]);

    entrance.start();
    return () => entrance.stop();
  }, [entranceOpacity, entranceY, coverOpacity, coverScale, detailsOpacity, detailsY]);

  // ---------------- Downloaded state ----------------
  useEffect(() => {
    let cancelled = false;
    setLibDownloaded(false);
    if (!track?.id || !track?.provider) return;
    isDownloaded(`${track.provider}-${track.id}`).then((v) => {
      if (!cancelled) setLibDownloaded(v);
    });
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.provider]);

  // Already on the phone = downloaded in the library OR a local file (not a web stream)
  const isStored =
    libDownloaded ||
    !!track?.localUri ||
    (!!track?.stream_url && !/^https?:\/\//i.test(track.stream_url));

  const downloadToLibrary = async () => {
    if (!track || libDownloading || libDownloaded) return;
    const uri = track.download_url || track.stream_url;
    if (!uri) return;
    const key = `${track.provider}-${track.id}`;
    let tempUri = null;
    setLibDownloading(true);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) throw new Error("Storage permission is required to save songs permanently");
      const filename = buildLibraryFilename(track.title, track.artist, key);
      tempUri = FileSystem.cacheDirectory + filename;
      await FileSystem.createDownloadResumable(uri, tempUri).downloadAsync();

      const asset = await MediaLibrary.createAssetAsync(tempUri);
      let album = await MediaLibrary.getAlbumAsync(B24_ALBUM_NAME);
      if (album) await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
      else album = await MediaLibrary.createAlbumAsync(B24_ALBUM_NAME, asset, false);

      await addDownload({
        id: key,
        type: "audio",
        title: track.title,
        artist: track.artist,
        artwork: track.artwork,
        localUri: asset.uri,
        duration: track.duration || 0,
        source: track.provider,
        addedAt: Date.now(),
      });
      setLibDownloaded(true);
    } catch (err) {
      Alert.alert("Download failed", err?.message || "Try again.");
    } finally {
      if (tempUri) FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});
      setLibDownloading(false);
    }
  };

  // ---------------- Lyrics ----------------
  useEffect(() => {
    let cancelled = false;
    setLyricsLoading(true);
    setLyrics([]);
    setHasSynced(false);
    lineYs.current = [];
    fetchLyrics(track)
      .then((d) => {
        if (cancelled) return;
        setLyrics(d.lyrics || []);
        setHasSynced(!!d.hasSynced);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLyricsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.provider]);

  const currentLineIndex = hasSynced ? activeLyricIndex(lyrics, engine?.position || 0) : -1;
  const currentLine = currentLineIndex >= 0 ? lyrics[currentLineIndex]?.text : null;

  useEffect(() => {
    setShowLyricsCover(false);
    coverLineYs.current = {};
  }, [track?.id, track?.url, track?.title]);

  useEffect(() => {
    coverScrollY.setValue(0);
  }, [showLyricsCover, track?.id, track?.title]);

  useEffect(() => {
    if (!showLyricsCover || currentLineIndex < 0 || !coverScrollRef.current) return;
    const y = coverLineYs.current[currentLineIndex];
    if (typeof y === "number") coverScrollRef.current.scrollTo({ y: Math.max(0, y - 120), animated: true });
  }, [currentLineIndex, showLyricsCover]);

  // Estimate word timing between consecutive line timestamps.
  // True word synchronization requires word-level timestamps from the source.
  const currentWordIndex = (() => {
    if (lyricDisplayMode !== "word" || currentLineIndex < 0) return -1;

    const line = lyrics[currentLineIndex];
    const words = String(line?.text || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return -1;

    const position = Number(engine?.position) || 0;
    const start = Number(line?.time) || 0;
    const nextTime = Number(lyrics[currentLineIndex + 1]?.time);
    const fallbackDuration = Math.max(2, words.length * 0.35);
    const end = Number.isFinite(nextTime) && nextTime > start
      ? nextTime
      : start + fallbackDuration;

    const progress = Math.max(0, Math.min(0.999999, (position - start) / (end - start)));
    return Math.min(words.length - 1, Math.floor(progress * words.length));
  })();

  useEffect(() => {
    if (panel !== 1 || currentLineIndex < 0 || !lyricsScrollRef.current) return;
    const y = lineYs.current[currentLineIndex];
    if (typeof y === "number") {
      lyricsScrollRef.current.scrollTo({ y: Math.max(0, y - 140), animated: true });
    }
  }, [currentLineIndex, panel]);

  // ---------------- Related ----------------
  useEffect(() => {
    let cancelled = false;
    setRelatedLoading(true);
    setRelated([]);
    if (!track?.artist || !track?.title) {
      setRelatedLoading(false);
      return;
    }
    const params = new URLSearchParams({ track: track.title, artist: track.artist });
    fetch(`${API_BASE}/api/apicache/api/music/lastfm/similar?${params.toString()}`, {
      headers: gatewayHeaders(),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setRelated(data.similar || []);
      })
      .catch(() => {})
      .finally(() => !cancelled && setRelatedLoading(false));
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.provider]);

  const playRelated = async (item) => {
    try {
      const params = new URLSearchParams({ q: `${item.artist} ${item.title}`, limit: "1" });
      const res = await fetch(`${API_BASE}/api/apicache/api/music/search?${params.toString()}`, {
        headers: gatewayHeaders(),
      });
      const data = await res.json();
      const found = data.tracks && data.tracks[0];
      if (found && onPlayTrack) {
        onPlayTrack(found);
        closeSheet();
      }
    } catch (e) {
      Alert.alert("Couldn't play", friendlyError(e, "Try again."));
    }
  };

  // ---------------- Bottom sheet (native-driven translateY) ----------------
  const PEEK = 64 + NAV_CLEAR;
  const openTop = topPad + 56;
  const SHEET_H = H - openTop;
  const sheetRange = SHEET_H - PEEK;
  const sheet = useRef(new Animated.Value(0)).current;
  const sheetVal = useRef(0);
  const sheetStart = useRef(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const id = sheet.addListener(({ value }) => {
      sheetVal.current = value;
      setSheetOpen(value > 0.5);
    });
    return () => sheet.removeListener(id);
  }, []);

  const animateSheet = (to) =>
    Animated.spring(sheet, { toValue: to, useNativeDriver: true, bounciness: 3, speed: 14 }).start();
  const closeSheet = () => animateSheet(0);

  const goToPanel = (idx) => {
    setPanel(idx);
    animateSheet(1);
    setTimeout(() => scrollRef.current?.scrollTo({ x: idx * W, animated: true }), 0);
  };

  L.current.animateSheet = animateSheet;
  L.current.sheetRange = sheetRange;

  const cardPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        sheet.stopAnimation();
        sheetStart.current = sheetVal.current;
      },
      onPanResponderMove: (_, g) => {
        const v = sheetStart.current - g.dy / (L.current.sheetRange || 1);
        sheet.setValue(Math.max(0, Math.min(1, v)));
      },
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dy) < 5 && Math.abs(g.dx) < 5) {
          L.current.animateSheet(1);
          return;
        }
        const v = sheetVal.current;
        const open = g.vy < -0.5 ? true : g.vy > 0.5 ? false : v > 0.5;
        L.current.animateSheet(open ? 1 : 0);
      },
    })
  ).current;

  const cardY = sheet.interpolate({ inputRange: [0, 1], outputRange: [sheetRange, 0] });
  const pageOpacity = sheet.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: "clamp" });

  // ---------------- Waveform seek (draggable) ----------------
  const trackRef = useRef(null);
  const trackPageX = useRef(0);
  const trackW = useRef(0);
  const scrubRef = useRef(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubPct, setScrubPct] = useState(0);
  const bars = useMemo(() => waveBars(`${track?.provider}-${track?.id}`), [track?.id, track?.provider]);

  const measureTrack = () => {
    if (!trackRef.current) return;
    trackRef.current.measure((x, y, w, h, pageX) => {
      trackPageX.current = pageX;
      trackW.current = w;
    });
  };

  const scrubTo = (absX) => {
    const w = trackW.current;
    if (!w) return;
    const pct = Math.max(0, Math.min(1, (absX - trackPageX.current) / w));
    scrubRef.current = pct;
    setScrubPct(pct);
  };

  const seekPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        measureTrack();
        setScrubbing(true);
        scrubTo(g.x0);
      },
      onPanResponderMove: (_, g) => scrubTo(g.moveX),
      onPanResponderRelease: () => {
        const eng = L.current.engine;
        if (eng && typeof eng.seekTo === "function") {
          eng.seekTo(scrubRef.current * (eng.duration || 0));
        }
        setScrubbing(false);
      },
      onPanResponderTerminate: () => setScrubbing(false),
    })
  ).current;

  // ---------------- Swipes on the main page: down = minimise, left = next, right = previous ----------------
  const pagePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0 && Math.abs(g.dy) > Math.abs(g.dx)) dragY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        const ax = Math.abs(g.dx);
        const ay = Math.abs(g.dy);
        if (ay > ax && (g.dy < -50 || g.vy < -0.7)) {
          L.current.animateSheet && L.current.animateSheet(1);
          Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start();
          return;
        }
        if (ay > ax && (g.dy > 120 || g.vy > 0.8)) {
          Animated.timing(dragY, {
            toValue: L.current.height,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            dragY.setValue(0);
            L.current.onCollapse && L.current.onCollapse();
          });
          return;
        }
        Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
        if (ax > ay) {
          if (g.dx < -60) L.current.onNext && L.current.onNext();
          else if (g.dx > 60) L.current.onPrev && L.current.onPrev();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  // ---------------- Controls ----------------
  const onPlayPausePress = () => {
    Animated.sequence([
      Animated.timing(playScale, { toValue: 0.9, duration: 90, useNativeDriver: true }),
      Animated.spring(playScale, { toValue: 1, useNativeDriver: true, bounciness: 8 }),
    ]).start();
    engine?.toggle();
  };

  const toggleShuffle = () => {
    const next = !shuffleOn;
    setShuffleOn(next);
    onShuffleToggle && onShuffleToggle(next);
  };

  const stopForSleep = () => {
    const eng = L.current.engine;
    if (eng?.isPlaying) eng.toggle();
    sleepEndRef.current = null;
    setSleepMinutes(null);
  };

  const applySleepTimer = (minutes) => {
    if (sleepTimerRef.current) {
      clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    setSleepMinutes(minutes);
    sleepEndRef.current = minutes !== null ? Date.now() + minutes * 60000 : null;
    if (minutes !== null) sleepTimerRef.current = setTimeout(stopForSleep, minutes * 60000);
  };

  const cycleSleepTimer = () => {
    const idx = SLEEP_OPTIONS.indexOf(sleepMinutes);
    applySleepTimer(SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length]);
  };

  // Backup: a throttled timer can't leave music playing past the deadline.
  useEffect(() => {
    const end = sleepEndRef.current;
    if (end && Date.now() >= end) stopForSleep();
  }, [engine?.position]);

  useEffect(() => {
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      if (typeof L.current.engine?.setRate === "function") L.current.engine.setRate(SAVED_RATE);
    } catch (e) {}
  }, [track?.id, track?.provider]);

  const cycleSpeed = () => {
    const next = RATES[(RATES.indexOf(playbackRate) + 1) % RATES.length];
    SAVED_RATE = next;
    setPlaybackRate(next);
    if (typeof engine?.setRate === "function") engine.setRate(next);
  };

  // ---------------- Share ----------------
  const openShareSheet = async () => {
    setShareSheetVisible(true);
    setShareLoading(true);
    try {
      const u = await getCurrentUser();
      if (!u?.id) throw new Error("Please sign in first.");
      setShareFriends(await listFriends(u.id));
    } catch (e) {
      Alert.alert("Couldn't load friends", friendlyError(e, "Try again."));
    } finally {
      setShareLoading(false);
    }
  };

  const shareToFriend = async (friend) => {
    if (!track) return;
    setSharingToId(friend.id);
    try {
      const u = await getCurrentUser();
      if (!u?.id) throw new Error("Please sign in first.");
      await sendShare(u.id, friend.id, {
        item_type: "track",
        item_id: track.id,
        item_meta: {
          title: track.title,
          artist: track.artist,
          artwork_url: track.artwork,
          provider: track.provider,
          duration: track.duration || 0,
          source_url: track.source_url || null,
        },
      });
      setShareSheetVisible(false);
    } catch (e) {
      Alert.alert(
        "Share failed",
        e.code === "not_friends" ? "You need to be friends to share." : friendlyError(e, "Failed to share.")
      );
    } finally {
      setSharingToId(null);
    }
  };

  // ---------------- Derived ----------------
  const duration = engine?.duration || 0;
  const progressPct = scrubbing
    ? scrubPct
    : duration
    ? Math.min(1, (engine?.position || 0) / duration)
    : 0;

  // Smooth waveform progress instead of abruptly switching bars.
  const waveProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    waveProgress.stopAnimation();
    if (scrubbing) {
      waveProgress.setValue(scrubPct);
    } else {
      Animated.timing(waveProgress, {
        toValue: progressPct,
        duration: 180,
        useNativeDriver: false,
      }).start();
    }
  }, [progressPct, scrubPct, scrubbing, waveProgress]);

  const shownPos = scrubbing ? scrubPct * duration : engine?.position || 0;
  const posLabel = queue && queue.length > 0 && queueIndex >= 0 ? `${queueIndex + 1} / ${queue.length}` : "";

  // ---------------- UI ----------------
  return (
    <>
    <Animated.View style={[styles.root, { opacity: entranceOpacity, transform: [{ translateY: Animated.add(dragY, entranceY) }] }]}>
      {C.bgMode === "artwork" && !!track?.artwork && (
        <>
          <Image pointerEvents="none" source={{ uri: track.artwork }} blurRadius={14} style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.35 }] }]} />
          <LinearGradient pointerEvents="none" colors={["rgba(5,7,14,0.15)", "rgba(5,7,14,0.45)", "rgba(5,7,14,0.78)"]} style={StyleSheet.absoluteFill} />
          <LinearGradient pointerEvents="none" colors={[C.wash || "rgba(155,123,255,0.28)", "transparent"]} start={{ x: 0.5, y: 1 }} end={{ x: 0.5, y: 0.4 }} style={StyleSheet.absoluteFill} />
        </>
      )}
      {C.bgMode === "gradient" && !!C.gradEnd && (
        <LinearGradient pointerEvents="none" colors={[C.bg, C.gradEnd]} style={StyleSheet.absoluteFill} />
      )}
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity
          onPress={() => (sheetOpen ? closeSheet() : onCollapse && onCollapse())}
          style={styles.iconBtn}
          accessibilityLabel="Minimise player"
        >
          <Ionicons name="chevron-down" size={26} color={C.ink} />
        </TouchableOpacity>
        <View style={{ alignItems: "center" }}>
          <Text onLongPress={() => setThemePickerOpen(true)} style={styles.eyebrow}>Now playing</Text>
          {!!posLabel && <Text style={styles.topSub}>{posLabel}</Text>}
        </View>
        <TouchableOpacity onPress={openShareSheet} style={styles.iconBtn} accessibilityLabel="Send to a friend">
          <Ionicons name="paper-plane-outline" size={22} color={C.ink} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setThemePickerOpen(true)} style={styles.iconBtn} accessibilityLabel="Change theme">
          <Ionicons name="color-palette-outline" size={22} color={C.ink} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setEqualizerVisible(true)}
          style={styles.iconBtn}
          accessibilityLabel="Open equalizer"
        >
          <Ionicons name="options-outline" size={23} color={C.ink} />
        </TouchableOpacity>
      </View>

      {/* Main page */}
      <Animated.View
        style={{ flex: 1, opacity: pageOpacity, paddingHorizontal: 24, paddingBottom: PEEK + 12 }}
        pointerEvents={sheetOpen ? "none" : "auto"}
        {...pagePan.panHandlers}
      >
        {C.card && (
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 0, bottom: 0, left: 8, right: 8, borderRadius: 34, backgroundColor: "rgba(255,255,255,0.13)", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)" }}
          />
        )}
        <View
          style={[styles.coverBox, {
            opacity: coverOpacity,
            transform: [{ scale: coverScale }],
          }]}
          onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        >
          {box.w > 0 &&
            (track?.artwork ? (
              <TouchableOpacity activeOpacity={0.92} onPress={() => setShowLyricsCover((v) => !v)} accessibilityLabel="Toggle lyrics on cover">
              {showLyricsCover ? (
                <View style={{ width: coverSize, height: coverSize, borderRadius: C.coverRadius, overflow: "hidden" }}>
                  {lyricsLoading ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.accent} /></View>
                  ) : lyrics.length === 0 ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
                      <Text style={{ color: C.muted, fontSize: 15, textAlign: "center" }}>No lyrics found</Text>
                    </View>
                  ) : (
                    <Animated.ScrollView
                      ref={coverScrollRef}
                      showsVerticalScrollIndicator={false}
                      scrollEventThrottle={16}
                      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: coverScrollY } } }], { useNativeDriver: false })}
                      contentContainerStyle={{ paddingVertical: coverSize * 0.38, paddingHorizontal: 12 }}
                    >
                      {lyrics.map((l, i) => (
                        <FadeLine
                          key={i}
                          text={l.text}
                          active={i === currentLineIndex}
                          scrollY={coverScrollY}
                          viewH={coverSize}
                          color={C.ink}
                          activeColor={C.accentText}
                          shadow={!!C.isDark}
                          onY={(y) => { coverLineYs.current[i] = y; }}
                        />
                      ))}
                    </Animated.ScrollView>
                  )}
                </View>
              ) : (
                <Image source={{ uri: track.artwork }} style={{ width: coverSize, height: coverSize, borderRadius: C.coverRadius, backgroundColor: C.chip, shadowColor: C.accent, shadowOpacity: 0.9 * C.coverGlow, shadowRadius: 28, elevation: C.coverGlow ? 24 : 0 }} />
              )}
            </TouchableOpacity>
            ) : (
              <View style={[{ width: coverSize, height: coverSize, borderRadius: 20 }, styles.coverEmpty]}>
                <Ionicons name="musical-notes" size={56} color={C.muted} />
              </View>
            ))}
        </View>

        <Animated.View style={[styles.titleRow, {
          opacity: detailsOpacity,
          transform: [{ translateY: detailsY }],
        }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.trackTitle} numberOfLines={1}>{track?.title}</Text>
            <Text style={styles.trackArtist} numberOfLines={1}>{track?.artist}</Text>
            {!!eqLabel && (
              <TouchableOpacity onPress={() => setEqualizerVisible(true)} style={styles.eqChip}>
                <Text style={styles.eqChipTxt}>EQ: {eqLabel}</Text>
              </TouchableOpacity>
            )}
          </View>
          {isStored ? (
            <TouchableOpacity
              onPress={openPlaylistPicker}
              style={styles.iconBtn}
              accessibilityLabel="Add to playlist"
            >
              <Ionicons name="add-circle-outline" size={26} color={C.ink} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={downloadToLibrary}
              disabled={libDownloading}
              style={styles.iconBtn}
              accessibilityLabel="Download song"
            >
              {libDownloading ? (
                <ActivityIndicator color={C.ink} size="small" />
              ) : (
                <Ionicons name="download-outline" size={24} color={C.ink} />
              )}
            </TouchableOpacity>
          )}
        </Animated.View>

        {!!currentLine && !showLyricsCover && (
          <Text style={styles.lyricPeek} numberOfLines={1}>{currentLine}</Text>
        )}

        <View
          ref={trackRef}
          onLayout={measureTrack}
          style={styles.waveTrack}
          hitSlop={{ top: 10, bottom: 10 }}
          {...seekPan.panHandlers}
        >
          {C.progress === "slider" ? (
            <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: C.bar, justifyContent: "center" }}>
              <Animated.View style={{ height: 4, borderRadius: 2, backgroundColor: C.accent, width: waveProgress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"], extrapolate: "clamp" }) }} />
              <Animated.View style={{ position: "absolute", top: -6, width: 16, height: 16, borderRadius: 8, marginLeft: -8, backgroundColor: C.ink, borderWidth: 2, borderColor: C.accent, left: waveProgress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"], extrapolate: "clamp" }) }} />
            </View>
          ) : bars.map((hgt, i) => {
            const threshold = (i + 1) / BARS;
            const barColor = waveProgress.interpolate({
              inputRange: [Math.max(0, threshold - 0.018), threshold],
              outputRange: [C.bar, mixColor(C.waveFrom || C.accent, C.waveTo || C.accent, i / (BARS - 1))],
              extrapolate: "clamp",
            });

            return (
              <Animated.View
                key={i}
                style={{
                  width: C.barW,
                  height: scrubbing ? hgt + 4 : hgt,
                  borderRadius: C.barR,
                  backgroundColor: barColor,
                }}
              />
            );
          })}
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatTime(shownPos)}</Text>
          <Text style={styles.timeText}>{formatTime(duration)}</Text>
        </View>

        <View style={styles.controlsRow}>
          <TouchableOpacity
            onPress={() => onCycleMode && onCycleMode()}
            style={styles.iconBtn}
            accessibilityLabel={
              playMode === "shuffle" ? "Shuffle"
              : playMode === "all" ? "Repeat all"
              : playMode === "one" ? "Repeat song"
              : "Play in order"
            }
          >
            {playMode === "shuffle" ? (
              <Ionicons name="shuffle" size={23} color={C.accentText} />
            ) : playMode === "all" ? (
              <MaterialCommunityIcons name="repeat" size={25} color={C.accentText} />
            ) : playMode === "one" ? (
              <MaterialCommunityIcons name="repeat-once" size={25} color={C.accentText} />
            ) : (
              <MaterialCommunityIcons name="equal" size={27} color={C.ink} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onPrev && onPrev()} style={styles.iconBtn} accessibilityLabel="Previous">
            <Ionicons name="play-skip-back" size={30} color={C.ink} />
          </TouchableOpacity>
          <Animated.View style={{ transform: [{ scale: playScale }] }}>
            <TouchableOpacity
              onPress={onPlayPausePress}
              activeOpacity={0.85}
              style={styles.playBtn}
              accessibilityLabel={engine?.isPlaying ? "Pause" : "Play"}
            >
              <Ionicons
                name={engine?.isPlaying ? "pause" : "play"}
                size={32}
                color={C.bg}
                style={engine?.isPlaying ? undefined : { marginLeft: 3 }}
              />
            </TouchableOpacity>
          </Animated.View>
          <TouchableOpacity onPress={() => onNext && onNext()} style={styles.iconBtn} accessibilityLabel="Next">
            <Ionicons name="play-skip-forward" size={30} color={C.ink} />
          </TouchableOpacity>
          <View ref={menuBtnRef} collapsable={false}>
            <TouchableOpacity onPress={openMenu} style={styles.iconBtn} accessibilityLabel="More options">
              <Ionicons name="caret-down-circle-outline" size={27} color={C.ink} />
              {(!!sleepMinutes || playbackRate !== 1) && (
                <View style={{ position: "absolute", top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: C.accent }} />
              )}
            </TouchableOpacity>
          </View>
        </View>

      </Animated.View>

      {/* Up next / Lyrics / Related sheet */}
      <Animated.View
        style={[styles.card, { top: openTop, height: SHEET_H, transform: [{ translateY: cardY }] }]}
      >
        <View {...cardPan.panHandlers}>
          <View style={styles.grab} />
          <View style={styles.cardTabs}>
            {CARD_TABS.map((tb, i) => (
              <TouchableOpacity key={tb} onPress={() => goToPanel(i)} style={styles.tabBtn}>
                <Text style={[styles.tabText, panel === i && { color: C.ink }]}>{tb}</Text>
                <View style={[styles.tabLine, panel === i && { backgroundColor: C.accent }]} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onLayout={() => scrollRef.current?.scrollTo({ x: panel * W, animated: false })}
          onMomentumScrollEnd={(e) => setPanel(Math.round(e.nativeEvent.contentOffset.x / W))}
        >
          {/* Up next */}
          <View style={[styles.cardPage, { width: W }]}>
            {!queue || queue.length === 0 ? (
              <Text style={styles.emptyText}>Nothing queued.</Text>
            ) : (
              <ScrollView
                nestedScrollEnabled
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 120 }}
                showsVerticalScrollIndicator={false}
              >
                <TouchableOpacity onPress={onClearQueue} style={{ alignSelf: "flex-end", paddingVertical: 8, paddingHorizontal: 4 }}>
                  <Text style={{ color: C.accentText || "#FF7A3D", fontSize: 13 }}>Clear</Text>
                </TouchableOpacity>
                {queue.map((q, i) => (
                  <TouchableOpacity
                    key={`${q.provider}-${q.id}-${i}`}
                    style={styles.row}
                    onPress={() => (onPlayQueueItem ? onPlayQueueItem(q, i) : onPlayTrack && onPlayTrack(q))}
                  >
                    {q.artwork ? (
                      <Image source={{ uri: q.artwork }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.coverEmpty]} />
                    )}
                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text style={[styles.rowTitle, i === queueIndex && { color: C.accentText }]} numberOfLines={1}>
                        {q.title}
                      </Text>
                      <Text style={styles.rowArtist} numberOfLines={1}>{q.artist}</Text>
                    </View>
                    {i === queueIndex && <Ionicons name="volume-high" size={18} color={C.accentText} />}
                    <TouchableOpacity
                      onPress={() => onRemoveQueueItem && onRemoveQueueItem(i)}
                      style={{ padding: 8 }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close" size={18} color="#888" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Lyrics */}
          <View style={[styles.cardPage, { width: W }]}>
            <View style={styles.lyricModeBar}>
              <Text style={styles.lyricModeLabel}>LYRIC SYNC</Text>
              <View style={styles.lyricModeSwitch}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Show lyrics line by line"
                  accessibilityState={{ selected: lyricDisplayMode === "line" }}
                  onPress={() => setLyricDisplayMode("line")}
                  style={[
                    styles.lyricModeButton,
                    lyricDisplayMode === "line" && styles.lyricModeButtonActive,
                  ]}
                >
                  <Text style={[
                    styles.lyricModeText,
                    lyricDisplayMode === "line" && styles.lyricModeTextActive,
                  ]}>Line</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Show lyrics word by word"
                  accessibilityState={{ selected: lyricDisplayMode === "word" }}
                  onPress={() => setLyricDisplayMode("word")}
                  style={[
                    styles.lyricModeButton,
                    lyricDisplayMode === "word" && styles.lyricModeButtonActive,
                  ]}
                >
                  <Text style={[
                    styles.lyricModeText,
                    lyricDisplayMode === "word" && styles.lyricModeTextActive,
                  ]}>Word</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={engine?.isPlaying ? "Pause playback while reading lyrics" : "Resume playback"}
                onPress={onPlayPausePress}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: C.card || C.line,
                  borderWidth: 1,
                  borderColor: C.line,
                  alignItems: "center",
                  justifyContent: "center",
                  marginLeft: 8,
                }}
              >
                <Ionicons
                  name={engine?.isPlaying ? "pause" : "play"}
                  size={20}
                  color={C.ink}
                />
              </TouchableOpacity>
            </View>

            {lyricsLoading ? (
              <ActivityIndicator color={C.ink} style={{ marginTop: 30 }} />
            ) : lyrics.length === 0 ? (
              <LyricsFallback
                colors={C}
                artist={track?.artist}
                title={track?.title}
                loading={lyricsRetry}
                onSearch={retryLyrics}
                onImport={importLyrics}
              />
            ) : (
              <ScrollView
                ref={lyricsScrollRef}
                nestedScrollEnabled
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 120 }}
                showsVerticalScrollIndicator={false}
              >
                {lyrics.map((line, i) => {
                  const isActiveLine = i === currentLineIndex;
                  const parts = String(line.text || "").split(/(\s+)/);
                  let wordIndex = 0;

                  return (
                    <Text
                      key={i}
                      onLayout={(e) => {
                        lineYs.current[i] = e.nativeEvent.layout.y;
                      }}
                      style={[
                        styles.lyricLine,
                        isActiveLine && lyricDisplayMode === "line" && {
                          color: C.ink,
                          fontWeight: "800",
                          fontSize: 24,
                        },
                      ]}
                    >
                      {lyricDisplayMode === "line"
                        ? line.text
                        : parts.map((part, j) => {
                            if (!part) return null;
                            if (/^\s+$/.test(part)) return part;

                            const thisWordIndex = wordIndex++;
                            const isActiveWord =
                              isActiveLine && thisWordIndex === currentWordIndex;

                            return (
                              <Text
                                key={j}
                                style={isActiveWord ? styles.lyricWordActive : null}
                              >
                                {part}
                              </Text>
                            );
                          })}
                    </Text>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* Related */}
          <View style={[styles.cardPage, { width: W }]}>
            {relatedLoading ? (
              <ActivityIndicator color={C.ink} style={{ marginTop: 30 }} />
            ) : related.length === 0 ? (
              <Text style={styles.emptyText}>No related tracks found.</Text>
            ) : (
              <ScrollView
                nestedScrollEnabled
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 120 }}
                showsVerticalScrollIndicator={false}
              >
                {related.map((item, i) => (
                  <TouchableOpacity key={i} style={styles.row} onPress={() => playRelated(item)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.rowArtist} numberOfLines={1}>{item.artist}</Text>
                    </View>
                    <Ionicons name="play-circle-outline" size={26} color={C.ink} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </ScrollView>
      </Animated.View>

      {/* Audio settings */}
      <Modal visible={showConfig} animationType="slide" onRequestClose={() => setShowConfig(false)}>
        <ConfigureAudioScreen trackId={trackKey(track)} trackTitle={track?.title} onBack={() => setShowConfig(false)} />
      </Modal>

      {/* Share sheet */}
      <Modal
        visible={shareSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setShareSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setShareSheetVisible(false)}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Send to a friend</Text>
            {shareLoading ? (
              <ActivityIndicator color={C.ink} />
            ) : shareFriends.length === 0 ? (
              <Text style={{ color: C.muted }}>You don't have friends yet.</Text>
            ) : (
              <FlatList
                data={shareFriends}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.friendRow}
                    disabled={sharingToId === item.id}
                    onPress={() => shareToFriend(item)}
                  >
                    <Text style={{ color: C.ink, fontSize: 16, flex: 1 }}>{item.username}</Text>
                    {sharingToId === item.id && <ActivityIndicator color={C.ink} size="small" />}
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </Animated.View>
    <Modal visible={menuOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenuOpen(false)}>
      <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setMenuOpen(false)}>
        <View
          onStartShouldSetResponder={() => true}
          style={{ position: "absolute", top: menuPos.top, left: menuPos.left, width: 230, borderRadius: 18, paddingVertical: 6, backgroundColor: C.isDark ? "rgba(30,30,36,0.98)" : "#FFFFFF", borderWidth: 1, borderColor: C.line, elevation: 12 }}
        >
          {[
            { icon: "text", label: "Lyrics", value: "", on: false, press: () => { setMenuOpen(false); goToPanel(1); } },
            { icon: sleepMinutes ? "moon" : "moon-outline", label: "Sleep timer", value: sleepMinutes ? `${sleepMinutes} min` : "Off", on: !!sleepMinutes, press: cycleSleepTimer },
            { icon: "speedometer-outline", label: "Speed", value: `${playbackRate}x`, on: playbackRate !== 1, press: cycleSpeed },
            { icon: "options-outline", label: "Audio", value: "", on: false, press: () => { setMenuOpen(false); setShowConfig(true); } },
          ].map((r) => (
            <TouchableOpacity key={r.label} onPress={r.press} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 13, paddingHorizontal: 16 }}>
              <Ionicons name={r.icon} size={20} color={r.on ? C.accentText : C.ink} />
              <Text style={{ color: C.ink, fontSize: 16, marginLeft: 14, flex: 1 }}>{r.label}</Text>
              {!!r.value && <Text style={{ color: r.on ? C.accentText : C.muted, fontSize: 15, fontWeight: "700" }}>{r.value}</Text>}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
    <ThemePicker visible={themePickerOpen} onClose={() => setThemePickerOpen(false)} />
    <Modal
      visible={equalizerVisible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => setEqualizerVisible(false)}
    >
      <View style={{ flex: 1, backgroundColor: "#101114" }}>
        <TouchableOpacity
          onPress={() => setEqualizerVisible(false)}
          style={{
            padding: 16,
            paddingTop: Platform.OS === "android" ? 35 : 16,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", marginLeft: 12, fontSize: 17 }}>
            Back to player
          </Text>
        </TouchableOpacity>
        <ConfigureAudioScreen trackId={trackKey(track)} trackTitle={track?.title} onBack={() => setEqualizerVisible(false)} />
      </View>
    </Modal>

      <Modal visible={playlistPicker} transparent animationType="fade" onRequestClose={() => setPlaylistPicker(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 24 }} activeOpacity={1} onPress={() => setPlaylistPicker(false)}>
          <View style={{ backgroundColor: "#1c1c1e", borderRadius: 16, padding: 16 }} onStartShouldSetResponder={() => true}>
            <Text style={{ color: "#fff", fontSize: 18, marginBottom: 12 }}>Add to playlist</Text>
            <TextInput
              value={newPlaylistName}
              onChangeText={setNewPlaylistName}
              placeholder="New playlist name"
              placeholderTextColor="#888"
              style={{ color: "#fff", borderWidth: 1, borderColor: "#333", borderRadius: 8, padding: 10, marginBottom: 8 }}
            />
            <TouchableOpacity onPress={handleCreateAndAdd} style={{ paddingVertical: 10 }}>
              <Text style={{ color: "#FF7A3D" }}>Create and add</Text>
            </TouchableOpacity>
            {playlists.map((pl) => (
              <TouchableOpacity key={pl.id} onPress={() => handleAddToPlaylist(pl.id)} style={{ paddingVertical: 10 }}>
                <Text style={{ color: "#fff" }}>{pl.name}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setPlaylistPicker(false)} style={{ paddingVertical: 10 }}>
              <Text style={{ color: "#888" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}



const makeStyles = (C) => StyleSheet.create({
  root: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  iconBtn: { width: 46, height: 46, borderRadius: 23, justifyContent: "center", alignItems: "center" },
  eyebrow: { color: C.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase" },
  topSub: { color: C.ink, fontSize: 14, fontWeight: "700", marginTop: 2 },

  coverBox: { flex: 1, minHeight: 120, alignItems: "center", justifyContent: "center", marginVertical: 12 },
  coverEmpty: { justifyContent: "center", alignItems: "center", backgroundColor: C.chip },

  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  trackTitle: { color: C.ink, fontSize: C.titleSize, fontWeight: C.titleWeight, letterSpacing: -0.4 },
  trackArtist: { color: C.muted, fontSize: 15, marginTop: 3 },
  eqChip: { alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: C.chip, borderWidth: 1, borderColor: C.line },
  eqChipTxt: { color: C.accentText, fontSize: 11, fontWeight: "700" },
  lyricPeek: { color: C.accentText, fontSize: 13, fontWeight: "700", marginTop: 6 },

  waveTrack: {
    height: 48,
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  timeText: { color: C.muted, fontSize: 12, fontWeight: "600" },

  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  playBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.playFill ? C.accent : C.ink,
    shadowColor: C.accent,
    shadowOpacity: C.playGlow ? 0.9 * C.playGlow : 0,
    shadowRadius: 22,
    elevation: C.playGlow ? 22 : 0,
    justifyContent: "center",
    alignItems: "center",
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 6 },
  actionLabel: { color: C.ink, fontSize: 13, fontWeight: "700" },

  card: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: C.line,
    overflow: "hidden",
  },
  grab: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginTop: 8, backgroundColor: C.line },
  cardTabs: { flexDirection: "row", justifyContent: "center", gap: 18, paddingTop: 4 },
  tabBtn: { paddingHorizontal: 6, minHeight: 44, justifyContent: "center", alignItems: "center" },
  tabText: { color: C.muted, fontSize: 14, fontWeight: "700" },
  tabLine: { marginTop: 5, height: 3, width: 24, borderRadius: 2, backgroundColor: "transparent" },
  cardPage: { paddingHorizontal: 24, paddingTop: 8, flex: 1 },
  emptyText: { color: C.muted, marginTop: 30, textAlign: "center" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  rowTitle: { color: C.ink, fontSize: 15, fontWeight: "700" },
  rowArtist: { color: C.muted, fontSize: 13, marginTop: 2 },
  lyricModeBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    paddingBottom: 12,
  },
  lyricModeLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  lyricModeSwitch: {
    flexDirection: "row",
    backgroundColor: C.chip,
    borderRadius: 20,
    padding: 3,
  },
  lyricModeButton: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  lyricModeButtonActive: {
    backgroundColor: C.ink,
  },
  lyricModeText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  lyricModeTextActive: {
    color: C.bg,
  },
  lyricLine: { color: C.muted, fontSize: 20, lineHeight: 30, fontWeight: "700", marginBottom: 10 },
  lyricWordActive: {
    color: C.accentText,
    fontWeight: "900",
  },

  sheetBackdrop: { flex: 1, backgroundColor: "rgba(22,20,15,0.35)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "60%",
  },
  sheetTitle: { color: C.ink, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
});
