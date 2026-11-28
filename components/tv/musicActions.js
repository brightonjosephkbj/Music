import { musicStreamThroth } from '../../modules/throth-media';
import { pickMusicFormat } from '../../utils/throthClean';

// Resolve a stream right before playing (links expire) and return a track
// object in the shape App.js playTrack() / usePlaybackEngine expect.
export async function resolveMusicTrack(item) {
  const res = await musicStreamThroth(item.url);
  const fmt = pickMusicFormat(res);
  if (!fmt) throw new Error("This track is protected and can't be played in the app. Try another version of the song.");
  return {
    provider: 'throth',
    id: item.url,
    type: 'audio',
    title: item.title,
    artist: item.creator,
    artwork: item.artwork_url,
    duration: item.duration_ms ? Math.round(item.duration_ms / 1000) : 0,
    stream_url: fmt.direct_url,
  };
}

// TODO(nativeMusicDownload): plug the native music download in here when it
// ships. Resolve a fresh link with musicStreamThroth(track.url) first, then
// follow the same DownloadsContext flow as MovieDetailScreen's download.
// The Download button in MusicRow is disabled until this is implemented.
export async function downloadMusicThroth(track) {
  throw new Error('Music download is not available yet');
}
