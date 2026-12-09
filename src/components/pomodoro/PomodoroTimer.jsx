import React, { useState, useRef, useEffect } from 'react';
import { usePomodoro } from '../../context/PomodoroContext';
import { formatTimer } from '../../utils/time';
import { TIMER_STATES } from '../../utils/constants';
import { Play, Pause, SkipForward, RotateCcw } from 'lucide-react';

export default function PomodoroTimer() {
  const {
    timerState,
    timeRemaining,
    sessionCount,
    settings,
    togglePause,
    skipInterval,
    stopFocus,
  } = usePomodoro();

  const [resetConfirm, setResetConfirm] = useState(false);
  const resetTimeoutRef = useRef(null);

  const handleResetClick = () => {
    if (!resetConfirm) {
      setResetConfirm(true);
      resetTimeoutRef.current = setTimeout(() => {
        setResetConfirm(false);
      }, 3000);
    } else {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
      setResetConfirm(false);
      stopFocus();
    }
  };

  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
      }
    };
  }, []);

  const isWork = timerState === TIMER_STATES.WORK;
  const isBreak = timerState === TIMER_STATES.BREAK;
  const isPaused = timerState === TIMER_STATES.PAUSED;
  const isRunning = isWork || isBreak;

  const totalSeconds =
    isWork || isPaused ? settings.workMinutes * 60 : settings.breakMinutes * 60;
  const progress = totalSeconds > 0 ? (totalSeconds - timeRemaining) / totalSeconds : 0;

  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const accentColor = isBreak ? '#34d399' : '#e08a3c';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-6)' }}>
      <div style={{ position: 'relative', width: '280px', height: '280px' }}>
        <svg width="280" height="280" viewBox="0 0 280 280" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="140" cy="140" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth="6" />
          <circle
            cx="140"
            cy="140"
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{ transition: 'stroke-dashoffset 1s linear' }}
          />
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: 'var(--text-xs)',
              fontFamily: 'var(--font-mono)',
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              color: accentColor,
              marginBottom: 'var(--space-2)',
            }}
          >
            {isWork ? 'FOCUS' : isBreak ? 'BREAK' : isPaused ? 'PAUSED' : 'IDLE'}
          </div>

          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '3.5rem',
              fontWeight: '700',
              color: 'var(--text-primary)',
              lineHeight: 1,
              letterSpacing: '-0.02em',
            }}
          >
            {formatTimer(timeRemaining)}
          </div>

          <div style={{ marginTop: 'var(--space-3)', display: 'flex', gap: 'var(--space-1)' }}>
            {Array.from({ length: settings.sessionsBeforeLongBreak }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor:
                    i < sessionCount % settings.sessionsBeforeLongBreak
                      ? accentColor
                      : 'var(--border-default)',
                  transition: 'background-color var(--transition-base)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        <button
          onClick={handleResetClick}
          className="btn-icon tooltip"
          data-tooltip={resetConfirm ? 'Click again to confirm reset' : 'Reset session'}
          aria-label={resetConfirm ? 'Confirm reset session' : 'Reset session'}
          style={{
            width: '44px',
            height: '44px',
            borderRadius: 'var(--radius-full)',
            border: resetConfirm ? '1.5px solid #f87171' : '1px solid var(--border-default)',
            backgroundColor: resetConfirm ? 'rgba(248, 113, 113, 0.14)' : 'var(--bg-card)',
            color: resetConfirm ? '#fca5a5' : 'var(--text-secondary)',
          }}
        >
          {resetConfirm ? (
            <span style={{ fontSize: '9px', fontFamily: 'var(--font-mono)', fontWeight: '800', color: '#fca5a5' }}>
              SURE?
            </span>
          ) : (
            <RotateCcw size={18} />
          )}
        </button>

        <button
          onClick={togglePause}
          aria-label={isRunning ? 'Pause timer' : 'Resume timer'}
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            border: '1px solid transparent',
            backgroundColor: accentColor,
            color: '#0c0d10',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: 'var(--shadow-md)',
            transition: 'transform var(--transition-fast), background-color var(--transition-fast)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.04)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          {isRunning ? (
            <Pause size={24} fill="currentColor" />
          ) : (
            <Play size={24} fill="currentColor" style={{ marginLeft: '2px' }} />
          )}
        </button>

        <button
          onClick={skipInterval}
          className="btn-icon"
          aria-label="Skip interval"
          title="Skip"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-default)',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-secondary)',
          }}
        >
          <SkipForward size={18} />
        </button>
      </div>

      <div style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
        Session {sessionCount + 1} | {settings.workMinutes}m work / {settings.breakMinutes}m break
      </div>
    </div>
  );
}
