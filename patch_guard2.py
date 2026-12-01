import re

# ---------- A: urlFetchClient.js ----------
p = 'services/urlFetchClient.js'
s = open(p).read()

# call site must exist (from the earlier probe patch or the original)
if 'await probeStream(r.stream_url)' not in s:
    old = 'if (r && r.stream_url) return r;'
    assert s.count(old) == 1, "NO MATCH: lightningExtract return line"
    s = s.replace(old, '''if (r && r.stream_url) {
        if (await probeStream(r.stream_url)) return r;
        console.warn("yt url failed probe, using server");
      }''')

# drop any older helpers (they were appended at the end of the file)
for marker in ['\nasync function probeStream(url) {', '\n// Looks at the first bytes of a media file']:
    if marker in s:
        s = s.split(marker)[0]

s = s.rstrip() + '''

// Looks at the first bytes of a media file and says if it is real audio/video.
function looksLikeMedia(b) {
  if (!b || b.length < 8) return false;
  const t4 = String.fromCharCode(b[4], b[5], b[6], b[7]);
  if (t4 === "ftyp" || t4 === "styp") return true;                    // mp4 / m4a
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return true; // webm
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;  // mp3 ID3
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return true;          // mp3 frame
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67) return true;  // ogg
  return false;
}

// Fetch only the first 1 KB of the stream and check it is really media.
async function probeStream(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    let u = url;
    if (/[?&]range=/.test(u)) u = u.replace(/([?&])range=[^&]*/, "$1range=0-1023");
    else u += (u.indexOf("?") < 0 ? "?" : "&") + "range=0-1023";
    const r = await fetch(u, { signal: c.signal });
    if (r.status !== 200 && r.status !== 206) {
      console.warn("yt probe status", r.status);
      return false;
    }
    const b = new Uint8Array(await r.arrayBuffer());
    const ok = looksLikeMedia(b);
    console.log("yt probe ok:", ok);
    return ok;
  } catch (e) {
    console.warn("yt probe error", e && e.message);
    return false;
  } finally {
    clearTimeout(t);
  }
}
'''
open(p, 'w').write(s)
print('A done')

# ---------- B: mediaConvert.js ----------
p = 'services/mediaConvert.js'
s = open(p).read()
if 'assertPlayable' in s:
    print('B already applied')
else:
    old = 'export async function finalizeDownload('
    assert s.count(old) == 1, "NO MATCH: finalizeDownload - run: grep -n finalizeDownload services/mediaConvert.js"
    s = s.replace(old, 'async function finalizeDownloadInner(')
    s = "import * as FSG from 'expo-file-system/legacy';\n" + s
    s = s.rstrip() + '''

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
    throw new Error("Download failed: empty file");
  }
  const b64 = await FSG.readAsStringAsync(path, {
    encoding: FSG.EncodingType.Base64, position: 0, length: 12,
  });
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!mediaMagicOk(bytes)) {
    await FSG.deleteAsync(path, { idempotent: true }).catch(() => {});
    throw new Error("Download failed: server did not return media");
  }
}

export async function finalizeDownload(path, mode) {
  await assertPlayable(path);
  return finalizeDownloadInner(path, mode);
}
'''
    open(p, 'w').write(s)
    print('B done')
