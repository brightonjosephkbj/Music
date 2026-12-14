import { Platform } from 'react-native';

// Fire OS (Fire tablets / Fire TV) has no Google Play Services.
export const isFireOS =
  Platform.OS === 'android' &&
  String(Platform.constants?.Manufacturer || '').toLowerCase() === 'amazon';
