import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { checkForUpdate, downloadAndInstall } from './updater';

export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    checkForUpdate()
      .then((u) => { if (alive && u) setUpdate(u); })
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

  const pct = Math.round(progress * 100);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => !busy && setUpdate(null)}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <Text style={s.title}>Update available</Text>
          <Text style={s.sub}>{update.name}</Text>
          {error ? <Text style={s.err}>{error}</Text> : null}
          {busy ? (
            <View style={{ marginTop: 18 }}>
              <View style={s.track}>
                <View style={[s.fill, { width: `${pct}%` }]} />
              </View>
              <Text style={s.pct}>Downloading… {pct}%</Text>
            </View>
          ) : (
            <View style={s.row}>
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
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#7C5CFF' },
  pct: { color: '#ddd', marginTop: 8, fontSize: 13 },
});
