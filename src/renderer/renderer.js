// --- Sprite Sheet ---

function SpriteSheet(image, frameWidth, frameHeight, animations) {
  this.image = image;
  this.frameWidth = frameWidth;
  this.frameHeight = frameHeight;
  this.animations = animations;
}

SpriteSheet.prototype.getFrame = function (animationName, frameIndex) {
  var anim = this.animations[animationName];
  if (!anim) return { sx: 0, sy: 0, sw: this.frameWidth, sh: this.frameHeight };
  var frame = frameIndex % anim.frames;
  return {
    sx: frame * this.frameWidth,
    sy: anim.row * this.frameHeight,
    sw: this.frameWidth,
    sh: this.frameHeight,
  };
};

function generatePlaceholderSheet(color, accentColor) {
  var fw = 16, fh = 16, cols = 4, rows = 3;
  var offscreen = document.createElement('canvas');
  offscreen.width = fw * cols;
  offscreen.height = fh * rows;
  var c = offscreen.getContext('2d');

  function draw(col, row, bodyOffsetY, legSpread, sitting) {
    var ox = col * fw, oy = row * fh;
    var bodyH = sitting ? 6 : 8;
    var bodyY = sitting ? oy + 6 : oy + bodyOffsetY;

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
  for (var f = 0; f < 4; f++) draw(f, 0, f % 2 === 0 ? 4 : 5, 0, false);
  // walking
  var legs = [1, 0, -1, 0];
  for (var f = 0; f < 4; f++) draw(f, 1, 4, legs[f], false);
  // sitting
  for (var f = 0; f < 2; f++) draw(f, 2, 0, 0, true);

  var img = new Image();
  img.src = offscreen.toDataURL();

  return new SpriteSheet(img, fw, fh, {
    idle: { row: 0, frames: 4 },
    walking: { row: 1, frames: 4 },
    sitting: { row: 2, frames: 2 },
  });
}

// --- Character ---

var LERP_SPEED = 0.05;
var FW = 16;
var FH = 16;
var CHAR_SCALE = 2;
var TARGET_FPS = 30;
var FRAME_INTERVAL = 1000 / TARGET_FPS;

function BlockCharacter(spriteKey, signalFn) {
  this.spriteKey = spriteKey;
  this.signalFn = signalFn;

  // Tile position (set after Room loads)
  this.tileX = 0;
  this.tileY = 0;
  this.tileTargetX = null;
  this.tileTargetY = null;
  this.direction = 1;
  this.walkDir = 'down';

  // Pixel position (set each frame by tileToPixel)
  this.x = 0;
  this.groundY = 0;

  // Energy / state
  this.energy = 0.5;
  this.targetEnergy = 0.5;
  this.state = 'idle';

  // Animation
  this.animFrame = 0;
  this.animTick = 0;
}

BlockCharacter.prototype.tick = function (signals) {
  // Map signal to target energy
  this.targetEnergy = this.signalFn(signals);

  // Lerp energy
  this.energy += (this.targetEnergy - this.energy) * LERP_SPEED;

  // Energy determines state
  if (this.energy < 0.2) {
    if (this.state !== 'sitting') {
      this.tileTargetX = null;
      this.tileTargetY = null;
    }
    this.state = 'sitting';
  } else if (this.energy > 0.6) {
    this.state = 'walking';
  } else {
    if (this.state !== 'idle') {
      this.tileTargetX = null;
      this.tileTargetY = null;
    }
    this.state = 'idle';
  }

  // Animation
  this.animTick++;
  var framesPerTick = this.state === 'walking' ? 6 : 12;
  if (this.animTick >= framesPerTick) {
    this.animTick = 0;
    this.animFrame++;
  }
};

// --- Renderer ---

var canvas = document.getElementById('overlay');
var ctx = canvas.getContext('2d');

var lastSignals = { activeApp: '', keyboardRate: 0, windowSwitchRate: 0, cpuLoad: 0 };
var characters = [];
var spriteSheets = {};
var showAtlasDebug = false;
var mouseX = 0;
var mouseY = 0;
var propsScrollY = 0;

function init() {
  ctx.imageSmoothingEnabled = false;

  // Generate placeholder sprite sheets with distinct colors
  spriteSheets = {
    operator: generatePlaceholderSheet('#C06040', '#8B3A2A'),   // red-brown (CPU load)
    walker:   generatePlaceholderSheet('#5B8C5A', '#3E5F3E'),   // green (keyboard activity)
    switcher: generatePlaceholderSheet('#4A7FB5', '#2E5A8A'),   // blue (window switches)
  };

  // Fixed canvas resolution = room native size
  canvas.width = Room.ROOM_W;
  canvas.height = Room.ROOM_H;
  Room.init({ canvasWidth: canvas.width, canvasHeight: canvas.height });

  // Create 3 colored block characters mapped to signals
  characters = [
    new BlockCharacter('operator', function (s) { return s.cpuLoad; }),
    new BlockCharacter('walker',   function (s) { return s.keyboardRate; }),
    new BlockCharacter('switcher', function (s) { return Math.min(1, s.windowSwitchRate / 0.5); }),
  ];
  // Switcher lerps faster (original behavior)
  characters[2].LERP_SPEED_OVERRIDE = 0.08;

  // Signals IPC
  window.innerOffice.onSignalsUpdate(function (signals) {
    lastSignals = signals;
  });

  // Debug tile picker
  if (window.innerOffice.onDebugToggleTilePicker) {
    window.innerOffice.onDebugToggleTilePicker(function (enabled) {
      if (typeof Room !== 'undefined' && Room._setDebugTilePicker) {
        Room._setDebugTilePicker(enabled);
      }
    });
  }

  canvas.addEventListener('mousemove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    mouseX = (e.clientX - rect.left) * scaleX;
    mouseY = (e.clientY - rect.top) * scaleY;
  });

  canvas.addEventListener('wheel', function (e) {
    if (typeof Room === 'undefined' || !Room.isDebugTilePicker || !Room.isDebugTilePicker() || !Room.getTilePickerRects) return;
    var layout = Room.getTilePickerRects(propsScrollY);
    var maxScroll = layout.maxScroll || 0;
    propsScrollY = Math.max(0, Math.min(maxScroll, propsScrollY + e.deltaY));
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('click', function (e) {
    if (typeof Room === 'undefined' || !Room.isDebugTilePicker || !Room.isDebugTilePicker() || !Room.getTilePickerPick) return;
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    var cx = (e.clientX - rect.left) * scaleX;
    var cy = (e.clientY - rect.top) * scaleY;
    var pick = Room.getTilePickerPick(cx, cy, propsScrollY);
    if (pick) {
      console.log('PICK ' + pick.atlas + ': {x:' + pick.tx + ', y:' + pick.ty + '}');
      var snippet = '{ x: ' + pick.tx + ', y: ' + pick.ty + ' }';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(snippet).catch(function () {});
      }
    }
  });

  if (typeof Room !== 'undefined' && Room.loadAtlases) {
    Room.loadAtlases('../assets/tiles/').then(function () {
      // Spawn characters in walkable positions once the room is loaded
      for (var i = 0; i < characters.length; i++) {
        var spawn = Room.findWalkableSpawn();
        characters[i].tileX = spawn.tileX;
        characters[i].tileY = spawn.tileY;
      }
    }).catch(function () {});
  }
  requestAnimationFrame(loop);
}

var lastTime = 0;

function loop(timestamp) {
  requestAnimationFrame(loop);

  var elapsed = timestamp - lastTime;
  if (elapsed < FRAME_INTERVAL) return;
  lastTime = timestamp - (elapsed % FRAME_INTERVAL);

  // --- Update characters ---
  var i, char;
  for (i = 0; i < characters.length; i++) {
    char = characters[i];
    // Apply per-character lerp override
    if (char.LERP_SPEED_OVERRIDE) {
      var saved = LERP_SPEED;
      LERP_SPEED = char.LERP_SPEED_OVERRIDE;
      char.tick(lastSignals);
      LERP_SPEED = saved;
    } else {
      char.tick(lastSignals);
    }
  }

  // Walking: use Room pathfinding
  for (i = 0; i < characters.length; i++) {
    char = characters[i];
    if (char.state === 'walking') {
      Room.stepCharacterTowardTarget(char);
    }
  }

  // Separation and clamping
  if (Room.separation) Room.separation(characters);
  if (Room.clampCharacters) Room.clampCharacters(characters);

  // Convert tile → pixel
  for (i = 0; i < characters.length; i++) {
    var p = Room.tileToPixel(characters[i].tileX, characters[i].tileY, canvas.height);
    characters[i].x = p.x;
    characters[i].groundY = p.groundY;
  }

  // --- Render ---
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Layer 0: floor/walls (always behind everything)
  Room.drawBase(ctx);

  // Build combined draw list: layer1 objects + characters, sorted by foot_y
  var drawList = [];

  // Add layer1 objects
  var objects = Room.getLayer1Objects();
  if (objects) {
    for (i = 0; i < objects.length; i++) {
      drawList.push({ type: 'object', foot_y: objects[i].foot_y, obj: objects[i] });
    }
  }

  // Add characters (foot_y = bottom edge of their tile in screen Y coords)
  for (i = 0; i < characters.length; i++) {
    char = characters[i];
    var charFootY = (char.tileY + 1) * 16;
    drawList.push({ type: 'character', foot_y: charFootY, char: char });
  }

  // Sort by foot_y ascending (smaller = further back = drawn first)
  drawList.sort(function (a, b) { return a.foot_y - b.foot_y; });

  // Draw each item in sorted order
  for (i = 0; i < drawList.length; i++) {
    var item = drawList[i];
    if (item.type === 'object') {
      Room.drawLayer1Object(ctx, item.obj);
    } else {
      char = item.char;
      var sheet = spriteSheets[char.spriteKey];
      if (!sheet) continue;

      var frameData = sheet.getFrame(char.state, char.animFrame);
      var dw = FW * CHAR_SCALE;
      var dh = FH * CHAR_SCALE;
      var drawX = char.x - (dw - FW) / 2;
      var drawY = canvas.height - char.groundY - dh;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (char.direction === -1) {
        ctx.translate(drawX + dw, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(sheet.image, frameData.sx, frameData.sy, frameData.sw, frameData.sh, 0, 0, dw, dh);
      } else {
        ctx.drawImage(sheet.image, frameData.sx, frameData.sy, frameData.sw, frameData.sh, drawX, drawY, dw, dh);
      }
      ctx.restore();
    }
  }

  // Debug overlays
  if (typeof Room !== 'undefined' && Room.isDebugTilePicker && Room.isDebugTilePicker() && Room.drawTilePicker) {
    Room.drawTilePicker(ctx, mouseX, mouseY, propsScrollY);
  }
  if (showAtlasDebug && typeof Room !== 'undefined' && Room.drawAtlasDebug) {
    Room.drawAtlasDebug(ctx, mouseX, mouseY);
  }
}

init();
