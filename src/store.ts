import { create } from 'zustand';
import { GDriveSource } from './sources/gdriveSource';
import { LocalSource } from './sources/localSource';
import type { MusicSource, SourceId, Track } from './sources/types';

const sources: Record<SourceId, MusicSource> = {
  local: new LocalSource(),
  gdrive: new GDriveSource(),
};

/** Single shared audio element -- created lazily so SSR/tests do not break. */
let audio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let currentUrlSource: SourceId | null = null;

export function getAudio(): HTMLAudioElement {
  if (!audio) audio = new Audio();
  return audio;
}

function releaseCurrentUrl(): void {
  if (currentUrl && currentUrlSource) {
    sources[currentUrlSource].releasePlayableUrl(currentUrl);
  }
  currentUrl = null;
  currentUrlSource = null;
}

type State = {
  sourceId: SourceId;
  connected: boolean;
  loading: boolean;
  error: string | null;

  tracks: Track[];
  selectedArtist: string | null;
  selectedAlbum: string | null;

  /** Tracks queued for playback, in order. */
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  /** True while the next track's bytes are being fetched. */
  buffering: boolean;
  position: number;
  duration: number;
};

type Actions = {
  setSource: (id: SourceId) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refresh: () => Promise<void>;
  selectArtist: (artist: string) => void;
  selectAlbum: (album: string) => void;
  playQueue: (queue: Track[], index: number) => Promise<void>;
  togglePlay: () => void;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seek: (seconds: number) => void;
  clearError: () => void;
  _tick: (position: number, duration: number) => void;
};

const message = (err: unknown): string =>
  err instanceof Error ? err.message : 'Unexpected error';

export const useStore = create<State & Actions>((set, get) => ({
  sourceId: 'local',
  connected: false,
  loading: false,
  error: null,
  tracks: [],
  selectedArtist: null,
  selectedAlbum: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  buffering: false,
  position: 0,
  duration: 0,

  clearError: () => set({ error: null }),

  setSource: async (id) => {
    if (get().sourceId === id) return;
    getAudio().pause();
    releaseCurrentUrl();
    set({
      sourceId: id,
      tracks: [],
      selectedArtist: null,
      selectedAlbum: null,
      queue: [],
      queueIndex: -1,
      isPlaying: false,
      position: 0,
      duration: 0,
      error: null,
      connected: false,
    });

    // Silently reuse an existing session/folder permission when possible.
    if (await sources[id].isReady()) {
      set({ connected: true });
      await get().refresh();
    }
  },

  connect: async () => {
    set({ loading: true, error: null });
    try {
      await sources[get().sourceId].connect();
      set({ connected: true, loading: false });
      await get().refresh();
    } catch (err) {
      set({ error: message(err), loading: false, connected: false });
    }
  },

  disconnect: async () => {
    getAudio().pause();
    releaseCurrentUrl();
    try {
      await sources[get().sourceId].disconnect();
    } finally {
      set({
        connected: false,
        tracks: [],
        selectedArtist: null,
        selectedAlbum: null,
        queue: [],
        queueIndex: -1,
        isPlaying: false,
        position: 0,
        duration: 0,
      });
    }
  },

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const tracks = await sources[get().sourceId].listTracks();
      set({ tracks, loading: false });
    } catch (err) {
      set({ error: message(err), loading: false });
    }
  },

  selectArtist: (artist) =>
    set({
      selectedArtist: artist,
      selectedAlbum: null,
    }),

  selectAlbum: (album) => set({ selectedAlbum: album }),

  playQueue: async (queue, index) => {
    const track = queue[index];
    if (!track) return;

    set({ queue, queueIndex: index, buffering: true, error: null, position: 0, duration: 0 });

    const el = getAudio();
    el.pause();
    releaseCurrentUrl();

    try {
      const url = await sources[track.sourceId].getPlayableUrl(track);

      // A newer play request may have landed while bytes were downloading.
      const state = get();
      if (state.queueIndex !== index || state.queue[index]?.id !== track.id) {
        sources[track.sourceId].releasePlayableUrl(url);
        return;
      }

      currentUrl = url;
      currentUrlSource = track.sourceId;
      el.src = url;
      await el.play();
      set({ isPlaying: true, buffering: false });
    } catch (err) {
      set({ error: message(err), buffering: false, isPlaying: false });
    }
  },

  togglePlay: () => {
    const el = getAudio();
    const { isPlaying, queueIndex } = get();
    if (queueIndex < 0) return;

    if (isPlaying) {
      el.pause();
      set({ isPlaying: false });
    } else {
      void el.play().then(
        () => set({ isPlaying: true }),
        (err: unknown) => set({ error: message(err) }),
      );
    }
  },

  next: async () => {
    const { queue, queueIndex } = get();
    if (queueIndex + 1 < queue.length) {
      await get().playQueue(queue, queueIndex + 1);
    } else {
      getAudio().pause();
      set({ isPlaying: false });
    }
  },

  previous: async () => {
    const { queue, queueIndex, position } = get();
    // Mirror the usual convention: restart the track unless we just started it.
    if (position > 3) {
      getAudio().currentTime = 0;
      return;
    }
    if (queueIndex > 0) await get().playQueue(queue, queueIndex - 1);
    else getAudio().currentTime = 0;
  },

  seek: (seconds) => {
    const el = getAudio();
    if (Number.isFinite(el.duration)) {
      el.currentTime = Math.max(0, Math.min(seconds, el.duration));
    }
  },

  _tick: (position, duration) => set({ position, duration }),
}));

export const currentTrack = (state: State): Track | null =>
  state.queue[state.queueIndex] ?? null;

export const localSupported = LocalSource.isSupported();
export const driveConfigured = GDriveSource.isConfigured();