// Chunked downloader. Platform-neutral: caller supplies write(Uint8Array).
// opts: { chunk, start, shouldStop, refreshUrl }
// refreshUrl() should return a fresh url; it is used when a chunk keeps failing
// (expired link, IP change), and the download continues from the same position.
export async function downloadChunked(url, totalSize, write, onProgress, opts) {
  const o = opts || {};
  const chunk = o.chunk || 1024 * 1024;
  let pos = o.start || 0;
  let refreshes = 0;
  while (pos < totalSize) {
    if (o.shouldStop && o.shouldStop()) return pos;
    const end = Math.min(pos + chunk, totalSize) - 1;
    const want = end - pos + 1;
    let data = null;
    let lastErr = null;
    for (let attempt = 0; attempt < 3 && !data; attempt++) {
      try {
        const res = await fetch(url, { headers: { Range: "bytes=" + pos + "-" + end } });
        if (res.status !== 206) throw new Error("chunk http " + res.status + " at " + pos);
        const buf = new Uint8Array(await res.arrayBuffer());
        if (buf.length !== want) throw new Error("short chunk " + buf.length + "/" + want);
        data = buf;
      } catch (e) {
        lastErr = e;
      }
    }
    if (!data) {
      if (o.refreshUrl && refreshes < 3) {
        refreshes++;
        try { url = await o.refreshUrl(lastErr); } catch (e) { throw lastErr; }
        continue;
      }
      throw lastErr || new Error("chunk failed");
    }
    await write(data);
    pos += data.length;
    if (onProgress) onProgress(pos / totalSize);
  }
  return pos;
}
