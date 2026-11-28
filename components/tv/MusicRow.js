import React from 'react';
import { View, Text, Image, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './tvTheme';
import { formatDurationMs } from '../../utils/throthClean';

export default function MusicRow({ item, busy, onPlay }) {
  const dur = formatDurationMs(item.duration_ms);
  return (
    <View style={s.row}>
      {item.artwork_url ? (
        <Image source={{ uri: item.artwork_url }} style={s.art} />
      ) : (
        <View style={[s.art, s.artEmpty]}><Ionicons name="musical-notes" size={22} color={C.muted} /></View>
      )}
      <View style={s.body}>
        <Text numberOfLines={1} style={s.title}>{item.title}</Text>
        <Text numberOfLines={1} style={s.sub}>{[item.creator, dur].filter(Boolean).join('  ·  ')}</Text>
        <View style={s.btns}>
          <TouchableOpacity style={s.play} onPress={() => onPlay(item)} disabled={busy} activeOpacity={0.8}>
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="play" size={14} color="#fff" />}
            <Text style={s.playText}>Play</Text>
          </TouchableOpacity>
          {/* Disabled until downloadMusicThroth (musicActions.js) is implemented. */}
          <View style={s.dl}>
            <Ionicons name="download-outline" size={14} color={C.muted} />
            <View>
              <Text style={s.dlText}>Download</Text>
              <Text style={s.soon}>coming soon</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: 16, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  art: { width: 76, height: 76, borderRadius: 12, backgroundColor: C.surface2 },
  artEmpty: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, marginLeft: 12, minWidth: 0 },
  title: { color: C.text, fontSize: 15, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 12, marginTop: 2 },
  btns: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 16, height: 32, minWidth: 74, justifyContent: 'center' },
  playText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  dl: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 8, height: 36, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: C.border, opacity: 0.6 },
  dlText: { color: C.muted, fontSize: 12, fontWeight: '600' },
  soon: { color: C.muted, fontSize: 9 },
});
