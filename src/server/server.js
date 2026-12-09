import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3001);

const rawMaxMem = Number(process.env.MAX_MEMORY_MB ?? 256);
const MAX_MEMORY_MB = Number.isFinite(rawMaxMem)
  ? Math.min(1024, Math.max(100, rawMaxMem))
  : 256;

const rawIdleMin = Number(process.env.IDLE_TIMEOUT_MIN ?? 15);
const IDLE_TIMEOUT_MIN =
  Number.isFinite(rawIdleMin) && rawIdleMin >= 0 ? rawIdleMin : 15;

const DISABLE_WATCHDOG = process.env.DISABLE_WATCHDOG === '1';

const DIST_DIR = path.join(__dirname, '..', '..', 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');

// Setup database paths
const appDataBase =
  process.env.APPDATA ||
  (process.platform === 'darwin'
    ? path.join(process.env.HOME || '.', 'Library', 'Preferences')
    : path.join(process.env.HOME || '.', '.config'));
const DB_DIR = path.join(appDataBase, 'flowstate');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
const DB_PATH = path.join(DB_DIR, 'flowstate_db.json');

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// ─── Debounced JSON Database Helper ─────────────────────
let dbData = {
  tasks: [],
  subtasks: [],
  captures: [],
  sessions: [],
};

let saveTimeout = null;
let hasPendingWrite = false;

function flushDbSync() {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }
  if (!hasPendingWrite && fs.existsSync(DB_PATH)) {
    return;
  }
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(dbData, null, 2), 'utf-8');
    hasPendingWrite = false;
  } catch (error) {
    console.error('Error saving database:', error);
  }
}

function loadDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const content = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      dbData = {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
        captures: Array.isArray(parsed.captures) ? parsed.captures : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      };
    } else {
      hasPendingWrite = true;
      flushDbSync();
    }
  } catch (error) {
    console.error('Error loading database, initializing empty:', error);
  }
}

function saveDb() {
  hasPendingWrite = true;
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    saveTimeout = null;
    flushDbSync();
  }, 150);
}

loadDb();

// ─── Activity & Watchdog State ──────────────────────────
let lastActivity = Date.now();
let overLimitStreak = 0;
let shuttingDown = false;
let watchdogTimer = null;
let server = null;
const sockets = new Set();

function getPrivateMemoryMB(mem = process.memoryUsage()) {
  // Exclude ~88 MB of shared read-only OS DLLs / mapped node.exe image included in Windows RSS
  return (mem.heapTotal + mem.external) / (1024 * 1024) + 18;
}

function getStatusPayload() {
  const mem = process.memoryUsage();
  return {
    ok: true,
    status: 'online',
    pid: process.pid,
    uptime: process.uptime(),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryMB: Math.round(getPrivateMemoryMB(mem) * 10) / 10,
    rssMB: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMB: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
    maxMemoryMB: MAX_MEMORY_MB,
    idleSeconds: Math.floor((Date.now() - lastActivity) / 1000),
    idleTimeoutMin: IDLE_TIMEOUT_MIN,
    dbPath: DB_PATH,
    counts: {
      tasks: dbData.tasks.length,
      subtasks: dbData.subtasks.length,
      captures: dbData.captures.length,
      sessions: dbData.sessions.length,
    },
  };
}

// Track activity only for user/API calls, never health checks
app.use((req, _res, next) => {
  if (req.path !== '/__status' && req.path !== '/api/server/status') {
    lastActivity = Date.now();
  }
  next();
});

// ─── Control & Health Endpoints ─────────────────────────
app.get('/__status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getStatusPayload());
});

app.post('/__shutdown', (_req, res) => {
  res.json({ ok: true, shuttingDown: true });
  setImmediate(() => shutdown(0));
});

app.get('/api/server/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getStatusPayload());
});

// ─── CRUD API Routes ────────────────────────────────────
app.get('/api/tasks', (_req, res) => {
  res.json(dbData.tasks);
});

app.post('/api/tasks', (req, res) => {
  const task = req.body;
  if (!task || !task.id) {
    res.status(400).json({ error: 'Task ID is required' });
    return;
  }
  dbData.tasks.push(task);
  saveDb();
  res.status(201).json(task);
});

app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const fields = req.body || {};
  const idx = dbData.tasks.findIndex((t) => t.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  dbData.tasks[idx] = {
    ...dbData.tasks[idx],
    ...fields,
    updatedAt: new Date().toISOString(),
  };
  saveDb();
  res.json(dbData.tasks[idx]);
});

