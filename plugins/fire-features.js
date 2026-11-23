const { withAndroidManifest } = require('@expo/config-plugins');
const OPT = [
  'android.hardware.camera',
  'android.hardware.camera.autofocus',
  'android.hardware.location',
  'android.hardware.location.gps',
  'android.hardware.microphone',
  'android.hardware.screen.portrait',
];
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    m.$ = { ...m.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
    const keep = (m['uses-feature'] || []).filter(
      (f) => !OPT.includes(f.$['android:name'])
    );
    OPT.forEach((n) =>
      keep.push({
        $: { 'android:name': n, 'android:required': 'false', 'tools:node': 'replace' },
      })
    );
    m['uses-feature'] = keep;
    return c;
  });
