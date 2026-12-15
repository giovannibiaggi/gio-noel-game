// Música e efeitos 8 bits gerados com Web Audio.
// Só o modo infinito usa um arquivo: assets/modo_infinito.mp3, em loop.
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

  // Piano 8 bits: ataque rápido e som que vai sumindo
  function piano(f, t, dur, bus) {
    tone(f, t, dur, 'triangle', 0.6, bus);
    tone(f * 2, t, dur * 0.5, 'pulse', 0.12, bus);
  }

  function playStep(s, t, spb) {
    const sg = SONGS[level];
    const m = sg.at[s];
    const bar = Math.floor(s / sg.bar);
    const root = sg.chords[bar % sg.chords.length];
    const pos = s % sg.bar;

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
    const sg = SONGS[level];
    const spb = 60 / sg.bpm / 2;
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
    while (nextTime < ac.currentTime + 0.15) {
      playStep(step % sg.steps, nextTime, spb);
      nextTime += spb;
      step = (step + 1) % sg.steps;
    }
  }

  // ---------- Música do modo infinito (mp3 em loop) ----------
  // O mp3 traz silêncio de codificação nas pontas e a forma de onda não casa
  // na emenda (estalo). Por isso: decodifica, corta o silêncio das pontas e
  // mistura o final com o começo em 40 ms. O loop sai contínuo.
  const LOOP_URL = 'assets/modo_infinito.mp3';
  const LOOP_FADE = 0.04;
  const LOOP_VOL = 0.55;
  let loopBuf = null;
  let loopLoading = null;
  let loopSrc = null;
  let loopGain = null;
  let wantLoop = false;

  function seamless(b) {
    const sr = b.sampleRate;
    const chs = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
    const loud = (i) => chs.some((x) => Math.abs(x[i]) > 0.002);
    const edge = Math.round(sr * 0.3); // corta no máximo 0,3 s de cada ponta
    let s = 0;
    let e = b.length - 1;
    while (s < edge && !loud(s)) s++;
    while (e > b.length - 1 - edge && !loud(e)) e--;
    const n = Math.round(sr * LOOP_FADE);
    const len = e - s + 1 - n;
    const out = ac.createBuffer(chs.length, len, sr);
    chs.forEach((x, c) => {
      const y = out.getChannelData(c);
      y.set(x.subarray(s, s + len));
      // Começo = começo subindo + final descendo (mesma potência)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI / 2;
        y[i] = x[s + i] * Math.sin(a) + x[e - n + 1 + i] * Math.cos(a);
      }
    });
    return out;
  }

  function loadLoop() {
    if (loopBuf || loopLoading || !ac) return;
    loopLoading = fetch(LOOP_URL)
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((ok, fail) => ac.decodeAudioData(ab, ok, fail))) // forma antiga: Safari velho
      .then((b) => { loopBuf = seamless(b); if (wantLoop) playLoop(); })
      .catch(() => { loopLoading = null; });
  }

  function playLoop() {
    if (!ac || !loopBuf || loopSrc) return;
    loopGain = ac.createGain();
    loopGain.gain.setValueAtTime(0.0001, ac.currentTime);
    loopGain.gain.exponentialRampToValueAtTime(LOOP_VOL, ac.currentTime + 0.3);
    loopGain.connect(master); // o mudo zera o master: vale para o mp3 também
    loopSrc = ac.createBufferSource();
    loopSrc.buffer = loopBuf;
    loopSrc.loop = true;
    loopSrc.connect(loopGain);
    loopSrc.start(ac.currentTime + 0.02);
  }

  function stopLoop() {
    wantLoop = false;
    if (!loopSrc) return;
    const t = ac.currentTime;
    loopGain.gain.cancelScheduledValues(t);
    loopGain.gain.setValueAtTime(loopGain.gain.value, t);
    loopGain.gain.linearRampToValueAtTime(0, t + 0.08); // sem estalo ao parar
    loopSrc.stop(t + 0.1);
    loopSrc = null;
  }

  // lv: 1, 2, 3 (músicas 8 bits das fases) ou 'infinito' (o mp3)
  function startMusic(lv = 1) {
    if (lv === 'infinito') {
      musicOn = false;
      wantLoop = true;
      if (loopBuf) playLoop(); else loadLoop();
      return;
    }
    stopLoop();
    if (!ac) return;
    level = lv;
    step = 0;
    nextTime = ac.currentTime + 0.1;
    musicOn = true;
    if (!timer) timer = setInterval(scheduler, 25);
  }

  function stopMusic() { musicOn = false; stopLoop(); }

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
    if (wantLoop) { if (loopBuf) playLoop(); else loadLoop(); } else if (!musicOn) startMusic(level);
  }

  function setLevel(lv) { if (lv !== level) { level = lv; step = 0; } }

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
      default:
    }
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
    unlock, startMusic, stopMusic, setLevel, toggleMute, sfx, jingle,
    isMuted: () => muted,
  };
})();
