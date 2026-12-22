// Cutscenes do Gio Noel: abertura, final (com créditos) e cena secreta.
// Teatrinho 8 bits: corpos desenhados em código, cabeças tiradas dos sprites do jogo.
// Cada cena é função do tempo: dado um t, o quadro é sempre o mesmo.
// Teste: abra o jogo com ?cena=abertura&t=4.5 (parada em 4,5 s) ou ?cena=abertura (tocando).

// Falas finais, no máximo 2 linhas cada
const FALAS = {
  cafe: { quem: 'doutor', texto: ['Natal?', 'Só depois do meu café.'] },
  saco: { quem: 'gio', texto: ['Esse saco não é seu!'] },
  laEle: { quem: 'gio', texto: ['(Lá ele)'], aparte: true },
  vamo: { quem: 'gio', texto: ['Vamo nessa!'] },
  guri: { quem: 'doutor', texto: ['Eu só queria ser', 'um bom guri.'] },
  presente: { quem: 'gio', texto: ['Nunca é tarde para', 'resgatar seu presente.'] },
};
const LETREIROS = { natal: 'FELIZ NATAL!', ameaca: 'ISSO NÃO ACABOU.', liberado: ['MODO INFINITO', 'LIBERADO!'] };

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
// Elenco: [nome em até 2 linhas, personagem]
const ELENCO = [
  [['Gio Noel'], 'gio'],
  [['Zé', '(duende pintor)'], 'ze'],
  [['A duende', 'pianista'], 'irma'],
  [['Doutor', 'Varicocele'], 'doutor'],
];

