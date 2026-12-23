// Gio Noel contra o Doutor Varicocele — Etapas 1 a 4
(() => {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ===== CONFIG: o que dá para ajustar sem mexer no resto =====
  const CONFIG = {
    DURACAO_JOGO_MIN: 2.5, // duração das 3 fases, em minutos (1 para testes)
    VIDAS_INICIAIS: 3,     // corações no início (ex.: 99 para testar as 3 fases sem perder)
    // Modo infinito: dificuldade contínua pelo tempo de partida t (segundos)
    INFINITO: {
      VEL_POR_SEG: 0.02,    // velocidade dos itens = base * (1 + 0,02 * t)...
      VEL_TETO: 2.5,        // ...até 2,5x (chega no t = 75 s)
      ATAQUE_INICIO: 1.2,   // intervalo entre ataques = max(0,35 s, 1,2 s - 0,01 * t)
      ATAQUE_POR_SEG: 0.01,
      ATAQUE_MIN: 0.35,
      NIVEL_SEG: 30,        // a cada 30 s sobe o nível e entra um padrão novo de ataque
      AJUDANTES_SEG: 30,    // Zé e irmã: intervalo entre aparições, que cresce com t
      CENARIO_SEG: 45,      // troca de cenário (lista em scenes.js)
    },
  };
  const INF = CONFIG.INFINITO;
  const DURACAO_JOGO_MIN = CONFIG.DURACAO_JOGO_MIN;

  // Resolução lógica (pixel art); o canvas é ampliado por CSS sem suavização.
  const W = 216;
  const H = 384;
  const SPRITE = 48;
  const MAX_LIVES = CONFIG.VIDAS_INICIAIS; // corações no início
  const MAX_HEARTS = Math.max(5, MAX_LIVES); // máximo com as notas da irmã duende
  const PLAYER_Y = H - SPRITE - 16; // Gio Noel fica fixo perto da base
  const VILLAIN_Y = 32;
  const MAX_POWER = 100;
  const SICK_TIME = 3;
  const SPEED_NORMAL = 420; // px/s
  const SPEED_SICK = 70;
  const GIFT_TIME = 5; // segundos em que tudo de ruim vira presente
  const PTS = { food: 10, gift: 25, win: 500, life: 100, beam: 200 }; // beam: cada raio no modo infinito
  // Padrões de ataque do infinito: um novo a cada nível (30 s)
  const PATTERNS = [
    { id: 'simples' },
    { id: 'duplo', text: 'ATAQUE DUPLO!' },
    { id: 'onda', text: 'ATAQUE EM ONDA!' },
    { id: 'lateral', text: 'ATAQUE LATERAL!' },
  ];
  const SLIP_TIME = 2;   // bola de neve: escorrega
  const SLOW_TIME = 2.5; // xarope: fica lento
  const INTRO_TIME = 2.2;
  const SPECIAL_TIME = 3.6;
  const DYING_TIME = 2.2;  // tela "SE FERROU": câmera lenta antes da tela final
  const DYING_SLOW = 0.3;  // velocidade do jogo na câmera lenta
  // Ajuda automática no jogo normal: cada derrota sobe um nível (até AJUDA.MAX), cada fase vencida desce um.
  // Por nível: itens mais lentos, copos menos frequentes, comida mais frequente e hitbox menor.
  const AJUDA = { MAX: 4, VEL: 0.07, COPOS: 0.1, COMIDA: 0.08, HITBOX: 1, VIDAS_EXTRA: 2 };
  // Tempo de jogo de cada fase, descontando as aberturas e o golpe especial
  const PHASE_DUR = Math.max(10, (DURACAO_JOGO_MIN * 60 - 3 * (INTRO_TIME + SPECIAL_TIME)) / 3);
  // Força de cada comida, ajustada para a barra encher perto do fim da fase
  const POWER_SCALE = clamp(16.7 / PHASE_DUR, 0.3, 1.5);
  const LATE_FILL = Math.max(8, 200 / PHASE_DUR); // força/s que entra sozinha se a fase passar do tempo

  // Fases: cada uma um pouco mais rápida, sem exagero (público infantil)
  const PHASES = [
    null,
    { name: 'A SALA DE NATAL', speed: 1.0, throwEvery: 1.8, foodEvery: 1.5, ouch: 'AAAI! MEU CAFÉ!' },
    { name: 'O TELHADO NEVANDO', speed: 1.2, throwEvery: 1.6, foodEvery: 1.35, ouch: 'NÃÃÃO! VOLTO JÁ!' },
    { name: 'O CONSULTÓRIO DO VILÃO', speed: 1.4, throwEvery: 1.45, foodEvery: 1.2, ouch: 'ME RENDO!' },
  ];

  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  // O canvas desenha em 2x: o cenário continua em blocos de 1 px lógico,
  // mas o texto fica nítido e com acentos
  const RES = 2;
  canvas.width = W * RES;
  canvas.height = H * RES;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);

  const startScreen = document.getElementById('start-screen');
  const endScreen = document.getElementById('end-screen');
  const nameForm = document.getElementById('name-form');
  const nameInput = document.getElementById('player-name');
  const endlessBtn = document.getElementById('endless-btn');
  const storyBtn = document.getElementById('story-btn');
  const endlessInfo = document.getElementById('endless-info');
  const endRecord = document.getElementById('end-record');
  const endNew = document.getElementById('end-new');
  const menuBtn = document.getElementById('menu-btn');
  const againBtn = document.getElementById('again-btn');
  const endScore = document.getElementById('end-score');
  const winHead = document.getElementById('win-head');
  const winActions = document.getElementById('win-actions');
  const endActions = document.getElementById('end-actions');
  const winEndlessBtn = document.getElementById('win-endless-btn');
  const winAgainBtn = document.getElementById('win-again-btn');
  const winExitBtn = document.getElementById('win-exit-btn');
  const muteBtn = document.getElementById('mute-btn');

  // Gerador pseudoaleatório fixo, para os cenários saírem sempre iguais
  function seeded(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  // ---------- Sprites ----------
  const loadImg = (src) => { const i = new Image(); i.src = src; return i; };
  const img = {
    gio: loadImg('assets/gio_noel.png'),
    vilao: loadImg('assets/doutor_varicocele.png'),
    ze: loadImg('assets/ze_duende.png'),
    irma: loadImg('assets/irma_duende.png'),
  };

  // Versões coloridas de um sprite (dourado = força, verde = enjoado, branco = atingido)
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
  const vilaoWhite = tinted(img.vilao, '#ffffff', 0.85);
  const gioIce = tinted(img.gio, '#9ad8ff', 0.55);
  const gioPink = tinted(img.gio, '#ff4fa3', 0.5);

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
  const FOOD_TABLE = [['cachaca', 24], ['cerveja', 26], ['pudim', 26], ['arroz', 24]];

  function randomFood() {
    let r = Math.random() * 100;
    for (const [k, w] of FOOD_TABLE) { if ((r -= w) < 0) return k; }
    return 'pudim';
  }

  // Presentes (o que era ruim vira isto quando o Zé joga tinta); 4 cores
  const GIFT_ROWS = [
    '..y....y..',
    '...y..y...',
    '....yy....',
    'kkkkyykkkk',
    'bbbbyybbbb',
    'bwbbyybbbb',
    'yyyyyyyyyy',
    'bbbbyybbbb',
    'bbbbyybbbb',
    'bbbbyybbbb',
  ];
  const giftArts = [['#e8283c', '#a8102a'], ['#2ebd4e', '#1a7a30'], ['#3a8bff', '#2050b0'], ['#b04aff', '#7020b0']]
    .map(([b, k]) => pixelArt(GIFT_ROWS, { b, k, y: '#ffd700', w: '#ffffff' }));
  const GIFT_W = 20;
  const PAINT = ['#ff3b3b', '#ffd700', '#4cff3b', '#3a9bff', '#ff7ce0', '#b04aff', '#ff8a00'];

  // Ataques especiais de cada fase (2x, cores e formas bem diferentes)
  const ORN_ROWS = [
    '....kk....',
    '...k..k...',
    '...cccc...',
    '..rrrrrr..',
    '.rwwrrrrd.',
    'rwwrrrrrrd',
    'rwrrrrrrrd',
    'yyyyyyyyyy',
    'rrrrrrrrdd',
    '.rrrrrrdd.',
    '..rrrddd..',
    '...dddd...',
  ];
  const ornArts = [['#e8283c', '#a8102a'], ['#3a8bff', '#2050b0']]
    .map(([r, d]) => pixelArt(ORN_ROWS, { k: '#b8c0d0', c: '#c79a1a', r, d, w: '#ffffff', y: '#ffd700' }));
  const snowArt = pixelArt([
    '...wwww...',
    '.wwwwwwss.',
    '.wwwwwwwss',
    'wwwwwwwwss',
    'wwwwwwwsss',
    'wwwwwwssss',
    'wwwwwsssss',
    '.wwssssbb.',
    '..sssbbb..',
    '...bbbb...',
  ], { w: '#ffffff', s: '#cfe0ff', b: '#9ab8e8' });
  const syrupArt = pixelArt([
    '....pp....',
    '....pp....',
    '...pppp...',
    '...pwpp...',
    '..pwppppp.',
    '..pwpppp..',
    '.pppppppp.',
    '.pppppppd.',
    '.ppppppdd.',
    '..ppppdd..',
    '...dddd...',
    '..........',
  ], { p: '#ff4fa3', w: '#ffc0e0', d: '#b0206a' });
  const stethArt = pixelArt([
    '.g........g.',
    '.g........g.',
    '.t........t.',
    '..t......t..',
    '...t....t...',
    '....t..t....',
    '.....tt.....',
    '.....t......',
    '.....t......',
    '....sss.....',
    '...sswss....',
    '....sss.....',
  ], { g: '#e0e6f0', t: '#ff3b3b', s: '#c0c8d8', w: '#ffffff' });

  const ATK = {
    enfeite: { name: 'BOLA DE ENFEITE!', color: '#ff6b6b', size: [20, 24] },
    neve: { name: 'BOLA DE NEVE!', color: '#cfe0ff', size: [20, 20] },
    xarope: { name: 'XAROPE GOSMENTO!', color: '#ff7ce0', size: [20, 24] },
    esteto: { name: 'ESTETOSCÓPIO!', color: '#ffffff', size: [24, 24] },
  };
  const PHASE_ATTACKS = [null, ['enfeite'], ['neve'], ['xarope', 'esteto']];
  const ATTACK_EVERY = [0, 4.2, 3.8, 3.4];
  const WINDUP = 0.7; // o vilão avisa com um "!" antes de cada ataque
  const FLOOR_Y = PLAYER_Y + SPRITE; // linha dos pés do Gio
  const GRAVITY = 240;

  // Engrenagem dourada da ponta do raio, desenhada pixel a pixel (gira)
  const GEAR = 15;
  const gearCanvas = document.createElement('canvas');
  gearCanvas.width = GEAR;
  gearCanvas.height = GEAR;
  function paintGear(rot) {
    const g = gearCanvas.getContext('2d');
    g.clearRect(0, 0, GEAR, GEAR);
    const c = (GEAR - 1) / 2;
    const filled = (x, y) => {
      const dx = x - c;
      const dy = y - c;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      return r <= 4.6 || (r <= 7 && Math.cos(8 * (a + rot)) > 0.25);
    };
    for (let y = 0; y < GEAR; y++) {
      for (let x = 0; x < GEAR; x++) {
        const r = Math.hypot(x - c, y - c);
        if (filled(x, y)) {
          g.fillStyle = r < 1.6 ? '#ffffff' : r < 3.2 ? '#ffd700' : '#ffb300';
          if (r >= 1.6 && r < 2.6) g.fillStyle = '#7a1030'; // furo central bordô
          g.fillRect(x, y, 1, 1);
        } else if (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1)) {
          g.fillStyle = '#7a1030'; // contorno bordô
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // ---------- Cenários ----------
  function makeBg(draw) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    draw(g, (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, seeded(7));
    return c;
  }

  // Fase 1: sala com árvore de Natal
  const TREE = { cx: 36, top: 214, base: 340 };
  const ornaments = [];
  const bgSala = makeBg((g, R, rnd) => {
    R(0, 0, W, H, '#3b1d2e');
    for (let x = 0; x < W; x += 14) R(x, 0, 7, 300, '#43233a');
    // Guirlanda no alto
    for (let x = 0; x < W; x++) R(x, 33 + Math.round(Math.sin(x / 9) * 3), 1, 4, '#1f5c2e');
    for (let x = 6; x < W; x += 18) R(x, 36 + Math.round(Math.sin(x / 9) * 3), 3, 3, '#c0182b');
    // Janela com neve lá fora
    R(140, 96, 58, 64, '#6b3b1e');
    R(144, 100, 50, 56, '#0e1838');
    R(168, 100, 2, 56, '#6b3b1e');
    R(144, 126, 50, 2, '#6b3b1e');
    R(144, 150, 50, 6, '#e8f0ff');
    // Quadro
    R(82, 116, 36, 28, '#c79a1a');
    R(85, 119, 30, 22, '#1d4a6b');
    R(85, 133, 30, 8, '#e8f0ff');
    R(96, 125, 8, 8, '#2e9e3e');
    // Rodapé e assoalho
    R(0, 300, W, 52, '#2b1420');
    R(0, 300, W, 3, '#6b3b1e');
    R(0, 352, W, 32, '#5a3418');
    for (let y = 352; y < H; y += 6) R(0, y, W, 1, '#4a2a12');
    for (let y = 352, k = 0; y < H; y += 6, k++) for (let x = (k % 2) * 20; x < W; x += 40) R(x, y, 1, 6, '#4a2a12');
    // Árvore de Natal (camadas de triângulos)
    const tiers = [[TREE.top + 8, 30, 14], [TREE.top + 26, 38, 22], [TREE.top + 48, 44, 30], [TREE.top + 72, 54, 34]];
    tiers.forEach(([y0, h, hw]) => {
      for (let r = 0; r < h; r++) {
        const w = Math.round(2 + hw * (r / h));
        R(TREE.cx - w, y0 + r, w, 1, '#1f5c2e');
        R(TREE.cx, y0 + r, w, 1, '#174a24');
      }
    });
    R(TREE.cx - 4, TREE.base - 14, 8, 26, '#5a3418');
    // Estrela
    R(TREE.cx - 1, TREE.top + 1, 3, 9, '#ffd700');
    R(TREE.cx - 4, TREE.top + 4, 9, 3, '#ffd700');
    R(TREE.cx, TREE.top + 4, 1, 1, '#ffffff');
    // Presentes
    R(56, 336, 18, 16, '#c0182b'); R(64, 336, 3, 16, '#ffd700'); R(56, 342, 18, 3, '#ffd700');
    R(4, 340, 14, 12, '#3a6ee8'); R(10, 340, 2, 12, '#ffffff');
    // Posições das bolinhas (piscam no desenho animado)
    for (let i = 0; i < 16; i++) {
      const y = TREE.top + 16 + Math.floor(rnd() * 100);
      const spread = 4 + ((y - TREE.top) / 120) * 28;
      ornaments.push({ x: Math.round(TREE.cx + (rnd() * 2 - 1) * spread), y, k: i });
    }
  });
  const windowSnow = Array.from({ length: 14 }, () => ({ x: Math.random() * 50, y: Math.random() * 50, v: 8 + Math.random() * 10 }));

  // Fase 2: telhado nevando
  const bgTelhado = makeBg((g, R, rnd) => {
    R(0, 0, W, 120, '#0b1030');
    R(0, 120, W, 100, '#111a45');
    R(0, 220, W, 132, '#18245a');
    for (let i = 0; i < 40; i++) R(Math.floor(rnd() * W), 30 + Math.floor(rnd() * 200), 1, 1, rnd() < 0.3 ? '#ffd23f' : '#cfd8ff');
    // Lua
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 144) R(166 + x, 104 + y, 1, 1, '#fff6cc');
    R(160, 98, 4, 4, '#e8dca0'); R(170, 110, 5, 3, '#e8dca0'); R(172, 96, 2, 2, '#e8dca0');
    // Casas ao longe
    let x = -4;
    while (x < W) {
      const w = 26 + Math.floor(rnd() * 20);
      const h = 34 + Math.floor(rnd() * 30);
      const y = 300 - h;
      R(x, y, w, h + 52, '#0a0f25');
      for (let r = 0; r < 10; r++) R(x + r, y - 10 + r, w - r * 2, 1, '#0a0f25');
      for (let wy = y + 8; wy < 290; wy += 12) for (let wx = x + 5; wx < x + w - 5; wx += 9) if (rnd() < 0.55) R(wx, wy, 3, 4, '#ffd23f');
      R(x, y - 1, w, 2, '#e8f0ff');
      x += w + 2;
    }
    // Chaminé
    R(170, 306, 28, 46, '#7a3022');
    for (let y = 310; y < 352; y += 6) R(170, y, 28, 1, '#4a1a12');
    for (let y = 306, k = 0; y < 352; y += 6, k++) for (let bx = 170 + (k % 2) * 7; bx < 198; bx += 14) R(bx, y, 1, 6, '#4a1a12');
    R(166, 300, 36, 7, '#5e1a12');
    R(166, 298, 36, 3, '#ffffff');
    // Telhado com telhas e neve
    R(0, 352, W, 32, '#8a2a1e');
    for (let y = 356; y < H; y += 7) {
      for (let tx = ((y / 7) % 2) * 6; tx < W; tx += 12) { R(tx, y, 12, 1, '#5e1a12'); R(tx, y - 6, 1, 6, '#5e1a12'); }
    }
    R(0, 350, W, 5, '#ffffff');
    for (let dx = 3; dx < W; dx += 11) R(dx, 355, 3, 2 + Math.floor(rnd() * 3), '#ffffff');
  });

  // Fase 3: consultório do vilão
  const bgConsultorio = makeBg((g, R, rnd) => {
    R(0, 0, W, H, '#24474d');
    // Azulejos na metade de baixo
    R(0, 250, W, 102, '#2e5a60');
    for (let y = 250; y < 352; y += 10) R(0, y, W, 1, '#1f3d42');
    for (let tx = 0; tx < W; tx += 10) R(tx, 250, 1, 102, '#1f3d42');
    R(0, 248, W, 3, '#d8e8e8');
    // Tabela de vista
    R(148, 94, 52, 66, '#e8e8e8');
    const rows = [[8, 4], [6, 5], [4, 6], [3, 7], [2, 8]]; // [tamanho da letra, quantidade]
    let y = 99;
    rows.forEach(([s, n]) => {
      let x = 174 - Math.floor((n * (s + 2) - 2) / 2);
      for (let i = 0; i < n; i++) { R(x, y, s, s, '#1a1a1a'); if (s > 3) R(x + 1 + Math.floor(rnd() * (s - 2)), y + 1, 1, s - 2, '#e8e8e8'); x += s + 2; }
      y += s + 4;
    });
    // Diploma
    R(14, 98, 44, 34, '#6b3b1e');
    R(17, 101, 38, 28, '#f5e6c8');
    for (let ly = 106; ly < 122; ly += 4) R(21, ly, 30, 1, '#8a7a60');
    R(43, 120, 7, 7, '#c0182b');
    // Cruz verde de clínica
    R(102, 170, 12, 36, '#2e9e3e');
    R(90, 182, 36, 12, '#2e9e3e');
    // Prateleira com potes
    R(10, 210, 64, 4, '#6b3b1e');
    [[14, '#9fe8d0'], [28, '#ff9e9e'], [42, '#c7a8ff'], [56, '#ffe680']].forEach(([px, col]) => {
      R(px, 196, 10, 14, col); R(px + 1, 193, 8, 3, '#d8dcff'); R(px + 2, 200, 2, 6, '#ffffff');
    });
    // Máquina de café do vilão
    R(166, 280, 38, 72, '#555a66');
    R(170, 284, 30, 16, '#3a3e48');
    R(176, 300, 18, 6, '#2a2d36');
    R(183, 306, 4, 6, '#2a2d36');
    R(176, 328, 18, 4, '#3a3e48');
    R(179, 318, 12, 10, '#ffffff'); R(180, 320, 10, 2, '#6b3b1e');
    // Piso xadrez
    for (let py = 352, k = 0; py < H; py += 8, k++) for (let px = 0, j = 0; px < W; px += 8, j++) R(px, py, 8, 8, (j + k) % 2 ? '#3e3e4e' : '#2a2a35');
  });

  const BACKGROUNDS = [null, bgSala, bgTelhado, bgConsultorio];

  // Cenários do modo infinito: lista em scenes.js (um desenho por cenário)
  const sceneApi = { W, H, ctx, makeBg, loadImg, drawText: (...a) => drawText(...a), tempo: () => clock };
  const ENDLESS_SCENES = SCENES.map((sc) => ({ id: sc.id, draw: sc.criar ? sc.criar(sceneApi) : null }));
  const endlessScene = () => (mode === 'endless' ? ENDLESS_SCENES[Math.floor(phaseTime / INF.CENARIO_SEG) % ENDLESS_SCENES.length] : null);

  // ---------- Capa: céu noturno, neve e uma casa iluminada ----------
  const HOUSE = { x: 60, w: 96, eave: 138, apex: 100, base: 202 };
  const coverBack = makeBg((g, R, rnd) => {
    // Céu em faixas com pontilhado (dithering) entre elas
    const bands = ['#05071a', '#0a0f2a', '#0f1740', '#162058', '#1e2b6e'];
    bands.forEach((col, i) => R(0, i * 44, W, 44, col));
    for (let i = 1; i < bands.length; i++) {
      const y0 = i * 44 - 3;
      for (let y = y0; y < y0 + 6; y++) for (let x = (y % 2); x < W; x += 2) R(x, y, 1, 1, (y < i * 44) ? bands[i] : bands[i - 1]);
    }
    R(0, 220, W, 20, '#1e2b6e');
    // Estrelas
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() * 200);
      if (rnd() < 0.15) { R(x - 1, y, 3, 1, '#cfd8ff'); R(x, y - 1, 1, 3, '#cfd8ff'); } else R(x, y, 1, 1, rnd() < 0.3 ? '#ffd23f' : '#ffffff');
    }
    // Lua
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 100) R(30 + x, 104 + y, 1, 1, '#fff6cc');
    R(25, 99, 4, 3, '#e8dca0'); R(33, 108, 4, 3, '#e8dca0'); R(34, 98, 2, 2, '#e8dca0');
    // Morros de neve ao fundo
    for (let x = 0; x < W; x++) {
      const h1 = Math.round(Math.sin(x / 23) * 6 + Math.sin(x / 9) * 2);
      R(x, 192 + h1, 1, 40, '#9fb4e0');
    }
    // Pinheiros nevados
    const pine = (cx, base, h) => {
      for (let r = 0; r < h; r++) {
        const w = Math.round(1 + (r % 12) * 0.9 + r * 0.25);
        R(cx - w, base - h + r, w * 2 + 1, 1, '#14402a');
        if (r % 12 < 2) R(cx - w, base - h + r, w * 2 + 1, 1, '#e8f0ff');
      }
      R(cx - 2, base, 5, 6, '#4a2a12');
    };
    pine(18, 204, 62);
    pine(200, 200, 54);
    // Chão de neve
    R(0, 202, W, H - 202, '#e8f0ff');
    for (let x = 0; x < W; x++) R(x, 202 + Math.round(Math.sin(x / 13) * 2), 1, 3, '#ffffff');
    for (let i = 0; i < 30; i++) R(Math.floor(rnd() * W), 210 + Math.floor(rnd() * 90), 6, 1, '#c8d8f0');
    // Luz da porta na neve
    for (let r = 0; r < 14; r++) R(HOUSE.x + 40 - r, HOUSE.base + r, 16 + r * 2, 1, r % 2 ? '#fff3c0' : '#fff8dc');
  });

  const coverHouse = makeBg((g, R) => {
    const { x, w, eave, apex, base } = HOUSE;
    // Chaminé
    R(x + 66, apex + 6, 12, 30, '#7a3022');
    for (let y = apex + 10; y < apex + 36; y += 5) R(x + 66, y, 12, 1, '#4a1a12');
    R(x + 64, apex + 2, 16, 5, '#ffffff');
    // Paredes de tijolo
    R(x, eave, w, base - eave, '#8a3a2a');
    for (let y = eave + 4, k = 0; y < base; y += 5, k++) {
      R(x, y, w, 1, '#6a2a1e');
      for (let bx = x + (k % 2) * 5; bx < x + w; bx += 10) R(bx, y - 4, 1, 4, '#6a2a1e');
    }
    // Telhado nevado (triângulo)
    for (let y = apex; y <= eave + 4; y++) {
      const half = Math.round(((y - apex) / (eave - apex)) * (w / 2 + 8));
      R(x + w / 2 - half, y, half * 2, 1, y < eave - 2 ? '#ffffff' : '#c8d8f0');
    }
    for (let i = 0; i < 9; i++) R(x - 6 + i * 12, eave + 4, 4, 2 + (i % 3), '#ffffff');
    // Janelas acesas com brilho
    const win = (wx, wy) => {
      R(wx - 2, wy - 2, 26, 24, '#b0603a');
      R(wx, wy, 22, 20, '#3a1a10');
      R(wx + 1, wy + 1, 20, 18, '#ffd24a');
      R(wx + 1, wy + 1, 20, 4, '#fff3a0');
      R(wx + 10, wy + 1, 2, 18, '#c79a1a');
      R(wx + 1, wy + 9, 20, 2, '#c79a1a');
      R(wx - 3, wy + 20, 28, 3, '#ffffff');
    };
    win(x + 8, eave + 10);
    win(x + 66, eave + 10);
    // Porta com guirlanda
    R(x + 38, base - 34, 20, 34, '#5a2a10');
    R(x + 40, base - 32, 16, 32, '#7a3b0f');
    R(x + 52, base - 17, 2, 2, '#ffd700');
    for (let a = 0; a < 16; a++) R(Math.round(x + 48 + Math.cos(a / 16 * Math.PI * 2) * 5), Math.round(base - 25 + Math.sin(a / 16 * Math.PI * 2) * 5), 2, 2, '#1f5c2e');
    R(x + 46, base - 21, 4, 3, '#c0182b');
  });

  // Luzinhas no beiral do telhado
  const coverLights = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    coverLights.push({ x: Math.round(HOUSE.x - 8 + t * (HOUSE.w + 16)), y: HOUSE.eave + 5 + (i % 2), k: i });
  }

  function drawCover() {
    ctx.drawImage(coverBack, 0, 0);
    // Estrelas piscando
    for (let i = 0; i < 8; i++) {
      if (Math.floor(clock * 2 + i * 1.7) % 4 === 0) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect((i * 53 + 17) % W, (i * 37 + 12) % 180, 1, 1);
    }
    // Fumaça da chaminé
    ctx.fillStyle = 'rgba(210, 215, 235, 0.55)';
    for (let i = 0; i < 5; i++) {
      const u = (clock * 0.4 + i / 5) % 1;
      const sz = Math.round(3 + u * 6);
      ctx.fillRect(Math.round(HOUSE.x + 72 - u * 20 + Math.sin(u * 8) * 3), Math.round(HOUSE.apex - u * 50), sz, sz);
    }
    // Zé espiando pelo canto da casa (desenhado antes da casa, que o esconde)
    const peek = Math.max(0, Math.sin(clock * 1.3)) ** 2;
    const zx = Math.round(HOUSE.x + HOUSE.w - 40 + peek * 26);
    ctx.drawImage(img.ze, zx, HOUSE.eave + 6 + Math.round(Math.sin(clock * 5) * 1), SPRITE, SPRITE);
    const peek2 = Math.max(0, Math.sin(clock * 1.3 + Math.PI)) ** 2;
    ctx.drawImage(img.irma, Math.round(HOUSE.x - 8 - peek2 * 26), HOUSE.eave + 10 + Math.round(Math.sin(clock * 5 + 1)), SPRITE, SPRITE);
    ctx.drawImage(coverHouse, 0, 0);
    const colors = ['#ff3b3b', '#ffd700', '#3a9bff', '#7cff6b'];
    coverLights.forEach((l) => {
      ctx.fillStyle = Math.floor(clock * 3 + l.k) % 2 ? colors[l.k % 4] : colors[(l.k + 2) % 4];
      ctx.fillRect(l.x, l.y, 3, 3);
    });

    // Gio Noel e Doutor Varicocele grandes, frente a frente
    const bob1 = Math.round(Math.sin(clock * 3) * 1.5);
    const bob2 = Math.round(Math.sin(clock * 3 + 1.5) * 1.5);
    ctx.drawImage(img.gio, 2, 196 + bob1, SPRITE * 2, SPRITE * 2);
    ctx.save();
    ctx.translate(214, 196 + bob2);
    ctx.scale(-1, 1); // o vilão virado para o Gio
    ctx.drawImage(img.vilao, 0, 0, SPRITE * 2, SPRITE * 2);
    ctx.restore();
    // Monte de neve na frente dos dois
    ctx.fillStyle = '#ffffff';
    for (let x = 0; x < W; x++) ctx.fillRect(x, 284 + Math.round(Math.sin(x / 11) * 3 + Math.sin(x / 5)), 1, 100);
    ctx.fillStyle = '#d8e4f8';
    for (let x = 0; x < W; x += 2) ctx.fillRect(x, 296 + Math.round(Math.sin(x / 17) * 2), 1, 1);
    // "VS" com faíscas
    const flash = Math.floor(clock * 6) % 2;
    drawText('VS', W / 2, 234, flash ? '#ffd700' : '#ffffff', 20, 'center', 1, '#c0182b');
    ctx.fillStyle = '#ffd700';
    if (flash) { ctx.fillRect(W / 2 - 16, 236, 2, 2); ctx.fillRect(W / 2 + 14, 262, 2, 2); } else { ctx.fillRect(W / 2 + 15, 238, 2, 2); ctx.fillRect(W / 2 - 17, 260, 2, 2); }

    // Neve caindo por cima de tudo
    ctx.fillStyle = '#ffffff';
    snow.forEach((f, i) => { if (i % 2) ctx.fillRect(Math.round(f.x + Math.sin(f.d) * 2), Math.round(f.y), f.s, f.s); });

    // Título
    drawText('GIO NOEL', W / 2, 4, '#ffd700', 36, 'center', 2, '#7a1030');
    drawText('salva o Natal', W / 2, 54, '#ffffff', 20, 'center', 1, '#c0182b');
  }

  // Neve (forte no telhado)
  const snow = Array.from({ length: 110 }, () => ({
    x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 30, s: Math.random() < 0.3 ? 2 : 1, d: Math.random() * 6,
  }));
  const smoke = [];

  // ---------- Estado ----------
  // menu | intro (aviso da fase) | playing | special (raio) | over | win
  let state = 'menu';
  let dyingT = 0;           // tempo desde a última vida perdida (câmera lenta)
  let checkpointPhase = 1;  // fase em que a pessoa recomeça ao perder
  let checkpointScore = 0;
  let phase = 1;
  let player, villain, cups, foods, particles, popups;
  let playerName = 'Jogador';
  let lives, totalTime, phaseTime, throwTimer, foodTimer, invuln, shake;
  let chargeTime; // tempo desde o último raio (a barra de força enche no ritmo dele)
  let endlessLv = 0;
  let assist = 0; // nível de ajuda atual (jogo normal)
  const ajuda = () => (mode === 'normal' ? assist : 0);
  let power, goldTimer, sickTimer, introTimer, specialT, beamPts, beamJitter;
  let score, gifts, ze, zeTimer, giftTimer, splats, blobs, irma, irmaTimer, notes;
  let attacks, puddles, attackTimer, attackCount, seenAttacks, slipTimer, slowTimer;
  let lastTime = 0;
  let clock = 0; // tempo geral para animações

  function resetGame() {
    phase = 1;
    player = { x: W / 2 - SPRITE / 2, y: PLAYER_Y, targetX: W / 2 - SPRITE / 2, vx: 0 };
    villain = { x: W / 2 - SPRITE / 2, y: VILLAIN_Y, dir: 1, vy: 0, windup: 0 };
    particles = [];
    popups = [];
    totalTime = 0;
    score = 0;
    lives = MAX_LIVES;
    startPhase(1);
  }

  // Nível do modo infinito: sobe a cada 20 s de jogo, até o teto
  const endlessLevel = () => Math.floor(phaseTime / INF.NIVEL_SEG); // 0, 1, 2... (mostrado +1)
  // Velocidade dos itens: a da fase; no infinito, sobe com o nível
  const infSpeed = () => Math.min(INF.VEL_TETO, 1 + INF.VEL_POR_SEG * phaseTime);
  const infGap = () => Math.max(INF.ATAQUE_MIN, INF.ATAQUE_INICIO - INF.ATAQUE_POR_SEG * phaseTime);
  const spd = () => PHASES[phase].speed * (mode === 'endless' ? infSpeed() : 1 - AJUDA.VEL * ajuda());
  // Ajudantes aparecem menos conforme a partida avança
  const helperGap = () => INF.AJUDANTES_SEG * (1 + phaseTime / 60) * (0.8 + Math.random() * 0.4);

  function startPhase(n) {
    phase = n;
    if (mode === 'normal') { checkpointPhase = n; checkpointScore = score; }
    dyingT = 0;
    cups = [];
    foods = [];
    lives = Math.max(lives, MAX_LIVES); // volta a ter pelo menos 3; corações extras continuam
    irma = null;
    // A irmã pianista aparece uma única vez por fase (no infinito, de tempos em tempos)
    irmaTimer = mode === 'endless' ? 25 + Math.random() * 10 : PHASE_DUR * (0.5 + Math.random() * 0.3);
    notes = [];
    power = 0;
    phaseTime = 0;
    chargeTime = 0;
    endlessLv = 0;
    sideWarns = [];
    throwTimer = 1.2;
    foodTimer = 1.2;
    invuln = 0;
    shake = 0;
    goldTimer = 0;
    sickTimer = 0;
    gifts = [];
    ze = null;
    zeTimer = mode === 'endless' ? 12 + Math.random() * 8 : PHASE_DUR * (0.25 + Math.random() * 0.35); // o Zé: uma vez por fase
    attacks = [];
    puddles = [];
    attackTimer = 3;
    attackCount = 0;
    seenAttacks = {};
    slipTimer = 0;
    slowTimer = 0;
    villain.windup = 0;
    giftTimer = 0;
    splats = [];
    blobs = [];
    villain.y = -SPRITE; // o vilão desce na abertura da fase
    villain.vy = 0;
    introTimer = INTRO_TIME;
    state = 'intro';
    Audio8.setLevel(n);
  }

  // ---------- Escala ----------
  function resize() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.width = Math.floor(W * scale) + 'px';
    stage.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  // ---------- Áudio: começa no primeiro toque ----------
  const unlockAudio = () => Audio8.unlock();
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, unlockAudio, { capture: true }));

  muteBtn.classList.toggle('muted', Audio8.isMuted());
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    muteBtn.classList.toggle('muted', Audio8.toggleMute());
  });

  // ---------- Controle por arrasto horizontal (relativo, o dedo não cobre o Gio) ----------
  let drag = null;
  const canMove = () => state === 'playing' || state === 'intro' || state === 'special';

  function toLogicalX(e) {
    const r = canvas.getBoundingClientRect();
    return (e.clientX - r.left) * (W / r.width);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!canMove()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, sx: toLogicalX(e), px: player.targetX };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    player.targetX = drag.px + (toLogicalX(e) - drag.sx); // sem limite: atravessa as bordas
  });

  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Evita rolagem/zoom da página durante o jogo (iOS)
  document.addEventListener('touchmove', (e) => { if (canMove()) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------- Telas ----------
  // Nome e recordes ficam só neste aparelho (localStorage), sem banco de dados
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* sem storage */ } },
  };
  const cleanName = (n) => n.trim().slice(0, 12) || 'Jogador';
  const nameKey = (n) => cleanName(n).toLocaleLowerCase('pt-BR'); // "ana" e "ANA" são a mesma pessoa
  function records() {
    try { return JSON.parse(store.get('gioNoelRecordes')) || {}; } catch (_) { return {}; }
  }
  const recordOf = (n) => records()[nameKey(n)] || 0;
  function saveRecord(n, pts) {
    const r = records();
    r[nameKey(n)] = pts;
    store.set('gioNoelRecordes', JSON.stringify(r));
  }
  const endlessUnlocked = () => store.get('gioNoelInfinito') === '1';

  let mode = 'normal'; // normal | endless (infinito)

  nameInput.value = store.get('gioNoelNome') || '';

  // Botão "Modo infinito": só aparece depois de vencer o jogo, com o recorde da pessoa ao lado
  function updateCover() {
    const open = endlessUnlocked();
    endlessBtn.classList.toggle('hidden', !open);
    endlessInfo.classList.toggle('hidden', !open);
    storyBtn.classList.toggle('hidden', store.get('gioNoelAbertura') !== '1');
    endlessInfo.textContent = `Recorde\n${recordOf(nameInput.value)}`;
  }
  nameInput.addEventListener('input', updateCover);
  updateCover();

  // Abertura: passa sozinha só na primeira vez que alguém toca em JOGAR
  nameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (store.get('gioNoelAbertura') === '1') { startGame('normal'); return; }
    store.set('gioNoelAbertura', '1');
    nameInput.blur();
    passaCena(['abertura'], () => startGame('normal'));
  });
  storyBtn.addEventListener('click', () => passaCena(['abertura'], showCover));
  function passaCena(cenas, depois) {
    startScreen.classList.add('hidden');
    try {
      Cutscenes.init(img);
      Cutscenes.play(cenas, depois);
    } catch (_) { depois(); } // sem a cena, o jogo segue normal
  }
  endlessBtn.addEventListener('click', () => { if (endlessUnlocked()) startGame('endless'); });
  // Perdeu no jogo normal: recomeça da fase em que estava (vidas cheias, pontos do início da fase)
  function retryFromCheckpoint() {
    endScreen.classList.add('hidden');
    startScreen.classList.add('hidden');
    player = { x: W / 2 - SPRITE / 2, y: PLAYER_Y, targetX: W / 2 - SPRITE / 2, vx: 0 };
    villain = { x: W / 2 - SPRITE / 2, y: VILLAIN_Y, dir: 1, vy: 0, windup: 0 };
    particles = [];
    popups = [];
    shake = 0;
    invuln = 0;
    score = checkpointScore;
    lives = MAX_LIVES + Math.min(ajuda(), AJUDA.VIDAS_EXTRA); // quem perde muito ganha corações extras
    startPhase(checkpointPhase);
  }
  againBtn.addEventListener('click', () => (mode === 'normal' ? retryFromCheckpoint() : startGame(mode)));
  menuBtn.addEventListener('click', showCover);
  winEndlessBtn.addEventListener('click', () => startGame('endless'));
  winAgainBtn.addEventListener('click', () => startGame('normal'));
  winExitBtn.addEventListener('click', showCover);

  function startGame(m) {
    mode = m;
    assist = 0;
    const typed = nameInput.value.trim().slice(0, 12);
    playerName = cleanName(typed); // vazio vira "Jogador"
    store.set('gioNoelNome', typed); // já vem preenchido da próxima vez
    nameInput.blur();
    Audio8.startMusic(m === 'endless' ? 'infinito' : 1); // infinito: 3 músicas próprias em revezamento
    Audio8.unlock();
    resetGame();
    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
  }

  function showCover() {
    state = 'menu';
    shake = 0;
    invuln = 0;
    endScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    updateCover();
    Audio8.startMusic(1);
  }

  // Tela final. Três jeitos:
  //  - venceu a fase 3: "Você salvou o Natal!", libera o infinito e mostra os 3 botões
  //  - perdeu no jogo normal: só a pontuação
  //  - modo infinito: pontuação e recorde de quem jogou
  function showEnd(win) {
    drag = null;
    const victory = mode === 'normal' && win;
    winHead.classList.toggle('hidden', !victory);
    winActions.classList.toggle('hidden', !victory);
    endActions.classList.toggle('hidden', victory);
    endRecord.classList.add('hidden');
    endNew.classList.add('hidden');
    againBtn.textContent = mode === 'normal' && !win && checkpointPhase > 1 ? `TENTAR A FASE ${checkpointPhase}` : (mode === 'normal' && !win ? 'TENTAR DE NOVO' : 'JOGAR DE NOVO');
    if (mode === 'normal') {
      // vitória soma bônus de vitória e de corações (até 5)
      const total = score + (win ? PTS.win + Math.min(lives, 5) * PTS.life : 0);
      endScore.textContent = String(total);
      Audio8.jingle(win ? 'win' : 'lose');
    } else {
      const best = recordOf(playerName);
      const isNew = score > best;
      if (isNew) saveRecord(playerName, score);
      endScore.textContent = String(score);
      endRecord.textContent = `${playerName}, tua pontuação: ${score} · teu recorde: ${Math.max(best, score)}`;
      endRecord.classList.remove('hidden');
      endNew.classList.toggle('hidden', !isNew);
      Audio8.jingle(isNew ? 'win' : 'lose');
    }
    if (victory) endScreen.classList.remove('hidden'); // vem direto das cenas
    else setTimeout(() => endScreen.classList.remove('hidden'), 600);
  }

  // ---------- Lógica ----------
  // Atravessando a borda, o Gio aparece metade de cada lado: valem as duas posições
  function playerXs() {
    if (player.x < 0) return [player.x, player.x + W];
    if (player.x > W - SPRITE) return [player.x, player.x - W];
    return [player.x];
  }
  const hitboxes = () => playerXs().map((x) => { const k = AJUDA.HITBOX * ajuda(); return { x: x + 12 + k, y: player.y + 10 + k, w: SPRITE - 24 - 2 * k, h: SPRITE - 16 - 2 * k }; });
  const catchBoxes = () => playerXs().map((x) => ({ x: x + 4, y: player.y + 4, w: SPRITE - 8, h: SPRITE - 8 }));
  const overlapAny = (boxes, x, y, w, h) => boxes.some((b) => overlap(b, x, y, w, h));
  const overlap = (a, x, y, w, h) => x < a.x + a.w && x + w > a.x && y < a.y + a.h && y + h > a.y;

  function addPopup(text, color, x = player.x + SPRITE / 2, y = player.y) {
    const stacked = popups.filter((p) => p.t > 0.6).length; // empilha textos simultâneos
    popups.push({ x, y: y - stacked * 14, t: 1.2, text, color });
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
    const P = PHASES[phase];
    const fromX = villain.x + SPRITE / 2 - cupArt.width / 2;
    const fromY = villain.y + SPRITE - 6;
    // Mira aproximada no Gio Noel, com um pouco de erro
    const aimX = player.x + SPRITE / 2 + (Math.random() - 0.5) * 60;
    const aimY = player.y + SPRITE / 2;
    const speed = (80 + Math.min(phaseTime * 1.2, 25) + Math.random() * 15) * spd();
    const dx = aimX - fromX;
    const dy = aimY - fromY;
    const len = Math.hypot(dx, dy) || 1;
    if (giftTimer > 0) { addGift(fromX - 5, fromY, (dx / len) * speed * 0.8, (dy / len) * speed * 0.8); return; }
    cups.push({ x: fromX, y: fromY, vx: (dx / len) * speed, vy: (dy / len) * speed, rot: 0 });
  }

  function dropFood() {
    const type = randomFood();
    const vy = (50 + Math.random() * 20) * spd();
    if (giftTimer > 0 && !FOOD[type].good) { addGift(6 + Math.random() * (W - GIFT_W - 12), 10, 0, vy); return; }
    foods.push({
      type,
      x: 6 + Math.random() * (W - FOOD_W - 12),
      y: 10,
      vy,
      sway: Math.random() * Math.PI * 2,
    });
  }

  // A barra só pode encher no ritmo da fase: o que sobra fica guardado
  const powerCap = () => MAX_POWER * Math.min(1, chargeTime / PHASE_DUR);
  const effPower = () => Math.min(power, powerCap());

  function eat(f) {
    const def = FOOD[f.type];
    const cx = f.x + FOOD_W / 2;
    const cy = f.y + FOOD_H / 2;
    if (def.good) {
      power = Math.min(MAX_POWER, power + def.power * POWER_SCALE);
      goldTimer = 0.8;
      burst(cx, cy, ['#ffd700', '#fff3a0', '#ffb300', '#ffffff'], 18);
      addPopup(def.text, '#ffd700');
      score += PTS.food;
      addPopup(`+${PTS.food}`, '#ffffff');
      Audio8.sfx('good');
      if (state === 'playing' && effPower() >= MAX_POWER) startSpecial();
    } else {
      sickTimer = SICK_TIME;
      burst(cx, cy, ['#4cff3b', '#2e9e3e', '#b6ff9e'], 14, 60);
      addPopup(def.text, '#4cff3b');
      Audio8.sfx('bad');
    }
  }

  // Barra cheia: sequência do raio
  function startSpecial() {
    state = 'special';
    specialT = 0;
    sickTimer = 0;
    giftTimer = 0;
    beamPts = null;
    beamJitter = 0;
    // Copos e comidas viram faíscas: nada atrapalha o golpe
    cups.forEach((c) => burst(c.x, c.y, ['#ffffff', '#ffd700'], 5, 40));
    foods.forEach((f) => burst(f.x + FOOD_W / 2, f.y + FOOD_H / 2, ['#ffffff', '#ffd700'], 5, 40));
    gifts.forEach((g) => burst(g.x + GIFT_W / 2, g.y + GIFT_W / 2, PAINT, 5, 40));
    cups = [];
    foods = [];
    gifts = [];
    blobs = [];
    attacks.forEach((a) => burst(a.x, a.y, ['#ffffff', '#ffd700'], 5, 40));
    attacks = [];
    sideWarns = [];
    villain.windup = 0;
    slipTimer = 0;
    slowTimer = 0;
    if (ze && ze.t < ZE_OUT) ze.t = ZE_OUT;
    notes.forEach((n) => burst(n.x + NOTE_W / 2, n.y + NOTE_H / 2, ['#ffffff', '#ff4f8a'], 5, 40));
    notes = [];
    if (irma && irma.t < IRMA_STOP) irma.t = IRMA_STOP;
    burst(player.x + SPRITE / 2, player.y + SPRITE / 2, ['#ffd700', '#ffffff', '#ff3b3b', '#7cff6b'], 40, 140);
    Audio8.sfx('special');
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
  }

  const BEAM_START = 1.0;
  const BEAM_END = 2.3;
  const SPECIAL_END = SPECIAL_TIME;

  function updateSpecial(dt) {
    const prev = specialT;
    specialT += dt;
    const crossed = (t) => prev < t && specialT >= t;

    if (crossed(BEAM_START)) Audio8.sfx('beam');
    if (specialT >= BEAM_START && specialT < BEAM_END) {
      shake = 0.05;
      // Faíscas onde o raio acerta
      if (Math.random() < dt * 40) {
        burst(villain.x + SPRITE / 2, villain.y + SPRITE - 8, ['#ffffff', '#ffd700', '#7a1030'], 2, 80);
      }
      beamJitter -= dt;
      if (beamJitter <= 0) { beamPts = makeBeam(); beamJitter = 0.05; }
    }
    if (specialT >= BEAM_START && specialT < BEAM_END) goldTimer = 0.2;

    if (crossed(BEAM_END)) {
      Audio8.sfx('boom');
      shake = 0.5;
      burst(villain.x + SPRITE / 2, villain.y + SPRITE / 2, ['#ffffff', '#ffd700', '#7a1030', '#ff3b3b'], 50, 160);
      const ouch = mode === 'endless' ? 'ISSO NÃO ACABOU!' : PHASES[phase].ouch;
      addPopup(ouch, '#ffffff', W / 2, villain.y + SPRITE + 6);
      if (mode === 'endless') { score += PTS.beam; addPopup(`+${PTS.beam}`, '#ffd700'); }
      villain.vy = -40;
      if (navigator.vibrate) navigator.vibrate(200);
    }
    // Venceu a fase: "Bom guri", logo depois da explosão
    if (mode === 'normal' && crossed(BEAM_END + 0.55)) Audio8.voice('bomGuri');
    if (specialT > BEAM_END) {
      // Vilão foge voando para cima
      villain.vy -= 260 * dt;
      villain.y += villain.vy * dt;
    }

    if (crossed(SPECIAL_END)) {
      if (mode === 'endless') {
        villainReturns(); // no infinito não tem próxima fase: o vilão volta
      } else if (phase < 3) {
        assist = Math.max(0, assist - 1); // passou de fase: a ajuda diminui
        startPhase(phase + 1);
      } else {
        state = 'win';
        // Salva antes das cenas: quem fechar no meio não perde o infinito
        const primeiraVez = !endlessUnlocked();
        store.set('gioNoelInfinito', '1');
        for (let i = 0; i < 6; i++) {
          setTimeout(() => burst(20 + Math.random() * (W - 40), 60 + Math.random() * 200, ['#ff3b3b', '#7cff6b', '#ffd700', '#ffffff', '#3a6ee8'], 30, 120), i * 150);
        }
        setTimeout(() => passaCena(['final', 'creditos'], () => {
          if (primeiraVez) passaCena(['secreta'], () => showEnd(true)); else showEnd(true);
        }), 900);
      }
    }
  }

  // Modo infinito: depois do raio, o vilão volta descendo e o jogo continua
  function villainReturns() {
    power = 0;
    chargeTime = 0;
    villain.y = -SPRITE;
    villain.vy = 0;
    villain.windup = 0;
    introTimer = INTRO_TIME;
    state = 'intro';
  }

  // Pontos do raio em zigue-zague, do Gio até o vilão
  function makeBeam() {
    const ax = player.x + SPRITE / 2;
    const ay = player.y + 2;
    const bx = villain.x + SPRITE / 2;
    const by = villain.y + SPRITE - 6;
    const n = 9;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const off = i === 0 || i === n ? 0 : (Math.random() * 2 - 1) * 6;
      pts.push({ x: ax + (bx - ax) * t + nx * off, y: ay + (by - ay) * t + ny * off });
    }
    return pts;
  }

  // ---------- Zé Duende, o pintor ----------
  const ZE_IN = 0.5;    // entra
  const ZE_THROW = 0.75; // joga a tinta
  const ZE_OUT = 1.4;   // começa a sair
  const ZE_GONE = 1.9;

  function addGift(x, y, vx, vy) {
    gifts.push({ x, y, vx, vy, art: giftArts[Math.floor(Math.random() * giftArts.length)], k: Math.random() * 6 });
  }

  function spawnZe() {
    const left = Math.random() < 0.5;
    ze = { left, t: 0, y: 140 + Math.random() * 70, thrown: false };
    Audio8.sfx('ze');
  }

  function zeX() {
    const inX = ze.left ? 6 : W - SPRITE - 6;
    const outX = ze.left ? -SPRITE - 4 : W + 4;
    if (ze.t < ZE_IN) return outX + (inX - outX) * (ze.t / ZE_IN);
    if (ze.t < ZE_OUT) return inX;
    return inX + (outX - inX) * Math.min(1, (ze.t - ZE_OUT) / (ZE_GONE - ZE_OUT));
  }

  // Tinta: respingos só nas bordas da tela, para não tapar a visão
  function paintTarget() {
    const r = Math.random();
    if (r < 0.4) return { x: 1 + Math.random() * 5, y: 40 + Math.random() * 270 };
    if (r < 0.8) return { x: W - 2 - Math.random() * 5, y: 40 + Math.random() * 270 };
    return { x: 10 + Math.random() * (W - 20), y: 30 + Math.random() * 3 };
  }

  function throwPaint() {
    ze.thrown = true;
    giftTimer = GIFT_TIME;
    const sx = zeX() + SPRITE / 2;
    const sy = ze.y + 16;
    for (let i = 0; i < 18; i++) {
      const tg = paintTarget();
      blobs.push({ sx, sy, tx: tg.x, ty: tg.y, t: 0, dur: 0.3 + Math.random() * 0.2, c: PAINT[i % PAINT.length] });
    }
    // Tudo o que era ruim vira presente
    cups.forEach((c) => { addGift(c.x - 5, c.y - 5, c.vx * 0.8, c.vy * 0.8); burst(c.x, c.y, PAINT, 6, 50); });
    cups = [];
    foods = foods.filter((f) => {
      if (FOOD[f.type].good) return true;
      addGift(f.x, f.y, 0, f.vy);
      burst(f.x + FOOD_W / 2, f.y + FOOD_H / 2, PAINT, 6, 50);
      return false;
    });
    attacks.forEach((a) => { addGift(a.x - GIFT_W / 2, a.y - GIFT_W / 2, 0, 70); burst(a.x, a.y, PAINT, 6, 50); });
    attacks = [];
    villain.windup = 0;
    sickTimer = 0;
    slipTimer = 0;
    slowTimer = 0;
    addPopup('TINTA DO ZÉ!', '#ff7ce0', W / 2, ze.y - 12);
    Audio8.sfx('paint');
    Audio8.voice('presente', 0.35); // "Vem resgatar seu presente"
  }

  function updateZe(dt) {
    if (!ze) {
      if (state !== 'playing' || giftTimer > 0 || irma) return;
      zeTimer -= dt;
      if (zeTimer <= 0) spawnZe();
      return;
    }
    ze.t += dt;
    if (!ze.thrown && ze.t >= ZE_THROW && state === 'playing') throwPaint();
    if (ze.t >= ZE_GONE) { ze = null; zeTimer = mode === 'endless' ? helperGap() : Infinity; } // não volta nesta fase
  }

  function updatePaint(dt) {
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      b.t += dt;
      if (b.t >= b.dur) {
        blobs.splice(i, 1);
        const top = b.ty < 40;
        splats.push({
          x: b.tx, y: b.ty, r: top ? 2 + Math.random() * 2 : 3 + Math.random() * 4, c: b.c,
          drip: 0, dripMax: top ? 3 + Math.random() * 6 : 6 + Math.random() * 16,
          dots: [[(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12], [(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12]],
        });
      }
    }
    splats.forEach((sp) => { sp.drip = Math.min(sp.dripMax, sp.drip + dt * 6); });
    if (giftTimer <= 0) splats = [];
  }

  // ---------- Irmã Duende, a pianista ----------
  const IRMA_IN = 0.5;
  const IRMA_STOP = 2.3; // para de tocar e sai
  const IRMA_GONE = 2.8;
  const NOTE_TIMES = [0.8, 1.3, 1.8];
  const NOTE_ROWS = [
    '....kk..',
    '....kkk.',
    '....k.kk',
    '....k..k',
    '....k...',
    '....k...',
    '.kkkk...',
    'kkkkk...',
    'kkkkk...',
    '.kkk....',
  ];
  // Nota rosa com contorno branco: fácil de ver em qualquer cenário
  const noteArt = (() => {
    const base = pixelArt(NOTE_ROWS, { k: '#ff4f8a' });
    const white = pixelArt(NOTE_ROWS, { k: '#ffffff' });
    const c = document.createElement('canvas');
    c.width = base.width + 2;
    c.height = base.height + 2;
    const g = c.getContext('2d');
    [[0, 1], [2, 1], [1, 0], [1, 2]].forEach(([dx, dy]) => g.drawImage(white, dx, dy));
    g.drawImage(base, 1, 1);
    return c;
  })();
  const NOTE_W = noteArt.width * 2;
  const NOTE_H = noteArt.height * 2;

  function spawnIrma() {
    const left = Math.random() < 0.5;
    irma = { left, t: 0, y: 120 + Math.random() * 60, emitted: 0 };
    Audio8.sfx('piano');
  }

  function irmaX() {
    const inX = irma.left ? 4 : W - SPRITE - 4;
    const outX = irma.left ? -SPRITE - 6 : W + 6;
    if (irma.t < IRMA_IN) return outX + (inX - outX) * (irma.t / IRMA_IN);
    if (irma.t < IRMA_STOP) return inX;
    return inX + (outX - inX) * Math.min(1, (irma.t - IRMA_STOP) / (IRMA_GONE - IRMA_STOP));
  }

  function updateIrma(dt) {
    if (!irma) {
      if (state !== 'playing' || ze || giftTimer > 0) return;
      irmaTimer -= dt;
      if (irmaTimer <= 0) spawnIrma();
      return;
    }
    irma.t += dt;
    if (state === 'playing' && irma.emitted < NOTE_TIMES.length && irma.t >= NOTE_TIMES[irma.emitted]) {
      // Cada nota sobe um pouco e cai devagar, indo para um ponto diferente da tela
      const sx = irmaX() + SPRITE / 2;
      const tx = 20 + Math.random() * (W - 40);
      notes.push({ x: sx - NOTE_W / 2, y: irma.y, vx: (tx - sx) / 2.5, vy: -40, t: 0, k: irma.emitted });
      irma.emitted++;
    }
    if (irma.t >= IRMA_GONE) { irma = null; irmaTimer = mode === 'endless' ? helperGap() * 1.3 : Infinity; } // não volta nesta fase
  }

  function updateNotes(dt) {
    const boxes = catchBoxes();
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      n.t += dt;
      if (n.t > 2.5) n.vx = 0;
      n.vy = Math.min(40, n.vy + 50 * dt);
      n.x = clamp(n.x + n.vx * dt, 0, W - NOTE_W);
      n.y += n.vy * dt;
      const nx = n.x + Math.sin(n.t * 3) * 6;
      if (overlapAny(boxes, nx, n.y, NOTE_W, NOTE_H)) {
        notes.splice(i, 1);
        burst(nx + NOTE_W / 2, n.y + NOTE_H / 2, ['#ff4f8a', '#ffffff', '#ffc0e0'], 16, 70);
        if (lives < MAX_HEARTS) {
          lives++;
          addPopup('+1 CORAÇÃO', '#ff4f8a');
        } else {
          score += PTS.gift;
          addPopup(`MÁXIMO! +${PTS.gift}`, '#ff4f8a');
        }
        Audio8.sfx('note', n.k);
        continue;
      }
      if (n.y > H) notes.splice(i, 1);
    }
  }

  function drawIrma() {
    if (!irma) return;
    const playing = irma.t > IRMA_IN && irma.t < IRMA_STOP;
    const x = Math.round(irmaX());
    const y = Math.round(irma.y) + (playing ? Math.round(Math.sin(clock * 12)) : 0);
    ctx.drawImage(img.irma, x, y, SPRITE, SPRITE);
    // Tecladinho na frente dela, com teclas acendendo enquanto toca
    const px = x + 6;
    const py = y + SPRITE - 6;
    ctx.fillStyle = '#5a2a10';
    ctx.fillRect(px - 1, py - 1, 38, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py, 36, 7);
    const lit = playing ? Math.floor(clock * 10) % 9 : -1;
    for (let k = 0; k < 9; k++) {
      if (k === lit) { ctx.fillStyle = '#ffd700'; ctx.fillRect(px + k * 4, py, 3, 7); }
      ctx.fillStyle = '#3a1a10';
      ctx.fillRect(px + k * 4 + 3, py, 1, 7);
      if (k % 7 !== 2 && k % 7 !== 6) ctx.fillRect(px + k * 4 + 2, py, 2, 4);
    }
    ctx.fillStyle = '#7a3b0f';
    ctx.fillRect(px - 1, py + 7, 38, 4);
  }

  function drawNotes() {
    notes.forEach((n) => {
      const nx = Math.round(n.x + Math.sin(n.t * 3) * 6);
      if (Math.floor(clock * 6 + n.k) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(nx - 3, Math.round(n.y) + 8, 2, 2);
        ctx.fillRect(nx + NOTE_W + 1, Math.round(n.y) + 14, 2, 2);
      }
      ctx.drawImage(noteArt, nx, Math.round(n.y), NOTE_W, NOTE_H);
    });
  }

  function updateGifts(dt) {
    const catchBox = catchBoxes();
    for (let i = gifts.length - 1; i >= 0; i--) {
      const g = gifts[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (overlapAny(catchBox, g.x, g.y, GIFT_W, GIFT_W)) {
        gifts.splice(i, 1);
        score += PTS.gift;
        burst(g.x + GIFT_W / 2, g.y + GIFT_W / 2, PAINT, 16, 90);
        addPopup(`PRESENTE! +${PTS.gift}`, '#ff7ce0');
        Audio8.sfx('gift');
        continue;
      }
      if (g.y > H || g.x < -30 || g.x > W + 30) gifts.splice(i, 1);
    }
  }

  // ---------- Ataques especiais ----------
  // Reflete uma posição x nas paredes (para prever onde a bola de enfeite cai)
  function reflectX(x) {
    const a = 10;
    const b = W - 10;
    const span = b - a;
    let u = (x - a) % (2 * span);
    if (u < 0) u += 2 * span;
    return a + (u <= span ? u : 2 * span - u);
  }

  function launchAttack(type) {
    const def = ATK[type];
    const sx = villain.x + SPRITE / 2;
    const sy = villain.y + SPRITE - 4;
    const sp = spd();
    if (giftTimer > 0) { addGift(sx - GIFT_W / 2, sy, 0, 70); return; }
    if (!seenAttacks[type]) {
      seenAttacks[type] = true;
      addPopup(def.name, def.color, W / 2, villain.y + SPRITE + 8);
    }
    const [w, h] = def.size;
    const a = { type, x: sx, y: sy, w, h, vx: 0, vy: 0, rot: 0, t: 0 };
    if (type === 'enfeite') {
      // Lança em arco para um ponto perto do Gio; quica uma vez e se quebra
      a.art = ornArts[Math.floor(Math.random() * ornArts.length)];
      const tx = clamp(player.x + SPRITE / 2 + (Math.random() - 0.5) * 100, 16, W - 16);
      const gy = FLOOR_Y - h / 2;
      a.vy = -60;
      const tFall = (-a.vy + Math.sqrt(a.vy * a.vy + 2 * GRAVITY * (gy - sy))) / GRAVITY;
      a.vx = (tx - sx) / tFall;
      a.landX = tx;
      a.bounced = false;
      Audio8.sfx('throw');
    } else if (type === 'neve') {
      a.art = snowArt;
      a.vy = 85 * sp;
      Audio8.sfx('throw');
    } else if (type === 'xarope') {
      a.art = syrupArt;
      a.vy = 75 * sp;
      Audio8.sfx('goo');
    } else if (type === 'esteto') {
      // Vai girando até perto do Gio e volta, como um bumerangue
      a.art = stethArt;
      a.sx = sx;
      a.sy = sy;
      a.tx = clamp(player.x + SPRITE / 2 + (Math.random() - 0.5) * 60, 16, W - 16);
      a.ty = PLAYER_Y + 22;
      a.dur = 2.8 / Math.sqrt(sp);
      Audio8.sfx('whoosh');
    }
    attacks.push(a);
  }

  // ---------- Ataques do modo infinito ----------
  const randOf = (list) => list[Math.floor(Math.random() * list.length)];
  let sideWarns = [];

  function endlessAttack() {
    const types = endlessLv === 0 ? ['enfeite', 'neve'] : ['enfeite', 'neve', 'xarope', 'esteto'];
    const unlocked = PATTERNS.slice(0, Math.min(PATTERNS.length, endlessLv + 1));
    // O padrão que acabou de entrar sai primeiro; depois, sorteio
    const fresh = unlocked[unlocked.length - 1];
    const pat = !seenAttacks[fresh.id] ? fresh : randOf(unlocked);
    seenAttacks[pat.id] = true;
    if (pat.id === 'simples') launchAttack(randOf(types));
    else if (pat.id === 'duplo') { launchAttack('enfeite'); launchAttack(randOf(['neve', 'xarope', 'enfeite'])); }
    else if (pat.id === 'onda') waveAttack();
    else sideAttack();
  }

  // Onda: uma fileira de copos caindo em zigue-zague, com uma brecha para passar
  function waveAttack() {
    const n = 7;
    const gapAt = Math.floor(Math.random() * (n - 1));
    const vy = 70 * spd();
    for (let i = 0; i < n; i++) {
      if (i === gapAt || i === gapAt + 1) continue;
      const x = 4 + i * ((W - 8 - cupArt.width) / (n - 1));
      const y = villain.y + SPRITE - 20 - (i % 2) * 14;
      if (giftTimer > 0) addGift(x, y, 0, vy); else cups.push({ x, y, vx: 0, vy, rot: 0 });
    }
    Audio8.sfx('throw');
  }

  // Lateral: um "!" pisca na borda e um copo entra de lado, na direção do Gio
  function sideAttack() {
    const left = Math.random() < 0.5;
    sideWarns.push({ left, y: 150 + Math.random() * 90, t: 0.6 });
    Audio8.sfx('warn');
  }

  function updateSideWarns(dt) {
    for (let i = sideWarns.length - 1; i >= 0; i--) {
      const w = sideWarns[i];
      w.t -= dt;
      if (w.t > 0) continue;
      sideWarns.splice(i, 1);
      const x = w.left ? -10 : W + 2;
      const dx = player.x + SPRITE / 2 - x;
      const dy = player.y + SPRITE / 2 - w.y;
      const len = Math.hypot(dx, dy) || 1;
      const v = 95 * spd();
      if (giftTimer > 0) addGift(x, w.y, (dx / len) * v, (dy / len) * v);
      else cups.push({ x, y: w.y, vx: (dx / len) * v, vy: (dy / len) * v, rot: 0 });
      Audio8.sfx('whoosh');
    }
  }

  function drawSideWarns() {
    sideWarns.forEach((w) => {
      if (Math.floor(w.t * 10) % 2) return;
      drawText('!', w.left ? 3 : W - 3, w.y - 8, '#ff3b3b', 16, w.left ? 'left' : 'right', 1, '#ffffff');
    });
  }

  function takeHit(text) {
    if (state === 'over' || state === 'dying') return true;
    lives--;
    invuln = 1.5;
    shake = 0.3;
    addPopup(text, '#ff3b3b');
    Audio8.sfx('hit');
    if (navigator.vibrate) navigator.vibrate(120);
    if (lives <= 0) {
      if (mode === 'normal') assist = Math.min(AJUDA.MAX, assist + 1); // perdeu: a ajuda sobe
      state = 'dying'; dyingT = 0; drag = null; Audio8.jingle('lose');
      return true;
    }
    return false;
  }

  function shatter(a) {
    burst(a.x, a.y, ['#ffffff', '#ffd700', a.art === ornArts[0] ? '#e8283c' : '#3a8bff'], 14, 70);
    Audio8.sfx('clink');
  }

  function updateAttacks(dt) {
    const hb = hitboxes();
    for (let i = attacks.length - 1; i >= 0; i--) {
      const a = attacks[i];
      a.t += dt;
      let gone = false;

      if (a.type === 'enfeite') {
        a.vy += GRAVITY * dt;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.x < 10 || a.x > W - 10) { a.x = clamp(a.x, 10, W - 10); a.vx = -a.vx; }
        const gy = FLOOR_Y - a.h / 2;
        if (a.y >= gy && a.vy > 0) {
          a.y = gy;
          if (!a.bounced) {
            a.bounced = true;
            a.vy = -a.vy * 0.55;
            a.landX = reflectX(a.x + a.vx * ((2 * -a.vy) / GRAVITY));
            Audio8.sfx('clink');
          } else {
            shatter(a);
            gone = true;
          }
        }
      } else if (a.type === 'neve' || a.type === 'xarope') {
        a.y += a.vy * dt;
        a.rot += dt * (a.type === 'neve' ? 5 : 0);
        if (a.y >= FLOOR_Y - a.h / 2) {
          gone = true;
          if (a.type === 'xarope') puddles.push({ x: a.x, t: 1.2 });
          else burst(a.x, FLOOR_Y - 4, ['#ffffff', '#cfe0ff'], 10, 50);
        }
      } else if (a.type === 'esteto') {
        const u = a.t / a.dur;
        const p = Math.sin(Math.PI * Math.min(u, 1));
        a.x = a.sx + (a.tx - a.sx) * p + Math.sin(2 * Math.PI * u) * 30;
        a.y = a.sy + (a.ty - a.sy) * p;
        a.rot += dt * 10;
        if (u >= 1) gone = true;
      }

      // Colisão com folga (caixa menor que o desenho)
      if (!gone && overlapAny(hb, a.x - a.w / 2 + 3, a.y - a.h / 2 + 3, a.w - 6, a.h - 6)) {
        if (a.type === 'neve') {
          slipTimer = SLIP_TIME;
          player.vx = (player.x + SPRITE / 2 < a.x ? -1 : 1) * 160;
          burst(a.x, a.y, ['#ffffff', '#cfe0ff'], 16, 70);
          addPopup('ESCORREGOU!', '#9ad8ff');
          Audio8.sfx('slip');
          gone = true;
        } else if (a.type === 'xarope') {
          slowTimer = SLOW_TIME;
          burst(a.x, a.y, ['#ff4fa3', '#ffc0e0', '#b0206a'], 16, 60);
          addPopup('ECA! GOSMA!', '#ff7ce0');
          Audio8.sfx('goo');
          gone = true;
        } else if (invuln <= 0) {
          if (a.type === 'enfeite') shatter(a);
          attacks.splice(i, 1);
          if (takeHit(a.type === 'enfeite' ? 'AI! BOLADA!' : 'AI! QUE TONTURA!')) return;
          continue;
        }
      }
      if (gone) attacks.splice(i, 1);
    }
  }

  function movePlayer(dt) {
    // Escorregando: quase sem atrito, ele passa do ponto e desliza
    if (slipTimer > 0) {
      player.vx += clamp((player.targetX - player.x) * 3, -260, 260) * dt;
      player.vx *= Math.pow(0.6, dt);
      player.x += player.vx * dt;
      wrapPlayer();
      return;
    }
    player.vx = 0;
    // Gio Noel segue o dedo só na horizontal; enjoado ou com gosma, fica lento
    const maxV = (sickTimer > 0 || slowTimer > 0 ? SPEED_SICK : SPEED_NORMAL) * dt;
    const dx = (player.targetX - player.x) * (1 - Math.pow(0.0001, dt));
    player.x += clamp(dx, -maxV, maxV);
    wrapPlayer();
  }

  // Saiu por um lado, entra pelo outro (o alvo do dedo acompanha)
  function wrapPlayer() {
    const c = player.x + SPRITE / 2;
    const shift = c < 0 ? W : c >= W ? -W : 0;
    if (!shift) return;
    player.x += shift;
    player.targetX += shift;
    if (drag) drag.px += shift;
  }

  function moveVillain(dt) {
    if (villain.windup > 0) return; // para quieto enquanto avisa o ataque
    const v = (35 + Math.min(phaseTime, 20)) * spd();
    villain.x += villain.dir * v * dt;
    if (villain.x < 4) { villain.x = 4; villain.dir = 1; }
    if (villain.x > W - SPRITE - 4) { villain.x = W - SPRITE - 4; villain.dir = -1; }
    if (Math.random() < dt * 0.4) villain.dir *= -1;
  }

  function updatePlaying(dt) {
    const P = PHASES[phase];
    phaseTime += dt;
    chargeTime += dt;
    if (mode === 'endless') {
      const lv = endlessLevel();
      if (lv > endlessLv) {
        endlessLv = lv;
        // Os textos se empilham sozinhos: o padrão novo embaixo, o nível em cima
        if (PATTERNS[lv]) addPopup(PATTERNS[lv].text, '#ff6b6b', W / 2, H / 2 - 30);
        addPopup(`NÍVEL ${lv + 1}!`, '#ffd23f', W / 2, H / 2 - 30);
        Audio8.sfx('special');
      }
      updateSideWarns(dt);
    }
    moveVillain(dt);

    // Arremessos de café
    throwTimer -= dt;
    if (throwTimer <= 0) {
      throwCup();
      if (phase === 3 && Math.random() < 0.1) setTimeout(() => state === 'playing' && throwCup(), 200);
      throwTimer = Math.max(P.throwEvery * 0.7, P.throwEvery - phaseTime * 0.01) * (0.8 + Math.random() * 0.4) * (1 + AJUDA.COPOS * ajuda());
    }

    // Comidas caem do céu
    foodTimer -= dt;
    if (foodTimer <= 0) {
      dropFood();
      foodTimer = P.foodEvery * (0.8 + Math.random() * 0.5) * (1 - AJUDA.COMIDA * ajuda());
    }

    // Ataque especial da fase: aviso "!" e depois o lançamento
    if (villain.windup > 0) {
      villain.windup -= dt;
      if (villain.windup <= 0) {
        if (mode === 'endless') {
          endlessAttack();
        } else {
          const list = PHASE_ATTACKS[phase];
          launchAttack(list[attackCount++ % list.length]);
        }
      }
    } else {
      attackTimer -= dt;
      if (attackTimer <= 0) {
        if (mode === 'endless') {
          // O aviso "!" encurta junto com o intervalo, mas nunca some
          const gap = infGap();
          villain.windup = clamp(gap, 0.3, WINDUP);
          if (gap > 0.6) Audio8.sfx('warn');
          attackTimer = gap * (0.85 + Math.random() * 0.3);
        } else {
          villain.windup = WINDUP;
          Audio8.sfx('warn');
          attackTimer = ATTACK_EVERY[phase] * (0.85 + Math.random() * 0.3);
        }
      }
    }

    // Passou do tempo da fase: a força entra sozinha, para ninguém ficar preso
    if (chargeTime > PHASE_DUR) power = Math.min(MAX_POWER, power + LATE_FILL * dt);
    if (effPower() >= MAX_POWER) { startSpecial(); return; }

    updateGifts(dt);
    updateNotes(dt);
    updateAttacks(dt);
    if (state !== 'playing') return;

    const hb = hitboxes();

    // Copos
    for (let i = cups.length - 1; i >= 0; i--) {
      const c = cups[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 6;

      if (invuln <= 0 && overlapAny(hb, c.x, c.y, cupArt.width, cupArt.height)) {
        cups.splice(i, 1);
        if (takeHit('AI! QUENTE!')) return;
        continue;
      }

      if (c.y > H || c.x < -20 || c.x > W + 20) cups.splice(i, 1);
    }

    // Comidas (área de coleta um pouco maior que a de dano)
    const catchBox = catchBoxes();
    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i];
      f.y += f.vy * dt;
      f.sway += dt * 3;
      const fx = f.x + Math.sin(f.sway) * 3;
      if (overlapAny(catchBox, fx, f.y, FOOD_W, FOOD_H)) {
        foods.splice(i, 1);
        eat({ ...f, x: fx });
        if (state !== 'playing') return;
        continue;
      }
      if (f.y > H) foods.splice(i, 1);
    }
  }

  function update(dt) {
    clock += dt;
    if (shake > 0) shake = Math.max(0, shake - dt); // decai também no menu e na tela final
    if (state === 'menu' || state === 'over') return;
    if (state === 'dying') {
      dyingT += dt;
      if (dyingT >= DYING_TIME) { state = 'over'; shake = 0; showEnd(false); return; }
      dt *= DYING_SLOW; // câmera lenta: partículas e avisos andam devagar
    }
    totalTime += dt;
    if (state !== 'dying') movePlayer(dt);

    if (state === 'intro') {
      villain.y = Math.min(VILLAIN_Y, villain.y + 60 * dt);
      introTimer -= dt;
      if (introTimer <= 0) state = 'playing';
    } else if (state === 'playing') {
      updatePlaying(dt);
    } else if (state === 'special') {
      updateSpecial(dt);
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

    updateZe(dt);
    updateIrma(dt);
    updatePaint(dt);
    if (giftTimer > 0 && state === 'playing') giftTimer -= dt;

    if (invuln > 0) invuln -= dt;
    if (goldTimer > 0) goldTimer -= dt;
    if (sickTimer > 0) sickTimer -= dt;
    if (slipTimer > 0) slipTimer -= dt;
    if (slowTimer > 0) slowTimer -= dt;
    puddles.forEach((pd) => { pd.t -= dt; });
    puddles = puddles.filter((pd) => pd.t > 0);
    // Cristais de gelo (escorregando) e gotas de gosma (lento)
    if (slipTimer > 0 && Math.random() < dt * 14) {
      particles.push({ x: player.x + 8 + Math.random() * 32, y: FLOOR_Y - 2, vx: -player.vx * 0.2, vy: -20, t: 0.4, c: '#cfe0ff', s: 2, noGrav: true });
    }
    if (slowTimer > 0 && Math.random() < dt * 10) {
      particles.push({ x: player.x + 10 + Math.random() * 28, y: player.y + 20 + Math.random() * 20, vx: 0, vy: 25, t: 0.6, c: '#ff4fa3', s: 2, noGrav: true });
    }

    particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.noGrav) p.vy += 160 * dt;
      p.t -= dt;
    });
    particles = particles.filter((p) => p.t > 0);
    popups.forEach((p) => { p.t -= dt; p.y -= 16 * dt; });
    popups = popups.filter((p) => p.t > 0);
  }

  function updateScenery(dt) {
    snow.forEach((f) => {
      f.y += f.v * dt;
      f.d += dt * 2;
      if (f.y > H) { f.y = -2; f.x = Math.random() * W; }
    });
    windowSnow.forEach((f) => {
      f.y += f.v * dt;
      if (f.y > 50) { f.y = 0; f.x = Math.random() * 50; }
    });
    if (phase === 2) {
      if (Math.random() < dt * 4) smoke.push({ x: 180 + Math.random() * 8, y: 296, t: 2.5, s: 3 });
    }
    smoke.forEach((s) => { s.y -= 14 * dt; s.x -= 6 * dt; s.t -= dt; s.s += dt * 2; });
    for (let i = smoke.length - 1; i >= 0; i--) if (smoke[i].t <= 0 || phase !== 2) smoke.splice(i, 1);
  }

  // ---------- Desenho ----------
  // Texto em fonte pixel (Jersey 10): cada pixel da fonte cai num pixel do jogo.
  // O desenho é "binarizado" (sem borrado) e guardado em cache.
  const FONT = '"Jersey 10", monospace';
  const textCache = new Map();
  let fontReady = false;
  if (document.fonts) {
    document.fonts.load(`20px ${FONT}`).then(() => { fontReady = true; textCache.clear(); }).catch(() => { fontReady = true; });
  } else {
    fontReady = true;
  }

  // size em px lógicos (8 = texto normal); outline = contorno em px lógicos
  function textSprite(text, color, size, outline = 0, outlineColor = '#000') {
    const key = `${text}|${color}|${size}|${outline}|${outlineColor}`;
    const cached = textCache.get(key);
    if (cached) return cached;
    const px = Math.round(size * RES * 1.25);
    const pad = (outline + 1) * RES;
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = `${px}px ${FONT}`;
    c.width = Math.ceil(g.measureText(text).width) + pad * 2;
    c.height = Math.ceil(px * 1.1) + pad * 2;
    g.font = `${px}px ${FONT}`;
    g.textBaseline = 'top';
    const o = outline * RES;
    if (o > 0) {
      g.fillStyle = outlineColor;
      for (let dy = -o; dy <= o; dy += RES) for (let dx = -o; dx <= o; dx += RES) g.fillText(text, pad + dx, pad + dy);
    } else {
      g.fillStyle = '#000'; // sombrinha de 1 px
      g.fillText(text, pad + RES, pad + RES);
    }
    g.fillStyle = color;
    g.fillText(text, pad, pad);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0;
    g.putImageData(d, 0, 0);
    const sp = { c, w: c.width / RES, h: c.height / RES, pad: pad / RES };
    if (fontReady) {
      if (textCache.size > 400) textCache.clear();
      textCache.set(key, sp);
    }
    return sp;
  }

  function drawText(text, x, y, color, size = 8, align = 'left', outline = 0, outlineColor = '#000') {
    const sp = textSprite(text, color, size, outline, outlineColor);
    let tx = x - sp.pad;
    if (align === 'center') tx = x - sp.w / 2;
    else if (align === 'right') tx = x - sp.w + sp.pad;
    ctx.drawImage(sp.c, Math.round(tx * RES) / RES, Math.round((y - sp.pad) * RES) / RES, sp.w, sp.h);
  }

  function drawHeart(x, y, full) {
    const rows = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
    ctx.fillStyle = full ? '#ff3b3b' : '#444a6e';
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'x') ctx.fillRect(x + i, y + j, 1, 1); }));
  }

  function drawScenery() {
    const sc = endlessScene();
    if (sc && sc.draw) { sc.draw(); return; }
    ctx.drawImage(BACKGROUNDS[phase], 0, 0);
    if (phase === 1) {
      ctx.fillStyle = '#ffffff';
      windowSnow.forEach((f) => ctx.fillRect(Math.round(144 + f.x), Math.round(100 + f.y), 1, 1));
      const colors = ['#ff3b3b', '#ffd700', '#3a9bff', '#ff7ce0'];
      ornaments.forEach((o) => {
        const on = Math.floor(clock * 3 + o.k) % 3 !== 0;
        ctx.fillStyle = on ? colors[o.k % colors.length] : '#0e2e16';
        ctx.fillRect(o.x, o.y, 3, 3);
      });
    } else if (phase === 2) {
      ctx.fillStyle = 'rgba(200, 200, 215, 0.6)';
      smoke.forEach((s) => ctx.fillRect(Math.round(s.x), Math.round(s.y), Math.round(s.s), Math.round(s.s)));
      ctx.fillStyle = '#ffffff';
      snow.forEach((f) => ctx.fillRect(Math.round(f.x + Math.sin(f.d) * 2), Math.round(f.y), f.s, f.s));
    } else if (phase === 3) {
      // Luzinha da máquina de café piscando
      ctx.fillStyle = Math.floor(clock * 2) % 2 ? '#ff3b3b' : '#5e1a12';
      ctx.fillRect(196, 288, 3, 3);
    }
  }

  function drawFood(f) {
    const def = FOOD[f.type];
    const x = Math.round(f.x + Math.sin(f.sway) * 3);
    const y = Math.round(f.y);
    const blink = Math.floor(clock * 6 + f.sway) % 2 === 0;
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

  function drawGift(g) {
    const x = Math.round(g.x);
    const y = Math.round(g.y);
    if (Math.floor(clock * 6 + g.k) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y + 6, 2, 2);
      ctx.fillRect(x + GIFT_W + 1, y + 12, 2, 2);
    }
    ctx.drawImage(g.art, x, y, GIFT_W, GIFT_W);
  }

  function drawPaint() {
    blobs.forEach((b) => {
      const t = b.t / b.dur;
      const x = b.sx + (b.tx - b.sx) * t;
      const y = b.sy + (b.ty - b.sy) * t - Math.sin(t * Math.PI) * 30;
      ctx.fillStyle = b.c;
      ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    });
    const fade = giftTimer < 1 ? Math.max(0, giftTimer) : 1;
    ctx.globalAlpha = fade;
    splats.forEach((sp) => {
      ctx.fillStyle = sp.c;
      const r = Math.round(sp.r);
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(r * r - dy * dy));
        ctx.fillRect(Math.round(sp.x) - w, Math.round(sp.y) + dy, w * 2 + 1, 1);
      }
      ctx.fillRect(Math.round(sp.x) - 1, Math.round(sp.y), 2, Math.round(r + sp.drip));
      sp.dots.forEach(([dx, dy]) => ctx.fillRect(Math.round(clamp(sp.x + dx, 0, W - 2)), Math.round(sp.y + dy), 2, 2));
    });
    ctx.globalAlpha = 1;
    // Moldura arco-íris enquanto durar a mágica
    if (giftTimer > 0) {
      ctx.fillStyle = PAINT[Math.floor(clock * 10) % PAINT.length];
      ctx.fillRect(0, 29, W, 2);
      ctx.fillRect(0, 29, 2, H - 29);
      ctx.fillRect(W - 2, 29, 2, H - 29);
      ctx.fillRect(0, H - 2, W, 2);
    }
  }

  function drawShadow(x, w) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(Math.round(x - w / 2), FLOOR_Y - 4, Math.round(w), 4);
    ctx.fillRect(Math.round(x - w / 2 + 2), FLOOR_Y - 5, Math.round(w - 4), 6);
    ctx.fillStyle = Math.floor(clock * 8) % 2 ? '#ff3b3b' : '#ffffff'; // contorno que pisca
    ctx.fillRect(Math.round(x - w / 2) - 1, FLOOR_Y, Math.round(w) + 2, 1);
  }

  // Setinha vermelha piscando: "vai cair aqui"
  function drawWarn(x) {
    ctx.fillStyle = Math.floor(clock * 8) % 2 ? '#ffffff' : '#ff3b3b';
    const y = FLOOR_Y - 16;
    ctx.fillRect(Math.round(x) - 3, y, 7, 2);
    ctx.fillRect(Math.round(x) - 2, y + 2, 5, 2);
    ctx.fillRect(Math.round(x) - 1, y + 4, 3, 2);
  }

  function drawAttackShadows() {
    puddles.forEach((pd) => {
      ctx.globalAlpha = Math.min(1, pd.t * 2);
      ctx.fillStyle = '#ff4fa3';
      ctx.fillRect(Math.round(pd.x) - 10, FLOOR_Y - 3, 20, 3);
      ctx.fillRect(Math.round(pd.x) - 6, FLOOR_Y - 4, 12, 5);
      ctx.globalAlpha = 1;
    });
    attacks.forEach((a) => {
      if (a.type === 'enfeite') drawShadow(a.landX, 16);
      else if (a.type === 'neve' || a.type === 'xarope') drawShadow(a.x, 8 + 12 * clamp((a.y - VILLAIN_Y) / (FLOOR_Y - VILLAIN_Y), 0, 1));
      else if (a.type === 'esteto' && a.t < a.dur / 2) drawShadow(a.tx, 18);
    });
  }

  function drawAttacks() {
    attacks.forEach((a) => {
      ctx.save();
      ctx.translate(Math.round(a.x), Math.round(a.y));
      if (a.rot) ctx.rotate(Math.round(a.rot / (Math.PI / 2)) * (Math.PI / 2));
      ctx.drawImage(a.art, -a.w / 2, -a.h / 2, a.w, a.h);
      ctx.restore();
      if (a.type === 'xarope') {
        // Rastro de gosma
        ctx.fillStyle = '#ff4fa3';
        ctx.fillRect(Math.round(a.x) - 1, Math.round(a.y - a.h / 2) - 6, 2, 3);
        ctx.fillRect(Math.round(a.x), Math.round(a.y - a.h / 2) - 12, 2, 3);
      }
    });
    attacks.forEach((a) => {
      if (a.type === 'enfeite') drawWarn(a.landX);
      else if (a.type === 'neve' || a.type === 'xarope') drawWarn(a.x);
      else if (a.type === 'esteto' && a.t < a.dur / 2) drawWarn(a.tx);
    });
  }

  // Linha grossa feita de quadradinhos (visual pixelado)
  function pixelLine(x0, y0, x1, y1, t, color) {
    ctx.fillStyle = color;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      ctx.fillRect(Math.round(x - t / 2), Math.round(y - t / 2), t, t);
    }
  }

  function drawBeam() {
    if (!beamPts || specialT < BEAM_START || specialT >= BEAM_END) return;
    const grow = clamp((specialT - BEAM_START) / 0.15, 0, 1);
    const last = beamPts.length - 1;
    const upto = grow * last;
    const layers = [[11, Math.floor(clock * 20) % 2 ? '#7a1030' : '#5a0820'], [6, '#ffd700'], [2, '#ffffff']];
    let tip = beamPts[0];
    layers.forEach(([t, col]) => {
      for (let i = 0; i < last && i < upto; i++) {
        const a = beamPts[i];
        const b = beamPts[i + 1];
        const f = Math.min(1, upto - i);
        const bx = a.x + (b.x - a.x) * f;
        const by = a.y + (b.y - a.y) * f;
        pixelLine(a.x, a.y, bx, by, t, col);
        tip = { x: bx, y: by };
      }
    });
    // Engrenagem na ponta do raio
    paintGear(clock * 6);
    const gs = GEAR * 2;
    ctx.drawImage(gearCanvas, Math.round(tip.x - gs / 2), Math.round(tip.y - gs / 2), gs, gs);
  }

  function drawPowerBar() {
    const cap = state === 'playing' || state === 'special' ? powerCap() : 0;
    const eff = Math.min(power, cap);
    const full = eff >= MAX_POWER;
    const bx = 48, by = 16, bw = W - bx - 26, bh = 10;
    drawText('FORÇA', 4, by - 2, full ? '#ffd700' : '#ffffff', 12);
    ctx.fillStyle = '#fff';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#000';
    ctx.fillRect(bx, by, bw, bh);
    // Parte que ainda não abriu (abre com o tempo da fase), com a força guardada
    const cw = Math.round((bw * cap) / MAX_POWER);
    ctx.fillStyle = '#2a2d45';
    for (let x = bx + cw; x < bx + bw; x += 4) ctx.fillRect(x, by, 2, bh);
    if (power > cap) {
      ctx.fillStyle = '#806010';
      ctx.fillRect(bx + cw, by + bh - 3, Math.round((bw * (power - cap)) / MAX_POWER), 3);
    }
    const fw = Math.round((bw * eff) / MAX_POWER);
    const flash = full && Math.floor(clock * 8) % 2 === 0;
    ctx.fillStyle = flash ? '#fff3a0' : '#ffb300';
    ctx.fillRect(bx, by, fw, bh);
    ctx.fillStyle = flash ? '#ffffff' : '#ffd700';
    ctx.fillRect(bx, by, fw, 3);
    if (full) drawText('ESPECIAL!', bx + bw / 2, by + 1, flash ? '#c0182b' : '#000', 8, 'center');
  }

  function drawWasted() {
    const t = dyingT;
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.45, t * 1.2)})`;
    ctx.fillRect(0, 0, W, H);
    const BAND_H = 52;
    const y = Math.round(H / 2 - BAND_H / 2);
    const slide = Math.min(1, t / 0.35);
    const w = Math.round(W * (1 - Math.pow(1 - slide, 3))); // faixa abre do centro
    ctx.fillStyle = 'rgba(8, 4, 10, 0.88)';
    ctx.fillRect(Math.round((W - w) / 2), y, w, BAND_H);
    ctx.fillStyle = '#c0182b';
    ctx.fillRect(Math.round((W - w) / 2), y, w, 2);
    ctx.fillRect(Math.round((W - w) / 2), y + BAND_H - 2, w, 2);
    if (t > 0.3) {
      const pop = t < 0.45 ? 1.25 : 1; // "pop" rápido ao aparecer
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(pop, pop);
      drawText('SE FERROU', 0, -12, '#ff3b3b', 26, 'center', 1, '#3a0610');
      ctx.restore();
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));

    if (state === 'menu') drawCover(); else drawScenery();

    if (state !== 'menu') {
      // Vilão (pisca em branco quando é atingido pelo raio)
      const hit = state === 'special' && specialT >= BEAM_START && Math.floor(clock * 16) % 2 === 0;
      const vx = Math.round(villain.x + (state === 'special' && specialT >= BEAM_START ? (Math.random() - 0.5) * 4 : 0));
      ctx.drawImage(hit ? vilaoWhite : img.vilao, vx, Math.round(villain.y), SPRITE, SPRITE);

      // Aviso de ataque: balão "!" ao lado do vilão
      if (villain.windup > 0) {
        const on = Math.floor(clock * 10) % 2 === 0;
        const bx = Math.round(villain.x + SPRITE - 4);
        const by = Math.round(villain.y + 2);
        ctx.fillStyle = on ? '#ffffff' : '#ff3b3b';
        ctx.fillRect(bx, by, 12, 14);
        ctx.fillStyle = on ? '#ff3b3b' : '#ffffff';
        ctx.fillRect(bx + 5, by + 2, 3, 7);
        ctx.fillRect(bx + 5, by + 10, 3, 2);
      }

      drawAttackShadows();
      foods.forEach(drawFood);
      gifts.forEach(drawGift);

      drawIrma();
      drawNotes();

      // Zé Duende (balança enquanto pinta)
      if (ze) {
        const bob = ze.t > ZE_IN && ze.t < ZE_OUT ? Math.round(Math.sin(clock * 18) * 2) : 0;
        ctx.drawImage(img.ze, Math.round(zeX()), Math.round(ze.y) + bob, SPRITE, SPRITE);
      }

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
      if (!blink && (lives > 0 || state === 'dying')) {
        let sprite = img.gio;
        if (sickTimer > 0) sprite = gioGreen;
        else if (slowTimer > 0) sprite = gioPink;
        else if (slipTimer > 0) sprite = gioIce;
        else if (state === 'special' && specialT < BEAM_START) sprite = Math.floor(clock * 12) % 2 ? gioGold : img.gio;
        else if (goldTimer > 0 && Math.floor(goldTimer * 12) % 2 === 0) sprite = gioGold;
        let wob = sickTimer > 0 ? Math.round(Math.sin(clock * 14)) : 0;
        if (slipTimer > 0) wob = Math.round(Math.sin(clock * 22) * 2);
        playerXs().forEach((x) => ctx.drawImage(sprite, Math.round(x) + wob, Math.round(player.y), SPRITE, SPRITE));
      }

      drawAttacks();
      drawSideWarns();

      if (state === 'special') drawBeam();

      particles.forEach((p) => {
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      });

      drawPaint();

      popups.forEach((p) => drawText(p.text, Math.round(clamp(p.x, 72, W - 72)), Math.round(p.y), p.color, 12, 'center'));

      // Morreu: escurece e uma faixa desliza pelo meio com "SE FERROU"
      if (state === 'dying') drawWasted();

      // Aviso grande no início do golpe
      if (state === 'special' && specialT < BEAM_START && Math.floor(specialT * 8) % 2 === 0) {
        drawText('ESPECIAL!', W / 2, H / 2 - 24, '#ffd700', 24, 'center', 1, '#7a1030');
      }

      // Abertura da fase
      if (state === 'intro') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(0, H / 2 - 34, W, 66);
        ctx.fillStyle = '#c0182b';
        ctx.fillRect(0, H / 2 - 34, W, 2);
        ctx.fillRect(0, H / 2 + 30, W, 2);
        const first = phaseTime === 0;
        drawText(mode === 'endless' ? 'MODO INFINITO' : `FASE ${phase}`, W / 2, H / 2 - 32, '#ffd700', 20, 'center');
        drawText(mode === 'endless' && !first ? 'O VILÃO VOLTOU!' : PHASES[phase].name, W / 2, H / 2 - 4, '#ffffff', 12, 'center');
        drawText(first && phase === 1 ? 'Arraste o dedo para andar' : 'Prepare-se!', W / 2, H / 2 + 12, '#9ad8ff', 12, 'center');
      }
    }
    ctx.restore();

    // HUD (faixa escura para os itens não confundirem a leitura)
    if (state !== 'menu') {
      ctx.fillStyle = 'rgba(11, 15, 42, 0.85)';
      ctx.fillRect(0, 0, W, 29);
      for (let i = 0; i < 5; i++) drawHeart(4 + i * 9, 4, i < lives);
      if (lives > 5) drawText(`x${lives}`, 50, 1, '#ff6b6b', 10); // vidas altas no CONFIG (testes)
      if (giftTimer > 0) drawText(`PRESENTES ${Math.ceil(giftTimer)}`, 98, 1, PAINT[Math.floor(clock * 8) % PAINT.length], 12, 'center');
      else drawText(mode === 'endless' ? 'INFINITO' : `FASE ${phase}`, 98, 1, '#ffd23f', 12, 'center');
      if (mode === 'endless') drawText(`NÍVEL ${endlessLv + 1}`, 4, 31, '#ffd23f', 10, 'left', 1, '#0b0f2a'); // no canto, abaixo do HUD
      drawText(String(score), W - 28, 1, '#7cff6b', 12, 'right');
      drawPowerBar();
    }
  }

  // ---------- Loop ----------
  function loop(t) {
    const dt = Math.min((t - lastTime) / 1000 || 0, 0.05);
    lastTime = t;
    if (Cutscenes.ativa) {
      Cutscenes.tick(ctx, dt);
    } else {
      updateScenery(dt);
      update(dt);
      draw();
    }
    requestAnimationFrame(loop);
  }

  resetGame();
  state = 'menu';
  requestAnimationFrame(loop);

  // Teste: ?cena=abertura&t=4.5 abre a cena parada nesse ponto; sem t, a cena passa inteira
  const teste = new URLSearchParams(location.search);
  if (['abertura', 'final', 'creditos', 'secreta'].includes(teste.get('cena'))) {
    window.addEventListener('load', () => {
      Cutscenes.init(img);
      startScreen.classList.add('hidden');
      Cutscenes.play([teste.get('cena')], showCover, parseFloat(teste.get('t')) || 0, teste.has('t'));
    });
  }

  // PWA: guarda os arquivos para abrir rápido e funcionar sem internet
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* segue sem cache offline */ });
  }
})();
