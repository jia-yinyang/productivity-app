import React, { useState, useEffect, useCallback } from 'react';
import Titlebar from './Titlebar';
import Sidebar from './Sidebar';
import KanbanBoard from '../kanban/KanbanBoard';
import ListView from '../list/ListView';
import InboxPanel from '../inbox/InboxPanel';
import FocusMode from '../pomodoro/FocusMode';
import QuickCaptureOverlay from '../capture/QuickCaptureOverlay';
import { VIEWS } from '../../utils/constants';
import { usePomodoro } from '../../context/PomodoroContext';

import SoundscapeMixer from '../audio/SoundscapeMixer';
import SettingsModal from './SettingsModal';

export default function AppShell() {
  const [activeView, setActiveView] = useState(VIEWS.KANBAN);
  const [showCapture, setShowCapture] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previousView, setPreviousView] = useState(VIEWS.KANBAN);
  const { isActive: isFocusActive } = usePomodoro();

  // Keyboard shortcut for quick capture
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toUpperCase() === 'K') {
        e.preventDefault();
        setShowCapture(true);
      }
      if (e.key === 'Escape' && showCapture) {
        setShowCapture(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showCapture]);

  // Register Electron global shortcut listener once with proper cleanup
  useEffect(() => {
    if (!window.flowstateEnv?.onQuickCapture) return undefined;
    const unsubscribe = window.flowstateEnv.onQuickCapture(() => {
      setShowCapture(true);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const handleViewChange = useCallback(
    (view) => {
      setPreviousView(activeView);
      setActiveView(view);
    },
    [activeView]
  );

  // Auto-switch to focus view when pomodoro starts
  useEffect(() => {
    if (isFocusActive && activeView !== VIEWS.FOCUS) {
      setPreviousView(activeView);
      setActiveView(VIEWS.FOCUS);
    }
  }, [isFocusActive, activeView]);

  const handleCaptureSubmit = useCallback(() => {
    setShowCapture(false);
  }, []);

  const renderView = () => {
    switch (activeView) {
      case VIEWS.KANBAN:
        return <KanbanBoard />;
      case VIEWS.LIST:
        return <ListView />;
      case VIEWS.INBOX:
        return <InboxPanel />;
      case VIEWS.FOCUS:
        return <FocusMode onExit={() => setActiveView(previousView)} />;
      case VIEWS.AUDIO:
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 'var(--space-8)',
              overflowY: 'auto',
            }}
          >
            <div style={{ width: '100%', maxWidth: '520px' }}>
              <SoundscapeMixer />
            </div>
          </div>
        );
      default:
        return <KanbanBoard />;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-deep)',
      }}
    >
      <Titlebar />

      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
        }}
      >
        <Sidebar
          activeView={activeView}
          onViewChange={handleViewChange}
          onSettingsClick={() => setSettingsOpen(true)}
        />

        <main
          style={{
            flex: 1,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {renderView()}
        </main>
      </div>

      {showCapture && (
        <QuickCaptureOverlay
          onClose={() => setShowCapture(false)}
          onSubmit={handleCaptureSubmit}
        />
      )}

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
