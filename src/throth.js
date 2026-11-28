import { requireNativeModule } from 'expo-modules-core';

const Throth = requireNativeModule('Throth');

export const extract = (movieUrl) => Throth.extract(movieUrl);
