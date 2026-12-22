// Cenários do modo infinito. Trocam em ciclo, na ordem da lista, a cada
// CONFIG.INFINITO.CENARIO_SEG segundos (game.js).
//
// Para adicionar um cenário, acrescente um item em SCENES:
//   id:    nome curto
//   criar: recebe a api e devolve a função que desenha cada quadro
// api: W, H (216x384), ctx, makeBg(desenho), loadImg(src), drawText(...) e tempo() em segundos.
// makeBg pinta o fundo fixo uma única vez: desenho(g, R, rnd), com R(x, y, w, h, cor).
// Regra: fundo escuro e pouco saturado, para os itens do jogo se destacarem.
// O Gio anda com os pés em y = 368; o HUD ocupa y 0 a 29.

// Coqueiro em 8 bits (usado na praia)
function scenePalm(R, bx, base, tx, top) {
  for (let y = base; y >= top; y--) {
    const t = (base - y) / (base - top);
    const x = Math.round(bx + (tx - bx) * t * t);
    R(x, y, 4, 1, (base - y) % 6 === 0 ? '#2a1d18' : '#3d2b22');
  }
  [-2.9, -2.3, -1.6, -0.9, -0.3, 0.3].forEach((a, i) => {
    const len = 22 + (i % 2) * 6;
    for (let d = 0; d < len; d++) {
      R(Math.round(tx + 2 + Math.cos(a) * d), Math.round(top + Math.sin(a) * d + (d * d) / 45), 3, 2, d % 5 === 4 ? '#1a3324' : '#24422e');
    }
  });
  R(tx, top + 2, 3, 3, '#3a2a1a'); // cocos
  R(tx + 3, top + 3, 3, 3, '#33251a');
}

