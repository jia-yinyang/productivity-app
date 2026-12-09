const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('flowstateEnv', {
  isElectron: true,

  // Window frame actions
  windowActions: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
  },

  // Manual Express API process controls
  serverControl: {
    status: () => ipcRenderer.invoke('server:status'),
    start: () => ipcRenderer.invoke('server:start'),
    stop: () => ipcRenderer.invoke('server:stop'),
    restart: () => ipcRenderer.invoke('server:restart'),
  },

  // OS global shortcut listener for quick capture (returns unsubscribe fn)
  onQuickCapture: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('global-shortcut-capture', handler);
    return () => ipcRenderer.removeListener('global-shortcut-capture', handler);
  },

  // Desktop Media Automation (Windows PowerShell)
  desktopMedia: {
    playPause: () => ipcRenderer.send('desktop-media:playPause'),
    next: () => ipcRenderer.send('desktop-media:next'),
    prev: () => ipcRenderer.send('desktop-media:prev'),
    volumeUp: () => ipcRenderer.send('desktop-media:volumeUp'),
    volumeDown: () => ipcRenderer.send('desktop-media:volumeDown'),
  },

  // Picture-in-Picture Pop-out Floating Player
  popout: {
    open: () => ipcRenderer.send('window-popout:open'),
    close: () => ipcRenderer.send('window-popout:close'),
  },
});
