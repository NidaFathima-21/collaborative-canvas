# Collaborative Canvas

Real-time collaborative drawing canvas built with Node.js and Socket.io (vanilla JS frontend). This repo implements the core assignment: realtime drawing sync, cursor indicators, global undo/redo, simple conflict handling via op ordering, and UI controls.

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Start server:

```bash
npm start
```

3. Open multiple browser tabs and visit `http://localhost:3000`.

## Features
- Brush with color and stroke width
- Eraser (replayable using `globalCompositeOperation = 'destination-out'`)
- Real-time stroke streaming (chunks)
- Cursor indicators for remote users
- Global undo/redo (LIFO across all users)
- Room support (single default room)

## How to test
- Open 2-4 tabs and draw in one — others see it in real time.
- Press Undo in one tab — all tabs will remove the last committed stroke.
- Reload a tab — it will request `full_state` and receive the committed ops to replay.

## Known limitations
- In-memory op log only (no persistent DB) — restart clears canvas
- Undo is a global LIFO operation (removes last op regardless of author)
- No authentication — simple user identity only for demo
- No advanced conflict resolution (no CRDT). This is a pragmatic choice for a 3–5 day build.

## Next steps (if you have more time)
- Persist ops to DB or use periodic snapshot images
- Implement per-user undo or selective undo via CRDTs
- Add rooms UI, mobile touch polish, and shapes/text tools
- Add operation compression (binary / delta encoding) for scale
