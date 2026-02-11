const { app, globalShortcut } = require('electron');
const { createOverlayWindow } = require('./overlay-window');
const { SignalCollector } = require('../signals');

let win;
let signals;
let debugMode = false;

app.whenReady().then(() => {
  win = createOverlayWindow();
  signals = new SignalCollector();

  setInterval(async () => {
    const state = await signals.read();
    if (win && !win.isDestroyed()) {
      win.webContents.send('signals:update', state);
    }
  }, 500);

  // Dev: Cmd+Shift+P toggles tile picker (makes overlay interactive)
  if (process.env.NODE_ENV === 'development') {
    globalShortcut.register('CommandOrControl+Shift+P', () => {
      if (!win || win.isDestroyed()) return;
      debugMode = !debugMode;
      win.webContents.send('debug:toggle-tile-picker', debugMode);
    });
  }
});

app.on('window-all-closed', () => {
  if (signals) signals.destroy();
  app.quit();
});
