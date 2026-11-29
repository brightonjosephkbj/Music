import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function RecentSearches({ recents, onSelect, onClear }) {
  if (!recents || recents.length === 0) return null;

  return (
    <View style={s.container}>
      <View style={s.headerRow}>
        <Text style={s.title}>Recent Searches</Text>
        <TouchableOpacity onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear recent searches">
          <Text style={s.clearText}>Clear All</Text>
        </TouchableOpacity>
      </View>
      <View style={s.chipsWrap}>
        {recents.map((item, idx) => (
          <TouchableOpacity
            key={`${item}-${idx}`}
            style={s.chip}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={`Search for ${item}`}
          >
            <Ionicons name="time-outline" size={13} color="#9A90AD" style={s.icon} />
            <Text style={s.chipText} numberOfLines={1}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    color: "#F4F0FA",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  clearText: {
    color: "#8B3DFF",
    fontSize: 12,
    fontWeight: "700",
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(24,19,34,0.6)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.2)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: "48%",
  },
  icon: {
    marginRight: 6,
  },
  chipText: {
    color: "#F4F0FA",
    fontSize: 12.5,
    fontWeight: "600",
  },
});
