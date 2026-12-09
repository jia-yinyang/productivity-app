import React, { useState } from 'react';
import { useTasks } from '../../context/TaskContext';
import { Plus, X } from 'lucide-react';

export default function SubtaskChecklist({ taskId }) {
  const { subtasksMap, addSubtask, toggleSubtask, deleteSubtask } = useTasks();
  const [newTitle, setNewTitle] = useState('');
  const subtasks = subtasksMap[taskId] || [];
  const completed = subtasks.filter((s) => s.completed).length;
  const percent = subtasks.length > 0 ? Math.round((completed / subtasks.length) * 100) : 0;

  const handleAdd = () => {
    if (newTitle.trim()) {
      addSubtask(taskId, newTitle.trim());
      setNewTitle('');
    }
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
      {subtasks.length > 0 && (
        <div style={{ marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)' }}>
              {completed}/{subtasks.length} completed
            </span>
            <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', fontWeight: '700', color: 'var(--accent-primary-light)' }}>
              {percent}%
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${percent}%` }} />
          </div>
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
              padding: '6px var(--space-2)',
              borderRadius: 'var(--radius-sm)',
              transition: 'background-color var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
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
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
          }}
          style={{ flex: 1, fontSize: 'var(--text-xs)', padding: '6px var(--space-3)' }}
        />
        <button onClick={handleAdd} className="btn btn-secondary" aria-label="Add subtask" style={{ padding: '6px 10px' }}>
          <Plus size={13} />
        </button>
      </div>

      {subtasks.length === 0 && (
        <div style={{ textAlign: 'center', padding: 'var(--space-4)', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          Break your task into smaller steps
        </div>
      )}
    </div>
  );
}
