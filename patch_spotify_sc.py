import re
p = 'screens/PasteUrlScreen.js'
s = open(p).read()
assert 'downloadTrackFromSoundCloud' not in s, "already patched"

# 1) imports (added at the very top)
s = ('import { Alert as SpotifyAlert } from "react-native";\n'
     'import { downloadTrackFromSoundCloud, runPool } from "../services/spotifyChain";\n') + s

# 2) replace the per-song YouTube loop
start_pat = re.compile(r'for \(let i = 0; i < tracksToRun\.length; i\+\+\) \{')
m = start_pat.search(s)
assert m, "NO MATCH: for loop in runSpotifyBatch"
start = m.start()
end = s.index('setSpotifyBatchRunning(false);', start)

new = '''const SPOTIFY_CONCURRENCY = 2; // set to 1 for one by one
    let doneCount = 0;
    const failedSongs = [];
    let lock = Promise.resolve();
    const withLock = (fn) => { const run = lock.then(fn, fn); lock = run.catch(() => {}); return run; };

    await runPool(tracksToRun, SPOTIFY_CONCURRENCY, async (track) => {
      const dlKey = `spotify_${playlistId}_${track._key}`;
      startDownload(dlKey, { title: `${track.artist} - ${track.title}` });
      try {
        const r = await downloadTrackFromSoundCloud(track);
        if (isCancelled(dlKey)) return;
        const entry = {
          id: dlKey,
          type: "audio",
          title: track.title,
          artist: track.artist,
          artwork: track.album_art || spotifyPlaylist.art,
          localUri: r.localUri,
          duration: r.duration || Math.round((track.duration_ms || 0) / 1000),
          source: "spotify",
          source_url: r.source_url || null,
          spotifyId: track.spotify_id || null,
          addedAt: Date.now(),
        };
        await withLock(async () => {
          const all = await getDownloads();
          await saveDownloads([...all, entry]);
          await addTrackToPlaylist(playlistId, dlKey);
        });
        setSpotifyPlaylist((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tracks: prev.tracks.map((t) => (t._key === track._key ? { ...t, downloaded: true, selected: false } : t)),
          };
        });
      } catch (err) {
        failedSongs.push(`${track.artist} - ${track.title}`);
        console.warn(`Spotify track failed for "${track.title}":`, err && err.message);
      } finally {
        doneCount += 1;
        setSpotifyBatchProgress({ current: doneCount, total: tracksToRun.length });
        finishDownload(dlKey);
      }
    });

    if (failedSongs.length > 0) {
      SpotifyAlert.alert(
        `${failedSongs.length} song(s) not found`,
        failedSongs.slice(0, 12).join("\\n") + (failedSongs.length > 12 ? "\\n..." : "") +
          "\\n\\nThey stay selected, press Download to retry.",
      );
    }
    '''
s = s[:start] + new + s[end:]
open(p, 'w').write(s)
print("patched")
