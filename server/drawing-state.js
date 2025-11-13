// server/drawing-state.js
const rooms = {}; // { roomId: { ops: [], redo: [], users: {}, inProgress: {} } }

function ensure(roomId){ if(!rooms[roomId]) rooms[roomId] = { ops: [], redo: [], users: {}, inProgress: {} }; return rooms[roomId]; }

function joinUser(roomId, user){ const r = ensure(roomId); r.users[user.userId] = user; if(!r.users[user.userId].color) assignColorToUser(r, user.userId); }
function leaveUser(roomId, userId){ const r = ensure(roomId); delete r.users[userId]; }
function getUserColor(roomId, userId){ const r = ensure(roomId); return (r.users[userId] && r.users[userId].color) || assignColorToUser(r, userId); }

function assignColorToUser(room, userId){ const palette = ['#e6194b','#3cb44b','#ffe119','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6','#bcf60c'];
  const idx = Object.keys(room.users).indexOf(userId) % palette.length;
  const c = palette[idx] || palette[Math.floor(Math.random()*palette.length)];
  room.users[userId] = room.users[userId] || {}; room.users[userId].color = c; return c; }

function appendChunk(roomId, chunk){ const r = ensure(roomId); r.inProgress[chunk.opId] = r.inProgress[chunk.opId] || { opId: chunk.opId, userId: chunk.userId, color: chunk.color, width: chunk.width, mode: chunk.mode, points: [] };
  r.inProgress[chunk.opId].points = r.inProgress[chunk.opId].points.concat(chunk.points || []);
}

function commitOp(roomId, opId){ const r = ensure(roomId); const op = r.inProgress[opId]; if(!op) return null; r.ops.push(op); delete r.inProgress[opId]; r.redo = []; return op; }

function undo(roomId){ const r = ensure(roomId); if(r.ops.length === 0) return null; const op = r.ops.pop(); r.redo.push(op); return op; }
function redo(roomId){ const r = ensure(roomId); if(r.redo.length === 0) return null; const op = r.redo.pop(); r.ops.push(op); return op; }
function getOps(roomId){ return ensure(roomId).ops; }

module.exports = { joinUser, leaveUser, getUserColor, appendChunk, commitOp, undo, redo, getOps };
