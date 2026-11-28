import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { C } from './tvTheme';

// Pulsing placeholder block.
export function Skel({ style }) {
  const o = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.8, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ backgroundColor: C.surface2, borderRadius: 12, opacity: o }, style]} />;
}

// Grid of poster-shaped placeholders.
export function PosterGridSkeleton({ width, count = 6 }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ width }}>
          <Skel style={{ width, height: Math.round(width * 1.5), borderRadius: 16 }} />
          <Skel style={{ width: width * 0.8, height: 10, marginTop: 8, borderRadius: 5 }} />
        </View>
      ))}
    </View>
  );
}
