// Character classes (pure JS, no Node deps) — bundled inline for renderer process
// In production these would be shared via a bundler; for now we duplicate the logic.

const WANDER_REACH = 8;
const WANDER_SPEED = 0.8;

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
    this.walkDir = 'down';
    this.animFrame = 0;
    this.animTick = 0;
    this.LERP_SPEED = 0.05;
    this.WALK_SPEED_BASE = 0.3;
    this.WALK_SPEED_MAX = 1.5;
    this.WANDER_MIN = 100;
    this.WANDER_MAX = 1400;
    this.targetX = null;
    this.targetGroundY = null;
    this.floorBounds = null;
    this.canvasHeight = 0;
    this.spriteW = 64;
  }

  setWanderBounds(min, max) {
    this.WANDER_MIN = min;
    this.WANDER_MAX = max;
  }

  setFloorBounds(floor, canvasHeight, spriteW) {
    this.floorBounds = floor;
    this.canvasHeight = canvasHeight;
    if (spriteW != null) this.spriteW = spriteW;
  }

  mapSignals(_signals) {}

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

    if (this.state === 'walking' && this.floorBounds && (this.tileX == null || this.tileY == null)) {
      const floor = this.floorBounds;
      const groundYMin = this.canvasHeight - (floor.y + floor.h);
      const groundYMax = this.canvasHeight - floor.y;
      const needTarget = this.targetX == null ||
        (Math.abs(this.x - this.targetX) < WANDER_REACH && Math.abs(this.groundY - this.targetGroundY) < WANDER_REACH);
      if (needTarget) {
        this.targetX = floor.x + Math.random() * Math.max(0, floor.w - this.spriteW);
        const targetY = floor.y + Math.random() * floor.h;
        this.targetGroundY = this.canvasHeight - targetY;
      }
      const dx = this.targetX - this.x;
      const dy = this.targetGroundY - this.groundY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        const t = (this.energy - 0.6) / 0.4;
        const speed = (this.WALK_SPEED_BASE + t * (this.WALK_SPEED_MAX - this.WALK_SPEED_BASE)) * 0.5;
        const step = Math.min(speed, dist);
        this.x += (dx / dist) * step;
        this.groundY += (dy / dist) * step;
        this.direction = dx >= 0 ? 1 : -1;
      }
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
      walkDir: this.walkDir,
    };
  }
}

class Walker extends BaseCharacter {
  constructor(opts) { super({ name: 'Walker', spriteKey: 'walker', ...opts }); }
  mapSignals(s) { this.targetEnergy = s.keyboardRate; }
}

class Operator extends BaseCharacter {
  constructor(opts) { super({ name: 'Operator', spriteKey: 'operator', ...opts }); }
  mapSignals(s) { this.targetEnergy = s.cpuLoad; }
}

class Switcher extends BaseCharacter {
  constructor(opts) { super({ name: 'Switcher', spriteKey: 'switcher', ...opts }); this.LERP_SPEED = 0.08; }
  mapSignals(s) { this.targetEnergy = Math.min(1, s.windowSwitchRate / 0.5); }
}

// --- Sprite Sheet ---

class SpriteSheet {
  constructor(image, frameWidth, frameHeight, animations) {
    this.image = image;
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
    this.animations = animations;
  }

  getFrame(animationName, frameIndex) {
    const anim = this.animations[animationName];
    if (!anim) return { sx: 0, sy: 0, sw: this.frameWidth, sh: this.frameHeight };
    const frame = frameIndex % anim.frames;
    return {
      sx: frame * this.frameWidth,
      sy: anim.row * this.frameHeight,
      sw: this.frameWidth,
      sh: this.frameHeight,
    };
  }
}

// Load Adam_16x16.png and strip near-black background → transparent
function loadAdamSheet(src) {
  return new Promise(function (resolve) {
    const img = new Image();
    img.onload = function () {
      const fw = 16, fh = 32;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx2 = c.getContext('2d');
      ctx2.drawImage(img, 0, 0);
      const id = ctx2.getImageData(0, 0, c.width, c.height);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] < 10 && d[i + 1] < 10 && d[i + 2] < 10) {
          d[i + 3] = 0; // make near-black transparent
        }
      }
      ctx2.putImageData(id, 0, 0);
      const cleaned = new Image();
      cleaned.onload = function () {
        resolve(new SpriteSheet(cleaned, fw, fh, {
          idle:       { row: 0, frames: 6 },
          walk_down:  { row: 1, frames: 6 },
          walk_left:  { row: 2, frames: 6 },
          walk_right: { row: 3, frames: 6 },
          walk_up:    { row: 4, frames: 6 },
          sitting:    { row: 0, frames: 6 },
        }));
      };
      cleaned.src = c.toDataURL();
    };
    img.onerror = function () { resolve(null); };
    img.src = src;
  });
}

// --- Renderer ---

const canvas = document.getElementById('overlay');
const ctx = canvas.getContext('2d');

const SCALE = 1;
const FRAME_W = 16;
const FRAME_H = 32;
const TARGET_FPS = 30;
const FRAME_INTERVAL = 1000 / TARGET_FPS;

const DEBUG_ATLAS_CHECK = false;

let lastSignals = { activeApp: '', keyboardRate: 0, windowSwitchRate: 0, cpuLoad: 0 };
let characters = [];
let spriteSheets = {};
let showAtlasDebug = false;
let mouseX = 0;
let mouseY = 0;
let propsScrollY = 0;

