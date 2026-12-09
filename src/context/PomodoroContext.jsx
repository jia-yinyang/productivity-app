import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { pomodoroStore } from '../db/store';
import { TIMER_STATES, POMODORO_DEFAULTS } from '../utils/constants';

import { api } from '../utils/api';

const PomodoroContext = createContext(null);

export function PomodoroProvider({ children }) {
  const [timerState, setTimerState] = useState(TIMER_STATES.IDLE);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(POMODORO_DEFAULTS.WORK_MINUTES * 60);
  const [sessionCount, setSessionCount] = useState(0);
  const [todaySessions, setTodaySessions] = useState([]);
  const [settings, setSettings] = useState({
    workMinutes: POMODORO_DEFAULTS.WORK_MINUTES,
    breakMinutes: POMODORO_DEFAULTS.BREAK_MINUTES,
    longBreakMinutes: POMODORO_DEFAULTS.LONG_BREAK_MINUTES,
    sessionsBeforeLongBreak: POMODORO_DEFAULTS.SESSIONS_BEFORE_LONG_BREAK,
  });

  const intervalRef = useRef(null);
  const onStateChangeRef = useRef(null);

  // Refresh today's session data
  useEffect(() => {
    setTodaySessions(pomodoroStore.getTodaySessions());
  }, [sessionCount]);

  // The timer tick
  useEffect(() => {
    if (timerState === TIMER_STATES.WORK || timerState === TIMER_STATES.BREAK) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            handleIntervalComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [timerState]);

  const handleIntervalComplete = useCallback(() => {
    if (timerState === TIMER_STATES.WORK) {
      // Log the completed work session
      if (activeTaskId) {
        const session = pomodoroStore.log(activeTaskId, settings.workMinutes);
        api.createSession(session).catch(err => console.warn('Backend sync failed:', err));
      }
      const newCount = sessionCount + 1;
      setSessionCount(newCount);

      // Determine break duration
      const isLongBreak = newCount % settings.sessionsBeforeLongBreak === 0;
      const breakMins = isLongBreak ? settings.longBreakMinutes : settings.breakMinutes;

      setTimeRemaining(breakMins * 60);
      setTimerState(TIMER_STATES.BREAK);
      onStateChangeRef.current?.(TIMER_STATES.BREAK);
    } else if (timerState === TIMER_STATES.BREAK) {
      // Break is over, start new work session
      setTimeRemaining(settings.workMinutes * 60);
      setTimerState(TIMER_STATES.WORK);
      onStateChangeRef.current?.(TIMER_STATES.WORK);
    }
  }, [timerState, activeTaskId, sessionCount, settings]);

  // ─── Controls ─────────────────────────────────

  const startFocus = useCallback((taskId) => {
    setActiveTaskId(taskId);
    setSessionCount(0);
    setTimeRemaining(settings.workMinutes * 60);
    setTimerState(TIMER_STATES.WORK);
    onStateChangeRef.current?.(TIMER_STATES.WORK);
  }, [settings]);

  const pause = useCallback(() => {
    if (timerState === TIMER_STATES.WORK || timerState === TIMER_STATES.BREAK) {
      setTimerState(TIMER_STATES.PAUSED);
      onStateChangeRef.current?.(TIMER_STATES.PAUSED);
    }
  }, [timerState]);

  const resume = useCallback(() => {
    if (timerState === TIMER_STATES.PAUSED) {
      // Resume to whatever state was active before pause
      const resumeState = timeRemaining <= settings.breakMinutes * 60 && sessionCount > 0
        ? TIMER_STATES.BREAK
        : TIMER_STATES.WORK;
      setTimerState(resumeState);
      onStateChangeRef.current?.(resumeState);
    }
  }, [timerState, timeRemaining, sessionCount, settings]);

  const togglePause = useCallback(() => {
    if (timerState === TIMER_STATES.PAUSED) {
      resume();
    } else if (timerState === TIMER_STATES.WORK || timerState === TIMER_STATES.BREAK) {
      pause();
    }
  }, [timerState, pause, resume]);

  const skipInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    handleIntervalComplete();
  }, [handleIntervalComplete]);

  const stopFocus = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    setTimerState(TIMER_STATES.IDLE);
    setActiveTaskId(null);
    setTimeRemaining(settings.workMinutes * 60);
    setSessionCount(0);
    onStateChangeRef.current?.(TIMER_STATES.IDLE);
  }, [settings]);

  const updateSettings = useCallback((newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  }, []);

  const registerStateChangeListener = useCallback((callback) => {
    onStateChangeRef.current = callback;
  }, []);

  // Computed values
  const totalMinutesToday = pomodoroStore.getTotalMinutesToday();
  const isActive = timerState !== TIMER_STATES.IDLE;

  const value = {
    timerState,
    activeTaskId,
    timeRemaining,
    sessionCount,
    settings,
    isActive,
    todaySessions,
    totalMinutesToday,
    startFocus,
    pause,
    resume,
    togglePause,
    skipInterval,
    stopFocus,
    updateSettings,
    registerStateChangeListener,
  };

  return (
    <PomodoroContext.Provider value={value}>
      {children}
    </PomodoroContext.Provider>
  );
}

export function usePomodoro() {
  const ctx = useContext(PomodoroContext);
  if (!ctx) throw new Error('usePomodoro must be used within PomodoroProvider');
  return ctx;
}

export default PomodoroContext;
