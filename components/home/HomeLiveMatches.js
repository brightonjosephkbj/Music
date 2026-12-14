import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { theme } from "../../theme";
import FootballPlayer from "../tv/FootballPlayer";
import { getUpcoming, matchInfo, LEAGUES } from "../../services/footballApi";

const C = theme.colors;

export default function LiveMatchesRow() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => getUpcoming(LEAGUES, 200).then((all) => {
      const seen = {};
      const picked = all.filter((m) => {
        const league = matchInfo(m).league;
        if (seen[league]) return false;
        return (seen[league] = true);
      }).slice(0, 2);
      if (alive) setList(picked);
    });
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const team = (name, badge) => (
    <View style={styles.team}>
      {badge ? <Image source={{ uri: badge }} style={styles.badge} /> : <View style={styles.badge} />}
      <Text style={styles.name} numberOfLines={1}>{name}</Text>
    </View>
  );

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Live Matches</Text>
      <View style={styles.row}>
        {list.length === 0 && (
          <TouchableOpacity style={styles.card} onPress={() => setOpen(true)}>
            <Text style={styles.name}>Watch matches live</Text>
          </TouchableOpacity>
        )}
        {list.map((raw) => {
          const m = matchInfo(raw);
          return (
            <TouchableOpacity key={`${m.home}-${m.away}`} style={styles.card} onPress={() => { setTarget(m); setOpen(true); }} activeOpacity={0.85}>
              <Text style={styles.small} numberOfLines={1}>{m.league}</Text>
              {team(m.home, raw.home_badge)}
              {team(m.away, raw.away_badge)}
              <Text style={[styles.small, m.live && { color: C.liveRed }]} numberOfLines={1}>{m.live ? "LIVE" : m.time}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {open && <FootballPlayer target={target} visible onClose={() => setOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: theme.spacing.lg },
  heading: { color: C.primaryText, fontSize: theme.typography.sizes.md, fontWeight: theme.typography.weights.bold, marginBottom: theme.spacing.sm },
  row: { flexDirection: "row", gap: 10 },
  card: { flex: 1, padding: 10, borderRadius: theme.radii.lg, backgroundColor: C.cards },
  team: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  badge: { width: 20, height: 20, marginRight: 7, resizeMode: "contain" },
  name: { flex: 1, color: C.primaryText, fontSize: theme.typography.sizes.sm, fontWeight: theme.typography.weights.bold },
  small: { color: C.secondaryText, fontSize: theme.typography.sizes.xs, marginTop: 4 },
});
