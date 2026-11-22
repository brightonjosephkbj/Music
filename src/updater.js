import { Platform } from 'react-native';
import * as Application from 'expo-application';
import * as IntentLauncher from 'expo-intent-launcher';
import * as FS from 'expo-file-system/legacy';

const REPO = 'brightonjosephkbj/Music';

export async function checkForUpdate() {
  if (Platform.OS !== 'android') return null;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
  if (!res.ok) return null;
  const rel = await res.json();
  const latest = parseInt(String(rel.tag_name).replace(/\D/g, ''), 10);
  const current = parseInt(Application.nativeBuildVersion, 10);
  const asset = (rel.assets || []).find((a) => a.name.endsWith('.apk'));
  if (!asset || !latest || latest <= current) return null;
  return {
    versionCode: latest,
    name: rel.name,
    notes: rel.body,
    url: asset.browser_download_url,
    size: asset.size || 0,
  };
}

export async function downloadAndInstall(url, onProgress, fallbackSize = 0) {
  const path = FS.cacheDirectory + 'update.apk';
  try { await FS.deleteAsync(path, { idempotent: true }); } catch (e) {}

  const dl = FS.createDownloadResumable(url, path, {}, (p) => {
    const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : fallbackSize;
    if (total > 0 && onProgress) {
      onProgress(Math.min(1, p.totalBytesWritten / total));
    }
  });

  const res = await dl.downloadAsync();
  if (!res || res.status !== 200) throw new Error('Download failed');
  if (onProgress) onProgress(1);

  const contentUri = await FS.getContentUriAsync(res.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1,
    type: 'application/vnd.android.package-archive',
  });
}
