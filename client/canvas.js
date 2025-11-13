// client/canvas.js
window.CANVAS_APP = (function(){
  let mainCanvas, tempCanvas, mainCtx, tempCtx;
  let w=800,h=600;
  let drawing=false, points=[], opId=null, mode='draw';
  let userId, name, roomId, color='#000', strokeWidth=4;
  let serverState = []; // mirror of committed ops
  const cursors = {}; // remote cursor DOM elements

  function init(opts){
    userId = opts.userId; name = opts.name; roomId = opts.roomId || 'default';
    mainCanvas = document.getElementById('main');
    tempCanvas = document.getElementById('temp');
    mainCtx = mainCanvas.getContext('2d');
    tempCtx = tempCanvas.getContext('2d');

    color = document.getElementById('color').value;
    strokeWidth = +document.getElementById('width').value;

    window.addEventListener('resize', resize);
    resize();

    setupUI();
    setupSocket();
    attachPointerEvents();
  }

  function resize(){
    const rect = document.getElementById('canvas-wrap').getBoundingClientRect();
    w = mainCanvas.width = tempCanvas.width = Math.floor(rect.width);
    h = mainCanvas.height = tempCanvas.height = Math.floor(rect.height);
    // redraw committed ops
    redrawMain();
  }

  function setupSocket(){
    SOCKET.emit('join_room', { roomId, userId, name });

    SOCKET.subscribe('full_state', data => {
      serverState = data.ops || [];
      redrawMain();
      document.getElementById('status').innerText = 'Connected';
      refreshUsersUI();
    });

    SOCKET.subscribe('user_joined', u => { serverAddUser(u); });
    SOCKET.subscribe('user_left', u => { serverRemoveUser(u); });
    SOCKET.subscribe('stroke_chunk', handleRemoteChunk);
    SOCKET.subscribe('op_commit', op => { serverState.push(op); redrawMain(); });
    SOCKET.subscribe('op_remove', ({opId}) => { serverState = serverState.filter(o => o.opId !== opId); redrawMain(); });
    SOCKET.subscribe('cursor_update', handleCursorUpdate);
  }

  // user list management (server will include color when emitting)
  const userList = {};
  function serverAddUser(u){ userList[u.userId]=u; refreshUsersUI(); }
  function serverRemoveUser(u){ delete userList[u.userId]; removeCursorDot(u.userId); refreshUsersUI(); }
  function refreshUsersUI(){ document.getElementById('users').innerText = Object.values(userList).map(x=>x.name).join(', '); }

  // remote cursors
  function handleCursorUpdate({ userId: uid, x, y }){
    if(uid === userId) return;
    drawCursor(uid, x * w, y * h);
  }

  function drawCursor(uid, cx, cy){
    let el = cursors[uid];
    if(!el){ el = document.createElement('div'); el.className='cursor-dot'; el.style.zIndex = 30; document.getElementById('canvas-wrap').appendChild(el); cursors[uid]=el; }
    const color = (userList[uid] && userList[uid].color) || '#888';
    el.style.left = cx + 'px'; el.style.top = cy + 'px'; el.style.background = color;
  }
  function removeCursorDot(uid){ if(cursors[uid]){ cursors[uid].remove(); delete cursors[uid]; } }

  // remote stroke chunks: draw temporarily, commit handled by op_commit
  function handleRemoteChunk(chunk){
    const { opId, userId: uid, color: c, width, mode, points, last } = chunk;
    // draw chunk onto tempCtx for remote in-flight
    drawPointsOnCtx(tempCtx, points, c, width, mode);
    if(last){
      // when remote commit arrives we'll replay into main; but keep this safe: clear temp and redraw
      tempCtx.clearRect(0,0,w,h);
    }
  }

  function drawPointsOnCtx(ctx, pts, c, wth, mode){
    if(!pts || pts.length===0) return;
    ctx.save();
    if(mode === 'erase') ctx.globalCompositeOperation = 'destination-out';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = c;
    ctx.lineWidth = wth;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for(let i=1;i<pts.length;i++){ ctx.lineTo(pts[i][0], pts[i][1]); }
    ctx.stroke();
    ctx.restore();
  }

  function redrawMain(){
    mainCtx.clearRect(0,0,w,h);
    for(const op of serverState){ drawPointsOnCtx(mainCtx, op.points, op.color, op.width, op.mode); }
  }

  // pointer events & batching
  let sendTimeout = null;
  function attachPointerEvents(){
    const el = tempCanvas;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); startStroke(e); });
    el.addEventListener('pointermove', e => { pointerMove(e); });
    el.addEventListener('pointerup', e => { endStroke(e); });
    el.addEventListener('pointercancel', e => { endStroke(e); });

    // cursor updates (throttled)
    let lastCursor = 0;
    el.addEventListener('pointermove', e => {
      const t = Date.now();
      if(t - lastCursor > 50){
        SOCKET.emit('cursor_move', { userId, x: e.clientX / w, y: e.clientY / h });
        lastCursor = t;
      }
    });
  }

  function startStroke(e){
    drawing = true; points = []; opId = 'op_' + Math.random().toString(36).slice(2,9);
    addPoint(e);
    SOCKET.emit('stroke_start', { opId, userId, color, width: strokeWidth, mode });
    scheduleSend(false);
  }

  function pointerMove(e){ if(!drawing) return; addPoint(e); drawTemp(); scheduleSend(false); }

  function endStroke(e){ if(!drawing) return; addPoint(e); drawTemp(); scheduleSend(true); // commit
    // optimistic commit locally
    serverState.push({ opId, userId, color, width: strokeWidth, mode, points: points.slice() });
    points = []; drawing=false; tempCtx.clearRect(0,0,w,h); redrawMain();
  }

  function addPoint(e){
    const r = tempCanvas.getBoundingClientRect();
    const x = (e.clientX - r.left);
    const y = (e.clientY - r.top);
    points.push([Math.round(x), Math.round(y)]);
  }

  function drawTemp(){
    tempCtx.clearRect(0,0,w,h);
    drawPointsOnCtx(tempCtx, points, color, strokeWidth, mode);
  }

  function scheduleSend(last){
    if(sendTimeout) clearTimeout(sendTimeout);
    sendTimeout = setTimeout(()=>{
      const chunk = { opId, userId, color, width: strokeWidth, mode, points: points.slice(), last: !!last };
      SOCKET.emit('stroke_chunk', chunk);
    }, 30);
  }

  function setupUI(){
    document.getElementById('color').addEventListener('input', (e)=> color = e.target.value);
    document.getElementById('width').addEventListener('input', (e)=> strokeWidth = +e.target.value);
    document.getElementById('erase').addEventListener('click', ()=> mode = (mode === 'draw' ? 'erase' : 'draw'));
    document.getElementById('undo').addEventListener('click', ()=> SOCKET.emit('undo', { userId }));
    document.getElementById('redo').addEventListener('click', ()=> SOCKET.emit('redo', { userId }));
  }

  return { init };
})();
