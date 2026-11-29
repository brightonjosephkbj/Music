import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function TopResultCard({ item, onPlay, onDownload, downloading, progress, downloaded }) {
  if (!item) return null;
  const artwork = item.artwork || item.thumbnail;
  const title = item.title;
  const artist = item.artist || item.uploader || "Unknown Artist";
  const duration = item.duration ? `${Math.floor(item.duration / 60)}:${Math.floor(item.duration % 60).toString().padStart(2, "0")}` : "";

  return (
    <View style={s.container}>
      <Text style={s.sectionTitle}>Top Result</Text>
      <TouchableOpacity style={s.card} activeOpacity={0.85} onPress={onPlay} accessibilityRole="button" accessibilityLabel={`Play top result ${title}`}>
        <View style={s.thumbWrap}>
          {artwork ? (
            <Image source={{ uri: artwork }} style={s.thumb} />
          ) : (
            <View style={s.thumbPlaceholder}>
              <Ionicons name="musical-notes" size={28} color="#8B3DFF" />
            </View>
          )}
          <View style={s.playOverlay}>
            <Ionicons name="play" size={20} color="#FFFFFF" />
          </View>
        </View>

        <View style={s.info}>
          <View style={s.badgeRow}>
            <View style={s.badge}>
              <Text style={s.badgeText}>{item.provider || "Top Match"}</Text>
            </View>
            {duration ? <Text style={s.duration}>{duration}</Text> : null}
          </View>
          <Text style={s.title} numberOfLines={2}>{title}</Text>
          <Text style={s.artist} numberOfLines={1}>{artist}</Text>
        </View>

        <TouchableOpacity
          style={[s.dlBtn, downloaded && s.dlBtnDone, downloading && s.dlBtnBusy]}
          onPress={onDownload}
          disabled={downloading}
          accessibilityRole="button"
          accessibilityLabel="Download track"
        >
          {downloading ? (
            <Text style={s.dlPct}>{Math.round(progress * 100)}%</Text>
          ) : downloaded ? (
            <Ionicons name="checkmark" size={18} color="#FFFFFF" />
          ) : (
            <Ionicons name="download-outline" size={18} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    color: "#F4F0FA",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(24,19,34,0.85)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.3)",
    borderRadius: 20,
    padding: 12,
    shadowColor: "#8B3DFF",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  thumbWrap: {
    width: 64,
    height: 64,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "rgba(139,61,255,0.15)",
    position: "relative",
  },
  thumb: {
    width: "100%",
    height: "100%",
  },
  thumbPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  playOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  badge: {
    backgroundColor: "rgba(139,61,255,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  badgeText: {
    color: "#8B3DFF",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  duration: {
    color: "#9A90AD",
    fontSize: 11,
    fontWeight: "600",
  },
  title: {
    color: "#F4F0FA",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 2,
  },
  artist: {
    color: "#9A90AD",
    fontSize: 12,
    fontWeight: "500",
  },
  dlBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#8B3DFF",
    alignItems: "center",
    justifyContent: "center",
  },
  dlBtnDone: {
    backgroundColor: "#2E9E5B",
  },
  dlBtnBusy: {
    backgroundColor: "rgba(139,61,255,0.3)",
    borderWidth: 1,
    borderColor: "#8B3DFF",
  },
  dlPct: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
});
