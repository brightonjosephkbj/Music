import * as FSG from 'expo-file-system/legacy';
import * as FileSystem from "expo-file-system/legacy";

// Biggest file we convert on the phone. Anything larger is kept as it is
// (expo-video plays webm fine), so long videos never get stuck converting.
const MAX_CONVERT_BYTES = 50 * 1024 * 1024;

// Old APKs have no native module: loading it must never crash the app.
let native = null;
try {
  native = require("../modules/b24-media");
} catch (e) {
  native = null;
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Looks at the first bytes of the file to see what it really is.
async function sniff(uri) {
  const b64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
    position: 0,
    length: 12,
  });
  const b = b64ToBytes(b64);
  const tag = String.fromCharCode(b[4], b[5], b[6], b[7]);
  if (tag === "ftyp") return "mp4";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
  return "other";
}

// Set to false to keep downloaded audio in whatever format the server sent.
const AUDIO_TO_MP3 = true;
const AUDIO_MP3_KBPS = 192;

// m4a/aac -> mp3 with the Rust encoder. Returns the (possibly new) file uri.
// Never throws: on any problem the original file is kept.
async function finalizeAudio(localUri) {
  if (!AUDIO_TO_MP3 || !native || !native.audioToMp3) return localUri;
  const info = await FileSystem.getInfoAsync(localUri);
  if (!info.exists || !info.size) return localUri;

  const kind = await sniff(localUri);
  if (kind !== "mp4") return localUri; // only m4a/aac converts; mp3 and opus stay as they are

  const base = /\.(m4a|mp4|aac|webm|opus|ogg|mp3)$/i.test(localUri)
    ? localUri.replace(/\.[^./]+$/, "")
    : localUri;
  const outUri = base + ".mp3";
  const inPlace = outUri === localUri;
  const target = inPlace ? localUri + ".conv.mp3" : outUri;

  try {
    await FileSystem.deleteAsync(target, { idempotent: true });
    await native.audioToMp3(localUri, target, AUDIO_MP3_KBPS);
    const out = await FileSystem.getInfoAsync(target);
    if (out.exists && out.size > 0) {
      await FileSystem.deleteAsync(localUri, { idempotent: true });
      if (inPlace) { await FileSystem.moveAsync({ from: target, to: localUri }); return localUri; }
      return target;
    }
  } catch (e) {
    console.log("audio convert failed, keeping original:", e && e.message);
  }
  await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
  if (inPlace) {
    const m4a = base + ".m4a";
    try { await FileSystem.moveAsync({ from: localUri, to: m4a }); return m4a; } catch (e) {}
  }
  return localUri;
}

// Call right after a download finishes. Converts non-mp4 videos to mp4 in
// place (same file name). Never throws: on any problem the original file stays.
async function finalizeDownloadInner(localUri, mode) {
  try {
    if (mode === "audio") return await finalizeAudio(localUri);
    if (mode !== "video" || !native || !native.videoToMp4) return localUri;

    const info = await FileSystem.getInfoAsync(localUri);
    if (!info.exists || !info.size || info.size > MAX_CONVERT_BYTES) return localUri;

    const kind = await sniff(localUri);
    if (kind !== "webm") return localUri; // already mp4 (or unknown): leave it

    const tmp = localUri + ".conv.mp4";
    await FileSystem.deleteAsync(tmp, { idempotent: true });
    await native.videoToMp4(localUri, tmp);

    const out = await FileSystem.getInfoAsync(tmp);
    if (out.exists && out.size > 0) {
      await FileSystem.deleteAsync(localUri, { idempotent: true });
      await FileSystem.moveAsync({ from: tmp, to: localUri });
    } else {
      await FileSystem.deleteAsync(tmp, { idempotent: true });
    }
  } catch (e) {
    console.log("finalizeDownload failed, keeping original:", e && e.message);
  }
  return localUri;
}

function mediaMagicOk(b) {
  if (!b || b.length < 8) return false;
  const t4 = String.fromCharCode(b[4], b[5], b[6], b[7]);
  if (t4 === "ftyp" || t4 === "styp") return true;
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return true;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return true;
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67) return true;
  if (b[0] === 0x47) return true; // mpeg-ts
  return false;
}

async function assertPlayable(path) {
  const info = await FSG.getInfoAsync(path);
  if (!info.exists || !info.size || info.size < 2000) {
    await FSG.deleteAsync(path, { idempotent: true }).catch(() => {});
    throw new Error("Download failed: empty file (" + (info.size || 0) + " bytes)");
  }
  const b64 = await FSG.readAsStringAsync(path, {
    encoding: FSG.EncodingType.Base64, position: 0, length: 12,
  });
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!mediaMagicOk(bytes)) {
    await FSG.deleteAsync(path, { idempotent: true }).catch(() => {});
    let peek = "";
    try {
      const t = await FSG.readAsStringAsync(path, { encoding: FSG.EncodingType.UTF8, position: 0, length: 80 });
      peek = String(t).replace(/\s+/g, " ");
    } catch (e) {}
    throw new Error("Download failed: not media (" + info.size + " bytes) " + peek);
  }
}

export async function finalizeDownload(path, mode) {
  await assertPlayable(path);
  return finalizeDownloadInner(path, mode);
}
