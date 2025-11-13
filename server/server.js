// server/server.js
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const drawing = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '..', 'client')));

io.on('connection', socket => {
  console.log('socket connected', socket.id);

  socket.on('join_room', ({ roomId, userId, name }) => {
    socket.join(roomId);
    socket.data.userId = userId;
    socket.data.roomId = roomId;
    socket.data.name = name;
    drawing.joinUser(roomId, { socketId: socket.id, userId, name });

    const color = drawing.getUserColor(roomId, userId);
    io.to(roomId).emit('user_joined', { userId, name, color });

    const ops = drawing.getOps(roomId);
    socket.emit('full_state', { ops });
  });

  socket.on('stroke_start', data => {
    // keep or log in-progress if desired
  });

  socket.on('stroke_chunk', chunk => {
    const roomId = socket.data.roomId;
    if(!roomId) return;
    drawing.appendChunk(roomId, chunk);
    socket.to(roomId).emit('stroke_chunk', chunk);
    if(chunk.last){
      const op = drawing.commitOp(roomId, chunk.opId);
      if(op) io.to(roomId).emit('op_commit', op);
    }
  });

  socket.on('undo', ({ userId }) => {
    const roomId = socket.data.roomId;
    if(!roomId) return;
    const removed = drawing.undo(roomId);
    if(removed) io.to(roomId).emit('op_remove', { opId: removed.opId });
  });

  socket.on('redo', ({ userId }) => {
    const roomId = socket.data.roomId;
    if(!roomId) return;
    const op = drawing.redo(roomId);
    if(op) io.to(roomId).emit('op_commit', op);
  });

  socket.on('cursor_move', c => {
    const roomId = socket.data.roomId;
    if(!roomId) return;
    c.userId = socket.data.userId;
    socket.to(roomId).emit('cursor_update', c);
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    const uid = socket.data.userId;
    if(roomId && uid){
      drawing.leaveUser(roomId, uid);
      io.to(roomId).emit('user_left', { userId: uid });
    }
  });
});

server.listen(PORT, ()=> console.log('Server listening on', PORT));
