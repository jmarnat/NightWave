import { driveConfigured, localSupported, useStore } from '../store';
import type { SourceId } from '../sources/types';

export function SourceBar() {
  const sourceId = useStore((s) => s.sourceId);
  const connected = useStore((s) => s.connected);
  const loading = useStore((s) => s.loading);
  const trackCount = useStore((s) => s.tracks.length);
  const setSource = useStore((s) => s.setSource);
  const connect = useStore((s) => s.connect);
  const disconnect = useStore((s) => s.disconnect);
  const refresh = useStore((s) => s.refresh);

  const options: { id: SourceId; label: string; enabled: boolean; hint: string }[] = [
    {
      id: 'local',
      label: 'LOCAL',
      enabled: localSupported,
      hint: localSupported ? '' : 'Requires a Chromium-based browser',
    },
    {
      id: 'gdrive',
      label: 'DRIVE',
      enabled: driveConfigured,
      hint: driveConfigured ? '' : 'Set VITE_GDRIVE_CLIENT_ID in .env.local',
    },
  ];

  const status = loading
    ? 'SCANNING'
    : connected
      ? `${trackCount} TRACKS`
      : 'DISCONNECTED';

  return (
    <header className="topbar">
      <span className="brand">NIGHTWAVE</span>

      {options.map((opt) => (
        <button
          key={opt.id}
          className="btn"
          aria-pressed={sourceId === opt.id}
          disabled={!opt.enabled}
          title={opt.hint}
          onClick={() => void setSource(opt.id)}
        >
          {opt.label}
        </button>
      ))}

      <span className="status">{status}</span>

      {connected ? (
        <>
          <button className="btn" onClick={() => void refresh()} disabled={loading}>
            Rescan
          </button>
          <button className="btn" onClick={() => void disconnect()}>
            Eject
          </button>
        </>
      ) : (
        <button className="btn" onClick={() => void connect()} disabled={loading}>
          {sourceId === 'local' ? 'Choose Folder' : 'Authorize'}
        </button>
      )}
    </header>
  );
}