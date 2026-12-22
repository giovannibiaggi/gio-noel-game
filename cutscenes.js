// Cutscenes do Gio Noel: abertura, final (com créditos) e cena secreta.
// Teatrinho 8 bits: corpos desenhados em código, cabeças tiradas dos sprites do jogo.
// Cada cena é função do tempo: dado um t, o quadro é sempre o mesmo.

// Falas finais: não reescrever. quem: gio | doutor
const FALAS = {
  cafe: { quem: 'doutor', texto: ['Natal?', 'Só depois do meu café.'] },
  saco: { quem: 'gio', texto: ['Esse saco não é seu!'] },
  laEle: { quem: 'gio', texto: ['(Lá ele)'], aparte: true },
  vamo: { quem: 'gio', texto: ['Vamo nessa!'] },
  guri: { quem: 'doutor', texto: ['Eu só queria ser', 'um bom guri.'] },
  presente: { quem: 'gio', texto: ['Nunca é tarde para', 'resgatar seu presente.'] },
};
const LETREIROS = { natal: 'FELIZ NATAL!', ameaca: 'ISSO NÃO ACABOU.', liberado: 'MODO INFINITO LIBERADO!' };

// Créditos: [cargo, nomes]. Sobem cada vez mais rápido.
const CREDITOS = [
  ['História e roteiro', 'Giovanni e Claudinho de Sá'],
  ['Código', 'Giovanni e Claudinho de Sá'],
  ['Direção', 'Giovanni e Claudinho de Sá'],
  ['Edição e montagem', 'Giovanni e Claudinho de Sá'],
  ['Desenhos e animação', 'Giovanni e Claudinho de Sá'],
  ['Música e efeitos', 'Giovanni e Claudinho de Sá'],
  ['Voz do Gio Noel', 'Giovanni'],
  ['Pudim', 'Giovanni e Claudinho de Sá'],
  ['Quem fez o resto', 'Giovanni e Claudinho de Sá'],
];
// Elenco: [nome, personagem, gracinha desenhada ao lado]
const ELENCO = [
  ['Gio Noel', 'gio', 'pudim'],
  ['Zé (duende pintor)', 'ze', 'pinta'],
  ['A duende pianista', 'irma', 'nota'],
  ['Doutor Varicocele', 'doutor', 'gorro'],
];

