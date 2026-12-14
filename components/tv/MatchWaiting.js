import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, ActivityIndicator } from "react-native";

export default function MatchWaiting({ match, checking, onRecheck, onList, onBack }) {
  const [now, setNow] = useState(Date.now());
  const zoom = useRef(new Animated.Value(1)).current;
  const recheck = useRef(onRecheck);
  recheck.current = onRecheck;
  const kick = match.kickoff ? match.kickoff.getTime() : 0;

  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(zoom, { toValue: 1.15, duration: 8000, useNativeDriver: true }),
      Animated.timing(zoom, { toValue: 1, duration: 8000, useNativeDriver: true }),
    ]));
    anim.start();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => {
      if (Date.now() > kick - 15 * 60000) recheck.current();
    }, 60000);
    return () => { anim.stop(); clearInterval(tick); clearInterval(poll); };
  }, [kick]);

  const left = Math.max(0, Math.floor((kick - now) / 1000));
  const two = (n) => String(n).padStart(2, "0");
  const days = Math.floor(left / 86400);
  const clock = `${days ? days + "d " : ""}${two(Math.floor(left / 3600) % 24)}:${two(Math.floor(left / 60) % 60)}:${two(left % 60)}`;

  return (
    <View style={s.root}>
      {!!match.image && <Animated.Image source={{ uri: match.image }} blurRadius={2} style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]} />}
      <View style={[StyleSheet.absoluteFill, s.shade]} />
      <Text style={s.small}>{match.league}</Text>
      <Text style={s.title}>{match.home}{"\nvs\n"}{match.away}</Text>
      <Text style={s.small}>{left ? "Match not yet started" : "Waiting for the stream"}</Text>
      {left > 0 && <Text style={s.clock}>{clock}</Text>}
      <Text style={s.small}>{match.time}</Text>
      {checking && <ActivityIndicator color="#fff" style={{ marginTop: 14 }} />}
      <TouchableOpacity style={s.button} onPress={onList}><Text style={s.buttonText}>See all matches</Text></TouchableOpacity>
      <TouchableOpacity style={{ padding: 14 }} onPress={onBack}><Text style={s.small}>Back</Text></TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 20, backgroundColor: "#080808", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: 24 },
  shade: { backgroundColor: "rgba(0,0,0,0.72)" },
  title: { color: "#fff", fontSize: 24, fontWeight: "900", textAlign: "center", marginVertical: 16 },
  small: { color: "#ccc", fontSize: 13, marginTop: 4 },
  clock: { color: "#fff", fontSize: 40, fontWeight: "900", marginVertical: 8 },
  button: { marginTop: 24, backgroundColor: "#FF6B6B", paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  buttonText: { color: "#111", fontWeight: "800" },
});
