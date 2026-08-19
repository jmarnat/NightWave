import { isAudioFile, trackFromPath } from './pathParse';
import type { MusicSource, Track } from './types';

const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
};

/** Minimal shape of the Google Identity Services token client we rely on. */
type TokenClient = { requestAccessToken: (opts?: { prompt?: string }) => void };

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => TokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-gis]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load GIS')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.dataset.gis = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

/**
 * Google Drive source. Browser-only: OAuth via Google Identity Services, and
 * playback via fetch() -> Blob -> object URL (an Authorization header is
 * required, which <audio src> cannot send).
 *
 * Access tokens are short-lived (~1h) and intentionally kept in memory only.
 */
export class GDriveSource implements MusicSource {
  readonly id = 'gdrive' as const;
  readonly label = 'DRIVE';

  private clientId = import.meta.env.VITE_GDRIVE_CLIENT_ID as string | undefined;
  private rootFolderName = (import.meta.env.VITE_GDRIVE_FOLDER as string | undefined) ?? 'Music';
  private token?: string;
  private tokenExpiresAt = 0;

  static isConfigured(): boolean {
    return Boolean(import.meta.env.VITE_GDRIVE_CLIENT_ID);
  }

  async isReady(): Promise<boolean> {
    return Boolean(this.token) && Date.now() < this.tokenExpiresAt;
  }

  async connect(): Promise<void> {
    if (!this.clientId) {
      throw new Error('VITE_GDRIVE_CLIENT_ID is not set (see .env.example)');
    }
    await loadGis();

    this.token = await new Promise<string>((resolve, reject) => {
      const client = window.google!.accounts.oauth2.initTokenClient({
        client_id: this.clientId!,
        scope: SCOPE,
        callback: (resp) => {
          if (resp.access_token) resolve(resp.access_token);
          else reject(new Error(resp.error ?? 'Google authorization was cancelled'));
        },
      });
      client.requestAccessToken();
    });
    // GIS does not hand back expires_in here; assume the documented 1h minus slack.
    this.tokenExpiresAt = Date.now() + 55 * 60 * 1000;
  }

  async disconnect(): Promise<void> {
    const token = this.token;
    this.token = undefined;
    this.tokenExpiresAt = 0;
    if (token) window.google?.accounts.oauth2.revoke(token);
  }

  private async api(path: string, params: Record<string, string>): Promise<Response> {
    if (!this.token) throw new Error('Drive not connected');
    const url = new URL(`https://www.googleapis.com/drive/v3/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    const res = await fetch(url, { headers: { Authorization: `Bearer ${this.token}` } });
    if (res.status === 401) {
      this.token = undefined;
      throw new Error('Drive session expired -- reconnect');
    }
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${await res.text()}`);
    return res;
  }

  /** Fetches every folder + audio file in one paginated sweep. */
  private async fetchAll(): Promise<DriveFile[]> {
    const files: DriveFile[] = [];
    let pageToken: string | undefined;

    do {
      const params: Record<string, string> = {
        q: `trashed = false and (mimeType = '${FOLDER_MIME}' or mimeType contains 'audio/')`,
        fields: 'nextPageToken, files(id, name, mimeType, parents)',
        pageSize: '1000',
        spaces: 'drive',
        includeItemsFromAllDrives: 'true',
        supportsAllDrives: 'true',
      };
      if (pageToken) params.pageToken = pageToken;

      const data = (await (await this.api('files', params)).json()) as {
        files: DriveFile[];
        nextPageToken?: string;
      };
      files.push(...data.files);
      pageToken = data.nextPageToken;
    } while (pageToken);

    return files;
  }

  async listTracks(): Promise<Track[]> {
    const all = await this.fetchAll();
    const byId = new Map(all.map((f) => [f.id, f]));

    const root = all.find(
      (f) =>
        f.mimeType === FOLDER_MIME &&
        f.name.toLowerCase() === this.rootFolderName.toLowerCase(),
    );
    if (!root) {
      throw new Error(`Drive folder \"${this.rootFolderName}\" not found`);
    }

    const tracks: Track[] = [];
    for (const file of all) {
      if (file.mimeType === FOLDER_MIME || !isAudioFile(file.name)) continue;

      // Walk up to the root folder, collecting Artist/Album segments.
      const segments = [file.name];
      let cursor = file.parents?.[0];
      let reachedRoot = false;

      for (let depth = 0; cursor && depth < 32; depth += 1) {
        if (cursor === root.id) {
          reachedRoot = true;
          break;
        }
        const parent = byId.get(cursor);
        if (!parent) break;
        segments.unshift(parent.name);
        cursor = parent.parents?.[0];
      }

      if (reachedRoot) tracks.push(trackFromPath(this.id, file.id, segments));
    }
    return tracks;
  }

  async getPlayableUrl(track: Track): Promise<string> {
    const res = await this.api(`files/${track.nativeId}`, { alt: 'media' });
    return URL.createObjectURL(await res.blob());
  }

  releasePlayableUrl(url: string): void {
    URL.revokeObjectURL(url);
  }
}