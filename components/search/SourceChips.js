import React from "react";
import { ScrollView, TouchableOpacity, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const SOURCES = [
  { key: "online", label: "Online" },
  { key: "soundcloud", label: "SoundCloud" },
  { key: "youtube", label: "YouTube" },
  { key: "both", label: "Both" },
];

export default function SourceChips({ source, setSource, onSelectSource }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.row}
      contentContainerStyle={s.content}
    >
      {SOURCES.map((item) => {
        const active = source === item.key;
        return (
          <TouchableOpacity
            key={item.key}
            style={[s.chip, active && s.chipActive]}
            onPress={() => {
              setSource(item.key);
              onSelectSource && onSelectSource(item.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            activeOpacity={0.8}
          >
            <Text style={[s.text, active && s.textActive]}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: {
    marginBottom: 16,
    maxHeight: 44,
  },
  content: {
    paddingHorizontal: 4,
  },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: "rgba(24,19,34,0.75)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.2)",
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
    height: 38,
  },
  chipActive: {
    backgroundColor: "#8B3DFF",
    borderColor: "#8B3DFF",
    shadowColor: "#8B3DFF",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  text: {
    color: "#9A90AD",
    fontSize: 13,
    fontWeight: "700",
  },
  textActive: {
    color: "#FFFFFF",
  },
});
