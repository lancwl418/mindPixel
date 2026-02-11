const { BrowserWindow, screen } = require('electron');
const path = require('path');

function createOverlayWindow() {
  const win = new BrowserWindow({
    width: 512,
    height: 800,
    minWidth: 256,
    minHeight: 400,
    resizable: true,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Lock aspect ratio to room native 256:272 (16:17)
  win.setAspectRatio(256 / 400);

  win.loadFile(path.join(__dirname, '../renderer/index.html'));

  return win;
}

module.exports = { createOverlayWindow };
