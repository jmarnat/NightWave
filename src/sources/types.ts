export type SourceId = 'local' | 'gdrive';

export type Track = {
  /** Stable, unique across sources: `${sourceId}:${nativeId}` */
  id: string;
  sourceId: SourceId;
  /** Source-native identifier (Drive file id, or relative path for local). */
  nativeId: string;
  title: string;
  artist: string;
  album: string;
  discNo?: number;
  trackNo?: number;
};

export interface MusicSource {
  readonly id: SourceId;
  readonly label: string;
  /** True when listTracks() can be called without further user interaction. */
  isReady(): Promise<boolean>;
  /** Triggers OAuth / folder picker. Must be called from a user gesture. */
  connect(): Promise<void>;
  /** Forget credentials or folder handle. */
  disconnect(): Promise<void>;
  listTracks(): Promise<Track[]>;
  /**
   * Returns an object URL for the track. Caller owns the URL and must call
   * releasePlayableUrl() when done to avoid leaking blobs.
   */
  getPlayableUrl(track: Track): Promise<string>;
  releasePlayableUrl(url: string): void;
}