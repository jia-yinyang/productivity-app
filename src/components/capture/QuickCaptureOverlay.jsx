import React, { useState, useRef, useEffect } from 'react';
import { useTasks } from '../../context/TaskContext';
import { Zap } from 'lucide-react';

export default function QuickCaptureOverlay({ onClose, onSubmit }) {
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const { addCapture } = useTasks();

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(id);
  }, []);

  const handleSubmit = () => {
    if (text.trim()) {
      addCapture(text.trim());
      setText('');
      onSubmit?.();
    } else {
      onClose?.();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--bg-overlay)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '20vh',
        zIndex: 2000,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          padding: '0 var(--space-4)',
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-accent)',
            borderRadius: 'var(--radius-xl)',
            boxShadow: 'var(--shadow-xl)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: 'var(--space-3) var(--space-5)',
              borderBottom: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-base)',
            }}
          >
            <Zap size={12} style={{ color: 'var(--accent-primary)' }} />
            <span
              style={{
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: '600',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Quick Capture
            </span>
            <div style={{ flex: 1 }} />
            <span
              style={{
                fontSize: '0.65rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-muted)',
              }}
            >
              Enter to save | Esc to close
            </span>
          </div>

          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit();
              if (e.key === 'Escape') onClose?.();
            }}
            placeholder="Capture a task or note..."
            style={{
              width: '100%',
              padding: 'var(--space-5)',
              fontSize: 'var(--text-lg)',
              fontWeight: '500',
              fontFamily: 'var(--font-sans)',
              color: 'var(--text-primary)',
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              caretColor: 'var(--accent-primary)',
            }}
          />
        </div>

        {text.trim() && (
          <div
            style={{
              textAlign: 'center',
              marginTop: 'var(--space-3)',
              fontSize: 'var(--text-xs)',
              color: 'var(--text-secondary)',
            }}
          >
            Press Enter to save to Inbox
          </div>
        )}
      </div>
    </div>
  );
}
