import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useTasks } from '../../context/TaskContext';
import { useAudio } from '../../context/AudioContext';
import { STATUSES, STATUS_LABELS, STATUS_COLORS } from '../../utils/constants';
import TaskCard from './TaskCard';
import TaskModal from './TaskModal';
import { Plus } from 'lucide-react';

const COLUMNS = [STATUSES.INBOX, STATUSES.TODO, STATUSES.IN_PROGRESS, STATUSES.DONE];

export default function KanbanBoard() {
  const { tasks, createTask, moveTask } = useTasks();
  const { playDropSFX } = useAudio();

  const [editingTask, setEditingTask] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [addingToColumn, setAddingToColumn] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [justDroppedTaskId, setJustDroppedTaskId] = useState(null);
  const dropTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (dropTimerRef.current) clearTimeout(dropTimerRef.current);
    };
  }, []);

  const columns = useMemo(() => {
    const grouped = {};
    COLUMNS.forEach((status) => {
      grouped[status] = tasks
        .filter((t) => t.status === status)
        .sort((a, b) => a.sortOrder - b.sortOrder);
    });
    return grouped;
  }, [tasks]);

  const handleDragStart = useCallback((e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
    requestAnimationFrame(() => {
      e.target.style.opacity = '0.45';
    });
  }, []);

  const handleDragEnd = useCallback((e) => {
    e.target.style.opacity = '1';
    setDraggedTaskId(null);
    setDragOverColumn(null);
  }, []);

  const handleDragOver = useCallback((e, status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(status);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverColumn(null);
  }, []);

  const handleDrop = useCallback(
    (e, targetStatus) => {
      e.preventDefault();
      const taskId = e.dataTransfer.getData('text/plain');
      if (taskId) {
        const targetTasks = columns[targetStatus] || [];
        moveTask(taskId, targetStatus, targetTasks.length);
        playDropSFX();

        setJustDroppedTaskId(taskId);
        if (dropTimerRef.current) clearTimeout(dropTimerRef.current);
        dropTimerRef.current = setTimeout(() => {
          setJustDroppedTaskId(null);
        }, 450);
      }
      setDraggedTaskId(null);
      setDragOverColumn(null);
    },
    [columns, moveTask, playDropSFX]
  );

  const handleQuickAdd = useCallback(
    (status) => {
      if (newTaskTitle.trim()) {
        createTask({ title: newTaskTitle.trim(), status });
        setNewTaskTitle('');
        setAddingToColumn(null);
      }
    },
    [newTaskTitle, createTask]
  );

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        padding: 'var(--space-6)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 'var(--space-6)',
          flexShrink: 0,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 'var(--text-2xl)',
              fontWeight: '800',
              letterSpacing: '-0.02em',
            }}
          >
            Board
          </h1>
          <p
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--text-muted)',
              marginTop: '4px',
            }}
          >
            {tasks.length} task{tasks.length !== 1 ? 's' : ''} across {COLUMNS.length} columns
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => {
            setAddingToColumn(STATUSES.TODO);
            setNewTaskTitle('');
          }}
          style={{ padding: '10px 18px' }}
        >
          <Plus size={16} />
          New Task
        </button>
      </div>

      {/* Columns */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${COLUMNS.length}, 1fr)`,
          gap: 'var(--space-4)',
          flex: 1,
          overflow: 'hidden',
        }}
      >
        {COLUMNS.map((status) => {
          const columnTasks = columns[status] || [];
          const isDragOver = dragOverColumn === status;
          const color = STATUS_COLORS[status];

          return (
            <div
              key={status}
              onDragOver={(e) => handleDragOver(e, status)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, status)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: isDragOver ? 'rgba(224, 138, 60, 0.06)' : 'var(--bg-base)',
                border: `1px solid ${isDragOver ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                transition: 'border-color var(--transition-fast), background-color var(--transition-fast)',
                overflow: 'hidden',
              }}
            >
              {/* Column header */}
              <div
                style={{
                  padding: 'var(--space-4) var(--space-4) var(--space-3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <div
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '2px',
                      backgroundColor: color,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 'var(--text-sm)',
                      fontWeight: '700',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {STATUS_LABELS[status]}
                  </span>
                  <span
                    style={{
                      fontSize: 'var(--text-xs)',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: '600',
                      color: 'var(--text-secondary)',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      padding: '1px 7px',
                      borderRadius: 'var(--radius-xs)',
                    }}
                  >
                    {columnTasks.length}
                  </span>
                </div>

                <button
                  className="btn-icon"
                  aria-label={`Add task to ${STATUS_LABELS[status]}`}
                  onClick={() => {
                    setAddingToColumn(status);
                    setNewTaskTitle('');
                  }}
                  style={{ width: '28px', height: '28px' }}
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Cards */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: 'var(--space-3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-2)',
                }}
              >
                {columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onEdit={() => setEditingTask(task)}
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onDragEnd={handleDragEnd}
                    isDragging={draggedTaskId === task.id}
                    isJustDropped={justDroppedTaskId === task.id}
                  />
                ))}

                {addingToColumn === status && (
                  <div>
                    <input
                      autoFocus
                      className="input"
                      placeholder="Task title..."
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleQuickAdd(status);
                        if (e.key === 'Escape') setAddingToColumn(null);
                      }}
                      onBlur={() => {
                        if (newTaskTitle.trim()) handleQuickAdd(status);
                        else setAddingToColumn(null);
                      }}
                      style={{
                        fontSize: 'var(--text-sm)',
                        padding: 'var(--space-3)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-accent)',
                      }}
                    />
                  </div>
                )}

                {columnTasks.length === 0 && addingToColumn !== status && (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: 'var(--space-8) var(--space-4)',
                      color: 'var(--text-muted)',
                      fontSize: 'var(--text-xs)',
                    }}
                  >
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--border-default)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 8px',
                      }}
                    >
                      <Plus size={14} style={{ color: 'var(--text-muted)' }} />
                    </div>
                    No tasks yet
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editingTask && <TaskModal task={editingTask} onClose={() => setEditingTask(null)} />}
    </div>
  );
}
