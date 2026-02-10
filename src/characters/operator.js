const { BaseCharacter } = require('./base-character');

class Operator extends BaseCharacter {
  constructor(opts) {
    super({ name: 'Operator', spriteKey: 'operator', ...opts });
  }

  mapSignals(signals) {
    this.targetEnergy = signals.cpuLoad;
  }
}

module.exports = { Operator };
