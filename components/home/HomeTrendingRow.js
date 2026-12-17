import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// ---------------------------------------------------------------------------
// Trending Now - plain thumbnail row, matching Recently Added's card style,
// replacing the old big swipeable HomeCategorySwiper card on Home. The
// swiper component itself is untouched in case it's useful elsewhere later.
// ---------------------------------------------------------------------------
export default function TrendingRow({ tracks, onTrackPress }) {
  if (!tracks || tracks.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Trending Now</Text>
        <Text style={styles.seeAll}>See all</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tracks.slice(0, 12).map((track) => (
          <TouchableOpacity
            key={`${track.provider}-${track.id}`}
            style={styles.card}
            onPress={() => onTrackPress && onTrackPress(track, tracks)}
            activeOpacity={0.85}
          >
            {track.artwork ? (
              <Image resizeMethod="resize" fadeDuration={0} source={{ uri: track.artwork }} style={styles.art} />
            ) : (
              <View style={[styles.art, styles.artFallback]}>
                <Ionicons name="musical-notes" size={22} color="#999A9D" />
              </View>
            )}
            <Text numberOfLines={1} style={styles.cardTitle}>{track.title}</Text>
            <Text numberOfLines={1} style={styles.cardSubtitle}>{track.artist}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionTitle: { color: "#F1EFEA", fontSize: 15, fontWeight: "700" },
  seeAll: { color: "#999A9D", fontSize: 12 },
  row: { paddingRight: 8 },
  card: { width: 128, marginRight: 12 },
  art: {
    width: "100%",
    height: 128,
    borderRadius: 12,
    backgroundColor: "#292A2D",
    marginBottom: 8,
  },
  artFallback: { alignItems: "center", justifyContent: "center" },
  cardTitle: { color: "#F1EFEA", fontSize: 13, fontWeight: "600" },
  cardSubtitle: { color: "#999A9D", fontSize: 11, marginTop: 2 },
});
