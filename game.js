// Gio Noel contra o Doutor Varicocele — Etapa 1
(() => {
  'use strict';

  // Resolução lógica (pixel art); o canvas é ampliado por CSS sem suavização.
  const W = 216;
  const H = 384;
  const SPRITE = 48;
  const MAX_LIVES = 3;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const startScreen = document.getElementById('start-screen');
  const endScreen = document.getElementById('end-screen');
  const nameForm = document.getElementById('name-form');
  const nameInput = document.getElementById('player-name');
  const againBtn = document.getElementById('again-btn');
  const endMessage = document.getElementById('end-message');
  const endScore = document.getElementById('end-score');

  // ---------- Sprites ----------
  const loadImg = (src) => { const i = new Image(); i.src = src; return i; };
  const img = {
    gio: loadImg('assets/gio_noel.png'),
    vilao: loadImg('assets/doutor_varicocele.png'),
  };

  // Copo de café desenhado em pixels (8x10). Cada letra é uma cor.
  const CUP_PIXELS = [
    '..s..s..',
    '.s..s...',
    'wwwwwwww',
    'wbbbbbbw',
    'wrrrrrrwww',
    'wrrrrrrw.w',
    'wwwwwwwwww',
    '.wwwwww...',
    '.wwwwww...',
    '..wwww....',
  ];
  const CUP_COLORS = { w: '#ffffff', b: '#6b3b1e', r: '#c0182b', s: '#cfd8ff' };
  const CUP_W = 10;
  const CUP_H = CUP_PIXELS.length;
  const cupCanvas = document.createElement('canvas');
  cupCanvas.width = CUP_W;
  cupCanvas.height = CUP_H;
  {
    const c = cupCanvas.getContext('2d');
    CUP_PIXELS.forEach((row, y) => [...row].forEach((ch, x) => {
      if (CUP_COLORS[ch]) { c.fillStyle = CUP_COLORS[ch]; c.fillRect(x, y, 1, 1); }
    }));
  }

  // Neve de fundo
  const snow = Array.from({ length: 40 }, () => ({
    x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 14, s: Math.random() < 0.3 ? 2 : 1,
  }));

  // ---------- Estado ----------
  let state = 'menu'; // menu | playing | over
  let playerName = '';
  let player, villain, cups, lives, dodged, elapsed, throwTimer, invuln, shake, popups;
  let lastTime = 0;

  function resetGame() {
    player = { x: W / 2 - SPRITE / 2, y: H - SPRITE - 16, targetX: W / 2 - SPRITE / 2, targetY: H - SPRITE - 16 };
    villain = { x: W / 2 - SPRITE / 2, y: 22, dir: 1, speed: 40 };
    cups = [];
    popups = [];
    lives = MAX_LIVES;
    dodged = 0;
    elapsed = 0;
    throwTimer = 1.2;
    invuln = 0;
    shake = 0;
  }

  // ---------- Escala do canvas ----------
  function resize() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  // ---------- Controle por arrasto (relativo, o dedo não cobre o Gio) ----------
  let drag = null;

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p = toLogical(e);
    drag = { id: e.pointerId, sx: p.x, sy: p.y, px: player.targetX, py: player.targetY };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    const p = toLogical(e);
    player.targetX = clamp(drag.px + (p.x - drag.sx), 0, W - SPRITE);
    player.targetY = clamp(drag.py + (p.y - drag.sy), H * 0.45, H - SPRITE - 4);
  });

  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Evita rolagem/zoom da página durante o jogo (iOS)
  document.addEventListener('touchmove', (e) => { if (state === 'playing') e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------- Telas ----------
  nameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = nameInput.value.trim().toUpperCase();
    if (!n) return;
    playerName = n;
    try { localStorage.setItem('gioNoelNome', n); } catch (_) { /* sem storage */ }
    nameInput.blur();
    startGame();
  });

  againBtn.addEventListener('click', startGame);

  try { nameInput.value = localStorage.getItem('gioNoelNome') || ''; } catch (_) { /* sem storage */ }

  function startGame() {
    resetGame();
    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
    state = 'playing';
  }

  function gameOver() {
    state = 'over';
    drag = null;
    endMessage.textContent = `Não foi dessa vez, ${playerName}! O Doutor Varicocele ainda quer acabar com o Natal. Tente de novo!`;
    endScore.textContent = `Copos desviados: ${dodged}\nTempo: ${Math.floor(elapsed)}s`;
    endScore.style.whiteSpace = 'pre-line';
    setTimeout(() => endScreen.classList.remove('hidden'), 600);
  }

  // ---------- Lógica ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function throwCup() {
    const fromX = villain.x + SPRITE / 2 - CUP_W / 2;
    const fromY = villain.y + SPRITE - 6;
    // Mira aproximada no Gio Noel, com um pouco de erro
    const aimX = player.x + SPRITE / 2 + (Math.random() - 0.5) * 60;
    const aimY = player.y + SPRITE / 2;
    const speed = 85 + Math.min(elapsed * 2.5, 110) + Math.random() * 20;
    const dx = aimX - fromX;
    const dy = aimY - fromY;
    const len = Math.hypot(dx, dy) || 1;
    cups.push({ x: fromX, y: fromY, vx: (dx / len) * speed, vy: (dy / len) * speed, rot: 0 });
  }

  function update(dt) {
    elapsed += dt;

    // Gio Noel segue o dedo suavemente
    const follow = 1 - Math.pow(0.0001, dt);
    player.x += (player.targetX - player.x) * follow;
    player.y += (player.targetY - player.y) * follow;

    // Vilão anda de um lado para o outro, cada vez mais rápido
    villain.speed = 40 + Math.min(elapsed * 1.5, 60);
    villain.x += villain.dir * villain.speed * dt;
    if (villain.x < 4) { villain.x = 4; villain.dir = 1; }
    if (villain.x > W - SPRITE - 4) { villain.x = W - SPRITE - 4; villain.dir = -1; }
    if (Math.random() < dt * 0.4) villain.dir *= -1;

    // Arremessos: intervalo diminui com o tempo
    throwTimer -= dt;
    if (throwTimer <= 0) {
      throwCup();
      if (elapsed > 20 && Math.random() < 0.3) setTimeout(() => state === 'playing' && throwCup(), 180);
      throwTimer = Math.max(0.45, 1.3 - elapsed * 0.02) * (0.7 + Math.random() * 0.6);
    }

    // Copos
    const hb = { x: player.x + 12, y: player.y + 10, w: SPRITE - 24, h: SPRITE - 16 }; // caixa de colisão generosa
    for (let i = cups.length - 1; i >= 0; i--) {
      const c = cups[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 6;

      if (invuln <= 0 && c.x < hb.x + hb.w && c.x + CUP_W > hb.x && c.y < hb.y + hb.h && c.y + CUP_H > hb.y) {
        cups.splice(i, 1);
        lives--;
        invuln = 1.5;
        shake = 0.3;
        popups.push({ x: player.x + SPRITE / 2, y: player.y, t: 1, text: 'AI! QUENTE!', color: '#ff3b3b' });
        if (navigator.vibrate) navigator.vibrate(120);
        if (lives <= 0) { gameOver(); return; }
        continue;
      }

      if (c.y > H || c.x < -20 || c.x > W + 20) {
        cups.splice(i, 1);
        dodged++;
      }
    }

    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake -= dt;
    popups.forEach((p) => { p.t -= dt; p.y -= 20 * dt; });
    popups = popups.filter((p) => p.t > 0);
  }

  function updateSnow(dt) {
    snow.forEach((f) => {
      f.y += f.v * dt;
      if (f.y > H) { f.y = -2; f.x = Math.random() * W; }
    });
  }

  // ---------- Desenho ----------
  function drawText(text, x, y, color, size = 8, align = 'left') {
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawHeart(x, y, full) {
    const rows = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
    ctx.fillStyle = full ? '#ff3b3b' : '#444a6e';
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'x') ctx.fillRect(x + i, y + j, 1, 1); }));
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));

    // Fundo
    ctx.fillStyle = '#14193d';
    ctx.fillRect(-4, -4, W + 8, H + 8);
    ctx.fillStyle = '#fff';
    snow.forEach((f) => ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s));
    // Chão de neve
    ctx.fillStyle = '#e8f0ff';
    ctx.fillRect(-4, H - 10, W + 8, 14);
    ctx.fillStyle = '#b8c8ee';
    for (let x = 0; x < W; x += 8) ctx.fillRect(x, H - 10, 4, 2);

    if (state !== 'menu') {
      // Vilão
      ctx.drawImage(img.vilao, Math.round(villain.x), Math.round(villain.y), SPRITE, SPRITE);

      // Copos
      cups.forEach((c) => {
        ctx.save();
        ctx.translate(Math.round(c.x + CUP_W / 2), Math.round(c.y + CUP_H / 2));
        ctx.rotate(Math.round(c.rot / (Math.PI / 2)) * (Math.PI / 2)); // gira em passos de 90° (estilo 8 bits)
        ctx.drawImage(cupCanvas, -CUP_W / 2, -CUP_H / 2);
        ctx.restore();
      });

      // Gio Noel (pisca quando está invulnerável)
      const blink = invuln > 0 && Math.floor(invuln * 10) % 2 === 0;
      if (!blink && lives > 0) ctx.drawImage(img.gio, Math.round(player.x), Math.round(player.y), SPRITE, SPRITE);

      popups.forEach((p) => drawText(p.text, Math.round(clamp(p.x, 48, W - 48)), Math.round(p.y), p.color, 8, 'center'));
    }
    ctx.restore();

    // HUD
    if (state !== 'menu') {
      for (let i = 0; i < MAX_LIVES; i++) drawHeart(4 + i * 10, 6, i < lives);
      drawText(playerName, W / 2, 5, '#ffd23f', 8, 'center');
      drawText(String(dodged), W - 4, 5, '#7cff6b', 8, 'right');
    }
  }

  // ---------- Loop ----------
  function loop(t) {
    const dt = Math.min((t - lastTime) / 1000 || 0, 0.05);
    lastTime = t;
    updateSnow(dt);
    if (state === 'playing') update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
