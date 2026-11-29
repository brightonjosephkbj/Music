import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default React.memo(function ResultRow({
  item,
  onPlay,
  onDownload,
  downloading,
  progress,
  downloaded,
  resolving,
}) {
  const artwork = item.artwork || item.thumbnail;
  const title = item.title;
  const artist = item.artist || item.uploader || "Unknown Artist";
  const duration = item.duration ? `${Math.floor(item.duration / 60)}:${Math.floor(item.duration % 60).toString().padStart(2, "0")}` : "";
  const provider = item.provider || "track";

  return (
    <TouchableOpacity
      style={s.row}
      activeOpacity={0.8}
      onPress={onPlay}
      accessibilityRole="button"
      accessibilityLabel={`Play ${title} by ${artist}`}
    >
      <View style={s.thumbWrap}>
        {artwork ? (
          <Image source={{ uri: artwork }} style={s.thumb} />
        ) : (
          <View style={s.thumbPlaceholder}>
            <Ionicons name="musical-note" size={20} color="#8B3DFF" />
          </View>
        )}
        {resolving ? (
          <View style={s.overlay}>
            <ActivityIndicator size="small" color="#8B3DFF" />
          </View>
        ) : null}
      </View>

      <View style={s.info}>
        <View style={s.metaRow}>
          <Text style={s.provider} numberOfLines={1}>{provider}</Text>
          {duration ? <Text style={s.dot}>•</Text> : null}
          {duration ? <Text style={s.duration}>{duration}</Text> : null}
        </View>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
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
          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
        ) : (
          <Ionicons name="download-outline" size={16} color="#FFFFFF" />
        )}
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(24,19,34,0.75)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.2)",
    borderRadius: 16,
    padding: 10,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  thumbWrap: {
    width: 50,
    height: 50,
    borderRadius: 12,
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
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(14,11,20,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  provider: {
    color: "#8B3DFF",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  dot: {
    color: "#9A90AD",
    fontSize: 10,
    marginHorizontal: 4,
  },
  duration: {
    color: "#9A90AD",
    fontSize: 11,
    fontWeight: "500",
  },
  title: {
    color: "#F4F0FA",
    fontSize: 13.5,
    fontWeight: "700",
    marginBottom: 2,
  },
  artist: {
    color: "#9A90AD",
    fontSize: 11.5,
    fontWeight: "500",
  },
  dlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    fontSize: 10,
    fontWeight: "800",
  },
});
