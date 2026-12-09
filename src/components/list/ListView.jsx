import React, { useState, useMemo, useCallback } from 'react';
import { useTasks } from '../../context/TaskContext';
import { usePomodoro } from '../../context/PomodoroContext';
import {
  STATUS_LABELS,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  STATUSES,
} from '../../utils/constants';
import { formatDueDate, isOverdue } from '../../utils/time';
import TaskModal from '../kanban/TaskModal';
import {
  ArrowUpDown,
  Search,
  Filter,
  Trash2,
  Play,
  Edit2,
  Plus,
  Flag,
  Clock,
  Timer,
} from 'lucide-react';

export default function ListView() {
  const { tasks, createTask, updateTask, deleteTask } = useTasks();
  const { startFocus, isActive } = usePomodoro();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [editingTask, setEditingTask] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const filteredTasks = useMemo(() => {
    let result = [...tasks];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q)
      );
    }

    if (filterStatus !== 'all') {
      result = result.filter((t) => t.status === filterStatus);
    }

    if (filterPriority !== 'all') {
      result = result.filter((t) => t.priority === Number(filterPriority));
    }

    result.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (sortField === 'dueDate') {
        aVal = aVal ? new Date(aVal).getTime() : Infinity;
        bVal = bVal ? new Date(bVal).getTime() : Infinity;
      }
      if (sortField === 'priority') {
        aVal = aVal || 2;
        bVal = bVal || 2;
      }

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [tasks, searchQuery, sortField, sortDir, filterStatus, filterPriority]);

  const toggleSort = useCallback(
    (field) => {
      if (sortField === field) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDir('asc');
      }
    },
    [sortField]
  );

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === filteredTasks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTasks.map((t) => t.id)));
    }
  }, [selectedIds, filteredTasks]);

  const batchDelete = useCallback(() => {
    selectedIds.forEach((id) => deleteTask(id));
    setSelectedIds(new Set());
  }, [selectedIds, deleteTask]);

  const batchChangeStatus = useCallback(
    (newStatus) => {
      selectedIds.forEach((id) => updateTask(id, { status: newStatus }));
      setSelectedIds(new Set());
    },
    [selectedIds, updateTask]
  );

  const SortHeader = ({ field, children }) => (
    <th
      onClick={() => toggleSort(field)}
      style={{
        cursor: 'pointer',
        userSelect: 'none',
        padding: 'var(--space-3)',
        fontSize: 'var(--text-xs)',
        fontWeight: '600',
        color: sortField === field ? 'var(--accent-primary-light)' : 'var(--text-secondary)',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        textAlign: 'left',
        whiteSpace: 'nowrap',
        borderBottom: '1px solid var(--border-default)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        {children}
        {sortField === field && <ArrowUpDown size={11} />}
      </div>
    </th>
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
          marginBottom: 'var(--space-5)',
          flexShrink: 0,
        }}
      >
        <div>
          <h1 style={{ fontSize: 'var(--text-2xl)', fontWeight: '800', letterSpacing: '-0.02em' }}>
            List
          </h1>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', marginTop: '4px' }}>
            {filteredTasks.length} task{filteredTasks.length !== 1 ? 's' : ''}
            {searchQuery && ` matching "${searchQuery}"`}
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => createTask({ title: 'New Task', status: STATUSES.TODO })}
          style={{ padding: '10px 18px' }}
        >
          <Plus size={16} />
          New Task
        </button>
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-4)',
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: 1, minWidth: '200px', maxWidth: '360px' }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            className="input"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '34px', fontSize: 'var(--text-sm)' }}
          />
        </div>

        <button
          className={`btn ${showFilters ? 'btn-secondary' : 'btn-ghost'}`}
          onClick={() => setShowFilters(!showFilters)}
          style={{ fontSize: 'var(--text-xs)' }}
        >
          <Filter size={13} />
          Filters
          {(filterStatus !== 'all' || filterPriority !== 'all') && (
            <span className="badge-count" style={{ marginLeft: '4px' }}>!</span>
          )}
        </button>

        {selectedIds.size > 0 && (
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <span
              style={{
                fontSize: 'var(--text-xs)',
                fontFamily: 'var(--font-mono)',
                color: 'var(--accent-primary-light)',
                fontWeight: '600',
                alignSelf: 'center',
              }}
            >
              {selectedIds.size} selected
            </span>
            <select
              className="input"
              onChange={(e) => {
                if (e.target.value) batchChangeStatus(e.target.value);
                e.target.value = '';
              }}
              style={{ width: 'auto', fontSize: 'var(--text-xs)', padding: '6px 28px 6px 8px' }}
            >
              <option value="">Move to...</option>
              {Object.entries(STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
            <button onClick={batchDelete} className="btn btn-danger" style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}>
              <Trash2 size={12} />
              Delete
            </button>
          </div>
        )}
      </div>

      {showFilters && (
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
            flexShrink: 0,
          }}
        >
          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
              Status
            </label>
            <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{ fontSize: 'var(--text-sm)', width: 'auto' }}>
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
              Priority
            </label>
            <select className="input" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} style={{ fontSize: 'var(--text-sm)', width: 'auto' }}>
              <option value="all">All priorities</option>
              {Object.entries(PRIORITY_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Table */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-default)',
          backgroundColor: 'var(--bg-base)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th
                style={{
                  width: '44px',
                  padding: 'var(--space-3)',
                  borderBottom: '1px solid var(--border-default)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <input
                  type="checkbox"
                  className="checkbox"
                  aria-label="Select all tasks"
                  checked={selectedIds.size === filteredTasks.length && filteredTasks.length > 0}
                  onChange={toggleSelectAll}
                />
              </th>
              <SortHeader field="title">Title</SortHeader>
              <SortHeader field="status">Status</SortHeader>
              <SortHeader field="priority">Priority</SortHeader>
              <SortHeader field="dueDate">Due Date</SortHeader>
              <SortHeader field="actualPomodoros">Pomodoros</SortHeader>
              <th
                style={{
                  width: '84px',
                  padding: 'var(--space-3)',
                  borderBottom: '1px solid var(--border-default)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              />
            </tr>
          </thead>
          <tbody>
            {filteredTasks.map((task) => {
              const isSelected = selectedIds.has(task.id);
              const overdue = isOverdue(task.dueDate);

              return (
                <tr
                  key={task.id}
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-tint)' : 'transparent',
                    transition: 'background-color var(--transition-fast)',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-surface)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  onClick={() => setEditingTask(task)}
                >
                  <td
                    style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      className="checkbox"
                      aria-label={`Select ${task.title}`}
                      checked={isSelected}
                      onChange={() => toggleSelect(task.id)}
                    />
                  </td>
                  <td
                    style={{
                      padding: 'var(--space-3)',
                      borderBottom: '1px solid var(--border-subtle)',
                      fontSize: 'var(--text-sm)',
                      fontWeight: '600',
                      color: 'var(--text-primary)',
                      maxWidth: '300px',
                    }}
                  >
                    <div className="truncate">{task.title}</div>
                  </td>
                  <td style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span
                      className={`badge badge-${task.status === STATUSES.INBOX ? 'inbox' : task.status === STATUSES.TODO ? 'todo' : task.status === STATUSES.IN_PROGRESS ? 'progress' : 'done'}`}
                    >
                      {STATUS_LABELS[task.status]}
                    </span>
                  </td>
                  <td style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: 'var(--text-xs)',
                        fontWeight: '600',
                        color: PRIORITY_COLORS[task.priority] || 'var(--text-secondary)',
                      }}
                    >
                      <Flag size={10} />
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                  </td>
                  <td style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}>
                    {task.dueDate && (
                      <span
                        style={{
                          fontSize: 'var(--text-xs)',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: '600',
                          color: overdue ? '#fca5a5' : 'var(--text-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Clock size={10} />
                        {formatDueDate(task.dueDate)}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: 'var(--text-xs)',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Timer size={11} />
                      {task.actualPomodoros}/{task.estimatedPomodoros}
                    </span>
                  </td>
                  <td
                    style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--border-subtle)' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                      <button
                        onClick={() => setEditingTask(task)}
                        className="btn-icon"
                        aria-label={`Edit ${task.title}`}
                        style={{ width: '28px', height: '28px' }}
                      >
                        <Edit2 size={12} />
                      </button>
                      {task.status !== 'done' && (
                        <button
                          onClick={() => !isActive && startFocus(task.id)}
                          className="btn-icon"
                          aria-label={`Focus on ${task.title}`}
                          style={{ width: '28px', height: '28px' }}
                          title="Start Focus"
                        >
                          <Play size={12} fill="currentColor" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredTasks.length === 0 && (
          <div style={{ textAlign: 'center', padding: 'var(--space-16) var(--space-8)', color: 'var(--text-muted)' }}>
            <Search size={28} style={{ margin: '0 auto 12px', opacity: 0.45 }} />
            <div style={{ fontSize: 'var(--text-sm)', fontWeight: '600', color: 'var(--text-secondary)' }}>
              {searchQuery ? `No tasks matching "${searchQuery}"` : 'No tasks yet'}
            </div>
            <p style={{ fontSize: 'var(--text-xs)', marginTop: '4px' }}>
              Create your first task to get started.
            </p>
          </div>
        )}
      </div>

      {editingTask && <TaskModal task={editingTask} onClose={() => setEditingTask(null)} />}
    </div>
  );
}
