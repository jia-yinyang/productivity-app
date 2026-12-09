import React, { useState, useEffect, useRef } from 'react';
import { useTasks } from '../../context/TaskContext';
import { STATUS_LABELS, PRIORITY_LABELS } from '../../utils/constants';
import { X, Trash2, Plus, Check, Timer } from 'lucide-react';

export default function TaskModal({ task, onClose }) {
  const {
    updateTask,
    deleteTask,
    subtasksMap,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
  } = useTasks();

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [referenceLinks, setReferenceLinks] = useState(task.referenceLinks || '');
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [dueDate, setDueDate] = useState(task.dueDate || '');
  const [estimatedPomodoros, setEstimatedPomodoros] = useState(task.estimatedPomodoros || 1);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const subtasks = subtasksMap[task.id] || [];
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      updateTask(task.id, {
        title: title || 'Untitled',
        description,
        referenceLinks,
        status,
        priority,
        dueDate: dueDate || null,
        estimatedPomodoros,
      });
    }, 300);
    return () => clearTimeout(timeout);
  }, [title, description, referenceLinks, status, priority, dueDate, estimatedPomodoros]);

  const handleAddSubtask = () => {
    if (newSubtaskTitle.trim()) {
      addSubtask(task.id, newSubtaskTitle.trim());
      setNewSubtaskTitle('');
    }
  };

  const handleDelete = () => {
    deleteTask(task.id);
    onClose();
  };

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const completedSubtasks = subtasks.filter((s) => s.completed).length;
  const subtaskPercent =
    subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Edit Task">
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'var(--space-4) var(--space-6)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <span
            style={{
              fontSize: 'var(--text-xs)',
              fontFamily: 'var(--font-mono)',
              fontWeight: '600',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Edit Task
          </span>
          <button
            onClick={onClose}
            className="btn-icon"
            aria-label="Close modal"
            style={{ width: '32px', height: '32px' }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <input
            ref={titleRef}
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title..."
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: 'var(--text-xl)',
              fontWeight: '700',
              backgroundColor: 'transparent',
              border: 'none',
              padding: '0 0 8px 0',
              borderBottom: '1px solid var(--border-default)',
              borderRadius: 0,
            }}
          />

          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
              Reference Links
            </label>
            <input
              className="input"
              value={referenceLinks}
              onChange={(e) => setReferenceLinks(e.target.value)}
              placeholder="e.g. docs.example.com, github.com (comma separated)"
              style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)' }}
            />
          </div>

          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
              Description
            </label>
            <textarea
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details..."
              rows={3}
              style={{ resize: 'vertical', minHeight: '72px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
                Status
              </label>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(STATUS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
                Priority
              </label>
              <select className="input" value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
                {Object.entries(PRIORITY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
                Due Date
              </label>
              <input
                className="input"
                type="date"
                value={dueDate ? dueDate.split('T')[0] : ''}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px', display: 'block' }}>
                Est. Pomodoros
              </label>
              <input
                className="input"
                type="number"
                min="1"
                max="20"
                value={estimatedPomodoros}
                onChange={(e) => setEstimatedPomodoros(Number(e.target.value))}
              />
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)' }}>
                Subtasks {subtasks.length > 0 && `(${completedSubtasks}/${subtasks.length})`}
              </label>
              {subtasks.length > 0 && (
                <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--accent-primary-light)', fontWeight: '600' }}>
                  {subtaskPercent}%
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="progress-bar" style={{ marginBottom: 'var(--space-3)' }}>
                <div className="progress-bar-fill" style={{ width: `${subtaskPercent}%` }} />
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="subtask-row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                    padding: 'var(--space-2) var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={sub.completed}
                    onChange={() => toggleSubtask(sub.id)}
                  />
                  <span
                    style={{
                      flex: 1,
                      fontSize: 'var(--text-sm)',
                      color: sub.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                      textDecoration: sub.completed ? 'line-through' : 'none',
                    }}
                  >
                    {sub.title}
                  </span>
                  <button
                    onClick={() => deleteSubtask(sub.id)}
                    className="btn-icon subtask-row-action"
                    aria-label={`Remove subtask ${sub.title}`}
                    style={{ width: '24px', height: '24px' }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
              <input
                className="input"
                placeholder="Add subtask..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddSubtask();
                }}
                style={{ flex: 1, fontSize: 'var(--text-sm)' }}
              />
              <button onClick={handleAddSubtask} className="btn btn-secondary" aria-label="Add subtask" style={{ padding: 'var(--space-2)' }}>
                <Plus size={14} />
              </button>
            </div>
          </div>

          {task.actualPomodoros > 0 && (
            <div
              style={{
                padding: 'var(--space-3) var(--space-4)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
              }}
            >
              <Timer size={18} style={{ color: 'var(--accent-primary)' }} />
              <div>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: '600', color: 'var(--text-primary)' }}>
                  {task.actualPomodoros} session{task.actualPomodoros !== 1 ? 's' : ''} completed
                </div>
                <div style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                  of {task.estimatedPomodoros} estimated
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: 'var(--space-4) var(--space-6)',
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-base)',
          }}
        >
          {!showDeleteConfirm ? (
            <button onClick={() => setShowDeleteConfirm(true)} className="btn btn-danger" style={{ fontSize: 'var(--text-xs)' }}>
              <Trash2 size={13} />
              Delete
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--text-xs)', color: '#fca5a5', fontWeight: '600' }}>Confirm?</span>
              <button onClick={handleDelete} className="btn btn-danger" style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}>
                Yes, delete
              </button>
              <button onClick={() => setShowDeleteConfirm(false)} className="btn btn-ghost" style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}>
                Cancel
              </button>
            </div>
          )}
          <button onClick={onClose} className="btn btn-primary" style={{ fontSize: 'var(--text-sm)' }}>
            <Check size={14} />
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
