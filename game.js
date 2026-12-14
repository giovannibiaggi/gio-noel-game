// Gio Noel contra o Doutor Varicocele — Etapas 1 e 2
(() => {
  'use strict';

  // Resolução lógica (pixel art); o canvas é ampliado por CSS sem suavização.
  const W = 216;
  const H = 384;
  const SPRITE = 48;
  const MAX_LIVES = 3;
  const PLAYER_Y = H - SPRITE - 16; // Gio Noel fica fixo perto da base
  const MAX_POWER = 100;
  const SICK_TIME = 3;
  const SPEED_NORMAL = 420; // px/s
  const SPEED_SICK = 70;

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

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Sprites ----------
  const loadImg = (src) => { const i = new Image(); i.src = src; return i; };
  const img = {
    gio: loadImg('assets/gio_noel.png'),
    vilao: loadImg('assets/doutor_varicocele.png'),
  };

  // Versões coloridas do Gio Noel (dourado = força, verde = enjoado)
  function tinted(src, color, alpha) {
    const c = document.createElement('canvas');
    c.width = SPRITE;
    c.height = SPRITE;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const paint = () => {
      g.clearRect(0, 0, SPRITE, SPRITE);
      g.drawImage(src, 0, 0, SPRITE, SPRITE);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.fillRect(0, 0, SPRITE, SPRITE);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    };
    if (src.complete && src.naturalWidth) paint(); else src.addEventListener('load', paint);
    return c;
  }
  const gioGold = tinted(img.gio, '#ffd700', 0.55);
  const gioGreen = tinted(img.gio, '#4cff3b', 0.55);

  // Pixel art a partir de texto: cada letra é uma cor, '.' é transparente.
  function pixelArt(rows, colors) {
    const c = document.createElement('canvas');
    c.width = Math.max(...rows.map((r) => r.length));
    c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return c;
  }

  // Copo de café (perigo): branco com café marrom, gira enquanto voa
  const cupArt = pixelArt([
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
  ], { w: '#ffffff', b: '#6b3b1e', r: '#c0182b', s: '#cfd8ff' });

  // Comidas: cores e formas bem diferentes entre si; desenhadas em 2x
  const FOOD = {
    cachaca: {
      good: true, power: 30, text: 'GLUB! +FORÇA',
      art: pixelArt([
        '....kk....',
        '....kk....',
        '....gg....',
        '....gg....',
        '...gyyg...',
        '..gyyyyg..',
        '..gllllg..',
        '..grrrrg..',
        '..gllllg..',
        '..gyyyyg..',
        '..gyyyyg..',
        '..gggggg..',
      ], { k: '#8a5a2b', g: '#9fe8d0', y: '#f5e6a0', l: '#ffffff', r: '#2e9e3e' }),
    },
    cerveja: {
      good: true, power: 20, text: 'GLUB! +FORÇA',
      art: pixelArt([
        '..ff.ff...',
        '.ffffff...',
        '.offffo...',
        '.oaaaaooo.',
        '.oayaao.o.',
        '.oayaao.o.',
        '.oaaaao.o.',
        '.oayaaooo.',
        '.oaaaao...',
        '.oaaaao...',
        '.oooooo...',
        '..........',
      ], { f: '#ffffff', o: '#b06d00', a: '#f2a900', y: '#ffe680' }),
    },
    pudim: {
      good: true, power: 25, text: 'HUMM! +FORÇA',
      art: pixelArt([
        '..........',
        '...cccc...',
        '..cc..cc..',
        '..cccccc..',
        '.cccccccc.',
        '.pcpppcpp.',
        '.pppppppp.',
        '.pppppppp.',
        '.dppppppd.',
        'ssssssssss',
        '.ssssssss.',
        '..........',
      ], { c: '#7a3b0f', p: '#ffd24a', d: '#c79a1a', s: '#d8dcff' }),
    },
    arroz: {
      good: false, text: 'ECA! UVA PASSA!',
      art: pixelArt([
        '..........',
        '...wwww...',
        '..wwuwww..',
        '.wuwwwwuw.',
        '.wwwwuwww.',
        'LLLLLLLLLL',
        'bbbbbbbbbb',
        '.bbbbbbbb.',
        '.bbbbbbbb.',
        '..bbbbbb..',
        '...bbbb...',
        '..........',
      ], { w: '#ffffff', u: '#4b1d5a', L: '#8fb3ff', b: '#3a6ee8' }),
    },
  };
  const FOOD_SCALE = 2;
  const FOOD_W = 10 * FOOD_SCALE;
  const FOOD_H = 12 * FOOD_SCALE;
  const FOOD_TABLE = [['cachaca', 22], ['cerveja', 26], ['pudim', 26], ['arroz', 26]];

  function randomFood() {
    let r = Math.random() * 100;
    for (const [k, w] of FOOD_TABLE) { if ((r -= w) < 0) return k; }
    return 'pudim';
  }

  // Neve de fundo
  const snow = Array.from({ length: 40 }, () => ({
    x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 14, s: Math.random() < 0.3 ? 2 : 1,
  }));

  // ---------- Estado ----------
  let state = 'menu'; // menu | playing | over
  let playerName = '';
  let player, villain, cups, foods, particles, popups;
  let lives, dodged, elapsed, throwTimer, foodTimer, invuln, shake;
  let power, goldTimer, sickTimer, specialTimer;
  let lastTime = 0;

  function resetGame() {
    player = { x: W / 2 - SPRITE / 2, y: PLAYER_Y, targetX: W / 2 - SPRITE / 2 };
    villain = { x: W / 2 - SPRITE / 2, y: 30, dir: 1, speed: 40 };
    cups = [];
    foods = [];
    particles = [];
    popups = [];
    lives = MAX_LIVES;
    dodged = 0;
    elapsed = 0;
    throwTimer = 1.2;
    foodTimer = 2;
    invuln = 0;
    shake = 0;
    power = 0;
    goldTimer = 0;
    sickTimer = 0;
    specialTimer = 0;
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

  // ---------- Controle por arrasto horizontal (relativo, o dedo não cobre o Gio) ----------
  let drag = null;

  function toLogicalX(e) {
    const r = canvas.getBoundingClientRect();
    return (e.clientX - r.left) * (W / r.width);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, sx: toLogicalX(e), px: player.targetX };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    player.targetX = clamp(drag.px + (toLogicalX(e) - drag.sx), 0, W - SPRITE);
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
  const hitbox = () => ({ x: player.x + 12, y: player.y + 10, w: SPRITE - 24, h: SPRITE - 16 });
  const overlap = (a, x, y, w, h) => x < a.x + a.w && x + w > a.x && y < a.y + a.h && y + h > a.y;

  function addPopup(text, color, x = player.x + SPRITE / 2, y = player.y) {
    const stacked = popups.filter((p) => p.t > 0.6).length; // empilha textos simultâneos
    popups.push({ x, y: y - stacked * 10, t: 1, text, color });
  }

  function burst(x, y, colors, n, spread = 90) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * spread;
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
        t: 0.5 + Math.random() * 0.5, c: colors[i % colors.length], s: Math.random() < 0.4 ? 2 : 1,
      });
    }
  }

  function throwCup() {
    const fromX = villain.x + SPRITE / 2 - cupArt.width / 2;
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

  function dropFood() {
    foods.push({
      type: randomFood(),
      x: 6 + Math.random() * (W - FOOD_W - 12),
      y: -FOOD_H,
      vy: 55 + Math.random() * 30 + Math.min(elapsed, 60) * 0.5,
      sway: Math.random() * Math.PI * 2,
    });
  }

  function eat(f) {
    const def = FOOD[f.type];
    const cx = f.x + FOOD_W / 2;
    const cy = f.y + FOOD_H / 2;
    if (def.good) {
      const wasFull = power >= MAX_POWER;
      power = Math.min(MAX_POWER, power + def.power);
      goldTimer = 0.8;
      burst(cx, cy, ['#ffd700', '#fff3a0', '#ffb300', '#ffffff'], 18);
      addPopup(def.text, '#ffd700');
      if (!wasFull && power >= MAX_POWER) {
        specialTimer = 2;
        burst(player.x + SPRITE / 2, player.y + SPRITE / 2, ['#ffd700', '#ffffff', '#ff3b3b', '#7cff6b'], 40, 140);
        if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      }
    } else {
      sickTimer = SICK_TIME;
      burst(cx, cy, ['#4cff3b', '#2e9e3e', '#b6ff9e'], 14, 60);
      addPopup(def.text, '#4cff3b');
    }
  }

  function update(dt) {
    elapsed += dt;

    // Gio Noel segue o dedo só na horizontal; enjoado, fica lento
    const maxV = (sickTimer > 0 ? SPEED_SICK : SPEED_NORMAL) * dt;
    const dx = (player.targetX - player.x) * (1 - Math.pow(0.0001, dt));
    player.x = clamp(player.x + clamp(dx, -maxV, maxV), 0, W - SPRITE);

    // Vilão anda de um lado para o outro, cada vez mais rápido
    villain.speed = 40 + Math.min(elapsed * 1.5, 60);
    villain.x += villain.dir * villain.speed * dt;
    if (villain.x < 4) { villain.x = 4; villain.dir = 1; }
    if (villain.x > W - SPRITE - 4) { villain.x = W - SPRITE - 4; villain.dir = -1; }
    if (Math.random() < dt * 0.4) villain.dir *= -1;

    // Arremessos de café: intervalo diminui com o tempo
    throwTimer -= dt;
    if (throwTimer <= 0) {
      throwCup();
      if (elapsed > 20 && Math.random() < 0.3) setTimeout(() => state === 'playing' && throwCup(), 180);
      throwTimer = Math.max(0.45, 1.3 - elapsed * 0.02) * (0.7 + Math.random() * 0.6);
    }

    // Comidas caem do céu
    foodTimer -= dt;
    if (foodTimer <= 0) {
      dropFood();
      foodTimer = 1.4 + Math.random() * 1.2;
    }

    const hb = hitbox();

    // Copos
    for (let i = cups.length - 1; i >= 0; i--) {
      const c = cups[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 6;

      if (invuln <= 0 && overlap(hb, c.x, c.y, cupArt.width, cupArt.height)) {
        cups.splice(i, 1);
        lives--;
        invuln = 1.5;
        shake = 0.3;
        addPopup('AI! QUENTE!', '#ff3b3b');
        if (navigator.vibrate) navigator.vibrate(120);
        if (lives <= 0) { gameOver(); return; }
        continue;
      }

      if (c.y > H || c.x < -20 || c.x > W + 20) {
        cups.splice(i, 1);
        dodged++;
      }
    }

    // Comidas (área de coleta um pouco maior que a de dano)
    const catchBox = { x: player.x + 4, y: player.y + 4, w: SPRITE - 8, h: SPRITE - 8 };
    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i];
      f.y += f.vy * dt;
      f.sway += dt * 3;
      const fx = f.x + Math.sin(f.sway) * 3;
      if (overlap(catchBox, fx, f.y, FOOD_W, FOOD_H)) {
        foods.splice(i, 1);
        eat({ ...f, x: fx });
        continue;
      }
      if (f.y > H) foods.splice(i, 1);
    }

    // Brilho dourado em volta do Gio enquanto está "turbinado"
    if (goldTimer > 0 && Math.random() < dt * 30) {
      particles.push({
        x: player.x + 6 + Math.random() * (SPRITE - 12), y: player.y + 8 + Math.random() * (SPRITE - 12),
        vx: 0, vy: -25, t: 0.5, c: Math.random() < 0.5 ? '#ffd700' : '#ffffff', s: 1, noGrav: true,
      });
    }
    // Bolhinhas verdes de enjoo
    if (sickTimer > 0 && Math.random() < dt * 8) {
      particles.push({
        x: player.x + 16 + Math.random() * 16, y: player.y + 4,
        vx: (Math.random() - 0.5) * 10, vy: -18, t: 0.8, c: '#4cff3b', s: 2, noGrav: true,
      });
    }

    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake -= dt;
    if (goldTimer > 0) goldTimer -= dt;
    if (sickTimer > 0) sickTimer -= dt;
    if (specialTimer > 0) specialTimer -= dt;

    particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.noGrav) p.vy += 160 * dt;
      p.t -= dt;
    });
    particles = particles.filter((p) => p.t > 0);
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

  function drawFood(f) {
    const def = FOOD[f.type];
    const x = Math.round(f.x + Math.sin(f.sway) * 3);
    const y = Math.round(f.y);
    const blink = Math.floor(elapsed * 6 + f.sway) % 2 === 0;
    if (def.good) {
      // Estrelinhas douradas piscando = item bom
      ctx.fillStyle = blink ? '#ffd700' : '#fff3a0';
      ctx.fillRect(x - 3, y + 4, 2, 2);
      ctx.fillRect(x + FOOD_W + 1, y + 12, 2, 2);
      ctx.fillRect(x + FOOD_W / 2 - 1, y - 4, 2, 2);
    } else {
      // Ondinhas verdes de "fedor" = item ruim
      ctx.fillStyle = '#4cff3b';
      const o = blink ? 0 : 1;
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(x + 4 + k * 6 + o, y - 6, 1, 2);
        ctx.fillRect(x + 5 + k * 6 - o, y - 4, 1, 2);
      }
    }
    ctx.drawImage(def.art, x, y, FOOD_W, FOOD_H);
  }

  function drawPowerBar() {
    const full = power >= MAX_POWER;
    const bx = 48, by = 16, bw = W - bx - 4, bh = 10;
    drawText('FORÇA', 4, by + 1, full ? '#ffd700' : '#ffffff');
    ctx.fillStyle = '#fff';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#000';
    ctx.fillRect(bx, by, bw, bh);
    const fw = Math.round((bw * power) / MAX_POWER);
    const flash = full && Math.floor(elapsed * 8) % 2 === 0;
    ctx.fillStyle = flash ? '#fff3a0' : '#ffb300';
    ctx.fillRect(bx, by, fw, bh);
    ctx.fillStyle = flash ? '#ffffff' : '#ffd700';
    ctx.fillRect(bx, by, fw, 3);
    if (full) drawText('ESPECIAL!', bx + bw / 2, by + 1, flash ? '#c0182b' : '#000', 8, 'center');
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

      foods.forEach(drawFood);

      // Copos
      cups.forEach((c) => {
        ctx.save();
        ctx.translate(Math.round(c.x + cupArt.width / 2), Math.round(c.y + cupArt.height / 2));
        ctx.rotate(Math.round(c.rot / (Math.PI / 2)) * (Math.PI / 2)); // gira em passos de 90° (estilo 8 bits)
        ctx.drawImage(cupArt, -cupArt.width / 2, -cupArt.height / 2);
        ctx.restore();
      });

      // Gio Noel (pisca quando está invulnerável; verde se enjoado; dourado se turbinado)
      const blink = invuln > 0 && Math.floor(invuln * 10) % 2 === 0;
      if (!blink && lives > 0) {
        const px = Math.round(player.x);
        const py = Math.round(player.y);
        let sprite = img.gio;
        if (sickTimer > 0) sprite = gioGreen;
        else if (goldTimer > 0 && Math.floor(goldTimer * 12) % 2 === 0) sprite = gioGold;
        // Enjoado: balança de leve
        const wob = sickTimer > 0 ? Math.round(Math.sin(elapsed * 14)) : 0;
        ctx.drawImage(sprite, px + wob, py, SPRITE, SPRITE);
      }

      particles.forEach((p) => {
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      });

      popups.forEach((p) => drawText(p.text, Math.round(clamp(p.x, 64, W - 64)), Math.round(p.y), p.color, 8, 'center'));

      // Aviso grande quando a barra enche
      if (specialTimer > 0 && Math.floor(specialTimer * 8) % 2 === 0) {
        drawText('ESPECIAL!', W / 2, H / 2 - 20, '#ffd700', 16, 'center');
      }
    }
    ctx.restore();

    // HUD (faixa escura para os itens não confundirem a leitura)
    if (state !== 'menu') {
      ctx.fillStyle = 'rgba(11, 15, 42, 0.85)';
      ctx.fillRect(0, 0, W, 29);
      for (let i = 0; i < MAX_LIVES; i++) drawHeart(4 + i * 10, 4, i < lives);
      drawText(playerName, W / 2, 3, '#ffd23f', 8, 'center');
      drawText(String(dodged), W - 4, 3, '#7cff6b', 8, 'right');
      drawPowerBar();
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
