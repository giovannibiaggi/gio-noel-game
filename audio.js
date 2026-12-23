// Música e efeitos 8 bits gerados com Web Audio.
// O modo infinito tem 3 músicas originais 8 bits (fliperama, funk, corrida) que se revezam.
// Uma música por fase, cada uma mais rápida que a anterior:
//   1 sala: Noite Feliz (calma)  2 telhado: Bate o Sino (animada)
//   3 consultório: tema original de chefão (tenso, baixo pulsante)
const Audio8 = (() => {
  'use strict';

  let ac = null;
  let master, musicBus, sfxBus, noiseBuf, pulse25;
  let muted = false;
  try { muted = localStorage.getItem('gioNoelMudo') === '1'; } catch (_) { /* sem storage */ }

  let musicOn = false;
  let level = 1;
  let step = 0;
  let nextTime = 0;
  let timer = null;

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // Monta a música: melodia [nota MIDI ou null para pausa, duração em colcheias]
  function song(def) {
    const at = [];
    let s = 0;
    def.melody.forEach(([n, len]) => { at[s] = n === null ? null : [n, len]; s += len; });
    return { ...def, at, steps: s };
  }

  // Notas (MIDI): C4 = 60
  const [C4, D4, E4, F4, G4, A4, B4, C5, D5, E5, F5] = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77];

  const SONGS = {
    // Noite Feliz (Franz Gruber, 1818, domínio público), compasso 3/4 = 6 colcheias
    1: song({
      style: 'calm', bpm: 84, bar: 6,
      melody: [
        [G4, 3], [A4, 1], [G4, 2], [E4, 6], [G4, 3], [A4, 1], [G4, 2], [E4, 6],
        [D5, 4], [D5, 2], [B4, 6], [C5, 4], [C5, 2], [G4, 6],
        [A4, 4], [A4, 2], [C5, 3], [B4, 1], [A4, 2], [G4, 3], [A4, 1], [G4, 2], [E4, 6],
        [A4, 4], [A4, 2], [C5, 3], [B4, 1], [A4, 2], [G4, 3], [A4, 1], [G4, 2], [E4, 6],
        [D5, 4], [D5, 2], [F5, 3], [D5, 1], [B4, 2], [C5, 6], [E5, 6],
        [C5, 3], [G4, 1], [E4, 2], [G4, 3], [F4, 1], [D4, 2], [C4, 6], [null, 6],
      ],
      // Nota grave de cada compasso (dó, fá, sol)
      chords: [48, 48, 48, 48, 43, 43, 48, 48, 41, 41, 48, 48, 41, 41, 48, 48, 43, 43, 48, 48, 48, 43, 48, 48],
    }),
    // Bate o Sino (Jingle Bells, James Lord Pierpont, 1857, domínio público), 4/4
    2: song({
      style: 'happy', bpm: 150, bar: 8,
      melody: (() => {
        const A1 = [[E5, 2], [E5, 2], [E5, 4]];
        const A3 = [[E5, 2], [79, 2], [C5, 3], [D5, 1]];
        const A5 = [[F5, 2], [F5, 2], [F5, 3], [F5, 1]];
        const A6 = [[F5, 2], [E5, 2], [E5, 2], [E5, 1], [E5, 1]];
        return [
          ...A1, ...A1, ...A3, [E5, 8], ...A5, ...A6, [E5, 2], [D5, 2], [D5, 2], [E5, 2], [D5, 4], [79, 4],
          ...A1, ...A1, ...A3, [E5, 8], ...A5, ...A6, [79, 2], [79, 2], [F5, 2], [D5, 2], [C5, 8],
        ];
      })(),
      chords: [48, 48, 48, 48, 41, 48, 50, 43, 48, 48, 48, 48, 41, 48, 43, 48],
    }),
    // Tema original de chefão, em lá menor, 4/4
    3: song({
      style: 'boss', bpm: 172, bar: 8,
      melody: [
        [A4, 2], [C5, 2], [E5, 2], [75, 2],
        [E5, 4], [F5, 2], [E5, 2],
        [D5, 2], [C5, 2], [A4, 2], [C5, 2],
        [B4, 6], [68, 2],
        [A4, 2], [C5, 2], [E5, 2], [81, 2],
        [80, 4], [F5, 2], [E5, 2],
        [F5, 2], [E5, 2], [D5, 2], [70, 2],
        [68, 6], [null, 2],
      ],
      // lá, lá, fá, mi, lá, lá, si bemol, mi
      chords: [45, 45, 41, 40, 45, 45, 46, 40],
    }),
  };


  // Escreve melodia em texto: "E5:2 G5:2 .:4" (nota:duração em colcheias, "." = pausa)
  const NOTA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function notes(txt) {
    return txt.trim().split(/\s+/).map((tk) => {
      const [n, d] = tk.split(':');
      if (n === '.') return [null, +d];
      const m = /^([A-G])([#b]?)(\d)$/.exec(n);
      return [12 * (+m[3] + 1) + NOTA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), +d];
    });
  }
  // Acordes: raiz grave (MIDI) e 1 = menor
  const CH = { C: [48, 0], Am: [45, 1], F: [41, 0], G: [43, 0], E: [40, 0], Em: [40, 1], D: [38, 0], B: [47, 0] };
  const prog = (txt) => txt.trim().split(/\s+/).map((c) => CH[c]);

  // Músicas originais do modo infinito (16 compassos de 8 colcheias cada)
  const INF_ORDER = ['inf1', 'inf2', 'inf3'];
  Object.assign(SONGS, {
    // Fliperama: dó maior, alegre, arpejo e bateria
    inf1: song({
      style: 'arcade', bpm: 150, bar: 8,
      melody: notes(`
        E5:2 G5:2 E5:2 C5:2  A4:2 C5:2 E5:4  F5:2 A5:2 F5:2 C5:2  D5:2 B4:2 G4:4
        E5:2 G5:2 C6:2 G5:2  A5:2 E5:2 C5:4  F5:2 E5:2 D5:2 C5:2  D5:4 G5:4
        F5:2 F5:2 A5:2 F5:2  G5:2 G5:2 B5:2 G5:2  E5:2 E5:2 G5:2 E5:2  C5:2 E5:2 G5:2 C6:2
        F5:2 A5:2 C6:2 A5:2  G5:2 B5:2 D6:2 B5:2  C6:4 G5:2 E5:2  G5:6 .:2`),
      chords: prog('C Am F G  C Am F G  F G C Am  F G C C'),
    }),
    // Funk: lá menor, baixo sincopado
    inf2: song({
      style: 'funk', bpm: 132, bar: 8,
      melody: notes(`
        A4:1 .:1 C5:2 A4:1 .:1 E5:2  D5:1 .:1 C5:2 A4:2 G4:2  A4:1 .:1 C5:1 .:1 F5:2 E5:2  D5:2 B4:2 G4:4
        A4:1 .:1 C5:2 A4:1 .:1 E5:2  G5:2 E5:2 C5:2 A4:2  F5:1 .:1 A5:1 .:1 C6:2 A5:2  E5:2 G#5:2 B5:4
        C6:2 A5:2 F5:2 A5:2  D6:2 B5:2 G5:2 B5:2  A5:2 C6:2 E6:2 C6:2  B5:2 G#5:2 E5:4
        F5:2 A5:2 C6:4  G5:2 B5:2 D6:4  E6:2 C6:2 A5:2 E5:2  E5:1 G#5:1 B5:2 E6:4`),
      chords: prog('Am Am F G  Am Am F E  F G Am E  F G Am E'),
    }),
    // Corrida: mi menor, rápida, baixo em oitavas
    inf3: song({
      style: 'rush', bpm: 168, bar: 8,
      melody: notes(`
        E5:1 G5:1 B5:1 G5:1 E5:1 G5:1 B5:2  C5:1 E5:1 G5:1 E5:1 C5:1 E5:1 G5:2  B4:1 D5:1 G5:1 D5:1 B4:1 D5:1 G5:2  A4:1 D5:1 F#5:1 D5:1 A4:1 D5:1 F#5:2
        E5:1 G5:1 B5:1 E6:1 B5:1 G5:1 B5:2  C6:1 G5:1 E5:1 G5:1 C6:2 G5:2  D6:1 B5:1 G5:1 B5:1 D6:2 B5:2  F#5:2 A5:2 D6:4
        C6:2 B5:2 A5:2 G5:2  F#5:2 A5:2 D6:2 A5:2  G5:2 B5:2 E6:4  E6:1 D6:1 B5:1 G5:1 E5:4
        C6:2 E6:2 G6:4  F#6:2 D6:2 A5:4  B5:2 D#6:2 F#6:2 D#6:2  B5:1 .:1 B5:1 .:1 B5:4`),
      chords: prog('Em C G D  Em C D D  C D Em Em  C D B B'),
    }),
  });
  // Trilha original das cutscenes
  Object.assign(SONGS, {
    // Aconchego: valsinha de caixinha de música, em sol
    aconchego: song({
      style: 'caixinha', bpm: 104, bar: 6,
      melody: notes(`
        G5:2 B5:1 A5:2 G5:1  E5:3 D5:3  C5:2 E5:1 D5:2 C5:1  D5:6
        G5:2 B5:1 D6:2 B5:1  A5:3 F#5:3  E5:2 G5:1 F#5:2 A5:1  G5:6`),
      chords: prog('G Em C D  G D C G'),
    }),
    // Tensa: passos no escuro, em mi menor
    tensa: song({
      style: 'tensa', bpm: 96, bar: 8,
      melody: notes('E4:3 .:1 F4:2 .:2  E4:2 D#4:4 .:2  E4:3 .:1 G4:2 F4:2  D#4:6 .:2'),
      chords: prog('Em Em C B'),
    }),
    // Roubo: na ponta dos pés, em lá menor
    roubo: song({
      style: 'pontape', bpm: 138, bar: 8,
      melody: notes(`
        A4:1 .:1 C5:1 .:1 B4:1 .:1 G#4:1 .:1  A4:1 .:1 E5:1 .:1 D#5:2 .:2
        D5:1 .:1 C5:1 .:1 B4:1 .:1 A4:1 .:1  G#4:1 B4:1 E5:1 .:1 E4:2 .:2`),
      chords: prog('Am Am F E'),
    }),
    // Aventura: marcha para salvar o Natal, em dó
    aventura: song({
      style: 'heroi', bpm: 152, bar: 8,
      melody: notes('C5:2 C5:1 D5:1 E5:2 G5:2  A5:3 G5:1 E5:4  F5:2 F5:1 E5:1 D5:2 F5:2  G5:3 A5:1 B5:4'),
      chords: prog('C Am F G'),
    }),
    // Emotiva: lenta, em lá menor
    emotiva: song({
      style: 'emotiva', bpm: 72, bar: 8,
      melody: notes('E5:3 D5:1 C5:4  D5:3 C5:1 A4:4  C5:3 B4:1 A4:2 C5:2  B4:8'),
      chords: prog('Am F C E'),
    }),
    // Herói: fanfarra que cresce, em dó
    heroi: song({
      style: 'heroi', bpm: 116, bar: 8,
      melody: notes(`
        G4:2 C5:2 E5:4  D5:2 E5:1 F5:1 G5:4  A5:3 G5:1 F5:2 E5:2  D5:4 G5:4
        C6:4 B5:2 A5:2  G5:3 E5:1 C5:4  F5:2 A5:2 G5:2 B5:2  C6:8`),
      chords: prog('C G F G  Am C F C'),
    }),
    // Festa: ceia e créditos, em sol
    festa: song({
      style: 'happy', bpm: 146, bar: 8,
      melody: notes(`
        D5:1 G5:1 G5:2 B5:2 G5:2  A5:1 G5:1 E5:2 G5:4  C5:1 E5:1 G5:2 E5:2 C5:2  D5:2 F#5:2 A5:4
        D5:1 G5:1 G5:2 B5:2 D6:2  C6:1 B5:1 A5:2 G5:2 E5:2  C6:2 B5:1 A5:1 F#5:2 A5:2  G5:6 .:2`),
      chords: prog('G Em C D  G Em D G'),
    }),
  });
  let emCena = false; // cutscene passando: a música é escolhida pela cena

  let infMode = false;
  let infIdx = 0;
  let infRep = 0;

  function init() {
    if (ac) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ac.destination);
    musicBus = ac.createGain();
    musicBus.gain.value = 0.16;
    musicBus.connect(master);
    sfxBus = ac.createGain();
    sfxBus.gain.value = 0.22;
    sfxBus.connect(master);

    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Onda de pulso 25% (som clássico de videogame)
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      real[k] = Math.sin(2 * Math.PI * k * 0.25) / (k * Math.PI);
      imag[k] = (1 - Math.cos(2 * Math.PI * k * 0.25)) / (k * Math.PI);
    }
    pulse25 = ac.createPeriodicWave(real, imag);
    loadVoices();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ac.suspend(); else ac.resume();
    });
  }

  function tone(f, t, dur, wave, vol, bus, slideTo) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    if (wave === 'pulse') o.setPeriodicWave(pulse25); else o.type = wave;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(t, dur, vol, filterType, cutoff, bus) {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = cutoff;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  function kick(t, bus) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.16);
  }

  // Piano 8 bits: ataque rápido e som que vai sumindo
  function piano(f, t, dur, bus) {
    tone(f, t, dur, 'triangle', 0.6, bus);
    tone(f * 2, t, dur * 0.5, 'pulse', 0.12, bus);
  }

  function playStep(s, t, spb) {
    const sg = SONGS[level];
    const m = sg.at[s];
    const bar = Math.floor(s / sg.bar);
    const ch = sg.chords[bar % sg.chords.length];
    const root = Array.isArray(ch) ? ch[0] : ch;
    const minor = Array.isArray(ch) && ch[1] === 1;
    const pos = s % sg.bar;
    const arp = 60 + (root % 12); // acorde em volta do dó central, para o arpejo
    const tri = [arp, arp + (minor ? 3 : 4), arp + 7, arp + 12];

    if (sg.style === 'calm') {
      // Melodia suave (triângulo) e valsa "um-pá-pá" no grave
      if (m) {
        tone(freq(m[0]), t, m[1] * spb * 0.95, 'triangle', 0.55, musicBus);
        tone(freq(m[0] + 12), t, m[1] * spb * 0.6, 'pulse', 0.06, musicBus);
      }
      if (pos === 0) tone(freq(root), t, spb * 1.8, 'triangle', 0.6, musicBus);
      if (pos === 2 || pos === 4) {
        tone(freq(root + 16), t, spb * 0.8, 'triangle', 0.18, musicBus);
        tone(freq(root + 19), t, spb * 0.8, 'triangle', 0.18, musicBus);
      }
    } else if (sg.style === 'happy') {
      // Animada: melodia de pulso, baixo saltitante, chimbal e bumbo, sininho
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.85, 'pulse', 0.5, musicBus);
      tone(freq(pos % 2 === 0 ? root : root + 12), t, spb * 0.9, 'triangle', 0.7, musicBus);
      if (pos % 2 === 1) noise(t, 0.03, 0.25, 'highpass', 7000, musicBus);
      if (pos % 4 === 0) kick(t, musicBus);
      if (pos === 4) tone(freq(96), t, 0.12, 'triangle', 0.15, musicBus);
    } else if (sg.style === 'caixinha') {
      // Caixinha de música: melodia aguda que some e valsa bem leve
      if (m) piano(freq(m[0]), t, m[1] * spb * 1.6, musicBus);
      if (pos === 0) tone(freq(root + 12), t, spb * 2.6, 'triangle', 0.4, musicBus);
      if (pos === 2 || pos === 4) { tone(freq(tri[1]), t, spb * 0.9, 'triangle', 0.16, musicBus); tone(freq(tri[2]), t, spb * 0.9, 'triangle', 0.16, musicBus); }
    } else if (sg.style === 'tensa') {
      // Tensa: coração batendo no grave e melodia baixinha
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.9, 'pulse', 0.22, musicBus);
      if (pos === 0 || pos === 1) kick(t, musicBus);
      if (pos % 4 === 0) tone(freq(root), t, spb * 3.4, 'triangle', 0.6, musicBus);
      if (pos === 6) tone(freq(root + 25), t, spb * 1.8, 'triangle', 0.14, musicBus);
    } else if (sg.style === 'pontape') {
      // Na ponta dos pés: notas curtinhas e contrabaixo beliscado
      if (m) tone(freq(m[0]), t, Math.min(m[1], 1) * spb * 0.5, 'pulse', 0.4, musicBus);
      if (pos % 2 === 0) tone(freq(pos % 4 === 0 ? root + 12 : root + 19), t, spb * 0.6, 'triangle', 0.7, musicBus);
      if (pos % 4 === 2) noise(t, 0.03, 0.18, 'highpass', 6000, musicBus);
    } else if (sg.style === 'emotiva') {
      // Emotiva: melodia sozinha sobre um arpejo lento
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.98, 'triangle', 0.55, musicBus);
      tone(freq(tri[[0, 1, 2, 3, 2, 1, 2, 1][pos]]), t, spb * 1.4, 'triangle', 0.14, musicBus);
      if (pos === 0) tone(freq(root), t, spb * 7, 'triangle', 0.4, musicBus);
    } else if (sg.style === 'heroi') {
      // Herói: metais em duas vozes, tímpano e caixa de marcha
      if (m) {
        tone(freq(m[0]), t, m[1] * spb * 0.92, 'pulse', 0.42, musicBus);
        tone(freq(m[0] - 12), t, m[1] * spb * 0.92, 'sawtooth', 0.12, musicBus);
      }
      tone(freq(pos % 4 === 0 ? root : root + 7), t, spb * 0.8, 'triangle', 0.65, musicBus);
      if (pos === 0 || pos === 4) { kick(t, musicBus); tri.forEach((n) => tone(freq(n), t, spb * 3, 'triangle', 0.1, musicBus)); }
      if (pos === 2 || pos === 6 || pos === 7) noise(t, 0.06, 0.2, 'bandpass', 2400, musicBus);
    } else if (sg.style === 'arcade') {
      // Fliperama: melodia de pulso, arpejo rápido, baixo saltitante, bateria
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.85, 'pulse', 0.42, musicBus);
      tone(freq(tri[pos % 4] + 12), t, spb * 0.6, 'pulse', 0.09, musicBus);
      if (pos % 2 === 0) tone(freq(pos % 4 === 0 ? root : root + 12), t, spb * 1.6, 'triangle', 0.7, musicBus);
      if (pos % 4 === 0) kick(t, musicBus);
      if (pos === 2 || pos === 6) noise(t, 0.09, 0.32, 'bandpass', 2200, musicBus);
      noise(t, 0.02, 0.1, 'highpass', 8000, musicBus);
    } else if (sg.style === 'funk') {
      // Funk: baixo sincopado, acordes curtos na contratempo, chimbal aberto
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.8, 'pulse', 0.45, musicBus);
      if (pos === 0 || pos === 3 || pos === 6) tone(freq(root + 12), t, spb * 1.2, 'triangle', 0.8, musicBus);
      if (pos === 5 || pos === 7) tone(freq(root + 24), t, spb * 0.5, 'square', 0.18, musicBus, freq(root + 19));
      if (pos === 2 || pos === 6) { tone(freq(tri[1]), t, spb * 0.5, 'pulse', 0.12, musicBus); tone(freq(tri[2]), t, spb * 0.5, 'pulse', 0.12, musicBus); }
      if (pos === 0 || pos === 3) kick(t, musicBus);
      if (pos === 4) noise(t, 0.12, 0.38, 'bandpass', 1600, musicBus);
      noise(t, pos % 2 ? 0.06 : 0.025, pos % 2 ? 0.22 : 0.12, 'highpass', 7500, musicBus);
    } else if (sg.style === 'rush') {
      // Corrida: baixo em oitavas, bumbo em quatro, caixa e eco da melodia
      if (m) {
        tone(freq(m[0]), t, m[1] * spb * 0.8, 'pulse', 0.4, musicBus);
        tone(freq(m[0]), t + spb * 1.5, spb, 'pulse', 0.1, musicBus); // eco
      }
      tone(freq(pos % 2 ? root + 12 : root), t, spb * 0.6, 'sawtooth', 0.3, musicBus);
      if (pos % 2 === 0) kick(t, musicBus);
      if (pos % 4 === 2) noise(t, 0.1, 0.4, 'bandpass', 2000, musicBus);
      if (bar % 4 === 3 && pos >= 6) noise(t, 0.05, 0.3, 'bandpass', 2600, musicBus); // virada
      noise(t, 0.02, 0.12, 'highpass', 9000, musicBus);
    } else {
      // Chefão: baixo pulsante em toda colcheia, bateria cheia, melodia tensa
      if (m) tone(freq(m[0]), t, m[1] * spb * 0.8, 'pulse', 0.45, musicBus);
      tone(freq(pos % 4 === 3 ? root + 12 : root), t, spb * 0.55, 'sawtooth', pos % 2 === 0 ? 0.32 : 0.2, musicBus);
      tone(freq(root - 12), t, spb * 0.5, 'square', 0.18, musicBus);
      if (pos % 4 === 0) kick(t, musicBus);
      if (pos % 4 === 2) noise(t, 0.1, 0.4, 'bandpass', 1800, musicBus);
      noise(t, 0.02, 0.15, 'highpass', 9000, musicBus);
      if (pos === 0 && bar % 2 === 1) tone(freq(root + 36), t, spb * 2, 'square', 0.06, musicBus, freq(root + 35));
    }
  }

  function scheduler() {
    if (!musicOn) return;
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
    while (nextTime < ac.currentTime + 0.15) {
      const sg = SONGS[level];
      const spb = 60 / sg.bpm / 2;
      playStep(step, nextTime, spb);
      nextTime += spb;
      step++;
      if (step >= sg.steps) {
        step = 0;
        // Infinito: cada música toca duas vezes e passa para a próxima
        if (infMode && ++infRep >= 2) { infRep = 0; infIdx = (infIdx + 1) % INF_ORDER.length; level = INF_ORDER[infIdx]; }
      }
    }
  }

  // lv: 1, 2, 3 (músicas das fases) ou 'infinito' (as 3 músicas do infinito, em revezamento)
  function startMusic(lv = 1) {
    infMode = lv === 'infinito';
    if (infMode) { infIdx = Math.floor(Math.random() * INF_ORDER.length); infRep = 0; lv = INF_ORDER[infIdx]; }
    if (!ac) return;
    level = lv;
    step = 0;
    nextTime = ac.currentTime + 0.1;
    musicOn = true;
    if (!timer) timer = setInterval(scheduler, 25);
  }

  function stopMusic() { musicOn = false; }

  // Canal de música novo: cala na hora as notas que ainda soavam no antigo
  function novoCanal() {
    if (!ac) return;
    const velho = musicBus;
    velho.gain.cancelScheduledValues(ac.currentTime);
    velho.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    setTimeout(() => velho.disconnect(), 400);
    musicBus = ac.createGain();
    musicBus.gain.value = MUSICA_VOL;
    musicBus.connect(master);
  }
  // Cutscene: liga o modo cena, em que só a cena decide a música
  function modoCena(on) {
    emCena = on;
    musicOn = false;
    novoCanal();
  }
  // Troca a música da cena; null é silêncio
  function cena(nome) {
    musicOn = false;
    novoCanal();
    if (nome) startMusic(nome);
  }

  // Primeiro toque na tela: libera o áudio (exigência do iOS/Android) e começa a música
  function unlock() {
    init();
    if (!ac) return;
    if (ac.state !== 'running') ac.resume();
    // Buffer silencioso destrava o áudio em iOS antigos
    const b = ac.createBufferSource();
    b.buffer = ac.createBuffer(1, 1, 22050);
    b.connect(ac.destination);
    b.start(0);
    if (!musicOn && !emCena) startMusic(infMode ? 'infinito' : level);
  }

  function setLevel(lv) { if (!infMode && lv !== level) { level = lv; step = 0; } }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('gioNoelMudo', muted ? '1' : '0'); } catch (_) { /* sem storage */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.02);
    return muted;
  }

  function sfx(name, arg = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + 0.01;
    switch (name) {
      case 'good':
        tone(988, t, 0.06, 'pulse', 0.5, sfxBus);
        tone(1319, t + 0.06, 0.1, 'pulse', 0.5, sfxBus);
        break;
      case 'bad':
        tone(330, t, 0.35, 'square', 0.35, sfxBus, 110);
        break;
      case 'hit':
        noise(t, 0.15, 0.6, 'lowpass', 2000, sfxBus);
        tone(220, t, 0.18, 'square', 0.35, sfxBus, 80);
        break;
      case 'special':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.07, 0.1, 'pulse', 0.45, sfxBus));
        break;
      case 'beam':
        tone(180, t, 1.1, 'sawtooth', 0.25, sfxBus, 1400);
        tone(90, t, 1.1, 'square', 0.2, sfxBus, 700);
        noise(t, 1.1, 0.15, 'bandpass', 3000, sfxBus);
        break;
      case 'boom':
        noise(t, 0.6, 0.9, 'lowpass', 900, sfxBus);
        kick(t, sfxBus);
        break;
      case 'ze':
        tone(880, t, 0.12, 'square', 0.25, sfxBus, 1320);
        tone(1320, t + 0.13, 0.12, 'square', 0.25, sfxBus, 1760);
        break;
      case 'paint':
        [0, 0.08, 0.16].forEach((d) => noise(t + d, 0.12, 0.5, 'bandpass', 900 + d * 4000, sfxBus));
        [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, t + 0.1 + i * 0.05, 0.08, 'triangle', 0.6, sfxBus));
        break;
      case 'gift':
        [1047, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.05, 0.09, 'triangle', 0.6, sfxBus));
        break;
      case 'warn':
        tone(660, t, 0.07, 'square', 0.25, sfxBus);
        tone(880, t + 0.1, 0.07, 'square', 0.25, sfxBus);
        break;
      case 'throw':
        tone(300, t, 0.15, 'square', 0.25, sfxBus, 600);
        break;
      case 'clink':
        tone(2093, t, 0.06, 'triangle', 0.5, sfxBus);
        tone(2637, t + 0.05, 0.1, 'triangle', 0.4, sfxBus);
        break;
      case 'slip':
        tone(900, t, 0.45, 'square', 0.25, sfxBus, 200);
        break;
      case 'goo':
        tone(180, t, 0.35, 'sawtooth', 0.3, sfxBus, 70);
        noise(t, 0.25, 0.3, 'lowpass', 500, sfxBus);
        break;
      case 'whoosh':
        noise(t, 0.5, 0.35, 'bandpass', 1500, sfxBus);
        tone(400, t, 0.4, 'triangle', 0.2, sfxBus, 900);
        break;
      case 'piano':
        [72, 76, 79, 84].forEach((n, i) => piano(freq(n), t + i * 0.09, 0.3, sfxBus));
        break;
      case 'note': // dó, mi, sol: uma nota diferente para cada nota pega
        piano(freq([84, 88, 91][arg % 3]), t, 0.35, sfxBus);
        piano(freq([96, 100, 103][arg % 3]), t + 0.08, 0.3, sfxBus);
        break;
      // Efeitos das cutscenes
      case 'letra': tone(arg ? 620 : 330, t, 0.03, 'square', 0.09, sfxBus); break;
      case 'passo': noise(t, 0.05, 0.4, 'lowpass', 500, sfxBus); tone(95, t, 0.06, 'triangle', 0.5, sfxBus, 60); break;
      case 'corre': for (let i = 0; i < 5; i++) noise(t + i * 0.08, 0.04, 0.3, 'lowpass', 900, sfxBus); break;
      case 'pincel': [0, 0.12, 0.24].forEach((d, i) => noise(t + d, 0.09, 0.25, 'bandpass', 1400 + i * 700, sfxBus)); break;
      case 'laco': noise(t, 0.12, 0.35, 'bandpass', 2600, sfxBus); tone(420, t, 0.12, 'triangle', 0.4, sfxBus, 840); break;
      case 'pano': noise(t, 0.12, 0.22, 'bandpass', 1900, sfxBus); break;
      case 'brilho': [1319, 1760, 2637].forEach((f, i) => tone(f, t + i * 0.06, 0.16, 'triangle', 0.35, sfxBus)); break;
      case 'plim': tone(1568, t, 0.1, 'triangle', 0.5, sfxBus); tone(2093, t + 0.08, 0.22, 'triangle', 0.5, sfxBus); break;
      case 'blip': tone(440 * Math.pow(2, arg / 12), t, 0.09, 'pulse', 0.35, sfxBus); break;
      case 'luzfalha': noise(t, 0.05, 0.4, 'highpass', 3000, sfxBus); noise(t + 0.33, 0.07, 0.5, 'highpass', 2500, sfxBus); tone(300, t + 0.35, 0.5, 'sawtooth', 0.25, sfxBus, 45); break;
      case 'acende': noise(t, 0.03, 0.4, 'highpass', 4000, sfxBus); tone(880, t + 0.02, 0.1, 'square', 0.12, sfxBus); break;
      case 'porta': [0, 0.13, 0.25, 0.4, 0.52].forEach((d, i) => tone(210 + i * 42, t + d, 0.14, 'sawtooth', 0.2, sfxBus, 260 + i * 55)); break;
      case 'gole': for (let i = 0; i < 8; i++) { noise(t + i * 0.11, 0.09, 0.28, 'bandpass', 700 + i * 170, sfxBus); tone(170 + i * 22, t + i * 0.11, 0.07, 'square', 0.1, sfxBus, 250 + i * 22); } break;
      case 'golinho': for (let i = 0; i < 4; i++) noise(t + i * 0.1, 0.08, 0.22, 'bandpass', 900 + i * 220, sfxBus); break;
      case 'ah': tone(330, t, 0.3, 'triangle', 0.4, sfxBus, 220); break;
      case 'forca': tone(150, t, 0.32, 'sawtooth', 0.26, sfxBus, 235); noise(t, 0.3, 0.15, 'lowpass', 700, sfxBus); break;
      case 'escorrega': tone(500, t, 0.34, 'square', 0.25, sfxBus, 1500); break;
      case 'tombo': kick(t, sfxBus); noise(t, 0.22, 0.7, 'lowpass', 700, sfxBus); tone(130, t, 0.2, 'square', 0.3, sfxBus, 55); break;
      case 'arrasto': noise(t, 0.4, 0.42, 'bandpass', 420, sfxBus); noise(t + 0.1, 0.3, 0.25, 'bandpass', 800, sfxBus); break;
      case 'desliza': noise(t, 0.35, 0.2, 'bandpass', 1500, sfxBus); break;
      case 'cortina': noise(t, 0.4, 0.3, 'bandpass', 1200, sfxBus); tone(700, t, 0.4, 'triangle', 0.3, sfxBus, 180); break;
      case 'fumaca': noise(t, 1.4, 0.25, 'lowpass', 600, sfxBus); break;
      case 'gota': tone(1100, t, 0.05, 'triangle', 0.8, sfxBus, 1900); tone(1500, t + 0.06, 0.14, 'triangle', 0.4, sfxBus, 900); break;
      case 'facho': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 'triangle', 0.32, sfxBus)); break;
      case 'pouso': kick(t, sfxBus); noise(t, 0.3, 0.5, 'lowpass', 900, sfxBus); break;
      case 'lanca': tone(500, t, 0.25, 'triangle', 0.4, sfxBus, 1300); break;
      case 'splat': noise(t, 0.16, 0.8, 'lowpass', 1500, sfxBus); tone(420, t, 0.12, 'square', 0.3, sfxBus, 90); break;
      case 'pff': noise(t, 0.28, 0.35, 'highpass', 2600, sfxBus); break;
      case 'risada': [0, 0.13, 0.26, 0.39].forEach((d, i) => tone(330 - i * 18, t + d, 0.09, 'square', 0.24, sfxBus, 250)); break;
      case 'enjoo': tone(220, t, 0.7, 'triangle', 0.6, sfxBus, 110); tone(233, t + 0.05, 0.7, 'square', 0.12, sfxBus, 104); break;
      case 'treme': for (let i = 0; i < 4; i++) tone(1900, t + i * 0.06, 0.03, 'square', 0.16, sfxBus); break;
      case 'tremeForte': for (let i = 0; i < 15; i++) tone(i % 2 ? 1700 : 2100, t + i * 0.062, 0.035, 'square', 0.22, sfxBus); break;
      case 'olhos': tone(180, t, 0.12, 'square', 0.3, sfxBus, 620); tone(180, t + 0.13, 0.14, 'square', 0.3, sfxBus, 820); break;
      case 'pisca': tone(900, t, 0.04, 'triangle', 0.5, sfxBus, 500); tone(700, t + 0.09, 0.04, 'triangle', 0.5, sfxBus, 420); break;
      case 'letreiro': [196, 185, 147].forEach((f, i) => tone(f, t + i * 0.14, i === 2 ? 0.7 : 0.13, 'sawtooth', 0.26, sfxBus)); break;
      case 'clinc': tone(1800, t, 0.06, 'triangle', 0.5, sfxBus); break;
      case 'enfeitica': [330, 415, 523, 659, 831, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.24, 'pulse', 0.26, sfxBus)); break;
      case 'natal': [784, 988, 1175, 1568].forEach((f, i) => { tone(f, t + i * 0.09, 0.3, 'pulse', 0.32, sfxBus); tone(f * 2, t + i * 0.09, 0.4, 'triangle', 0.25, sfxBus); }); break;
      default:
    }
  }

  // Voz do Gio (mp3 gravado): carrega no primeiro toque e baixa a música enquanto ele fala
  const VOZES = { bomGuri: 'assets/voz_bom_guri.mp3', presente: 'assets/voz_presente.mp3' };
  const VOZ_VOL = 0.7;
  const MUSICA_VOL = 0.16;
  const vozBuf = {};

  function loadVoices() {
    Object.entries(VOZES).forEach(([nome, url]) => {
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((ab) => new Promise((ok, fail) => ac.decodeAudioData(ab, ok, fail)))
        .then((b) => { vozBuf[nome] = b; })
        .catch(() => { /* sem a voz, o jogo segue normal */ });
    });
  }

  function voice(nome, atraso = 0) {
    const b = vozBuf[nome];
    if (!ac || muted || !b) return;
    const t = ac.currentTime + 0.01 + atraso;
    const s = ac.createBufferSource();
    const g = ac.createGain();
    s.buffer = b;
    g.gain.value = VOZ_VOL;
    s.connect(g).connect(master);
    s.start(t);
    const m = musicBus.gain;
    m.cancelScheduledValues(ac.currentTime);
    m.setTargetAtTime(MUSICA_VOL * 0.35, t, 0.04);
    m.setTargetAtTime(MUSICA_VOL, t + b.duration, 0.15);
  }

  // Vinhetas de fim: vitória (fanfarra curta) ou derrota
  function jingle(kind) {
    if (!ac) return;
    stopMusic();
    const t = ac.currentTime + 0.1;
    let x = t;
    if (kind === 'win') {
      const notes = [[67, 0.1], [72, 0.1], [76, 0.1], [79, 0.2], [76, 0.1], [79, 0.5], [null, 0.1], [77, 0.1], [79, 0.1], [81, 0.1], [84, 0.8]];
      notes.forEach(([n, d]) => {
        if (n) { tone(freq(n), x, d * 0.9, 'pulse', 0.5, musicBus); tone(freq(n - 24), x, d * 0.9, 'triangle', 0.5, musicBus); }
        x += d;
      });
      [0, 0.25, 0.5].forEach((d) => kick(t + d, musicBus));
      noise(x - 0.8, 0.8, 0.2, 'highpass', 6000, musicBus);
    } else {
      [[67, 0.25], [65, 0.25], [64, 0.25], [62, 0.25], [60, 0.7]].forEach(([n, d]) => {
        tone(freq(n), x, d * 0.9, 'pulse', 0.5, musicBus); x += d;
      });
    }
  }

  return {
    unlock, startMusic, stopMusic, setLevel, toggleMute, sfx, voice, jingle, modoCena, cena,
    isMuted: () => muted,
  };
})();
