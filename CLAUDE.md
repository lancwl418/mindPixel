# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Inner Office – Work Layer** is a desktop visualization tool that shows pixel-art characters walking around as a transparent overlay. Characters respond to low-resolution system signals (keyboard activity, CPU load, window switching). It never judges, labels emotions, or suggests actions.

## Commands

```bash
npm start        # Run the app
npm run dev      # Run with NODE_ENV=development
```

## Architecture

Three independent modules connected by a plain data contract:

- **signals/** — Polls system activity every 500ms in Electron main process. Produces `{ activeApp, keyboardRate, windowSwitchRate, cpuLoad }`.
- **characters/** — Pure JS state machines (no Node deps). Each character has an `energy` value that lerps toward a signal-derived target. Energy thresholds determine state: sitting (<0.2), idle (0.2–0.6), walking (>0.6).
- **renderer/** — Canvas-based 30fps animation loop in Electron renderer process. Draws 16×16 pixel-art sprites scaled 2×. Contains `room.js` (tile-based environment), `atlas.js` (tileset loader), `sprite-sheet.js` (character animation), and `renderer.js` (main loop + character classes).

Data flow: `main process (signals) → IPC → renderer process (characters + canvas)`

Character logic runs in the renderer for frame-accurate animation. The characters/ module must stay pure JS (no Node.js imports).

## Key Design Constraints

- **Never judge the user** — signals drive character behavior, not conclusions
- **No alerts, popups, notifications** — characters simply exist and move
- **Gradual transitions** — LERP_SPEED=0.05, ~1 second to respond to signal changes
- **Local-only, no content logging, no analytics**
- **macOS permissions**: Accessibility (osascript), Input Monitoring (keyboard counting). App must degrade gracefully if permissions denied.

## Overlay Window

Electron BrowserWindow configured as: transparent, frameless, click-through (`setIgnoreMouseEvents(true)`), always-on-top at screen-saver level, `type: 'panel'` (non-activating on macOS), visible on all workspaces.

## Sprite Sheet Format

Each character has a PNG sprite sheet: 16×16px frames, 4 columns × 3 rows.
- Row 0: idle (4 frames)
- Row 1: walking (4 frames)
- Row 2: sitting (2 frames)

## Visual & Mood Direction (Pixel World)

- The visualization should feel like a calm Game Boy–era pixel world (Pokemon-like).
- The world is more important than productivity.
- Characters are small and non-dominant within the environment.
- Motions should be slow, minimal, and breathable.
- Idle states are preferred over constant activity.
- No UI indicators, numbers, meters, or labels.
- The app should feel safe to keep open for long periods.

## Inner Office — Implementation Guard

- First implementation focuses on environment only.
- No new character behaviors or signals at this stage.
- Environment is static-first, animation-second.
- Only 1–2 ambient animations allowed.
- Characters must remain smaller than furniture.

---

## Room / Tilemap System (room.js)

### How It Works Today

`room.js` is an IIFE that exposes a global `Room` object. It renders a tile-based office using three atlas PNGs loaded from `src/assets/tiles/`:

| Atlas file | Variable | Content |
|---|---|---|
| `floors.png` | `floorsImg` | Floor autotiles — ground patterns, carpets |
| `walls.png` | `wallsImg` | Wall autotiles — edges, corners, panels |
| `props.png` | `propsImg` | Furniture & objects — desks, chairs, plants, windows, rugs, etc. |

Constants: `TILE_SIZE = 16`, `SCALE = 2`, `ROOM_COLS = 16`, `ROOM_ROWS = 11`, `PADDING = 24`.

The room anchors to the **bottom-right** of the screen: `originX = canvasWidth - roomPxW - PADDING`.

### Tile Coordinate Format

All tile references use `{ x, y }` where x/y are **tile-grid indices** (not pixel coords) into the corresponding atlas PNG. The atlas is a grid of 16×16 cells.

Example: `{ x: 3, y: 6 }` → source rect at pixel `(48, 96)` in the atlas.

Use the **debug tile picker** (press `P` at runtime) to find coordinates. Click a tile to log and copy its `{ x, y }` to clipboard.

### Current Tile Definitions

```javascript
// floors.png
const FLOOR_A = { x: 3, y: 6 };    // primary floor tile
const FLOOR_B = { x: 3, y: 12 };   // alternate (checkerboard pattern)

// walls.png
const WALL_TOP   = { x: 16, y: 0 };
const WALL_LEFT  = { x: 8, y: 3 };
const WALL_RIGHT = { x: 3, y: 3 };
const WALL_TL    = { x: 0, y: 0 };  // TODO: set to correct atlas coords
const WALL_TR    = { x: 0, y: 0 };  // TODO: set to correct atlas coords

// props.png
const RUG    = { x: 8, y: 28 };
const TABLE  = { x: 0, y: 9 };
const WINDOW = { x: 0, y: 10 };
const PLANT  = { x: 6, y: 25 };
```

### Rendering Pipeline

```
renderer.js game loop (30fps):
  1. ctx.clearRect(...)
  2. Room.drawBase(ctx)          → draws floors + walls (drawRoomAll)
  3. Build sorted drawable list:
     - Room.getPropDrawList()    → returns prop objects with { tile, size, at }
     - characters                → each has tileY for depth
     Sort all by footY (tileY), lower first
  4. Draw each in order:
     - props via Room.drawPropAt(ctx, at, tile, size)
     - characters via sprite sheet
```

This ensures correct depth sorting: objects/characters with lower tileY (further from viewer) draw first.

### Key Functions in room.js

| Function | Purpose |
|---|---|
| `drawTile(ctx, img, tile, gridX, gridY, oX, oY)` | Draw a single 16×16 tile at grid position |
| `drawTileBlock(ctx, img, tile, size, at, oX, oY)` | Draw a multi-tile object (size = `{w, h}` in tiles) |
| `drawRoomAll(ctx)` | Render all floors + walls |
| `getPropDrawList()` | Return array of `{ tile, size, at }` for all furniture |
| `tileToPixel(tileX, tileY, canvasHeight)` | Convert tile coords → screen pixel coords |
| `stepCharacterTowardTarget(char)` | Move character toward wander target in tile space |
| `getInteriorTileBounds()` | Return `{ minX, maxX, minY, maxY }` (walkable area = 1 to COLS-2 / ROWS-2) |

### Prop Format

Props are defined in `getPropDrawList()` as:
```javascript
{ tile: { x, y },  size: { w, h },  at: { x, y } }
//  atlas coords     size in tiles     position in room grid (bottom-left anchor)
```

The `at.y` value is used for depth sorting — it represents the "foot" row of the object. `drawTileBlock` offsets tall objects upward: `dy = at.y - (size.h - 1)`.

---

## Tileset Atlas Reference

### floors.png (A2_Office_Floors)

8 ground types across, 3 pattern rows each (solid, diamond-grid, dotted). Organized in blocks. Useful tiles for the office:

- Row 0 (y=0–5): Solid colors — dark gray, blue-gray, sage, slate blue, taupe, lavender, khaki, teal
- Row 6–11 (y=6–11): Diamond/cross-hatch patterns in same color order
- Row 12–17 (y=12–17): Dotted patterns in same color order

Current usage: `FLOOR_A = {x:3, y:6}` (slate blue diamond), `FLOOR_B = {x:3, y:12}` (slate blue dotted).

### walls.png (A4_Office_Walls)

RPG Maker A4 autotile format. Multiple wall styles with top caps, side edges, inner panels, corners. The sheet has walls in groups — each wall style occupies a block of columns.

**TODO**: Map corner tiles (WALL_TL, WALL_TR) and add WALL_BOTTOM, WALL_BL, WALL_BR tiles. Use the debug tile picker (`P` key) to identify correct coordinates.

### props.png (B-C-D-E_Office_2_No_Shadows)

32×32 tile grid (512×512 px). Rich set of office objects. Key items by approximate region:

**Seating** (top rows):
- Pink/red office chairs: around (0,0)–(5,1)
- White/gray office chairs: around (6,0)–(9,1)

**Appliances** (top-right):
- Water coolers: around (20,0)–(23,1)
- Refrigerators: around (24,0)–(27,1)
- Vending machines: around (28,0)–(31,1)

**Large furniture** (rows 2–5):
- Wooden wardrobe/closet: around (0,2)–(3,3)
- Long counter/reception desk: around (4,2)–(11,3)
- Sofas/couches (purple): around (0,4)–(5,5)
- Windows: around (4,4)–(11,5)

**Wall items** (rows 6–9):
- Clocks: around (0,6)–(7,7)
- Whiteboards/frames: around (8,6)–(15,7)
- Monitors/TVs/computers: around (16,6)–(31,7)
- Landscape paintings (large, framed): around (0,8)–(15,9)
- Printers/copiers: around (16,8)–(21,9)

**Boards & machines** (rows 10–11):
- Chalkboard: around (0,10)–(5,11)
- Presentation charts/graphs: around (6,10)–(15,11)
- Printers/office machines: around (16,10)–(21,11)
- Cardboard boxes: around (24,10)–(31,13)

**Plants** (rows 12–13):
- Potted plants (various): around (0,12)–(15,13)

**Floor items** (rows 14+):
- Rugs/mats: around (0,14)–(7,15)

**Note**: These coordinates are approximate. Always verify with the debug tile picker (`P` key at runtime). Click a tile to copy its exact `{ x, y }` coordinates.

---

## Environment Build Plan

### Phase 1: Complete the Basic Room

**Goal**: A finished, cozy 16×11 office that characters walk around in.

1. **Fix wall corners** — Use the tile picker to find correct WALL_TL, WALL_TR, and add WALL_BOTTOM, WALL_BL, WALL_BR tiles. The room currently has no bottom wall.

2. **Add floor variety** — Consider a carpet/rug zone using a different floor tile color to break up the checkerboard. Maybe a warmer tone under the seating area.

3. **Expand prop list** — Add more furniture to `getPropDrawList()`. Target layout:

```
W  W  W  W  W  W  W  W  W  W  W  W  W  W  W  W
W  .  .  .  .  .  .  .  .  .  .  .  .  .  .  W
W  .  K  K  .  .  K  K  .  .  .  .  .  B  B  W
W  .  C  .  .  .  C  .  .  .  .  .  .  B  B  W
W  .  .  .  .  .  .  .  .  .  K  K  .  .  .  W
W  .  .  .  .  .  .  .  .  .  C  .  .  .  .  W
W  .  .  .  .  .  .  .  .  .  .  .  .  P  .  W
W  .  S  S  .  .  .  .  .  .  .  .  .  .  .  W
W  .  S  S  .  .  P  .  .  .  .  .  .  M  .  W
W  .  .  .  .  .  .  .  .  .  .  .  .  .  .  W
W  W  W  W  W  W  W  W  W  W  W  W  W  W  W  W

K=desk  C=chair  S=sofa  P=plant  M=machine  B=bookshelf
```

   Design principles:
   - Leave plenty of open floor (characters need space to wander)
   - Workstations in groups of 2, not rows
   - One lounge corner with sofa
   - Plants in corners for warmth
   - One machine (vending/coffee) area

4. **Add collision awareness** — Characters currently wander freely within `MIN_X..MAX_X, MIN_Y..MAX_Y`. Add a `collisionMap[y][x]` (0=walkable, 1=blocked) and check it in `stepCharacterTowardTarget` and `getNewWanderTarget` so characters path around furniture.

### Phase 2: Polish (only after Phase 1 is solid)

- A wall clock that slowly ticks (swap 2 frames every few seconds)
- A computer screen with subtle flicker
- Window with gentle light glow
- Nothing else — keep it calm

### Implementation Rules

- All changes go in `room.js`. Do not restructure into separate files.
- Keep the IIFE / `Room` global pattern.
- `TILE_SIZE`, `SCALE`, coordinate format `{ x, y }`, and all existing public methods must not change signature.
- Use the debug tile picker (`P`) to find every tile coordinate — never guess.
- Test with `npm run dev` after every change.
- Props must define correct `size: { w, h }` — multi-tile objects (desks, sofas) need w>1 or h>1.
- Depth sorting is already handled by renderer.js — just ensure `at.y` is the foot/bottom row.
