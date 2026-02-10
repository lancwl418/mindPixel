const WINDOW_SECONDS = 30;

class WindowSwitchSignal {
  constructor() {
    this.switches = [];
    this.lastApp = '';
    this.rate = 0;
  }

  update(currentApp) {
    const now = Date.now();
    if (currentApp !== this.lastApp && this.lastApp !== '') {
      this.switches.push(now);
    }
    this.lastApp = currentApp;

    const cutoff = now - WINDOW_SECONDS * 1000;
    this.switches = this.switches.filter((t) => t > cutoff);
    this.rate = this.switches.length / WINDOW_SECONDS;
  }

  read() {
    return this.rate;
  }
}

module.exports = { WindowSwitchSignal };
