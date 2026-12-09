import React, { useState, useEffect } from 'react';
import { usePomodoro } from '../../context/PomodoroContext';
import { useTasks } from '../../context/TaskContext';
import { api, API_BASE_URL } from '../../utils/api';
import { X, Settings, Database, RefreshCw, Volume2, Shield } from 'lucide-react';

export default function SettingsModal({ onClose }) {
  const { settings: pomodoroSettings, updateSettings } = usePomodoro();
  const {
    isServerOnline,
    bgChecksEnabled,
    setBgChecksEnabled,
    checkServerNow,
    syncFromServer,
  } = useTasks();

  const [activeTab, setActiveTab] = useState('pomodoro');

  const [workMins, setWorkMins] = useState(pomodoroSettings.workMinutes);
  const [breakMins, setBreakMins] = useState(pomodoroSettings.breakMinutes);
  const [longBreakMins, setLongBreakMins] = useState(pomodoroSettings.longBreakMinutes);
  const [sessionsBeforeLong, setSessionsBeforeLong] = useState(
    pomodoroSettings.sessionsBeforeLongBreak
  );

  const [serverStats, setServerStats] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isHandlingProcess, setIsHandlingProcess] = useState(false);

  const isElectron = !!window.flowstateEnv?.isElectron;

  useEffect(() => {
    if (activeTab === 'server') {
      refreshServerStats();
    }
  }, [activeTab, isServerOnline]);

  const refreshServerStats = async () => {
    const stats = await checkServerNow();
    setServerStats(stats);
  };

  const handleSavePomodoro = () => {
    updateSettings({
      workMinutes: Number(workMins),
      breakMinutes: Number(breakMins),
      longBreakMinutes: Number(longBreakMins),
      sessionsBeforeLongBreak: Number(sessionsBeforeLong),
    });
    onClose();
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    await syncFromServer();
    await refreshServerStats();
    setIsSyncing(false);
  };

  const handleServerAction = async (action) => {
    setIsHandlingProcess(true);
    try {
      if (action === 'start') {
        await api.startServer();
      } else if (action === 'stop') {
        await api.shutdownServer();
      } else if (action === 'restart') {
        await api.restartServer();
      }
      setTimeout(async () => {
        await refreshServerStats();
        setIsHandlingProcess(false);
      }, 1000);
    } catch {
      setIsHandlingProcess(false);
    }
  };

  const resolvedApiUrl =
    API_BASE_URL.startsWith('/') && typeof window !== 'undefined'
      ? `${window.location.origin}${API_BASE_URL}`
      : API_BASE_URL;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="System Configuration"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '540px',
          maxWidth: '92vw',
          maxHeight: '85vh',
          borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-strong)',
          backgroundColor: 'var(--bg-surface)',
          boxShadow: 'var(--shadow-xl)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'var(--space-4) var(--space-5)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Settings size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-heading)',
                fontWeight: '700',
                fontSize: 'var(--text-md)',
                letterSpacing: '-0.01em',
              }}
            >
              System Configuration
            </h2>
          </div>
          <button
            onClick={onClose}
            className="btn-icon"
            aria-label="Close settings"
            style={{ width: '28px', height: '28px', color: 'var(--text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Sidebar & Panels */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Tabs bar */}
          <div
            style={{
              width: '148px',
              borderRight: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-base)',
              padding: 'var(--space-3) var(--space-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            {[
              { id: 'pomodoro', label: 'Pomodoro', icon: Settings },
              { id: 'audio', label: 'Preferences', icon: Volume2 },
              { id: 'server', label: 'Server Mgr', icon: Database },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '8px 12px',
                  backgroundColor: activeTab === tab.id ? 'var(--accent-tint)' : 'transparent',
                  border:
                    activeTab === tab.id
                      ? '1px solid var(--border-default)'
                      : '1px solid transparent',
                  borderRadius: 'var(--radius-md)',
                  color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: 'var(--text-xs)',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  textAlign: 'left',
                  transition: 'background-color var(--transition-fast), color var(--transition-fast)',
                }}
              >
                <tab.icon
                  size={13}
                  style={{ color: activeTab === tab.id ? 'var(--accent-primary-light)' : 'inherit' }}
                />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Panel Content */}
          <div style={{ flex: 1, padding: 'var(--space-5)', overflowY: 'auto', textAlign: 'left' }}>
            {activeTab === 'pomodoro' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <h3 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: '700' }}>
                  Pomodoro Intervals
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <div>
                    <label
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        display: 'block',
                        marginBottom: '6px',
                      }}
                    >
                      Deep Work Session (Minutes)
                    </label>
                    <input
                      type="number"
                      className="input"
                      value={workMins}
                      onChange={(e) => setWorkMins(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                    <div>
                      <label
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: '700',
                          color: 'var(--text-muted)',
                          textTransform: 'uppercase',
                          display: 'block',
                          marginBottom: '6px',
                        }}
                      >
                        Short Break (Mins)
                      </label>
                      <input
                        type="number"
                        className="input"
                        value={breakMins}
                        onChange={(e) => setBreakMins(e.target.value)}
                      />
                    </div>
                    <div>
                      <label
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: '700',
                          color: 'var(--text-muted)',
                          textTransform: 'uppercase',
                          display: 'block',
                          marginBottom: '6px',
                        }}
                      >
                        Long Break (Mins)
                      </label>
                      <input
                        type="number"
                        className="input"
                        value={longBreakMins}
                        onChange={(e) => setLongBreakMins(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        display: 'block',
                        marginBottom: '6px',
                      }}
                    >
                      Work Cycles Before Long Break
                    </label>
                    <input
                      type="number"
                      className="input"
                      value={sessionsBeforeLong}
                      onChange={(e) => setSessionsBeforeLong(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  onClick={handleSavePomodoro}
                  className="btn btn-primary"
                  style={{ marginTop: 'var(--space-2)', padding: '10px 16px' }}
                >
                  Save & Apply Settings
                </button>
              </div>
            )}

            {activeTab === 'audio' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <h3 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: '700' }}>
                  Automation Preferences
                </h3>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-3)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-default)',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ paddingRight: 'var(--space-3)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: '700' }}>
                      Audio Automation
                    </span>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>
                      Play ambient soundscapes automatically when starting a focus session.
                    </p>
                  </div>
                  <input type="checkbox" className="checkbox" defaultChecked />
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-3)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-default)',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ paddingRight: 'var(--space-3)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: '700' }}>
                      Mute on Break
                    </span>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>
                      Pause active audio when the work cycle transitions into a break.
                    </p>
                  </div>
                  <input type="checkbox" className="checkbox" defaultChecked />
                </label>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                    padding: 'var(--space-3)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-base)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Shield size={14} style={{ color: 'var(--accent-primary)' }} />
                  <span style={{ fontSize: '0.7rem', fontWeight: '500' }}>
                    Web Audio synthesis runs locally in-browser without external media streams.
                  </span>
                </div>
              </div>
            )}

            {activeTab === 'server' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: '700' }}>
                    Server Monitor
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: 'var(--radius-full)',
                      backgroundColor: isServerOnline
                        ? 'rgba(52, 211, 153, 0.12)'
                        : 'rgba(248, 113, 113, 0.12)',
                      border: isServerOnline
                        ? '1px solid rgba(52, 211, 153, 0.4)'
                        : '1px solid rgba(248, 113, 113, 0.4)',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: isServerOnline ? '#34d399' : '#f87171',
                      }}
                    />
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        color: isServerOnline ? '#34d399' : '#f87171',
                      }}
                    >
                      {isServerOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--bg-base)',
                    border: '1px solid var(--border-default)',
                    borderRadius: 'var(--radius-md)',
                    padding: 'var(--space-3)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-2)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Shell Mode:</span>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {isElectron ? 'Electron Desktop' : 'Web Browser'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>REST API URL:</span>
                    <span style={{ color: 'var(--accent-primary-light)', wordBreak: 'break-all' }}>
                      {resolvedApiUrl}
                    </span>
                  </div>
                  {isServerOnline && serverStats?.rssMB !== undefined && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Memory (RSS):</span>
                      <span style={{ color: 'var(--text-primary)' }}>
                        {serverStats.rssMB} / {serverStats.maxMemoryMB || 256} MB
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Database Path:</span>
                    <span style={{ color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                      {serverStats?.dbPath || 'fallback-localstorage'}
                    </span>
                  </div>
                  {isServerOnline && serverStats?.uptime !== undefined && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Server Uptime:</span>
                      <span style={{ color: 'var(--text-primary)' }}>
                        {Math.round(serverStats.uptime)}s
                      </span>
                    </div>
                  )}
                </div>

                {/* Background checks toggle */}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-3)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-default)',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ paddingRight: 'var(--space-3)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: '700' }}>
                      Background Health Checks
                    </span>
                    <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: 0 }}>
                      {bgChecksEnabled
                        ? 'Polls server status while tab is active. Turn off to stop background requests.'
                        : 'Paused. Use Check Status below to inspect manually.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={bgChecksEnabled}
                    onChange={(e) => setBgChecksEnabled(e.target.checked)}
                  />
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button
                      onClick={refreshServerStats}
                      className="btn btn-secondary"
                      style={{ flex: 1, fontSize: 'var(--text-xs)' }}
                    >
                      Check Status
                    </button>
                    <button
                      onClick={handleSyncNow}
                      disabled={!isServerOnline || isSyncing}
                      className="btn btn-secondary"
                      style={{
                        flex: 1,
                        fontSize: 'var(--text-xs)',
                        opacity: isServerOnline ? 1 : 0.5,
                        cursor: isServerOnline ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <RefreshCw size={12} />
                      {isSyncing ? 'Syncing...' : 'Re-Sync Data'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button
                      onClick={() => handleServerAction('start')}
                      disabled={isServerOnline || isHandlingProcess || !isElectron}
                      className="btn btn-secondary"
                      style={{
                        flex: 1,
                        fontSize: '0.72rem',
                        opacity: !isServerOnline && isElectron ? 1 : 0.45,
                        cursor:
                          !isServerOnline && !isHandlingProcess && isElectron
                            ? 'pointer'
                            : 'not-allowed',
                      }}
                    >
                      Start
                    </button>

                    <button
                      onClick={() => handleServerAction('stop')}
                      disabled={!isServerOnline || isHandlingProcess}
                      className="btn btn-danger"
                      style={{
                        flex: 1,
                        fontSize: '0.72rem',
                        opacity: isServerOnline ? 1 : 0.45,
                        cursor: isServerOnline && !isHandlingProcess ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Stop
                    </button>

                    <button
                      onClick={() => handleServerAction('restart')}
                      disabled={!isServerOnline || isHandlingProcess || !isElectron}
                      className="btn btn-secondary"
                      style={{
                        flex: 1,
                        fontSize: '0.72rem',
                        opacity: isServerOnline && isElectron ? 1 : 0.45,
                        cursor:
                          isServerOnline && !isHandlingProcess && isElectron
                            ? 'pointer'
                            : 'not-allowed',
                      }}
                    >
                      Restart
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
