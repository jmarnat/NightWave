import { useEffect } from 'react';
import { Library } from './components/Library';
import { Player } from './components/Player';
import { SourceBar } from './components/SourceBar';
import { Starfield } from './components/Starfield';
import { useStore } from './store';

export default function App() {
  const error = useStore((s) => s.error);
  const clearError = useStore((s) => s.clearError);

  // On load, silently reconnect if the folder permission is still granted.
  useEffect(() => {
    void useStore.getState().setSource('local');
  }, []);

  return (
    <>
      <Starfield />
      <div className="scanlines" />
      <div className="app">
        <SourceBar />
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button className="btn" onClick={clearError}>
              Dismiss
            </button>
          </div>
        )}
        <Library />
      </div>
      <Player />
    </>
  );
}