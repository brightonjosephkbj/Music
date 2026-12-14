import { Platform } from 'react-native';

const c = (Platform.constants || {});
const maker = String(c.Manufacturer || c.Brand || '').toLowerCase();

// Fire OS has no Google Play Services (no FCM, Cast, or fused location)
export const IS_FIRE_OS = Platform.OS === 'android' && maker.includes('amazon');
export const HAS_GMS = !IS_FIRE_OS;
