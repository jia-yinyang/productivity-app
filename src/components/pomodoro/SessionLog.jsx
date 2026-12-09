import React from 'react';
import { usePomodoro } from '../../context/PomodoroContext';
import { pomodoroStore } from '../../db/store';
import { formatDuration } from '../../utils/time';
import { Clock, Zap } from 'lucide-react';

export default function SessionLog({ taskId }) {
  const { todaySessions, totalMinutesToday } = usePomodoro();
  const taskSessions = taskId ? pomodoroStore.getForTask(taskId) : [];

  const formatTime = (isoString) => {
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--space-4)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 'var(--space-3)',
          padding: 'var(--space-3)',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Zap size={14} style={{ color: 'var(--accent-primary)' }} />
          <div>
            <div style={{ fontSize: 'var(--text-sm)', fontWeight: '700', color: 'var(--text-primary)' }}>
              Today
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              {todaySessions.length} session{todaySessions.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
        <div
          style={{
            fontSize: 'var(--text-lg)',
            fontWeight: '700',
            fontFamily: 'var(--font-mono)',
            color: 'var(--accent-primary-light)',
          }}
        >
          {formatDuration(totalMinutesToday)}
        </div>
      </div>

      {todaySessions.length > 0 && (
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: 'var(--space-3)', padding: '0 var(--space-1)' }}>
          {todaySessions.map((s, i) => (
            <div
              key={s.id || i}
              title={`${s.durationMinutes}min at ${formatTime(s.completedAt)}`}
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          ))}
        </div>
      )}

      {taskSessions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {taskSessions.slice(0, 8).map((session, i) => (
            <div
              key={session.id || i}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px var(--space-2)',
                fontSize: 'var(--text-xs)',
                color: 'var(--text-secondary)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={10} />
                <span>{formatTime(session.completedAt)}</span>
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: '600' }}>
                {session.durationMinutes}min
              </span>
            </div>
          ))}
        </div>
      )}

      {taskSessions.length === 0 && todaySessions.length === 0 && (
        <div style={{ textAlign: 'center', padding: 'var(--space-3)', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          Complete a focus session to see your log
        </div>
      )}
    </div>
  );
}
