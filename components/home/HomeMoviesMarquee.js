import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated, Easing } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { popularAny, detailsAny, withTypes } from "../../utils/movieSource";
import { cleanMovies, cleanDetails } from "../../utils/throthClean";
import { theme } from "../../theme";

const C = theme.colors;
const CARD_W = 110;
const CARD_H = 160;
const GAP = theme.spacing.sm + 2;
const STEP = CARD_W + GAP;
const MAX_ITEMS = 8;
const MS_PER_CARD = 3500; // lower = faster

function shuffle(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function useMarqueeMovies() {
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
        for (const m of shuffle(items).slice(0, 18)) {
          if (cancelled || out.length >= MAX_ITEMS) break;
          let poster = m.poster;
          if (!poster && m.link) {
            try { const d = cleanDetails(await detailsAny(m.link)); poster = d && d.poster; } catch {}
          }
          if (poster) out.push({ ...m, poster });
        }
        if (!cancelled && out.length >= 4) setMovies(out);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);
  return movies;
}

export default function MoviesMarquee({ onPress }) {
  const movies = useMarqueeMovies();
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!movies.length) return;
    const setW = movies.length * STEP;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, { toValue: -setW, duration: movies.length * MS_PER_CARD, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [movies, x]);

  if (!movies.length) return null;
  const doubled = [...movies, ...movies];

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Popular Movies</Text>
      <View style={styles.clip}>
        <Animated.View style={[styles.track, { transform: [{ translateX: x }] }]}>
          {doubled.map((m, i) => (
            <TouchableOpacity key={`${m.link || m.title}-${i}`} style={styles.card} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={m.title}>
              <Image resizeMethod="resize" fadeDuration={0} source={{ uri: m.poster }} style={styles.poster} resizeMode="cover" />
              <Text style={styles.title} numberOfLines={1}>{m.title || m.name}</Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: theme.spacing.lg },
  sectionTitle: { color: C.primaryText, fontSize: theme.typography.sizes.md, fontWeight: theme.typography.weights.bold, marginBottom: theme.spacing.sm },
  clip: { overflow: "hidden", borderRadius: theme.radii.md },
  track: { flexDirection: "row" },
  card: { width: CARD_W, marginRight: GAP },
  poster: { width: CARD_W, height: CARD_H, borderRadius: theme.radii.md, backgroundColor: C.cards },
  title: { color: C.primaryText, fontSize: theme.typography.sizes.sm, fontWeight: theme.typography.weights.medium, marginTop: 6 },
});