async function init() {
  ctx.imageSmoothingEnabled = false;

  // Load Adam sprite sheet — all characters share the same sheet
  const adamSheet = await loadAdamSheet('../assets/sprites/Adam_16x16.png');
  spriteSheets = {
    walker: adamSheet,
    operator: adamSheet,
    switcher: adamSheet,
  };

  const groundY = 80;
  characters = [
    new Walker({ x: 0, groundY }),
    new Operator({ x: 0, groundY }),
    new Switcher({ x: 0, groundY }),
  ];

  // Fixed canvas resolution = room native size; CSS handles scaling
  canvas.width = Room.ROOM_W;   // 256
  canvas.height = Room.ROOM_H;  // 400
  Room.init({ canvasWidth: canvas.width, canvasHeight: canvas.height });

  for (let i = 0; i < characters.length; i++) {
    const c = characters[i];
    const spawn = Room.findWalkableSpawn();
    c.tileX = spawn.tileX;
    c.tileY = spawn.tileY;
    c.tileTargetX = null;
    c.tileTargetY = null;
    const p = Room.tileToPixel(c.tileX, c.tileY, canvas.height);
    c.x = p.x;
    c.groundY = p.groundY;
  }
  for (const c of characters) {
    c.setWanderBounds(100, canvas.width - 100);
  }

  window.innerOffice.onSignalsUpdate((signals) => {
    lastSignals = signals;
  });

  if (window.innerOffice.onDebugToggleTilePicker) {
    window.innerOffice.onDebugToggleTilePicker(function (enabled) {
      if (typeof Room !== 'undefined' && Room._setDebugTilePicker) {
        Room._setDebugTilePicker(enabled);
      }
    });
  }

  canvas.addEventListener('mousemove', function (e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouseX = (e.clientX - rect.left) * scaleX;
    mouseY = (e.clientY - rect.top) * scaleY;
  });

  canvas.addEventListener('wheel', function (e) {
    if (typeof Room === 'undefined' || !Room.isDebugTilePicker || !Room.isDebugTilePicker() || !Room.getTilePickerRects) return;
    const layout = Room.getTilePickerRects(propsScrollY);
    const maxScroll = layout.maxScroll || 0;
    propsScrollY = Math.max(0, Math.min(maxScroll, propsScrollY + e.deltaY));
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('click', function (e) {
    if (typeof Room === 'undefined' || !Room.isDebugTilePicker || !Room.isDebugTilePicker() || !Room.getTilePickerPick) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;
    const pick = Room.getTilePickerPick(cx, cy, propsScrollY);
    if (pick) {
      console.log('PICK ' + pick.atlas + ': {x:' + pick.tx + ', y:' + pick.ty + '}');
      const snippet = '{ x: ' + pick.tx + ', y: ' + pick.ty + ' }';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(snippet).catch(function () {});
      }
    }
  });

  if (typeof Room !== 'undefined' && Room.loadAtlases) {
    Room.loadAtlases('../assets/tiles/').catch(function () {});
  }
  requestAnimationFrame(loop);
}

let lastTime = 0;

function loop(timestamp) {
  requestAnimationFrame(loop);

  const elapsed = timestamp - lastTime;
  if (elapsed < FRAME_INTERVAL) return;
  lastTime = timestamp - (elapsed % FRAME_INTERVAL);

  const floor = Room.getFloorBounds();
  const spriteW = FRAME_W * SCALE;

  for (const char of characters) {
    char.setFloorBounds(floor, canvas.height, spriteW);
    char.tick(lastSignals);
  }

  for (const char of characters) {
    if (char.tileX == null || char.tileY == null) {
      const b = Room.getInteriorTileBounds();
      char.tileX = (b.minX + b.maxX) / 2;
      char.tileY = (b.minY + b.maxY) / 2;
      char.tileTargetX = char.tileTargetY = null;
    }
    if (char.state === 'walking' && Room.stepCharacterTowardTarget) {
      Room.stepCharacterTowardTarget(char);
    }
  }
  if (Room.separation) Room.separation(characters);
  if (Room.clampCharacters) Room.clampCharacters(characters);
  for (const char of characters) {
    const p = Room.tileToPixel(char.tileX, char.tileY, canvas.height);
    char.x = p.x;
    char.groundY = p.groundY;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Layer 0: floor/walls
  Room.drawBase(ctx);

  // Characters (between floor and furniture)
  for (const char of characters) {
    const rs = char.getRenderState();
    const sheet = spriteSheets[rs.spriteKey];
    if (!sheet) continue;

    let animName = rs.state;
    if (rs.state === 'walking') {
      animName = 'walk_' + (rs.walkDir || 'down');
    }

    const { sx, sy, sw, sh } = sheet.getFrame(animName, rs.frame);
    const drawX = rs.x;
    const drawY = canvas.height - rs.y - FRAME_H * SCALE;

    ctx.drawImage(sheet.image, sx, sy, sw, sh, drawX, drawY, FRAME_W * SCALE, FRAME_H * SCALE);
  }

  // Layer 1: furniture overlay (in front of characters)
  Room.drawProps(ctx);

  if (typeof Room !== 'undefined' && Room.isDebugTilePicker && Room.isDebugTilePicker() && Room.drawTilePicker) {
    Room.drawTilePicker(ctx, mouseX, mouseY, propsScrollY);
  } else if (DEBUG_ATLAS_CHECK && typeof Room !== 'undefined' && Room.drawAtlasHealthCheck) {
    Room.drawAtlasHealthCheck(ctx);
  }
  if (showAtlasDebug && typeof Room !== 'undefined' && Room.drawAtlasDebug) {
    Room.drawAtlasDebug(ctx, mouseX, mouseY);
  }
}

init();
