import {
  LayoutGrid, List, Inbox, Timer, Settings, Music
} from 'lucide-react';
import { VIEWS } from '../../utils/constants';
import { useTasks } from '../../context/TaskContext';
import { usePomodoro } from '../../context/PomodoroContext';

const NAV_ITEMS = [
  { id: VIEWS.KANBAN, icon: LayoutGrid, label: 'Kanban' },
  { id: VIEWS.LIST, icon: List, label: 'List' },
  { id: VIEWS.INBOX, icon: Inbox, label: 'Inbox' },
  { id: VIEWS.AUDIO, icon: Music, label: 'Audio' },
  { id: VIEWS.FOCUS, icon: Timer, label: 'Focus' },
];

export default function Sidebar({ activeView, onViewChange, onSettingsClick }) {
  const { captureCount } = useTasks();
  const { isActive } = usePomodoro();

  return (
    <nav
      aria-label="Primary navigation"
      style={{
        width: isActive ? '56px' : '64px',
        height: '100%',
        backgroundColor: 'var(--bg-base)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 'var(--space-4)',
        paddingBottom: 'var(--space-4)',
        transition: 'width var(--transition-base)',
        flexShrink: 0,
      }}
    >
      {/* Navigation items */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
          flex: 1,
        }}
      >
        {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
          const isActiveItem = activeView === id;
          const showBadge = id === VIEWS.INBOX && captureCount > 0;
          const isFocusActive = id === VIEWS.FOCUS && isActive;

          return (
            <button
              key={id}
              id={`nav-${id}`}
              onClick={() => onViewChange(id)}
              className="tooltip"
              data-tooltip={label}
              aria-label={label}
              aria-current={isActiveItem ? 'page' : undefined}
              style={{
                width: '44px',
                height: '44px',
                border: isActiveItem ? '1px solid var(--border-default)' : '1px solid transparent',
                borderRadius: 'var(--radius-md)',
                backgroundColor: isActiveItem || isFocusActive ? 'var(--accent-tint)' : 'transparent',
                color: isActiveItem || isFocusActive ? 'var(--accent-primary-light)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                transition: 'background-color var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast)',
              }}
              onMouseEnter={(e) => {
                if (!isActiveItem && !isFocusActive) {
                  e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActiveItem && !isFocusActive) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }
              }}
            >
              <Icon size={20} />

              {isActiveItem && (
                <div
                  style={{
                    position: 'absolute',
                    left: '-8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '3px',
                    height: '20px',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--accent-primary)',
                  }}
                />
              )}

              {showBadge && (
                <span
                  className="badge-count"
                  style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                  }}
                >
                  {captureCount > 9 ? '9+' : captureCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom settings */}
      <button
        id="btn-settings"
        onClick={onSettingsClick}
        className="btn-icon tooltip"
        data-tooltip="Settings"
        aria-label="Settings"
        style={{ width: '44px', height: '44px', borderRadius: 'var(--radius-md)' }}
      >
        <Settings size={18} />
      </button>
    </nav>
  );
}
