import { app, BrowserWindow, ipcMain, globalShortcut } from 'electron';
import path from 'path';
import fs from 'fs';
import net from 'net';
import http from 'http';
import { fileURLToPath } from 'url';
import { fork, exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SERVER_PORT = 3001;
const DEV_URL = 'http://127.0.0.1:5173';
const DIST_INDEX = path.join(__dirname, '../dist/index.html');

let mainWindow = null;
let popoutWindow = null;
let serverProcess = null;

function isPortListening(port, host = '127.0.0.1', timeoutMs = 300) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (ok) => {
      try { socket.destroy(); } catch {}
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function waitForUrl(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await new Promise((resolve) => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 500);
      });
      req.setTimeout(500, () => {
        req.destroy();
        resolve(false);
      });
      req.on('error', () => resolve(false));
    });
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function startBackendServer() {
  if (serverProcess) return;
  if (await isPortListening(SERVER_PORT)) {
    console.log(`FlowState server already active on port ${SERVER_PORT}; reusing.`);
    return;
  }
  const serverPath = path.join(__dirname, '../src/server/server.js');
  try {
    serverProcess = fork(serverPath, [], {
      execArgv: ['--max-old-space-size=160'],
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: String(SERVER_PORT),
        MAX_MEMORY_MB: '256',
      },
      silent: false,
    });
    serverProcess.on('exit', () => {
      serverProcess = null;
    });
    console.log('Background Express API server child process started.');
  } catch (error) {
    console.error('Failed to spin up local API server:', error);
  }
}

function stopBackendServer() {
  if (serverProcess) {
    try {
      serverProcess.kill('SIGINT');
    } catch {}
    serverProcess = null;
    console.log('Background Express API server child process stopped.');
  }
}

async function loadAppTarget(win, query = null) {
  const useDevServer = process.env.FLOWSTATE_DEV === '1';
  if (useDevServer) {
    const ready = await waitForUrl(DEV_URL, 15000);
    if (ready) {
      const suffix = query?.view ? `/?view=${encodeURIComponent(query.view)}` : '';
      await win.loadURL(`${DEV_URL}${suffix}`);
      return;
    }
  }
  if (fs.existsSync(DIST_INDEX)) {
    await win.loadFile(DIST_INDEX, query ? { query } : undefined);
  } else {
    const suffix = query?.view ? `/?view=${encodeURIComponent(query.view)}` : '';
    await win.loadURL(`http://127.0.0.1:${SERVER_PORT}${suffix}`);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 800,
    minHeight: 600,
    frame: true,
    backgroundColor: '#0c0d10',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.on('console-message', (_event, _level, message, line, sourceId) => {
    console.log(`[Renderer] ${message} (${path.basename(sourceId)}:${line})`);
  });

  loadAppTarget(mainWindow).catch((err) => {
    console.error('Failed to load renderer:', err);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── Electron App Lifecycle ──────────────────────────────

app.whenReady().then(async () => {
  await startBackendServer();
  createWindow();

  globalShortcut.register('CommandOrControl+Shift+K', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('global-shortcut-capture');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  stopBackendServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  stopBackendServer();
});

// ─── Window Titlebar Frame IPC Triggers ──────────────────

ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

// ─── Manual Server Controller IPC Handlers ────────────────

ipcMain.handle('server:status', async () => {
  if (serverProcess) return 'running';
  return (await isPortListening(SERVER_PORT)) ? 'running' : 'stopped';
});

ipcMain.handle('server:start', async () => {
  if (!serverProcess && !(await isPortListening(SERVER_PORT))) {
    await startBackendServer();
    return { success: true };
  }
  return { success: false, reason: 'Server is already running.' };
});

ipcMain.handle('server:stop', () => {
  if (serverProcess) {
    stopBackendServer();
    return { success: true };
  }
  return { success: false, reason: 'Server is not managed by Electron.' };
});

ipcMain.handle('server:restart', () => {
  stopBackendServer();
  setTimeout(() => {
    startBackendServer();
  }, 300);
  return { success: true };
});

// ─── Desktop Media Integration IPC Listeners (Windows PowerShell) ───

ipcMain.on('desktop-media:playPause', () => {
  exec('powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]179)"');
});

ipcMain.on('desktop-media:next', () => {
  exec('powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]176)"');
});

ipcMain.on('desktop-media:prev', () => {
  exec('powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]177)"');
});

ipcMain.on('desktop-media:volumeUp', () => {
  exec('powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]175)"');
});

ipcMain.on('desktop-media:volumeDown', () => {
  exec('powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]174)"');
});

// ─── Picture-in-Picture Pop-out Floating Player IPC ──────────────────

function createPopoutWindow() {
  if (popoutWindow) {
    popoutWindow.focus();
    return;
  }

  popoutWindow = new BrowserWindow({
    width: 320,
    height: 140,
    resizable: false,
    frame: false,
    alwaysOnTop: true,
    backgroundColor: '#111318',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  loadAppTarget(popoutWindow, { view: 'popout' }).catch((err) => {
    console.error('Failed to load popout:', err);
  });

  popoutWindow.on('closed', () => {
    popoutWindow = null;
  });
}

ipcMain.on('window-popout:open', () => {
  createPopoutWindow();
});

ipcMain.on('window-popout:close', () => {
  if (popoutWindow) {
    popoutWindow.close();
  }
});
