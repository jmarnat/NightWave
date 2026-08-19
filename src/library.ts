import type { Track } from './sources/types';

export type AlbumGroup = { album: string; tracks: Track[] };
export type ArtistGroup = { artist: string; albums: AlbumGroup[] };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function byName(a: string, b: string): number {
  return collator.compare(a, b);
}

/** Groups a flat track list into Artist > Album > Track, sorted throughout. */
export function groupLibrary(tracks: Track[]): ArtistGroup[] {
  const artists = new Map<string, Map<string, Track[]>>();

  for (const track of tracks) {
    let albums = artists.get(track.artist);
    if (!albums) {
      albums = new Map();
      artists.set(track.artist, albums);
    }
    const list = albums.get(track.album);
    if (list) list.push(track);
    else albums.set(track.album, [track]);
  }

  return [...artists.entries()]
    .sort(([a], [b]) => byName(a, b))
    .map(([artist, albums]) => ({
      artist,
      albums: [...albums.entries()]
        .sort(([a], [b]) => byName(a, b))
        .map(([album, list]) => ({
          album,
          // tracks: list
          tracks: [...list].sort(
            (x, y) =>
              (x.discNo ?? Number.MAX_SAFE_INTEGER) - (y.discNo ?? Number.MAX_SAFE_INTEGER) ||
              (x.trackNo ?? Number.MAX_SAFE_INTEGER) - (y.trackNo ?? Number.MAX_SAFE_INTEGER) ||
              byName(x.title, y.title),
          ),
        })),
    }));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}