const { app } = require('electron');
const { createOverlayWindow } = require('./overlay-window');
const { SignalCollector } = require('../signals');

let win;
let signals;

app.whenReady().then(() => {
  win = createOverlayWindow();
  signals = new SignalCollector();

  setInterval(async () => {
    const state = await signals.read();
    if (win && !win.isDestroyed()) {
      win.webContents.send('signals:update', state);
    }
  }, 500);
});

app.on('window-all-closed', () => {
  if (signals) signals.destroy();
  app.quit();
});
