import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';

const chip = (on) => ({
  paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, marginRight: 8,
  backgroundColor: on ? '#7c3aed' : 'rgba(255,255,255,0.1)',
});

export default function SeriesPicker({ series, busy, error, epUrl, onEpisode, onSeason }) {
  const seasons = (series && series.seasons) || [];
  const eps = (series && series.episodes) || [];
  const cur = series && series.season ? String(series.season) : null;
  return (
    <View style={{ marginTop: 16 }}>
      {seasons.length > 0 && (
        <View style={{ marginBottom: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700', marginBottom: 8 }}>Seasons</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {seasons.map((sn) => (
              <TouchableOpacity key={sn.url} disabled={busy} onPress={() => onSeason(sn)} style={chip(cur === String(sn.n))}>
                <Text style={{ color: '#fff', fontWeight: '600' }}>{'S' + sn.n}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Text style={{ color: '#fff', fontWeight: '700', marginBottom: 8 }}>Episodes</Text>
      {busy && <ActivityIndicator color="#fff" style={{ alignSelf: 'flex-start', marginVertical: 8 }} />}
      {!busy && error ? <Text style={{ color: '#f87171' }}>Could not load episodes</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {eps.map((e) => (
          <TouchableOpacity key={e.url} disabled={busy} onPress={() => onEpisode(e)}
            style={[chip(e.url === epUrl), { marginBottom: 8, minWidth: 44, alignItems: 'center' }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{e.n}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
