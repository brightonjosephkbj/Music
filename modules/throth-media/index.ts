import { requireNativeModule } from 'expo-modules-core';

const ThrothMedia = requireNativeModule('ThrothMedia');

export async function searchThroth(query: string): Promise<any> {
  const jsonStr = await ThrothMedia.search(query);
  return JSON.parse(jsonStr);
}
