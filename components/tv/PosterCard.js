import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './tvTheme';
import { formatMovieDuration, initials } from '../../utils/throthClean';

// 2:3 poster with title below. Shows placeholder with initials / film icon if image fails or missing.
export default function PosterCard({ movie, width, onPress }) {
  const [bad, setBad] = useState(false);
  const h = Math.round(width * 1.5);
  const dur = formatMovieDuration(movie.duration);
  const hasValidPoster = movie.poster && !bad;

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={() => onPress(movie)} style={{ width }}>
      <View style={[s.poster, { width, height: h }]}>
        {hasValidPoster ? (
          <Image source={{ uri: movie.poster }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setBad(true)} />
        ) : (
          <View style={s.fallback}>
            <Text style={s.initials}>{initials(movie.movie_name)}</Text>
            <Ionicons name="film-outline" size={20} color={C.muted} style={{ marginTop: 4 }} />
          </View>
        )}
        {!!dur && <View style={s.chip}><Text style={s.chipText}>{dur}</Text></View>}
      </View>
      <Text numberOfLines={2} style={s.title}>{movie.movie_name}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  poster: { borderRadius: 16, overflow: 'hidden', backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2, padding: 8 },
  initials: { color: C.text, fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  chip: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(14,11,20,0.78)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { color: C.text, fontSize: 11, fontWeight: '600' },
  title: { color: C.text, fontSize: 13, fontWeight: '600', marginTop: 8, lineHeight: 17 },
});
