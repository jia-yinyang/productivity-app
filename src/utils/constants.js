// Utility constants shared across the app

export const STATUSES = {
  INBOX: 'inbox',
  TODO: 'todo',
  IN_PROGRESS: 'in-progress',
  DONE: 'done',
};

export const STATUS_LABELS = {
  [STATUSES.INBOX]: 'Inbox',
  [STATUSES.TODO]: 'To-Do',
  [STATUSES.IN_PROGRESS]: 'In Progress',
  [STATUSES.DONE]: 'Done',
};

export const STATUS_COLORS = {
  [STATUSES.INBOX]: '#94a3b8',
  [STATUSES.TODO]: '#60a5fa',
  [STATUSES.IN_PROGRESS]: '#e08a3c',
  [STATUSES.DONE]: '#34d399',
};

export const PRIORITIES = {
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export const PRIORITY_LABELS = {
  [PRIORITIES.HIGH]: 'High',
  [PRIORITIES.MEDIUM]: 'Medium',
  [PRIORITIES.LOW]: 'Low',
};

export const PRIORITY_COLORS = {
  [PRIORITIES.HIGH]: '#f87171',
  [PRIORITIES.MEDIUM]: '#f59e0b',
  [PRIORITIES.LOW]: '#848d9c',
};

export const POMODORO_DEFAULTS = {
  WORK_MINUTES: 25,
  BREAK_MINUTES: 5,
  LONG_BREAK_MINUTES: 15,
  SESSIONS_BEFORE_LONG_BREAK: 4,
};

export const TIMER_STATES = {
  IDLE: 'idle',
  WORK: 'work',
  BREAK: 'break',
  PAUSED: 'paused',
};

export const VIEWS = {
  KANBAN: 'kanban',
  LIST: 'list',
  INBOX: 'inbox',
  FOCUS: 'focus',
  AUDIO: 'audio',
  CALENDAR: 'calendar',
};
