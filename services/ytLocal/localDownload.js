// Drop-in for FileSystem.createDownloadResumable. Chunked for on-device
// YouTube URLs (fast, refreshes the link if it goes bad), plain legacy
// download for everything else.
import * as FileSystem from "expo-file-system/legacy";
import { downloadChunked } from "./chunked";
import { localSizeFor, videoIdFor } from "./resolver";
import { getAudioUrlLocal } from "./extract";

function toast(msg) {
  try { require("react-native").ToastAndroid.show(msg, 1); } catch (e) {}
}

export function createDownload(url, localUri, options, onProgress, resumeData) {
  const size = localSizeFor(url);
  if (!size) {
    return FileSystem.createDownloadResumable(url, localUri, options || {}, onProgress, resumeData);
  }

  let pos = 0;
  let stop = false;
  let file = null;
  let legacy = null;

  function report(written) {
    if (onProgress) onProgress({ totalBytesWritten: written, totalBytesExpectedToWrite: size });
  }

  async function runChunked() {
    const fs = require("expo-file-system");
    if (!file) file = new fs.File(localUri);
    if (pos === 0) file.create({ overwrite: true });
    const handle = file.open(fs.FileMode.ReadWrite);
    if (pos > 0) handle.offset = pos;
    let ok = false;
    try {
      pos = await downloadChunked(
        url,
        size,
        function (bytes) { return handle.writeBytes(bytes); },
        function (p) { report(Math.round(p * size)); },
        {
          start: pos,
          shouldStop: function () { return stop; },
          refreshUrl: async function () {
            const vid = videoIdFor(url);
            if (!vid) throw new Error("no video id");
            const r = await getAudioUrlLocal(vid);
            if (r.size !== size) throw new Error("size changed");
            toast("ytLocal: link refreshed");
            return r.url;
          },
        }
      );
      ok = true;
    } finally {
      handle.close();
      if (!ok) {
        try { file.delete(); } catch (e) {}
        pos = 0;
      }
    }
    if (pos >= size) return { uri: localUri, status: 200, headers: {} };
    return null; // paused
  }

  async function run() {
    stop = false;
    try {
      return await runChunked();
    } catch (e) {
      toast("ytLocal failed, using server");
      let fallbackUrl = url;
      const vid = videoIdFor(url);
      if (vid) {
        try {
          const s = await require("../urlFetchClient").lightningExtractServer(
            "https://www.youtube.com/watch?v=" + vid, "audio", "medium"
          );
          if (s && s.stream_url) fallbackUrl = s.stream_url;
        } catch (e2) {}
      }
      legacy = FileSystem.createDownloadResumable(fallbackUrl, localUri, options || {}, onProgress);
      return legacy.downloadAsync();
    }
  }

  return {
    downloadAsync: run,
    pauseAsync: async function () {
      stop = true;
      if (legacy) await legacy.pauseAsync().catch(function () {});
    },
    resumeAsync: function () {
      return legacy ? legacy.resumeAsync() : run();
    },
  };
}
