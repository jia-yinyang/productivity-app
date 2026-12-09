import React, { useState } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume1, Volume2, X, Music } from 'lucide-react';

export default function PopoutPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const isElectron = !!window.flowstateEnv?.isElectron;

  const handlePlayPause = () => {
    if (isElectron) {
      window.flowstateEnv.desktopMedia.playPause();
      setIsPlaying(!isPlaying);
    }
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--bg-base)',
        color: 'var(--text-primary)',
        display: 'flex',
        flexDirection: 'column',
        padding: '12px var(--space-4)',
        boxSizing: 'border-box',
        userSelect: 'none',
        overflow: 'hidden',
        WebkitAppRegion: 'drag',
        fontFamily: 'var(--font-sans)',
        border: '1px solid var(--border-default)',
        borderRadius: '8px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', WebkitAppRegion: 'drag' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', WebkitAppRegion: 'no-drag' }}>
          <Music size={12} style={{ color: 'var(--accent-primary)' }} />
          <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: '700', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
            DESKTOP PLAYER
          </span>
        </div>
        <button
          onClick={() => isElectron && window.flowstateEnv.popout.close()}
          aria-label="Close mini player"
          className="btn-icon"
          style={{ WebkitAppRegion: 'no-drag', width: '24px', height: '24px' }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, WebkitAppRegion: 'drag' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, justifyContent: 'center', WebkitAppRegion: 'no-drag' }}>
          <button
            onClick={() => isElectron && window.flowstateEnv.desktopMedia.prev()}
            className="btn-icon"
            aria-label="Previous track"
            style={{ width: '28px', height: '28px', backgroundColor: 'var(--bg-card)' }}
          >
            <SkipBack size={12} fill="currentColor" />
          </button>

          <button
            onClick={handlePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-ink)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" style={{ marginLeft: '2px' }} />}
          </button>

          <button
            onClick={() => isElectron && window.flowstateEnv.desktopMedia.next()}
            className="btn-icon"
            aria-label="Next track"
            style={{ width: '28px', height: '28px', backgroundColor: 'var(--bg-card)' }}
          >
            <SkipForward size={12} fill="currentColor" />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', WebkitAppRegion: 'no-drag' }}>
          <button onClick={() => isElectron && window.flowstateEnv.desktopMedia.volumeDown()} className="btn-icon" aria-label="Volume down" style={{ width: '24px', height: '24px' }}>
            <Volume1 size={12} />
          </button>
          <button onClick={() => isElectron && window.flowstateEnv.desktopMedia.volumeUp()} className="btn-icon" aria-label="Volume up" style={{ width: '24px', height: '24px' }}>
            <Volume2 size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
