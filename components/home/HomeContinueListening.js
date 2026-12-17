import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Image, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getListeningHistory } from "../../data/listeningHistory";
import { theme } from "../../theme";

const C = theme.colors;

export default function ContinueListeningCard({ nowPlaying, engine, onTrackPress }) {
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    getListeningHistory().then((h) => setEntry(h[0] || null));
  }, []);

  if (!entry) return null;

  const isActive =
    !!nowPlaying &&
    String(nowPlaying.id) === String(entry.id) &&
    (nowPlaying.provider || null) === (entry.provider || null);

  const position = isActive ? engine?.position || 0 : 0;
  const duration = isActive ? engine?.duration || 0 : entry.duration || 0;
  const progress = duration > 0 ? Math.min(position / duration, 1) : 0;
  const playing = isActive && !!engine?.isPlaying;

  const handlePlay = () => {
    if (isActive) {
      engine?.toggle && engine.toggle();
      return;
    }
    onTrackPress && onTrackPress(entry);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Continue Listening</Text>
      <TouchableOpacity style={styles.card} onPress={handlePlay} activeOpacity={0.9}>
        {entry.artwork ? (
          <Image resizeMethod="resize" fadeDuration={0} source={{ uri: entry.artwork }} style={styles.art} />
        ) : (
          <View style={[styles.art, styles.artFallback]}>
            <Ionicons name="musical-notes" size={22} color={C.secondaryText} />
          </View>
        )}
        <View style={styles.info}>
          <Text numberOfLines={1} style={styles.title}>{entry.title}</Text>
          <Text numberOfLines={1} style={styles.artist}>{entry.artist}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
        </View>
        <TouchableOpacity style={styles.playBtn} onPress={handlePlay} accessibilityRole="button" accessibilityLabel={playing ? "Pause" : "Play"}>
          <Ionicons name={playing ? "pause" : "play"} size={20} color={C.primaryText} />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: theme.spacing.lg },
  sectionTitle: { color: C.primaryText, fontSize: theme.typography.sizes.md, fontWeight: theme.typography.weights.bold, marginBottom: theme.spacing.sm },
  card: { flexDirection: "row", alignItems: "center", borderRadius: theme.radii.md, padding: 10, backgroundColor: C.cards },
  art: { width: 64, height: 64, borderRadius: theme.radii.sm, backgroundColor: C.secondarySurface },
  artFallback: { alignItems: "center", justifyContent: "center" },
  info: { flex: 1, marginLeft: theme.spacing.md, marginRight: theme.spacing.sm },
  title: { color: C.primaryText, fontSize: theme.typography.sizes.md, fontWeight: theme.typography.weights.bold },
  artist: { color: C.secondaryText, fontSize: theme.typography.sizes.sm, marginTop: 2 },
  track: { height: 3, borderRadius: 2, backgroundColor: C.secondarySurface, marginTop: 10, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: C.accentCoral, borderRadius: 2 },
  playBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.secondarySurface, alignItems: "center", justifyContent: "center" },
});
