const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;

function resolveStartTarget() {
  const overrideUrl = process.env.STRIKEVECTOR_URL;
  if (overrideUrl && /^https?:\/\//i.test(overrideUrl)) {
    return { type: 'url', target: overrideUrl };
  }

  const packedHtml = path.join(__dirname, '..', 'dist-electron', 'index.html');
  if (fs.existsSync(packedHtml)) {
    return { type: 'file', target: packedHtml };
  }

  const standardDistHtml = path.join(__dirname, '..', 'dist', 'index.html');
  if (fs.existsSync(standardDistHtml)) {
    return { type: 'file', target: standardDistHtml };
  }

  return { type: 'url', target: 'http://localhost:3000' };
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

  const windowIconPath = path.join(__dirname, 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#090d16',
    title: 'STRIKEVECTOR — GPU Stick Fighter',
    autoHideMenuBar: true,
    show: false,
    ...(fs.existsSync(windowIconPath) ? { icon: windowIconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  // Allow F11 or Alt+Enter to toggle fullscreen cleanly for arcade play
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
    }
  });

  // Open external links safely in default browser instead of navigating Electron window away
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isFile = url.startsWith('file://');
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url);
    if (!isFile && !isLocalhost) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) {
        void shell.openExternal(url);
      }
    }
  });

  const entry = resolveStartTarget();
  if (entry.type === 'file') {
    void mainWindow.loadFile(entry.target);
  } else {
    void mainWindow.loadURL(entry.target);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
