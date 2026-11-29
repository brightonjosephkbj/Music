import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function EmptyState({ hasSearched, error, onRetry }) {
  if (error) {
    return (
      <View style={s.container}>
        <View style={s.iconWrap}>
          <Ionicons name="alert-circle-outline" size={40, color="#FF6B6B" } color="#FF6B6B" />
        </View>
        <Text style={s.title}>Something went wrong</Text>
        <Text style={s.sub}>{error}</Text>
        {onRetry ? (
          <TouchableOpacity style={s.btn} onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry search">
            <Text style={s.btnText}>Try Again</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  if (!hasSearched) {
    return (
      <View style={s.container}>
        <View style={s.iconWrap}>
          <Ionicons name="musical-notes-outline" size={40} color="#8B3DFF" />
        </View>
        <Text style={s.title}>Discover Music & More</Text>
        <Text style={s.sub}>Search across online libraries, SoundCloud, and YouTube instantly.</Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.iconWrap}>
        <Ionicons name="search-outline" size={40} color="#9A90AD" />
      </View>
      <Text style={s.title}>No results found</Text>
      <Text style={s.sub}>Try searching with different keywords or check your spelling.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(139,61,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    color: "#F4F0FA",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
    textAlign: "center",
  },
  sub: {
    color: "#9A90AD",
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 20,
  },
  btn: {
    marginTop: 20,
    backgroundColor: "#8B3DFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
  },
  btnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
