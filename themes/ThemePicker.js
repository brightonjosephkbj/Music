import React from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useTheme } from "./ThemeContext";

export default function ThemePicker({ visible, onClose }) {
  const { themeId, setThemeId, themes, order } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={s.sheet} onStartShouldSetResponder={() => true}>
          <Text style={s.title}>Player theme</Text>
          {order.map((id) => {
            const t = themes[id];
            const on = id === themeId;
            return (
              <TouchableOpacity key={id} style={[s.row, on && s.rowOn]} onPress={() => { setThemeId(id); onClose(); }}>
                <View style={[s.swatch, { backgroundColor: t.bg }]}>
                  <View style={[s.dotA, { backgroundColor: t.accent }]} />
                  <View style={[s.dotB, { backgroundColor: t.waveTo }]} />
                </View>
                <Text style={s.name}>{t.name}</Text>
                {on && <Text style={s.check}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 24 },
  sheet: { backgroundColor: "#1c1c1e", borderRadius: 16, padding: 16 },
  title: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  rowOn: { backgroundColor: "rgba(255,255,255,0.08)" },
  swatch: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: "#444", flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 4, paddingBottom: 6 },
  dotA: { width: 10, height: 10, borderRadius: 5 },
  dotB: { width: 10, height: 10, borderRadius: 5 },
  name: { color: "#fff", fontSize: 16, marginLeft: 12, flex: 1 },
  check: { color: "#fff", fontSize: 18 },
});
