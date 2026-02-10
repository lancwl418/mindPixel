const { execFile } = require('child_process');

class ActiveAppSignal {
  constructor() {
    this.currentApp = '';
  }

  poll() {
    return new Promise((resolve) => {
      execFile(
        'osascript',
        ['-e', 'tell application "System Events" to get name of first application process whose frontmost is true'],
        { timeout: 1000 },
        (err, stdout) => {
          if (!err && stdout) {
            this.currentApp = stdout.trim();
          }
          resolve(this.currentApp);
        },
      );
    });
  }
}

module.exports = { ActiveAppSignal };
