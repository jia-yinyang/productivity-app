import React from 'react';
import { useTasks } from '../../context/TaskContext';
import { usePomodoro } from '../../context/PomodoroContext';
import { PRIORITY_COLORS, PRIORITY_LABELS } from '../../utils/constants';
import { formatDueDate, isOverdue } from '../../utils/time';
import { Clock, Play, Flag, CheckSquare, Link, Timer } from 'lucide-react';

export default function TaskCard({
  task,
  onEdit,
  onDragStart,
  onDragEnd,
  isDragging,
  isJustDropped,
}) {
  const { getSubtaskStats } = useTasks();
  const { startFocus, isActive } = usePomodoro();

  const subtaskStats = getSubtaskStats(task.id);
  const priorityColor = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS[2];
  const overdue = isOverdue(task.dueDate);
  const dueDateText = formatDueDate(task.dueDate);

  const handleStartFocus = (e) => {
    e.stopPropagation();
    if (!isActive) {
      startFocus(task.id);
    }
  };

  const parsedLinks = React.useMemo(() => {
    if (!task.referenceLinks) return [];
    return task.referenceLinks
      .split(/[\s,;]+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => {
        const href = /^https?:\/\//i.test(l) ? l : `https://${l}`;
        let label = l.replace(/^https?:\/\/(www\.)?/i, '');
        if (label.length > 20) {
          label = label.substring(0, 18) + '...';
        }
        return { href, label };
      });
  }, [task.referenceLinks]);

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onEdit}
      className={`glass-card ${isJustDropped ? 'just-dropped' : ''}`}
      style={{
        padding: 0,
        cursor: 'grab',
        opacity: isDragging ? 0.45 : 1,
        overflow: 'hidden',
      }}
    >
      {/* Priority bar */}
      <div style={{ height: '3px', backgroundColor: priorityColor }} />

      <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
        <div
          style={{
            fontSize: 'var(--text-sm)',
            fontWeight: '600',
            color: 'var(--text-primary)',
            lineHeight: '1.4',
            marginBottom: 'var(--space-2)',
          }}
        >
          {task.title}
        </div>

        {parsedLinks.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px',
              marginBottom: 'var(--space-2)',
            }}
          >
            {parsedLinks.map((link, idx) => (
              <a
                key={idx}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: '500',
                  color: 'var(--accent-primary-light)',
                  backgroundColor: 'var(--accent-tint)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  textDecoration: 'none',
                  border: '1px solid var(--border-default)',
                  transition: 'border-color var(--transition-fast)',
                }}
              >
                <Link size={9} />
                {link.label}
              </a>
            ))}
          </div>
        )}

        {subtaskStats.total > 0 && (
          <div style={{ marginBottom: 'var(--space-2)' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                marginBottom: '4px',
              }}
            >
              <CheckSquare size={11} style={{ color: 'var(--text-muted)' }} />
              <span
                style={{
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-secondary)',
                  fontWeight: '500',
                }}
              >
                {subtaskStats.completed}/{subtaskStats.total}
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${subtaskStats.percent}%` }} />
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            flexWrap: 'wrap',
          }}
        >
          <span
            className={`badge badge-priority-${task.priority === 1 ? 'high' : task.priority === 3 ? 'low' : 'medium'}`}
          >
            <Flag size={9} style={{ marginRight: '4px' }} />
            {PRIORITY_LABELS[task.priority]}
          </span>

          {dueDateText && (
            <span
              style={{
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: '600',
                color: overdue ? '#fca5a5' : 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Clock size={10} />
              {dueDateText}
            </span>
          )}

          {task.actualPomodoros > 0 && (
            <span
              style={{
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: '600',
                color: 'var(--accent-primary-light)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Timer size={10} />
              {task.actualPomodoros}/{task.estimatedPomodoros}
            </span>
          )}

          <div style={{ flex: 1 }} />

          {task.status !== 'done' && (
            <button
              onClick={handleStartFocus}
              className="btn-icon"
              title="Start Focus"
              aria-label={`Start focus session for ${task.title}`}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-secondary)',
              }}
            >
              <Play size={12} fill="currentColor" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
