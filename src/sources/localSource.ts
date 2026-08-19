import { clearRootHandle, loadRootHandle, saveRootHandle } from './idbHandle';
import { isAudioFile, trackFromPath } from './pathParse';
import type { MusicSource, Track } from './types';

/**
 * Local folder source backed by the File System Access API (Chromium-based
 * browsers). The directory handle is persisted in IndexedDB, but the browser
 * still requires a permission re-grant after a restart -- hence ensurePermission().
 */
export class LocalSource implements MusicSource {
  readonly id = 'local' as const;
  readonly label = 'LOCAL';

  private root?: FileSystemDirectoryHandle;
  /** Maps nativeId (relative path) -> file handle, filled during listTracks(). */
  private files = new Map<string, FileSystemFileHandle>();

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  async isReady(): Promise<boolean> {
    const handle = this.root ?? (await loadRootHandle());
    if (!handle) return false;
    this.root = handle;
    const permission = await handle.queryPermission({ mode: 'read' });
    return permission === 'granted';
  }

  async connect(): Promise<void> {
    // Reuse a stored handle if we only need a permission prompt.
    const stored = this.root ?? (await loadRootHandle());
    if (stored && (await stored.requestPermission({ mode: 'read' })) === 'granted') {
      this.root = stored;
      return;
    }

    const handle = await window.showDirectoryPicker({ id: 'nightwave-music', mode: 'read' });
    this.root = handle;
    await saveRootHandle(handle);
  }

  async disconnect(): Promise<void> {
    this.root = undefined;
    this.files.clear();
    await clearRootHandle();
  }

  async listTracks(): Promise<Track[]> {
    if (!this.root) throw new Error('Local folder not connected');
    this.files.clear();
    const tracks: Track[] = [];
    await this.walk(this.root, [], tracks);
    return tracks;
  }

  private async walk(
    dir: FileSystemDirectoryHandle,
    segments: string[],
    out: Track[],
  ): Promise<void> {
    for await (const entry of dir.values()) {
      const nextSegments = [...segments, entry.name];
      if (entry.kind === 'directory') {
        await this.walk(entry, nextSegments, out);
      } else if (isAudioFile(entry.name)) {
        const nativeId = nextSegments.join('/');
        this.files.set(nativeId, entry);
        out.push(trackFromPath(this.id, nativeId, nextSegments));
      }
    }
  }

  async getPlayableUrl(track: Track): Promise<string> {
    const handle = this.files.get(track.nativeId);
    if (!handle) throw new Error(`Missing file handle for ${track.nativeId}`);
    const file = await handle.getFile();
    return URL.createObjectURL(file);
  }

  releasePlayableUrl(url: string): void {
    URL.revokeObjectURL(url);
  }
}