// Database layer using localStorage for web-first MVP
// This abstraction can be swapped for sql.js (Electron) or IndexedDB later

import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEYS = {
  TASKS: 'flowstate_tasks',
  SUBTASKS: 'flowstate_subtasks',
  CAPTURES: 'flowstate_captures',
  SESSIONS: 'flowstate_sessions',
  AUDIO_SETTINGS: 'flowstate_audio_settings',
};

function load(key) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function save(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// ─── Task Store ───────────────────────────────────────────

export const taskStore = {
  getAll() {
    return load(STORAGE_KEYS.TASKS);
  },

  getByStatus(status) {
    return load(STORAGE_KEYS.TASKS).filter(t => t.status === status);
  },

  getById(id) {
    return load(STORAGE_KEYS.TASKS).find(t => t.id === id) || null;
  },

  create(data) {
    const tasks = load(STORAGE_KEYS.TASKS);
    const task = {
      id: uuidv4(),
      title: data.title || 'Untitled Task',
      description: data.description || '',
      status: data.status || 'inbox',
      priority: data.priority ?? 2,
      estimatedPomodoros: data.estimatedPomodoros ?? 1,
      actualPomodoros: 0,
      dueDate: data.dueDate || null,
      sortOrder: data.sortOrder ?? tasks.filter(t => t.status === (data.status || 'inbox')).length,
      tags: data.tags || [],
      referenceLinks: data.referenceLinks || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    tasks.push(task);
    save(STORAGE_KEYS.TASKS, tasks);
    return task;
  },

  update(id, fields) {
    const tasks = load(STORAGE_KEYS.TASKS);
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...fields, updatedAt: new Date().toISOString() };
    save(STORAGE_KEYS.TASKS, tasks);
    return tasks[idx];
  },

  delete(id) {
    let tasks = load(STORAGE_KEYS.TASKS);
    tasks = tasks.filter(t => t.id !== id);
    save(STORAGE_KEYS.TASKS, tasks);
    // Also clean up subtasks and sessions
    subtaskStore.deleteForTask(id);
    pomodoroStore.deleteForTask(id);
  },

  moveTask(id, newStatus, newSortOrder) {
    const tasks = load(STORAGE_KEYS.TASKS);
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    tasks[idx].status = newStatus;
    tasks[idx].sortOrder = newSortOrder;
    tasks[idx].updatedAt = new Date().toISOString();
    save(STORAGE_KEYS.TASKS, tasks);
    return tasks[idx];
  },

  incrementPomodoro(id) {
    const tasks = load(STORAGE_KEYS.TASKS);
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    tasks[idx].actualPomodoros = (tasks[idx].actualPomodoros || 0) + 1;
    tasks[idx].updatedAt = new Date().toISOString();
    save(STORAGE_KEYS.TASKS, tasks);
    return tasks[idx];
  },
};

// ─── Subtask Store ────────────────────────────────────────

export const subtaskStore = {
  getForTask(taskId) {
    return load(STORAGE_KEYS.SUBTASKS)
      .filter(s => s.taskId === taskId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  },

  add(taskId, title) {
    const subtasks = load(STORAGE_KEYS.SUBTASKS);
    const existing = subtasks.filter(s => s.taskId === taskId);
    const subtask = {
      id: uuidv4(),
      taskId,
      title,
      completed: false,
      sortOrder: existing.length,
      createdAt: new Date().toISOString(),
    };
    subtasks.push(subtask);
    save(STORAGE_KEYS.SUBTASKS, subtasks);
    return subtask;
  },

  toggle(id) {
    const subtasks = load(STORAGE_KEYS.SUBTASKS);
    const idx = subtasks.findIndex(s => s.id === id);
    if (idx === -1) return null;
    subtasks[idx].completed = !subtasks[idx].completed;
    save(STORAGE_KEYS.SUBTASKS, subtasks);
    return subtasks[idx];
  },

  update(id, fields) {
    const subtasks = load(STORAGE_KEYS.SUBTASKS);
    const idx = subtasks.findIndex(s => s.id === id);
    if (idx === -1) return null;
    subtasks[idx] = { ...subtasks[idx], ...fields };
    save(STORAGE_KEYS.SUBTASKS, subtasks);
    return subtasks[idx];
  },

  delete(id) {
    let subtasks = load(STORAGE_KEYS.SUBTASKS);
    subtasks = subtasks.filter(s => s.id !== id);
    save(STORAGE_KEYS.SUBTASKS, subtasks);
  },

  deleteForTask(taskId) {
    let subtasks = load(STORAGE_KEYS.SUBTASKS);
    subtasks = subtasks.filter(s => s.taskId !== taskId);
    save(STORAGE_KEYS.SUBTASKS, subtasks);
  },

  getCompletionStats(taskId) {
    const subtasks = load(STORAGE_KEYS.SUBTASKS).filter(s => s.taskId === taskId);
    const total = subtasks.length;
    const completed = subtasks.filter(s => s.completed).length;
    return { total, completed, percent: total > 0 ? Math.round((completed / total) * 100) : 0 };
  },
};

// ─── Quick Capture Store ──────────────────────────────────

export const captureStore = {
  getAll() {
    return load(STORAGE_KEYS.CAPTURES).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  },

  add(rawText) {
    const captures = load(STORAGE_KEYS.CAPTURES);
    const item = {
      id: uuidv4(),
      rawText,
      createdAt: new Date().toISOString(),
    };
    captures.push(item);
    save(STORAGE_KEYS.CAPTURES, captures);
    return item;
  },

  promote(id, taskData = {}) {
    const captures = load(STORAGE_KEYS.CAPTURES);
    const capture = captures.find(c => c.id === id);
    if (!capture) return null;

    // Create a full task from the capture text
    const task = taskStore.create({
      title: taskData.title || capture.rawText,
      status: taskData.status || 'todo',
      priority: taskData.priority ?? 2,
      dueDate: taskData.dueDate || null,
      ...taskData,
    });

    // Remove from captures
    const remaining = captures.filter(c => c.id !== id);
    save(STORAGE_KEYS.CAPTURES, remaining);
    return task;
  },

  delete(id) {
    let captures = load(STORAGE_KEYS.CAPTURES);
    captures = captures.filter(c => c.id !== id);
    save(STORAGE_KEYS.CAPTURES, captures);
  },

  count() {
    return load(STORAGE_KEYS.CAPTURES).length;
  },
};

// ─── Pomodoro Session Store ───────────────────────────────

export const pomodoroStore = {
  log(taskId, durationMinutes) {
    const sessions = load(STORAGE_KEYS.SESSIONS);
    const session = {
      id: uuidv4(),
      taskId,
      durationMinutes,
      completedAt: new Date().toISOString(),
    };
    sessions.push(session);
    save(STORAGE_KEYS.SESSIONS, sessions);

    // Auto-increment task pomodoro count
    taskStore.incrementPomodoro(taskId);
    return session;
  },

  getForTask(taskId) {
    return load(STORAGE_KEYS.SESSIONS)
      .filter(s => s.taskId === taskId)
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  },

  getTodaySessions() {
    const today = new Date().toISOString().split('T')[0];
    return load(STORAGE_KEYS.SESSIONS).filter(
      s => s.completedAt.startsWith(today)
    );
  },

  getTotalMinutesToday() {
    return this.getTodaySessions().reduce((sum, s) => sum + s.durationMinutes, 0);
  },

  deleteForTask(taskId) {
    let sessions = load(STORAGE_KEYS.SESSIONS);
    sessions = sessions.filter(s => s.taskId !== taskId);
    save(STORAGE_KEYS.SESSIONS, sessions);
  },
};

// ─── Audio Settings Store ─────────────────────────────────

export const audioSettingsStore = {
  get() {
    const settings = localStorage.getItem(STORAGE_KEYS.AUDIO_SETTINGS);
    if (settings) return JSON.parse(settings);
    return {
      automationEnabled: true,
      workPlaylistUri: 'spotify:playlist:37i9dQZF1DWWQRwui0S6X1',
      breakPlaylistUri: 'spotify:playlist:37i9dQZF1DZ06evO2v9S0A',
      soundscapePreset: { pinkNoise: 0, rain: 0.5, thunder: 0, coffeeShop: 0 },
      masterVolume: 0.7,
    };
  },

  save(settings) {
    localStorage.setItem(STORAGE_KEYS.AUDIO_SETTINGS, JSON.stringify(settings));
  },
};
