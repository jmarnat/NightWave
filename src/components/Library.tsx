import { useMemo } from 'react';
import { groupLibrary } from '../library';
import { currentTrack, useStore } from '../store';

export function Library() {
  const tracks = useStore((s) => s.tracks);
  const selectedArtist = useStore((s) => s.selectedArtist);
  const selectedAlbum = useStore((s) => s.selectedAlbum);
  const selectArtist = useStore((s) => s.selectArtist);
  const selectAlbum = useStore((s) => s.selectAlbum);
  const playQueue = useStore((s) => s.playQueue);
  const connected = useStore((s) => s.connected);
  const loading = useStore((s) => s.loading);
  const playing = useStore(currentTrack);

  // Grouping is O(n) but re-runs only when the track list changes.
  const artists = useMemo(() => groupLibrary(tracks), [tracks]);

  const artist = artists.find((a) => a.artist === selectedArtist);
  const albums = artist?.albums ?? [];
  const album = albums.find((a) => a.album === selectedAlbum);
  const songs = album?.tracks ?? [];

  const placeholder = loading
    ? 'SCANNING...'
    : connected
      ? 'NO TRACKS FOUND'
      : 'NO SOURCE CONNECTED';

  return (
    <main className="library">
      <section className="column">
        <h2 className="column-title">Artists</h2>
        <div className="column-scroll">
          {artists.length === 0 && <p className="empty">{placeholder}</p>}
          {artists.map((a) => (
            <button
              key={a.artist}
              className="row"
              aria-selected={a.artist === selectedArtist}
              onClick={() => selectArtist(a.artist)}
            >
              {a.artist}
            </button>
          ))}
        </div>
      </section>

      <section className="column">
        <h2 className="column-title">Albums</h2>
        <div className="column-scroll">
          {!artist && <p className="empty">SELECT AN ARTIST</p>}
          {albums.map((a) => (
            <button
              key={a.album}
              className="row"
              aria-selected={a.album === selectedAlbum}
              onClick={() => selectAlbum(a.album)}
            >
              {a.album}
            </button>
          ))}
        </div>
      </section>

      <section className="column">
        <h2 className="column-title">Tracks</h2>
        <div className="column-scroll">
          {!album && <p className="empty">SELECT AN ALBUM</p>}
          {songs.map((track, index) => (
            <button
              key={track.id}
              className={`row${playing?.id === track.id ? ' playing' : ''}`}
              aria-selected={playing?.id === track.id}
              onDoubleClick={() => void playQueue(songs, index)}
              onClick={() => void playQueue(songs, index)}
            >
              <span className="row-no">
                {(track.discNo ? String(track.discNo) + "-" : '') + (track.trackNo ? String(track.trackNo).padStart(2, '0') : '--')}
              </span>
              <span>{track.title}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}