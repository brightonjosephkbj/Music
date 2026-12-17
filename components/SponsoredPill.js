import React from "react";
import { Text, TouchableOpacity, Linking } from "react-native";

const URL = "https://asiafilm.org/4/52dfaf256b22b3ee99b5e1b4c63d58a5";

export default function SponsoredPill({ style }) {
  return (
    <TouchableOpacity
      style={[{ alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, backgroundColor: "rgba(20,18,16,0.85)" }, style]}
      onPress={() => Linking.openURL(URL).catch(() => {})}
    >
      <Text style={{ color: "#F2EDE4", fontSize: 12, fontWeight: "600" }}>Sponsored ad ↗</Text>
    </TouchableOpacity>
  );
}
