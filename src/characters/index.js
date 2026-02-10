const { Walker } = require('./walker');
const { Operator } = require('./operator');
const { Switcher } = require('./switcher');

class CharacterRegistry {
  constructor(screenWidth) {
    const groundY = 80;
    this.characters = [
      new Walker({ x: screenWidth * 0.25, groundY }),
      new Operator({ x: screenWidth * 0.5, groundY }),
      new Switcher({ x: screenWidth * 0.75, groundY }),
    ];
    for (const c of this.characters) {
      c.setWanderBounds(100, screenWidth - 100);
    }
  }

  tick(signals) {
    for (const char of this.characters) {
      char.tick(signals);
    }
  }

  getRenderStates() {
    return this.characters.map((c) => c.getRenderState());
  }
}

module.exports = { CharacterRegistry };
