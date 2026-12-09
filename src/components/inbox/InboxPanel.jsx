import React, { useState } from 'react';
import { useTasks } from '../../context/TaskContext';
import { STATUS_LABELS, PRIORITY_LABELS, STATUSES } from '../../utils/constants';
import { Inbox as InboxIcon, ArrowRight, Trash2, ChevronDown, ChevronUp, Zap } from 'lucide-react';

export default function InboxPanel() {
  const { captures, promoteCapture, deleteCapture, captureCount } = useTasks();
  const [expandedId, setExpandedId] = useState(null);
  const [promoteData, setPromoteData] = useState({});

  const handlePromote = (captureId) => {
    const data = promoteData[captureId] || {};
    promoteCapture(captureId, {
      status: data.status || STATUSES.TODO,
      priority: data.priority ? Number(data.priority) : 2,
      dueDate: data.dueDate || null,
    });
    setExpandedId(null);
  };

  const updatePromoteField = (captureId, field, value) => {
    setPromoteData((prev) => ({
      ...prev,
      [captureId]: { ...prev[captureId], [field]: value },
    }));
  };

  const formatRelativeTime = (dateString) => {
    const diff = Date.now() - new Date(dateString).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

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
          <h1 style={{ fontSize: 'var(--text-2xl)', fontWeight: '800', letterSpacing: '-0.02em' }}>
            Inbox
          </h1>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', marginTop: '4px' }}>
            {captureCount} item{captureCount !== 1 ? 's' : ''} to process
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: 'var(--space-2) var(--space-4)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-xs)',
            color: 'var(--text-secondary)',
          }}
        >
          <Zap size={12} style={{ color: 'var(--accent-primary)' }} />
          <span>
            Press{' '}
            <kbd
              style={{
                padding: '2px 6px',
                borderRadius: '4px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.68rem',
              }}
            >
              Ctrl+Shift+K
            </kbd>{' '}
            to capture
          </span>
        </div>
      </div>

      {/* Captures list */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
        }}
      >
        {captures.map((capture) => {
          const isExpanded = expandedId === capture.id;

          return (
            <div key={capture.id} className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-3)',
                  padding: 'var(--space-4) var(--space-5)',
                }}
              >
                <div
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '2px',
                    backgroundColor: 'var(--accent-primary)',
                    flexShrink: 0,
                  }}
                />

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 'var(--text-base)',
                      fontWeight: '600',
                      color: 'var(--text-primary)',
                      lineHeight: '1.4',
                    }}
                  >
                    {capture.rawText}
                  </div>
                  <div
                    style={{
                      fontSize: 'var(--text-xs)',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-muted)',
                      marginTop: '4px',
                    }}
                  >
                    {formatRelativeTime(capture.createdAt)}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : capture.id)}
                    className="btn btn-secondary"
                    style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}
                  >
                    <ArrowRight size={12} />
                    Promote
                    {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                  </button>
                  <button
                    onClick={() => deleteCapture(capture.id)}
                    className="btn-icon"
                    aria-label="Delete capture"
                    style={{ width: '32px', height: '32px', color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div
                  style={{
                    padding: 'var(--space-4) var(--space-5)',
                    borderTop: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 'var(--space-3)',
                      marginBottom: 'var(--space-4)',
                    }}
                  >
                    <div>
                      <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
                        Status
                      </label>
                      <select
                        className="input"
                        value={(promoteData[capture.id] || {}).status || STATUSES.TODO}
                        onChange={(e) => updatePromoteField(capture.id, 'status', e.target.value)}
                        style={{ fontSize: 'var(--text-sm)' }}
                      >
                        {Object.entries(STATUS_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
                        Priority
                      </label>
                      <select
                        className="input"
                        value={(promoteData[capture.id] || {}).priority || '2'}
                        onChange={(e) => updatePromoteField(capture.id, 'priority', e.target.value)}
                        style={{ fontSize: 'var(--text-sm)' }}
                      >
                        {Object.entries(PRIORITY_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
                        Due Date
                      </label>
                      <input
                        className="input"
                        type="date"
                        value={(promoteData[capture.id] || {}).dueDate || ''}
                        onChange={(e) => updatePromoteField(capture.id, 'dueDate', e.target.value)}
                        style={{ fontSize: 'var(--text-sm)' }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => handlePromote(capture.id)}
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '10px' }}
                  >
                    <ArrowRight size={14} />
                    Create Task
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {captures.length === 0 && (
          <div style={{ textAlign: 'center', padding: 'var(--space-16) var(--space-8)', color: 'var(--text-muted)' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <InboxIcon size={24} style={{ color: 'var(--accent-primary)' }} />
            </div>
            <div style={{ fontSize: 'var(--text-lg)', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '8px' }}>
              Inbox Clear
            </div>
            <p style={{ fontSize: 'var(--text-sm)', maxWidth: '320px', margin: '0 auto', lineHeight: '1.6' }}>
              Press{' '}
              <kbd
                style={{
                  padding: '2px 6px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-strong)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                }}
              >
                Ctrl+Shift+K
              </kbd>{' '}
              anytime to save a note for triage.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
