import * as SecureStore from 'expo-secure-store';

let AsyncStorage = null;
try { AsyncStorage = require('@react-native-async-storage/async-storage').default; } catch (e) {}

const STORAGE_KEY = 'obsidian_equalizer_settings';
const CUSTOM_KEY = 'obsidian_equalizer_custom_presets';
const MAX_CUSTOM = 8;
const listeners = new Set();

export const EQUALIZER_PRESETS = {
  Normal: { enabled: true, levels: [0, 0, 0, 0, 0], bass: 0 },
  Rock: { enabled: true, levels: [500, 250, -100, 300, 500], bass: 350 },
  Pop: { enabled: true, levels: [-100, 200, 400, 200, -100], bass: 200 },
  Jazz: { enabled: true, levels: [300, 200, -100, 200, 350], bass: 150 },
  Classical: { enabled: true, levels: [350, 200, -100, 200, 350], bass: 0 },
  'Bass Booster': { enabled: true, levels: [600, 400, 0, 0, 0], bass: 500 },
  'Hip-hop': { enabled: true, levels: [500, 350, -100, 150, 300], bass: 400 },
  Dance: { enabled: true, levels: [450, 300, 0, 250, 350], bass: 350 },
  Electronic: { enabled: true, levels: [450, 250, -150, 250, 450], bass: 300 },
  Vocal: { enabled: true, levels: [-250, -100, 300, 400, 100], bass: 0 },
  'Treble Boost': { enabled: true, levels: [0, 0, 0, 400, 650], bass: 0 },
};

function normalize(settings = {}) {
  const levels = Array.isArray(settings.levels) ? settings.levels : [0, 0, 0, 0, 0];

  return {
    enabled: Boolean(settings.enabled),
    levels: Array.from({ length: 5 }, (_, i) =>
      Math.max(-1500, Math.min(1500, Math.round(Number(levels[i]) || 0)))
    ),
    bass: Math.max(0, Math.min(1000, Math.round(Number(settings.bass) || 0))),
  };
}

function notify(settings) {
  listeners.forEach(listener => {
    try { listener(settings); } catch (error) {
      console.warn('Equalizer listener failed:', error);
    }
  });
}

export function subscribeEqualizerSettings(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function saveEqualizerSettings(settings) {
  const safe = normalize(settings);
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(safe));
  notify(safe);
  return safe;
}

export async function loadEqualizerSettings() {
  try {
    const stored = await SecureStore.getItemAsync(STORAGE_KEY);
    return normalize(stored ? JSON.parse(stored) : EQUALIZER_PRESETS.Normal);
  } catch (error) {
    console.warn('Obsidian equalizer settings could not be loaded:', error);
    return EQUALIZER_PRESETS.Normal;
  }
}

export async function applyEqualizerPreset(name) {
  const preset = EQUALIZER_PRESETS[name];
  if (!preset) throw new Error(`Unknown equalizer preset: ${name}`);
  return saveEqualizerSettings(preset);
}

export async function loadCustomPresets() {
  if (!AsyncStorage) return {};
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const out = {};
    Object.keys(parsed).forEach(k => {
      out[k] = { ...normalize(parsed[k]), enabled: true };
    });
    return out;
  } catch (e) {
    return {};
  }
}

export async function saveCustomPreset(settings) {
  if (!AsyncStorage) return null;
  const all = await loadCustomPresets();
  if (Object.keys(all).length >= MAX_CUSTOM) return null;
  let n = 1;
  while (all['Custom ' + n]) n++;
  const name = 'Custom ' + n;
  all[name] = { ...normalize(settings), enabled: true };
  await AsyncStorage.setItem(CUSTOM_KEY, JSON.stringify(all));
  return { name, presets: all };
}

export async function deleteCustomPreset(name) {
  const all = await loadCustomPresets();
  delete all[name];
  if (AsyncStorage) {
    try { await AsyncStorage.setItem(CUSTOM_KEY, JSON.stringify(all)); } catch (e) {}
  }
  return all;
}
