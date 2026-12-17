import SponsoredPill from "../SponsoredPill";
import { useNextMatch } from "../../services/footballApi";
import FootballPlayer from "../tv/FootballPlayer";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { initAds, getStartIo } from "../../src/ads";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { popularAny, detailsAny, withTypes } from "../../utils/movieSource";
import { cleanMovies, cleanDetails } from "../../utils/throthClean";
import { theme } from "../../theme";

const C = theme.colors;
const W = Dimensions.get("window").width - 32;
const H = Math.round(W * 0.85);
const AUTO_MS = 5000;
const MAX_MOVIES = 1;


export function buildHeroSlides(tracks, onTrackPress) {
  const slides = [];
  if (tracks && tracks.length > 0) {
    const top = tracks[0];
    slides.push({
      key: "trending",
      label: "TRENDING SONG",
      title: top.title,
      tagline: top.artist,
      artwork: top.artwork,
      onPlay: () => onTrackPress && onTrackPress(top, tracks),
    });
  }
  return slides;
}

function useHeroMovies() {
  const [movies, setMovies] = useState([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let items = [];
        try {
          const raw = await AsyncStorage.getItem("tv_popular_v1");
          const v = raw && JSON.parse(raw);
          if (v && Array.isArray(v.items)) items = v.items;
        } catch {}
        if (!items.length) {
          const raw = await popularAny();
          const list = Array.isArray(raw) ? raw : [];
          items = withTypes(list, cleanMovies(list, { requirePoster: false }));
        }
        const out = [];
        for (const m of items.slice(0, 14)) {
          if (cancelled || out.length >= MAX_MOVIES) break;
          let poster = m.poster;
          if (!poster && m.link) {
            try { const d = cleanDetails(await detailsAny(m.link)); poster = d && d.poster; } catch {}
          }
          if (poster) { out.push({ ...m, poster }); if (!cancelled) setMovies([...out]); }
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);
  return movies;
}

function HiddenAd({ s, onLoaded }) {
  useEffect(() => { initAds(); }, []);
  const sdk = getStartIo();
  const Banner = sdk && sdk.StartIoBannerAd;
  if (!Banner) return null;
  return (
    <View style={{ height: 0, overflow: "hidden" }}>
      <Banner adTag="hero" onReceiveAd={onLoaded} style={{ width: 320, height: 50 }} />
    </View>
  );
}

function AdFrame({ s }) {
  const sdk = getStartIo();
  const Banner = sdk && sdk.StartIoBannerAd;
  return (
    <View style={[styles.slide, styles.adSlide]}>
      <Text style={styles.label}>{s.label}</Text>
      {Banner ? <Banner adTag="hero" style={{ width: 320, height: 50, marginTop: 12 }} /> : null}
    </View>
  );
}

export default function HeroCard(props) {
  const m = useNextMatch();
  const [open, setOpen] = useState(false);
  const matchSlide = m && {
    key: "football",
    label: m.live ? "LIVE NOW" : "NEXT MATCH",
    title: `${m.home} vs ${m.away}`,
    tagline: m.time,
    artwork: m.image,
    cta: "Watch",
    onPlay: () => setOpen(true),
  };
  return (
    <>
      <HeroCardBase {...props} matchSlide={matchSlide} />
      {open && <FootballPlayer target={m} visible onClose={() => setOpen(false)} />}
    </>
  );
}

function HeroCardBase({ slides = [], onMoviePress, matchSlide }) {
  const movies = useHeroMovies();
  const [adReady, setAdReady] = useState(false);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeTimer = useRef(null);

  const adSlide = slides.find((x) => x.ad);
  const items = [
    ...(matchSlide ? [matchSlide] : []),
    ...movies.map((m) => ({
      key: `movie-${m.link || m.title}`,
      label: "POPULAR MOVIE",
      title: m.title || m.name || "",
      tagline: "",
      artwork: m.poster,
      cta: "Watch",
      onPlay: () => onMoviePress && onMoviePress(m),
    })),
    ...slides.filter((x) => !x.ad || adReady),
  ];
  const count = items.length;

  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => {
      if (pausedRef.current) return;
      const next = (indexRef.current + 1) % count;
      scrollRef.current?.scrollTo({ x: next * W, animated: true });
      indexRef.current = next;
      setIndex(next);
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [count]);

  useEffect(() => () => resumeTimer.current && clearTimeout(resumeTimer.current), []);

  if (count === 0 && !adSlide) return null;

  const pause = () => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  };
  const onSettle = (e) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / W);
    indexRef.current = i;
    setIndex(i);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => { pausedRef.current = false; }, AUTO_MS);
  };

  return (
    <View style={styles.wrap}>
      {adSlide && !adReady && <HiddenAd s={adSlide} onLoaded={() => setAdReady(true)} />}
      <View style={styles.clip}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={pause}
          onMomentumScrollEnd={onSettle}
          scrollEventThrottle={16}
          nestedScrollEnabled
        >
          {items.map((s) => s.ad ? (
            <AdFrame key={s.key} s={s} />
          ) : (
            <TouchableOpacity key={s.key} activeOpacity={0.92} onPress={s.onPlay} style={styles.slide}>
              <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cards }]} />
              {!!(s.artwork) && <Image resizeMethod="resize" fadeDuration={0} source={{ uri: s.artwork }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
              <LinearGradient
                colors={["rgba(13,14,16,0)", "rgba(13,14,16,0.7)", "rgba(13,14,16,0.97)"]}
                locations={[0.15, 0.5, 0.9]}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.body}>
                <Text style={styles.label}>{s.label}</Text>
                {!!s.sender && <Text style={styles.sender} numberOfLines={1}>{s.sender.name}</Text>}
                <Text style={styles.title} numberOfLines={2}>{s.title}</Text>
                {!!s.tagline && <Text style={styles.tagline} numberOfLines={1}>{s.tagline}</Text>}
                <TouchableOpacity style={styles.playBtn} onPress={s.onPlay} activeOpacity={0.85}>
                  <Ionicons name={s.icon || "play"} size={14} color={C.background} />
                  <Text style={styles.playTxt}>{s.cta || "Play"}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <SponsoredPill style={{ position: "absolute", top: 10, alignSelf: "center" }} />
        {count > 1 && (
          <View style={styles.dots}>
            {items.map((s, i) => <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />)}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: theme.spacing.md },
  clip: { width: W, height: H, borderRadius: theme.radii.lg, overflow: "hidden", backgroundColor: C.cards },
  slide: { width: W, height: H, justifyContent: "flex-end" },
  adSlide: { alignItems: "center", justifyContent: "center", backgroundColor: C.cards },
  body: { padding: theme.spacing.md, paddingBottom: theme.spacing.lg + 6 },
  label: { color: C.secondaryText, fontSize: theme.typography.sizes.xs, fontWeight: theme.typography.weights.bold, letterSpacing: 1.2 },
  sender: { color: C.primaryText, fontSize: theme.typography.sizes.sm, marginTop: 4 },
  title: { color: C.primaryText, fontSize: theme.typography.sizes.xxl, fontWeight: theme.typography.weights.bold, marginTop: 4 },
  tagline: { color: C.secondaryText, fontSize: theme.typography.sizes.sm, marginTop: 2 },
  playBtn: {
    flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6,
    marginTop: theme.spacing.md, backgroundColor: C.accentCoral,
    paddingHorizontal: theme.spacing.lg, minHeight: 44, justifyContent: "center", borderRadius: theme.radii.full,
  },
  playTxt: { color: C.background, fontWeight: theme.typography.weights.bold, fontSize: theme.typography.sizes.md },
  dots: { position: "absolute", bottom: 12, right: 14, flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(241,239,234,0.35)" },
  dotOn: { backgroundColor: C.primaryText, width: 16 },
});
