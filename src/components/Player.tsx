import { useEffect } from 'react';
import { formatTime } from '../library';
import { currentTrack, getAudio, useStore } from '../store';

export function Player() {
  const isPlaying = useStore((s) => s.isPlaying);
  const buffering = useStore((s) => s.buffering);
  const position = useStore((s) => s.position);
  const duration = useStore((s) => s.duration);
  const queueIndex = useStore((s) => s.queueIndex);
  const queueLength = useStore((s) => s.queue.length);
  const track = useStore(currentTrack);

  const togglePlay = useStore((s) => s.togglePlay);
  const next = useStore((s) => s.next);
  const previous = useStore((s) => s.previous);
  const seek = useStore((s) => s.seek);

  // Bridge the shared <audio> element's events into the store.
  useEffect(() => {
    const el = getAudio();
    const tick = useStore.getState()._tick;

    const onTime = () => tick(el.currentTime, el.duration);
    const onEnded = () => void useStore.getState().next();
    const onPlay = () => useStore.setState({ isPlaying: true });
    const onPause = () => useStore.setState({ isPlaying: false });

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('durationchange', onTime);
    el.addEventListener('ended', onEnded);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);

    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('durationchange', onTime);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
    };
  }, []);

  // Space toggles playback unless the user is typing or focused on a control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  const hasTrack = Boolean(track);
  const seekMax = Number.isFinite(duration) && duration > 0 ? duration : 0;

  return (
    <footer className="player">
      <div className="now-playing">
        {track ? (
          <>
            <span className="np-title">{track.title}</span>
            <span className="np-artist">/ {track.artist}</span>
            <span className="np-tag">
              {buffering ? 'LOADING' : track.sourceId === 'gdrive' ? 'DRIVE' : 'LOCAL'}
            </span>
          </>
        ) : (
          <span className="np-artist">NO TRACK LOADED</span>
        )}
      </div>

      <div className="transport">
        <div className="transport-btns">
          <button
            className="btn icon-btn"
            onClick={() => void previous()}
            disabled={!hasTrack}
            aria-label="Previous track"
          >
            &#9198;
          </button>
          <button
            className="btn icon-btn primary"
            onClick={togglePlay}
            disabled={!hasTrack}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? '\u23F8' : '\u25B6'}
          </button>
          <button
            className="btn icon-btn"
            onClick={() => void next()}
            disabled={!hasTrack || queueIndex + 1 >= queueLength}
            aria-label="Next track"
          >
            &#9197;
          </button>
        </div>

        <span className="time">
          <span className="cur">{formatTime(position)}</span> / {formatTime(duration)}
        </span>

        <input
          className="seek"
          type="range"
          min={0}
          max={seekMax}
          step={0.5}
          value={Math.min(position, seekMax)}
          disabled={!hasTrack || seekMax === 0}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
        />
      </div>
    </footer>
  );
}