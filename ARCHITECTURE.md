# Architecture Overview

## Components
- **Client**: Two stacked canvases (`main` and `temp`). `main` stores committed ops; `temp` shows in-progress strokes (local & remote). Frontend sends stroke chunks to server while drawing.
- **Server**: Node + Socket.io. Maintains an ordered op log (`ops`) for each room and an `inProgress` buffer. Commits operations on stroke end and broadcasts to clients.

## WebSocket Protocol
Client → Server messages:
- `join_room` { roomId, userId, name }
- `cursor_move` { userId, x, y } // coordinates normalized to 0..1
- `stroke_start` { opId, userId, color, width, mode }
- `stroke_chunk` { opId, userId, color, width, mode, points, last }
- `undo` { userId }
- `redo` { userId }

Server → Client messages:
- `full_state` { ops }
- `user_joined` / `user_left`
- `cursor_update`
- `stroke_chunk`
- `op_commit`
- `op_remove`

## Undo/Redo Strategy
- Server maintains an ordered `ops` array and `redo` stack per room.
- `undo` pops the last op from `ops` into `redo` and emits `op_remove` to all clients.
- `redo` pops from `redo` back into `ops` and emits `op_commit`.

This LIFO global undo is simple, deterministic, and easy to reason about in limited time. It matches the requirement "Undo/Redo works globally across all users." Selective undo (per-user) or tombstone-based CRDTs would be more complex and are documented as future work.

## Performance decisions
- **Batching**: Client batches points into `stroke_chunk` messages at a small interval (30–50ms) to reduce network traffic.
- **Two canvas layers**: Avoids expensive redraws of committed history while showing low-latency temp strokes.
- **Eraser as op mode**: Erasing uses `globalCompositeOperation = 'destination-out'` so it plays back as an op.

## Conflict resolution
- Later ops are rendered on top of earlier ones — simple painter's model. This is deterministic because server decides order.

## Scaling notes
- To scale to many users: shard rooms, persist snapshots to disk/DB, and store periodic PNG snapshots to avoid replaying thousands of ops on join.
- For collaborative correctness under heavy concurrent edits, consider a CRDT (e.g., RGA or operation-based approach) to allow selective undos and offline edits.
