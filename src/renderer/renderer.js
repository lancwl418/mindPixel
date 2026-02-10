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

    if (this.state === 'walking' && this.floorBounds) {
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

function generatePlaceholderSheet(color, accentColor) {
  const fw = 16, fh = 16, cols = 4, rows = 3;
  const offscreen = document.createElement('canvas');
  offscreen.width = fw * cols;
  offscreen.height = fh * rows;
  const c = offscreen.getContext('2d');

  function draw(col, row, bodyOffsetY, legSpread, sitting) {
    const ox = col * fw, oy = row * fh;
    const bodyH = sitting ? 6 : 8;
    const bodyY = sitting ? oy + 6 : oy + bodyOffsetY;

    // Body
    c.fillStyle = color;
    c.fillRect(ox + 5, bodyY, 6, bodyH);

    // Head
    c.fillStyle = accentColor;
    c.fillRect(ox + 6, oy + Math.max(0, bodyOffsetY - 3), 4, 3);

    // Legs
    if (!sitting) {
      c.fillStyle = color;
      c.fillRect(ox + 5 - legSpread, oy + bodyOffsetY + bodyH, 2, 3);
      c.fillRect(ox + 9 + legSpread, oy + bodyOffsetY + bodyH, 2, 3);
    } else {
      c.fillStyle = color;
      c.fillRect(ox + 4, oy + 12, 8, 2);
    }
  }

  // idle
  for (let f = 0; f < 4; f++) draw(f, 0, f % 2 === 0 ? 4 : 5, 0, false);
  // walking
  const legs = [1, 0, -1, 0];
  for (let f = 0; f < 4; f++) draw(f, 1, 4, legs[f], false);
  // sitting
  for (let f = 0; f < 2; f++) draw(f, 2, 0, 0, true);

  const img = new Image();
  img.src = offscreen.toDataURL();

  return new SpriteSheet(img, fw, fh, {
    idle: { row: 0, frames: 4 },
    walking: { row: 1, frames: 4 },
    sitting: { row: 2, frames: 2 },
  });
}

// --- Renderer ---

const canvas = document.getElementById('overlay');
const ctx = canvas.getContext('2d');

const SCALE = 4;
const FRAME_W = 16;
const FRAME_H = 16;
const TARGET_FPS = 30;
const FRAME_INTERVAL = 1000 / TARGET_FPS;

const DEBUG_ATLAS_CHECK = true;
const DEBUG_TILE_PICKER = true;

let lastSignals = { activeApp: '', keyboardRate: 0, windowSwitchRate: 0, cpuLoad: 0 };
let characters = [];
let spriteSheets = {};
let showAtlasDebug = false;
let mouseX = 0;
let mouseY = 0;
let propsScrollY = 0;

function init() {
  ctx.imageSmoothingEnabled = false;

  // Generate placeholder sprite sheets with distinct colors
  spriteSheets = {
    walker: generatePlaceholderSheet('#5B8C5A', '#3E5F3E'),    // green
    operator: generatePlaceholderSheet('#C06040', '#8B3A2A'),   // warm red-brown
    switcher: generatePlaceholderSheet('#4A7FB5', '#2E5A8A'),   // blue
  };

  const groundY = 80;
  characters = [
    new Walker({ x: 0, groundY }),
    new Operator({ x: 0, groundY }),
    new Switcher({ x: 0, groundY }),
  ];

  function setSize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    Room.init({ canvasWidth: canvas.width, canvasHeight: canvas.height });
    const screenW = canvas.width;
    characters[0].x = screenW * 0.25;
    characters[1].x = screenW * 0.5;
    characters[2].x = screenW * 0.75;
    for (const c of characters) {
      c.setWanderBounds(100, screenW - 100);
    }
  }
  setSize();
  window.addEventListener('resize', setSize);

  window.innerOffice.onSignalsUpdate((signals) => {
    lastSignals = signals;
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'p' || e.key === 'P') showAtlasDebug = !showAtlasDebug;
  });
  canvas.addEventListener('mousemove', function (e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouseX = (e.clientX - rect.left) * scaleX;
    mouseY = (e.clientY - rect.top) * scaleY;
  });

  canvas.addEventListener('wheel', function (e) {
    if (!DEBUG_TILE_PICKER || typeof Room === 'undefined' || !Room.getTilePickerRects) return;
    const layout = Room.getTilePickerRects(propsScrollY);
    const maxScroll = layout.maxScroll || 0;
    propsScrollY = Math.max(0, Math.min(maxScroll, propsScrollY + e.deltaY));
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('click', function (e) {
    if (!DEBUG_TILE_PICKER || typeof Room === 'undefined' || !Room.getTilePickerPick) return;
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
  const groundYMin = canvas.height - (floor.y + floor.h);
  const groundYMax = canvas.height - floor.y;

  for (const char of characters) {
    char.setFloorBounds(floor, canvas.height, spriteW);
    char.tick(lastSignals);
  }

  for (const char of characters) {
    char.x = Math.max(floor.x, Math.min(floor.x + floor.w - spriteW, char.x));
    char.groundY = Math.max(groundYMin, Math.min(groundYMax, char.groundY));
  }

  const HITBOX = 14;
  const SEPARATION_STEP = 1.5;
  for (let i = 0; i < characters.length; i++) {
    for (let j = i + 1; j < characters.length; j++) {
      const a = characters[i];
      const b = characters[j];
      const ax = a.x + spriteW / 2;
      const ay = canvas.height - a.groundY - 7;
      const bx = b.x + spriteW / 2;
      const by = canvas.height - b.groundY - 7;
      const dx = bx - ax;
      const dy = by - ay;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < HITBOX && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * SEPARATION_STEP;
        a.groundY += ny * SEPARATION_STEP;
        b.x += nx * SEPARATION_STEP;
        b.groundY -= ny * SEPARATION_STEP;
      }
    }
  }

  for (const char of characters) {
    char.x = Math.max(floor.x, Math.min(floor.x + floor.w - spriteW, char.x));
    char.groundY = Math.max(groundYMin, Math.min(groundYMax, char.groundY));
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  Room.drawBase(ctx);
  Room.drawObjectsBack(ctx);

  const sortedChars = characters.slice().sort((a, b) => a.groundY - b.groundY);
  for (const char of sortedChars) {
    const rs = char.getRenderState();
    const sheet = spriteSheets[rs.spriteKey];
    if (!sheet) continue;

    const { sx, sy, sw, sh } = sheet.getFrame(rs.state, rs.frame);
    const drawX = rs.x;
    const drawY = canvas.height - rs.y - FRAME_H * SCALE;

    ctx.save();
    if (rs.direction === -1) {
      ctx.translate(drawX + FRAME_W * SCALE, drawY);
      ctx.scale(-1, 1);
      ctx.drawImage(sheet.image, sx, sy, sw, sh, 0, 0, FRAME_W * SCALE, FRAME_H * SCALE);
    } else {
      ctx.drawImage(sheet.image, sx, sy, sw, sh, drawX, drawY, FRAME_W * SCALE, FRAME_H * SCALE);
    }
    ctx.restore();
  }

  Room.drawObjectsFront(ctx);

  if (DEBUG_TILE_PICKER && typeof Room !== 'undefined' && Room.drawTilePicker) {
    Room.drawTilePicker(ctx, mouseX, mouseY, propsScrollY);
  } else if (DEBUG_ATLAS_CHECK && typeof Room !== 'undefined' && Room.drawAtlasHealthCheck) {
    Room.drawAtlasHealthCheck(ctx);
  }
  if (showAtlasDebug && typeof Room !== 'undefined' && Room.drawAtlasDebug) {
    Room.drawAtlasDebug(ctx, mouseX, mouseY);
  }
}

init();
