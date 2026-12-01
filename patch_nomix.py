p = 'services/spotifyChain.js'
s = open(p).read()
assert 'HARD_LENGTH' not in s, "already patched"

# 1) stronger bad-words list
old = 'const BAD_WORDS = /\\b(cover|karaoke|instrumental|type beat|slowed|sped up|8d|nightcore|reverb|remix contest)\\b/i;'
assert s.count(old) == 1, "NO MATCH: BAD_WORDS"
s = s.replace(old, '''const BAD_WORDS = /\\b(cover|karaoke|instrumental|type beat|slowed|sped up|8d|nightcore|reverb|remix contest|mixtape|megamix|mega mix|non[- ]?stop|dj set|live set|full album|podcast|compilation|playlist|jukebox|hour|hours|hrs|session|vol\\.? ?\\d+)\\b/i;
const HARD_LENGTH = true; // reject by length, not just score''')

# 2) hard length filter, applied before scoring
old = '    .filter((c) => c.url && (c.duration || 0) >= MIN_SECONDS)'
assert s.count(old) == 1, "NO MATCH: duration filter"
s = s.replace(old, '''    .filter((c) => c.url && (c.duration || 0) >= MIN_SECONDS)
    .filter((c) => {
      const d = c.duration || 0;
      if (want > 0) {
        const hi = Math.max(want * 1.5, want + 45);
        if (d > hi || d < want * 0.6) return false;
      }
      return d <= Math.max(600, want * 1.5); // never over 10 min unless the song itself is
    })''')

open(p, 'w').write(s)
print("patched")
