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
- **renderer/** — Canvas-based 30fps animation loop in Electron renderer process. Draws 16×16 pixel-art sprites scaled 4×.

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
