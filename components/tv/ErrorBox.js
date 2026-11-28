import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './tvTheme';
import { friendlyError, needsUpdate } from '../../utils/throthClean';

// Friendly error with a Retry button (no Retry when the app needs an update).
export default function ErrorBox({ error, fallback, onRetry }) {
  return (
    <View style={s.box}>
      <Ionicons name={needsUpdate(error) ? 'cloud-download-outline' : 'alert-circle-outline'} size={30} color={C.muted} />
      <Text style={s.msg}>{friendlyError(error, fallback)}</Text>
      {!needsUpdate(error) && onRetry ? (
        <TouchableOpacity style={s.btn} onPress={onRetry} activeOpacity={0.8}>
          <Text style={s.btnText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 },
  msg: { color: C.muted, fontSize: 14, textAlign: 'center', marginTop: 10, lineHeight: 20 },
  btn: { marginTop: 14, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