const Cutscenes = (() => {
  'use strict';

  const W = 216;
  const H = 384;
  const RES = 2;
  const INK = '#22131a';
  const GROUND = 340; // pés no plano aberto (acima da faixa preta de baixo)
  const BAR = 28;

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const EASE = {
    lin: (x) => x,
    in: (x) => x * x,
    out: (x) => 1 - (1 - x) * (1 - x),
    out3: (x) => 1 - (1 - x) ** 3,
    io: (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)),
    back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, // passa do ponto e volta
    step: (x) => (x < 1 ? 0 : 1),
  };
  const ease = (name, x) => EASE[name](clamp(x));

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    return [c, g];
  }
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

  // Trilha de valores no tempo: [[t, valor, curva], ...]. Números interpolam; textos trocam na hora.
  function track(keys, t) {
    if (!Array.isArray(keys) || !Array.isArray(keys[0])) return keys;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e = 'io'] = keys[i];
      if (t < t1) {
        const [t0, v0] = keys[i - 1];
        if (typeof v0 !== 'number' || typeof v1 !== 'number') return v0;
        return v0 + (v1 - v0) * ease(e, (t - t0) / (t1 - t0));
      }
    }
    return keys[keys.length - 1][1];
  }

  // Pulo com amassar e esticar: altura, e a deformação (+ amassa, - estica)
  function hop(t, t0, h = 8, d = 0.38) {
    const p = (t - t0) / d;
    if (p < -0.25 || p > 1.3) return { y: 0, sq: 0 };
    if (p < 0) return { y: 0, sq: Math.round(Math.sin((p + 0.25) / 0.25 * Math.PI) * 2) }; // antecipa
    if (p <= 1) return { y: Math.sin(p * Math.PI) * h, sq: p < 0.5 ? -1 : 0 };
    return { y: 0, sq: Math.round(Math.sin((p - 1) / 0.3 * Math.PI) * 3) }; // pousa
  }

  // Piscadas irregulares, diferentes para cada personagem
  function blinking(t, seed) {
    let at = hash(seed) * 2;
    while (at < t + 0.2) {
      if (t >= at && t < at + 0.12) return true;
      at += 1.6 + hash(seed + at) * 2.6;
    }
    return false;
  }

  // ---------- Texto (fonte pixel, recortada em alfa como no jogo) ----------
  const FONT = '"Jersey 10", monospace';
  const textCache = new Map();
  let fontReady = false;
  function textSprite(str, color, size, outline, outlineColor) {
    const key = `${str}|${color}|${size}|${outline}|${outlineColor}`;
    if (textCache.has(key)) return textCache.get(key);
    const px = Math.round(size * RES * 1.25);
    const pad = (outline + 1) * RES;
    const [c, g] = mk(1, 1);
    g.font = `${px}px ${FONT}`;
    c.width = Math.max(1, Math.ceil(g.measureText(str).width) + pad * 2);
    c.height = Math.ceil(px * 1.1) + pad * 2;
    g.font = `${px}px ${FONT}`;
    g.textBaseline = 'top';
    const o = outline * RES;
    g.fillStyle = outlineColor;
    if (o > 0) for (let dy = -o; dy <= o; dy += RES) for (let dx = -o; dx <= o; dx += RES) g.fillText(str, pad + dx, pad + dy);
    g.fillStyle = color;
    g.fillText(str, pad, pad);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0;
    g.putImageData(d, 0, 0);
    const sp = { c, w: c.width / RES, h: c.height / RES, pad: pad / RES };
    if (fontReady) textCache.set(key, sp);
    return sp;
  }
  function txt(ctx, str, x, y, color, size = 12, align = 'left', outline = 0, outlineColor = INK) {
    if (!str) return 0;
    const sp = textSprite(str, color, size, outline, outlineColor);
    let tx = x - sp.pad;
    if (align === 'center') tx = x - sp.w / 2;
    else if (align === 'right') tx = x - sp.w + sp.pad;
    ctx.drawImage(sp.c, Math.round(tx * RES) / RES, Math.round((y - sp.pad) * RES) / RES, sp.w, sp.h);
    return sp.w - sp.pad * 2;
  }

  // ---------- Cabeças: recorte dos sprites + expressões ----------
  // Coordenadas nos sprites 48x48. A cabeça fica num quadro 56x56 com folga em cima (HX, HY).
  const HX = 4;
  const HY = 8;
  const HEAD = 56;
  const FACE = {
    gio: {
      skin: '#f0c4aa', shade: '#d9a58d', ink: '#3d3a3a', white: '#f4efe6', lash: '#3a251c', lip: '#b8685f',
      keep: (x, y) => y <= 35 && x >= 9 && x <= 39,
      eyes: [[17, 24], [29, 24]], eyeW: 3, eyeH: 2, eyeKind: 'small', eyeErase: [[16, 23, 5, 4], [28, 23, 5, 4]],
      browCol: ['#3a251c'], brows: [[15, 19, 6, 3], [27, 19, 7, 3]], inner: [20, 28],
      lipCols: ['#b8685f', '#d98c80'], mouthBox: [19, 30, 11, 4], mouth: [24, 32], cheeks: [[13, 28], [32, 28]],
    },
    doutor: {
      skin: '#e8b594', shade: '#d39d82', ink: '#17121a', white: '#f7f3ea', lash: '#17121a', lip: '#a85a52',
      keep: (x, y, r, g, b) => y <= 35 && x >= 11 && x <= 37 && !(r > 200 && g > 200 && b > 190 && x > 33),
      eyes: [[18, 21], [28, 21]], eyeW: 3, eyeH: 1, eyeKind: 'lid', eyeErase: [[18, 20, 5, 3], [28, 20, 5, 3]],
      browCol: ['#2b1c17'], brows: [[16, 17, 7, 3], [26, 17, 8, 3]], inner: [22, 26],
      lipCols: ['#a85a52'], mouthBox: [18, 28, 14, 3], mouthFill: '#d39d82', mouth: [24, 30], cheeks: [[15, 25], [31, 25]],
    },
    ze: {
      skin: '#f0c4aa', shade: '#d9a58d', ink: '#2b1a14', white: '#f7f3ea', lash: '#4a362b', lip: '#c06f68',
      keep: (x, y, r, g, b) => {
        if (y > 36) return false;
        const brush = ['e2433b', 'e8d3a8', 'b9c1cc', 'c08a4a'].includes(hex(r, g, b));
        if (brush && x >= 33) return false;
        if (x >= 39 && y >= 21) return false;
        if (hex(r, g, b) === '2a1a1a' && x >= 33 && y >= 29) return false;
        return true;
      },
      eyes: [[16, 24], [28, 24]], eyeW: 5, eyeH: 3, eyeKind: 'big', eyeErase: [[16, 23, 5, 4], [28, 23, 5, 4]],
      browCol: ['#7a5a48'], brows: [[16, 20, 5, 2], [28, 20, 5, 2]], inner: [20, 28],
      lipCols: ['#c06f68'], mouthBox: [19, 30, 10, 3], mouth: [24, 32], cheeks: [[15, 29], [31, 29]],
    },
    irma: {
      skin: '#f5ccb0', shade: '#dca890', ink: '#2e252c', white: '#ffffff', lash: '#2e252c', lip: '#c1695f',
      keep: (x, y, r, g, b) => y <= 36 && hex(r, g, b) !== '233050',
      eyes: [[17, 23], [27, 23]], eyeW: 5, eyeH: 4, eyeKind: 'big', eyeErase: [[17, 23, 5, 4], [27, 23, 5, 4]],
      browCol: ['#5d3d28'], brows: [[17, 20, 5, 2], [27, 20, 5, 2]], inner: [21, 27],
      lipCols: ['#c1695f'], mouthBox: [20, 29, 9, 3], mouth: [24, 31], cheeks: [[16, 29], [30, 29]],
    },
  };
  function hex(r, g, b) { return [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''); }

  // Expressões: olhos, sobrancelhas e boca (mais extras)
  const EXPR = {
    neutro: {},
    feliz: { eyes: 'happy', mouth: 'smile' },
    surpreso: { eyes: 'wide', brows: 'up', mouth: 'o' },
    bravo: { eyes: 'angry', brows: 'angry', mouth: 'teeth' },
    triste: { eyes: 'sad', brows: 'sad', mouth: 'frown' },
    envergonhado: { eyes: 'down', brows: 'sad', mouth: 'wavy', blush: 1 },
    enjoado: { eyes: 'sick', brows: 'sad', mouth: 'wavy', green: 1, sweat: 1 },
    orgulhoso: { eyes: 'happy', brows: 'up', mouth: 'grin' },
    ironico: { eyes: 'half', brows: 'smirk', mouth: 'smirk' },
    decidido: { brows: 'angry', mouth: 'smile' },
    serio: { eyes: 'half', brows: 'angry', mouth: 'flat', sweat: 1 },
    sonolento: { eyes: 'sleepy', brows: 'sad', mouth: 'flat' },
    enfeiticado: { eyes: 'glow', brows: 'angry', mouth: 'grin' },
    saboreia: { eyes: 'closed', brows: 'up', mouth: 'smile' },
  };

  const imgs = {};
  const base = {};
  const headCache = new Map();

  function buildBaseHeads() {
    const files = { gio: 'gio', doutor: 'vilao', ze: 'ze', irma: 'irma' };
    Object.entries(files).forEach(([k, f]) => {
      const F = FACE[k];
      const [c, g] = mk(HEAD, HEAD);
      g.drawImage(imgs[f], HX, HY);
      const d = g.getImageData(0, 0, HEAD, HEAD);
      const a = d.data;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const i = ((y + HY) * HEAD + x + HX) * 4;
          if (a[i + 3] < 128) { a[i + 3] = 0; continue; }
          if (!F.keep(x, y, a[i], a[i + 1], a[i + 2])) a[i + 3] = 0;
        }
      }
      // Brilho do olho da irmã virou transparente no sprite: devolve o branco
      if (k === 'irma') [[19, 24], [29, 24]].forEach(([x, y]) => { const i = ((y + HY) * HEAD + x + HX) * 4; a[i] = a[i + 1] = a[i + 2] = a[i + 3] = 255; });
      g.putImageData(d, 0, 0);
      base[k] = c;
    });
  }

  // Pixel do rosto, em coordenadas do sprite
  function P(g, x, y, c, w = 1, h = 1) { R(g, x + HX, y + HY, w, h, c); }
  function recolor(g, box, cols, to) {
    const [bx, by, bw, bh] = box;
    const d = g.getImageData(bx + HX, by + HY, bw, bh);
    const want = cols.map((c) => c.slice(1));
    const [tr, tg, tb] = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
    for (let i = 0; i < d.data.length; i += 4) {
      if (d.data[i + 3] && want.includes(hex(d.data[i], d.data[i + 1], d.data[i + 2]))) { d.data[i] = tr; d.data[i + 1] = tg; d.data[i + 2] = tb; }
    }
    g.putImageData(d, bx + HX, by + HY);
  }
  function browPixels(g, F, side) {
    const [bx, by, bw, bh] = F.brows[side];
    const d = g.getImageData(bx + HX, by + HY, bw, bh).data;
    const want = F.browCol.map((c) => c.slice(1));
    const out = [];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = (y * bw + x) * 4;
      if (d[i + 3] && want.includes(hex(d[i], d[i + 1], d[i + 2]))) out.push([bx + x, by + y]);
    }
    return out;
  }

  function drawEye(g, F, side, kind, look, k) {
    const [x, y] = F.eyes[side];
    const w = F.eyeW;
    const h = F.eyeH;
    const inner = side === 0 ? 1 : -1; // direção do nariz
    const ink = F.ink;
    if (kind === 'open' && !look) return;
    const [ex, ey, ew, eh] = F.eyeErase[side];
    P(g, ex, ey, F.skin, ew, eh);
    const lx = look === 'L' ? -1 : look === 'R' ? 1 : 0;
    const ly = look === 'D' ? 1 : look === 'U' ? -1 : 0;
    const cx = x + Math.floor(w / 2);
    if (kind === 'closed' || kind === 'blink') {
      P(g, x, y + h - 1, F.lash, w, 1);
      if (w > 3) { P(g, x - 1 * (side ? -1 : 1) + (side ? w : -1), y + h - 2, F.lash); }
      return;
    }
    if (kind === 'happy') {
      P(g, x, y + h - 1, F.lash); P(g, x + w - 1, y + h - 1, F.lash);
      P(g, x + 1, y + h - 2, F.lash, Math.max(1, w - 2), 1);
      if (h > 2) P(g, x + 1, y + h - 3, F.lash, Math.max(1, w - 2), 1);
      return;
    }
    if (kind === 'sleepy') {
      P(g, x, y + h - 1, F.lash, w, 1);
      P(g, x + 1, y + h - 1, F.ink, Math.max(1, w - 2), 1);
      return;
    }
    if (kind === 'sick') { // olho em espiral simplificada: "@"
      P(g, x, y - 1 + Math.floor(h / 2), F.lash, w, 1);
      P(g, cx, y - 1, F.lash, 1, Math.max(2, h + 1));
      return;
    }
    if (kind === 'glow') {
      P(g, x - 1, y - 1, '#7a1f2b', w + 2, h + 2);
      P(g, x, y - (h < 2 ? 1 : 0), '#ffe14a', w, Math.max(2, h));
      P(g, cx, y - (h < 2 ? 1 : 0), '#ffffff', 1, Math.max(2, h) - 1);
      return;
    }
    if (F.eyeKind === 'big') {
      // olho grande escuro com brilho
      const hh = kind === 'half' || kind === 'down' || kind === 'sad' ? Math.ceil(h / 2) + 0 : h;
      const top = y + (h - hh) + (kind === 'wide' ? -1 : 0);
      const ww = kind === 'wide' ? w + 0 : w;
      const H2 = kind === 'wide' ? hh + 1 : hh;
      P(g, x, top, ink, ww, H2);
      P(g, x + 1 + lx + (lx < 0 ? 1 : 0), top + (ly > 0 ? 1 : 0), F.white, 1, 1);
      if (kind === 'wide') P(g, x + 2 + lx, top + 1, F.white, 1, 1);
      if (kind === 'half' || kind === 'down' || kind === 'sad' || kind === 'angry') {
        // pálpebra
        const lid = top - 1;
        if (kind === 'angry') { P(g, x, lid, F.lash, w, 1); P(g, side ? x : x + w - 2, lid + 1, F.lash, 2, 1); }
        else if (kind === 'sad') { P(g, x, lid, F.lash, w, 1); P(g, side ? x + w - 2 : x, lid + 1, F.lash, 2, 1); }
        else P(g, x, lid, F.lash, w, 1);
      }
      return;
    }
    // olhos pequenos (Gio) e de pálpebra pesada (Doutor)
    if (F.eyeKind === 'lid') {
      const wide = kind === 'wide';
      if (wide) {
        P(g, x - 1, y - 2, F.lash, w + 2, 1);
        P(g, x, y - 1, F.white, w, 2);
        P(g, cx + lx, y - 1 + (ly > 0 ? 1 : 0), ink, 1, 1);
        P(g, cx + lx, y, ink, 1, 1);
        return;
      }
      const lidY = kind === 'half' || kind === 'down' || kind === 'sad' ? y : y - 1;
      P(g, x, y, F.white, w, 1);
      P(g, cx + lx, y, '#3a2418', 1, 1);
      if (kind === 'angry') { P(g, x, lidY, F.lash, w + 2, 1); P(g, side ? x - 1 : x + w - 1, lidY + 1, F.lash, 2, 1); }
      else if (kind === 'sad') { P(g, x - 1, lidY, F.lash, w + 2, 1); P(g, side ? x + w - 1 : x - 1, lidY + 1, F.lash, 2, 1); }
      else P(g, x, lidY, F.lash, w + 2, 1);
      if (kind === 'down') { P(g, x, y, F.lash, w, 1); P(g, cx, y, '#3a2418', 1, 1); }
      return;
    }
    // Gio
    const wide = kind === 'wide';
    const top = wide ? y - 1 : y;
    const hh = wide ? h + 1 : h;
    if (kind === 'half' || kind === 'down' || kind === 'sad' || kind === 'angry') {
      P(g, x, y + 1, F.white, w, 1);
      P(g, cx + lx, y + 1, ink, 1, 1);
      if (kind === 'angry') { P(g, x, y, F.lash, w, 1); P(g, side ? x : x + w - 1, y - 1 + 0, F.skin, 1, 1); P(g, x + (side ? 0 : w - 1), y, F.lash); P(g, side ? x - 1 : x + w, y, F.lash); }
      else if (kind === 'sad') { P(g, x, y, F.lash, w, 1); P(g, side ? x + w : x - 1, y + 1, F.lash); }
      else P(g, x, y, F.lash, w, 1);
      return;
    }
    P(g, x, top - 1, F.lash, w, 1);
    P(g, x, top, F.white, w, hh);
    P(g, cx + lx, top + (ly > 0 ? 1 : 0), ink, 1, Math.min(2, hh));
    if (wide) P(g, x - 1, top, F.lash, 1, 1), P(g, x + w, top, F.lash, 1, 1);
    void inner; void k;
  }

  function drawBrows(g, F, kind) {
    if (!kind) return;
    [0, 1].forEach((side) => {
      const px = browPixels(g, F, side);
      if (!px.length) return;
      px.forEach(([x, y]) => P(g, x, y, F.skin));
      const innerX = F.inner[side];
      const xs = px.map((p) => p[0]);
      const span = Math.max(1, Math.max(...xs) - Math.min(...xs));
      px.forEach(([x, y]) => {
        const u = 1 - Math.abs(x - innerX) / span; // 1 perto do nariz
        let dy = 0;
        if (kind === 'up') dy = -2;
        else if (kind === 'angry') dy = Math.round(u * 2 - 0.6);
        else if (kind === 'sad') dy = Math.round(-u * 2);
        else if (kind === 'smirk') dy = side === 1 ? -2 : 1;
        P(g, x, y + dy, F.browCol[0]);
      });
    });
  }

  function drawMouth(g, F, kind, k) {
    if (!kind) return;
    recolor(g, F.mouthBox, F.lipCols, F.mouthFill || F.skin);
    if (k === 'gio') recolor(g, F.mouthBox, ['#d98c80'], F.skin);
    const [mx, my] = F.mouth;
    const dark = '#5a1c24';
    const lip = F.lip;
    switch (kind) {
      case 'open': P(g, mx - 2, my - 1, dark, 5, 3); P(g, mx - 1, my - 1, '#f4efe6', 3, 1); P(g, mx - 1, my + 1, '#c0505a', 3, 1); break;
      case 'shout': P(g, mx - 3, my - 2, dark, 7, 4); P(g, mx - 2, my - 2, '#f4efe6', 5, 1); P(g, mx - 1, my + 1, '#c0505a', 3, 1); break;
      case 'smile': P(g, mx - 3, my - 1, lip); P(g, mx + 3, my - 1, lip); P(g, mx - 2, my, lip, 5, 1); break;
      case 'grin': P(g, mx - 3, my - 1, dark, 7, 2); P(g, mx - 3, my - 1, '#f4efe6', 7, 1); P(g, mx - 2, my + 1, dark, 5, 1); P(g, mx - 4, my - 2, lip); P(g, mx + 4, my - 2, lip); break;
      case 'frown': P(g, mx - 2, my - 1, lip, 5, 1); P(g, mx - 3, my, lip); P(g, mx + 3, my, lip); break;
      case 'o': P(g, mx - 1, my - 1, dark, 3, 3); P(g, mx - 2, my, dark, 1, 1); P(g, mx + 2, my, dark, 1, 1); break;
      case 'flat': P(g, mx - 2, my, lip, 5, 1); break;
      case 'wavy': P(g, mx - 3, my, lip); P(g, mx - 2, my - 1, lip); P(g, mx - 1, my, lip); P(g, mx, my - 1, lip); P(g, mx + 1, my, lip); P(g, mx + 2, my - 1, lip); P(g, mx + 3, my, lip); break;
      case 'smirk': P(g, mx - 2, my, lip, 4, 1); P(g, mx + 2, my - 1, lip); P(g, mx + 3, my - 2, lip); break;
      case 'teeth': P(g, mx - 3, my - 1, INK, 7, 3); P(g, mx - 2, my - 1 + 0, '#f4efe6', 5, 1); P(g, mx - 2, my + 1, '#f4efe6', 5, 0); P(g, mx - 2, my, '#f4efe6', 5, 1); P(g, mx, my - 1, '#c8c0b8', 1, 2); break;
      default:
    }
  }

  // e: { expr, eyes, mouth, look, blink, hat, messy, paint, green }
  function head(k, e) {
    const ex = EXPR[e.expr || 'neutro'] || {};
    let eyes = e.eyes || ex.eyes || 'open';
    if (e.blink && eyes !== 'glow' && eyes !== 'happy') eyes = 'closed';
    const mouth = e.mouth || ex.mouth || null;
    const brows = e.brows || ex.brows || null;
    const look = e.look || null;
    const key = `${k}|${eyes}|${mouth}|${brows}|${look}|${ex.blush || e.blush ? 1 : 0}|${ex.green ? 1 : 0}|${ex.sweat ? 1 : 0}|${e.hat || ''}|${e.messy ? 1 : 0}|${e.paint ? 1 : 0}`;
    if (headCache.has(key)) return headCache.get(key);
    const F = FACE[k];
    const [c, g] = mk(HEAD, HEAD);
    g.drawImage(base[k], 0, 0);
    if (ex.green) {
      recolor(g, [0, 0, 48, 48], [F.skin], '#cfe3a2');
      recolor(g, [0, 0, 48, 48], [F.shade], '#aac784');
      F._green = true;
    }
    const F2 = ex.green ? { ...F, skin: '#cfe3a2' } : F;
    drawBrows(g, F2, brows);
    drawEye(g, F2, 0, eyes, look, k);
    drawEye(g, F2, 1, eyes, look, k);
    drawMouth(g, F2, mouth, k);
    if (ex.blush || e.blush) F.cheeks.forEach(([x, y]) => { P(g, x, y, '#ff8a9a', 3, 1); P(g, x + 1, y + 1, '#ff8a9a', 1, 1); });
    if (ex.sweat) { P(g, 36, 17, '#bfe6ff', 2, 3); P(g, 36, 17, '#ffffff', 1, 1); P(g, 35, 19, '#7ab8e8', 1, 1); }
    if (e.paint) { P(g, 23, 24, '#e2433b', 3, 2); P(g, 24, 26, '#2f9e4e', 2, 1); P(g, 26, 23, '#ffd23f', 1, 1); }
    if (e.messy) drawMessyHair(g);
    if (e.hat === 'torto') drawTiltedHat(g);
    headCache.set(key, c);
    return c;
  }

  // Doutor descabelado: tufos espetados
  function drawMessyHair(g) {
    const hair = '#2b1c17';
    [[15, 2, 2, 3], [18, 0, 2, 3], [22, 1, 2, 2], [27, 0, 2, 3], [31, 1, 3, 2], [35, 4, 2, 3], [11, 7, 2, 3], [37, 9, 2, 3], [24, -1, 2, 2]]
      .forEach(([x, y, w, h]) => { P(g, x, y, hair, w, h); P(g, x, y - 1, INK, w, 1); });
    P(g, 29, 2, '#4a342a', 3, 1);
  }
  // Gorro de Natal torto na cabeça do Doutor
  function drawTiltedHat(g) {
    const rows = [
      '..................kk',
      '...............kkkww',
      '...........kkkkrrkww',
      '........kkkrrrrrrrk.',
      '......kkrrrrrrrrrrk.',
      '....kkrrrrrrdrrrrk..',
      '..kkrrrrrrrdddrrrk..',
      'kkwwwwwrrrrrdddrrk..',
      'kwwwwwwwwwwrrrrrk...',
      '.kkkwwwwwwwwwwwwk...',
      '....kkkkwwwwwwwk....',
      '........kkkkkkk.....',
    ];
    const col = { k: INK, r: '#e2433b', d: '#b02c2a', w: '#f4efe6' };
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) P(g, 10 + x, -6 + y, col[ch]); }));
  }

  // ---------- Corpos ----------
  const PAL = {
    gio: { coat: '#e2433b', coatDk: '#b02c2a', trim: '#f4efe6', trimDk: '#cfc8bd', pants: '#b52a2b', boot: '#2a1a1a', skin: '#f0c4aa' },
    doutor: { coat: '#2c2b45', coatDk: '#1f1e33', trim: '#45436b', trimDk: '#3a3960', pants: '#23243c', boot: '#e6e6ee', skin: '#e8b594' },
    ze: { coat: '#4f86c6', coatDk: '#3b6aa3', trim: '#7a4a24', trimDk: '#5e3818', pants: '#2d7a3e', boot: '#7a4a24', skin: '#f0c4aa' },
    irma: { coat: '#f3e5c8', coatDk: '#d9c79f', trim: '#e9b93d', trimDk: '#c99a2a', pants: '#2f793b', boot: '#7a4a24', skin: '#f5ccb0' },
  };
  const BODY = {
    gio: { leg: 10, torso: 15, w: 22, chin: 35, legW: 5 },
    doutor: { leg: 12, torso: 16, w: 20, chin: 35, legW: 5 },
    ze: { leg: 7, torso: 13, w: 18, chin: 36, legW: 4 },
    irma: { leg: 7, torso: 14, w: 18, chin: 36, legW: 4 },
  };
  const AW = 96;
  const AH = 112;
  const FX = 48;
  const FY = 106;

  function limb(g, x0, y0, x1, y1, w, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) R(g, x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, w, w, c);
  }

  // Poses: posição dos pés, quadril, ombros e mãos. f = quadro da pose.
  // Mãos em coordenadas relativas ao centro dos ombros.
  function rig(k, pose, f, o) {
    const B = BODY[k];
    const hw = B.w / 2;
    const r = {
      legs: 'stand', lp: 0, lean: 0, bob: 0, sq: o.sq || 0,
      L: [-hw - 1, 13], Rh: [hw + 1, 13], backL: false, backR: false, holdL: null, holdR: null, headDy: 0, headDx: 0, flap: 0,
    };
    const breath = f % 2; // respiração: sobe 1 px
    switch (pose) {
      case 'idle': r.bob = breath; break;
      case 'walk': case 'sleepwalk': case 'drag': {
        const p = (f % 6) / 6;
        r.legs = 'walk';
        r.lp = p;
        r.bob = Math.abs(Math.sin(p * Math.PI * 2)) > 0.6 ? 1 : 0;
        const sw = Math.round(Math.sin(p * Math.PI * 2) * 3);
        r.L = [-hw - 1, 12 + sw];
        r.Rh = [hw + 1, 12 - sw];
        if (pose === 'sleepwalk') { r.L = [-hw + 4, 9]; r.Rh = [hw + 2, 6]; r.holdR = o.hold || null; r.headDy = 1; }
        if (pose === 'drag') { r.L = [-hw - 2, 8]; r.Rh = [hw + 8, 15]; r.holdR = 'rope'; r.headDy = -1; r.lean = -1; }
        break;
      }
      case 'run': {
        const p = (f % 6) / 6;
        r.legs = 'run';
        r.lp = p;
        r.bob = Math.abs(Math.sin(p * Math.PI * 2)) > 0.5 ? 2 : 0;
        const sw = Math.round(Math.sin(p * Math.PI * 2) * 6);
        r.L = [-hw - 1, 8 + sw];
        r.Rh = [hw + 1, 8 - sw];
        r.lean = o.dir < 0 ? -2 : 2;
        r.holdR = o.hold || null;
        if (o.hold) r.Rh = [hw + 2, 2];
        break;
      }
      case 'proud': r.L = [-hw + 1, 11]; r.Rh = [hw - 1, 11]; r.bob = breath; r.flap = 0; r.elbows = true; break; // mãos na cintura
      case 'tie': r.L = [hw + 6, 8 + (f % 2)]; r.Rh = [hw + 10, 6 - (f % 2)]; break; // fechando o saco ao lado
      case 'point': r.Rh = [hw + 14, -6]; r.L = [-hw + 1, 11]; r.elbows = 'L'; break;
      case 'hatfix': r.Rh = [hw - 2, -28 + (f % 2)]; r.L = [-hw + 1, 11]; r.elbows = 'L'; break;
      case 'reach': r.Rh = [hw + 12, 4]; break; // estende a mão
      case 'hero': r.L = [-hw + 1, 11]; r.Rh = [hw + 13, 1]; r.legs = 'spread'; r.flap = f % 4; r.elbows = 'L'; break;
      case 'shrug': r.L = [-hw - 6, 2]; r.Rh = [hw + 6, 2]; break;
      case 'armsUp': r.L = [-hw - 4, -10]; r.Rh = [hw + 4, -10]; break;
      case 'cover': r.L = [-4, -10]; r.Rh = [4, -10]; break; // mãos no rosto
      case 'mug': r.Rh = [hw - 1, 8]; r.holdR = 'mug'; r.bob = breath; break;
      case 'sip': r.Rh = [3, -14]; r.holdR = 'mugUp'; r.headDy = -1; r.L = [-hw + 1, 11]; r.elbows = 'L'; break;
      case 'pull': r.L = [hw + 8, 10]; r.Rh = [hw + 12, 9]; r.lean = -3; r.legs = 'brace'; r.headDy = 1; r.sq = 1; break;
      case 'slip': r.L = [-hw - 6, -6]; r.Rh = [hw + 6, -8]; r.legs = 'up'; r.lean = -2; break;
      case 'dust': r.L = [-hw + 2, 12 + (f % 2)]; r.Rh = [-1, 5]; r.headDy = -1; break; // ajeita o paletó, nariz empinado
      case 'paint': {
        const s = f % 4;
        r.Rh = [hw + 4 + (s === 1 ? 2 : s === 3 ? -1 : 0), -4 - (s === 2 ? 4 : s === 0 ? 0 : 2)];
        r.holdR = 'brush';
        r.L = [-hw + 2, 9]; r.holdL = 'palette';
        break;
      }
      case 'flourish': {
        const a = (f % 8) / 8 * Math.PI * 2;
        r.Rh = [Math.round(hw + 4 + Math.cos(a) * 9), Math.round(-8 + Math.sin(a) * 9)];
        r.holdR = 'brush';
        r.L = [-hw - 3, 2];
        break;
      }
      case 'piano': {
        const s = f % 4;
        r.legs = 'sitStool';
        r.L = [-hw - 6, 9 - (s === 0 || s === 2 ? 1 : 0)];
        r.Rh = [-hw - 1, 9 - (s === 1 || s === 3 ? 1 : 0)];
        r.headDx = s < 2 ? 0 : -1;
        break;
      }
      case 'sitFloor': r.legs = 'sitFloor'; r.L = [-hw - 2, 12]; r.Rh = [hw + 2, 8]; r.holdR = o.hold || null; break;
      case 'mugFlip': r.legs = 'sitFloor'; r.L = [-hw - 2, 12]; r.Rh = [hw + 1, -4]; r.holdR = 'mugDown'; break;
      case 'handUp': r.legs = 'sitFloor'; r.L = [-hw - 2, 12]; r.Rh = [hw + 5, -10]; break;
      case 'giveSack': r.L = [hw + 3, 9]; r.Rh = [hw + 9, 8]; r.headDy = 2; break;
      case 'table': r.legs = 'none'; r.L = [-hw - 2, 10]; r.Rh = [hw + 2, 10]; r.bob = breath; break;
      case 'push': r.legs = 'none'; r.L = [-hw - 2, 10]; r.Rh = [hw + 6 + (f % 3), 9]; break;
      case 'tableMug': r.legs = 'none'; r.L = [-hw - 2, 10]; r.Rh = [hw, 2]; r.holdR = 'mugX'; break;
      case 'jump': r.legs = 'air'; r.L = [-hw - 4, -6]; r.Rh = [hw + 4, -6]; break;
      case 'grab': r.Rh = [hw + 8, 6 + (f % 2) * 2]; r.L = [-hw - 4, 4]; r.lean = 1; break;
      default: r.bob = breath;
    }
    return r;
  }

  function drawLegs(g, k, r, hip) {
    const B = BODY[k];
    const C = PAL[k];
    const lw = B.legW;
    const off = Math.round(B.w / 4);
    const boot = (x, y, w = lw + 3) => { R(g, x - Math.floor(w / 2), y - 3, w, 3, C.boot); if (k === 'gio') R(g, x - Math.floor(w / 2), y - 5, w, 2, C.trim); if (k === 'ze') R(g, x + Math.floor(w / 2), y - 4, 2, 2, C.boot); };
    switch (r.legs) {
      case 'none': return;
      case 'walk': case 'run': {
        const s = Math.sin(r.lp * Math.PI * 2);
        const lift = r.legs === 'run' ? 5 : 3;
        [[-off, s], [off, -s]].forEach(([dx, v]) => {
          const up = Math.round(Math.max(0, v) * lift);
          const fx = FX + dx + Math.round(v * (r.legs === 'run' ? 3 : 1));
          limb(g, FX + dx, hip + 1, fx, FY - 2 - up, lw, C.pants);
          boot(fx, FY - up);
        });
        return;
      }
      case 'spread': [[-off - 3], [off + 3]].forEach(([dx]) => { limb(g, FX + Math.sign(dx) * off, hip + 1, FX + dx, FY - 2, lw, C.pants); boot(FX + dx, FY); }); return;
      case 'brace': limb(g, FX - off, hip + 1, FX - off - 5, FY - 2, lw, C.pants); boot(FX - off - 5, FY); limb(g, FX + off, hip + 1, FX + off + 3, FY - 2, lw, C.pants); boot(FX + off + 3, FY); return;
      case 'up': [[-off, -1], [off, 1]].forEach(([dx, s]) => { limb(g, FX + dx, hip, FX + dx + s * 5, hip - 9, lw, C.pants); R(g, FX + dx + s * 5 - 3, hip - 13, 6, 4, C.boot); }); return;
      case 'air': [[-off, -1], [off, 1]].forEach(([dx]) => { limb(g, FX + dx, hip + 1, FX + dx, FY - 5, lw, C.pants); boot(FX + dx, FY - 2); }); return;
      case 'sitFloor': [[-1], [1]].forEach(([s]) => { limb(g, FX + s * off, hip, FX + s * (off + 8), FY - 3, lw + 1, C.pants); R(g, FX + s * (off + 8) - 3, FY - 7, 6, 6, C.boot); R(g, FX + s * (off + 8) - 2, FY - 6, 4, 3, k === 'doutor' ? '#c8c8d4' : '#4a2a14'); }); return;
      case 'sitStool': [[-off, -4], [off, -2]].forEach(([dx, dd]) => { limb(g, FX + dx, hip, FX + dx + dd, FY - 2, lw, C.pants); boot(FX + dx + dd, FY); }); return;
      default: [[-off], [off]].forEach(([dx]) => { limb(g, FX + dx, hip + 1, FX + dx, FY - 2, lw, C.pants); boot(FX + dx, FY); });
    }
  }

  function drawTorso(g, k, sh, hip, sq) {
    const B = BODY[k];
    const C = PAL[k];
    const rows = hip - sh;
    for (let i = 0; i <= rows; i++) {
      const ww = B.w - 5 + Math.min(5, Math.round(i * 0.8)) + sq;
      R(g, FX - Math.floor(ww / 2), sh + i, ww, 1, i > rows - 3 ? C.coatDk : C.coat);
    }
    const w = B.w + sq;
    if (k === 'gio') {
      R(g, FX - 2, sh, 4, rows, C.trim); // faixa de pelo
      R(g, FX - Math.floor(w / 2) - 1, hip - 2, w + 2, 3, C.trim); // barra de pelo
      R(g, FX - Math.floor(w / 2), hip - 7, w, 2, '#2a1a1a'); // cinto
      R(g, FX - 3, hip - 8, 6, 4, '#e0b040');
      R(g, FX - 1, hip - 7, 2, 2, '#2a1a1a');
      R(g, FX - 8, sh - 1, 16, 3, C.trim); // gola
      R(g, FX - 6, sh + 2, 12, 1, C.trimDk);
      R(g, FX - 3, sh + 2, 1, 3, '#d9a93c'); R(g, FX + 2, sh + 2, 1, 3, '#d9a93c'); R(g, FX - 2, sh + 5, 4, 1, '#d9a93c'); // corrente
    } else if (k === 'doutor') {
      R(g, FX - 3, sh, 6, 5, '#e8ecf5'); // camisa
      R(g, FX - 2, sh, 4, 2, '#e8b594');
      R(g, FX - 1, sh + 5, 2, 1, '#e8ecf5');
      R(g, FX - 5, sh, 2, 8, C.trim); R(g, FX + 3, sh, 2, 8, C.trim); // lapelas
      R(g, FX - 6, sh + 1, 1, 9, '#c5cad8'); R(g, FX + 5, sh + 1, 1, 6, '#c5cad8'); // estetoscópio
      R(g, FX - 7, sh + 9, 3, 3, '#e8ecf5');
      R(g, FX + 3, sh + 8, 4, 3, '#45436b'); R(g, FX + 4, sh + 7, 1, 2, '#e2433b'); // bolso e caneta
      R(g, FX - 1, sh + 7, 1, 1, '#45436b'); R(g, FX - 1, sh + 11, 1, 1, '#45436b');
    } else if (k === 'ze') {
      R(g, FX - Math.floor(w / 2), hip - 5, w, 2, C.trim);
      R(g, FX - 2, hip - 6, 4, 4, '#e8b93c');
      R(g, FX - 6, sh - 1, 12, 2, '#3b6aa3');
      R(g, FX + 4, sh + 4, 1, 1, '#e2433b'); R(g, FX - 5, sh + 7, 1, 1, '#ffd23f'); // respingos de tinta
    } else if (k === 'irma') {
      R(g, FX - 1, sh + 1, 2, 3, C.trim); R(g, FX - 3, sh, 1, 2, C.trim); R(g, FX + 2, sh, 1, 2, C.trim); // colar
      for (let i = 0; i < 6; i++) R(g, FX - 7 + i * 3, sh + 5 + (i % 2) * 4, 1, 1, '#d9c79f');
      for (let i = 0; i < 7; i++) { const ww = w + i; R(g, FX - Math.floor(ww / 2), hip - 2 + i, ww, 1, i > 4 ? C.coatDk : C.coat); } // saia
    }
  }

  function drawArm(g, k, sx, sy, hx, hy, front) {
    const C = PAL[k];
    const lw = BODY[k].legW;
    limb(g, sx, sy, hx, hy, lw, front ? C.coat : C.coatDk);
    if (k === 'gio') R(g, hx - 3, hy - 3, 6, 2, C.trim);
    if (k === 'irma') R(g, hx - 2, hy - 3, 5, 1, C.coatDk);
    R(g, hx - 2, hy - 1, 4, 4, C.skin);
  }

  function drawHeld(g, item, x, y) {
    switch (item) {
      case 'mug': case 'mugX': drawMug(g, x + 3, y + 1, item === 'mugX'); break;
      case 'mugUp': drawMug(g, x - 1, y - 2, false); break;
      case 'mugDown': drawMug(g, x + 1, y - 3, false, true); break;
      case 'brush':
        limb(g, x + 1, y + 2, x + 4, y - 9, 2, '#b9803f');
        R(g, x + 3, y - 11, 3, 2, '#b8c0cc');
        R(g, x + 3, y - 15, 3, 4, '#e2433b'); R(g, x + 4, y - 16, 1, 1, '#e2433b');
        break;
      case 'palette':
        R(g, x - 7, y - 1, 10, 6, '#d9a86a'); R(g, x - 6, y, 2, 2, '#e2433b'); R(g, x - 3, y, 2, 2, '#2f9e4e'); R(g, x - 6, y + 3, 2, 1, '#3a8ae8'); R(g, x - 2, y + 3, 2, 1, '#ffd23f');
        break;
      case 'pudim': drawPudim(g, x - 4, y - 10); break;
      case 'rope': break;
      default:
    }
  }

  // Caneca do Doutor: bordô; pintada de Natal depois que o Zé enfeita
  function drawMug(g, x, y, painted, down) {
    const body = painted ? '#2f8a48' : '#8f2736';
    const dk = painted ? '#1f6031' : '#6a1b28';
    if (down) {
      R(g, x - 4, y - 3, 9, 9, INK); R(g, x - 3, y - 2, 7, 7, body); R(g, x - 3, y + 4, 7, 1, '#3a1810'); R(g, x + 4, y - 1, 4, 5, INK); R(g, x + 5, y, 2, 3, body);
      return;
    }
    R(g, x - 4, y - 4, 9, 9, INK);
    R(g, x + 4, y - 2, 4, 6, INK);
    R(g, x + 5, y - 1, 2, 4, dk);
    R(g, x + 5, y, 1, 2, INK);
    R(g, x - 3, y - 3, 7, 7, body);
    R(g, x - 3, y - 3, 7, 1, '#4a2416');
    R(g, x + 2, y - 2, 1, 5, dk);
    R(g, x - 2, y - 1, 1, 3, painted ? '#7cd08a' : '#b8485a');
    if (painted) { R(g, x - 3, y + 1, 7, 1, '#f4efe6'); R(g, x - 1, y - 1, 2, 2, '#e2433b'); R(g, x + 1, y - 2, 1, 1, '#ffd23f'); }
  }
  const PUDIM_ROWS = ['...cccc...', '..cc..cc..', '..cccccc..', '.cccccccc.', '.pcpppcpp.', '.pppppppp.', '.pppppppp.', '.dppppppd.', 'ssssssssss', '.ssssssss.'];
  const ARROZ_ROWS = ['...wwww...', '..wwuwww..', '.wuwwwwuw.', '.wwwwuwww.', 'LLLLLLLLLL', 'bbbbbbbbbb', '.bbbbbbbb.', '..bbbbbb..'];
  function drawRows(g, rows, cols, x, y) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (cols[ch]) R(g, x + i, y + j, 1, 1, cols[ch]); })); }
  const drawPudim = (g, x, y) => drawRows(g, PUDIM_ROWS, { c: '#7a3b0f', p: '#ffd24a', d: '#c79a1a', s: '#d8dcff' }, x, y);
  const drawArroz = (g, x, y) => drawRows(g, ARROZ_ROWS, { w: '#ffffff', u: '#4b1d5a', L: '#8fb3ff', b: '#3a6ee8' }, x, y);

  // Contorno de 1 px em volta de tudo o que for opaco
  function outline(g, w, h) {
    const d = g.getImageData(0, 0, w, h);
    const a = d.data;
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = a[i * 4 + 3] > 128 ? 1 : 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!solid[i] && (solid[i - 1] || solid[i + 1] || solid[i - w] || solid[i + w])) { a[i * 4] = 34; a[i * 4 + 1] = 19; a[i * 4 + 2] = 26; a[i * 4 + 3] = 255; }
    }
    g.putImageData(d, 0, 0);
  }

  // Ator completo, pré-renderizado e guardado em cache
  const actorCache = new Map();
  function actorSprite(k, o) {
    const pose = o.pose || 'idle';
    const f = o.f || 0;
    const key = `${k}|${pose}|${f}|${o.sq || 0}|${o.dir || 0}|${o.hold || ''}|${o.expr || ''}|${o.eyes || ''}|${o.mouth || ''}|${o.brows || ''}|${o.look || ''}|${o.blink ? 1 : 0}|${o.hat || ''}|${o.messy ? 1 : 0}|${o.paint ? 1 : 0}|${o.sil ? 1 : 0}|${o.blush ? 1 : 0}`;
    if (actorCache.has(key)) return actorCache.get(key);
    const B = BODY[k];
    const r = rig(k, pose, f, o);
    const [c, g] = mk(AW, AH);
    const sq = r.sq;
    let hip = FY - B.leg - r.bob + sq;
    if (r.legs === 'sitFloor') hip = FY - 4;
    if (r.legs === 'sitStool') hip = FY - B.leg + 1;
    if (r.legs === 'up') hip = FY - 4;
    if (r.legs === 'air') hip = FY - B.leg - 2;
    if (r.legs === 'none') hip = FY - 2;
    const torso = B.torso - Math.max(0, sq);
    const sh = hip - torso;
    const lean = r.lean;
    const sxL = FX - B.w / 2 + 2;
    const sxR = FX + B.w / 2 - 2;
    const shY = sh + 3;
    const hand = (h) => [FX + lean + h[0], sh + h[1]];
    const [lx, ly] = hand(r.L);
    const [rx, ry] = hand(r.Rh);
    // cabelo comprido da irmã, atrás de tudo
    if (k === 'irma') { R(g, FX - 12 + lean, sh - 4, 5, 14, '#8a5e3b'); R(g, FX + 7 + lean, sh - 4, 5, 14, '#8a5e3b'); R(g, FX - 11 + lean, sh - 4, 1, 13, '#b98b57'); R(g, FX + 10 + lean, sh - 4, 1, 13, '#b98b57'); }
    if (r.backL) drawArm(g, k, sxL + lean, shY, lx, ly, false);
    drawLegs(g, k, r, hip);
    drawTorso(g, k, sh, hip, sq);
    if (r.flap) { // casaco do herói balançando ao vento
      const fl = [0, 1, 2, 1][r.flap];
      R(g, FX + B.w / 2 - 1, hip - 6 - fl, 3 + fl, 5, PAL[k].coat); R(g, FX + B.w / 2 - 1, hip - 2 - fl, 3 + fl, 2, PAL[k].trim);
    }
    const elbowL = r.elbows === true || r.elbows === 'L';
    if (!r.backL) {
      if (elbowL) { limb(g, sxL + lean, shY, sxL - 5 + lean, shY + 6, B.legW, PAL[k].coat); limb(g, sxL - 5 + lean, shY + 6, lx, ly, B.legW, PAL[k].coat); R(g, lx - 2, ly - 1, 4, 4, PAL[k].skin); }
      else drawArm(g, k, sxL + lean, shY, lx, ly, true);
    }
    drawHeld(g, r.holdL, lx, ly);
    const e = { expr: o.expr, eyes: o.eyes, mouth: o.mouth, brows: o.brows, look: o.look, blink: o.blink, hat: o.hat, messy: o.messy, paint: o.paint, blush: o.blush };
    const hc = head(k, e);
    const hx = FX - 24 - HX + lean + r.headDx;
    const hy = sh + 3 - B.chin - HY + r.headDy + Math.max(0, sq);
    const headFirst = !(r.holdR === 'mugUp' || pose === 'hatfix' || pose === 'cover');
    if (headFirst) g.drawImage(hc, hx, hy);
    if (r.elbows === true) { limb(g, sxR + lean, shY, sxR + 5 + lean, shY + 6, B.legW, PAL[k].coat); limb(g, sxR + 5 + lean, shY + 6, rx, ry, B.legW, PAL[k].coat); R(g, rx - 2, ry - 1, 4, 4, PAL[k].skin); }
    else if (!headFirst) { g.drawImage(hc, hx, hy); drawArm(g, k, sxR + lean, shY, rx, ry, true); }
    else drawArm(g, k, sxR + lean, shY, rx, ry, true);
    drawHeld(g, r.holdR, rx, ry);
    outline(g, AW, AH);
    if (o.sil) { // só a sombra
      g.globalCompositeOperation = 'source-atop';
      R(g, 0, 0, AW, AH, '#0d0a1c');
      g.globalCompositeOperation = 'source-over';
    }
    const out = { c, hand: { L: [lx - FX, ly - FY], R: [rx - FX, ry - FY] }, headY: hy + HY - FY };
    actorCache.set(key, out);
    return out;
  }

  // Desenha um ator com os pés em (x, y); devolve as mãos no mundo
  function actor(g, k, x, y, o = {}) {
    const sp = actorSprite(k, o);
    const jy = Math.round(o.jump || 0);
    if (!o.noShadow) {
      const s = Math.max(0.4, 1 - jy / 30);
      g.globalAlpha = 0.28;
      R(g, x - 12 * s, y - 1, 24 * s, 3, '#000');
      g.globalAlpha = 1;
    }
    g.drawImage(sp.c, Math.round(x) - FX, Math.round(y) - FY - jy);
    return { R: [Math.round(x) + sp.hand.R[0], Math.round(y) + sp.hand.R[1] - jy], L: [Math.round(x) + sp.hand.L[0], Math.round(y) + sp.hand.L[1] - jy], headY: Math.round(y) + sp.headY - jy };
  }

  // Vapor do café, atrasado em relação à caneca
  function steam(g, x, y, t, n = 4, alpha = 1) {
    for (let i = 0; i < n; i++) {
      const u = (t * 0.7 + i / n) % 1;
      g.globalAlpha = (1 - u) * alpha * 0.9;
      R(g, x + Math.round(Math.sin(u * 6 + i * 2) * 2), y - 3 - Math.round(u * 14), u < 0.5 ? 2 : 1, 2, '#ffffff');
    }
    g.globalAlpha = 1;
  }

  // ---------- Objetos de cena ----------
  function sack(g, x, y, state = 'closed', tilt = 0) {
    const col = '#c22e36';
    const dk = '#8f1f28';
    for (let i = 0; i < 26; i++) {
      const w = i < 5 ? 8 : Math.round(12 + Math.sin(((i - 5) / 21) * Math.PI) * 9 + i * 0.25);
      const xx = x - w / 2 + Math.round(tilt * (26 - i) / 26);
      R(g, xx - 1, y - 26 + i, w + 2, 1, INK);
      R(g, xx, y - 26 + i, w, 1, i > 21 ? dk : col);
      if (i > 8 && i < 20) R(g, xx + 2, y - 26 + i, 1, 1, '#e0525a');
    }
    const top = x + Math.round(tilt);
    if (state === 'open') {
      R(g, top - 7, y - 31, 14, 6, INK); R(g, top - 6, y - 30, 12, 4, '#3a8ae8'); R(g, top - 1, y - 30, 2, 4, '#fff');
      R(g, top + 2, y - 36, 7, 7, INK); R(g, top + 3, y - 35, 5, 5, '#2f9e4e'); R(g, top + 5, y - 35, 1, 5, '#ffd23f');
    } else {
      R(g, top - 5, y - 23, 10, 3, '#ffd700'); R(g, top + 3, y - 22, 3, 6, '#ffd700');
      R(g, top - 4, y - 32, 8, 9, INK); R(g, top - 3, y - 31, 6, 8, col);
    }
  }

  function piano(g, x, y, t, playing) {
    // piano de armário visto de lado, teclado virado para a direita
    R(g, x, y - 44, 30, 44, INK);
    R(g, x + 1, y - 43, 28, 43, '#4a2218');
    R(g, x + 1, y - 43, 28, 3, '#6a3424');
    R(g, x + 3, y - 36, 24, 14, '#3a1810');
    R(g, x + 26, y - 24, 10, 4, INK); R(g, x + 26, y - 23, 9, 2, '#f4efe6');
    for (let i = 0; i < 3; i++) R(g, x + 27 + i * 3, y - 23, 1, 1, INK);
    R(g, x + 3, y - 18, 3, 18, '#3a1810'); R(g, x + 24, y - 18, 3, 18, '#3a1810');
    // velinha em cima
    R(g, x + 6, y - 50, 3, 6, '#f4efe6'); R(g, x + 6 + (Math.floor(t * 8) % 2), y - 53, 2, 3, '#ffb52e');
    if (playing) {
      // notas subindo
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.5 + i / 3) % 1;
        g.globalAlpha = 1 - u;
        const nx = x + 30 + Math.round(Math.sin(u * 5 + i) * 4) + i * 4;
        const ny = y - 30 - Math.round(u * 34);
        R(g, nx, ny, 3, 2, '#ffd36b'); R(g, nx + 2, ny - 5, 1, 6, '#ffd36b'); R(g, nx + 2, ny - 5, 3, 1, '#ffd36b');
        g.globalAlpha = 1;
      }
    }
  }

  function stool(g, x, y) { R(g, x - 7, y - 11, 14, 3, '#7a4a24'); R(g, x - 6, y - 8, 2, 8, '#5a3418'); R(g, x + 4, y - 8, 2, 8, '#5a3418'); }

  // ---------- Cenários (pré-renderizados) ----------
  const SET = {};
  const TREE = { cx: 26, top: 196, base: 326 };
  const FIRE = { x: 112, y: 270 };
  const DOOR = { x: 176, y: 252, w: 34, h: 74 };
  const WIN = { x: 70, y: 98, w: 50, h: 58 };
  const treeLights = [];

  function buildSala() {
    const [c, g] = mk(W, H);
    const r = (x, y, w, h, k) => R(g, x, y, w, h, k);
    const rnd = seeded(11);
    r(0, 0, W, H, '#4a2438');
    for (let x = 0; x < W; x += 14) r(x, 0, 7, 326, '#552b45');
    // rodapé e assoalho
    r(0, 304, W, 22, '#3a1a2a'); r(0, 302, W, 2, '#7d4825');
    r(0, 326, W, H - 326, '#7a4a24');
    for (let y = 326, k = 0; y < H; y += 6, k++) { r(0, y, W, 1, '#64391a'); for (let x = (k % 2) * 20; x < W; x += 40) r(x, y, 1, 6, '#64391a'); }
    // guirlanda
    for (let x = 0; x < W; x++) r(x, 40 + Math.round(Math.sin(x / 9) * 3), 1, 4, '#2a7a3e');
    for (let x = 6; x < W; x += 18) r(x, 43 + Math.round(Math.sin(x / 9) * 3), 3, 3, '#e0343f');
    // janela
    r(WIN.x - 4, WIN.y - 4, WIN.w + 8, WIN.h + 8, '#7d4825'); r(WIN.x, WIN.y, WIN.w, WIN.h, '#142250');
    r(WIN.x + 6, WIN.y + 6, 6, 6, '#fff6cc'); r(WIN.x + 7, WIN.y + 5, 4, 1, '#fff6cc');
    r(WIN.x, WIN.y + WIN.h - 7, WIN.w, 7, '#e8f0ff');
    // quadro
    r(140, 118, 30, 24, '#c79a1a'); r(142, 120, 26, 20, '#1d4a6b'); r(142, 132, 26, 8, '#e8f0ff'); r(152, 125, 6, 7, '#2e9e3e');
    // lareira
    const fx = 96;
    r(fx, 252, 48, 74, '#7a3a34');
    for (let y = 252; y < 326; y += 6) { r(fx, y, 48, 1, '#5e2a28'); for (let x = (y / 6) % 2 ? fx : fx + 6; x < fx + 48; x += 12) r(x, y, 1, 6, '#5e2a28'); }
    r(fx - 4, 246, 56, 7, '#9a6032'); r(fx - 4, 252, 56, 1, '#5a3418');
    r(fx + 10, 282, 28, 44, '#170c12');
    // meias
    [[fx + 6, '#e0343f'], [fx + 30, '#2f8a48']].forEach(([x, col]) => { r(x, 253, 8, 12, col); r(x, 253, 8, 3, '#f4efe6'); r(x, 263, 11, 4, col); });
    // porta (fechada é desenhada por cima a cada quadro)
    r(DOOR.x - 4, DOOR.y - 4, DOOR.w + 8, DOOR.h + 4, '#9a6032');
    // árvore
    [[TREE.top + 8, 30, 14], [TREE.top + 28, 38, 22], [TREE.top + 52, 44, 28], [TREE.top + 78, 48, 32]].forEach(([y0, h, hw]) => {
      for (let i = 0; i < h; i++) { const w = Math.round(2 + (hw * i) / h); r(TREE.cx - w, y0 + i, w, 1, '#2a7a3e'); r(TREE.cx, y0 + i, w, 1, '#1f6031'); }
    });
    r(TREE.cx - 3, TREE.base - 4, 7, 10, '#5a3418');
    r(TREE.cx - 1, TREE.top + 1, 3, 9, '#ffd700'); r(TREE.cx - 4, TREE.top + 4, 9, 3, '#ffd700');
    for (let i = 0; i < 18; i++) {
      const y = TREE.top + 16 + Math.floor(rnd() * 104);
      const s = 3 + ((y - TREE.top) / 128) * 28;
      treeLights.push({ x: Math.round(TREE.cx + (rnd() * 2 - 1) * s), y, k: i });
    }
    // presentes embaixo da árvore e tapete
    r(4, 318, 14, 10, '#3a6ee8'); r(10, 318, 2, 10, '#fff');
    r(34, 320, 12, 8, '#e0343f'); r(39, 320, 2, 8, '#ffd700');
    r(54, 334, 110, 8, '#a02a36'); r(56, 335, 106, 6, '#c0404a'); for (let x = 60; x < 160; x += 8) r(x, 337, 3, 2, '#e8c060');
    SET.sala = c;
  }

  // Bola da árvore que o Zé pinta
  const BALL = { x: 42, y: 304 };

  function salaLive(g, t, o = {}) {
    g.drawImage(SET.sala, 0, 0);
    const q = seeded(5);
    // neve na janela
    for (let i = 0; i < 20; i++) {
      const x = q() * WIN.w;
      const y = (q() * WIN.h + t * (6 + q() * 8)) % (WIN.h - 6);
      R(g, WIN.x + x, WIN.y + y, 1, 1, '#ffffff');
    }
    R(g, WIN.x + WIN.w / 2 - 1, WIN.y, 2, WIN.h, '#7d4825'); R(g, WIN.x, WIN.y + 26, WIN.w, 2, '#7d4825');
    // luzinhas da árvore
    const lit = o.lights !== false;
    treeLights.forEach((l) => R(g, l.x, l.y, 3, 3, lit && Math.floor(t * 2.5 + l.k * 0.7) % 4 ? ['#ff4a4a', '#ffd700', '#4aa8ff', '#ff8ce4'][l.k % 4] : '#174a24'));
    // bola pintada pelo Zé
    const ballCol = o.ball || '#c8c0b8';
    R(g, BALL.x - 3, BALL.y - 3, 7, 7, INK); R(g, BALL.x - 2, BALL.y - 2, 5, 5, ballCol); R(g, BALL.x - 1, BALL.y - 2, 1, 1, '#ffffff'); R(g, BALL.x, BALL.y - 5, 1, 2, '#c8c0b8');
    // fogo
    const fire = o.fire === undefined ? 1 : o.fire;
    if (fire > 0) {
      for (let i = 0; i < 12; i++) {
        const h = Math.round((6 + Math.abs(Math.sin(t * 7 + i * 1.9)) * 12) * fire);
        R(g, 108 + i * 2, 324 - h, 2, h, '#e8622a'); R(g, 108 + i * 2, 324 - Math.round(h * 0.6), 2, Math.round(h * 0.6), '#ffb52e'); R(g, 108 + i * 2, 324 - Math.round(h * 0.25), 2, Math.round(h * 0.25), '#fff0a0');
      }
    }
    R(g, 106, 322, 28, 4, '#5a3418');
    // porta
    const open = clamp(o.door || 0, 0, 1.1);
    R(g, DOOR.x, DOOR.y, DOOR.w, DOOR.h, '#0d1430');
    if (open > 0) {
      for (let i = 0; i < 9; i++) R(g, DOOR.x + 1 + ((i * 13) % 32), DOOR.y + 2 + ((i * 29 + t * 22) % (DOOR.h - 10)), 1, 1, '#ffffff');
      R(g, DOOR.x, DOOR.y + DOOR.h - 8, DOOR.w, 8, '#b8c8e8');
    }
    const dw = Math.max(4, Math.round(DOOR.w * (1 - open * 0.86)));
    R(g, DOOR.x, DOOR.y, dw, DOOR.h, '#8a3030'); R(g, DOOR.x + 2, DOOR.y + 5, dw - 4, 28, '#742626'); R(g, DOOR.x + 2, DOOR.y + 38, dw - 4, 32, '#742626');
    if (open < 0.4) R(g, DOOR.x + 26, DOOR.y + 38, 3, 3, '#ffd700');
    if (open < 0.2) { for (let a = 0; a < 12; a++) R(g, Math.round(DOOR.x + 17 + Math.cos((a / 12) * Math.PI * 2) * 6), Math.round(DOOR.y + 18 + Math.sin((a / 12) * Math.PI * 2) * 6), 2, 2, '#2a7a3e'); R(g, DOOR.x + 15, DOOR.y + 22, 4, 3, '#e0343f'); }
  }

  // Escuridão com furos de luz em degraus (discos de pixel, sem degradê liso)
  const [DK, DG] = mk(W, H);
  function disc(g, x, y, r) {
    for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); g.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1); }
  }
  // lights: [[x, y, raio, força], ...]
  function darkness(g, a, cold = false, lights = []) {
    DG.globalCompositeOperation = 'source-over';
    DG.globalAlpha = 1;
    DG.fillStyle = cold ? '#0a1030' : '#0a0828';
    DG.fillRect(0, 0, W, H);
    DG.globalCompositeOperation = 'destination-out';
    DG.fillStyle = '#000';
    lights.forEach(([x, y, r, k = 1]) => { for (let i = 4; i >= 1; i--) { DG.globalAlpha = 0.28 * k; disc(DG, x, y, Math.round((r * i) / 4)); } });
    DG.globalCompositeOperation = 'source-over';
    DG.globalAlpha = 1;
    g.globalAlpha = a;
    g.drawImage(DK, 0, 0);
    g.globalAlpha = 1;
  }
  // Brilho colorido somado por cima
  function glow(g, x, y, rad, col, a) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = col;
    for (let i = 3; i >= 1; i--) { g.globalAlpha = a * 0.16; disc(g, x, y, Math.round((rad * i) / 3)); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function buildConsultorio() {
    const [c, g] = mk(W, H);
    const r = (x, y, w, h, k) => R(g, x, y, w, h, k);
    const rnd = seeded(23);
    r(0, 0, W, H, '#1f3c42');
    r(0, 236, W, 90, '#28505a');
    for (let y = 236; y < 326; y += 10) r(0, y, W, 1, '#1a3338');
    for (let x = 0; x < W; x += 10) r(x, 236, 1, 90, '#1a3338');
    r(0, 234, W, 3, '#b8c8c8');
    // mancha de explosão na parede
    for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2; const d = rnd() * rnd() * 46; r(108 + Math.cos(a) * d * 1.3, 196 + Math.sin(a) * d, 2, 2, d < 20 ? '#0e1a1d' : '#152a2e'); }
    // tabela de vista torta
    for (let y = 0; y < 60; y++) r(150 + Math.round(y * 0.12), 96 + y, 46, 1, '#c8ccc8');
    [[100, 8, 3], [112, 6, 4], [122, 4, 5], [130, 3, 6]].forEach(([y, s, n]) => { for (let i = 0; i < n; i++) r(160 + Math.round((y - 96) * 0.12) + i * (s + 2), y, s, s, '#1a1a1a'); });
    // diploma caído de lado
    r(16, 120, 34, 26, '#6b3b1e'); r(18, 122, 30, 22, '#e0d4b8'); for (let y = 126; y < 140; y += 4) r(22, y, 22, 1, '#8a7a60'); r(40, 136, 6, 6, '#c0182b');
    // prateleira caída
    for (let i = 0; i < 64; i++) r(10 + i, 196 + Math.round(i * 0.25), 1, 3, '#6b3b1e');
    // máquina de café quebrada
    r(166, 260, 38, 66, '#4a4e58'); r(170, 264, 30, 16, '#2e3138'); r(176, 280, 18, 6, '#22252c'); r(183, 286, 4, 6, '#22252c');
    r(168, 262, 8, 4, '#1a1c20'); r(196, 300, 6, 10, '#1a1c20');
    // piso xadrez
    for (let y = 326, k = 0; y < H; y += 8, k++) for (let x = 0, j = 0; x < W; x += 8, j++) r(x, y, 8, 8, (j + k) % 2 ? '#3a3a4a' : '#262632');
    // papéis e cacos no chão
    [[30, 334], [150, 338], [70, 346], [120, 332]].forEach(([x, y]) => { r(x, y, 7, 4, '#e8e4d8'); r(x + 1, y + 1, 5, 1, '#9a9488'); });
    [[90, 340], [100, 343], [142, 346], [60, 336]].forEach(([x, y]) => r(x, y, 2, 1, '#cfe8ff'));
    SET.consultorio = c;
  }

  function consultorioLive(g, t, o = {}) {
    g.drawImage(SET.consultorio, 0, 0);
    // faíscas na máquina
    if (Math.floor(t * 3) % 5 === 0) { R(g, 200, 262 - (Math.floor(t * 20) % 3), 1, 1, '#ffd36b'); R(g, 202, 265, 1, 1, '#ffffff'); }
    // fumaça
    const sm = o.smoke === undefined ? 1 : o.smoke;
    for (let i = 0; i < 26; i++) {
      const u = (t * 0.05 + hash(i) ) % 1;
      const x = (hash(i + 7) * W + t * (4 + hash(i + 3) * 6)) % (W + 40) - 20;
      const y = 120 + hash(i + 9) * 220 - u * 40;
      const s = 8 + Math.round(hash(i + 5) * 14);
      g.globalAlpha = 0.16 * sm;
      R(g, x + 2, y, s - 4, Math.round(s * 0.7), '#c8d0d8'); R(g, x, y + 2, s, Math.round(s * 0.7) - 4, '#c8d0d8');
    }
    g.globalAlpha = 1;
  }

  function buildExterior() {
    const [c, g] = mk(W, H);
    const r = (x, y, w, h, k) => R(g, x, y, w, h, k);
    const rnd = seeded(31);
    ['#05071a', '#0a0f2a', '#0f1740', '#162058', '#1e2b6e'].forEach((col, i) => r(0, i * 50, W, 50, col));
    r(0, 250, W, 30, '#1e2b6e');
    for (let i = 0; i < 70; i++) { const x = Math.floor(rnd() * W); const y = Math.floor(rnd() * 230); r(x, y, 1, 1, rnd() < 0.25 ? '#ffd23f' : '#ffffff'); }
    for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) if (x * x + y * y <= 121) r(178 + x, 70 + y, 1, 1, '#fff6cc');
    for (let x = 0; x < W; x++) r(x, 236 + Math.round(Math.sin(x / 21) * 6 + Math.sin(x / 7) * 2), 1, 60, '#9fb4e0');
    // casa grande no meio
    const hx = 44;
    const hw = 128;
    r(hx + 88, 140, 14, 40, '#7a3022'); r(hx + 86, 136, 18, 6, '#ffffff');
    r(hx, 196, hw, 96, '#8a3a2a');
    for (let y = 200, k = 0; y < 292; y += 6, k++) { r(hx, y, hw, 1, '#6a2a1e'); for (let x = hx + (k % 2) * 6; x < hx + hw; x += 12) r(x, y - 5, 1, 5, '#6a2a1e'); }
    for (let y = 146; y <= 202; y++) { const half = Math.round(((y - 146) / 56) * (hw / 2 + 12)); r(hx + hw / 2 - half, y, half * 2, 1, y < 198 ? '#ffffff' : '#c8d8f0'); }
    // janelas acesas (silhuetas desenhadas por cima a cada quadro)
    [[hx + 12, 212], [hx + 86, 212]].forEach(([x, y]) => { r(x - 2, y - 2, 34, 30, '#b0603a'); r(x, y, 30, 26, '#ffd24a'); r(x, y, 30, 5, '#fff3a0'); r(x - 3, y + 26, 36, 3, '#ffffff'); });
    r(hx + 54, 248, 22, 44, '#5a2a10'); r(hx + 56, 250, 18, 42, '#7a3b0f'); r(hx + 70, 270, 2, 2, '#ffd700');
    for (let a = 0; a < 16; a++) r(Math.round(hx + 65 + Math.cos((a / 16) * Math.PI * 2) * 6), Math.round(260 + Math.sin((a / 16) * Math.PI * 2) * 6), 2, 2, '#1f5c2e');
    // pinheiros
    const pine = (cx, b, h) => { for (let i = 0; i < h; i++) { const w = Math.round(1 + (i % 12) * 0.9 + i * 0.25); r(cx - w, b - h + i, w * 2 + 1, 1, '#14402a'); if (i % 12 < 2) r(cx - w, b - h + i, w * 2 + 1, 1, '#e8f0ff'); } r(cx - 2, b, 5, 6, '#4a2a12'); };
    pine(18, 296, 70); pine(200, 292, 62);
    r(0, 292, W, H - 292, '#e8f0ff');
    for (let x = 0; x < W; x++) r(x, 292 + Math.round(Math.sin(x / 13) * 2), 1, 3, '#ffffff');
    for (let i = 0; i < 16; i++) r(hx + 52 - i, 292 + i, 26 + i * 2, 1, i % 2 ? '#fff3c0' : '#fff8dc');
    SET.exterior = c;
  }

  // ---------- Câmera, faixas e caixas de fala ----------
  const [WC, WG] = mk(W, H); // mundo do plano atual

  // Mostra o mundo com zoom inteiro (1x plano aberto, 2x close); cx, cy = canto do recorte
  function flush(ctx, cam) {
    const z = cam.z || 1;
    const cw = W / z;
    const chh = H / z;
    const cx = Math.round(clamp(cam.x || 0, 0, W - cw));
    const cy = Math.round(clamp(cam.y || 0, 0, H - chh));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(WC, cx, cy, cw, chh, 0, 0, W, H);
  }
  function bars(ctx, p) {
    const h = Math.round(BAR * ease('out3', p));
    if (h <= 0) return;
    R(ctx, 0, 0, W, h, '#07050d');
    R(ctx, 0, H - h, W, h, '#07050d');
  }

  const NAME = { gio: ['GIO NOEL', '#c0202b'], doutor: ['DOUTOR VARICOCELE', '#7a1f2b'] };
  // Caixa de fala com o nome de quem fala; o texto aparece letra por letra
  function speech(ctx, fala, t, o) {
    if (t < 0) return null;
    const F = FALAS[fala];
    const small = !!F.aparte;
    const size = small ? 12 : 15;
    const lh = small ? 13 : 16;
    const lines = F.texto;
    const total = lines.join('').length;
    const cps = small ? 10 : 17;
    const shown = Math.floor(Math.max(0, t - 0.18) * cps);
    const p = ease('back', t / 0.18);
    const bw = o.w;
    const bh = 12 + lines.length * lh;
    const x = o.x;
    const y = o.y;
    const hh = Math.max(3, Math.round(bh * Math.min(1.05, p)));
    const yy = y + Math.round((bh - hh) / 2);
    const paper = small ? '#efe6d2' : '#fff6e2';
    R(ctx, x + 2, yy - 2, bw - 4, hh + 4, INK); R(ctx, x - 2, yy + 2, bw + 4, hh - 4, INK); R(ctx, x, yy, bw, hh, INK);
    R(ctx, x + 2, yy, bw - 4, hh, paper); R(ctx, x, yy + 2, bw, hh - 4, paper);
    if (o.tail != null && p >= 1) for (let i = 0; i < 6; i++) { R(ctx, o.tail - 6 + i - 1, yy + hh + i, Math.max(2, 14 - 2 * i), 1, INK); R(ctx, o.tail - 6 + i, yy + hh - 1 + i, Math.max(1, 12 - 2 * i), 1, paper); }
    if (p >= 1) {
      if (!small) {
        const [nm, col] = NAME[F.quem];
        const sp = textSprite(nm, '#ffffff', 10, 0, INK);
        const tw = sp.w - sp.pad * 2;
        R(ctx, x + 6, yy - 9, tw + 10, 13, INK); R(ctx, x + 7, yy - 8, tw + 8, 11, col);
        txt(ctx, nm, x + 11, yy - 9, '#ffffff', 10);
      }
      let n = shown;
      lines.forEach((l, i) => { txt(ctx, l.slice(0, Math.max(0, n)), x + (o.center ? bw / 2 : 9), yy + 5 + i * lh, small ? '#5a4a40' : INK, size, o.center ? 'center' : 'left'); n -= l.length; });
      if (shown >= total && Math.floor(t * 2.5) % 2) for (let i = 0; i < 3; i++) R(ctx, x + bw - 10 + i, yy + hh - 6 + i, 5 - 2 * i, 1, INK);
    }
    return { talking: shown < total && p >= 1 };
  }

  // Letreiro grande com contorno, entrando com "pop"
  function title(ctx, str, y, t, size = 24, col = '#ffd700', out = '#7a1030') {
    if (t < 0) return;
    const p = ease('back', t / 0.35);
    ctx.save();
    ctx.translate(W / 2, y);
    const s = Math.max(0.05, p);
    ctx.scale(s, s);
    txt(ctx, str, 0, -size * 0.6, col, size, 'center', 2, out);
    ctx.restore();
  }

  // ---------- Cenas ----------
  // Cada plano: de, ate (s), cam (fixa ou função de t), e desenha(g, t) no mundo e hud(ctx, t) por cima.
  const fade = (ctx, a, col = '#000') => { if (a <= 0) return; ctx.globalAlpha = clamp(a); R(ctx, 0, 0, W, H, col); ctx.globalAlpha = 1; };
  const BL = (k, t) => blinking(t, { gio: 1, doutor: 2, ze: 3, irma: 4 }[k]);
  const breathF = (t, ph = 0) => (Math.sin(t * 2.6 + ph) > 0.2 ? 1 : 0);
  const walkF = (x) => Math.floor(Math.abs(x) / 3) % 6;

  // Abertura (~19 s)
  function abertura() {
    const shots = [];
    const D = { x: 194 };
    const fala = (id, t0) => ({ id, t0 });
    shots.push({ // 1. sala aconchegante
      de: 0, ate: 2.6, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        salaLive(g, t, { ball: t > 1.4 ? '#e2433b' : '#c8c0b8' });
        piano(g, 58, 326, t, true); stool(g, 100, 336);
        actor(g, 'irma', 100, 336, { pose: 'piano', f: Math.floor(t * 6), expr: t > 1.8 ? 'feliz' : null, blink: BL('irma', t) });
        actor(g, 'ze', 28, 344, { pose: 'paint', f: Math.floor(t * 5), expr: 'feliz', look: 'L', blink: BL('ze', t) });
        sack(g, 178, 340, t < 1.3 ? 'open' : 'closed');
        const tie = t < 1.3;
        actor(g, 'gio', 152, 342, { pose: tie ? 'tie' : 'proud', f: tie ? Math.floor(t * 8) : breathF(t), expr: tie ? 'neutro' : 'orgulhoso', look: tie ? 'R' : null, blink: BL('gio', t) });
      },
    });
    shots.push({ // 2. a luz falha, a porta range, a sombra
      de: 2.6, ate: 4.8, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        const off = t > 2.85 && !(t > 3.0 && t < 3.1) && !(t > 3.25 && t < 3.32);
        const door = ease('out3', seg(t, 3.7, 4.2));
        salaLive(g, t, { ball: '#e2433b', lights: !off, fire: off ? 0.5 : 1, door });
        piano(g, 58, 326, t, !off); stool(g, 100, 336);
        const e = off ? 'surpreso' : null;
        const h1 = hop(t, 2.95, 7);
        actor(g, 'irma', 100, 336, { pose: off ? 'idle' : 'piano', f: breathF(t, 1), expr: e, look: t > 3.8 ? 'R' : null, jump: h1.y, sq: h1.sq });
        const h2 = hop(t, 2.9, 10);
        actor(g, 'ze', 28, 344, { pose: off ? 'armsUp' : 'paint', f: 0, expr: e, look: t > 3.8 ? 'R' : null, jump: h2.y, sq: h2.sq });
        sack(g, 178, 340, 'closed');
        const h3 = hop(t, 3.0, 6);
        actor(g, 'gio', 152, 342, { pose: 'idle', f: breathF(t), expr: e, look: t > 3.8 ? 'R' : null, jump: h3.y, sq: h3.sq });
        if (off) {
          darkness(g, 0.7, false, [[120, 300, 58, 1], [193, 300, door * 60, door]]);
          glow(g, 120, 304, 40, '#ff7a2a', 0.5);
          if (door > 0.1) {
            g.globalAlpha = 0.3 * door;
            for (let y = 0; y < 22; y++) R(g, DOOR.x - y * 3 * door, DOOR.y + DOOR.h + y - 8, DOOR.w + y * 3.2, 1, '#a8c4ff');
            g.globalAlpha = 1;
            salaDoorOnly(g, t, door);
            if (t > 4.2) { const p = actor(g, 'doutor', D.x, 330, { pose: 'mug', f: 0, sil: true, noShadow: true }); steam(g, p.R[0] + 3, p.R[1] - 4, t, 4, 0.8); }
          }
        }
      },
      hud(ctx, t) { if (t > 3.75 && t < 4.4) txt(ctx, 'NHÉÉÉC...', 190, 214, '#cfd8ff', 12, 'right', 1, INK); },
    });
    shots.push({ // 3. ele entra e dá um gole demorado; todos esperam
      de: 4.8, ate: 7.4, cam: (t) => (t < 5.6 ? { x: 0, y: 0, z: 1 } : { x: 108, y: 210, z: 2 }),
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', lights: false, fire: 0.5, door: 1 });
        piano(g, 58, 326, t, false); stool(g, 100, 336);
        actor(g, 'irma', 100, 336, { pose: 'idle', f: breathF(t, 1), expr: 'surpreso', look: 'R', blink: BL('irma', t) });
        actor(g, 'ze', 28, 344, { pose: 'idle', f: breathF(t, 2), expr: 'surpreso', look: 'R', blink: BL('ze', t) });
        sack(g, 178, 340, 'closed');
        actor(g, 'gio', 152, 342, { pose: 'idle', f: breathF(t), expr: 'surpreso', look: 'R', blink: BL('gio', t) });
        const x = track([[4.8, D.x], [5.6, 184, 'out']], t);
        const sipping = t > 5.9 && t < 6.9;
        const p = actor(g, 'doutor', x, 338, { pose: t < 5.6 ? 'walk' : sipping ? 'sip' : 'mug', f: t < 5.6 ? walkF(x) : breathF(t), expr: sipping ? 'saboreia' : null, blink: BL('doutor', t) });
        if (!sipping) steam(g, p.R[0] + 3, p.R[1] - 4, t);
        darkness(g, 0.6, false, [[120, 300, 58, 1], [193, 300, 60, 1]]);
        glow(g, 120, 304, 40, '#ff7a2a', 0.45);
      },
      hud(ctx, t) { if (t > 6.0 && t < 6.9) { const p = ease('back', seg(t, 6.0, 6.15)); txt(ctx, 'SLUUURP', 170, 92 - p * 10, '#ffd36b', 18, 'center', 1, INK); } },
    });
    shots.push({ // 4. "Natal? Só depois do meu café."
      de: 7.4, ate: 10.0, cam: { x: 108, y: 210, z: 2 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', lights: false, fire: 0.5, door: 1 });
        sack(g, 178, 340, 'closed');
        actor(g, 'gio', 152, 342, { pose: 'idle', f: breathF(t), expr: 'surpreso', look: 'R', blink: BL('gio', t) });
        const talk = this._talk;
        const p = actor(g, 'doutor', 184, 338, { pose: 'mug', f: breathF(t), expr: t > 9.2 ? 'ironico' : null, mouth: talk && Math.floor(t * 9) % 2 ? 'open' : null, blink: BL('doutor', t) });
        steam(g, p.R[0] + 3, p.R[1] - 4, t);
        darkness(g, 0.55, false, [[120, 300, 58, 1], [193, 300, 60, 1]]);
        glow(g, 120, 304, 40, '#ff7a2a', 0.4);
      },
      hud(ctx, t) { const s = speech(ctx, 'cafe', t - 7.6, { x: 12, y: 60, w: 192, tail: 150 }); this._talk = s && s.talking; },
    });
    shots.push({ // 5. a luz volta; puxa, escorrega, disfarça e sai arrastando
      de: 10.0, ate: 13.4, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', door: 1 });
        piano(g, 58, 326, t, false); stool(g, 100, 336);
        const shock = t > 11.3 ? 'bravo' : 'surpreso';
        actor(g, 'irma', 100, 336, { pose: 'idle', f: breathF(t, 1), expr: shock, look: 'R', blink: BL('irma', t) });
        actor(g, 'ze', 28, 344, { pose: t > 11.3 ? 'cover' : 'idle', f: breathF(t, 2), expr: shock, look: 'R', blink: BL('ze', t) });
        actor(g, 'gio', 156, 342, { pose: 'idle', f: breathF(t), expr: shock, look: 'R', blink: BL('gio', t) });
        let dx = 194;
        let pose = 'pull';
        let f = Math.floor(t * 10) % 2;
        let ex = 'bravo';
        let sx = 178;
        let tilt = Math.round(Math.sin(t * 30));
        if (t >= 11.0 && t < 11.6) { pose = 'slip'; ex = 'surpreso'; f = 0; }
        else if (t >= 11.6 && t < 12.2) { pose = 'dust'; ex = 'ironico'; f = Math.floor(t * 6); }
        else if (t >= 12.2) { pose = 'drag'; ex = 'orgulhoso'; dx = track([[12.2, 194], [13.4, 236, 'in']], t); f = walkF(dx); sx = dx - 18; tilt = 3; }
        const p = actor(g, 'doutor', dx, pose === 'slip' ? 340 : 338, { pose, f, expr: ex, blink: BL('doutor', t), jump: pose === 'slip' ? Math.round(Math.sin(seg(t, 11.0, 11.25) * Math.PI) * 6) : 0 });
        sack(g, sx, 340, 'closed', pose === 'pull' || pose === 'drag' ? tilt : 0);
        if (pose === 'pull' || pose === 'drag') { const [hx, hy] = p.R; limb(g, hx, hy + 1, sx + 2, 312, 1, '#ffd700'); }
        if (pose === 'drag' || pose === 'dust') { const m = pose === 'drag' ? p.L : p.L; drawMug(g, m[0] - 2, m[1] + 1); steam(g, m[0] - 1, m[1] - 4, t); }
        if (pose === 'slip' && t < 11.3) { for (let i = 0; i < 5; i++) R(g, dx - 10 + i * 5, 338 - Math.round(seg(t, 11.05, 11.3) * (4 + i)), 2, 2, '#d8c8b0'); }
      },
    });
    shots.push({ // 6a. "Esse saco não é seu!"
      de: 13.4, ate: 15.2, cam: { x: 96, y: 190, z: 2 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', door: 1 });
        const x = track([[13.4, 148], [13.7, 156, 'back']], t);
        const talk = this._talk;
        actor(g, 'gio', x, 342, { pose: t > 13.6 ? 'point' : 'idle', f: 0, expr: 'bravo', mouth: talk && Math.floor(t * 9) % 2 ? 'shout' : null, look: 'R', blink: BL('gio', t) });
      },
      hud(ctx, t) { const s = speech(ctx, 'saco', t - 13.75, { x: 22, y: 64, w: 172, tail: 120 }); this._talk = s && s.talking; },
    });
    shots.push({ // 6b. tudo para; vira para a câmera: "(Lá ele)"; Zé e a irmã se olham
      de: 15.2, ate: 17.6, cam: (t) => (t < 16.9 ? { x: 102, y: 240, z: 2 } : { x: 8, y: 230, z: 2 }),
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', door: 1 });
        piano(g, 58, 326, t, false); stool(g, 100, 336);
        actor(g, 'irma', 100, 336, { pose: 'idle', f: breathF(t, 1), expr: t > 17.1 ? 'surpreso' : null, look: t > 17.0 ? 'L' : 'R', blink: BL('irma', t) });
        actor(g, 'ze', 28, 344, { pose: 'idle', f: breathF(t, 2), expr: t > 17.1 ? 'surpreso' : null, look: t > 17.0 ? 'R' : 'R', blink: BL('ze', t) });
        const turned = t > 15.6;
        actor(g, 'gio', 156, 342, { pose: 'idle', f: breathF(t), expr: turned ? 'ironico' : 'bravo', look: turned ? null : 'R', blink: turned ? false : BL('gio', t) });
      },
      hud(ctx, t) { if (t < 16.9) speech(ctx, 'laEle', t - 15.9, { x: 128, y: 92, w: 70, tail: 150, center: true }); },
    });
    shots.push({ // 6c. ajeita o gorro: "Vamo nessa!"
      de: 17.6, ate: 19.0, cam: { x: 102, y: 230, z: 2 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', door: 1 });
        const talk = this._talk;
        actor(g, 'gio', 156, 342, { pose: t < 18.0 ? 'hatfix' : 'proud', f: Math.floor(t * 8) % 2, expr: 'decidido', mouth: talk && Math.floor(t * 9) % 2 ? 'open' : null, blink: BL('gio', t) });
      },
      hud(ctx, t) { const s = speech(ctx, 'vamo', t - 17.95, { x: 22, y: 78, w: 118, tail: 110 }); this._talk = s && s.talking; },
    });
    shots.push({ // 7. corre, volta para pegar um pudim e sai de novo
      de: 19.0, ate: 21.2, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', door: 1 });
        piano(g, 58, 326, t, false); stool(g, 100, 336);
        R(g, 66, 279, 12, 2, '#d8dcff'); if (t < 20.0) drawPudim(g, 67, 270); // pudim em cima do piano
        actor(g, 'irma', 100, 336, { pose: 'idle', f: breathF(t, 1), expr: 'feliz', look: 'R', blink: BL('irma', t) });
        actor(g, 'ze', 28, 344, { pose: 'armsUp', f: 0, expr: 'feliz', look: 'R', blink: BL('ze', t) });
        let x;
        let dir = 1;
        let hold = null;
        if (t < 19.6) x = track([[19.0, 156], [19.6, 232, 'in']], t);
        else if (t < 20.2) { x = track([[19.75, 232], [20.15, 84, 'out']], t); dir = -1; }
        else { x = track([[20.25, 84], [20.9, 232, 'in']], t); hold = 'pudim'; }
        if (t >= 19.6 && t < 19.75) x = 240;
        actor(g, 'gio', x, 342, { pose: 'run', f: walkF(x), dir, hold, expr: hold ? 'feliz' : 'decidido', blink: BL('gio', t) });
      },
    });
    return { dur: 21.2, shots };
  }

  // Porta aberta desenhada de novo por cima do escuro, para a luz de fora aparecer
  function salaDoorOnly(g, t, open) {
    g.save();
    g.beginPath();
    g.rect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    g.clip();
    R(g, DOOR.x, DOOR.y, DOOR.w, DOOR.h, '#4a64a8');
    R(g, DOOR.x, DOOR.y + DOOR.h - 8, DOOR.w, 8, '#b8c8e8');
    for (let i = 0; i < 9; i++) R(g, DOOR.x + 1 + ((i * 13) % 32), DOOR.y + 2 + ((i * 29 + t * 22) % (DOOR.h - 10)), 1, 1, '#ffffff');
    const dw = Math.max(4, Math.round(DOOR.w * (1 - open * 0.86)));
    R(g, DOOR.x, DOOR.y, dw, DOOR.h, '#3a1a20');
    g.restore();
  }

  // Final (~30 s, mais créditos)
  function final() {
    const shots = [];
    shots.push({ // 8. consultório depois da explosão; a caneca vazia solta uma gota
      de: 0, ate: 3.6, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        consultorioLive(g, t);
        const flip = t > 1.6;
        const p = actor(g, 'doutor', 108, 340, { pose: flip ? 'mugFlip' : 'sitFloor', hold: 'mug', f: breathF(t), expr: 'triste', messy: true, look: flip ? 'U' : 'D', blink: BL('doutor', t) });
        if (flip) {
          const u = seg(t, 2.2, 2.8);
          if (u > 0 && u < 1) { const y = p.R[1] + 2 + Math.round(ease('in', u) * 36); R(g, p.R[0] + 1, y, 1, 2, '#6b3b1e'); }
          if (t > 2.8 && t < 3.1) { R(g, p.R[0] - 1, p.R[1] + 39, 1, 1, '#6b3b1e'); R(g, p.R[0] + 3, p.R[1] + 39, 1, 1, '#6b3b1e'); }
        }
      },
      hud(ctx, t) { if (t > 2.8 && t < 3.4) txt(ctx, 'plic.', 124, 250, '#cfd8ff', 10, 'left'); },
    });
    shots.push({ // 9. close: "Eu só queria ser um bom guri."
      de: 3.6, ate: 7.6, cam: { x: 54, y: 214, z: 2 },
      desenha(g, t) {
        consultorioLive(g, t, { smoke: 0.6 });
        const talk = this._talk;
        actor(g, 'doutor', 108, 340, { pose: 'sitFloor', hold: 'mug', f: breathF(t), expr: 'triste', messy: true, look: 'D', mouth: talk && Math.floor(t * 8) % 2 ? 'open' : null, blink: BL('doutor', t) });
        darkness(g, 0.45, true, [[108, 300, 44, 0.8]]);
      },
      hud(ctx, t) { const s = speech(ctx, 'guri', t - 4.3, { x: 30, y: 56, w: 156, tail: 108 }); this._talk = s && s.talking; },
    });
    shots.push({ // 10. facho dourado; o Gio herói estende a mão
      de: 7.6, ate: 12.6, cam: (t) => (t < 8.6 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 220, z: 2 }),
      desenha(g, t) {
        consultorioLive(g, t, { smoke: 0.7 });
        const beam = ease('out3', seg(t, 8.0, 8.5));
        if (beam > 0) {
          g.globalAlpha = 0.35 * beam;
          for (let y = 0; y < 340; y++) R(g, 10 + y * 0.08, y, 50 + y * 0.12, 1, '#ffd36b');
          g.globalAlpha = 1;
          for (let i = 0; i < 14; i++) { const u = (t * 0.3 + hash(i)) % 1; R(g, 20 + hash(i + 1) * 60, 340 - u * 300, 1, 1, '#fff6cc'); }
        }
        const hx = track([[8.0, -20], [8.6, 46, 'out']], t);
        if (t > 8.0) {
          const p = actor(g, 'gio', hx, 340, { pose: t > 9.3 ? 'hero' : 'walk', f: t > 9.3 ? Math.floor(t * 8) : walkF(hx), expr: 'decidido', mouth: this._talk && Math.floor(t * 9) % 2 ? 'open' : null, blink: BL('gio', t) });
          if (t > 8.6) for (let i = 0; i < 6; i++) { const a = t * 2 + i; if (Math.floor(t * 6 + i) % 3) R(g, p.R[0] - 30 + Math.round(Math.cos(a) * 24) + 30, p.headY + 20 + Math.round(Math.sin(a * 1.3) * 26), 1, 1, '#fff6cc'); }
        }
        actor(g, 'doutor', 108, 340, { pose: 'sitFloor', hold: 'mug', f: breathF(t), expr: t > 8.3 ? 'surpreso' : 'triste', messy: true, look: 'L', blink: BL('doutor', t) });
      },
      hud(ctx, t) { const s = speech(ctx, 'presente', t - 9.7, { x: 20, y: 50, w: 176, tail: 70 }); this._talk = s && s.talking; },
    });
    shots.push({ // 11. segura a mão, levanta e devolve o saco, envergonhado
      de: 12.6, ate: 16.0, cam: { x: 32, y: 214, z: 2 },
      desenha(g, t) {
        consultorioLive(g, t, { smoke: 0.5 });
        const up = t > 13.4;
        actor(g, 'gio', 70, 340, { pose: up ? (t > 14.2 ? 'idle' : 'reach') : 'reach', f: breathF(t), expr: 'feliz', blink: BL('gio', t) });
        const give = t > 14.2;
        if (!up) actor(g, 'doutor', 108, 340, { pose: 'handUp', f: 0, expr: 'surpreso', messy: true, look: 'L' });
        else {
          const p = actor(g, 'doutor', 104, 340, { pose: give ? 'giveSack' : 'idle', f: breathF(t), expr: 'envergonhado', messy: true, look: 'L', blink: BL('doutor', t) });
          if (give) sack(g, p.L[0] - 6, 340, 'closed');
          else sack(g, 150, 340, 'closed');
        }
      },
    });
    shots.push({ // 12. o presente dele: o Zé pinta a caneca e respinga no nariz
      de: 16.0, ate: 20.6, cam: { x: 54, y: 200, z: 2 },
      desenha(g, t) {
        consultorioLive(g, t, { smoke: 0.4 });
        const painted = t > 17.6;
        const nose = t > 17.8;
        const smile = t > 19.4;
        const p = actor(g, 'doutor', 116, 340, { pose: 'mug', f: breathF(t), expr: smile ? 'feliz' : nose ? 'serio' : 'envergonhado', messy: true, paint: nose, look: t < 17.8 ? 'L' : null, blink: BL('doutor', t) });
        if (painted) drawMug(g, p.R[0] + 3, p.R[1] + 1, true);
        const zx = track([[16.0, 40], [16.4, 84, 'back']], t);
        const h = hop(t, 16.1, 10);
        actor(g, 'ze', zx, 340, { pose: t > 16.6 && t < 17.8 ? 'flourish' : 'paint', f: Math.floor(t * 12), expr: 'feliz', jump: h.y, sq: h.sq, blink: BL('ze', t) });
        if (t > 17.6 && t < 18.0) { const u = seg(t, 17.6, 17.8); R(g, 96 + u * 20, 300 - Math.sin(u * Math.PI) * 14, 2, 2, '#e2433b'); }
        if (t > 16.7 && t < 17.7) for (let i = 0; i < 5; i++) { const a = t * 14 + i; R(g, p.R[0] + 4 + Math.round(Math.cos(a) * 8), p.R[1] + Math.round(Math.sin(a) * 8), 1, 1, ['#e2433b', '#2f9e4e', '#ffd23f', '#3a8ae8', '#f4efe6'][i]); }
      },
    });
    shots.push({ // 13. ceia na sala; o arroz com uva passa chega ao Gio
      de: 20.6, ate: 26.0, cam: (t) => (t < 23.4 ? { x: 0, y: 0, z: 1 } : { x: 78, y: 214, z: 2 }),
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b' });
        piano(g, 4, 326, t, true); stool(g, 46, 336);
        actor(g, 'irma', 46, 336, { pose: 'piano', f: Math.floor(t * 6), expr: 'feliz', blink: BL('irma', t) });
        const sick = t > 23.6;
        actor(g, 'ze', 92, 330, { pose: 'table', f: breathF(t, 2), expr: 'feliz', look: sick ? 'R' : null, blink: BL('ze', t) });
        actor(g, 'gio', 132, 330, { pose: t > 24.3 ? 'push' : 'table', f: Math.floor(t * 3), expr: sick ? 'enjoado' : 'feliz', look: t > 23.0 && t < 23.6 ? 'D' : null, blink: sick ? false : BL('gio', t) });
        actor(g, 'doutor', 172, 330, { pose: 'tableMug', f: breathF(t, 3), expr: 'feliz', hat: 'torto', paint: true, blink: BL('doutor', t) });
        table(g, t);
        const ax = track([[22.0, 96], [23.0, 128, 'out'], [24.3, 128], [25.4, 148, 'io']], t);
        drawArroz(g, Math.round(ax) - 5, 318);
        if (t > 23.6) for (let i = 0; i < 3; i++) R(g, ax - 3 + i * 4 + (Math.floor(t * 6) % 2), 312 - i % 2, 1, 2, '#4cff3b');
      },
    });
    shots.push({ // 14. a casa vista de fora, com neve: FELIZ NATAL!
      de: 26.0, ate: 30.0, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) {
        exteriorLive(g, t);
      },
      hud(ctx, t) { title(ctx, LETREIROS.natal, 96, t - 27.0, 28); },
    });
    return { dur: 30.0, shots };
  }

  function table(g, t) {
    R(g, 64, 318, 140, 4, INK); R(g, 64, 321, 140, 20, '#c0404a'); R(g, 64, 321, 140, 3, '#e86068');
    for (let x = 68; x < 204; x += 10) R(g, x, 336, 4, 5, '#a02a36');
    R(g, 64, 318, 140, 3, '#f4efe6');
    // pratos e comida
    [[92, 316], [132, 316], [172, 316]].forEach(([x, y]) => { R(g, x - 7, y, 14, 2, '#d8dcff'); });
    R(g, 106, 306, 14, 9, '#a85a2a'); R(g, 108, 304, 10, 3, '#c87a3a'); R(g, 104, 313, 18, 2, '#d8dcff'); // peru
    R(g, 154, 306, 3, 10, '#2f6a3a'); R(g, 154, 304, 3, 2, '#e8c060'); // garrafa
    drawPudim(g, 186, 306);
    for (let i = 0; i < 2; i++) { R(g, 82 + i * 70, 300, 2, 12, '#f4efe6'); R(g, 82 + i * 70 + (Math.floor(t * 7 + i) % 2), 297, 2, 3, '#ffb52e'); }
  }

  function exteriorLive(g, t) {
    g.drawImage(SET.exterior, 0, 0);
    // silhuetas felizes nas janelas
    const hx = 44;
    [[hx + 18, 'gio'], [hx + 92, 'doutor']].forEach(([x], i) => {
      const b = Math.round(Math.sin(t * 4 + i) * 1);
      R(g, x, 224 + b, 8, 8, '#c0702a'); R(g, x - 2, 232 + b, 12, 6, '#c0702a');
      R(g, x + 12, 226 - b, 7, 7, '#c0702a'); R(g, x + 10, 233 - b, 11, 5, '#c0702a');
    });
    R(g, hx + 18, 222, 8, 3, '#c0202b');
    for (let i = 0; i < 70; i++) {
      const x = (hash(i) * W + Math.sin(t + i) * 6 + t * 3) % W;
      const y = (hash(i + 50) * H + t * (14 + hash(i + 9) * 16)) % H;
      R(g, x, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2, '#ffffff');
    }
  }

  // Créditos: sobem cada vez mais rápido; nos cantos, reações cada vez mais incrédulas
  function creditos() {
    const n = CREDITOS.length;
    // tempo em que cada cargo passa pelo meio: intervalos encurtando
    const times = [];
    let at = 0.6;
    for (let i = 0; i < n; i++) { times.push(at); at += Math.max(0.55, 2.3 * Math.pow(0.8, i)); }
    const elencoT = at + 0.6;
    const dur = elencoT + 7.5;
    const shots = [{
      de: 0, ate: dur, cam: { x: 0, y: 0, z: 1 },
      desenha(g, t) { exteriorLive(g, t); darkness(g, 0.55); },
      hud(ctx, t) {
        // reação nos cantos: a cada nome igual, mais incrédulos
        const idx = times.filter((x) => x <= t).length;
        const lvl = Math.min(4, Math.floor(idx / 2));
        const exprs = ['neutro', 'surpreso', 'surpreso', 'envergonhado', 'enjoado'];
        if (t < elencoT) {
          corner(ctx, 'gio', 4, 300, t, exprs[lvl], lvl);
          corner(ctx, 'doutor', 164, 300, t, ['neutro', 'ironico', 'surpreso', 'surpreso', 'triste'][lvl], lvl);
          corner(ctx, 'ze', 4, 30, t, ['feliz', 'surpreso', 'surpreso', 'envergonhado', 'enjoado'][lvl], lvl);
          corner(ctx, 'irma', 164, 30, t, ['feliz', 'feliz', 'surpreso', 'surpreso', 'envergonhado'][lvl], lvl);
          for (let i = 0; i < n; i++) {
            const y = 200 - (t - times[i]) * 90 * (1 + i * 0.12);
            if (y < -30 || y > 400) continue;
            txt(ctx, CREDITOS[i][0], W / 2, y, '#ffd36b', 12, 'center', 1, INK);
            txt(ctx, CREDITOS[i][1], W / 2, y + 15, '#ffffff', 13, 'center', 1, INK);
          }
        } else {
          const u = t - elencoT;
          txt(ctx, 'ELENCO', W / 2, 52, '#ffd36b', 16, 'center', 1, INK);
          ELENCO.forEach(([nome, k, gag], i) => {
            const p = ease('back', seg(u, i * 0.9, i * 0.9 + 0.35));
            if (p <= 0) return;
            const y = 86 + i * 58;
            const x = Math.round(-60 + p * 72);
            ctx.drawImage(head(k, { expr: 'feliz', blink: BL(k, t) }), x - 4, y - 8, HEAD, HEAD);
            txt(ctx, nome, x + 54, y + 14, '#ffffff', 13, 'left', 1, INK);
            gagDraw(ctx, gag, x + 54, y + 30, t);
          });
          if (u > 5) title(ctx, LETREIROS.natal, 340, u - 5, 22);
        }
      },
    }];
    return { dur, shots };
  }

  function corner(ctx, k, x, y, t, expr, lvl) {
    const shake = lvl >= 3 ? Math.round(Math.sin(t * 30)) : 0;
    const bob = Math.round(Math.sin(t * 3 + x) * 1);
    ctx.drawImage(head(k, { expr, blink: lvl < 2 && BL(k, t) }), x + shake, y + bob, HEAD, HEAD);
    if (lvl >= 2) txt(ctx, lvl >= 4 ? '?!?!' : lvl >= 3 ? '?!' : '?', x + 44, y + 4, '#ffd36b', 12, 'left', 1, INK);
  }

  function gagDraw(ctx, gag, x, y, t) {
    if (gag === 'pudim') { drawPudim(ctx, x, y - 2); if (Math.floor(t * 4) % 2) R(ctx, x + 12, y, 2, 2, '#ffd700'); }
    if (gag === 'pinta') { const w = Math.round(((t * 20) % 60)); R(ctx, x, y + 2, Math.min(56, w), 3, ['#e2433b', '#2f9e4e', '#3a8ae8'][Math.floor(t) % 3]); }
    if (gag === 'nota') { const b = Math.round(Math.sin(t * 6) * 2); R(ctx, x, y + 4 + b, 3, 2, '#ffd36b'); R(ctx, x + 2, y - 2 + b, 1, 6, '#ffd36b'); R(ctx, x + 2, y - 2 + b, 3, 1, '#ffd36b'); R(ctx, x + 8, y + 2 - b, 3, 2, '#ffd36b'); R(ctx, x + 10, y - 4 - b, 1, 6, '#ffd36b'); }
    if (gag === 'gorro') { drawMug(ctx, x + 4, y + 2, true); steam(ctx, x + 5, y - 2, t, 3); }
  }

  // Secreta (~11 s): a caneca enfeitiçada
  function secreta() {
    const shots = [];
    const mugAt = { x: 120, y: 316 };
    const shakeMug = (t) => (t > 2.0 && t < 2.15 ? Math.round(Math.sin(t * 90)) : t > 2.8 && t < 3.4 ? Math.round(Math.sin(t * 110) * 2) : 0);
    shots.push({ // 15. sala vazia de madrugada; a caneca treme
      de: 0, ate: 3.6, cam: (t) => (t < 1.8 ? { x: 0, y: 0, z: 1 } : { x: 66, y: 222, z: 2 }),
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', lights: false, fire: 0.15 });
        smallTable(g);
        drawMug(g, mugAt.x + shakeMug(t), mugAt.y, true);
        darkness(g, 0.55, true, [[WIN.x + 25, WIN.y + 40, 70, 0.7], [mugAt.x, mugAt.y, 26, 0.6]]);
      },
    });
    shots.push({ // 16. dois olhos dentro do café
      de: 3.6, ate: 5.8, cam: { x: 93, y: 268, z: 2 },
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', lights: false, fire: 0.15 });
        smallTable(g);
        drawMug(g, mugAt.x, mugAt.y, true);
        const open = ease('out', seg(t, 3.9, 4.15));
        if (open > 0) { // olhos brilhando na superfície do café
          const h = Math.max(1, Math.round(open * 2));
          R(g, mugAt.x - 3, mugAt.y - 3, 7, 1, '#2a1208');
          R(g, mugAt.x - 2, mugAt.y - 3 - h + 1, 2, h, '#ffe14a'); R(g, mugAt.x + 1, mugAt.y - 3 - h + 1, 2, h, '#ffe14a');
          if (h > 1) { R(g, mugAt.x - 1, mugAt.y - 3, 1, 1, '#7a1f2b'); R(g, mugAt.x + 2, mugAt.y - 3, 1, 1, '#7a1f2b'); }
        }
        darkness(g, 0.5, true, [[mugAt.x, mugAt.y, 26, 0.7]]);
        if (open > 0) glow(g, mugAt.x, mugAt.y - 3, 8, '#ffe14a', 0.5 * open);
      },
      hud(ctx, t) { title(ctx, LETREIROS.ameaca, 120, t - 4.4, 18, '#ff5a5a', '#2a0610'); },
    });
    shots.push({ // 17. o Doutor passa sonolento, pega a caneca e bebe; os olhos acendem
      de: 5.8, ate: 9.6, cam: (t) => (t < 8.4 ? { x: 0, y: 0, z: 1 } : { x: 66, y: 212, z: 2 }),
      desenha(g, t) {
        salaLive(g, t, { ball: '#e2433b', lights: false, fire: 0.15 });
        smallTable(g);
        const x = track([[5.8, 230], [7.0, 134, 'lin']], t);
        const sip = t > 7.5 && t < 8.3;
        const lit = t > 8.0;
        const took = t > 7.2;
        if (!took) drawMug(g, mugAt.x, mugAt.y, true);
        const p = actor(g, 'doutor', x, 338, {
          pose: t < 7.0 ? 'sleepwalk' : sip ? 'sip' : 'mug', f: t < 7.0 ? walkF(x) : breathF(t), hold: took ? 'mug' : null,
          expr: lit ? 'enfeiticado' : sip ? 'saboreia' : 'sonolento', hat: 'torto',
        });
        if (took && !sip) drawMug(g, p.R[0] + 3, p.R[1] + 1, true);
        darkness(g, 0.55, true, [[WIN.x + 25, WIN.y + 40, 70, 0.7], [x, p.headY + 22, 40, 0.8]]);
        if (lit) glow(g, x, p.headY + 22, 10, '#ffe14a', 0.6);
      },
      hud(ctx, t) { if (t > 6.2 && t < 7.4) txt(ctx, 'zzz', 196, 220 - (t - 6.2) * 10, '#cfd8ff', 10, 'right'); },
    });
    shots.push({ // 18. tela preta: MODO INFINITO LIBERADO!
      de: 9.6, ate: 11.6, cam: { x: 0, y: 0, z: 1 },
      desenha(g) { R(g, 0, 0, W, H, '#000'); },
      hud(ctx, t) { title(ctx, LETREIROS.liberado, H / 2, t - 10.1, 17, '#ffd700', '#7a1030'); },
    });
    return { dur: 11.6, shots };
  }

  function smallTable(g) {
    R(g, 100, 318, 40, 3, INK); R(g, 101, 318, 38, 3, '#9a6032'); R(g, 104, 321, 3, 18, '#5a3418'); R(g, 133, 321, 3, 18, '#5a3418');
  }

  // ---------- Motor ----------
  let SCENES = null;
  let ready = false;

  function init(images) {
    Object.assign(imgs, images);
    buildBaseHeads();
    buildSala();
    buildConsultorio();
    buildExterior();
    SCENES = { abertura: abertura(), final: final(), creditos: creditos(), secreta: secreta() };
    ready = true;
    if (document.fonts) document.fonts.load(`20px ${FONT}`).then(() => { fontReady = true; textCache.clear(); }).catch(() => { fontReady = true; });
    else fontReady = true;
  }

  // Desenha o quadro da cena `name` no instante t (logo depois de init)
  function render(ctx, name, t) {
    const sc = SCENES[name];
    const sh = sc.shots.find((s) => t >= s.de && t < s.ate) || sc.shots[sc.shots.length - 1];
    WG.setTransform(1, 0, 0, 1, 0, 0);
    WG.imageSmoothingEnabled = false;
    sh.desenha.call(sh, WG, t);
    const cam = typeof sh.cam === 'function' ? sh.cam(t) : sh.cam;
    flush(ctx, cam);
    if (sh.hud) sh.hud.call(sh, ctx, t);
    if (name !== 'creditos') bars(ctx, name === 'abertura' ? seg(t, 0, 0.45) : 1);
    else bars(ctx, 1);
    skipButton(ctx);
  }
  function skipButton(ctx) {
    R(ctx, W - 50, 4, 46, 20, INK); R(ctx, W - 49, 5, 44, 18, '#3a2a48');
    txt(ctx, 'PULAR', W - 30, 7, '#ffffff', 11, 'center');
    for (let i = 0; i < 4; i++) R(ctx, W - 14 + i, 10 + i, 1, 8 - 2 * i, '#ffffff');
  }

  // Folha de personagens (só para conferir as poses e expressões)
  function sheet(ctx) {
    R(ctx, 0, 0, ctx.canvas.width, ctx.canvas.height, '#2a2238');
    const chars = ['gio', 'doutor', 'ze', 'irma'];
    const exprs = ['neutro', 'feliz', 'surpreso', 'bravo', 'triste', 'envergonhado', 'enjoado'];
    return { chars, exprs };
  }

  return {
    init, render, sheet, actor, head, actorSprite, EXPR, FALAS, CREDITOS,
    get scenes() { return SCENES; }, get ready() { return ready; },
    W, H, RES, AW, AH, FX, FY, HEAD,
  };
})();
