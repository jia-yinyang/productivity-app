import React, { useState, useEffect, useRef } from 'react';
import { usePomodoro } from '../../context/PomodoroContext';
import { useTasks } from '../../context/TaskContext';
import PomodoroTimer from './PomodoroTimer';
import SubtaskChecklist from './SubtaskChecklist';
import SessionLog from './SessionLog';
import { X, ListChecks, History, Play } from 'lucide-react';

export default function FocusMode({ onExit }) {
  const { activeTaskId, startFocus, stopFocus, timerState } = usePomodoro();
  const { tasks, subtasksMap } = useTasks();
  const [activePanel, setActivePanel] = useState('subtasks');

  const [countdownTask, setCountdownTask] = useState(null);
  const [countdownSeconds, setCountdownSeconds] = useState(3);
  const countdownIntervalRef = useRef(null);

  const startCountdown = (t) => {
    setCountdownTask(t);
    setCountdownSeconds(3);
  };

  const cancelCountdown = () => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setCountdownTask(null);
  };

  useEffect(() => {
    if (countdownTask) {
      countdownIntervalRef.current = setInterval(() => {
        setCountdownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
            startFocus(countdownTask.id);
            setCountdownTask(null);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [countdownTask, startFocus]);

  const task = tasks.find((t) => t.id === activeTaskId);

  if (countdownTask) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-8)',
          backgroundColor: 'var(--bg-deep)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)', maxWidth: '500px' }}>
          <div
            style={{
              fontSize: 'var(--text-xs)',
              fontFamily: 'var(--font-mono)',
              fontWeight: '600',
              color: 'var(--accent-primary-light)',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: 'var(--space-2)',
            }}
          >
            Preparing Focus Session
          </div>
          <h2
            style={{
              fontSize: 'var(--text-2xl)',
              fontWeight: '800',
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              lineHeight: '1.3',
            }}
          >
            {countdownTask.title}
          </h2>
        </div>

        <div
          style={{
            width: '160px',
            height: '160px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid var(--border-default)',
            borderRadius: '50%',
            backgroundColor: 'var(--bg-surface)',
            marginBottom: 'var(--space-8)',
          }}
        >
          <div
            key={countdownSeconds}
            style={{
              fontSize: '5.5rem',
              fontWeight: '800',
              color: 'var(--accent-primary)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {countdownSeconds}
          </div>
        </div>

        <button onClick={cancelCountdown} className="btn btn-danger" style={{ padding: '10px 24px', borderRadius: 'var(--radius-full)' }}>
          <X size={14} />
          Cancel Session
        </button>
      </div>
    );
  }

  if (!task) {
    const pendingTasks = tasks.filter((t) => t.status !== 'done');

    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-8)',
          position: 'relative',
          backgroundColor: 'var(--bg-deep)',
        }}
      >
        <button
          onClick={onExit}
          className="btn btn-ghost"
          style={{
            position: 'absolute',
            top: 'var(--space-5)',
            right: 'var(--space-5)',
            fontSize: 'var(--text-xs)',
          }}
        >
          <X size={14} />
          Exit Focus
        </button>

        <div style={{ textAlign: 'center', marginBottom: 'var(--space-6)', maxWidth: '500px' }}>
          <div
            style={{
              fontSize: 'var(--text-xs)',
              fontFamily: 'var(--font-mono)',
              fontWeight: '600',
              color: 'var(--accent-primary-light)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              marginBottom: 'var(--space-2)',
            }}
          >
            Session Target
          </div>
          <h2
            style={{
              fontSize: 'var(--text-3xl)',
              fontWeight: '800',
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              lineHeight: '1.2',
            }}
          >
            Choose a Focus Target
          </h2>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>
            Select an active task to begin a Pomodoro session.
          </p>
        </div>

        <div
          style={{
            width: '100%',
            maxWidth: '480px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-4)',
            maxHeight: '360px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {pendingTasks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)', color: 'var(--text-muted)' }}>
              <p style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-4)' }}>
                No active tasks found in your workspace.
              </p>
              <button onClick={onExit} className="btn btn-secondary" style={{ fontSize: 'var(--text-xs)' }}>
                Go to Kanban Board
              </button>
            </div>
          ) : (
            pendingTasks.map((t) => {
              const priorityText = t.priority === 1 ? 'High' : t.priority === 3 ? 'Low' : 'Medium';
              const priorityClass = `badge-priority-${priorityText.toLowerCase()}`;
              return (
                <div
                  key={t.id}
                  onClick={() => startCountdown(t)}
                  className="glass-card"
                  style={{
                    padding: 'var(--space-3) var(--space-4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0, marginRight: 'var(--space-4)', textAlign: 'left' }}>
                    <div
                      className="truncate"
                      style={{
                        fontSize: 'var(--text-sm)',
                        fontWeight: '600',
                        color: 'var(--text-primary)',
                        marginBottom: '4px',
                      }}
                    >
                      {t.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <span className={`badge ${priorityClass}`} style={{ fontSize: '0.65rem', padding: '2px 6px' }}>
                        {priorityText}
                      </span>
                      {t.estimatedPomodoros && (
                        <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                          Est: {t.estimatedPomodoros}x
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startCountdown(t);
                    }}
                    className="btn btn-primary"
                    aria-label={`Start focus for ${t.title}`}
                    style={{ width: '32px', height: '32px', padding: 0, borderRadius: 'var(--radius-full)' }}
                  >
                    <Play size={12} fill="currentColor" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const isWork = timerState === 'work';
  const isBreak = timerState === 'break';

  const handleExit = () => {
    stopFocus();
    onExit?.();
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-8)',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-deep)',
      }}
    >
      <button
        onClick={handleExit}
        className="btn btn-ghost"
        style={{
          position: 'absolute',
          top: 'var(--space-5)',
          right: 'var(--space-5)',
          fontSize: 'var(--text-xs)',
        }}
      >
        <X size={14} />
        Exit Focus
      </button>

      <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)', maxWidth: '500px' }}>
        <div
          style={{
            fontSize: 'var(--text-xs)',
            fontFamily: 'var(--font-mono)',
            fontWeight: '700',
            color: isWork ? 'var(--accent-primary-light)' : isBreak ? '#34d399' : 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: 'var(--space-2)',
          }}
        >
          {isWork ? 'Deep Work' : isBreak ? 'Break Time' : 'Paused'}
        </div>
        <h2
          style={{
            fontSize: 'var(--text-3xl)',
            fontWeight: '800',
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)',
            lineHeight: '1.2',
          }}
        >
          {task.title}
        </h2>
        {task.description && (
          <p
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--text-muted)',
              marginTop: 'var(--space-2)',
              lineHeight: '1.5',
            }}
          >
            {task.description}
          </p>
        )}
      </div>

      <div style={{ marginBottom: 'var(--space-8)' }}>
        <PomodoroTimer />
      </div>

      <div style={{ width: '100%', maxWidth: '480px' }}>
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', justifyContent: 'center' }}>
          {[
            { id: 'subtasks', icon: ListChecks, label: 'Subtasks' },
            { id: 'log', icon: History, label: 'Sessions' },
          ].map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => setActivePanel(id)}
              className="btn btn-ghost"
              style={{
                fontSize: 'var(--text-xs)',
                padding: '6px 16px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: activePanel === id ? 'var(--bg-card)' : 'transparent',
                color: activePanel === id ? 'var(--text-primary)' : 'var(--text-muted)',
                border: activePanel === id ? '1px solid var(--border-default)' : '1px solid transparent',
              }}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
          {activePanel === 'subtasks' && <SubtaskChecklist taskId={task.id} />}
          {activePanel === 'log' && <SessionLog taskId={task.id} />}
        </div>
      </div>
    </div>
  );
}
