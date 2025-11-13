// client/websocket.js
(function(){
  const socket = io();
  const subs = {};
  socket.on('connect', ()=> console.log('socket connected', socket.id));

  socket.on('disconnect', ()=> console.log('socket disconnected'));

  function subscribe(ev, cb){ if(!subs[ev]) subs[ev]=[]; subs[ev].push(cb); }
  function emit(ev, data){ socket.emit(ev, data); }

  // forward some server events to subscribers
  const events = ['user_joined','user_left','cursor_update','stroke_chunk','op_commit','op_remove','full_state','ack','error'];
  events.forEach(ev => socket.on(ev, data => { (subs[ev]||[]).forEach(cb => cb(data)); }));

  // also expose raw socket if needed
  window.SOCKET = { subscribe, emit, socket };
})();
