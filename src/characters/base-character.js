class BaseCharacter {
  constructor({ name, spriteKey, x, groundY }) {
    this.name = name;
    this.spriteKey = spriteKey;
    this.x = x;
    this.groundY = groundY;

    this.energy = 0.5;
    this.targetEnergy = 0.5;
    this.state = 'idle';
    this.direction = 1;
    this.animFrame = 0;
    this.animTick = 0;

    this.LERP_SPEED = 0.05;
    this.WALK_SPEED_BASE = 0.3;
    this.WALK_SPEED_MAX = 1.5;
    this.WANDER_MIN = 100;
    this.WANDER_MAX = 1400;
  }

  setWanderBounds(min, max) {
    this.WANDER_MIN = min;
    this.WANDER_MAX = max;
  }

  mapSignals(_signals) {
    // Subclasses override
  }

  tick(signals) {
    this.mapSignals(signals);

    this.energy += (this.targetEnergy - this.energy) * this.LERP_SPEED;

    if (this.energy < 0.2) {
      this.state = 'sitting';
    } else if (this.energy > 0.6) {
      this.state = 'walking';
    } else {
      this.state = 'idle';
    }

    if (this.state === 'walking') {
      const t = (this.energy - 0.6) / 0.4;
      const speed = this.WALK_SPEED_BASE + t * (this.WALK_SPEED_MAX - this.WALK_SPEED_BASE);
      this.x += speed * this.direction;

      if (this.x > this.WANDER_MAX) this.direction = -1;
      if (this.x < this.WANDER_MIN) this.direction = 1;
    }

    this.animTick++;
    const framesPerTick = this.state === 'walking' ? 6 : 12;
    if (this.animTick >= framesPerTick) {
      this.animTick = 0;
      this.animFrame++;
    }
  }

  getRenderState() {
    return {
      spriteKey: this.spriteKey,
      state: this.state,
      x: Math.round(this.x),
      y: this.groundY,
      frame: this.animFrame,
      direction: this.direction,
    };
  }
}

module.exports = { BaseCharacter };
