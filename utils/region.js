import { NativeModules, Platform } from 'react-native';
import * as Location from 'expo-location';

// Timezone -> country (last-resort fallback)
const TZ = {
  'Africa/Kampala': 'UG', 'Africa/Nairobi': 'KE', 'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kigali': 'RW', 'Africa/Lagos': 'NG', 'Africa/Accra': 'GH',
  'Africa/Johannesburg': 'ZA', 'Africa/Cairo': 'EG', 'Europe/London': 'GB',
  'America/New_York': 'US', 'America/Los_Angeles': 'US', 'Asia/Kolkata': 'IN',
};

let cached = null;

const withTimeout = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

// 1) expo-location, only if permission is ALREADY granted (no new prompt)
async function fromGPS() {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos =
      (await Location.getLastKnownPositionAsync()) ||
      (await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }), 5000));
    if (!pos) return null;
    const res = await withTimeout(
      Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      }), 5000);
    const code = res && res[0] && res[0].isoCountryCode;
    return code ? String(code).toUpperCase() : null;
  } catch (e) { return null; }
}

// 2) IP lookup
async function fromIP() {
  try {
    const res = await withTimeout(fetch('https://ipwho.is/'), 3000);
    const j = await res.json();
    return j && j.country_code ? String(j.country_code).toUpperCase() : null;
  } catch (e) { return null; }
}

// 3) Core RN locale, e.g. en_UG
function fromLocale() {
  try {
    const id = Platform.OS === 'android'
      ? NativeModules.I18nManager?.localeIdentifier
      : NativeModules.SettingsManager?.settings?.AppleLocale;
    const m = id && id.match(/[_-]([A-Za-z]{2})$/);
    return m ? m[1].toUpperCase() : null;
  } catch (e) { return null; }
}

// 4) Timezone
function fromTimezone() {
  try {
    return TZ[Intl.DateTimeFormat().resolvedOptions().timeZone] || null;
  } catch (e) { return null; }
}

export async function getRegion() {
  if (cached) return cached;
  cached = (await fromGPS()) || (await fromIP()) || fromLocale() || fromTimezone() || 'US';
  return cached;
}
