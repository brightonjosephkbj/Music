import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { C } from './tvTheme';
import { initials } from '../../utils/throthClean';

// Circle with initials (there are no cast photos) + name.
function tint(name) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${260 + (h % 60)}, 45%, 32%)`;
}

export default function CastAvatar({ name }) {
  return (
    <View style={s.wrap}>
      <View style={[s.circle, { backgroundColor: tint(name) }]}>
        <Text style={s.initials}>{initials(name)}</Text>
      </View>
      <Text numberOfLines={2} style={s.name}>{name}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: 76, alignItems: 'center', marginRight: 10 },
  circle: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  initials: { color: C.text, fontSize: 18, fontWeight: '700' },
  name: { color: C.muted, fontSize: 12, textAlign: 'center', marginTop: 6, lineHeight: 15 },
});
