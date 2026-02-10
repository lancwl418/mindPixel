const os = require('os');

class CpuLoadSignal {
  constructor() {
    this.previousIdle = 0;
    this.previousTotal = 0;
    this.load = 0;

    const initial = this._sample();
    this.previousIdle = initial.idle;
    this.previousTotal = initial.total;
  }

  _sample() {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
      for (const type in cpu.times) {
        total += cpu.times[type];
      }
      idle += cpu.times.idle;
    }
    return { idle, total };
  }

  poll() {
    const { idle, total } = this._sample();
    const idleDiff = idle - this.previousIdle;
    const totalDiff = total - this.previousTotal;
    this.load = totalDiff > 0 ? 1 - idleDiff / totalDiff : 0;
    this.previousIdle = idle;
    this.previousTotal = total;
    return Math.max(0, Math.min(1, this.load));
  }
}

module.exports = { CpuLoadSignal };