const SCENES = [
  // DMEC: logo em 8 bits, bordô e dourado, quadra e estrelas
  {
    id: 'dmec',
    criar({ W, H, ctx, makeBg, loadImg, drawText, tempo }) {
      const dmecLogo = loadImg('assets/dmec_logo_8bit.png'); // 96x96, mostrado em 2x
      const bgDmec = makeBg((g, R, rnd) => {
        const bands = ['#240b12', '#290d15', '#2e0f18', '#33111b', '#38131e'];
        bands.forEach((c, i) => R(0, Math.round((H * i) / bands.length), W, Math.ceil(H / bands.length), c));
        // Quadra: piso de madeira escura com linhas douradas
        R(0, 336, W, H - 336, '#3b1f17');
        for (let x = 0; x < W; x += 12) R(x, 340, 1, H - 340, '#331a14');
        R(0, 336, W, 2, '#d9a441');
        R(0, 360, W, 1, '#8a6a2e');
        R(W / 2 - 1, 336, 2, H - 336, '#8a6a2e');
        for (let i = 0; i < 30; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 240), 1, 1, rnd() < 0.5 ? '#8a5a3a' : '#d9a441');
      });
      const dmecStars = Array.from({ length: 12 }, () => ({ x: 6 + Math.random() * (W - 12), y: 6 + Math.random() * 240, k: Math.random() * 6 }));
      return () => {
        ctx.drawImage(bgDmec, 0, 0);
        if (dmecLogo.complete) {
          ctx.globalAlpha = 0.5; // esmaecido para não atrapalhar quem joga
          ctx.drawImage(dmecLogo, 12, 56, 192, 192);
          ctx.globalAlpha = 1;
        }
        dmecStars.forEach((st) => {
          if (Math.floor(tempo() * 2 + st.k) % 3 === 0) return;
          ctx.fillStyle = '#ffd36b';
          ctx.fillRect(Math.round(st.x), Math.round(st.y), 1, 1);
          ctx.fillRect(Math.round(st.x) - 1, Math.round(st.y), 3, 1);
          ctx.fillRect(Math.round(st.x), Math.round(st.y) - 1, 1, 3);
        });
      };
    },
  },
  // Praia ao pôr do sol: sol baixo, mar, areia, guarda-sol e coqueiros
  {
    id: 'praia',
    criar({ W, H, ctx, makeBg, loadImg, drawText, tempo }) {
      const bgPraia = makeBg((g, R, rnd) => {
        const sky = ['#1b1430', '#221735', '#2c1a39', '#3a1e3c', '#4a243f', '#58293f', '#64303e', '#6e373b'];
        sky.forEach((c, i) => R(0, i * 25, W, 25, c));
        for (let i = 0; i < 18; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 90), 1, 1, '#5a5070');
        // Sol se pondo, com as listras de 8 bits
        for (let y = -24; y <= 0; y++) {
          if (y > -12 && y % 3 === 0) continue;
          const w = Math.round(Math.sqrt(24 * 24 - y * y));
          R(140 - w, 200 + y, w * 2, 1, y < -14 ? '#b07a3a' : '#a85d36');
        }
        // Mar
        ['#2d2846', '#272643', '#22223e', '#1d1e38'].forEach((c, i) => R(0, 200 + i * 24, W, 24, c));
        for (let i = 0; i < 9; i++) {
          const w = Math.max(2, 20 - i * 2);
          R(140 - w / 2, 204 + i * 9, w, 1, '#6e4a3a'); // reflexo do sol
        }
        // Areia
        R(0, 296, W, H - 296, '#4e4034');
        R(0, 300, W, 2, '#574838');
        for (let i = 0; i < 140; i++) R(Math.floor(rnd() * W), 302 + Math.floor(rnd() * 80), 1, 1, rnd() < 0.5 ? '#5d4c3c' : '#43372d');
        // Guarda-sol listrado e uma canga
        for (let y = 286; y < 344; y++) R(170, y, 2, 1, '#6a6050');
        for (let y = 0; y <= 14; y++) {
          const w = Math.round(Math.sqrt(26 * 26 - (14 - y) * (14 - y) * 3.4));
          for (let x = -w; x < w; x++) R(171 + x, 272 + y, 1, 1, Math.floor((x + 26) / 7) % 2 ? '#7a3434' : '#8a7f6a');
        }
        R(150, 344, 40, 8, '#2f4a5a');
        R(150, 346, 40, 1, '#3d5a68');
        scenePalm(R, 10, 300, 24, 150);
        scenePalm(R, 206, 300, 188, 168);
      });

      const waves = Array.from({ length: 14 }, () => ({ x: Math.random() * W, y: 208 + Math.floor(Math.random() * 84), w: 4 + Math.floor(Math.random() * 8), v: 4 + Math.random() * 8 }));
      return () => {
        ctx.drawImage(bgPraia, 0, 0);
        ctx.fillStyle = '#4a4a6e'; // brilhos andando no mar
        waves.forEach((w) => ctx.fillRect(Math.round((w.x + tempo() * w.v) % (W + w.w)) - w.w, w.y, w.w, 1));
        // Espuma indo e vindo na beira
        const f = Math.round(Math.sin(tempo() * 1.5) * 3);
        ctx.fillStyle = '#6a6a80';
        for (let x = 0; x < W; x += 9) ctx.fillRect(x, 296 + f + ((x / 9) % 2), 6, 1);
      };
    },
  },
  // Tabacaria: só a fachada e a vitrine (potes, caixas de madeira), sem cigarro nem fumaça
  {
    id: 'tabacaria',
    criar({ W, H, ctx, makeBg, loadImg, drawText, tempo }) {
      const bgTabacaria = makeBg((g, R, rnd) => {
        R(0, 0, W, H, '#12142a');
        for (let i = 0; i < 20; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 56), 1, 1, '#4a4a6a');
        // Prédio de tijolinho
        R(0, 56, W, 280, '#3a2a28');
        for (let y = 56; y < 336; y += 6) {
          R(0, y, W, 1, '#2e2120');
          for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) R(x, y, 1, 6, '#2e2120');
        }
        // Janelas do andar de cima
        [[24, 66], [150, 66]].forEach(([x, y]) => {
          R(x - 2, y - 2, 46, 36, '#4a3a30');
          R(x, y, 42, 32, '#3a3226');
          R(x + 20, y, 2, 32, '#4a3a30');
          R(x, y + 15, 42, 2, '#4a3a30');
        });
        // Placa do letreiro (o texto é desenhado por cima, a cada quadro)
        R(10, 112, W - 20, 34, '#5a4a32');
        R(12, 114, W - 24, 30, '#1a1626');
        // Toldo listrado com a borda recortada
        for (let x = 4; x < W - 4; x++) {
          const c = Math.floor(x / 10) % 2 ? '#5e2626' : '#6e6252';
          R(x, 150, 1, 14, c);
          if (x % 10 < 6) R(x, 164, 1, 3, c);
        }
        // Vitrine
        R(12, 172, 128, 140, '#5a4632');
        R(16, 176, 120, 132, '#1f2a33');
        const shelf = (y) => R(16, y, 120, 3, '#4a3a2a');
        [214, 254, 294].forEach(shelf);
        // Potes de vidro com tampa e caixas de madeira (nada de cigarro)
        const jar = (x, y, c) => { R(x, y - 14, 12, 14, '#2e3e48'); R(x + 1, y - 11, 10, 10, c); R(x, y - 17, 12, 3, '#6a5a3a'); R(x + 2, y - 12, 2, 8, '#4a5a64'); };
        const box = (x, y, w, h, c) => { R(x, y - h, w, h, c); R(x, y - h, w, 1, '#7a6040'); R(x + w / 2 - 2, y - h / 2 - 1, 4, 2, '#8a7a50'); };
        jar(22, 214, '#5a3a2a'); jar(38, 214, '#4a3c24'); jar(54, 214, '#5a462a');
        box(76, 214, 26, 12, '#4a3020'); box(106, 214, 24, 16, '#553522');
        box(22, 254, 30, 18, '#4f3322'); jar(58, 254, '#4e3a2a'); jar(74, 254, '#5a3e28');
        box(92, 254, 38, 10, '#4a3020'); box(98, 244, 26, 10, '#5a3a26');
        box(26, 294, 40, 14, '#4a3020'); jar(72, 294, '#503a26'); box(90, 294, 36, 20, '#523422');
        // Reflexo no vidro
        for (let i = 0; i < 18; i++) R(110 - i, 180 + i * 2, 2, 2, '#2c3a44');
        // Porta
        R(148, 172, 56, 164, '#5a4632');
        R(152, 176, 48, 160, '#33241a');
        R(158, 184, 36, 60, '#1f2a33');
        R(158, 252, 36, 74, '#2e2018');
        R(190, 270, 4, 4, '#a08a4a');
        // Calçada
        R(0, 336, W, H - 336, '#2a2a32');
        R(0, 336, W, 2, '#3a3a44');
        for (let x = 0; x < W; x += 18) R(x, 338, 1, H - 338, '#24242c');
        for (let y = 352; y < H; y += 16) R(0, y, W, 1, '#24242c');
      });
      return () => {
        ctx.drawImage(bgTabacaria, 0, 0);
        // Letreiro em neon apagado; pisca de vez em quando
        const off = Math.floor(tempo() * 5) % 37 === 0;
        drawText('TABACARIA', W / 2, 116, off ? '#4a3c22' : '#a8803a', 18, 'center', 1, '#3a1e10');
        // Luz quente da vitrine
        ctx.fillStyle = 'rgba(255, 190, 110, 0.05)';
        ctx.fillRect(16, 176, 120, 132);
      };
    },
  },
  // Fliperama: máquinas com telas piscando e piso neon
  {
    id: 'fliperama',
    criar({ W, H, ctx, makeBg, tempo }) {
      const cabs = [[10, 232], [62, 214], [114, 232], [166, 214]]; // x, topo
      const bg = makeBg((g, R, rnd) => {
        ['#120d22', '#150f27', '#18112c', '#1b1331'].forEach((c, i) => R(0, i * 84, W, 84, c));
        // Faixas de neon na parede
        R(0, 70, W, 2, '#5a2a6a'); R(0, 74, W, 1, '#2a4a6a');
        R(0, 150, W, 2, '#2a4a6a'); R(0, 154, W, 1, '#5a2a6a');
        for (let i = 0; i < 30; i++) R(Math.floor(rnd() * W), 20 + Math.floor(rnd() * 40), 1, 1, '#3a3060');
        // Piso de carpete com losangos
        R(0, 336, W, H - 336, '#1a1530');
        for (let y = 340; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 6; x < W; x += 12) R(x, y, 3, 3, '#2a2250');
        R(0, 336, W, 2, '#4a3a7a');
        // Gabinetes
        cabs.forEach(([x, top]) => {
          R(x, top, 40, 336 - top, '#261c3a');
          R(x + 2, top + 2, 36, 8, '#3a2a5a'); // letreiro
          R(x + 5, top + 14, 30, 36, '#0e0c1a'); // moldura da tela
          R(x - 2, top + 56, 44, 6, '#3a2a5a'); // painel
          R(x + 8, top + 60, 3, 3, '#6a2a2a'); R(x + 14, top + 60, 3, 3, '#2a5a6a');
          R(x + 26, top + 58, 8, 2, '#5a4a2a');
          R(x + 4, 336 - 4, 32, 4, '#1a1228');
        });
      });
      const cores = ['#2a5a6a', '#6a2a5a', '#4a6a2a', '#6a5a2a'];
      return () => {
        ctx.drawImage(bg, 0, 0);
        cabs.forEach(([x, top], i) => {
          const f = Math.floor(tempo() * 3 + i * 2) % 4;
          ctx.fillStyle = cores[(f + i) % 4];
          ctx.fillRect(x + 7, top + 16, 26, 32);
          ctx.fillStyle = '#0e0c1a'; // bichinhos andando na tela
          ctx.fillRect(x + 9 + ((f * 6) % 20), top + 22 + (i % 2) * 10, 4, 4);
          ctx.fillRect(x + 25 - ((f * 5) % 16), top + 38, 4, 4);
          ctx.fillStyle = 'rgba(120,80,200,0.05)'; // brilho no chão
          ctx.fillRect(x - 4, 336, 48, 6);
        });
        if (Math.floor(tempo() * 2) % 2) { ctx.fillStyle = '#7a3a8a'; ctx.fillRect(0, 70, W, 2); } // neon pisca
      };
    },
  },
  // Espaço: estrelas descendo, planeta com anel e chão de lua
  {
    id: 'espaco',
    criar({ W, H, ctx, makeBg, tempo }) {
      const bg = makeBg((g, R, rnd) => {
        ['#070a1c', '#0a0e24', '#0d1229', '#10152e'].forEach((c, i) => R(0, i * 84, W, 84, c));
        // Planeta com anel
        const cx = 150; const cy = 120; const r = 34;
        for (let y = -r; y <= r; y++) {
          const w = Math.round(Math.sqrt(r * r - y * y));
          R(cx - w, cy + y, w * 2, 1, y < -10 ? '#3a3a6a' : y < 12 ? '#34325a' : '#2a284a');
        }
        for (let i = 0; i < 6; i++) R(cx - 20 + ((i * 11) % 30), cy - 20 + i * 7, 8, 2, '#2a284a');
        for (let x = -52; x <= 52; x++) {
          const yy = Math.round(Math.sqrt(Math.max(0, 1 - (x * x) / (52 * 52))) * 9);
          if (Math.abs(x) > 34 || yy > 6) R(cx + x, cy + 10 - Math.round(x / 7) + yy * 0, 1, 2, '#6a5a7a');
        }
        // Lua ao fundo e chão lunar com crateras
        R(30, 70, 16, 16, '#4a4a60'); R(34, 74, 4, 4, '#3a3a50');
        R(0, 336, W, H - 336, '#2a2a3a');
        for (let i = 0; i < 70; i++) R(Math.floor(rnd() * W), 340 + Math.floor(rnd() * 44), 2, 1, rnd() < 0.5 ? '#34344a' : '#20202e');
        [[24, 350, 26], [120, 358, 34], [180, 346, 20]].forEach(([x, y, w]) => { R(x, y, w, 3, '#1e1e2c'); R(x + 2, y - 1, w - 4, 1, '#3a3a50'); });
        R(0, 336, W, 2, '#3a3a50');
      });
      const stars = Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * 336, v: 3 + Math.random() * 14 }));
      return () => {
        ctx.drawImage(bg, 0, 0);
        stars.forEach((st) => {
          const y = (st.y + tempo() * st.v) % 336;
          ctx.fillStyle = st.v > 12 ? '#8a8ab0' : '#4a4a70';
          ctx.fillRect(Math.round(st.x), Math.round(y), 1, st.v > 12 ? 2 : 1);
        });
      };
    },
  },
  // Paula Ramos Esporte Clube: portaria com marquise curva, guarita redonda e palmeiras
  {
    id: 'paularamos',
    criar({ W, H, ctx, makeBg, drawText, tempo }) {
      const bg = makeBg((g, R, rnd) => {
        ['#10142c', '#141934', '#181d3a', '#1c213f'].forEach((c, i) => R(0, i * 30, W, 30, c));
        for (let i = 0; i < 20; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 40), 1, 1, '#4a4a70');
        // Prédios dos lados, com janelas acesas
        [[0, 30, 50, 190], [166, 20, 50, 200]].forEach(([x, y, w, h]) => {
          R(x, y, w, h, '#262a44');
          for (let yy = y + 6; yy < y + h - 6; yy += 14) for (let xx = x + 5; xx < x + w - 6; xx += 12) R(xx, yy, 7, 8, rnd() < 0.4 ? '#6a5a3a' : '#171a2e');
          for (let yy = y + 12; yy < y + h; yy += 14) R(x, yy, w, 1, '#323654'); // varandas
        });
        // Palmeiras ao fundo
        [[62, 190], [150, 200]].forEach(([px, py]) => {
          for (let y = py; y < 336; y++) R(px + (y % 11 < 5 ? 0 : 1), y, 3, 1, '#2e2420');
          for (let k = 0; k < 7; k++) {
            const a = -3.1 + k * 0.5;
            for (let d = 0; d < 20; d++) R(Math.round(px + 1 + Math.cos(a) * d), Math.round(py + Math.sin(a) * d * 0.7 + d * d / 40), 3, 1, d % 4 === 3 ? '#14301f' : '#1c3d28');
          }
        });
        // Rua com faixas ao fundo
        R(0, 336, W, H - 336, '#23232e');
        R(0, 336, W, 2, '#34343f');
        for (let x = 6; x < W; x += 24) R(x, 360, 12, 3, '#6a6a70'); // faixa de pedestres
        // Guarita redonda
        R(86, 150, 44, 186, '#4a4036');
        for (let y = 150; y < 336; y += 4) R(86, y, 44, 1, '#42382f');
        R(90, 196, 36, 70, '#10141c');
        for (let x = 96; x < 126; x += 9) R(x, 196, 1, 70, '#2a3040');
        R(84, 146, 48, 6, '#5a4e42');
        // Marquise (faixa curva) e pilares
        R(6, 84, W - 12, 52, '#5a5a66');
        R(10, 88, W - 20, 44, '#6c6c78');
        R(6, 132, W - 12, 4, '#3e3e4a');
        R(24, 136, 14, 200, '#3c342e'); R(178, 136, 14, 200, '#3c342e');
        R(104, 136, 8, 14, '#6a6a76');
        // Escudo simples (inventado): vermelho com faixa branca
        for (let y = 0; y < 22; y++) { const w = Math.round(18 - Math.max(0, y - 12) * 1.4); R(32 + 9 - w / 2, 96 + y, w, 1, '#7a2a30'); }
        for (let y = 2; y < 18; y++) R(32 + 3 + (y >> 1), 96 + y, 3, 1, '#b8b8c0');
        // Portões brancos abertos
        [[40, 150], [150, 150]].forEach(([x, y]) => {
          R(x, y, 24, 186, '#2c2c3a');
          for (let xx = x + 1; xx < x + 24; xx += 4) R(xx, y + 4, 2, 180, '#6a6a78');
          R(x, y + 60, 24, 2, '#6a6a78'); R(x, y + 150, 24, 2, '#6a6a78');
        });
        // Canteiro verde na frente
        R(82, 316, 52, 20, '#1c3324');
        for (let i = 0; i < 40; i++) R(84 + Math.floor(rnd() * 48), 306 + Math.floor(rnd() * 28), 2, 5, rnd() < 0.5 ? '#2a4a30' : '#173020');
        R(80, 334, 56, 2, '#3a3a42');
      });
      return () => {
        ctx.drawImage(bg, 0, 0);
        drawText('PAULA RAMOS', W / 2 + 10, 92, '#d8d8e2', 13, 'center', 1, '#2a2a36');
        drawText('ESPORTE CLUBE', W / 2 + 10, 110, '#b8b8c6', 9, 'center', 1, '#2a2a36');
        // Luz da guarita pisca de leve
        ctx.fillStyle = Math.floor(tempo() * 1.2) % 5 === 0 ? 'rgba(255,200,120,0.10)' : 'rgba(255,200,120,0.05)';
        ctx.fillRect(90, 196, 36, 70);
      };
    },
  },
  // CTC / UFSC: prédio de tijolo e concreto, totem azul, ciclovia de pedrinhas e árvores
  {
    id: 'ctc',
    criar({ W, H, ctx, makeBg, drawText }) {
      const bg = makeBg((g, R, rnd) => {
        ['#141a38', '#1a2142', '#222a4c', '#2c3456', '#383e5c'].forEach((c, i) => R(0, i * 36, W, 36, c));
        for (let i = 0; i < 16; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 70), 1, 1, '#5a5a80');
        // Árvores ao fundo
        for (let i = 0; i < 9; i++) {
          const x = i * 26 - 6; const y = 110 + (i % 3) * 14;
          R(x + 10, y + 20, 4, 200, '#2a221e');
          for (let k = 0; k < 90; k++) R(x + Math.floor(rnd() * 34) - 4, y + Math.floor(rnd() * 40) - 10, 4, 3, rnd() < 0.5 ? '#14281c' : '#1a3322');
        }
        // Prédio com sacadas de concreto e tijolo
        R(0, 90, 112, 246, '#4a3430');
        for (let y = 96; y < 330; y += 6) { R(0, y, 112, 1, '#3e2a27'); for (let x = (y / 6) % 2 ? 0 : 5; x < 112; x += 10) R(x, y, 1, 6, '#3e2a27'); }
        for (let f = 0; f < 4; f++) {
          const y = 100 + f * 56;
          R(0, y, 112, 7, '#5a5a62'); R(0, y + 7, 112, 1, '#3c3c44'); // laje
          for (let x = 8; x < 104; x += 24) { R(x, y + 14, 16, 22, '#1c2230'); R(x + 7, y + 14, 2, 22, '#3a3a44'); }
        }
        R(0, 324, 112, 12, '#5a5a62');
        // Totem azul (só texto, sem brasão)
        R(138, 96, 64, 240, '#1c2a5a');
        R(140, 98, 60, 236, '#233470');
        R(138, 96, 64, 3, '#34478a'); R(138, 150, 64, 2, '#2c3e84'); R(138, 204, 64, 2, '#2c3e84');
        R(112, 336 - 4, 90, 4, '#14142a');
        // Poste de luz
        R(124, 100, 3, 236, '#30303c'); R(120, 98, 11, 4, '#4a4a56');
        // Chão: ciclovia de pedrinhas, faixa amarela e grama
        R(0, 336, W, H - 336, '#3e3234');
        for (let y = 340; y < H; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) R(x, y, 11, 1, '#2e2426');
        R(0, 336, W, 2, '#54484a');
        R(0, 372, W, 2, '#6a5a2a');
        R(0, 378, W, 6, '#16301e');
      });
      return () => {
        ctx.drawImage(bg, 0, 0);
        drawText('CTC', 170, 108, '#e8e8f4', 20, 'center', 1, '#101a40');
        drawText('CENTRO', 170, 134, '#aab4dc', 8, 'center', 1, '#101a40');
        drawText('TECNOLÓGICO', 170, 144, '#aab4dc', 8, 'center', 1, '#101a40');
      };
    },
  },
];
