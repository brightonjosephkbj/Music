import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../theme";
import FootballPlayer from "../tv/FootballPlayer";

const C = theme.colors;

export default function ActionTilesRow({ onMusicPress, onMoviesPress, onWallpapersPress, onDownloadsPress }) {
  const [footballOpen, setFootballOpen] = useState(false);
  const tiles = [
    { key: "music", icon: "musical-notes-outline", label: "Music", onPress: onMusicPress },
    { key: "movies", icon: "film-outline", label: "Movies", onPress: onMoviesPress },
    { key: "live", icon: "football-outline", label: "Live", onPress: () => setFootballOpen(true) },
    { key: "wallpapers", icon: "image-outline", label: "Wallpapers", onPress: onWallpapersPress },
    { key: "downloads", icon: "download-outline", label: "Downloads", onPress: onDownloadsPress },
  ];
  return (
    <View style={styles.row}>
      {tiles.map((t) => (
        <TouchableOpacity key={t.key} style={styles.tile} onPress={t.onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={t.label}>
          <Ionicons name={t.icon} size={22} color={C.primaryText} />
          <Text style={styles.label} numberOfLines={1}>{t.label}</Text>
        </TouchableOpacity>
      ))}
      <FootballPlayer visible={footballOpen} onClose={() => setFootballOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: 0 },
  tile: { flex: 1, minHeight: 72, borderRadius: theme.radii.md, backgroundColor: C.secondarySurface, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 2 },
  label: { color: C.primaryText, fontSize: theme.typography.sizes.xs, fontWeight: theme.typography.weights.medium },
});