const Cutscenes = (() => {
  'use strict';

  const W = 216;
  const H = 384;
  const RES = 2;
  const INK = '#22131a';
  const CHAO = 340; // linha dos pés
  const BARRA = 28; // altura das faixas pretas

  // Curvas e trilhas

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const EASE = {
    in: (x) => x * x,
    out: (x) => 1 - (1 - x) * (1 - x),
    out3: (x) => 1 - (1 - x) ** 3,
    io: (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)),
    back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, // passa do ponto e volta
  };
  const ease = (nome, x) => EASE[nome](clamp(x));

  // Valor de uma trilha no tempo t: [[t, valor, curva], ...].
  // Números interpolam até a chave; textos trocam na hora da chave.
  const ehTrilha = (v) => Array.isArray(v) && Array.isArray(v[0]);
  function val(trilha, t) {
    if (!ehTrilha(trilha)) return trilha;
    if (t <= trilha[0][0]) return trilha[0][1];
    for (let i = 1; i < trilha.length; i++) {
      const b = trilha[i];
      if (t >= b[0]) continue;
      const a = trilha[i - 1];
      if (typeof a[1] !== 'number' || typeof b[1] !== 'number') return a[1];
      return a[1] + (b[1] - a[1]) * ease(b[2] || 'io', (t - a[0]) / (b[0] - a[0]));
    }
    return trilha[trilha.length - 1][1];
  }

  const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    return [c, g];
  }
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // Círculo de pixels, sem suavização
  function disco(g, x, y, r) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      g.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1);
    }
  }
  // Desenho em linhas de texto: cada letra é uma cor
  function linhas(g, rows, cores, x, y) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (cores[r[i]]) R(g, x + i, y + j, 1, 1, cores[r[i]]); });
  }

  // Texto com a fonte pixel, recortado em alfa como no jogo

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
    if (!str) return;
    const sp = textSprite(str, color, size, outline, outlineColor);
    let tx = x - sp.pad;
    if (align === 'center') tx = x - sp.w / 2;
    else if (align === 'right') tx = x - sp.w + sp.pad;
    ctx.drawImage(sp.c, Math.round(tx * RES) / RES, Math.round((y - sp.pad) * RES) / RES, sp.w, sp.h);
  }

  // Rostos: recorte dos sprites 48x48 + expressões.
  // Coordenadas dos traços no próprio sprite; HX e HY são a folga do quadro da cabeça.

  const HX = 4;
  const HY = 10;
  const HEADW = 58;
  const HEADH = 60;
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const BRANCO = '#f4efe6';

  const FACE = {
    gio: {
      skin: '#f0c4aa', shade: '#d9a58d', ink: '#3d3a3a', white: BRANCO, lash: '#3a251c', lip: '#b8685f',
      keep: (x, y) => y <= 35 && x >= 9 && x <= 39,
      eyes: [[17, 24], [29, 24]], eyeW: 3, eyeH: 2, tipo: 'pequeno', eyeErase: [[16, 23, 5, 4], [28, 23, 5, 4]],
      browCol: '#3a251c', brows: [[15, 19, 6, 3], [27, 19, 7, 3]], inner: [20, 28],
      lipCols: ['#b8685f', '#d98c80'], mouthBox: [19, 30, 12, 4], mouth: [24, 32], cheeks: [[14, 28], [31, 28]],
      tracos: [[15, 18, 33, 28], [18, 29, 30, 32]], fixas: ['#f0c4aa', '#4a2f22'],
    },
    doutor: {
      skin: '#e8b594', shade: '#d39d82', ink: '#3a2418', white: '#f7f3ea', lash: '#17121a', lip: '#a85a52',
      keep: (x, y, c, claro) => y <= 35 && x >= 11 && x <= 37 && !(claro && x > 33),
      eyes: [[18, 21], [28, 21]], eyeW: 3, eyeH: 1, tipo: 'palpebra', eyeErase: [[17, 20, 5, 3], [27, 20, 5, 3]],
      browCol: '#2b1c17', brows: [[16, 15, 8, 5], [25, 15, 8, 5]], inner: [22, 26],
      lipCols: ['#a85a52'], mouthBox: [18, 28, 14, 3], mouthFill: '#d39d82', mouth: [24, 30], cheeks: [[16, 25], [30, 25]],
      tracos: [[17, 13, 31, 27], [18, 28, 30, 32]], fixas: ['#e8b594', '#d39d82'],
      // sobrancelha esquerda desenhada à mão; a direita é o espelho (x = 48 - x)
      formas: {
        up: [[17, 16], [18, 15], [19, 14], [20, 14], [21, 14], [22, 15], [18, 16], [19, 15], [20, 15], [21, 15]],
        relax: [[17, 18], [18, 17], [19, 16], [20, 16], [21, 16], [22, 17], [18, 18], [19, 17], [20, 17], [21, 17]],
        sad: [[17, 18], [18, 18], [19, 17], [20, 16], [21, 15], [22, 14], [18, 17], [19, 16], [20, 15], [21, 14]],
        flat: [[17, 18], [18, 18], [19, 18], [20, 18], [21, 18], [22, 18], [18, 17], [19, 17], [20, 17], [21, 17]],
      },
    },
    ze: {
      skin: '#f0c4aa', shade: '#d9a58d', ink: '#2b1a14', white: '#f7f3ea', lash: '#4a362b', lip: '#c06f68',
      keep: (x, y, c) => {
        if (y > 36) return false;
        if (x >= 33 && ['#e2433b', '#e8d3a8', '#b9c1cc', '#c08a4a'].includes(c)) return false; // pincel
        if (x >= 43) return false;
        return !(c === '#2a1a1a' && x >= 33 && y >= 21);
      },
      eyes: [[16, 24], [28, 24]], eyeW: 5, eyeH: 3, tipo: 'grande', eyeErase: [[16, 23, 5, 4], [28, 23, 5, 4]],
      browCol: '#7a5a48', brows: [[17, 20, 5, 3], [28, 20, 5, 3]], inner: [20, 28],
      lipCols: ['#c06f68', '#e2433b'], mouthBox: [19, 30, 14, 4], mouth: [24, 32], cheeks: [[15, 29], [31, 29]],
      tracos: [[16, 22, 33, 28], [16, 29, 31, 33]], fixas: ['#f0c4aa', '#6b5142'],
    },
    irma: {
      skin: '#f5ccb0', shade: '#dca890', ink: '#2e252c', white: '#ffffff', lash: '#2e252c', lip: '#c1695f',
      keep: (x, y, c) => y <= 36 && c !== '#233050',
      eyes: [[17, 23], [27, 23]], eyeW: 5, eyeH: 4, tipo: 'grande', eyeErase: [[17, 23, 5, 4], [27, 23, 5, 4]],
      browCol: '#5d3d28', brows: [[17, 20, 5, 2], [27, 20, 5, 2]], inner: [21, 27],
      lipCols: ['#c1695f'], mouthBox: [20, 29, 9, 3], mouth: [24, 31], cheeks: [[17, 29], [29, 29]],
      tracos: [[17, 20, 31, 27], [18, 28, 30, 32]], fixas: ['#f5ccb0', '#8a5e3b', '#b98b57'],
    },
  };

  // Expressões: olhos, sobrancelhas e boca, mais os extras
  const EXPR = {
    neutro: {},
    feliz: { eyes: 'happy', brows: 'relax', mouth: 'smile' },
    risonho: { eyes: 'happy', brows: 'up', mouth: 'grin' },
    surpreso: { eyes: 'wide', brows: 'up', mouth: 'o' },
    bravo: { eyes: 'angry', brows: 'angry', mouth: 'teeth' },
    triste: { eyes: 'sad', brows: 'sad', mouth: 'frown' },
    envergonhado: { eyes: 'down', brows: 'sad', mouth: 'wavy', blush: 1 },
    enjoado: { eyes: 'half', brows: 'sad', mouth: 'wavy', green: 1, sweat: 1 },
    ironico: { eyes: 'half', brows: 'smirk', mouth: 'smirk' },
    decidido: { brows: 'angry', mouth: 'smile' },
    esforco: { eyes: 'squeeze', brows: 'angry', mouth: 'teeth', sweat: 1 },
    disfarca: { eyes: 'half', brows: 'up', mouth: 'flat', sweat: 1 },
    segura: { eyes: 'wide', brows: 'flat', mouth: 'tight', blush: 1 },
    sonolento: { eyes: 'closed', brows: 'relax', mouth: 'flat' },
    enfeiticado: { eyes: 'glow', brows: 'up', mouth: 'grin' },
    saboreia: { eyes: 'happy', brows: 'up' },
    timido: { eyes: 'open', brows: 'sad', mouth: 'smile', blush: 1 },
    serio: { eyes: 'open', brows: 'angry', mouth: 'flat' },
    olhaPraBaixo: { eyes: 'down', brows: 'sad', mouth: 'frown' },
  };

  const imgs = {};
  const base = {};
  const POM = {}; // caixa do pompom de cada gorro
  const headCache = new Map();
  // Caches com limite: some o desenho mais antigo
  function guarda(cache, key, v, max) {
    if (cache.size >= max) cache.delete(cache.keys().next().value);
    cache.set(key, v);
    return v;
  }

  function buildHeads() {
    Object.entries({ gio: 'gio', doutor: 'vilao', ze: 'ze', irma: 'irma' }).forEach(([k, arq]) => {
      const F = FACE[k];
      const [c, g] = mk(HEADW, HEADH);
      g.drawImage(imgs[arq], HX, HY, 48, 48);
      const d = g.getImageData(HX, HY, 48, 48);
      const a = d.data;
      const pom = [99, 99, 0, 0];
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
        const i = (y * 48 + x) * 4;
        if (a[i + 3] < 128) { a[i + 3] = 0; continue; }
        a[i + 3] = 255;
        const cor = hex(a[i], a[i + 1], a[i + 2]);
        if (!F.keep(x, y, cor, a[i] > 200 && a[i + 1] > 200 && a[i + 2] > 190)) a[i + 3] = 0;
        if (y < 15 && x > 30 && a[i] > 215 && a[i + 1] > 170 && a[i + 2] < 80) {
          pom[0] = Math.min(pom[0], x - 1); pom[1] = Math.min(pom[1], y - 1); pom[2] = Math.max(pom[2], x + 1); pom[3] = Math.max(pom[3], y + 1);
        }
      }
      if (k === 'ze' || k === 'irma') POM[k] = pom;
      // Pixels transparentes dentro do rosto (brilho do olho e aba do gorro) viram cor
      const furos = k === 'irma' ? [[19, 24, 255, 255, 255], [29, 24, 255, 255, 255]] : k === 'gio' ? [22, 23, 24].map((x) => [x, 15, 207, 200, 189]) : [];
      furos.forEach(([x, y, r, gg, b]) => { const i = (y * 48 + x) * 4; a[i] = r; a[i + 1] = gg; a[i + 2] = b; a[i + 3] = 255; });
      g.putImageData(d, HX, HY);
      base[k] = c;
    });
  }

  // Pixel do rosto, em coordenadas do sprite
  const P = (g, x, y, c, w = 1, h = 1) => R(g, x + HX, y + HY, w, h, c);
  function troca(g, [bx, by, bw, bh], cores, para) {
    const d = g.getImageData(bx + HX, by + HY, bw, bh);
    const a = d.data;
    const [r, gg, b] = [1, 3, 5].map((i) => parseInt(para.slice(i, i + 2), 16));
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] && cores.includes(hex(a[i], a[i + 1], a[i + 2]))) { a[i] = r; a[i + 1] = gg; a[i + 2] = b; }
    }
    g.putImageData(d, bx + HX, by + HY);
  }

  function olho(g, F, lado, tipo, look) {
    if (tipo === 'open' && !look) return;
    const [x, y] = F.eyes[lado];
    const w = F.eyeW;
    const h = F.eyeH;
    const fora = lado ? x + w - 1 : x; // canto de fora
    const dentro = lado ? x : x + w - 1; // canto perto do nariz
    P(g, ...F.eyeErase[lado].slice(0, 2), F.skin, ...F.eyeErase[lado].slice(2));
    const lx = look === 'L' ? -1 : look === 'R' ? 1 : 0;
    const cx = x + Math.floor(w / 2);
    const base_ = y + h - 1;
    if (tipo === 'closed') { P(g, x, base_, F.lash, w); P(g, fora, base_ - 1, F.lash); return; }
    if (tipo === 'down') { P(g, x, base_, F.lash, w); P(g, x + 1, base_ + 1, F.shade, Math.max(1, w - 2)); return; }
    if (tipo === 'happy') {
      P(g, x - (w === 3 ? 1 : 0), base_, F.lash);
      P(g, x + w - 1 + (w === 3 ? 1 : 0), base_, F.lash);
      if (w === 3) P(g, x, base_ - 1, F.lash, 3);
      else { P(g, x + 1, base_ - 1, F.lash, w - 2); P(g, x + 2, base_ - 2, F.lash, w - 4); }
      return;
    }
    if (tipo === 'squeeze') { // apertado: > <
      P(g, fora, base_ - 2, F.lash); P(g, cx, base_ - 1, F.lash); P(g, dentro, base_, F.lash); P(g, fora, base_, F.lash);
      if (w > 3) { P(g, lado ? cx + 1 : cx - 1, base_ - 2, F.lash); P(g, lado ? cx + 1 : cx - 1, base_, F.lash); }
      return;
    }
    if (tipo === 'glow') {
      const alt = Math.max(3, h);
      P(g, x - 1, base_ - alt, '#7a1f2b', w + 2, alt + 2);
      P(g, x, base_ - alt + 1, '#ffe14a', w, alt);
      P(g, cx, base_ - alt + 1, '#ffffff', 1, alt - 1);
      return;
    }
    if (F.tipo === 'grande') { // duendes: olho escuro com brilho
      const alt = tipo === 'wide' ? h + 1 : tipo === 'open' ? h : Math.max(2, h - 1);
      const topo = y + h - alt;
      P(g, x, topo, F.white, w, alt);
      P(g, x + 1 + lx, topo, F.ink, w - 2, alt);
      P(g, x + 1 + lx, topo, F.white);
      if (tipo === 'wide') { P(g, x + 1 + lx, topo, F.ink); P(g, cx + lx, topo + 1, F.white); }
      if (tipo !== 'wide') P(g, x, topo - 1, F.lash, w);
      if (tipo === 'angry') P(g, lado ? x : x + w - 2, topo, F.lash, 2);
      if (tipo === 'sad') P(g, lado ? x + w - 2 : x, topo, F.lash, 2);
      return;
    }
    if (F.tipo === 'palpebra') { // Doutor: pálpebra pesada
      if (tipo === 'wide') {
        P(g, x - 1, y - 3, F.lash, w + 2);
        P(g, x - 1, y - 2, F.white, w + 2, 3);
        P(g, cx + lx, y - 2, F.ink, 1, 3); P(g, cx + lx + (lx < 0 ? 1 : -1), y - 1, F.ink);
        P(g, x, y + 1, F.shade, w);
        return;
      }
      P(g, x, y, F.white, w); P(g, cx + lx, y, F.ink);
      P(g, x - 1, y - 1, F.lash, w + 2);
      if (tipo === 'angry') P(g, dentro, y, F.lash);
      if (tipo === 'sad') { P(g, fora, y, F.lash); P(g, lado ? fora + 1 : fora - 1, y, F.lash); }
      P(g, x, y + 1, F.shade, w);
      return;
    }
    // Gio: olho pequeno
    if (tipo === 'half' || tipo === 'sad' || tipo === 'angry') {
      P(g, x, y, F.lash, w); P(g, x, y + 1, F.white, w); P(g, cx + lx, y + 1, F.ink);
      if (tipo === 'sad') P(g, lado ? fora + 1 : fora - 1, y + 1, F.lash);
      if (tipo === 'angry') P(g, dentro, y + 1, F.lash);
      return;
    }
    const topo = tipo === 'wide' ? y - 1 : y;
    const alt = tipo === 'wide' ? 4 : h;
    P(g, x, topo - 1, F.lash, w);
    P(g, x, topo, F.white, w, alt);
    P(g, cx + lx, topo + (tipo === 'wide' ? 1 : 0), F.ink, 1, 2);
    if (tipo === 'wide') P(g, x, topo + alt, F.shade, w);
  }

  function sobrancelhas(g, F, tipo) {
    if (!tipo || (F.formas && tipo === 'angry')) return;
    for (let lado = 0; lado < 2; lado++) {
      const [bx, by, bw, bh] = F.brows[lado];
      const d = g.getImageData(bx + HX, by + HY, bw, bh).data;
      const px = [];
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = (y * bw + x) * 4;
        if (d[i + 3] && hex(d[i], d[i + 1], d[i + 2]) === F.browCol) px.push([bx + x, by + y]);
      }
      px.forEach(([x, y]) => P(g, x, y, F.skin));
      if (F.formas) {
        const nome = tipo === 'smirk' ? (lado ? 'up' : 'flat') : tipo;
        F.formas[nome].forEach(([x, y]) => P(g, lado ? 48 - x : x, y, F.browCol));
        continue;
      }
      const longe = Math.max(1, ...px.map((p) => Math.abs(p[0] - F.inner[lado])));
      px.forEach(([x, y]) => {
        const u = 1 - Math.abs(x - F.inner[lado]) / longe; // 1 perto do nariz
        const dy = { up: -2, relax: -1, flat: 0, angry: Math.round(u * 2 - 0.6), sad: Math.round(1 - u * 2.6), smirk: lado ? -2 : 1 }[tipo];
        P(g, x, y + dy, F.browCol);
      });
    }
  }

  function boca(g, F, tipo) {
    if (!tipo) return;
    troca(g, F.mouthBox, F.lipCols, F.mouthFill || F.skin);
    const [x, y] = F.mouth;
    const escuro = '#5a1c24';
    const lip = F.lip;
    switch (tipo) {
      case 'open': P(g, x - 2, y - 1, escuro, 5, 3); P(g, x - 1, y - 1, BRANCO, 3); P(g, x - 1, y + 1, '#c0505a', 3); break;
      case 'mid': P(g, x - 2, y, escuro, 5, 1); P(g, x - 1, y + 1, lip, 3); break;
      case 'smile': P(g, x - 4, y - 2, lip); P(g, x + 4, y - 2, lip); P(g, x - 3, y - 1, lip); P(g, x + 3, y - 1, lip); P(g, x - 2, y, lip, 5); break;
      case 'grin':
        P(g, x - 4, y - 2, lip); P(g, x + 4, y - 2, lip);
        P(g, x - 3, y - 1, BRANCO, 7); P(g, x - 3, y, escuro, 7); P(g, x - 2, y + 1, '#c0505a', 5); P(g, x - 4, y - 1, lip); P(g, x + 4, y - 1, lip);
        break;
      case 'frown': P(g, x - 2, y - 1, lip, 5); P(g, x - 3, y, lip); P(g, x + 3, y, lip); break;
      case 'o': P(g, x - 1, y - 2, escuro, 3, 4); P(g, x - 2, y - 1, escuro, 5, 2); P(g, x - 1, y + 1, '#c0505a', 3); break;
      case 'flat': P(g, x - 2, y, lip, 5); break;
      case 'tight': P(g, x - 3, y, escuro, 7); P(g, x - 4, y - 1, F.shade); P(g, x + 4, y - 1, F.shade); break; // prendendo o riso
      case 'wavy': for (let i = -3; i <= 3; i++) P(g, x + i, y - (i % 2 ? 0 : 1), lip); break;
      case 'smirk': P(g, x - 2, y, lip, 4); P(g, x + 2, y - 1, lip, 2); P(g, x + 4, y - 2, lip); P(g, x + 5, y - 3, F.shade); break;
      case 'teeth': P(g, x - 3, y - 2, INK, 7, 4); P(g, x - 2, y - 1, BRANCO, 5, 2); P(g, x, y - 1, '#b8aea6', 1, 2); break;
      default:
    }
  }

  // Vira o rosto: desloca os traços (olhos, nariz, boca) sem mexer no contorno
  function viraRosto(g, F, dx, dy) {
    if (!dx && !dy) return;
    F.tracos.forEach(([x0, y0, x1, y1], faixa) => {
      const w = x1 - x0 + 1;
      const d = g.getImageData(x0 + HX, y0 + HY, w, y1 - y0 + 1).data;
      const px = [];
      for (let i = 0; i < d.length; i += 4) {
        const c = hex(d[i], d[i + 1], d[i + 2]);
        if (d[i + 3] && !F.fixas.includes(c) && c !== F.skin) px.push([x0 + ((i / 4) % w), y0 + Math.floor(i / 4 / w), c]);
      }
      px.forEach(([x, y]) => P(g, x, y, faixa && F.mouthFill ? F.mouthFill : F.skin));
      px.forEach(([x, y, c]) => P(g, x + dx, y + dy, c));
    });
  }

  // Pompom com atraso: recorta e cola deslocado
  const POM_GIO = [[9, 17, 20], [10, 16, 21], [11, 15, 22], [12, 15, 22], [13, 15, 22], [14, 15, 22], [15, 16, 21], [16, 17, 20]];
  function pompom(g, k, dx, dy, tira) {
    if (k === 'gio') {
      const px = POM_GIO.map(([y, a, b]) => [y, a, b]);
      px.forEach(([y, a, b]) => P(g, a, y, y === 9 || y === 15 ? '#cfc8bd' : y === 16 ? '#d9a58d' : BRANCO, b - a + 1));
      if (tira) return;
      px.forEach(([y, a, b]) => {
        P(g, a + dx, y + dy, '#8f877c', b - a + 1);
        if (y > 9 && y < 16) P(g, a + 1 + dx, y + dy, BRANCO, b - a - 1);
      });
    } else if (POM[k]) {
      const [x0, y0, x1, y1] = POM[k];
      const d = g.getImageData(x0 + HX, y0 + HY, x1 - x0 + 1, y1 - y0 + 1);
      g.clearRect(x0 + HX, y0 + HY, x1 - x0 + 1, y1 - y0 + 1);
      const [c2, g2] = mk(d.width, d.height);
      g2.putImageData(d, 0, 0);
      g.drawImage(c2, x0 + HX + dx, y0 + HY + dy);
    }
  }
  // Ponta do gorro voando no vento, com o pompom na ponta (pose de herói)
  function gorroAoVento(g, f) {
    const onda = (i) => Math.round(Math.sin(i / 2.6 - (f * Math.PI) / 2) * (0.6 + i / 7));
    for (let i = 0; i < 13; i++) {
      const alt = Math.max(3, 8 - Math.floor(i / 3));
      P(g, 32 + i, 3 + onda(i), i % 5 === 4 ? '#b02c2a' : '#e2433b', 1, alt);
      P(g, 32 + i, 3 + onda(i) + alt - 1, '#b02c2a');
    }
    const y = 2 + onda(13);
    P(g, 45, y + 1, BRANCO, 7, 5); P(g, 46, y, BRANCO, 5, 7); P(g, 47, y + 5, '#cfc8bd', 4, 1);
  }

  // Gorro torto do Doutor, com pompom que balança
  const GORRO = [
    '...............kkk',
    '...........kkkkrrk',
    '........kkkrrrrrrrk',
    '......kkrrrrrrrrrrk',
    '....kkrrrrrrdrrrrk',
    '..kkrrrrrrrdddrrrk',
    'kkwwwwwrrrrrdddrrk',
    'kwwwwwwwwwwrrrrrk',
    '.kkkwwwwwwwwwwwwk',
    '....kkkkwwwwwwwk',
    '........kkkkkkk',
  ];
  function gorroTorto(g, dx, dy) {
    linhas(g, GORRO, { k: INK, r: '#e2433b', d: '#b02c2a', w: BRANCO }, 10 + HX, -3 + HY);
    P(g, 27 + dx, -5 + dy, INK, 7, 6); P(g, 28 + dx, -4 + dy, BRANCO, 5, 4); P(g, 29 + dx, -1 + dy, '#cfc8bd', 3, 1);
  }
  // Descabelado depois da explosão
  function descabelado(g) {
    [[13, 3, 3, 5], [16, 0, 3, 6], [20, -2, 2, 6], [23, 1, 3, 3], [27, -3, 2, 7], [30, 0, 3, 4], [34, 2, 3, 6], [11, 8, 2, 3], [37, 9, 2, 4]].forEach(([x, y, w, h]) => {
      P(g, x, y, '#2b1c17', w, h); P(g, x + 1, y - 1, '#2b1c17', 1, 1);
    });
    P(g, 21, 1, '#4a342a', 1, 3); P(g, 31, 2, '#4a342a', 1, 3); P(g, 17, 3, '#4a342a', 1, 2);
    P(g, 30, 24, '#5a4a44', 3, 1); P(g, 15, 23, '#5a4a44', 2, 2); P(g, 17, 32, '#5a4a44', 2, 1); // fuligem
  }

  const VERDE = { skin: '#cfe3a2', shade: '#aac784' };
  // e: expressão e extras do rosto; tudo entra na chave do cache
  function head(k, e) {
    const ex = EXPR[e.expr || 'neutro'];
    let eyes = ex.eyes || 'open';
    if (e.blink && !['glow', 'happy', 'down', 'squeeze'].includes(eyes)) eyes = 'closed';
    const mouth = e.mouth || ex.mouth;
    const look = e.look || '';
    const tx = e.tx || 0;
    const px = e.px || 0;
    const py = e.py || 0;
    const key = `${k}|${e.expr}|${eyes}|${mouth}|${look}|${tx}|${px}|${py}|${e.hat}|${e.messy}|${e.paint}|${e.vento}`;
    if (headCache.has(key)) return headCache.get(key);
    let F = FACE[k];
    const [c, g] = mk(HEADW, HEADH);
    g.drawImage(base[k], 0, 0);
    if (ex.green) {
      troca(g, [0, 0, 48, 48], [F.skin], VERDE.skin);
      troca(g, [0, 0, 48, 48], [F.shade, '#c98f72'], VERDE.shade);
      F = { ...F, ...VERDE, mouthFill: F.mouthFill && VERDE.shade };
    }
    sobrancelhas(g, F, ex.brows);
    for (let lado = 0; lado < 2; lado++) olho(g, F, lado, eyes, look);
    boca(g, F, mouth);
    if (ex.blush) F.cheeks.forEach(([x, y]) => P(g, x, y, '#f08a8a', 3, 2));
    if (e.paint) { P(g, 22, 24, '#e2433b', 5, 3); P(g, 23, 23, '#e2433b', 3, 5); P(g, 23, 24, '#ff8a7a', 1, 1); P(g, 27, 28, '#e2433b'); P(g, 20, 22, '#e2433b'); }
    viraRosto(g, F, tx, look === 'D' ? 1 : 0);
    if (ex.sweat) { P(g, 34, 17, '#bfe6ff', 2, 3); P(g, 34, 16, '#bfe6ff'); P(g, 35, 19, '#7ab8e8'); }
    if (e.vento !== undefined) { pompom(g, k, 0, 0, true); gorroAoVento(g, e.vento); } else if (px || py) pompom(g, k, px, py);
    if (e.messy) descabelado(g);
    if (e.hat === 'torto') gorroTorto(g, px, py);
    return guarda(headCache, key, c, 160);
  }

  // Corpos

  const PAL = {
    gio: { coat: '#e2433b', coatDk: '#b02c2a', trim: BRANCO, pants: '#b52a2b', boot: '#2a1a1a', skin: '#f0c4aa' },
    doutor: { coat: '#34335a', coatDk: '#25243f', trim: '#4b4a78', pants: '#23243c', boot: '#e6e6ee', skin: '#e8b594' },
    ze: { coat: '#4f86c6', coatDk: '#3b6aa3', trim: '#7a4a24', pants: '#2d7a3e', boot: '#7a4a24', skin: '#f0c4aa' },
    irma: { coat: '#f3e5c8', coatDk: '#d9c79f', trim: '#e9b93d', pants: '#2f793b', boot: '#7a4a24', skin: '#f5ccb0' },
  };
  // leg, torso: alturas; w: largura; queixo: linha do sprite que encosta nos ombros
  const BODY = {
    gio: { leg: 10, torso: 15, w: 22, queixo: 35, lw: 5 },
    heroi: { leg: 17, torso: 21, w: 28, queixo: 35, lw: 7 }, // visto de baixo: tronco e pernas maiores
    doutor: { leg: 12, torso: 16, w: 20, queixo: 35, lw: 5 },
    ze: { leg: 7, torso: 13, w: 18, queixo: 36, lw: 4 },
    irma: { leg: 7, torso: 14, w: 18, queixo: 36, lw: 4 },
  };
  const AW = 112;
  const AH = 116;
  const FX = 56;
  const FY = 110;

  function limb(g, x0, y0, x1, y1, w, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) R(g, x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, w, w, c);
  }

  // Ritmo de cada pose: [quadros por segundo, quantos quadros]. 'resp' = respiração, 'passo' = pela distância.
  const RITMO = {
    idle: 'resp', proud: 'resp', mug: 'resp', table: 'resp', reach: 'resp', sitFloor: 'resp', tableMug: 'resp', shy: 'resp', offer: 'resp', cover: 'resp', giveSack: 'resp',
    walk: 'passo', run: 'passo', runBack: 'passo', pudimRun: 'passo', drag: 'passo', sleepwalk: 'passo', pushSack: 'passo',
    tie: [8, 2], hatfix: [7, 2], paint: [6, 4], flourish: [14, 8], piano: [7, 4], pull: [11, 2], hero: [7, 4], mugL: 'resp', sip: [3, 2], push: [3, 2], dust: [8, 2], armsUp: [8, 2], laugh: [9, 2],
  };

  // Esqueleto de cada pose. Mãos e cotovelos são relativos ao centro dos ombros.
  function rig(k, pose, f) {
    const B = pose === 'hero' ? BODY.heroi : BODY[k];
    const hw = B.w / 2;
    const r = {
      B, legs: 'stand', lp: 0, lean: 0, bob: 0, sq: 0, headDx: 0, headDy: 0,
      L: [-hw - 1, 13], R: [hw + 1, 13], eL: null, eR: null, holdL: null, holdR: null, frente: false,
    };
    const cintura = (lado) => { // mão na cintura, cotovelo para fora
      if (lado === 'L') { r.L = [-hw + 1, 11]; r.eL = [-hw - 6, 7]; } else { r.R = [hw - 1, 11]; r.eR = [hw + 6, 7]; }
    };
    const p = (f % 6) / 6;
    const s = Math.sin(p * Math.PI * 2);
    switch (pose) {
      case 'walk': case 'drag': case 'sleepwalk': case 'pushSack':
        r.legs = 'walk'; r.lp = p; r.bob = Math.abs(s) > 0.6 ? 1 : 0;
        r.L = [-hw - 1, 12 + Math.round(s * 3)]; r.R = [hw + 1, 12 - Math.round(s * 3)];
        if (pose === 'sleepwalk') { r.headDy = 1; r.headDx = Math.round(s); r.L = [-hw - 1, 14]; r.R = [hw + 1, 14]; }
        if (pose === 'drag') { r.L = [-hw - 11, 1]; r.eL = [-hw - 4, 7]; r.R = [hw + 3, 7]; r.holdR = 'mug'; r.lean = 3; r.headDy = -1; }
        if (pose === 'pushSack') { r.L = [-hw - 10, 4]; r.R = [-hw - 5, 8]; r.lean = -2; }
        break;
      case 'run':
        r.legs = 'run'; r.lp = p; r.bob = Math.abs(s) > 0.5 ? 2 : 0; r.lean = 2;
        r.L = [-hw - 2, 8 + Math.round(s * 6)]; r.R = [hw + 3, 8 - Math.round(s * 6)];
        break;
      case 'runBack':
        r.legs = 'run'; r.lp = p; r.bob = Math.abs(s) > 0.5 ? 2 : 0; r.lean = -2;
        r.L = [-hw - 3, 8 + Math.round(s * 6)]; r.R = [hw + 2, 8 - Math.round(s * 6)];
        break;
      case 'mugL': r.L = [-hw - 3, 6]; r.eL = [-hw - 4, 9]; r.holdL = 'mugE'; r.bob = f % 2; break;
      case 'grabMesa': r.R = [hw + 10, 3]; r.eR = [hw + 5, 8]; break;
      case 'proud': r.bob = f % 2; cintura('L'); cintura('R'); break;
      case 'tie': r.L = [hw + 9, 3 + (f % 2) * 2]; r.R = [hw + 14, 1 + (f % 2) * 2]; r.lean = 1; break;
      case 'point': r.R = [hw + 15, -3]; r.eR = [hw + 6, 1]; cintura('L'); r.lean = 1; break;
      case 'hatfix': r.R = [14, -17 + (f % 2)]; r.eR = [hw + 12, -4]; cintura('L'); r.frente = true; break;
      case 'reach': r.R = [hw + 13, 5]; r.bob = f % 2; break;
      case 'offer': r.L = [-hw - 11, 8]; r.bob = f % 2; break; // outra mão, para quem está à esquerda
      case 'hero': r.legs = 'spread'; r.R = [hw + 14, 6]; r.eR = [hw + 6, 7]; r.L = [-hw + 2, 15]; r.eL = [-hw - 8, 8]; r.vento = f; r.headDy = -1; break;
      case 'grabLow': r.R = [hw + 10, 5]; r.eR = [hw + 5, 8]; r.lean = 1; r.legs = 'brace'; break;
      case 'pudim': r.R = [hw + 9, 0]; r.eR = [hw + 6, 8]; r.holdR = 'pudim'; cintura('L'); break;
      case 'pudimRun':
        r.legs = 'run'; r.lp = p; r.bob = Math.abs(s) > 0.5 ? 2 : 0; r.lean = 2;
        r.L = [-hw - 2, 8 + Math.round(s * 6)]; r.R = [hw + 9, 0]; r.eR = [hw + 6, 8]; r.holdR = 'pudim'; break;
      case 'armsUp': r.L = [-hw - 6, -9 - (f % 2)]; r.R = [hw + 6, -9 - (f % 2)]; r.eL = [-hw - 6, 0]; r.eR = [hw + 6, 0]; break;
      case 'cover': r.L = [-5, -3]; r.R = [5, -3]; r.eL = [-hw - 3, 5]; r.eR = [hw + 3, 5]; r.frente = true; break; // mãos na boca
      case 'mug': r.R = [hw + 1, 7]; r.eR = [hw + 3, 9]; r.holdR = 'mug'; r.bob = f % 2; break;
      case 'sip': r.R = [8, 1]; r.eR = [hw + 8, 9]; r.holdR = 'mugBoca'; r.frente = true; r.headDy = -(f % 2); cintura('L'); break;
      case 'pull': r.L = [-hw - 12, -4 + (f % 2)]; r.R = [-hw - 7, -2 + (f % 2)]; r.eL = null; r.lean = 4; r.legs = 'brace'; r.headDx = 1; r.sq = f % 2; break;
      case 'fall': r.legs = 'up'; r.L = [-hw - 7, -4]; r.R = [hw + 7, 11]; r.eL = [-hw - 5, 4]; r.eR = [hw + 5, 6]; r.lean = 3; break;
      case 'dust': r.L = [-4, 9 + (f % 2) * 2]; r.R = [4, 9 + (f % 2) * 2]; r.eL = [-hw - 4, 7]; r.eR = [hw + 4, 7]; r.headDy = -1; break; // alisa o paletó
      case 'paint': {
        const vai = [[0, 0], [2, -3], [3, -6], [1, -2]][f % 4];
        r.R = [hw + 6 + vai[0], -1 + vai[1]]; r.eR = [hw + 5, 6]; r.holdR = 'pincel'; r.L = [-hw + 1, 9]; r.eL = [-hw - 4, 7]; r.holdL = 'paleta';
        r.headDx = f % 4 === 2 ? 1 : 0;
        break;
      }
      case 'flourish': {
        const a = ((f % 8) / 8) * Math.PI * 2;
        r.R = [hw + 8 + Math.cos(a) * 7, -2 + Math.sin(a) * 8]; r.eR = [hw + 5, 4]; r.holdR = 'pincel'; r.L = [-hw - 6, 0]; r.lean = Math.round(Math.cos(a));
        break;
      }
      case 'tada': r.R = [hw + 8, -10]; r.eR = [hw + 6, 0]; r.holdR = 'pincel'; r.L = [-hw - 8, -4]; r.headDy = -1; break;
      case 'piano': r.legs = 'stool'; r.L = [-hw - 6, 9 - (f % 2)]; r.R = [-hw - 1, 8 + (f % 2)]; r.headDx = f % 4 < 2 ? 0 : -1; break;
      case 'sitFloor': r.legs = 'floor'; r.R = [hw + 1, 9]; r.holdR = 'mug'; r.bob = f % 2; r.headDy = 1; break;
      case 'mugFlip': r.legs = 'floor'; r.R = [hw + 7, -5]; r.eR = [hw + 6, 4]; r.holdR = 'mugVirada'; break;
      case 'handUp': r.legs = 'floor'; r.L = [-hw - 12, -1]; r.eL = [-hw - 6, 3]; r.headDy = -1; break;
      case 'giveSack': r.L = [-hw - 9, 3]; r.R = [-hw - 4, 7]; r.lean = -1; r.headDy = 2; r.bob = f % 2; break;
      case 'shy': r.R = [14, -20 + (f % 2)]; r.eR = [hw + 13, -7]; r.headDy = 1; r.frente = true; r.bob = f % 2; break; // coça a cabeça
      case 'laugh': r.bob = f % 2; r.headDy = -(f % 2); r.L = [-hw - 3, 6]; r.eL = [-hw - 4, 9]; r.holdL = 'mugE'; r.R = [1, 10]; r.eR = [hw + 5, 8]; break; // mão na barriga
      case 'table': r.legs = 'none'; r.L = [-hw - 2, 10]; r.R = [hw + 2, 10]; r.bob = f % 2; break;
      case 'push': r.legs = 'none'; r.L = [-hw - 1, 10]; r.R = [hw + 9, 5]; r.eR = [hw + 4, 9]; break;
      case 'tableMug': r.legs = 'none'; r.L = [-hw - 2, 10]; r.R = [hw + 1, 3]; r.eR = [hw + 5, 9]; r.holdR = 'mug'; r.bob = f % 2; break;
      case 'jump': r.legs = 'air'; r.L = [-hw - 6, -8]; r.R = [hw + 6, -8]; r.eL = [-hw - 5, 0]; r.eR = [hw + 5, 0]; break;
      default: r.bob = f % 2;
    }
    if (!r.eL) r.eL = [(-hw + 2 + r.L[0]) / 2 - 1, (3 + r.L[1]) / 2 + 1];
    if (!r.eR) r.eR = [(hw - 2 + r.R[0]) / 2 + 1, (3 + r.R[1]) / 2 + 1];
    return r;
  }

  // Meio do caminho entre duas poses (u de 0 a 1), para os braços não teleportarem
  function mistura(a, b, u) {
    const m = (p, q) => p + (q - p) * u;
    const m2 = (p, q) => [m(p[0], q[0]), m(p[1], q[1])];
    return { ...b, L: m2(a.L, b.L), R: m2(a.R, b.R), eL: m2(a.eL, b.eL), eR: m2(a.eR, b.eR), lean: Math.round(m(a.lean, b.lean)), headDx: Math.round(m(a.headDx, b.headDx)), headDy: Math.round(m(a.headDy, b.headDy)) };
  }

  function pernas(g, k, r, hip) {
    const { B } = r;
    const C = PAL[k];
    const lw = B.lw;
    const off = Math.round(B.w / 4);
    const bota = (x, y) => {
      const w = lw + 3;
      const x0 = x - Math.floor(w / 2);
      R(g, x0, y - 3, w, 3, C.boot);
      if (k === 'gio') R(g, x0, y - 5, w, 2, C.trim);
      if (k === 'ze' || k === 'irma') R(g, x0 + w - 1, y - 5, 2, 2, C.boot); // ponta virada
    };
    if (r.legs === 'none') return;
    if (r.legs === 'walk' || r.legs === 'run') {
      const corre = r.legs === 'run';
      const s = Math.sin(r.lp * Math.PI * 2);
      [[-off, s], [off, -s]].forEach(([dx, v]) => {
        const sobe = Math.round(Math.max(0, v) * (corre ? 5 : 3));
        const fx = FX + dx + Math.round(v * (corre ? 4 : 2));
        limb(g, FX + dx, hip + 1, fx, FY - 2 - sobe, lw, C.pants);
        bota(fx, FY - sobe);
      });
      return;
    }
    if (r.legs === 'floor') {
      [-1, 1].forEach((s) => {
        limb(g, FX + s * off, hip, FX + s * (off + 9), FY - 3, lw + 1, C.pants);
        R(g, FX + s * (off + 10) - 3, FY - 8, 7, 7, C.boot);
        R(g, FX + s * (off + 10) - 2, FY - 7, 5, 4, '#b8b8c8');
      });
      return;
    }
    if (r.legs === 'up') {
      [[-19, -5], [-13, -12]].forEach(([dx, dy]) => { limb(g, FX - 2, hip, FX + dx, hip + dy, lw, C.pants); R(g, FX + dx - 5, hip + dy - 6, 6, 9, C.boot); R(g, FX + dx - 5, hip + dy - 6, 2, 9, '#b8b8c8'); });
      return;
    }
    const abre = { spread: [-5, 5], brace: [-6, 5], stool: [-4, -2], air: [-1, 1], stand: [0, 0] }[r.legs];
    const ar = r.legs === 'air' ? 3 : 0;
    [-off, off].forEach((dx, i) => { limb(g, FX + dx, hip + 1, FX + dx + abre[i], FY - 2 - ar, lw, C.pants); bota(FX + dx + abre[i], FY - ar); });
  }

  function tronco(g, k, r, sh, hip, sq, vento) {
    const { B } = r;
    const C = PAL[k];
    const alt = hip - sh;
    const w = B.w + sq;
    const heroi = B === BODY.heroi;
    if (vento !== undefined) { // casaco balançando atrás
      const onda = [0, 1, 3, 1][vento];
      for (let i = 0; i < 12; i++) R(g, FX + w / 2 - 4 + i, hip - 9 + Math.round(i * 0.5) - Math.round((onda * i) / 6), 1, 10 - Math.floor(i / 3), C.coatDk);
      R(g, FX + w / 2 + 7, hip - 4 - onda * 2, 2, 7, C.trim);
      for (let i = 0; i < 7; i++) R(g, FX - w / 2 - 3 + i, hip - 6 + Math.round(onda / 2), 1, 7, C.coatDk);
    }
    for (let i = 0; i <= alt; i++) {
      let ww = w - 5 + Math.min(5, Math.round(i * 0.8));
      if (heroi) ww = i < 3 ? w - 4 + i : i < 10 ? w + 2 : w + 2 - Math.min(7, Math.round((i - 9) * 1.2)); // peito estufado
      R(g, FX - ww / 2, sh + i, ww, 1, i > alt - 3 ? C.coatDk : C.coat);
    }
    if (k === 'gio') {
      R(g, FX - 2, sh, 4, alt, C.trim);
      if (heroi) { R(g, FX - 10, sh + 5, 5, 1, '#f0665c'); R(g, FX + 5, sh + 5, 5, 1, '#f0665c'); R(g, FX - 11, sh + 10, 8, 1, C.coatDk); R(g, FX + 3, sh + 10, 8, 1, C.coatDk); }
      R(g, FX - w / 2 - 1, hip - 2, w + 2, 3, C.trim);
      const cw = heroi ? w - 4 : w;
      R(g, FX - cw / 2, hip - 7, cw, heroi ? 3 : 2, '#2a1a1a');
      R(g, FX - 3, hip - 8, 6, heroi ? 5 : 4, '#e0b040'); R(g, FX - 1, hip - 7, 2, heroi ? 3 : 2, '#2a1a1a');
      R(g, FX - 8, sh - 1, 16, 3, C.trim); R(g, FX - 6, sh + 2, 12, 1, '#cfc8bd');
      R(g, FX - 3, sh + 2, 1, 2, '#d9a93c'); R(g, FX + 2, sh + 2, 1, 2, '#d9a93c'); R(g, FX - 2, sh + 4, 4, 1, '#d9a93c');
    } else if (k === 'doutor') {
      R(g, FX - 3, sh, 6, 5, '#e8ecf5'); R(g, FX - 2, sh, 4, 2, C.skin); R(g, FX - 1, sh + 5, 2, 1, '#e8ecf5');
      R(g, FX - 5, sh, 2, 8, C.trim); R(g, FX + 3, sh, 2, 8, C.trim);
      R(g, FX - 6, sh + 1, 1, 9, '#c5cad8'); R(g, FX + 5, sh + 1, 1, 6, '#c5cad8'); R(g, FX - 7, sh + 9, 3, 3, '#e8ecf5');
      R(g, FX + 3, sh + 9, 4, 3, C.trim); R(g, FX + 4, sh + 8, 1, 2, '#e2433b');
      R(g, FX - 1, sh + 8, 1, 1, '#c5cad8'); R(g, FX - 1, sh + 11, 1, 1, '#c5cad8');
    } else if (k === 'ze') {
      R(g, FX - w / 2, hip - 5, w, 2, C.trim); R(g, FX - 2, hip - 6, 4, 4, '#e8b93c');
      R(g, FX - 6, sh - 1, 12, 2, C.coatDk); R(g, FX + 4, sh + 4, 1, 1, '#e2433b'); R(g, FX - 5, sh + 7, 1, 1, '#ffd23f');
    } else {
      for (let i = 0; i < 7; i++) R(g, FX - (w + i) / 2, hip - 2 + i, w + i, 1, i > 4 ? C.coatDk : C.coat); // saia
      for (let i = 0; i < 6; i++) R(g, FX - 7 + i * 3, sh + 6 + (i % 2) * 4, 1, 1, C.coatDk);
      R(g, FX - 1, sh + 2, 2, 3, C.trim); R(g, FX - 3, sh, 1, 2, C.trim); R(g, FX + 2, sh, 1, 2, C.trim);
    }
  }

  function braco(g, k, B, sx, sy, e, h) {
    const C = PAL[k];
    limb(g, sx, sy, e[0], e[1], B.lw, C.coat);
    limb(g, e[0], e[1], h[0], h[1], B.lw, C.coat);
    // punho entre o cotovelo e a mão
    const n = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1;
    const px = h[0] - ((h[0] - e[0]) / n) * 3;
    const py = h[1] - ((h[1] - e[1]) / n) * 3;
    const pw = B.lw + 1;
    if (k === 'gio') R(g, px - pw / 2, py - pw / 2, pw, pw, C.trim);
    else R(g, px - B.lw / 2, py - B.lw / 2, B.lw, B.lw, C.coatDk);
    const m = B.lw > 5 ? 6 : 4;
    R(g, h[0] - m / 2, h[1] - m / 2, m, m, C.skin);
  }

  function segura(g, item, x, y, natal) {
    switch (item) {
      case 'mug': caneca(g, x + 4, y - 1, natal); break;
      case 'mugE': caneca(g, x - 5, y - 1, natal, false, true); break;
      case 'mugBoca': caneca(g, x - 7, y - 1, natal, true); break;
      case 'mugVirada': canecaVirada(g, x + 5, y); break;
      case 'pincel':
        limb(g, x + 1, y + 1, x + 4, y - 8, 2, '#b9803f');
        R(g, x + 3, y - 11, 4, 3, '#b8c0cc'); R(g, x + 3, y - 15, 4, 4, '#e2433b'); R(g, x + 4, y - 17, 2, 2, '#e2433b');
        break;
      case 'paleta':
        R(g, x - 8, y - 1, 12, 7, '#d9a86a'); R(g, x - 7, y, 2, 2, '#e2433b'); R(g, x - 4, y, 2, 2, '#2f9e4e'); R(g, x - 7, y + 3, 2, 2, '#3a8ae8'); R(g, x - 3, y + 3, 2, 2, '#ffd23f');
        break;
      case 'pudim': pudim(g, x - 6, y - 12); break;
      default:
    }
  }

  // Caneca do Doutor: bordô, ou de Natal depois que o Zé pinta
  function caneca(g, x, y, natal, bebendo, asaEsq) {
    const corpo = natal ? '#2f8a48' : '#8f2736';
    const dk = natal ? '#1f6031' : '#6a1b28';
    R(g, x - 5, y - 4, 10, 10, INK); 
    if (!asaEsq) { R(g, x + 5, y - 2, 4, 6, INK); R(g, x + 5, y - 1, 3, 4, dk); R(g, x + 5, y, 1, 2, INK); }
    R(g, x - 4, y - 3, 8, 8, corpo);
    R(g, x + 3, y - 3, 1, 8, dk);
    if (natal) { R(g, x - 4, y + 2, 8, 2, BRANCO); R(g, x - 2, y + 2, 1, 1, '#e2433b'); R(g, x + 1, y + 3, 1, 1, '#e2433b'); R(g, x - 1, y - 1, 2, 2, '#ffd23f'); } else R(g, x - 3, y - 1, 1, 5, '#b8485a');
    if (bebendo) R(g, x - 4, y + 4, 8, 1, dk); else R(g, x - 4, y - 3, 8, 1, '#4a2416');
  }
  function canecaVirada(g, x, y) {
    R(g, x - 5, y - 6, 10, 10, INK); R(g, x + 5, y - 4, 4, 6, INK); R(g, x + 5, y - 3, 3, 4, '#6a1b28'); R(g, x + 5, y - 2, 1, 2, INK);
    R(g, x - 4, y - 5, 8, 8, '#8f2736'); R(g, x - 3, y - 4, 1, 5, '#b8485a'); R(g, x - 4, y + 2, 8, 1, '#2a120c');
  }

  const PUDIM = ['....cccc....', '...cchhcc...', '..cccccccc..', '..cccccccc..', '.pcppccpcpp.', '.pppppcpppp.', '.pppppppppp.', 'pphpppppppdd', 'ppppppppppdd', 'dddddddddddd', 'ssssssssssss', '.wwwwwwwwww.'];
  const pudim = (g, x, y) => linhas(g, PUDIM, { c: '#7a3b0f', h: '#b86a2a', p: '#ffd24a', d: '#d9992a', s: '#f0f2ff', w: '#a8b0d8' }, x, y);
  // Arroz com uva-passa: montanha branca com passas bem visíveis
  const ARROZ = [
    '........wwwwww........',
    '......wwwUUwwwww......',
    '.....wwwwUUwwwwww.....',
    '....wUUwwwwwwwUUww....',
    '...wwUUwwwUUwwUUwww...',
    '..wwwwwwwwUUwwwwwwww..',
    '..wUUwwUUwwwwwwUUwww..',
    '.wwUUwwUUwwwUUwUUwwgw.',
    'BBBBBBBBBBBBBBBBBBBBBB',
    '.bbbbbbbbbbbbbbbbbbbb.',
    '...bbbbbbbbbbbbbbbb...',
  ];
  const arroz = (g, x, y) => linhas(g, ARROZ, { w: '#ffffff', g: '#d8dcec', U: '#4b1d3a', B: '#8fb3ff', b: '#3a6ee8' }, x - 11, y - 11);

  // Contorno de 1 px em volta do que for opaco
  function contorno(g, w, h) {
    const d = g.getImageData(0, 0, w, h);
    const a = d.data;
    const cheio = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) cheio[i] = a[i * 4 + 3] > 128 ? 1 : 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!cheio[i] && (cheio[i - 1] || cheio[i + 1] || cheio[i - w] || cheio[i + w])) { a[i * 4] = 34; a[i * 4 + 1] = 19; a[i * 4 + 2] = 26; a[i * 4 + 3] = 255; }
    }
    g.putImageData(d, 0, 0);
  }

  // Personagem inteiro, pré-renderizado e guardado em cache
  const actorCache = new Map();
  function sprite(k, o) {
    const key = `${k}|${o.pose}|${o.f}|${o.de}|${o.u}|${o.sq}|${o.natal}|${o.expr}|${o.mouth}|${o.look}|${o.tx}|${o.blink}|${o.px}|${o.py}|${o.hat}|${o.messy}|${o.paint}|${o.sil}`;
    if (actorCache.has(key)) return actorCache.get(key);
    let r = rig(k, o.pose, o.f);
    if (o.u < 1) r = mistura(rig(k, o.de, 0), r, o.u);
    const { B } = r;
    const [c, g] = mk(AW, AH);
    const sq = clamp(r.sq + o.sq, -2, 3);
    let hip = FY - B.leg - r.bob + sq;
    if (r.legs === 'floor') hip = FY - 5 - r.bob;
    if (r.legs === 'up') hip = FY - 4;
    if (r.legs === 'stool') hip = FY - B.leg - 3;
    if (r.legs === 'air') hip = FY - B.leg - 2;
    if (r.legs === 'none') hip = FY - 2 - r.bob;
    const sh = hip - B.torso + Math.max(0, sq);
    const cx = FX + r.lean;
    const mao = (h) => [Math.round(cx + h[0]), Math.round(sh + h[1])];
    const [mL, mR, eL, eR] = [r.L, r.R, r.eL, r.eR].map(mao);
    const omb = B.w / 2 - 2;
    const cab = head(k, { ...o, vento: r.vento });
    const hx = cx - 24 - HX + r.headDx;
    const hy = sh + 3 - B.queixo - HY + r.headDy;
    if (k === 'irma') { [-13, 7].forEach((dx) => { R(g, cx + dx, sh - 4, 6, 14, '#8a5e3b'); R(g, cx + dx + 2, sh - 4, 1, 13, '#b98b57'); }); }
    if (r.legs !== 'up') pernas(g, k, r, hip);
    tronco(g, k, r, sh, hip, sq, r.vento);
    if (r.legs === 'up') pernas(g, k, r, hip);
    braco(g, k, B, cx - omb, sh + 3, eL, mL);
    segura(g, r.holdL, mL[0], mL[1], o.natal);
    if (!r.frente) { g.drawImage(cab, hx, hy); }
    if (r.frente) {
      g.drawImage(cab, hx, hy);
      if (o.pose === 'cover') braco(g, k, B, cx - omb, sh + 3, eL, mL);
      if (r.holdR) { segura(g, r.holdR, mR[0], mR[1], o.natal); }
    }
    braco(g, k, B, cx + omb, sh + 3, eR, mR);
    if (!r.frente) segura(g, r.holdR, mR[0], mR[1], o.natal);
    if (r.holdL === 'mugE') R(g, mL[0] - 1, mL[1] - 1, 3, 3, PAL[k].skin);
    if (r.holdR === 'pincel' || r.holdR === 'mug') R(g, mR[0] - 1, mR[1] - 1, 3, 3, PAL[k].skin); // dedos por cima do cabo
    contorno(g, AW, AH);
    if (o.sil) {
      g.globalCompositeOperation = 'source-atop';
      R(g, 0, 0, AW, AH, '#0d0a1c');
      g.globalCompositeOperation = 'source-over';
    }
    return guarda(actorCache, key, { c, L: [mL[0] - FX, mL[1] - FY], R: [mR[0] - FX, mR[1] - FY], topo: hy + HY - FY, sh: sh - FY }, 320);
  }

  // Estado do ator no tempo: descobre pose, quadro, rosto e deslocamentos a partir das trilhas

  // Pulo: antecipa agachando, estica no ar, amassa no pouso
  const NADA = { y: 0, sq: 0 };
  function pulo(pulos, t) {
    if (!pulos) return NADA;
    for (let i = 0; i < pulos.length; i++) {
      const [t0, alt = 8, d = 0.36] = pulos[i];
      const p = (t - t0) / d;
      if (p < -0.35 || p > 1.45) continue;
      if (p < 0) return { y: 0, sq: Math.round(Math.sin(((p + 0.35) / 0.35) * Math.PI) * 2) };
      if (p <= 1) return { y: Math.sin(p * Math.PI) * alt, sq: p < 0.35 ? -2 : p < 0.7 ? -1 : 0 };
      return { y: 0, sq: Math.round(Math.sin(((p - 1) / 0.45) * Math.PI) * 3) };
    }
    return NADA;
  }

  // Piscadas irregulares, diferentes para cada um
  const SEED = { gio: 1, doutor: 2, ze: 3, irma: 4 };
  function piscando(T, k) {
    const s = SEED[k];
    let at = hash(s) * 2;
    while (at < T + 0.2) {
      if (T >= at && T < at + 0.12) return true;
      at += 1.6 + hash(s + at) * 2.6;
    }
    return false;
  }
  const resp = (T, k) => (Math.sin(T * 2.8 + SEED[k] * 1.7) > 0.1 ? 1 : 0);

  function quadro(a, pose, t, T, x) {
    const rt = RITMO[pose];
    if (rt === 'resp') return resp(T, a.k);
    if (rt === 'passo') return Math.floor(Math.abs(x - val(a.x, 0)) / (/run/i.test(pose) ? 5 : 3)) % 6;
    return rt ? Math.floor(T * rt[0]) % rt[1] : 0;
  }

  const est = { x: 0, y: 0, pose: '', f: 0, de: '', u: 1, sq: 0, jump: 0, expr: '', mouth: undefined, look: '', tx: 0, blink: false, px: 0, py: 0, hat: '', messy: false, paint: false, natal: false, sil: false };
  function estado(a, t, T, falando) {
    const s = est;
    s.x = val(a.x, t);
    s.y = a.y === undefined ? CHAO : val(a.y, t);
    // Pose atual e a anterior, para misturar na troca
    let pose = a.pose || 'idle';
    let de = pose;
    let desde = -9;
    let prox = 99;
    if (ehTrilha(pose)) {
      const tr = pose;
      pose = tr[0][1];
      de = pose;
      for (let i = 1; i < tr.length; i++) {
        if (t >= tr[i][0]) { de = tr[i - 1][1]; pose = tr[i][1]; desde = tr[i][0]; } else { prox = tr[i][0]; break; }
      }
    }
    s.pose = pose;
    s.f = quadro(a, pose, t, T, s.x);
    const passou = t - desde;
    s.u = passou < 0.05 ? 0.4 : passou < 0.1 ? 0.8 : 1;
    s.de = s.u < 1 ? de : '';
    // Antecipação antes da troca de pose e acomodação depois
    const j = pulo(a.pulos, t);
    s.jump = j.y;
    s.sq = j.sq;
    if (!j.y && !j.sq) s.sq = prox - t < 0.12 ? 1 : passou < 0.08 ? -1 : passou < 0.18 ? 1 : 0;
    if (a.calmo) s.sq = 0;
    s.expr = val(a.expr, t) || 'neutro';
    if (a.treme && t > a.treme[0] && t < a.treme[1]) s.x += Math.floor(T * 14) % 2; // prendendo o riso
    s.look = val(a.look, t) || '';
    s.tx = a.tx !== undefined ? Math.round(val(a.tx, t)) : s.look === 'R' ? 1 : s.look === 'L' ? -1 : 0;
    s.mouth = val(a.mouth, t) || undefined;
    if (falando) s.mouth = ['open', 'mid', 'open', 'flat'][Math.floor(T * 9) % 4];
    s.blink = !a.semPiscar && piscando(T, a.k);
    // Pompom: chega um instante depois da cabeça
    const alturaAntes = pulo(a.pulos, t - 0.08).y + (RITMO[pose] === 'resp' ? resp(T - 0.16, a.k) : 0);
    const alturaAgora = j.y + (RITMO[pose] === 'resp' ? s.f : 0);
    s.py = clamp(Math.round((alturaAgora - alturaAntes) * 0.9), -2, 2);
    s.px = clamp(-Math.round((s.x - val(a.x, t - 0.08)) / 2.5), -2, 2);
    s.hat = a.hat || '';
    s.messy = !!a.messy;
    s.paint = !!val(a.paint, t);
    s.natal = !!val(a.natal, t);
    s.sil = !!a.sil;
    return s;
  }

  // Desenha o ator e devolve onde ficaram as mãos e a cabeça
  function ator(g, a, t, T, falando) {
    const s = estado(a, t, T, falando);
    const sp = sprite(a.k, s);
    const x = Math.round(s.x);
    const y = Math.round(s.y);
    const jy = Math.round(s.jump);
    if (!a.semSombra) {
      const larg = Math.round(26 * Math.max(0.5, 1 - jy / 40));
      g.globalAlpha = 0.28;
      R(g, x - larg / 2, y - 1, larg, 3, '#000');
      R(g, x - larg / 2 + 2, y - 2, larg - 4, 5, '#000');
      g.globalAlpha = 1;
    }
    g.drawImage(sp.c, x - FX, y - FY - jy);
    if (a.pulos) a.pulos.forEach(([t0, alt = 8, d = 0.36]) => { if (alt >= 5) poeira(g, x, y, t - t0 - d); });
    return { x, y, L: [x + sp.L[0], y + sp.L[1] - jy], R: [x + sp.R[0], y + sp.R[1] - jy], topo: y + sp.topo - jy, sh: y + sp.sh - jy, pose: s.pose, a, t };
  }

  // Poeirinha do pouso
  function poeira(g, x, y, t, forte = 1) {
    if (t < 0 || t > 0.4) return;
    const u = t / 0.4;
    g.globalAlpha = 0.8 * (1 - u);
    for (let i = 0; i < 6; i++) {
      const lado = i % 2 ? 1 : -1;
      const s = u < 0.4 ? 3 : 2;
      R(g, x + lado * (10 + (4 + i * 2) * EASE.out(u) * forte), y - 1 - ((i % 3) + 1) * 3 * u * forte, s, s, '#e0d0bc');
    }
    g.globalAlpha = 1;
  }

  // Vapor: cada bolinha sai de onde a caneca estava, por isso atrasa quando ela anda
  function vapor(g, x, y, T, xAntes = null, n = 5) {
    for (let i = 0; i < n; i++) {
      const u = (T * 0.55 + i / n) % 1;
      const atraso = xAntes ? xAntes(u * 1.1) : 0;
      g.globalAlpha = (1 - u) * 0.85;
      const s = u < 0.35 ? 3 : u < 0.7 ? 2 : 1;
      R(g, x + atraso + Math.round(Math.sin(u * 7 + i * 2) * 2), y - Math.round(u * 17), s, 2, '#ffffff');
    }
    g.globalAlpha = 1;
  }

  // Objetos

  // Saco de presentes: grande e pesado
  function saco(g, x, y, t, o = {}) {
    const incl = o.incl || 0;
    const am = o.am || 0; // amassa
    const alt = 34 - am;
    const forma = (i) => {
      const u = i / (alt - 1);
      const w = 13 + Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62) * 23 + am;
      return [x - w / 2 + Math.round(incl * (1 - u)), w];
    };
    g.globalAlpha = 0.28; R(g, x - 20, y - 1, 40, 4, '#000'); g.globalAlpha = 1;
    const topo = Math.round(x + incl);
    if (o.aberto) {
      R(g, topo - 9, y - alt - 6, 11, 9, INK); R(g, topo - 8, y - alt - 5, 9, 8, '#3a8ae8'); R(g, topo - 4, y - alt - 5, 2, 8, '#ffffff');
      R(g, topo + 1, y - alt - 9, 9, 11, INK); R(g, topo + 2, y - alt - 8, 7, 9, '#2f9e4e'); R(g, topo + 5, y - alt - 8, 2, 9, '#ffd23f');
    } else {
      R(g, topo - 7, y - alt - 7, 14, 9, INK); R(g, topo - 6, y - alt - 6, 12, 8, '#d23a42'); R(g, topo - 4, y - alt - 6, 2, 5, '#8f1f28'); R(g, topo + 2, y - alt - 6, 2, 5, '#8f1f28');
    }
    for (let i = 0; i < alt; i++) { const [xx, w] = forma(i); R(g, xx - 1, y - alt + i, w + 2, 1, INK); }
    for (let i = 0; i < alt; i++) {
      const [xx, w] = forma(i);
      R(g, xx, y - alt + i, w, 1, i > alt - 6 ? '#8f1f28' : '#c22e36');
      if (i > 6 && i < alt - 9) R(g, xx + 3, y - alt + i, 2, 1, '#e8606a');
      if (i > 9) R(g, xx + w - 3, y - alt + i, 3, 1, '#9c222c');
    }
    R(g, x - 17, y, 34, 1, INK);
    R(g, x - 5, y - 17, 10, 9, '#d9464e'); R(g, x - 5, y - 17, 10, 1, '#8f1f28'); R(g, x - 3, y - 15, 2, 2, '#ffd23f'); R(g, x + 1, y - 12, 2, 2, '#ffd23f'); // remendo
    if (!o.aberto) { R(g, topo - 8, y - alt - 1, 16, 4, INK); R(g, topo - 7, y - alt, 14, 2, '#ffd700'); R(g, topo + 4, y - alt + 1, 3, 7, '#ffd700'); }
    return [topo, y - alt - 3];
  }

  function piano(g, x, y, T, tocando) {
    R(g, x, y - 44, 28, 44, INK); R(g, x + 1, y - 43, 26, 43, '#5a2a1c'); R(g, x + 1, y - 43, 26, 3, '#7a3e2a');
    R(g, x + 3, y - 36, 22, 14, '#45201a'); R(g, x + 6, y - 34, 10, 8, BRANCO); R(g, x + 7, y - 32, 7, 1, '#9a9488'); R(g, x + 7, y - 30, 7, 1, '#9a9488');
    R(g, x + 24, y - 24, 12, 4, INK); R(g, x + 24, y - 23, 11, 2, BRANCO);
    for (let i = 0; i < 4; i++) R(g, x + 25 + i * 3, y - 23, 1, 1, INK);
    R(g, x + 3, y - 18, 3, 18, '#45201a'); R(g, x + 22, y - 18, 3, 18, '#45201a');
    R(g, x + 6, y - 50, 3, 6, BRANCO); R(g, x + 6 + (Math.floor(T * 5) % 2), y - 53, 2, 3, '#ffb52e');
    if (!tocando) return;
    for (let i = 0; i < 3; i++) nota(g, x + 24 + i * 5 + Math.round(Math.sin(((T * 0.5 + i / 3) % 1) * 5 + i) * 3), y - 50 - Math.round(((T * 0.5 + i / 3) % 1) * 30), 1 - ((T * 0.5 + i / 3) % 1));
  }
  function nota(g, x, y, a = 1) {
    g.globalAlpha = a;
    R(g, x, y, 3, 2, '#ffd36b'); R(g, x + 2, y - 5, 1, 6, '#ffd36b'); R(g, x + 2, y - 5, 3, 1, '#ffd36b');
    g.globalAlpha = 1;
  }
  function banco(g, x, y) { R(g, x - 8, y - 12, 16, 3, INK); R(g, x - 7, y - 12, 14, 2, '#8a5630'); R(g, x - 6, y - 9, 2, 9, '#5a3418'); R(g, x + 4, y - 9, 2, 9, '#5a3418'); }
  function mesinha(g, x, y, larg = 20, alt = 20) {
    R(g, x - larg / 2 - 1, y - alt, larg + 2, 5, INK); R(g, x - larg / 2, y - alt + 1, larg, 3, '#9a6032');
    [-1, 1].forEach((s) => R(g, x + s * (larg / 2 - 3) - 1, y - alt + 5, 3, alt - 5, '#5a3418'));
  }

  // Cenários: a parte parada é pré-renderizada; a parte viva é desenhada por cima

  const SET = {};
  const TREE = { cx: 26, top: 196, base: 326 };
  const DOOR = { x: 176, y: 252, w: 34, h: 74 };
  const WIN = { x: 70, y: 98, w: 50, h: 58 };
  const BOLA = { x: 45, y: 300 };
  const luzinhas = [];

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
      luzinhas.push({ x: Math.round(TREE.cx + (rnd() * 2 - 1) * s), y, k: i });
    }
    // presentes embaixo da árvore e tapete
    r(4, 318, 14, 10, '#3a6ee8'); r(10, 318, 2, 10, '#fff');
    r(34, 320, 12, 8, '#e0343f'); r(39, 320, 2, 8, '#ffd700');
    r(54, 334, 110, 8, '#a02a36'); r(56, 335, 106, 6, '#c0404a'); for (let x = 60; x < 160; x += 8) r(x, 337, 3, 2, '#e8c060');
    SET.sala = c;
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

  // o: luz (árvore acesa), fogo (0 a 1), porta (0 a 1), bola (cor), mesa (mesinha do pudim), pudim
  function sala(g, T, o = {}) {
    g.drawImage(SET.sala, 0, 0);
    for (let i = 0; i < 20; i++) R(g, WIN.x + ((hash(i) * WIN.w + Math.sin(T + i) * 2 + WIN.w) % (WIN.w - 1)), WIN.y + ((hash(i + 40) * WIN.h + T * (6 + hash(i + 80) * 8)) % (WIN.h - 6)), 1, 1, '#ffffff');
    R(g, WIN.x + WIN.w / 2 - 1, WIN.y, 2, WIN.h, '#7d4825'); R(g, WIN.x, WIN.y + 26, WIN.w, 2, '#7d4825');
    const acesa = o.luz !== false;
    luzinhas.forEach((l) => {
      const on = acesa && Math.floor(T * 1.6 + l.k * 0.7) % 4;
      R(g, l.x, l.y, 3, 3, on ? ['#ff4a4a', '#ffd700', '#4aa8ff', '#ff8ce4'][l.k % 4] : '#174a24');
    });
    // bola que o Zé pinta: o vermelho sobe aos poucos
    const pint = o.bola === undefined ? 1 : o.bola;
    R(g, BOLA.x - 1, BOLA.y - 6, 2, 3, '#c8c0b8');
    g.fillStyle = INK; disco(g, BOLA.x, BOLA.y, 4);
    g.fillStyle = '#d8d4cc'; disco(g, BOLA.x, BOLA.y, 3);
    for (let i = 0; i < 7; i++) if (i >= 7 - Math.round(pint * 7)) { const w = Math.floor(Math.sqrt(9 - (i - 3) ** 2)); R(g, BOLA.x - w, BOLA.y - 3 + i, w * 2 + 1, 1, '#e2433b'); }
    R(g, BOLA.x - 2, BOLA.y - 1, 1, 2, '#ffffff');
    fogo(g, T, o.fogo === undefined ? 1 : o.fogo);
    porta(g, T, o.porta || 0);
    if (o.mesa) { mesinha(g, 160, 334); if (o.pudim !== false) pudim(g, 154, 303); else R(g, 154, 313, 12, 1, '#a8b0d8'); }
  }
  function fogo(g, T, forca) {
    for (let i = 0; i < 12 && forca > 0; i++) {
      const h = Math.round((7 + Math.abs(Math.sin(T * 4 + i * 1.9)) * 9 + Math.sin(T * 6.3 + i) * 2) * forca);
      R(g, 108 + i * 2, 324 - h, 2, h, '#e8622a'); R(g, 108 + i * 2, 324 - h * 0.6, 2, h * 0.6, '#ffb52e'); R(g, 108 + i * 2, 324 - h * 0.25, 2, h * 0.25, '#fff0a0');
    }
    R(g, 106, 322, 28, 4, '#5a3418');
  }
  function porta(g, T, aberta, brilho) {
    const { x, y, w, h } = DOOR;
    R(g, x, y, w, h, brilho ? '#5878c0' : '#0d1430');
    if (aberta > 0) {
      for (let i = 0; i < 12; i++) R(g, x + 1 + ((i * 13) % 32), y + 2 + ((i * 29 + T * 22) % (h - 10)), i % 3 ? 1 : 2, 1, '#ffffff');
      R(g, x, y + h - 8, w, 8, '#b8c8e8');
    }
    const dw = Math.max(5, Math.round(w * (1 - aberta * 0.85)));
    const cor = brilho ? ['#2a1218', '#1e0c12'] : ['#8a3030', '#742626'];
    R(g, x, y, dw, h, cor[0]); R(g, x + 2, y + 5, dw - 4, 28, cor[1]); R(g, x + 2, y + 38, dw - 4, 32, cor[1]); R(g, x + dw - 1, y, 1, h, INK);
    if (aberta < 0.35) R(g, x + dw - 8, y + 38, 3, 3, '#ffd700');
    if (aberta < 0.15) { for (let a = 0; a < 12; a++) R(g, x + 16 + Math.cos((a / 12) * Math.PI * 2) * 6, y + 18 + Math.sin((a / 12) * Math.PI * 2) * 6, 2, 2, '#2a7a3e'); R(g, x + 15, y + 23, 4, 3, '#e0343f'); }
  }

  // Escuridão com furos de luz em degraus (discos de pixel). luzes: [[x, y, raio, força], ...]
  const [DK, DG] = mk(W, H);
  function escuro(g, a, frio, luzes) {
    DG.globalCompositeOperation = 'source-over';
    DG.globalAlpha = 1;
    DG.fillStyle = frio ? '#0a1030' : '#0a0828';
    DG.clearRect(0, 0, W, H);
    DG.fillRect(0, 0, W, H);
    DG.globalCompositeOperation = 'destination-out';
    luzes.forEach(([x, y, r, k = 1]) => { for (let i = 5; i >= 1; i--) { DG.globalAlpha = 0.24 * k; disco(DG, x, y, Math.round((r * i) / 5)); } });
    g.globalAlpha = a;
    g.drawImage(DK, 0, 0);
    g.globalAlpha = 1;
  }
  function brilho(g, x, y, raio, cor, a) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = cor;
    for (let i = 4; i >= 1; i--) { g.globalAlpha = a * 0.14; disco(g, x, y, Math.round((raio * i) / 4)); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  function tinge(g, cor, modo, a = 1) {
    g.globalCompositeOperation = modo;
    g.globalAlpha = a;
    R(g, 0, 0, W, H, cor);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  // Estrelinha de brilho: cresce e some (u de 0 a 1)
  function estrela(g, x, y, u, cor = '#fff6cc') {
    if (u <= 0 || u >= 1) return;
    const s = Math.round(Math.sin(u * Math.PI) * 3);
    R(g, x - s, y, s * 2 + 1, 1, cor); R(g, x, y - s, 1, s * 2 + 1, cor);
    if (s > 1) R(g, x - 1, y - 1, 3, 3, '#ffffff');
  }

  function consultorio(g, T, fumaca = 1) {
    g.drawImage(SET.consultorio, 0, 0);
    if (Math.floor(T * 2) % 5 === 0) { R(g, 200, 262, 1, 1, '#ffd36b'); R(g, 202, 265, 1, 1, '#ffffff'); R(g, 198, 259, 1, 1, '#ffd36b'); }
    fumacinha(g, T, fumaca);
  }
  function fumacinha(g, T, forca) {
    for (let i = 0; i < 24; i++) {
      const u = (T * 0.05 + hash(i)) % 1;
      const x = ((hash(i + 7) * W + T * (4 + hash(i + 3) * 6)) % (W + 40)) - 20;
      const y = 130 + hash(i + 9) * 210 - u * 50;
      const s = 10 + Math.round(hash(i + 5) * 14);
      const h = Math.round(s * 0.7);
      g.globalAlpha = 0.17 * forca * Math.sin(u * Math.PI);
      R(g, x + 3, y, s - 6, h, '#c8d0d8'); R(g, x, y + 2, s, h - 4, '#c8d0d8'); R(g, x + 1, y + 1, s - 2, h - 2, '#c8d0d8');
    }
    g.globalAlpha = 1;
  }

  // Lado de fora: casa embaixo e muito céu em cima, para os créditos subirem no escuro
  const CEU = 330;
  function buildExterior() {
    const [c, g] = mk(W, H + CEU);
    const r = (x, y, w, h, k) => R(g, x, y + CEU, w, h, k);
    const rnd = seeded(31);
    ['#04061a', '#04061a', '#060920', '#080c28', '#0b1132', '#0f173f', '#14204f', '#1b2860'].forEach((cor, i) => R(g, 0, i * 74, W, 74, cor));
    for (let i = 0; i < 120; i++) R(g, Math.floor(rnd() * W), Math.floor(rnd() * 550), 1, 1, rnd() < 0.3 ? '#8a90c0' : rnd() < 0.3 ? '#ffd23f' : '#c8ccf0');
    g.fillStyle = '#fff6cc'; disco(g, 180, 70 + CEU, 11);
    g.fillStyle = '#e8d8a0'; disco(g, 177, 67 + CEU, 2); disco(g, 184, 73 + CEU, 2);
    for (let x = 0; x < W; x++) r(x, 236 + Math.round(Math.sin(x / 21) * 6 + Math.sin(x / 7) * 2), 1, 60, '#9fb4e0');
    const hx = 44;
    const hw = 128;
    r(hx + 88, 140, 14, 40, '#7a3022'); r(hx + 86, 136, 18, 6, '#ffffff');
    r(hx, 196, hw, 96, '#8a3a2a');
    for (let y = 200, k = 0; y < 292; y += 6, k++) { r(hx, y, hw, 1, '#6a2a1e'); for (let x = hx + (k % 2) * 6; x < hx + hw; x += 12) r(x, y - 5, 1, 5, '#6a2a1e'); }
    for (let y = 146; y <= 202; y++) { const m = Math.round(((y - 146) / 56) * (hw / 2 + 12)); r(hx + hw / 2 - m, y, m * 2, 1, y < 198 ? '#ffffff' : '#c8d8f0'); }
    [[hx + 12, 212], [hx + 86, 212]].forEach(([x, y]) => { r(x - 2, y - 2, 34, 30, '#b0603a'); r(x, y, 30, 26, '#ffd24a'); r(x, y, 30, 5, '#fff3a0'); r(x - 3, y + 26, 36, 3, '#ffffff'); });
    r(hx + 54, 248, 22, 44, '#5a2a10'); r(hx + 56, 250, 18, 42, '#7a3b0f'); r(hx + 70, 270, 2, 2, '#ffd700');
    for (let a = 0; a < 16; a++) r(hx + 64 + Math.cos((a / 16) * Math.PI * 2) * 6, 260 + Math.sin((a / 16) * Math.PI * 2) * 6, 2, 2, '#1f5c2e');
    r(hx + 63, 265, 4, 3, '#e0343f');
    const pinheiro = (cx, b, h) => { for (let i = 0; i < h; i++) { const w = Math.round(1 + (i % 12) * 0.9 + i * 0.25); r(cx - w, b - h + i, w * 2 + 1, 1, i % 12 < 2 ? '#e8f0ff' : '#14402a'); } r(cx - 2, b, 5, 6, '#4a2a12'); };
    pinheiro(18, 296, 70); pinheiro(200, 292, 62);
    r(0, 292, W, H - 292, '#e8f0ff');
    for (let x = 0; x < W; x++) r(x, 292 + Math.round(Math.sin(x / 13) * 2), 1, 3, '#ffffff');
    for (let i = 0; i < 16; i++) r(hx + 52 - i, 292 + i, 26 + i * 2, 1, i % 2 ? '#fff3c0' : '#fff8dc');
    SET.exterior = c;
  }
  // sobe: quanto a câmera subiu para o céu (0 = casa, CEU = só céu)
  function exterior(g, T, sobe) {
    const dy = Math.round(sobe) - CEU;
    g.drawImage(SET.exterior, 0, dy);
    const y0 = dy + CEU;
    if (y0 < H) {
      // gente feliz atrás das janelas e luzinhas no beiral
      [[62, 0], [77, 1.5], [136, 3], [151, 4.5]].forEach(([x, f], i) => {
        const b = Math.round(Math.abs(Math.sin(T * 3 + f)) * 2);
        R(g, x - 4, y0 + 225 - b, 8, 7, '#b8641f'); R(g, x - 6, y0 + 232 - b, 12, 6 + b, '#b8641f'); R(g, x - 4, y0 + 222 - b, 8, 3, i % 3 ? '#2a7a3e' : '#c0202b');
      });
      for (let i = 0; i < 17; i++) R(g, 38 + i * 9, y0 + 202 + (i % 2), 3, 3, Math.floor(T * 1.6 + i * 0.7) % 3 ? ['#ff4a4a', '#ffd700', '#4aa8ff', '#5ad86a'][i % 4] : '#4a2a20');
      for (let i = 0; i < 4; i++) { const u = (T * 0.25 + i / 4) % 1; g.globalAlpha = 0.6 * (1 - u); g.fillStyle = '#c8d0e8'; disco(g, 139 + u * 12, y0 + 132 - u * 26, 2 + Math.round(u * 3)); g.globalAlpha = 1; }
    }
  }
  function neve(g, T, sobe, n = 60) {
    for (let i = 0; i < n; i++) {
      const x = (hash(i) * W + Math.sin(T * 0.8 + i) * 7 + T * 3 + W) % W;
      const y = (hash(i + 50) * H + T * (14 + hash(i + 9) * 16) + sobe * 0.7) % H;
      const s = i % 4 ? 1 : 2;
      R(g, x, y, s, s, i % 4 ? '#c8d4f0' : '#ffffff');
    }
  }

  // Câmera, faixas, falas e letreiros

  const [WC, WG] = mk(W, H); // mundo do plano atual

  // Mostra o mundo com zoom inteiro: 1x plano aberto, 2x a 4x closes
  function mostra(ctx, [x, y, z]) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(WC, Math.round(clamp(x, 0, W - W / z)), Math.round(clamp(y, 0, H - H / z)), W / z, H / z, 0, 0, W, H);
  }
  function faixas(ctx, p) {
    const h = Math.round(BARRA * ease('out3', p));
    if (h <= 0) return;
    R(ctx, 0, 0, W, h, '#07050d'); R(ctx, 0, H - h, W, h, '#07050d');
  }
  function veu(ctx, a, cor = '#000') { if (a <= 0) return; ctx.globalAlpha = clamp(a); R(ctx, 0, 0, W, H, cor); ctx.globalAlpha = 1; }
  // Fecha ou abre um círculo preto (p: 1 = tudo aberto)
  function iris(ctx, x, y, p) {
    if (p >= 1) return;
    const r = Math.round(p * 260);
    ctx.fillStyle = '#07050d';
    for (let yy = 0; yy < H; yy += 2) {
      const d = Math.abs(yy - y);
      const w = d < r ? Math.floor(Math.sqrt(r * r - d * d) / 2) * 2 : 0;
      if (!w) { ctx.fillRect(0, yy, W, 2); continue; }
      ctx.fillRect(0, yy, Math.max(0, x - w), 2); ctx.fillRect(x + w, yy, W, 2);
    }
  }

  const NOME = { gio: ['GIO NOEL', '#c0202b'], doutor: ['DOUTOR VARICOCELE', '#7a1f2b'] };
  const LPS = 20; // letras por segundo
  const letras = (id) => FALAS[id].texto.join('').length;
  const cadencia = (id) => (FALAS[id].aparte ? 10 : LPS);
  const digitada = (f) => f.t + 0.2 + letras(f.id) / cadencia(f.id); // quando o texto termina

  // Caixa de fala com o nome de quem fala; o texto aparece letra por letra
  function caixa(ctx, f, t) {
    if (t < f.t || t >= f.fim) return;
    const F = FALAS[f.id];
    const pq = F.aparte;
    const corpo = pq ? 13 : 15;
    const lh = pq ? 14 : 17;
    const p = ease('back', (t - f.t) / 0.2);
    const { x, y, w } = f;
    const alt = 12 + F.texto.length * lh;
    const h = Math.max(4, Math.round(alt * Math.min(1.06, p)));
    const yy = y + Math.round((alt - h) / 2);
    const papel = pq ? '#efe6d2' : '#fff6e2';
    R(ctx, x + 2, yy - 2, w - 4, h + 4, INK); R(ctx, x - 2, yy + 2, w + 4, h - 4, INK); R(ctx, x, yy, w, h, INK);
    R(ctx, x + 2, yy, w - 4, h, papel); R(ctx, x, yy + 2, w, h - 4, papel);
    if (p < 0.98) return;
    for (let i = 0; i < 7; i++) { R(ctx, f.cauda - 8 + i, yy + h + i, 16 - 2 * i, 2, INK); R(ctx, f.cauda - 6 + i, yy + h - 1 + i, 12 - 2 * i, 1, papel); }
    if (!pq) {
      const [nome, cor] = NOME[F.quem];
      const sp = textSprite(nome, '#ffffff', 10, 0, INK);
      const tw = sp.w - sp.pad * 2;
      R(ctx, x + 6, yy - 10, tw + 10, 13, INK); R(ctx, x + 7, yy - 9, tw + 8, 11, cor);
      txt(ctx, nome, x + 11, yy - 10, '#ffffff', 10);
    }
    let n = Math.floor((t - f.t - 0.2) * cadencia(f.id));
    F.texto.forEach((l, i) => { txt(ctx, l.slice(0, clamp(n, 0, l.length)), x + 9, yy + 4 + i * lh, pq ? '#5a4a40' : INK, corpo); n -= l.length; });
    if (t > digitada(f) + 0.2 && Math.floor(t * 2.5) % 2) for (let i = 0; i < 3; i++) R(ctx, x + w - 11 + i, yy + h - 7 + i, 5 - 2 * i, 1, INK);
  }

  // Letreiro grande, entrando com "pop"
  function letreiro(ctx, str, y, t, size = 24, cor = '#ffd700', fora = '#7a1030') {
    if (t < 0) return;
    const s = Math.max(0.05, ease('back', t / 0.35));
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.scale(s, s);
    txt(ctx, str, 0, -size * 0.6, cor, size, 'center', 2, fora);
    ctx.restore();
  }
  // Barulho escrito (NHÉÉÉC, SLUUURP): aparece com pop, treme de leve e some
  function barulho(ctx, str, x, y, t, ini, fim, size = 18, cor = '#ffd36b') {
    if (t < ini || t > fim) return;
    const p = ease('back', (t - ini) / 0.15);
    txt(ctx, str, x + Math.round(Math.sin(t * 14)), y + (1 - p) * 12, cor, size, 'center', 1, INK);
  }

  // Cenas. Cada plano tem:
  //   dur, cam [x, y, zoom], fundo(g, t, T), itens (atores ou funções, de trás para frente), luz(g, t, T, pos),
  //   falas [{ id, t, fim, x, y, w, cauda }], sons [[t, nome]], musica [[t, nome ou null]], hud(ctx, t, T)
  // Ator: { k, x, y, pose, expr, look, pulos [[t, altura, duração]], ... }; qualquer valor pode ser trilha.
  // t é o tempo dentro do plano; T, o tempo da cena.

  const PIANO_X = 46;
  const ZE_X = 24;
  const IRMA_X = 90;
  const GIO_X = 126;
  const SACO_X = 160;
  const DOUTOR_X = 190;
  const FOGO_LUZ = [120, 300, 60, 1];
  const PORTA_LUZ = [193, 296, 62, 1];

  const pianoIrma = (tocando) => (g, t, T) => { piano(g, PIANO_X, 326, T, tocando); banco(g, IRMA_X, 336); };
  const irma = (o) => ({ k: 'irma', x: IRMA_X, y: 336, ...o });
  const ze = (o) => ({ k: 'ze', x: ZE_X, y: 342, ...o });
  const gio = (o) => ({ k: 'gio', x: GIO_X, ...o });
  const doutor = (o) => ({ k: 'doutor', x: DOUTOR_X, y: 338, ...o });
  // Vapor saindo da caneca que o ator segura
  const vaporDe = (k, lado = 'R') => (g, t, T, pos) => {
    const p = pos[k];
    if (['sip', 'fall', 'pull', 'dust', 'cover'].includes(p.pose)) return;
    vapor(g, p[lado][0] + (lado === 'R' ? 3 : -5), p[lado][1] - 6, T, (u) => val(p.a.x, p.t - u) - val(p.a.x, p.t));
  };

  function abertura() {
    const semLuz = { luz: false, fogo: 0.5, porta: 1 };
    return [
      { // 1. sala aconchegante
        dur: 1.8, cam: [0, 0, 1],
        musica: [[0, 'aconchego']], sons: [[0.4, 'pincel'], [1.2, 'pincel']],
        fundo: (g, t, T) => sala(g, T, { bola: seg(t, 0.2, 1.7) }),
        itens: [
          pianoIrma(true), irma({ pose: 'piano', expr: 'feliz' }), ze({ pose: 'paint', expr: 'feliz', look: 'R' }),
          (g, t) => saco(g, SACO_X, CHAO, t, { aberto: true }),
          gio({ pose: 'tie', look: 'R' }),
        ],
      },
      { // 1b. Gio fecha o saco, orgulhoso
        dur: 1.5, cam: [84, 190, 2], sons: [[0.55, 'laco'], [0.7, 'brilho']],
        fundo: (g, t, T) => sala(g, T),
        itens: [
          pianoIrma(true), irma({ pose: 'piano', expr: 'feliz' }),
          (g, t) => { saco(g, SACO_X, CHAO, t, { aberto: t < 0.55, am: t > 0.55 && t < 0.7 ? 3 : t >= 0.7 && t < 0.8 ? -2 : 0 }); },
          gio({ pose: [[0, 'tie'], [0.65, 'proud']], expr: [[0, 'neutro'], [0.65, 'feliz']], look: [[0, 'R'], [0.65, '']], pulos: [[0.72, 4, 0.25]] }),
          (g, t) => { estrela(g, SACO_X + 12, 296, seg(t, 0.75, 1.15)); estrela(g, SACO_X - 12, 312, seg(t, 0.95, 1.3)); },
        ],
      },
      { // 2. a luz falha, a porta range, a sombra do Doutor
        dur: 2.4, cam: [0, 0, 1],
        musica: [[0.25, null], [1.5, 'tensa']], sons: [[0.25, 'luzfalha'], [1.0, 'porta'], [1.75, 'passo']],
        fundo: (g, t, T) => { const off = apagada(t); sala(g, T, { luz: !off, fogo: off ? 0.5 : 1, porta: ease('out3', seg(t, 1.0, 1.7)) }); },
        itens: [
          pianoIrma(false),
          irma({ pose: [[0, 'piano'], [0.4, 'idle']], expr: [[0, 'feliz'], [0.4, 'surpreso']], look: [[0, ''], [1.15, 'R']], pulos: [[0.5, 6, 0.3]] }),
          ze({ pose: [[0, 'paint'], [0.4, 'armsUp'], [0.9, 'idle']], expr: [[0, 'feliz'], [0.4, 'surpreso']], look: [[0, 'R']], pulos: [[0.45, 11, 0.36]] }),
          (g, t) => saco(g, SACO_X, CHAO, t),
          gio({ expr: [[0, 'feliz'], [0.4, 'surpreso']], look: [[0, ''], [1.25, 'R']], pulos: [[0.55, 5, 0.3]] }),
        ],
        luz: (g, t, T, pos) => {
          if (!apagada(t)) return;
          const ab = ease('out3', seg(t, 1.0, 1.7));
          escuro(g, 0.74, false, [FOGO_LUZ, [193, 296, Math.round(62 * ab), ab]]);
          brilho(g, 120, 306, 34, '#ff7a2a', 0.5);
          if (ab <= 0) return;
          porta(g, T, ab, true);
          g.globalAlpha = 0.28 * ab;
          for (let i = 0; i < 26; i++) R(g, DOOR.x + 5 - i * 2.4, 326 + i, DOOR.w - 5 + i * 1.6, 1, '#8fb0ff');
          g.globalAlpha = 1;
          if (t < 1.6) return;
          g.save(); g.beginPath(); g.rect(DOOR.x + 5, DOOR.y, DOOR.w - 5, 90); g.clip();
          const p = ator(g, SOMBRA, t, T);
          g.restore();
          vapor(g, p.R[0] + 1, p.R[1] - 6, T);
        },
        hud: (ctx, t) => barulho(ctx, 'NHÉÉÉC...', 176, 222, t, 1.05, 1.75, 14, '#cfd8ff'),
      },
      { // 3. entra e dá um gole demorado; todos esperam, parados
        dur: 2.4, cam: [108, 190, 2],
        sons: [[0.05, 'passo'], [0.3, 'passo'], [1.0, 'gole'], [2.1, 'ah']],
        fundo: (g, t, T) => sala(g, T, semLuz),
        itens: [
          gio({ expr: 'surpreso', look: 'R' }),
          (g, t) => saco(g, SACO_X, CHAO, t),
          doutor({ x: [[0, 212], [0.55, DOUTOR_X, 'out']], pose: [[0, 'walk'], [0.55, 'mug'], [0.95, 'sip'], [2.05, 'mug']], expr: [[0, 'neutro'], [0.95, 'saboreia'], [2.35, 'neutro']] }),
          vaporDe('doutor'),
        ],
        luz: penumbra,
        hud: (ctx, t) => barulho(ctx, 'SLUUURP', 160, 150, t, 1.0, 2.0, 22),
      },
      { // 4. "Natal? Só depois do meu café."
        dur: 2.8, cam: [108, 190, 2],
        fundo: (g, t, T) => sala(g, T, semLuz),
        itens: [
          gio({ expr: 'surpreso', look: [[0, 'R']] }),
          (g, t) => saco(g, SACO_X, CHAO, t),
          doutor({ pose: 'mug', expr: [[0, 'neutro'], [2.2, 'ironico']], look: [[0, ''], [2.2, 'L']] }),
          vaporDe('doutor'),
        ],
        luz: penumbra,
        falas: [{ id: 'cafe', t: 0.15, fim: 2.75, x: 14, y: 96, w: 188, cauda: 164 }],
      },
      { // 5. a luz volta; puxa o saco, que não sai do lugar, e escorrega
        dur: 3.0, cam: [108, 192, 2],
        musica: [[0, 'roubo'], [1.75, null]],
        sons: [[0, 'acende'], [0.35, 'forca'], [0.95, 'forca'], [1.4, 'forca'], [1.7, 'escorrega'], [2.05, 'tombo']],
        fundo: (g, t, T) => sala(g, T, { porta: 1 }),
        itens: [
          gio({ x: 122, expr: [[0, 'surpreso'], [0.5, 'bravo'], [2.0, 'surpreso']], look: 'R', pulos: [[2.05, 5, 0.25]] }),
          (g, t) => {
            const puxao = t < 1.7 ? Math.max(0, Math.sin((t - 0.2) * 5.6)) : 0;
            const volta = t >= 1.7 ? Math.round(Math.sin((t - 1.7) * 26) * 5 * (1 - seg(t, 1.7, 2.2))) : 0;
            saco(g, SACO_X + 2, CHAO, t, { incl: Math.round(puxao * 6) + volta, am: puxao > 0.7 ? -2 : 0 });
          },
                    doutor({
            y: 340, x: [[0, 188], [0.25, 188], [0.6, 191, 'out'], [0.8, 188], [1.15, 192, 'out'], [1.3, 188], [1.68, 193, 'out'], [1.72, 190], [2.05, 196, 'out']],
            pose: [[0, 'idle'], [0.15, 'pull'], [1.7, 'fall']], expr: [[0, 'neutro'], [0.15, 'esforco'], [1.7, 'surpreso']], look: [[0, 'L'], [1.7, ''], [2.6, 'L']], pulos: [[1.7, 14, 0.35]],
          }),
          (g, t, T) => { caneca(g, 206, 345); vapor(g, 205, 339, T, null, 4); },
          (g, t) => { if (t > 0.3 && t < 1.7) for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; R(g, 192 + (i - 1) * 12 * (0.6 + u), 280 - Math.sin(u * Math.PI) * 9, 2, 3, '#bfe6ff'); } },
          (g, t) => { if (t > 2.05) for (let i = 0; i < 3; i++) { const a = t * 5 + (i * Math.PI * 2) / 3; estrela(g, 197 + Math.cos(a) * 16, 281 + Math.sin(a) * 4, 0.35 + 0.2 * Math.sin(a), '#ffd23f'); } },
        ],
        hud: (ctx, t) => { barulho(ctx, 'HNNNG!', 150, 118, t, 0.4, 1.65, 22, '#ff9a7a'); barulho(ctx, 'PLOFT!', 164, 118, t, 2.05, 2.75, 24, '#ffffff'); },
      },
      { // 5b. disfarça: alisa o paletó e toma café como se nada fosse
        dur: 2.0, cam: [142, 238, 3], sons: [[0.15, 'pano'], [0.45, 'pano'], [1.1, 'golinho']],
        fundo: (g, t, T) => sala(g, T, { porta: 1 }),
        itens: [
          (g, t) => saco(g, SACO_X, CHAO, t),
          doutor({ y: 340, pose: [[0, 'dust'], [0.75, 'mug'], [1.05, 'sip'], [1.65, 'mug']], expr: [[0, 'disfarca'], [1.05, 'saboreia'], [1.65, 'disfarca']], look: [[0, 'L'], [0.4, 'R'], [0.75, ''], [1.65, 'L']] }),
          vaporDe('doutor'),
        ],
        hud: (ctx, t) => barulho(ctx, 'sluurp', 60, 120, t, 1.05, 1.6, 16),
      },
      { // 5c. sai arrastando, tentando manter a pose
        dur: 1.9, cam: [108, 192, 2], musica: [[0, 'roubo']], sons: [[0.2, 'arrasto'], [0.75, 'arrasto'], [1.3, 'arrasto']],
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true }),
        itens: [
          gio({ x: 122, expr: 'bravo', look: 'R' }),
          (g, t) => { const x = val(ARRASTA, t); const an = x - val(ARRASTA, t - 0.05); saco(g, x - 27, CHAO, t, { incl: 9, am: an > 0.4 ? -1 : 1 }); if (an > 0.4) poeira(g, x - 40, CHAO, (t * 2.2) % 0.4, 0.6); },
          doutor({ y: 340, x: ARRASTA, pose: 'drag', expr: 'ironico' }),
          vaporDe('doutor'),
        ],
        hud: (ctx, t) => barulho(ctx, 'RRRASP...', 150, 118, t, 0.25, 1.6, 18, '#e0c0a0'),
      },
      { // 6a. "Esse saco não é seu!"
        dur: 2.6, cam: [92, 190, 2], musica: [[0, 'aventura']], sons: [[0.35, 'passo']],
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true }),
        itens: [gio({ x: [[0, 122], [0.2, 120], [0.45, 140, 'back']], pose: [[0, 'idle'], [0.35, 'point']], expr: 'bravo', look: 'R', pulos: [[0.22, 6, 0.24]] })],
        falas: [{ id: 'saco', t: 0.5, fim: 2.55, x: 24, y: 112, w: 160, cauda: 100 }],
      },
      { // 6b. tudo para; o Gio vira para a câmera
        dur: 3.2, cam: [104, 210, 3], parado: true, musica: [[0, null]],
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true }),
        itens: [gio({ x: 140, calmo: true, semPiscar: true, tx: [[0, 2], [0.55, 2], [0.95, 0, 'io']], look: [[0, 'R'], [0.75, '']], expr: [[0, 'serio'], [1.0, 'ironico']] })],
        falas: [{ id: 'laEle', t: 1.15, fim: 3.2, x: 126, y: 172, w: 76, cauda: 146 }],
      },
      { // 6b. o Zé e a irmã se olham
        dur: 1.2, cam: [3, 190, 2], parado: true,
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true }),
        itens: [
          pianoIrma(false),
          irma({ calmo: true, semPiscar: true, expr: [[0, 'neutro'], [0.4, 'surpreso']], look: [[0, 'R'], [0.4, 'L']], tx: [[0, 1], [0.3, 1], [0.45, -2]] }),
          ze({ calmo: true, semPiscar: true, expr: [[0, 'neutro'], [0.3, 'surpreso']], look: 'R', tx: [[0, 0], [0.2, 0], [0.35, 2]] }),
        ],
      },
      { // 6c. ajeita o gorro: "Vamo nessa!"
        dur: 2.2, cam: [86, 190, 2], musica: [[0, 'aventura']], sons: [[0.1, 'pano'], [0.55, 'brilho']],
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true }),
        itens: [
          gio({ x: 140, pose: [[0, 'hatfix'], [0.65, 'proud']], expr: 'decidido', pulos: [[0.68, 5, 0.26]] }),
          (g, t) => estrela(g, 156, 288, seg(t, 0.5, 0.9)),
        ],
        falas: [{ id: 'vamo', t: 0.6, fim: 2.15, x: 48, y: 112, w: 108, cauda: 104 }],
      },
      { // 7. corre, volta para pegar o pudim e sai de novo
        dur: 3.3, cam: [100, 192, 2],
        sons: [[0.12, 'corre'], [1.05, 'corre'], [1.55, 'plim'], [2.3, 'corre'], [2.75, 'cortina']],
        fundo: (g, t, T) => sala(g, T, { porta: 1, mesa: true, pudim: t < 1.58 }),
        itens: [
          gio({
            x: [[0, 140], [0.15, 136], [0.55, 236, 'in'], [1.0, 236], [1.32, 132, 'out'], [2.25, 132], [2.35, 128], [2.85, 240, 'in']],
            pose: [[0, 'idle'], [0.12, 'run'], [1.0, 'runBack'], [1.32, 'idle'], [1.42, 'grabLow'], [1.62, 'pudim'], [2.3, 'pudimRun']],
            expr: [[0, 'decidido'], [1.35, 'surpreso'], [1.62, 'feliz']], look: [[0, 'R'], [1.62, ''], [2.3, 'R']], pulos: [[1.72, 6, 0.26]],
          }),
          (g, t) => { if (t > 1.6 && t < 2.2) { estrela(g, 162, 292, seg(t, 1.65, 2.0)); estrela(g, 144, 296, seg(t, 1.85, 2.2)); } },
        ],
        hud: (ctx, t) => iris(ctx, 170, 230, 1 - ease('in', seg(t, 2.8, 3.2))),
      },
    ];
  }
  const ARRASTA = [[0, 186], [0.45, 196, 'out'], [0.6, 196], [1.05, 208, 'out'], [1.2, 208], [1.9, 252, 'in']];
  const SOMBRA = { k: 'doutor', x: 194, y: 332, pose: 'mug', sil: true, semSombra: true, calmo: true, semPiscar: true };
  const apagada = (t) => (t > 0.25 && t < 0.4) || t > 0.6;
  function penumbra(g) {
    escuro(g, 0.55, false, [FOGO_LUZ, PORTA_LUZ, [182, 290, 40, 0.8]]);
    brilho(g, 120, 306, 34, '#ff7a2a', 0.4);
  }

  function final() {
    return [
      { // 8. consultório depois da explosão
        dur: 1.6, cam: [0, 0, 1], musica: [[0, null]], sons: [[0.1, 'fumaca']],
        fundo: (g, t, T) => consultorio(g, T),
        itens: [(g, t, T) => { vapor(g, 101, 284, T, null, 4); }, doutor({ x: 108, y: CHAO, pose: 'sitFloor', expr: 'triste', messy: true, look: 'D' })],
        hud: (ctx, t) => veu(ctx, 1 - seg(t, 0, 0.6)),
      },
      { // 8b. vira a caneca: uma única gota
        dur: 2.9, cam: [54, 192, 2], sons: [[0.4, 'pano'], [1.75, 'gota']],
        fundo: (g, t, T) => consultorio(g, T),
        itens: [
          doutor({ x: 108, y: CHAO, pose: [[0, 'sitFloor'], [0.4, 'mugFlip']], expr: 'triste', messy: true, look: [[0, 'D'], [0.45, 'R'], [1.75, 'D']], tx: [[0, 0], [0.45, 1], [2.3, 0]] }),
          (g, t, T, pos) => {
            const [x, y] = [pos.doutor.R[0] + 5, pos.doutor.R[1] + 4];
            if (t > 0.9 && t < 1.45) { const u = seg(t, 0.9, 1.4); R(g, x - 1, y, 3, 1 + Math.round(u * 3), '#a85a2a'); } // a gota cresce...
            if (t >= 1.45 && t < 1.75) { const yy = y + EASE.in(seg(t, 1.45, 1.75)) * (338 - y); R(g, x, yy - 2, 1, 2, '#a85a2a'); R(g, x - 1, yy, 3, 4, '#a85a2a'); R(g, x - 1, yy + 1, 1, 2, '#f0c090'); }
            if (t >= 1.75) { const u = seg(t, 1.75, 2.0); if (u < 1) [-1, 1].forEach((s) => R(g, x + s * u * 6, 337 - Math.sin(u * Math.PI) * 6, 2, 2, '#7a4020')); R(g, x - 2, 339, 6, 1, '#5a2e18'); }
          },
        ],
        hud: (ctx, t) => barulho(ctx, 'plic.', 150, 258, t, 1.75, 2.5, 14, '#cfd8ff'),
      },
      { // 9. "Eu só queria ser um bom guri."
        dur: 3.8, cam: [72, 240, 3], musica: [[0, 'emotiva']],
        fundo: (g, t, T) => consultorio(g, T, 0.6),
        itens: [doutor({ x: 108, y: CHAO, pose: 'sitFloor', expr: [[0, 'olhaPraBaixo'], [0.6, 'triste']], messy: true, look: 'D', calmo: true })],
        luz: (g, t) => escuro(g, 0.62 * seg(t, -0.6, 0.6), true, [[108, 302, 44, 0.9]]),
        falas: [{ id: 'guri', t: 0.7, fim: 3.7, x: 30, y: 62, w: 156, cauda: 108 }],
      },
      { // 10. facho de luz: o Gio aparece em pose de herói
        dur: 6.0, cam: [54, 178, 2], musica: [[0, null], [0.7, 'heroi']], sons: [[0.7, 'facho'], [1.45, 'pouso'], [2.0, 'brilho']],
        fundo: (g, t, T) => {
          consultorio(g, T, 0.4);
          const luz = ease('io', seg(t, 0.7, 1.4));
          tinge(g, '#6a5a86', 'multiply', 1);
          facho(g, T, luz);
          entulho(g, 84, 342);
        },
        itens: [
          (g, t, T) => { if (t > 1.45) auraHeroi(g, T, ease('out', seg(t, 1.45, 2.0))); },
          doutor({ x: 138, y: 344, pose: 'sitFloor', expr: [[0, 'triste'], [0.95, 'surpreso']], messy: true, look: [[0, 'D'], [0.95, 'L']], tx: [[0, 0], [0.95, 0], [1.15, -2]], pulos: [[0.95, 3, 0.2]] }),
          { k: 'gio', entra: 1.05, x: [[0, 40], [1.05, 44], [1.45, 84, 'out']], y: [[0, 300], [1.05, 270], [1.45, 330, 'in']], pose: [[0, 'jump'], [1.45, 'hero']], expr: [[0, 'decidido']], look: 'R', semPiscar: false, semSombra: true },
          (g, t) => poeira(g, 84, 332, t - 1.45, 1.8),
          (g, t, T) => poeiraDourada(g, T, seg(t, 0.9, 1.6)),
        ],
        falas: [{ id: 'presente', t: 2.3, fim: 5.9, x: 14, y: 52, w: 188, cauda: 70 }],
      },
      { // 11. segura a mão dele
        dur: 1.9, cam: [77, 250, 3], sons: [[0.55, 'plim'], [1.05, 'pano']],
        fundo: (g, t, T) => { consultorio(g, T, 0.3); tinge(g, '#ffe2b8', 'multiply', 0.7); },
        itens: [
          gio({ x: 93, pose: 'reach', expr: [[0, 'neutro'], [0.6, 'feliz']], look: 'R' }),
          doutor({ x: [[0, 134], [1.05, 134], [1.3, 136]], y: CHAO, pose: [[0, 'sitFloor'], [0.35, 'handUp'], [1.05, 'offer']], expr: [[0, 'surpreso'], [0.75, 'envergonhado'], [1.3, 'feliz']], messy: true, look: 'L', pulos: [[1.05, 5, 0.3]] }),
          (g, t) => { estrela(g, 114, 310, seg(t, 0.55, 0.95)); estrela(g, 121, 326, seg(t, 0.7, 1.05)); estrela(g, 107, 327, seg(t, 0.8, 1.15)); },
        ],
      },
      { // 11b. devolve o saco, envergonhado
        dur: 2.9, cam: [54, 192, 2], sons: [[0.05, 'arrasto'], [0.55, 'arrasto'], [1.5, 'plim']],
        fundo: (g, t, T) => { consultorio(g, T, 0.3); tinge(g, '#ffe2b8', 'multiply', 0.7); },
        itens: [
          gio({ x: 72, pose: [[0, 'idle'], [1.55, 'proud']], expr: 'feliz', look: [[0, 'R']], pulos: [[1.55, 5, 0.26]] }),
          doutor({ x: DEVOLVE, y: CHAO, pose: [[0, 'pushSack'], [1.1, 'giveSack'], [1.75, 'shy']], expr: [[0, 'esforco'], [1.1, 'envergonhado'], [2.3, 'timido']], messy: true, look: [[0, 'L'], [1.1, 'D'], [2.3, 'L']] }),
          (g, t) => { const x = val(DEVOLVE, t); const anda = x - val(DEVOLVE, t - 0.05) < -0.3; saco(g, x - 32, CHAO + 2, t, { incl: anda ? -3 : 0, am: t > 1.1 && t < 1.25 ? 2 : 0 }); if (anda) poeira(g, x - 12, CHAO, (t * 2.2) % 0.4, 0.6); },
        ],
      },
      { // 12. o Zé pinta a caneca com um floreio exagerado
        dur: 3.0, cam: [52, 188, 2], musica: [[0, 'festa']], sons: [[0.05, 'corre'], [0.8, 'pincel'], [1.1, 'pincel'], [1.4, 'pincel'], [1.75, 'plim'], [2.35, 'lanca'], [2.62, 'splat']],
        fundo: (g, t, T) => { consultorio(g, T, 0.2); tinge(g, '#ffe8c8', 'multiply', 0.6); },
        itens: [
          doutor({ x: 128, y: CHAO, pose: 'mugL', natal: [[0, false], [1.75, true]], messy: true, expr: [[0, 'timido'], [0.9, 'surpreso'], [1.85, 'feliz'], [2.62, 'surpreso']], look: [[0, 'L'], [1.85, 'D'], [2.62, '']], paint: [[0, false], [2.62, true]], calmo: true }),
          ze({ x: [[0, 40], [0.5, 82, 'out']], y: CHAO, pose: [[0, 'jump'], [0.5, 'idle'], [0.75, 'flourish'], [1.8, 'tada']], expr: [[0, 'feliz'], [1.8, 'risonho']], look: [[0, 'R'], [1.8, '']], pulos: [[0.05, 16, 0.4], [1.85, 9, 0.3]] }),
          (g, t, T, pos) => {
            const [x, y] = [pos.doutor.L[0] - 4, pos.doutor.L[1]];
            const cores = ['#e2433b', '#2f9e4e', '#ffd23f', '#3a8ae8', '#ffffff'];
            if (t > 0.8 && t < 1.8) for (let i = 0; i < 30; i++) { // redemoinho de tinta em volta da caneca
              const a = t * 11 - i * 0.28;
              const r = 11 + Math.sin(t * 5) * 3 + (i % 4) * 2;
              const s = i < 9 ? 3 : i < 20 ? 2 : 1;
              R(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, s, s, cores[i % 5]);
            }
            for (let i = 0; i < 4; i++) estrela(g, x + [-9, 8, -4, 10][i], y + [-8, -10, 9, 6][i], seg(t, 1.75 + i * 0.09, 2.2 + i * 0.09));
            if (t > 2.35 && t < 2.62) { const u = seg(t, 2.35, 2.62); const gx = 105 + u * 23; const gy = 286 + u * 8 - Math.sin(u * Math.PI) * 18; R(g, gx, gy, 4, 3, '#e2433b'); R(g, gx - 3, gy + 1, 2, 2, '#e2433b'); }
            if (t >= 2.62 && t < 2.9) { const u = seg(t, 2.62, 2.9); for (let i = 0; i < 8; i++) R(g, 128 + Math.cos(i * 0.8) * (4 + u * 12), 294 + Math.sin(i * 0.8) * (4 + u * 10), 2, 2, '#e2433b'); }
          },
        ],
        hud: (ctx, t) => barulho(ctx, 'SPLAT!', 158, 140, t, 2.62, 3.0, 24, '#ff6a5a'),
      },
      { // 12b. segura o riso... e sorri de verdade
        dur: 3.7, cam: [84, 236, 3], musica: [[0, null], [1.65, 'festa']], sons: [[1.4, 'pff'], [1.75, 'risada'], [2.3, 'risada'], [2.9, 'risada']],
        fundo: (g, t, T) => { consultorio(g, T, 0.2); tinge(g, '#ffe8c8', 'multiply', 0.6); },
        itens: [
          doutor({
            x: [[0, 128]], y: CHAO, pose: [[0, 'mugL'], [1.65, 'laugh']], natal: true, messy: true, paint: true, calmo: true, semPiscar: true,
            expr: [[0, 'surpreso'], [0.35, 'segura'], [1.65, 'risonho']], look: '', tx: 0, treme: [0.85, 1.65],
          }),
          ze({ x: 92, y: CHAO, pose: [[0, 'cover'], [1.85, 'armsUp']], expr: [[0, 'surpreso'], [1.85, 'risonho']], look: [[0, 'R']], semPiscar: true, pulos: [[1.95, 7, 0.3], [2.5, 7, 0.3], [3.05, 7, 0.3]] }),
        ],
        hud: (ctx, t) => { barulho(ctx, 'pff...', 172, 118, t, 1.35, 1.65, 16, '#ffffff'); barulho(ctx, 'HAHAHA!', 134, 92, t, 1.8, 3.2, 24); iris(ctx, 132, 220, 1 - ease('in', seg(t, 3.25, 3.65))); },
      },
      { // 13. a ceia
        dur: 2.7, cam: [0, 0, 1], sons: [[0.9, 'desliza']],
        fundo: (g, t, T) => sala(g, T),
        itens: [
          (g, t, T) => { piano(g, 1, 326, T, true); banco(g, 44, 336); },
          irma({ x: 44, pose: 'piano', expr: 'feliz' }),
          ze({ x: 98, y: 330, pose: [[0, 'table'], [0.85, 'push'], [1.7, 'table']], expr: 'feliz', look: [[0, ''], [0.7, 'R']], semSombra: true }),
          gio({ x: 141, y: 330, pose: 'table', expr: 'feliz', look: [[0, ''], [0.95, 'L'], [1.7, 'D']], semSombra: true }),
          doutor({ x: 185, y: 331, pose: 'tableMug', natal: true, expr: 'feliz', hat: 'torto', paint: true, semSombra: true }),
          (g, t, T) => ceia(g, T),
          (g, t) => arroz(g, Math.round(val([[0, 100], [0.85, 100], [1.7, 141, 'out']], t)), 322),
        ],
        hud: (ctx, t) => iris(ctx, 130, 290, ease('out', seg(t, 0, 0.5))),
      },
      { // 13b. o arroz com uva-passa
        dur: 5.0, cam: [87, 194, 2], musica: [[0.9, null], [4.4, 'festa']], sons: [[1.9, 'enjoo'], [3.0, 'desliza'], [3.6, 'desliza']],
        fundo: (g, t, T) => sala(g, T),
        itens: [
          ze({ x: 98, y: 330, pose: 'table', expr: [[0, 'feliz'], [2.2, 'surpreso']], look: 'R', semSombra: true }),
          gio({ x: 141, y: 330, pose: [[0, 'table'], [2.9, 'push']], expr: [[0, 'feliz'], [0.9, 'neutro'], [1.8, 'enjoado']], look: [[0, 'D'], [1.25, '']], semSombra: true, calmo: true, semPiscar: true }),
          doutor({ x: 185, y: 331, pose: 'tableMug', natal: true, expr: [[0, 'feliz'], [3.9, 'surpreso']], look: [[0, ''], [2.9, 'L']], hat: 'torto', paint: true, semSombra: true }),
          (g, t, T) => ceia(g, T),
          (g, t, T) => {
            const x = Math.round(val([[0, 141], [2.95, 141], [3.4, 148, 'io'], [3.5, 148], [4.2, 164, 'io']], t));
            arroz(g, x, 322);
            if (t > 1.5) for (let i = 0; i < 4; i++) { const u = (T * 0.4 + i / 4) % 1; g.globalAlpha = 0.8 * (1 - u); R(g, x + (i % 2 ? 15 : -17) + Math.sin(u * 6 + i) * 2, 314 - u * 16, 2, 2, '#b8d86a'); g.globalAlpha = 1; } // cheirinho suspeito
          },
        ],
        hud: (ctx, t) => veu(ctx, seg(t, 4.7, 5.0)),
      },
      { // 14. a câmera se afasta: a casa iluminada, com neve
        dur: 4.6, cam: [[0, 35, 161, 3], [0.9, 54, 134, 2], [1.8, 0, 0, 1]], sons: [[2.4, 'natal']],
        fundo: (g, t, T) => { exterior(g, T, 0); neve(g, T, 0); },
        itens: [],
        hud: (ctx, t) => { veu(ctx, 1 - seg(t, 0, 0.4)); letreiro(ctx, LETREIROS.natal, 104, t - 2.4, 30); },
      },
    ];
  }
  const DEVOLVE = [[0, 200], [0.4, 172, 'out'], [0.55, 172], [1.1, 142, 'io']];

  // Luz do herói: três fachos dourados na diagonal, vindos do alto à esquerda
  const FACHOS = [[-8, 13, 0.95], [22, 20, 1], [58, 9, 0.7]]; // [x no alto do quadro, meia largura, força]
  function facho(g, T, luz) {
    if (luz <= 0) return;
    const y0 = 178;
    FACHOS.forEach(([x0, meia, k], i) => {
      const vivo = k * luz * (0.86 + 0.14 * Math.sin(T * 1.3 + i * 2));
      for (let y = y0; y < 356; y += 2) {
        const d = y - y0;
        const cx = 54 + x0 + d * 0.42;
        const larg = meia + d * 0.07;
        const some = 1 - 0.35 * (d / 178);
        [[1, '#4a3412'], [0.72, '#3a2a10'], [0.4, '#46350f']].forEach(([f, cor]) => { // três degraus: borda, meio, miolo
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = vivo * some;
          R(g, cx - larg * f, y, larg * 2 * f, 2, cor);
        });
      }
    });
    // poça de luz no chão
    g.fillStyle = '#5a4216';
    g.globalAlpha = luz * 0.8;
    for (let dy = -9; dy <= 9; dy++) { const w = Math.round(Math.sqrt(1 - (dy / 9.5) ** 2) * 46); g.fillRect(92 - w, 344 + dy, w * 2, 1); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  function poeiraDourada(g, T, luz) {
    if (luz <= 0) return;
    for (let i = 0; i < 46; i++) {
      const u = (T * (0.05 + hash(i) * 0.07) + hash(i + 11)) % 1;
      const [x0, meia] = FACHOS[i % 3];
      const d = (1 - u) * 170;
      const x = 54 + x0 + d * 0.42 + (hash(i + 23) * 2 - 1) * (meia + d * 0.07) + Math.sin(T * 1.5 + i) * 2;
      const pisca = 0.5 + 0.5 * Math.sin(T * 3 + i * 1.7);
      g.globalAlpha = luz * (0.35 + 0.65 * pisca) * Math.sin(u * Math.PI);
      const s = i % 6 === 0 ? 2 : 1;
      R(g, x, 178 + d, s, s, i % 3 ? '#ffe9a8' : '#ffffff');
    }
    g.globalAlpha = 1;
  }
  // Raios girando devagar atrás do herói e estrelinhas em volta
  function auraHeroi(g, T, p) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#ffd36b';
    for (let i = 4; i >= 1; i--) { g.globalAlpha = 0.09 * p; disco(g, 84, 286, Math.round(11 * i * (0.9 + 0.1 * p))); }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + T * 0.22;
      for (let r = 26; r < 26 + 26 * p; r += 2) { g.globalAlpha = 0.3 * p * (1 - (r - 26) / 28); const s = 1 + Math.floor((r - 26) / 9); R(g, 84 + Math.cos(a) * r - s / 2, 284 + Math.sin(a) * r - s / 2, s + 1, s + 1, '#ffc850'); }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 7; i++) { const u = (T * 0.7 + i / 7) % 1; const v = Math.floor(T * 0.7 + i / 7); estrela(g, 84 + (hash(i * 7 + v) * 2 - 1) * 38, 256 + hash(i * 3 + v) * 70, u); }
  }
  function entulho(g, x, y) {
    const pedra = (px, py, w, h, c) => { R(g, px - 1, py - 1, w + 2, h + 2, INK); R(g, px, py, w, h, c); R(g, px, py, w, 2, '#8a8494'); };
    pedra(x - 25, y - 7, 18, 8, '#5a5566'); pedra(x + 8, y - 8, 17, 9, '#544f60'); pedra(x - 14, y - 11, 30, 12, '#6a6476'); pedra(x - 6, y - 2, 12, 4, '#4a4656');
  }

  function ceia(g, T) {
    const [x0, x1, y] = [76, 209, 320];
    R(g, x0 - 1, y - 1, x1 - x0 + 2, 24, INK); R(g, x0, y, x1 - x0, 3, BRANCO); R(g, x0, y + 3, x1 - x0, 19, '#c0404a'); R(g, x0, y + 3, x1 - x0, 2, '#e86068');
    for (let x = x0 + 4; x < x1 - 4; x += 10) { R(g, x, y + 16, 5, 6, '#a02a36'); R(g, x + 1, y + 10, 2, 2, '#ffd23f'); }
    R(g, x0 + 4, y + 22, 4, 12, '#5a3418'); R(g, x1 - 8, y + 22, 4, 12, '#5a3418');
    // peru, vela e pudim entre os lugares
    R(g, 113, 317, 16, 3, '#d8dcff'); R(g, 114, 309, 14, 8, INK); R(g, 115, 310, 12, 7, '#b8652e'); R(g, 117, 308, 8, 3, '#d88a48'); R(g, 126, 312, 5, 2, '#f0e0c8');
    R(g, 163, 306, 3, 14, BRANCO); R(g, 163 + (Math.floor(T * 5) % 2), 302, 2, 4, '#ffb52e'); R(g, 164, 303, 1, 2, '#fff0a0');
    pudim(g, 196, 308);
    R(g, 80, 306, 3, 14, BRANCO); R(g, 80 + (Math.floor(T * 5 + 1) % 2), 302, 2, 4, '#ffb52e');
  }

  // Créditos
  const ROLO = { ini: 1.0, v0: 36, ac: 13, passo: 52, base: 296, topo: 78 };
  const rolado = (t) => { const u = Math.max(0, t - ROLO.ini); return ROLO.v0 * u + (ROLO.ac * u * u) / 2; };
  const quandoRolou = (s) => ROLO.ini + (-ROLO.v0 + Math.sqrt(ROLO.v0 ** 2 + 2 * ROLO.ac * s)) / ROLO.ac;
  const FIM_ROLO = quandoRolou((CREDITOS.length - 1) * ROLO.passo + ROLO.base - ROLO.topo + 20);
  const ELENCO_T = FIM_ROLO + 0.7;
  const VOLTA_T = ELENCO_T + ELENCO.length * 1.1 + 1.7;
  // Reações: cada nome repetido deixa todo mundo mais incrédulo
  const REACAO = {
    gio: ['feliz', 'neutro', 'neutro', 'surpreso', 'ironico', 'surpreso', 'decidido', 'surpreso', 'enjoado', 'enjoado'],
    ze: ['feliz', 'feliz', 'neutro', 'neutro', 'surpreso', 'surpreso', 'surpreso', 'bravo', 'bravo', 'surpreso'],
    irma: ['feliz', 'neutro', 'neutro', 'surpreso', 'surpreso', 'triste', 'surpreso', 'surpreso', 'bravo', 'bravo'],
    doutor: ['neutro', 'neutro', 'ironico', 'ironico', 'surpreso', 'disfarca', 'surpreso', 'triste', 'surpreso', 'risonho'],
  };
  const CANTOS = [['ze', 2, 26, 'R'], ['irma', 160, 26, 'L'], ['gio', 2, 302, 'R'], ['doutor', 160, 302, 'L']];
  const tReacao = CREDITOS.map((_, i) => quandoRolou(i * ROLO.passo + 90));

  function creditos() {
    const dur = VOLTA_T + 5.2;
    const sobe = [[0, 0], [1.4, CEU, 'io'], [VOLTA_T - 0.2, CEU], [VOLTA_T + 1.2, 0, 'io']];
    const sons = tReacao.map((t, i) => [t, 'blip', i]);
    ELENCO.forEach((_, i) => sons.push([ELENCO_T + 0.3 + i * 1.1, 'plim']));
    sons.push([VOLTA_T + 1.4, 'natal']);
    return [{
      dur, cam: [0, 0, 1], musica: [[0, 'festa']], sons,
      fundo: (g, t, T) => {
        const s = val(sobe, t);
        exterior(g, T, s);
        if (t > ELENCO_T - 0.4 && t < VOLTA_T) elenco(g, t - ELENCO_T, T);
        if (t > VOLTA_T) turma(g, t - VOLTA_T, T, Math.round(s));
        neve(g, T, s, t > 1 && t < VOLTA_T ? 26 : 60);
      },
      itens: [],
      hud: (ctx, t, T) => {
        if (t < 1.2) letreiro(ctx, LETREIROS.natal, 104 + val([[0, 0], [1.2, 300, 'in']], t), 1, 30);
        if (t < ELENCO_T - 0.3) rolo(ctx, t, T);
        if (t > VOLTA_T + 1.2) letreiro(ctx, LETREIROS.natal, 104, t - VOLTA_T - 1.4, 30);
        veu(ctx, seg(t, dur - 0.5, dur));
      },
    }];
  }
  function rolo(ctx, t, T) {
    const s = rolado(t);
    CREDITOS.forEach(([cargo, nomes], i) => {
      const y = ROLO.base + i * ROLO.passo - s;
      const a = Math.min(seg(y, ROLO.topo - 2, ROLO.topo + 18), 1 - seg(y, ROLO.base - 52, ROLO.base - 34));
      if (a <= 0) return;
      ctx.globalAlpha = Math.ceil(a * 4) / 4;
      txt(ctx, cargo, W / 2, y, '#ffd36b', 14, 'center', 1, '#04061a');
      txt(ctx, nomes, W / 2, y + 17, '#ffffff', 15, 'center', 1, '#04061a');
    });
    ctx.globalAlpha = 1;
    const entra = ease('back', seg(t, 1.0, 1.4)) * (1 - ease('in', seg(t, FIM_ROLO, FIM_ROLO + 0.35)));
    if (entra <= 0) return;
    const n = tReacao.filter((x) => x <= t).length;
    const desde = n ? t - tReacao[n - 1] : 9;
    CANTOS.forEach(([k, x, y, look], i) => {
      const lado = i % 2 ? 1 : -1;
      const pula = desde < 0.3 ? Math.round(Math.sin((desde / 0.3) * Math.PI) * (2 + n * 0.6)) : 0;
      const treme = n >= 8 ? Math.round(Math.sin(T * 16 + i)) : 0;
      const py = clamp(-Math.round(pula / 3), -2, 0);
      ctx.drawImage(head(k, { expr: REACAO[k][n], look, tx: look === 'R' ? 1 : -1, blink: n < 5 && piscando(T, k), py }), Math.round(x + lado * (1 - entra) * 60) + treme - 2, y - pula - 4);
      if (n >= 4 && i === n % 4) txt(ctx, n >= 7 ? '?!?!' : n >= 6 ? '?!' : '?', x + (lado < 0 ? 66 : -10), y + 18, '#ffd36b', 15, 'center', 1, '#04061a');
    });
  }
  const FILA = { gio: 'pudim', ze: 'paint', irma: 'piano', doutor: 'mug' };
  function elenco(g, u, T) {
    ELENCO.forEach(([, k], i) => {
      const t = u - i * 1.1;
      if (t < -0.1) return;
      const y = 100 + i * 80;
      const x = Math.round(val([[0, -40], [0.4, k === 'irma' ? 62 : 48, 'back']], t));
      if (k === 'irma') { piano(g, x - 44, y - 10, T, t > 0.6); banco(g, x, y); }
      const pose = t < 0.4 ? 'walk' : k === 'gio' && t < 0.8 ? 'idle' : k === 'doutor' && (t % 2) > 1.0 && (t % 2) < 1.7 ? 'sip' : FILA[k];
      const a = { k, x, y, pose, expr: k === 'doutor' ? (pose === 'sip' ? 'saboreia' : 'feliz') : 'feliz', natal: true, paint: k === 'doutor', hat: k === 'doutor' ? 'torto' : '', semSombra: true, pulos: k === 'gio' ? [[t < 1 ? 0.8 : 99, 6, 0.3]] : null };
      const p = ator(g, a, t, T);
      if (k === 'doutor' && pose === 'mug') vapor(g, p.R[0] + 3, p.R[1] - 6, T, null, 4);
      if (k === 'gio' && t > 0.8) estrela(g, p.R[0] + 6, p.R[1] - 14, (T * 1.1) % 1);
    });
  }
  function nomesElenco(ctx, u, T) {
    ELENCO.forEach(([nome, k], i) => {
      const t = u - i * 1.1 - 0.25;
      if (t < 0) return;
      const y = 100 + i * 80 - 46 + (nome.length === 1 ? 8 : 0);
      const x = 98 + Math.round((1 - ease('back', t / 0.25)) * 40);
      nome.forEach((l, j) => txt(ctx, l, x, y + j * 17, j && k === 'ze' ? '#ffd36b' : '#ffffff', j && k === 'ze' ? 13 : 17, 'left', 1, '#04061a'));
      // o Zé pinta um risco embaixo do próprio nome
      if (k === 'ze') { const w = Math.round(ease('io', seg(t, 0.4, 1.2)) * 76); ['#e2433b', '#ffd23f', '#2f9e4e'].forEach((c, j) => R(ctx, 98, y + 36 + j * 2, Math.max(0, w - j * 5 + Math.round(Math.sin(T * 3 + j))), 2, c)); }
    });
  }
  // A turma acenando na frente da casa
  function turma(g, t, T, sobe) {
    [['ze', 36], ['gio', 84], ['doutor', 134], ['irma', 180]].forEach(([k, x], i) => {
      const y = 346 + sobe;
      if (y > H + 70) return;
      const vez = 1.6 + i * 0.12;
      ator(g, { k, x, y, pose: 'armsUp', expr: k === 'doutor' ? 'risonho' : 'feliz', hat: k === 'doutor' ? 'torto' : '', paint: k === 'doutor', pulos: [[vez, 10, 0.4], [vez + 0.9, 10, 0.4], [vez + 1.8, 10, 0.4]] }, t, T);
    });
  }

  function secreta() {
    const noite = { luz: false, fogo: 0 };
    const MX = 120;
    const MY = 312;
    const treme = (t, a, b, f) => (t > a && t < b ? Math.round(Math.sin(t * 42) * f) : 0);
    const madrugada = (extra) => (g) => escuro(g, 0.66, true, [[WIN.x + 25, WIN.y + 30, 60, 0.8], ...extra]);
    return [
      { // 15. silêncio; só a caneca na mesa
        dur: 1.6, cam: [0, 0, 1], musica: [[0, null]],
        fundo: (g, t, T) => { sala(g, T, noite); mesinha(g, MX, 337, 38, 20); caneca(g, MX, MY, true); },
        itens: [], luz: madrugada([[MX, 312, 46, 0.9]]),
        hud: (ctx, t) => veu(ctx, 1 - seg(t, 0, 0.6)),
      },
      { // 15b. a caneca treme, para, e treme mais forte
        dur: 2.5, cam: [84, 254, 3], sons: [[0.35, 'treme'], [1.35, 'tremeForte']],
        fundo: (g, t, T) => {
          sala(g, T, noite); mesinha(g, MX, 337, 38, 20);
          const forte = t > 1.35 && t < 2.3;
          const salto = forte ? Math.abs(Math.round(Math.sin(t * 21) * 2)) : 0;
          caneca(g, MX + treme(t, 0.35, 0.6, 1) + treme(t, 1.35, 2.3, 2), MY - salto, true);
          if (forte) for (let i = 0; i < 5; i++) { const u = (t * 2.2 + i / 5) % 1; R(g, MX - 6 + i * 3 + (i - 2) * u * 5, MY - 6 - Math.sin(u * Math.PI) * 11, 2, 2, '#7a4020'); }
        },
        itens: [], luz: madrugada([[MX, 310, 40, 1]]),
      },
      { // 16. dois olhos dentro do café
        dur: 3.6, cam: [0, 0, 4], sons: [[0.55, 'olhos'], [1.35, 'pisca'], [2.0, 'letreiro'], [2.75, 'pisca']],
        fundo: canecaGigante, itens: [],
        hud: (ctx, t) => letreiro(ctx, LETREIROS.ameaca, 84, t - 2.0, 23, '#ffd700', '#7a1030'),
      },
      { // 17. o Doutor passa dormindo em pé e bebe sem olhar
        dur: 3.5, cam: [46, 192, 2], sons: [[0.2, 'passo'], [0.6, 'passo'], [1.0, 'passo'], [1.75, 'clinc'], [2.3, 'gole']],
        fundo: (g, t, T) => { sala(g, T, noite); mesinha(g, MX, 337, 38, 20); if (t < 1.72) caneca(g, MX, MY, true); },
        itens: [
          doutor({ x: [[0, 28], [1.4, 97, 'out']], y: CHAO, pose: [[0, 'sleepwalk'], [1.4, 'idle'], [1.6, 'grabMesa'], [1.8, 'mug'], [2.25, 'sip']], expr: 'sonolento', hat: 'torto', natal: true, tx: 0 }),
        ],
        luz: (g, t) => madrugada([[MX, 310, 40, 0.8], [Math.round(val([[0, 28], [1.4, 97, 'out']], t)), 296, 42, 0.9]])(g),
        hud: (ctx, t) => { for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; if (t < 2.1) txt(ctx, 'z', val([[0, -10], [1.4, 130, 'out']], t) + u * 16, 186 - u * 34, '#cfd8ff', 10 + i * 3, 'left', 1, INK); } barulho(ctx, 'SLUUURP', 140, 130, t, 2.35, 3.4, 20); },
      },
      { // 17b. os olhos dele acendem
        dur: 2.1, cam: [61, 226, 3], sons: [[0.75, 'enfeitica']],
        fundo: (g, t, T) => { sala(g, T, noite); mesinha(g, MX, 337, 38, 20); },
        itens: [doutor({ x: 97, y: CHAO, pose: [[0, 'sip'], [0.35, 'mug']], expr: [[0, 'sonolento'], [0.75, 'enfeiticado']], hat: 'torto', natal: true, calmo: true, tx: 0 })],
        luz: (g, t) => { madrugada([[97, 296, 46, 0.9]])(g); const a = ease('out', seg(t, 0.75, 1.1)); if (a > 0) { brilho(g, 92, 301, Math.round(12 * a), '#ffd84a', 0.4 * a); brilho(g, 102, 301, Math.round(12 * a), '#ffd84a', 0.4 * a); } },
      },
      { // 18. preto seco; depois, o anúncio
        dur: 3.4, cam: [0, 0, 1], sons: [[0.9, 'natal']],
        fundo: (g) => R(g, 0, 0, W, H, '#000000'), itens: [],
        hud: (ctx, t, T) => {
          if (t > 1.2) for (let i = 0; i < 8; i++) { const u = (T * 0.6 + i / 8) % 1; const v = Math.floor(T * 0.6 + i / 8); estrela(ctx, 24 + hash(i * 5 + v) * 168, 130 + hash(i * 9 + v) * 120, u, '#ffd700'); }
          letreiro(ctx, LETREIROS.liberado[0], 178, t - 0.9, 28); letreiro(ctx, LETREIROS.liberado[1], 212, t - 1.1, 28);
        },
      },
    ];
  }

  // Close bem fechado (4x): caneca pintada grande, com dois olhos bobos no café
  function canecaGigante(g, t, T) {
    R(g, 0, 0, 54, 96, '#1d1638');
    for (let x = 0; x < 54; x += 12) R(g, x, 0, 6, 76, '#221a40');
    R(g, 0, 76, 54, 20, '#3a2438'); R(g, 0, 76, 54, 1, '#6a4458'); for (let x = 4; x < 54; x += 17) R(g, x, 80, 9, 1, '#2e1c30');
    const cx = 24;
    const topo = 48;
    const elipse = (y, rx, ry, cor) => { for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(1 - (d / (ry + 0.5)) ** 2)); R(g, cx - w, y + d, w * 2 + 1, 1, cor); } };
    const abre = ease('back', seg(t, 0.55, 0.85));
    if (abre > 0) brilho(g, cx, topo - 4, Math.round(22 * Math.min(1, abre)), '#8a6a20', 0.8);
    // asa e corpo
    R(g, 40, 54, 9, 17, INK); R(g, 40, 55, 8, 15, '#1f6031'); R(g, 40, 58, 5, 9, INK); R(g, 40, 59, 4, 7, '#1d1638');
    R(g, 6, topo, 37, 30, INK); R(g, 7, topo, 35, 29, '#2f8a48'); R(g, 36, topo, 6, 29, '#1f6031'); R(g, 9, topo + 7, 2, 17, '#5ab870');
    for (let x = 7; x < 42; x++) { const z = Math.abs((x % 8) - 4); R(g, x, topo + 18 + z - 2, 1, 3, BRANCO); }
    [[14, 11], [31, 12]].forEach(([x, y]) => { R(g, x, topo + y - 1, 3, 5, '#ffd23f'); R(g, x - 1, topo + y, 5, 3, '#ffd23f'); });
    R(g, 21, topo + 10, 7, 6, '#e2433b'); R(g, 24, topo + 10, 1, 6, '#ffd23f'); R(g, 21, topo + 12, 7, 1, '#ffd23f');
    // boca da caneca e café
    elipse(topo, 18, 6, INK); elipse(topo, 17, 5, '#5ab870'); elipse(topo, 15, 4, '#2a120c'); elipse(topo + 1, 14, 3, '#5a2e18');
    const onda = Math.round(Math.sin(T * 2.2));
    R(g, cx - 9 + onda, topo + 2, 5, 1, '#7a4628'); R(g, cx + 4 - onda, topo + 3, 4, 1, '#7a4628');
    if (abre <= 0) { // bolhas avisando
      for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; if (u < 0.6) { g.fillStyle = '#7a4628'; disco(g, cx - 6 + i * 6, topo + 1, Math.round(u * 3)); } }
      return;
    }
    // Olhos esbugalhados: um maior que o outro, piscando fora de hora
    const fecha = (a) => (t > a && t < a + 0.16 ? 1 : 0);
    const dir = val([[0, 0], [1.0, 0], [1.1, -2], [1.6, -2], [1.7, 2], [2.2, 2], [2.35, 0]], t);
    [[cx - 8, 7, fecha(1.35) || fecha(2.75)], [cx + 8, 6, fecha(1.45) || fecha(2.75)]].forEach(([x, raio, pisca], i) => {
      const r = Math.max(1, Math.round(raio * Math.min(1.12, abre)));
      const y = topo - 4 - Math.round(abre * 3) + Math.round(Math.sin(T * 2.4 + i) * 0.7);
      g.fillStyle = INK; disco(g, x, y, r + 1);
      g.fillStyle = pisca ? '#7a4628' : '#ffffff'; disco(g, x, y, r);
      if (pisca) { R(g, x - r, y + 1, r * 2 + 1, 1, INK); return; }
      g.fillStyle = '#7a4628'; for (let d = -r; d < -r + 3; d++) { const w = Math.floor(Math.sqrt(r * r - d * d)); g.fillRect(x - w, y + d, w * 2 + 1, 1); } // pálpebra de café
      const px = x + Math.round(dir) + (i ? -1 : 1) * (Math.abs(dir) < 1 ? 1 : 0);
      g.fillStyle = '#e89a1e'; disco(g, px, y + 1, 3);
      g.fillStyle = INK; disco(g, px, y + 1, 2);
      R(g, px - 1, y, 1, 1, '#ffffff');
    });
    // borda da frente do café por cima dos olhos
    for (let d = 1; d <= 6; d++) { const w = Math.round(18 * Math.sqrt(1 - (d / 6.5) ** 2)); if (d >= 5) R(g, cx - w, topo + d, w * 2 + 1, 1, d === 6 ? INK : '#5ab870'); else { const c = Math.round(14 * Math.sqrt(1 - (d / 4.5) ** 2)); R(g, cx - c, topo + d, c * 2 + 1, 1, d === 1 ? '#7a4628' : '#5a2e18'); } }
    R(g, cx - 10 + onda, topo + 2, 6, 1, '#8a5632'); R(g, cx + 5 - onda, topo + 2, 4, 1, '#8a5632');
  }

  // Motor

  let CENAS = null;

  // Junta os planos: tempo de início de cada um e listas de sons, músicas e falas no tempo da cena
  function monta(planos) {
    const c = { planos, dur: 0, sons: [], musica: [], falas: [] };
    planos.forEach((p) => {
      p.de = c.dur;
      (p.sons || []).forEach(([t, nome, arg]) => c.sons.push([p.de + t, nome, arg]));
      (p.musica || []).forEach(([t, nome]) => c.musica.push([p.de + t, nome]));
      (p.falas || []).forEach((f) => c.falas.push({ ...f, t: p.de + f.t, fim: p.de + f.fim }));
      c.dur += p.dur;
    });
    return c;
  }

  function init(images) {
    if (CENAS) return;
    Object.assign(imgs, images);
    buildHeads();
    buildSala();
    buildConsultorio();
    buildExterior();
    CENAS = { abertura: monta(abertura()), final: monta(final()), creditos: monta(creditos()), secreta: monta(secreta()) };
    if (document.fonts) document.fonts.load(`20px ${FONT}`).then(() => { fontReady = true; textCache.clear(); }).catch(() => { fontReady = true; });
    else fontReady = true;
  }

  const pos = {}; // onde cada ator ficou neste quadro
  // Desenha o quadro da cena no instante T
  function render(ctx, nome, T) {
    const cena = CENAS[nome];
    let p = cena.planos[0];
    for (let i = 1; i < cena.planos.length; i++) if (T >= cena.planos[i].de) p = cena.planos[i];
    const t = T - p.de;
    const Tv = p.parado ? p.de : T; // plano congelado: o fundo para no tempo
    const fala = p.falas && p.falas.find((f) => t >= f.t && t < f.fim);
    const falando = fala && t > fala.t + 0.2 && t < digitada(fala) ? FALAS[fala.id].quem : null;
    p.fundo(WG, t, Tv);
    p.itens.forEach((a) => {
      if (typeof a === 'function') a(WG, t, Tv, pos);
      else if (!a.entra || t >= a.entra) pos[a.k] = ator(WG, a, t, a.k === falando ? T : Tv, a.k === falando);
    });
    if (p.luz) p.luz(WG, t, Tv, pos);
    let cam = p.cam;
    if (Array.isArray(cam[0])) { cam = cam[0].slice(1); p.cam.forEach((c) => { if (t >= c[0]) cam = c.slice(1); }); }
    mostra(ctx, cam);
    if (p.hud) p.hud(ctx, t, Tv);
    if (nome === 'creditos') { const u = t - ELENCO_T; if (u > 0 && t < VOLTA_T) nomesElenco(ctx, u, T); }
    faixas(ctx, nome === 'abertura' ? seg(T, 0, 0.45) : 1);
    if (fala) caixa(ctx, fala, t);
  }

  // Reprodução: toca uma lista de cenas em sequência, com som, toque e PULAR
  let fila = [];
  let atual = null;
  let agora = 0;
  let fim = null;
  let musicaAtual;
  let parada = false;
  let letrasAntes = 0;
  const botao = document.getElementById('skip-btn');

  // cenas: ['abertura'] ou ['final', 'creditos']; aoFim é chamado uma única vez
  function play(cenas, aoFim, t0 = 0, congela = false) {
    fila = cenas.slice(1);
    atual = cenas[0];
    agora = t0;
    parada = congela;
    fim = aoFim;
    musicaAtual = undefined;
    letrasAntes = 0;
    Audio8.modoCena(true);
    botao.classList.remove('hidden');
  }

  function acaba() {
    const cb = fim;
    atual = null;
    fila = [];
    fim = null;
    botao.classList.add('hidden');
    actorCache.clear();
    headCache.clear();
    Audio8.modoCena(false);
    if (cb) cb();
  }

  function tocaMusica() {
    let m = musicaAtual;
    for (const [t, nome] of CENAS[atual].musica) if (t <= agora) m = nome;
    if (m !== musicaAtual) { musicaAtual = m; Audio8.cena(m || null); }
  }

  function tick(ctx, dt) {
    if (!atual) return;
    if (!parada && !document.hidden) {
      const antes = agora;
      agora += dt;
      const cena = CENAS[atual];
      tocaMusica();
      for (const [t, nome, arg] of cena.sons) if ((t > antes || (t === 0 && antes === 0)) && t <= agora) Audio8.sfx(nome, arg);
      const f = cena.falas.find((x) => agora >= x.t && agora < x.fim);
      const n = f ? Math.min(letras(f.id), Math.floor((agora - f.t - 0.2) * cadencia(f.id))) : 0;
      if (n > letrasAntes && n % 2) Audio8.sfx('letra', FALAS[f.id].quem === 'doutor' ? 0 : 1);
      letrasAntes = n;
      if (agora >= cena.dur) {
        if (!fila.length) { acaba(); return; }
        atual = fila.shift();
        agora = 0;
      }
    }
    try {
      render(ctx, atual, Math.min(agora, CENAS[atual].dur - 0.001));
    } catch (e) { // um erro de desenho nunca prende o jogo na cena
      console.error(e);
      acaba();
    }
  }

  // Um toque completa o texto; outro passa para a frente
  function toque() {
    if (!atual || parada) return;
    const f = CENAS[atual].falas.find((x) => agora >= x.t && agora < x.fim);
    if (!f) return;
    agora = agora < digitada(f) ? digitada(f) : f.fim;
    letrasAntes = letras(f.id);
  }
  botao.addEventListener('click', (e) => { e.stopPropagation(); if (atual) acaba(); });
  document.getElementById('game').addEventListener('pointerdown', (e) => { if (atual) { e.preventDefault(); toque(); } });
  document.addEventListener('keydown', (e) => {
    if (!atual || e.repeat || e.target === botao) return;
    if (e.key === 'Escape') acaba();
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toque(); }
  });

  return { init, play, tick, render, head, sprite, EXPR, get ativa() { return !!atual; }, get cenas() { return CENAS; } };
})();