app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  dbData.tasks = dbData.tasks.filter((t) => t.id !== id);
  dbData.subtasks = dbData.subtasks.filter((s) => s.taskId !== id);
  dbData.sessions = dbData.sessions.filter((s) => s.taskId !== id);
  saveDb();
  res.json({ success: true });
});

app.get('/api/subtasks', (_req, res) => {
  res.json(dbData.subtasks);
});

app.post('/api/subtasks', (req, res) => {
  const subtask = req.body;
  dbData.subtasks.push(subtask);
  saveDb();
  res.status(201).json(subtask);
});

app.put('/api/subtasks/:id', (req, res) => {
  const { id } = req.params;
  const fields = req.body || {};
  const idx = dbData.subtasks.findIndex((s) => s.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Subtask not found' });
    return;
  }
  dbData.subtasks[idx] = { ...dbData.subtasks[idx], ...fields };
  saveDb();
  res.json(dbData.subtasks[idx]);
});

app.delete('/api/subtasks/:id', (req, res) => {
  const { id } = req.params;
  dbData.subtasks = dbData.subtasks.filter((s) => s.id !== id);
  saveDb();
  res.json({ success: true });
});

app.delete('/api/subtasks/task/:taskId', (req, res) => {
  const { taskId } = req.params;
  dbData.subtasks = dbData.subtasks.filter((s) => s.taskId !== taskId);
  saveDb();
  res.json({ success: true });
});

app.get('/api/captures', (_req, res) => {
  res.json(dbData.captures);
});

app.post('/api/captures', (req, res) => {
  const capture = req.body;
  dbData.captures.push(capture);
  saveDb();
  res.status(201).json(capture);
});

app.delete('/api/captures/:id', (req, res) => {
  const { id } = req.params;
  dbData.captures = dbData.captures.filter((c) => c.id !== id);
  saveDb();
  res.json({ success: true });
});

app.get('/api/sessions', (_req, res) => {
  res.json(dbData.sessions);
});

app.post('/api/sessions', (req, res) => {
  const session = req.body;
  dbData.sessions.push(session);
  saveDb();
  res.status(201).json(session);
});

app.post('/api/server/shutdown', (_req, res) => {
  res.json({ status: 'stopping' });
  setImmediate(() => shutdown(0));
});

// ─── Static Production Frontend ─────────────────────────
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { dotfiles: 'ignore' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/__')) {
      return next();
    }
    if (fs.existsSync(DIST_INDEX)) {
      res.sendFile(DIST_INDEX);
    } else {
      res.status(404).send('Production build not found. Run npm.cmd run build.');
    }
  });
}

// ─── Server Startup & Watchdog ──────────────────────────
server = app.listen(PORT, HOST, () => {
  console.log(
    `FlowState server listening on http://${HOST}:${PORT} (maxMem=${MAX_MEMORY_MB}MB, idle=${IDLE_TIMEOUT_MIN || 'off'}m)`
  );
  console.log(`Database saved at: ${DB_PATH}`);
});

server.keepAliveTimeout = 15_000;
server.headersTimeout = 20_000;

server.on('connection', (socket) => {
  sockets.add(socket);
  socket.on('close', () => {
    sockets.delete(socket);
  });
});

if (!DISABLE_WATCHDOG) {
  watchdogTimer = setInterval(() => {
    const mem = process.memoryUsage();
    const memMB = getPrivateMemoryMB(mem);

    if (memMB > MAX_MEMORY_MB) {
      overLimitStreak += 1;
      if (overLimitStreak >= 3) {
        console.log(
          `[server] Memory limit (${MAX_MEMORY_MB} MB) exceeded (${memMB.toFixed(1)} MB). Shutting down cleanly.`
        );
        shutdown(0);
        return;
      }
    } else {
      overLimitStreak = 0;
    }

    if (IDLE_TIMEOUT_MIN > 0) {
      const idleMs = Date.now() - lastActivity;
      if (idleMs >= IDLE_TIMEOUT_MIN * 60_000) {
        console.log(
          `[server] Idle for ${IDLE_TIMEOUT_MIN}m. Shutting down to save memory.`
        );
        shutdown(0);
      }
    }
  }, 10_000);
  watchdogTimer.unref();
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (watchdogTimer) {
    clearInterval(watchdogTimer);
    watchdogTimer = null;
  }
  flushDbSync();
  for (const socket of sockets) {
    try {
      socket.destroy();
    } catch {}
  }
  sockets.clear();
  if (server) {
    server.close(() => {
      process.exit(code);
    });
    setTimeout(() => process.exit(code), 2000).unref();
  } else {
    process.exit(code);
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
