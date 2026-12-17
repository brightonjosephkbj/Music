import React from "react";
import { View, StyleSheet } from "react-native";
import { theme } from "../../theme";

export const GLASS_PAD = 16;

// Full-bleed: cancels the screen's top and side padding, so it touches the top and both edges.
export default function GlassCard({ children, topInset = 0 }) {
  return (
    <View style={[styles.card, { marginTop: -topInset, paddingTop: topInset }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: -theme.spacing.md,
    paddingHorizontal: GLASS_PAD,
    paddingBottom: GLASS_PAD,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    backgroundColor: "rgba(25,26,29,0.55)",
    borderBottomWidth: 1,
    borderColor: "rgba(241,239,234,0.12)",
    marginBottom: theme.spacing.lg,
  },
});
