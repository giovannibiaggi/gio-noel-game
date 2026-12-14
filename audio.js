// Música e efeitos 8 bits gerados com Web Audio (sem arquivos de som).
// Jingle Bells (refrão), mais rápido e agitado a cada fase.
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

  const TEMPO = { 1: 132, 2: 158, 3: 186 }; // batidas por minuto
  const STEPS = 128; // 16 compassos em colcheias

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // Melodia: [nota MIDI, duração em colcheias]
  const E = 76, G = 79, C = 72, D = 74, F = 77;
  const A1 = [[E, 2], [E, 2], [E, 4]];
  const A3 = [[E, 2], [G, 2], [C, 3], [D, 1]];
  const A5 = [[F, 2], [F, 2], [F, 3], [F, 1]];
  const A6 = [[F, 2], [E, 2], [E, 2], [E, 1], [E, 1]];
  const MELODY = [
    ...A1, ...A1, ...A3, [E, 8], ...A5, ...A6, [E, 2], [D, 2], [D, 2], [E, 2], [D, 4], [G, 4],
    ...A1, ...A1, ...A3, [E, 8], ...A5, ...A6, [G, 2], [G, 2], [F, 2], [D, 2], [C, 8],
  ];
  const melodyAt = new Array(STEPS).fill(null);
  {
    let s = 0;
    MELODY.forEach(([n, len]) => { melodyAt[s] = [n, len]; s += len; });
  }
  // Acorde (nota grave) de cada compasso: C C C C F C D G C C C C F C G C
  const CHORDS = [48, 48, 48, 48, 41, 48, 50, 43, 48, 48, 48, 48, 41, 48, 43, 48];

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

  function playStep(s, t, spb) {
    const m = melodyAt[s];
    if (m) tone(freq(m[0]), t, m[1] * spb * 0.85, 'pulse', 0.5, musicBus);

    const root = CHORDS[s >> 3];
    const pos = s % 8;

    if (level === 1) {
      // Baixo tranquilo: tônica e quinta em semínimas
      if (pos % 2 === 0) tone(freq(pos % 4 === 0 ? root : root + 7), t, spb * 1.6, 'triangle', 0.7, musicBus);
    } else {
      // Baixo saltitante em colcheias (oitavas)
      tone(freq(pos % 2 === 0 ? root : root + 12), t, spb * 0.9, 'triangle', 0.7, musicBus);
      if (pos % 2 === 1) noise(t, 0.03, 0.25, 'highpass', 7000, musicBus); // chimbal
      if (level === 2 && pos % 4 === 0) kick(t, musicBus);
    }

    if (level === 3) {
      // Arpejo rápido + bateria completa
      const arp = [0, 4, 7, 12][pos % 4];
      tone(freq(root + 24 + arp), t, spb * 0.5, 'square', 0.12, musicBus);
      if (pos % 4 === 0) kick(t, musicBus);
      if (pos % 4 === 2) noise(t, 0.1, 0.4, 'bandpass', 1800, musicBus);
      if (pos % 2 === 0) noise(t, 0.02, 0.15, 'highpass', 9000, musicBus);
    }
  }

  function scheduler() {
    if (!musicOn) return;
    const spb = 60 / TEMPO[level] / 2;
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
    while (nextTime < ac.currentTime + 0.15) {
      playStep(step, nextTime, spb);
      nextTime += spb;
      step = (step + 1) % STEPS;
    }
  }

  function startMusic(lv = 1) {
    if (!ac) return;
    level = lv;
    step = 0;
    nextTime = ac.currentTime + 0.1;
    musicOn = true;
    if (!timer) timer = setInterval(scheduler, 25);
  }

  function stopMusic() { musicOn = false; }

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
    if (!musicOn) startMusic(level);
  }

  function setLevel(lv) { level = lv; }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('gioNoelMudo', muted ? '1' : '0'); } catch (_) { /* sem storage */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.02);
    return muted;
  }

  function sfx(name) {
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
      default:
    }
  }

  // Vinhetas de fim: vitória ou derrota
  function jingle(kind) {
    if (!ac) return;
    stopMusic();
    const t = ac.currentTime + 0.1;
    const notes = kind === 'win'
      ? [[67, 0.12], [72, 0.12], [76, 0.12], [79, 0.12], [84, 0.24], [79, 0.12], [84, 0.6]]
      : [[67, 0.25], [65, 0.25], [64, 0.25], [62, 0.25], [60, 0.7]];
    let x = t;
    notes.forEach(([n, d]) => { tone(freq(n), x, d * 0.9, 'pulse', 0.5, musicBus); x += d; });
  }

  return {
    unlock, startMusic, stopMusic, setLevel, toggleMute, sfx, jingle,
    isMuted: () => muted,
  };
})();
