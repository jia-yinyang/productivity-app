import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { taskStore, subtaskStore, captureStore } from '../db/store';
import { api } from '../utils/api';

const BG_CHECKS_KEY = 'flowstate_bg_checks';
const TaskContext = createContext(null);

export function TaskProvider({ children }) {
  const [tasks, setTasks] = useState([]);
  const [captures, setCaptures] = useState([]);
  const [subtasksMap, setSubtasksMap] = useState({});
  const [isServerOnline, setIsServerOnline] = useState(false);
  const [bgChecksEnabled, setBgChecksEnabledState] = useState(() => {
    try {
      return localStorage.getItem(BG_CHECKS_KEY) !== 'false';
    } catch {
      return true;
    }
  });

  const setBgChecksEnabled = useCallback((enabled) => {
    const next = Boolean(enabled);
    setBgChecksEnabledState(next);
    try {
      localStorage.setItem(BG_CHECKS_KEY, String(next));
    } catch {}
  }, []);

  const refreshTasks = useCallback(() => {
    const allTasks = taskStore.getAll();
    setTasks(allTasks);
    const map = {};
    allTasks.forEach((t) => {
      map[t.id] = subtaskStore.getForTask(t.id);
    });
    setSubtasksMap(map);
  }, []);

  const refreshCaptures = useCallback(() => {
    setCaptures(captureStore.getAll());
  }, []);

  const syncFromServer = useCallback(async () => {
    try {
      const status = await api.getStatus();
      if (status.online) {
        setIsServerOnline(true);
        const [serverTasks, serverSubtasks, serverCaptures] = await Promise.all([
          api.getTasks(),
          api.getSubtasks(),
          api.getCaptures(),
        ]);

        localStorage.setItem('flowstate_tasks', JSON.stringify(serverTasks));
        localStorage.setItem('flowstate_subtasks', JSON.stringify(serverSubtasks));
        localStorage.setItem('flowstate_captures', JSON.stringify(serverCaptures));

        const map = {};
        serverTasks.forEach((t) => {
          map[t.id] = serverSubtasks
            .filter((s) => s.taskId === t.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
        });

        setTasks(serverTasks);
        setSubtasksMap(map);
        setCaptures(serverCaptures);
      } else {
        setIsServerOnline(false);
      }
      return status;
    } catch (err) {
      console.warn('Backend sync failed on startup:', err);
      setIsServerOnline(false);
      return { online: false };
    }
  }, []);

  const checkServerNow = useCallback(async () => {
    const status = await api.getStatus();
    setIsServerOnline(status.online);
    return status;
  }, []);

  // Load initial data on mount
  useEffect(() => {
    refreshTasks();
    refreshCaptures();
    syncFromServer();
  }, [refreshTasks, refreshCaptures, syncFromServer]);

  // Periodic server health check (can be paused by user; paused when tab hidden)
  useEffect(() => {
    if (!bgChecksEnabled) {
      return undefined;
    }

    let timerId = null;
    let cancelled = false;

    const scheduleNext = (delayMs) => {
      if (cancelled) return;
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(checkStatus, delayMs);
    };

    const checkStatus = async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      const status = await api.getStatus();
      if (cancelled) return;
      setIsServerOnline(status.online);
      scheduleNext(status.online ? 10000 : 30000);
    };

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        checkStatus();
      } else if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    checkStatus();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [bgChecksEnabled]);

  // ─── Task operations ─────────────────────────
  const createTask = useCallback(
    (data) => {
      const task = taskStore.create(data);
      refreshTasks();
      api.createTask(task).catch((err) => console.warn('Backend sync fail:', err));
      return task;
    },
    [refreshTasks]
  );

  const updateTask = useCallback(
    (id, fields) => {
      const updated = taskStore.update(id, fields);
      refreshTasks();
      api.updateTask(id, fields).catch((err) => console.warn('Backend sync fail:', err));
      return updated;
    },
    [refreshTasks]
  );

  const deleteTask = useCallback(
    (id) => {
      taskStore.delete(id);
      refreshTasks();
      api.deleteTask(id).catch((err) => console.warn('Backend sync fail:', err));
    },
    [refreshTasks]
  );

  const moveTask = useCallback(
    (id, newStatus, newSortOrder) => {
      const updated = taskStore.moveTask(id, newStatus, newSortOrder);
      refreshTasks();
      if (updated) {
        api
          .updateTask(id, { status: newStatus, sortOrder: newSortOrder })
          .catch((err) => console.warn('Backend sync fail:', err));
      }
    },
    [refreshTasks]
  );

  // ─── Subtask operations ───────────────────────
  const addSubtask = useCallback(
    (taskId, title) => {
      const subtask = subtaskStore.add(taskId, title);
      refreshTasks();
      api.createSubtask(subtask).catch((err) => console.warn('Backend sync fail:', err));
    },
    [refreshTasks]
  );

  const toggleSubtask = useCallback(
    (subtaskId) => {
      const updated = subtaskStore.toggle(subtaskId);
      refreshTasks();
      if (updated) {
        api
          .updateSubtask(subtaskId, { completed: updated.completed })
          .catch((err) => console.warn('Backend sync fail:', err));
      }
    },
    [refreshTasks]
  );

  const deleteSubtask = useCallback(
    (subtaskId) => {
      subtaskStore.delete(subtaskId);
      refreshTasks();
      api.deleteSubtask(subtaskId).catch((err) => console.warn('Backend sync fail:', err));
    },
    [refreshTasks]
  );

  const getSubtaskStats = useCallback((taskId) => {
    return subtaskStore.getCompletionStats(taskId);
  }, []);

  // ─── Capture operations ───────────────────────
  const addCapture = useCallback(
    (rawText) => {
      const capture = captureStore.add(rawText);
      refreshCaptures();
      api.createCapture(capture).catch((err) => console.warn('Backend sync fail:', err));
    },
    [refreshCaptures]
  );

  const promoteCapture = useCallback(
    (id, taskData) => {
      const task = captureStore.promote(id, taskData);
      refreshCaptures();
      refreshTasks();

      api.deleteCapture(id).catch((err) => console.warn('Backend sync fail:', err));
      if (task) {
        api.createTask(task).catch((err) => console.warn('Backend sync fail:', err));
      }
      return task;
    },
    [refreshCaptures, refreshTasks]
  );

  const deleteCapture = useCallback(
    (id) => {
      captureStore.delete(id);
      refreshCaptures();
      api.deleteCapture(id).catch((err) => console.warn('Backend sync fail:', err));
    },
    [refreshCaptures]
  );

  const value = {
    tasks,
    captures,
    subtasksMap,
    isServerOnline,
    bgChecksEnabled,
    setBgChecksEnabled,
    checkServerNow,
    createTask,
    updateTask,
    deleteTask,
    moveTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    getSubtaskStats,
    addCapture,
    promoteCapture,
    deleteCapture,
    refreshTasks,
    syncFromServer,
    captureCount: captures.length,
  };

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTasks() {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTasks must be used within TaskProvider');
  return ctx;
}

export default TaskContext;
