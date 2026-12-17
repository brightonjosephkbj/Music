import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../theme";

const C = theme.colors;

export default function PasteBar({ onPress }) {
  if (!onPress) return null;
  return (
    <TouchableOpacity style={styles.bar} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Paste a link to download">
      <Ionicons name="link-outline" size={20} color={C.secondaryText} />
      <Text style={styles.hint} numberOfLines={1}>Paste a link to download...</Text>
      <View style={styles.btn}>
        <Ionicons name="download-outline" size={16} color={C.background} />
        <Text style={styles.btnTxt}>Download</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm, minHeight: 52, padding: 6, paddingLeft: theme.spacing.md, borderRadius: theme.radii.md, backgroundColor: C.cards, marginBottom: theme.spacing.lg },
  hint: { flex: 1, color: C.secondaryText, fontSize: theme.typography.sizes.sm },
  btn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: theme.spacing.md, borderRadius: theme.radii.sm, backgroundColor: C.accentCoral },
  btnTxt: { color: C.background, fontWeight: theme.typography.weights.bold, fontSize: theme.typography.sizes.sm },
});
