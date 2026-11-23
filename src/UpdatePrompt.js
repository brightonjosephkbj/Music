import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { checkForUpdate, downloadAndInstall } from './updater';

let AsyncStorage = null;
try { AsyncStorage = require('@react-native-async-storage/async-storage').default; } catch (e) {}
const SKIP_KEY = 'obsidian_skipped_update';

const cleanNotes = (t) =>
  String(t || '')
    .replace(/\r/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/^\s*[-\u2022]\s+/gm, '\u2022 ')
    .trim();

export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    checkForUpdate()
      .then(async (u) => {
        if (!alive || !u) return;
        let skipped = null;
        try { skipped = AsyncStorage ? await AsyncStorage.getItem(SKIP_KEY) : null; } catch (e) {}
        if (skipped && String(skipped) === String(u.versionCode)) return;
        if (alive) setUpdate(u);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!update) return null;

  const onInstall = async () => {
    setBusy(true);
    setProgress(0);
    setError('');
    try {
      await downloadAndInstall(update.url, setProgress, update.size);
    } catch (e) {
      setError('Download failed. Check your connection and try again.');
    }
    setBusy(false);
  };

  const onSkip = async () => {
    try {
      if (AsyncStorage) await AsyncStorage.setItem(SKIP_KEY, String(update.versionCode));
    } catch (e) {}
    setUpdate(null);
  };

  const pct = Math.round(progress * 100);
  const notes = cleanNotes(update.notes);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => !busy && setUpdate(null)}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <Text style={s.title}>Update available</Text>
          <Text style={s.sub}>{update.name}</Text>
          {error ? <Text style={s.err}>{error}</Text> : null}
          {!busy && notes ? (
            <ScrollView style={s.notes}>
              <Text style={s.notesTxt}>{notes}</Text>
            </ScrollView>
          ) : null}
          {busy ? (
            <View style={{ marginTop: 18 }}>
              <View style={s.track}>
                <View style={[s.fill, { width: `${pct}%` }]} />
              </View>
              <Text style={s.pct}>Downloading… {pct}%</Text>
            </View>
          ) : (
            <View style={s.row}>
              <TouchableOpacity style={s.later} onPress={onSkip}>
                <Text style={s.laterTxt}>Skip version</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.later} onPress={() => setUpdate(null)}>
                <Text style={s.laterTxt}>Later</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.go} onPress={onInstall}>
                <Text style={s.goTxt}>Update</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#16161D', borderRadius: 16, padding: 20 },
  title: { color: '#fff', fontSize: 18, fontWeight: '700' },
  sub: { color: '#aaa', marginTop: 6 },
  err: { color: '#ff6b6b', marginTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 20 },
  later: { padding: 12, marginRight: 8 },
  laterTxt: { color: '#aaa' },
  go: { backgroundColor: '#7C5CFF', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  goTxt: { color: '#fff', fontWeight: '700' },
  notes: { maxHeight: 140, marginTop: 14 },
  notesTxt: { color: '#ccc', fontSize: 13, lineHeight: 19 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#7C5CFF' },
  pct: { color: '#ddd', marginTop: 8, fontSize: 13 },
});
