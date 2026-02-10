/**
 * Pokemon-style tile-based room. Three atlases: floors, walls, props.
 * Fixed TILE_SIZE=16, SCALE=4. Room is a small diorama bottom-right.
 * Render order: floor → walls → props back → (characters) → props front.
 */
const Room = (function () {
  const TILE_SIZE = 16;
  const SCALE = 4;
  const ROOM_COLS = 10;
  const ROOM_ROWS = 8;
  const PADDING = 24;

  const TILE_PX = TILE_SIZE * SCALE;

  const FLOOR_A = { tx: 0, ty: 0 };
  const FLOOR_B = { tx: 1, ty: 0 };
  const WALL_TOP = { tx: 0, ty: 0 };
  const WALL_LEFT = { tx: 0, ty: 1 };
  const WALL_RIGHT = { tx: 1, ty: 1 };
  const RUG = { tx: 0, ty: 0 };
  const TABLE_BACK = { tx: 1, ty: 0 };
  const TABLE_FRONT = { tx: 1, ty: 1 };
  const PLANT = { tx: 2, ty: 0 };

  let canvasWidth = 0;
  let canvasHeight = 0;
  let originX = 0;
  let originY = 0;
  let roomPxW = 0;
  let roomPxH = 0;

  let floorsImg = null;
  let wallsImg = null;
  let propsImg = null;
  let atlasPaths = { floors: '', walls: '', props: '' };
  let atlasErrorLogged = { floors: false, walls: false, props: false };

  const DEBUG_ATLAS_SCALE = 2;
  const DEBUG_BASE = 20;
  const DEBUG_GAP = 20;
  const GRID = 16;

  function drawTile(ctx, img, tx, ty, dx, dy) {
    if (!img || !img.complete || !img.naturalWidth) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      tx * TILE_SIZE,
      ty * TILE_SIZE,
      TILE_SIZE,
      TILE_SIZE,
      dx,
      dy,
      TILE_SIZE * SCALE,
      TILE_SIZE * SCALE
    );
  }

  function allAtlasesLoaded() {
    return floorsImg && floorsImg.complete && floorsImg.naturalWidth > 0 &&
      wallsImg && wallsImg.complete && wallsImg.naturalWidth > 0 &&
      propsImg && propsImg.complete && propsImg.naturalWidth > 0;
  }

  function drawFloorLayer(ctx) {
    if (!allAtlasesLoaded()) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let y = 1; y <= ROOM_ROWS - 2; y++) {
      for (let x = 1; x <= ROOM_COLS - 2; x++) {
        const tile = (x + y) % 2 === 0 ? FLOOR_A : FLOOR_B;
        const dx = originX + x * TILE_PX;
        const dy = originY + y * TILE_PX;
        drawTile(ctx, floorsImg, tile.tx, tile.ty, dx, dy);
      }
    }
    ctx.restore();
  }

  function drawWallLayer(ctx) {
    if (!allAtlasesLoaded()) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let x = 0; x < ROOM_COLS; x++) {
      const dx = originX + x * TILE_PX;
      const dy = originY + 0 * TILE_PX;
      drawTile(ctx, wallsImg, WALL_TOP.tx, WALL_TOP.ty, dx, dy);
    }
    for (let y = 1; y <= ROOM_ROWS - 1; y++) {
      const dxLeft = originX + 0 * TILE_PX;
      const dxRight = originX + (ROOM_COLS - 1) * TILE_PX;
      const dy = originY + y * TILE_PX;
      drawTile(ctx, wallsImg, WALL_LEFT.tx, WALL_LEFT.ty, dxLeft, dy);
      drawTile(ctx, wallsImg, WALL_RIGHT.tx, WALL_RIGHT.ty, dxRight, dy);
    }
    ctx.restore();
  }

  function drawPropsBack(ctx) {
    if (!allAtlasesLoaded()) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    drawTile(ctx, propsImg, RUG.tx, RUG.ty, originX + 3 * TILE_PX, originY + 4 * TILE_PX);
    drawTile(ctx, propsImg, TABLE_BACK.tx, TABLE_BACK.ty, originX + 3 * TILE_PX, originY + 3 * TILE_PX);
    ctx.restore();
  }

  function drawPropsFront(ctx) {
    if (!allAtlasesLoaded()) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    drawTile(ctx, propsImg, TABLE_FRONT.tx, TABLE_FRONT.ty, originX + 3 * TILE_PX, originY + 4 * TILE_PX);
    drawTile(ctx, propsImg, PLANT.tx, PLANT.ty, originX + 7 * TILE_PX, originY + 3 * TILE_PX);
    ctx.restore();
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Load failed: ' + src)); };
      img.src = src;
    });
  }

  return {
    init(opts) {
      canvasWidth = opts.canvasWidth;
      canvasHeight = opts.canvasHeight;
      roomPxW = ROOM_COLS * TILE_SIZE * SCALE;
      roomPxH = ROOM_ROWS * TILE_SIZE * SCALE;
      originX = canvasWidth - roomPxW - PADDING;
      originY = canvasHeight - roomPxH - PADDING;
    },

    loadAtlases(basePath) {
      basePath = basePath || '';
      atlasPaths.floors = basePath + 'floors.png';
      atlasPaths.walls = basePath + 'walls.png';
      atlasPaths.props = basePath + 'props.png';
      const p1 = loadImage(atlasPaths.floors);
      const p2 = loadImage(atlasPaths.walls);
      const p3 = loadImage(atlasPaths.props);
      return Promise.all([p1, p2, p3]).then(function (imgs) {
        floorsImg = imgs[0];
        wallsImg = imgs[1];
        propsImg = imgs[2];
        return { floorsImg, wallsImg, propsImg };
      });
    },

    isAtlasesReady() {
      return allAtlasesLoaded();
    },

    getFloorBounds() {
      const interiorLeft = originX + 1 * TILE_PX;
      const interiorTop = originY + 1 * TILE_PX;
      const interiorW = (ROOM_COLS - 2) * TILE_PX;
      const interiorH = (ROOM_ROWS - 2) * TILE_PX;
      return {
        x: interiorLeft,
        y: interiorTop,
        w: interiorW,
        h: interiorH,
      };
    },

    drawBase(ctx) {
      drawFloorLayer(ctx);
      drawWallLayer(ctx);
    },

    drawObjectsBack(ctx) {
      drawPropsBack(ctx);
    },

    drawObjectsFront(ctx) {
      drawPropsFront(ctx);
    },

    getDebugLayout(propsScrollY) {
      propsScrollY = propsScrollY || 0;
      const fw = (floorsImg && floorsImg.naturalWidth) || 0;
      const fh = (floorsImg && floorsImg.naturalHeight) || 0;
      const ww = (wallsImg && wallsImg.naturalWidth) || 0;
      const wh = (wallsImg && wallsImg.naturalHeight) || 0;
      const pw = (propsImg && propsImg.naturalWidth) || 0;
      const ph = (propsImg && propsImg.naturalHeight) || 0;
      if (fw === 0 && ww === 0 && pw === 0) return { scale: 1, floors: {}, walls: {}, props: {}, maxScroll: 0, propsBaseY: 0 };

      const availW = Math.max(100, canvasWidth - DEBUG_BASE * 2 - DEBUG_GAP * 2);
      const row1W = fw + ww;
      const scaleW = row1W > 0 ? availW / row1W : DEBUG_ATLAS_SCALE;
      const row1H = Math.max(fh, wh);
      const totalH = row1H + ph;
      const availH = Math.max(100, canvasHeight - DEBUG_BASE * 2 - DEBUG_GAP * 2);
      const scaleH = totalH > 0 ? availH / totalH : DEBUG_ATLAS_SCALE;
      const scale = Math.max(0.25, Math.min(DEBUG_ATLAS_SCALE, scaleW, scaleH));

      const floorsDrawW = fw * scale;
      const floorsDrawH = fh * scale;
      const wallsDrawW = ww * scale;
      const wallsDrawH = wh * scale;
      const propsDrawW = pw * scale;
      const propsDrawH = ph * scale;
      const row1Height = Math.max(floorsDrawH, wallsDrawH);
      const propsBaseY = DEBUG_BASE + row1Height + DEBUG_GAP;

      const maxScroll = Math.max(0, (propsBaseY + propsDrawH + DEBUG_BASE) - canvasHeight);
      const propsY = propsBaseY - propsScrollY;

      return {
        scale,
        maxScroll,
        propsBaseY,
        floors: { name: 'floors', x: DEBUG_BASE, y: DEBUG_BASE, w: floorsDrawW, h: floorsDrawH, scale, nw: fw, nh: fh },
        walls: { name: 'walls', x: DEBUG_BASE + floorsDrawW + DEBUG_GAP, y: DEBUG_BASE, w: wallsDrawW, h: wallsDrawH, scale, nw: ww, nh: wh },
        props: { name: 'props', x: DEBUG_BASE, y: propsY, w: propsDrawW, h: propsDrawH, scale, nw: pw, nh: ph },
      };
    },

    getTilePickerRects(propsScrollY) {
      return this.getDebugLayout(propsScrollY);
    },

    getTilePickerPick(canvasX, canvasY, propsScrollY) {
      const layout = this.getDebugLayout(propsScrollY || 0);
      const tileSize = GRID * layout.scale;
      for (const key of ['floors', 'walls', 'props']) {
        const r = layout[key];
        if (!r || r.w <= 0 || r.h <= 0) continue;
        if (canvasX >= r.x && canvasX < r.x + r.w && canvasY >= r.y && canvasY < r.y + r.h) {
          const tx = Math.floor((canvasX - r.x) / tileSize);
          const ty = Math.floor((canvasY - r.y) / tileSize);
          return { atlas: r.name, tx, ty };
        }
      }
      return null;
    },

    drawTilePicker(ctx, mouseX, mouseY, propsScrollY) {
      propsScrollY = propsScrollY || 0;
      const layout = this.getDebugLayout(propsScrollY);
      const s = layout.scale;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = '12px monospace';
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;

      const panels = [
        { key: 'floors', img: floorsImg, label: 'FLOORS' },
        { key: 'walls', img: wallsImg, label: 'WALLS' },
        { key: 'props', img: propsImg, label: 'PROPS' },
      ];

      let hoverPick = null;
      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        const r = layout[p.key];
        if (!r || !p.img || !p.img.complete || !p.img.naturalWidth || r.w <= 0 || r.h <= 0) continue;
        ctx.drawImage(p.img, 0, 0, r.nw, r.nh, r.x, r.y, r.w, r.h);
        for (let gx = 0; gx <= r.nw; gx += GRID) {
          ctx.beginPath();
          ctx.moveTo(r.x + gx * s, r.y);
          ctx.lineTo(r.x + gx * s, r.y + r.h);
          ctx.stroke();
        }
        for (let gy = 0; gy <= r.nh; gy += GRID) {
          ctx.beginPath();
          ctx.moveTo(r.x, r.y + gy * s);
          ctx.lineTo(r.x + r.w, r.y + gy * s);
          ctx.stroke();
        }
        const tileSize = GRID * s;
        const tx = Math.floor((mouseX - r.x) / tileSize);
        const ty = Math.floor((mouseY - r.y) / tileSize);
        const inside = mouseX >= r.x && mouseX < r.x + r.w && mouseY >= r.y && mouseY < r.y + r.h;
        if (inside) hoverPick = { atlas: p.key, tx, ty, label: p.label, r };
        ctx.fillStyle = '#000';
        ctx.fillRect(r.x, r.y - 14, Math.max(100, r.w), 14);
        ctx.fillStyle = '#0f0';
        let labelText = p.label;
        if (p.key === 'props' && layout.maxScroll > 0) {
          labelText = 'props scroll: ' + Math.round(propsScrollY) + '/' + Math.round(layout.maxScroll);
        }
        if (inside) labelText += ' (' + tx + ',' + ty + ')';
        ctx.fillText(labelText, r.x + 2, r.y - 2);
        if (inside) {
          ctx.fillStyle = '#000';
          ctx.fillRect(r.x, r.y, 36, 14);
          ctx.fillStyle = '#0f0';
          ctx.fillText('(' + tx + ',' + ty + ')', r.x + 2, r.y + 11);
        }
      }

      if (hoverPick) {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        const msg = hoverPick.label + ' (' + hoverPick.tx + ',' + hoverPick.ty + ')';
        const pad = 6;
        const mw = ctx.measureText(msg).width + pad * 2;
        const mx = Math.min(Math.max(mouseX + 12, 4), ctx.canvas.width - mw - 4);
        const my = Math.min(mouseY + 20, ctx.canvas.height - 22);
        ctx.fillRect(mx, my - 14, mw, 18);
        ctx.strokeRect(mx, my - 14, mw, 18);
        ctx.fillStyle = '#000';
        ctx.fillText(msg, mx + pad, my);
      }
      ctx.restore();
    },

    drawAtlasHealthCheck(ctx) {
      const layout = this.getDebugLayout(0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = '14px monospace';

      const panels = [
        { key: 'floors', img: floorsImg, path: atlasPaths.floors, logged: atlasErrorLogged.floors },
        { key: 'walls', img: wallsImg, path: atlasPaths.walls, logged: atlasErrorLogged.walls },
        { key: 'props', img: propsImg, path: atlasPaths.props, logged: atlasErrorLogged.props },
      ];
      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        const r = layout[p.key];
        if (!r || !r.nw) continue;
        const loaded = p.img && p.img.complete && p.img.naturalWidth > 0;
        ctx.fillStyle = loaded ? '#0f0' : '#f00';
        ctx.fillText(loaded ? p.key + ' loaded' : p.key + ' NOT loaded', r.x, r.y - 4);
        if (!loaded) {
          if (!atlasErrorLogged[p.key]) { console.error('Atlas failed to load: ' + p.path); atlasErrorLogged[p.key] = true; }
        }
        if (loaded) {
          ctx.drawImage(p.img, 0, 0, r.nw, r.nh, r.x, r.y, r.w, r.h);
        }
      }
      ctx.restore();
    },

    drawAtlasDebug(ctx, mouseX, mouseY) {
      if (!floorsImg || !wallsImg || !propsImg) return;
      const grid = TILE_SIZE;
      const debugScale = 2;
      const cell = grid * debugScale;
      const imgs = [
        { img: floorsImg, label: 'floors' },
        { img: wallsImg, label: 'walls' },
        { img: propsImg, label: 'props' },
      ];
      let ox = 0;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = '12px monospace';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(255,0,0,0.6)';
      ctx.lineWidth = 1;
      for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i].img;
        const w = img.naturalWidth * debugScale;
        const h = img.naturalHeight * debugScale;
        ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, ox, 0, w, h);
        for (let gx = 0; gx <= img.naturalWidth; gx += grid) {
          ctx.beginPath();
          ctx.moveTo(ox + gx * debugScale, 0);
          ctx.lineTo(ox + gx * debugScale, h);
          ctx.stroke();
        }
        for (let gy = 0; gy <= img.naturalHeight; gy += grid) {
          ctx.beginPath();
          ctx.moveTo(ox, gy * debugScale);
          ctx.lineTo(ox + w, gy * debugScale);
          ctx.stroke();
        }
        const tx = Math.floor((mouseX - ox) / cell);
        const ty = Math.floor(mouseY / cell);
        if (mouseX >= ox && mouseX < ox + w && mouseY >= 0 && mouseY < h) {
          ctx.fillStyle = '#000';
          ctx.fillRect(ox, 0, w, 18);
          ctx.fillStyle = '#0f0';
          ctx.fillText(imgs[i].label + ' tile: (' + tx + ',' + ty + ')', ox + 4, 13);
        }
        ox += w + 8;
      }
      ctx.restore();
    },
  };
})();
