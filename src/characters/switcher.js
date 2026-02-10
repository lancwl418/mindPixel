const { BaseCharacter } = require('./base-character');

class Switcher extends BaseCharacter {
  constructor(opts) {
    super({ name: 'Switcher', spriteKey: 'switcher', ...opts });
    this.LERP_SPEED = 0.08;
  }

  mapSignals(signals) {
    this.targetEnergy = Math.min(1, signals.windowSwitchRate / 0.5);
  }
}

module.exports = { Switcher };
