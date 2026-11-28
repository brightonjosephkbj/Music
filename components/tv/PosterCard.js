import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './tvTheme';
import { formatMovieDuration } from '../../utils/throthClean';

// 2:3 poster with title below. Shows a film icon if the image fails.
export default function PosterCard({ movie, width, onPress }) {
  const [bad, setBad] = useState(false);
  const h = Math.round(width * 1.5);
  const dur = formatMovieDuration(movie.duration);
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={() => onPress(movie)} style={{ width }}>
      <View style={[s.poster, { width, height: h }]}>
        {movie.poster && !bad ? (
          <Image source={{ uri: movie.poster }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setBad(true)} />
        ) : (
          <View style={s.fallback}><Ionicons name="film-outline" size={28} color={C.muted} /></View>
        )}
        {!!dur && <View style={s.chip}><Text style={s.chipText}>{dur}</Text></View>}
      </View>
      <Text numberOfLines={2} style={s.title}>{movie.movie_name}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  poster: { borderRadius: 16, overflow: 'hidden', backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(14,11,20,0.78)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { color: C.text, fontSize: 11, fontWeight: '600' },
  title: { color: C.text, fontSize: 13, fontWeight: '600', marginTop: 8, lineHeight: 17 },
});
