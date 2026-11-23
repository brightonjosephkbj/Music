import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet } from "react-native";

// Pulsing placeholder shown while the first trending load is in flight.
export default function HomeSkeletonRow() {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.75, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={styles.section}>
      <Animated.View style={[styles.title, { opacity: pulse }]} />
      <View style={styles.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.card}>
            <Animated.View style={[styles.art, { opacity: pulse }]} />
            <Animated.View style={[styles.line, { opacity: pulse }]} />
            <Animated.View style={[styles.lineShort, { opacity: pulse }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const BLOCK = "rgba(255,255,255,0.14)";

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  title: { width: 110, height: 14, borderRadius: 7, backgroundColor: BLOCK, marginBottom: 12 },
  row: { flexDirection: "row", overflow: "hidden" },
  card: { width: 128, marginRight: 12 },
  art: { width: "100%", height: 128, borderRadius: 12, backgroundColor: BLOCK, marginBottom: 8 },
  line: { width: "85%", height: 11, borderRadius: 6, backgroundColor: BLOCK, marginBottom: 6 },
  lineShort: { width: "55%", height: 9, borderRadius: 5, backgroundColor: BLOCK },
});
