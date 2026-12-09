import React from 'react';
import { usePomodoro } from '../../context/PomodoroContext';

export default function Titlebar() {
  const { isActive, timerState } = usePomodoro();

  return (
    <div
      style={{
        height: '44px',
        display: 'flex',
        alignItems: 'center',
        paddingLeft: '20px',
        paddingRight: '20px',
        backgroundColor: 'var(--bg-deep)',
        borderBottom: '1px solid var(--border-subtle)',
        userSelect: 'none',
        flexShrink: 0,
        WebkitAppRegion: 'drag',
      }}
    >
      {/* Typographic brand mark */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', WebkitAppRegion: 'no-drag' }}>
        <div
          style={{
            width: '24px',
            height: '24px',
            borderRadius: '4px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="4" width="3" height="9" rx="1" fill="#e08a3c" />
            <rect x="6.5" y="2" width="3" height="11" rx="1" fill="#e08a3c" />
            <rect x="11" y="5" width="3" height="8" rx="1" fill="#e08a3c" />
          </svg>
        </div>
        <span
          style={{
            fontSize: '0.82rem',
            fontFamily: 'var(--font-heading)',
            fontWeight: '800',
            letterSpacing: '0.08em',
            color: 'var(--text-primary)',
          }}
        >
          FLOWSTATE
        </span>
      </div>

      {/* Status indicator */}
      {isActive && (
        <div
          style={{
            marginLeft: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            WebkitAppRegion: 'no-drag',
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor:
                timerState === 'work'
                  ? 'var(--accent-primary)'
                  : timerState === 'break'
                    ? '#34d399'
                    : 'var(--text-muted)',
            }}
          />
          <span
            style={{
              fontSize: '0.68rem',
              fontFamily: 'var(--font-mono)',
              fontWeight: '600',
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {timerState === 'work' ? 'Focusing' : timerState === 'break' ? 'Break' : 'Paused'}
          </span>
        </div>
      )}
    </div>
  );
}
