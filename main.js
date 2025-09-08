/* Pac-Man PWA — minimal playable clone (no external libs)
   - Grid-based maze
   - Pellets
   - 1 ghost (simple chase/random hybrid)
   - Scoring, lives, level loop
   - WASD/Arrow controls
*/
(()=>{
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const TILE = 24;          // tile size in pixels
  const ROWS = 31;          // 31 rows
  const COLS = 28;          // 28 cols
  const SPEED = 2.2;        // Pac-Man speed (px/frame)
  const GHOST_SPEED = 2.0;  // Ghost speed
  const PELLET_SCORE = 10;

  // Maze legend: 0 empty, 1 wall, 2 pellet, 3 power (not used), 4 gate
  // Simple compact maze (inspired by classic, not identical). Size: 31x28
  const MAZE = [
    "1111111111111111111111111111",
    "1222222222111111222222222221",
    "1211111112111111211111111121",
    "1211111112111111211111111121",
    "1212222222222222222222221121",
    "1212111111111111111111121121",
    "1212111111111111111111121121",
    "1212222222211111222222221121",
    "1211111112211111221111111121",
    "1222222222222222222222222221",
    "1111111111114111111111111111",
    "1222222222211111222222222221",
    "1211111111211111211111111121",
    "1211111111222222211111111121",
    "1222222222111111222222222221",
    "1111111111111111111111111111",
    "1222222222222222222222222221",
    "1211111111111111111111111121",
    "1211111222222222222221111121",
    "1211111211111111111121111121",
    "1212222211111111111122222121",
    "1212111111111111111111112121",
    "1212111111222222221111112121",
    "1212222222211111222222222121",
    "1211111111211111211111111121",
    "1211111111211111211111111121",
    "1222222222222112222222222221",
    "1111111111111111111111111111",
    "1222222222222222222222222221",
    "1211111111111111111111111121",
    "1111111111111111111111111111",
  ].map(r=>r.split('').map(n=>parseInt(n,10)));

  const state = {
    score: 0,
    lives: 3,
    level: 1,
    pellets: 0,
    running: true,
  };

  // Count pellets
  for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]===2) state.pellets++;

  const pacman = {
    x: 13*TILE+TILE/2, y: 23*TILE+TILE/2,
    vx: 0, vy: 0,
    radius: TILE*0.42,
    pending: null,  // pending direction
    mouthPhase: 0,
  };

  const ghost = {
    x: 13*TILE+TILE/2, y: 11*TILE+TILE/2,
    vx: GHOST_SPEED, vy: 0,
    radius: TILE*0.42,
    scatter: 0, // when > 0, run randomly
  };

  function tileAt(px, py) {
    const c = Math.floor(px / TILE);
    const r = Math.floor(py / TILE);
    if (r<0 || c<0 || r>=ROWS || c>=COLS) return 1;
    return MAZE[r][c];
  }

  function isWall(px, py) {
    return tileAt(px, py) === 1 || tileAt(px, py) === 4;
  }

  function canMove(nx, ny, r) {
    // Check 4 corners for wall collision
    const offs = [[-r,-r],[r,-r],[-r,r],[r,r]];
    for (const [ox,oy] of offs) {
      if (isWall(nx+ox, ny+oy)) return False;
    }
    return true;
  }

  function canMoveSafe(nx, ny, r) {
    const offs = [[-r+1,-r+1],[r-1,-r+1],[-r+1,r-1],[r-1,r-1]];
    for (const [ox,oy] of offs) {
      if (isWall(nx+ox, ny+oy)) return false;
    }
    return true;
  }

  function centerSnap(entity) {
    // Keep entity centered on grid when close to center line
    entity.x = Math.max(entity.radius, Math.min(COLS*TILE-entity.radius, entity.x));
    entity.y = Math.max(entity.radius, Math.min(ROWS*TILE-entity.radius, entity.y));
  }

  function tryTurn(dir) {
    const speed = Math.hypot(pacman.vx, pacman.vy) || SPEED;
    const centerX = Math.round(pacman.x / TILE)*TILE + TILE/2;
    const centerY = Math.round(pacman.y / TILE)*TILE + TILE/2;
    const atCenter = Math.abs(pacman.x - centerX) < 2 && Math.abs(pacman.y - centerY) < 2;

    let vx=0,vy=0;
    if (dir==='left') vx=-speed;
    if (dir==='right') vx= speed;
    if (dir==='up') vy= -speed;
    if (dir==='down') vy= speed;

    if (atCenter) {
      const nx = centerX + Math.sign(vx)* (TILE/2 - 1);
      const ny = centerY + Math.sign(vy)* (TILE/2 - 1);
      if (canMoveSafe(nx, ny, pacman.radius)) {
        pacman.vx = vx; pacman.vy = vy;
        pacman.x = centerX; pacman.y = centerY;
        return true;
      }
    }
    return false;
  }

  // Controls
  const keyMap = {
    'ArrowLeft':'left','ArrowRight':'right','ArrowUp':'up','ArrowDown':'down',
    'a':'left','d':'right','w':'up','s':'down','A':'left','D':'right','W':'up','S':'down'
  };
  window.addEventListener('keydown', (e)=>{
    const dir = keyMap[e.key];
    if (!dir) return;
    e.preventDefault();
    if (!tryTurn(dir)) pacman.pending = dir;
  }, {passive:false});

  function updatePacman() {
    // attempt pending turn at intersections
    if (pacman.pending) {
      if (tryTurn(pacman.pending)) pacman.pending = null;
    }

    const nx = pacman.x + pacman.vx;
    const ny = pacman.y + pacman.vy;
    if (canMoveSafe(nx, ny, pacman.radius)) {
      pacman.x = nx; pacman.y = ny;
      // warp tunnels (left/right edges)
      if (pacman.x < -10) pacman.x = COLS*TILE+10;
      if (pacman.x > COLS*TILE+10) pacman.x = -10;
    } else {
      // stop at wall, allow turning
      pacman.vx = 0; pacman.vy = 0;
    }
    centerSnap(pacman);

    // Eat pellets
    const c = Math.floor(pacman.x / TILE);
    const r = Math.floor(pacman.y / TILE);
    if (MAZE[r] && MAZE[r][c] === 2) {
      MAZE[r][c] = 0;
      state.score += PELLET_SCORE;
      state.pellets--;
      document.getElementById('score').textContent = state.score;
      if (state.pellets <= 0) nextLevel();
    }

    // Animate mouth
    pacman.mouthPhase += 0.15;
  }

  function nextLevel() {
    state.level++;
    document.getElementById('level').textContent = state.level;
    // Refill pellets
    let pellets = 0;
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]===0) {}
    // Reset to initial pellets where walls aren't present
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]!==1 && MAZE[r][c]!==4) MAZE[r][c]=2;
    // Keep gates/walls intact
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]===1 || MAZE[r][c]===4) {}
    // Recount
    state.pellets = 0;
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]===2) state.pellets++;
    // Slightly faster
    pacman.x = 13*TILE+TILE/2; pacman.y = 23*TILE+TILE/2; pacman.vx=0; pacman.vy=0; pacman.pending=null;
    ghost.x = 13*TILE+TILE/2; ghost.y = 11*TILE+TILE/2; ghost.vx = GHOST_SPEED + (state.level-1)*0.15; ghost.vy=0;
  }

  function resetPositions() {
    pacman.x = 13*TILE+TILE/2; pacman.y = 23*TILE+TILE/2; pacman.vx=0; pacman.vy=0; pacman.pending=null;
    ghost.x = 13*TILE+TILE/2; ghost.y = 11*TILE+TILE/2; ghost.vx=GHOST_SPEED; ghost.vy=0;
  }

  function distance(ax, ay, bx, by) {
    const dx = ax-bx, dy = ay-by;
    return Math.hypot(dx, dy);
  }

  function chooseGhostDir() {
    // At tile centers, pick direction: bias toward Pac-Man with some randomness
    const centerX = Math.round(ghost.x / TILE)*TILE + TILE/2;
    const centerY = Math.round(ghost.y / TILE)*TILE + TILE/2;
    const atCenter = Math.abs(ghost.x - centerX) < 2 && Math.abs(ghost.y - centerY) < 2;
    if (!atCenter) return;

    // Possible movements
    const dirs = [
      {vx: GHOST_SPEED, vy: 0},
      {vx:-GHOST_SPEED, vy: 0},
      {vx: 0, vy: GHOST_SPEED},
      {vx: 0, vy:-GHOST_SPEED},
    ];

    // Don't reverse too often
    const avoid = {vx:-ghost.vx, vy:-ghost.vy};

    // Score each dir by closeness to Pac-Man, add randomness
    let best = null, bestScore = Infinity;
    for (const d of dirs) {
      if (d.vx===avoid.vx && d.vy===avoid.vy && Math.random()<0.8) continue;
      const nx = centerX + Math.sign(d.vx)*(TILE/2 - 1);
      const ny = centerY + Math.sign(d.vy)*(TILE/2 - 1);
      if (!canMoveSafe(nx, ny, ghost.radius)) continue;
      const score = distance(centerX + d.vx*4, centerY + d.vy*4, pacman.x, pacman.y) + Math.random()*40;
      if (score < bestScore) { bestScore = score; best = d; }
    }
    if (best) { ghost.vx = best.vx; ghost.vy = best.vy; }
  }

  function updateGhost() {
    chooseGhostDir();
    const nx = ghost.x + ghost.vx;
    const ny = ghost.y + ghost.vy;
    if (canMoveSafe(nx, ny, ghost.radius)) {
      ghost.x = nx; ghost.y = ny;
      if (ghost.x < -10) ghost.x = COLS*TILE+10;
      if (ghost.x > COLS*TILE+10) ghost.x = -10;
    } else {
      // hit a wall: try another direction next tick
      ghost.vx = 0; ghost.vy = 0;
    }
    centerSnap(ghost);

    // Collision with Pac-Man
    if (distance(pacman.x, pacman.y, ghost.x, ghost.y) < TILE*0.6) {
      state.lives--;
      document.getElementById('lives').textContent = state.lives;
      if (state.lives <= 0) {
        state.running = false;
        setTimeout(()=>alert('Game Over! Score: ' + state.score), 50);
      } else {
        resetPositions();
      }
    }
  }

  function drawMaze() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    for (let r=0;r<ROWS;r++) {
      for (let c=0;c<COLS;c++) {
        const t = MAZE[r][c];
        const x = c*TILE, y = r*TILE;
        if (t===1 || t===4) {
          ctx.fillStyle = '#1a2b6f';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = '#3c5ad9';
          ctx.lineWidth = 2;
          ctx.strokeRect(x+1, y+1, TILE-2, TILE-2);
        } else if (t===2) {
          ctx.fillStyle = '#ffd369';
          ctx.beginPath();
          ctx.arc(x+TILE/2, y+TILE/2, 3, 0, Math.PI*2);
          ctx.fill();
        }
      }
    }
  }

  function drawPacman() {
    const angle = Math.abs(Math.sin(pacman.mouthPhase)) * 0.5 * Math.PI;
    const dir = Math.atan2(pacman.vy, pacman.vx) || 0;
    ctx.fillStyle = '#ffe14a';
    ctx.beginPath();
    ctx.moveTo(pacman.x, pacman.y);
    ctx.arc(pacman.x, pacman.y, pacman.radius, dir + angle, dir - angle, true);
    ctx.closePath();
    ctx.fill();
    // eye
    ctx.fillStyle = '#111';
    const ex = pacman.x + Math.cos(dir - Math.PI/2) * 6;
    const ey = pacman.y + Math.sin(dir - Math.PI/2) * 6;
    ctx.beginPath(); ctx.arc(ex, ey, 3, 0, Math.PI*2); ctx.fill();
  }

  function drawGhost() {
    const r = ghost.radius;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, r, Math.PI, 0);
    ctx.lineTo(ghost.x + r, ghost.y + r);
    // skirt
    const waves = 5;
    for (let i=waves;i>=0;i--) {
      const dx = -r + (2*r*i/waves);
      const up = (i%2===0) ? 1 : 0;
      ctx.lineTo(ghost.x + dx, ghost.y + r - up*5);
    }
    ctx.closePath(); ctx.fill();
    // eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ghost.x - 6, ghost.y - 2, 4, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ghost.x + 6, ghost.y - 2, 4, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#224';
    ctx.beginPath(); ctx.arc(ghost.x - 6, ghost.y - 2, 2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ghost.x + 6, ghost.y - 2, 2, 0, Math.PI*2); ctx.fill();
  }

  function drawHUD() {
    // HUD is DOM-based; canvas only for game
  }

  function step() {
    if (state.running) {
      updatePacman();
      updateGhost();
    }
    drawMaze();
    drawPacman();
    drawGhost();
    drawHUD();
    requestAnimationFrame(step);
  }

  function init() {
    document.getElementById('score').textContent = state.score;
    document.getElementById('lives').textContent = state.lives;
    document.getElementById('level').textContent = state.level;
    step();
  }

  function reset() {
    state.score = 0; state.lives = 3; state.level = 1; state.running = true;
    // restore pellets: set non-walls to pellets
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
      if (MAZE[r][c]!==1 && MAZE[r][c]!==4) MAZE[r][c]=2;
    }
    state.pellets = 0;
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (MAZE[r][c]===2) state.pellets++;
    resetPositions();
    document.getElementById('score').textContent = state.score;
    document.getElementById('lives').textContent = state.lives;
    document.getElementById('level').textContent = state.level;
  }

  window.Pacman = { reset };
  init();
})();
