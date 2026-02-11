/**
 * Layer-based room renderer.
 * Loads two pre-rendered PNGs: layer0 (floor/walls) and layer1 (furniture/props).
 * Characters walk between the two layers.
 * Collision map is built by sampling floor layer alpha.
 */
const Room = (function () {
  const TILE_SIZE = 16;
  const SCALE = 1;
  const ROOM_W = 256;   // image width in px
  const ROOM_H = 400;   // image height in px
  const ROOM_COLS = ROOM_W / TILE_SIZE;  // 16
  const ROOM_ROWS = ROOM_H / TILE_SIZE;  // 25
  const TILE_PX = TILE_SIZE * SCALE;

  // Walkable bounds in tile coords (interior of the room)
  var MIN_X = 1;
  var MAX_X = ROOM_COLS - 2;
  var MIN_Y = 1;
  var MAX_Y = ROOM_ROWS - 2;

  var WANDER_REACH_TILE = 0.05;
  var WANDER_SPEED_TILE = 0.03;
  var MIN_DIST = 2.0;

  var canvasWidth = 0;
  var canvasHeight = 0;
  var originX = 0;
  var originY = 0;

  var floorImg = null;   // layer 0: floor + walls
  var propsImg = null;   // layer 1: furniture overlay (may be shorter than floor)
  var propsH = 0;        // actual height of props image
  var propsRows = 0;     // tile rows in props image
  var collisionMap = null;
  var layer1Objects = null;  // objects from layer1_objects.json for depth sorting

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Load failed: ' + src)); };
      img.src = src;
    });
  }

  function loadJSON(src) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', src, true);
      xhr.onload = function () {
        if (xhr.status === 200 || xhr.status === 0) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error('Load failed: ' + src));
        }
      };
      xhr.onerror = function () { reject(new Error('Load failed: ' + src)); };
      xhr.send();
    });
  }

  // Build collision map by sampling floor layer — opaque floor pixels = walkable
  function buildCollisionMap() {
    collisionMap = [];
    var canvas = document.createElement('canvas');
    canvas.width = ROOM_W;
    canvas.height = ROOM_H;
    var ctx = canvas.getContext('2d');

    // Draw floor layer to sample pixels
    if (floorImg) {
      ctx.drawImage(floorImg, 0, 0);
    }
    var imgData = ctx.getImageData(0, 0, ROOM_W, ROOM_H);
    var d = imgData.data;

    // Also draw props layer to mark furniture as blocked
    var propsCanvas = document.createElement('canvas');
    propsCanvas.width = ROOM_W;
    propsCanvas.height = ROOM_H;  // full room size, props drawn at top
    var pctx = propsCanvas.getContext('2d');
    if (propsImg) {
      pctx.drawImage(propsImg, 0, 0);  // props align to top-left
    }
    var propsData = pctx.getImageData(0, 0, ROOM_W, ROOM_H);
    var pd = propsData.data;

    for (var ty = 0; ty < ROOM_ROWS; ty++) {
      collisionMap[ty] = [];
      for (var tx = 0; tx < ROOM_COLS; tx++) {
        // Sample center of tile
        var px = tx * TILE_SIZE + TILE_SIZE / 2;
        var py = ty * TILE_SIZE + TILE_SIZE / 2;
        var idx = (py * ROOM_W + px) * 4;
        var floorAlpha = d[idx + 3];
        var propAlpha = pd[idx + 3];
        // Walkable = floor is opaque AND no furniture on top
        collisionMap[ty][tx] = (floorAlpha > 128 && propAlpha < 64) ? 0 : 1;
      }
    }
  }

  function isTileWalkable(tx, ty) {
    if (!collisionMap) buildCollisionMap();
    var gx = Math.round(tx);
    var gy = Math.round(ty);
    if (gx < 0 || gx >= ROOM_COLS || gy < 0 || gy >= ROOM_ROWS) return false;
    return collisionMap[gy][gx] === 0;
  }

  return {
    ROOM_W: ROOM_W,
    ROOM_H: ROOM_H,

    init: function (opts) {
      canvasWidth = opts.canvasWidth;
      canvasHeight = opts.canvasHeight;
      originX = 0;
      originY = 0;
    },

    loadAtlases: function (basePath) {
      basePath = basePath || '';
      return Promise.all([
        loadImage(basePath + 'layer0_clean.png'),
        loadImage(basePath + 'layer1_props.png'),
        loadJSON(basePath + 'layer1_objects_final.json')
      ]).then(function (results) {
        floorImg = results[0];
        propsImg = results[1];
        propsH = propsImg.naturalHeight;
        propsRows = Math.floor(propsH / TILE_SIZE);
        layer1Objects = results[2].objects;
        buildCollisionMap();
      });
    },

    isAtlasesReady: function () {
      return floorImg && propsImg;
    },

    getFloorBounds: function () {
      return {
        x: originX + MIN_X * TILE_PX,
        y: originY + MIN_Y * TILE_PX,
        w: (MAX_X - MIN_X + 1) * TILE_PX,
        h: (MAX_Y - MIN_Y + 1) * TILE_PX,
      };
    },

    getInteriorTileBounds: function () {
      return { minX: MIN_X, maxX: MAX_X, minY: MIN_Y, maxY: MAX_Y };
    },

    tileToPixel: function (tileX, tileY, canvasHeightVal) {
      var x = originX + tileX * TILE_PX;
      var groundY = (canvasHeightVal || canvasHeight) - (originY + (tileY + 1) * TILE_PX);
      return { x: x, groundY: groundY };
    },

    findWalkableSpawn: function () {
      if (!collisionMap) buildCollisionMap();
      for (var attempt = 0; attempt < 100; attempt++) {
        var tx = MIN_X + Math.random() * (MAX_X - MIN_X);
        var ty = MIN_Y + Math.random() * (MAX_Y - MIN_Y);
        if (isTileWalkable(tx, ty)) {
          return { tileX: tx, tileY: ty };
        }
      }
      return { tileX: (MIN_X + MAX_X) / 2, tileY: (MIN_Y + MAX_Y) / 2 };
    },

    getNewWanderTarget: function () {
      if (!collisionMap) buildCollisionMap();
      for (var attempt = 0; attempt < 50; attempt++) {
        var targetX = MIN_X + Math.random() * (MAX_X - MIN_X);
        var targetY = MIN_Y + Math.random() * (MAX_Y - MIN_Y);
        if (isTileWalkable(targetX, targetY)) {
          return { targetX: targetX, targetY: targetY };
        }
      }
      return { targetX: ROOM_COLS / 2, targetY: ROOM_ROWS / 2 };
    },

    stepCharacterTowardTarget: function (char) {
      if (char.tileTargetX == null || char.tileTargetY == null) {
        var t = this.getNewWanderTarget();
        char.tileTargetX = t.targetX;
        char.tileTargetY = t.targetY;
        return false;
      }
      var dx = char.tileTargetX - char.tileX;
      var dy = char.tileTargetY - char.tileY;
      var dist = Math.hypot(dx, dy);
      if (dist < WANDER_REACH_TILE) {
        char.tileTargetX = null;
        char.tileTargetY = null;
        return true;
      }
      var nextX = char.tileX + (dx / dist) * WANDER_SPEED_TILE;
      var nextY = char.tileY + (dy / dist) * WANDER_SPEED_TILE;
      if (!isTileWalkable(nextX, nextY)) {
        char.tileTargetX = null;
        char.tileTargetY = null;
        return true;
      }
      char.tileX = nextX;
      char.tileY = nextY;
      if (Math.abs(dx) > Math.abs(dy)) {
        char.walkDir = dx >= 0 ? 'right' : 'left';
      } else {
        char.walkDir = dy >= 0 ? 'down' : 'up';
      }
      char.direction = dx >= 0 ? 1 : -1;
      return false;
    },

    separation: function (characters) {
      for (var i = 0; i < characters.length; i++) {
        for (var j = i + 1; j < characters.length; j++) {
          var a = characters[i];
          var b = characters[j];
          var dx = b.tileX - a.tileX;
          var dy = b.tileY - a.tileY;
          var dist = Math.hypot(dx, dy);
          if (dist === 0) {
            dx = (Math.random() - 0.5) * 0.01;
            dy = (Math.random() - 0.5) * 0.01;
            dist = Math.hypot(dx, dy) || 0.001;
          }
          if (dist < MIN_DIST && dist > 0) {
            var push = (MIN_DIST - dist) / 2;
            var nx = dx / dist;
            var ny = dy / dist;
            a.tileX -= nx * push;
            a.tileY -= ny * push;
            b.tileX += nx * push;
            b.tileY += ny * push;
          }
        }
      }
    },

    clampCharacters: function (characters) {
      for (var i = 0; i < characters.length; i++) {
        var c = characters[i];
        c.tileX = Math.min(MAX_X, Math.max(MIN_X, c.tileX));
        c.tileY = Math.min(MAX_Y, Math.max(MIN_Y, c.tileY));
      }
    },

    // Draw floor/walls (behind everything)
    drawBase: function (ctx) {
      if (!floorImg) return;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(floorImg, originX, originY, ROOM_W * SCALE, ROOM_H * SCALE);
      ctx.restore();
    },

    // Return the array of layer1 objects for depth sorting
    getLayer1Objects: function () {
      return layer1Objects;
    },

    // Draw a single layer1 object by blitting its bounding box from propsImg
    drawLayer1Object: function (ctx, obj) {
      if (!propsImg) return;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(propsImg,
        obj.x, obj.y, obj.w, obj.h,
        originX + obj.x * SCALE, originY + obj.y * SCALE,
        obj.w * SCALE, obj.h * SCALE);
      ctx.restore();
    },

    getRoomRows: function () { return ROOM_ROWS; },

    // Legacy stubs
    isDebugTilePicker: function () { return false; },
    _setDebugTilePicker: function () {},
    drawTilePicker: function () {},
    getTilePickerRects: function () { return {}; },
    getTilePickerPick: function () { return null; },
  };
})();
