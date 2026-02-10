const { ActiveAppSignal } = require('./active-app');
const { KeyboardRateSignal } = require('./keyboard-rate');
const { WindowSwitchSignal } = require('./window-switches');
const { CpuLoadSignal } = require('./cpu-load');

class SignalCollector {
  constructor() {
    this.activeApp = new ActiveAppSignal();
    this.keyboard = new KeyboardRateSignal();
    this.windowSwitch = new WindowSwitchSignal();
    this.cpu = new CpuLoadSignal();
  }

  async read() {
    const app = await this.activeApp.poll();
    this.windowSwitch.update(app);

    return {
      activeApp: app,
      keyboardRate: this.keyboard.read(),
      windowSwitchRate: this.windowSwitch.read(),
      cpuLoad: this.cpu.poll(),
    };
  }

  destroy() {
    this.keyboard.destroy();
  }
}

module.exports = { SignalCollector };
