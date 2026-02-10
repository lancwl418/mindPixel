const { BaseCharacter } = require('./base-character');

class Walker extends BaseCharacter {
  constructor(opts) {
    super({ name: 'Walker', spriteKey: 'walker', ...opts });
  }

  mapSignals(signals) {
    this.targetEnergy = signals.keyboardRate;
  }
}

module.exports = { Walker };
