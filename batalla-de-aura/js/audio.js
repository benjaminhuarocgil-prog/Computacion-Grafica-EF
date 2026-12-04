/* =========================================================================
   audio.js — sonido del juego
   Usa archivos si están configurados en SOUNDS (config.js).
   Si no hay archivo (o falla), sintetiza el sonido con WebAudio.
   ========================================================================= */
const SFX = (() => {
  let ctx = null, master = null, musicBus = null, muted = false;
  const cache = {};

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ---------- síntesis básica ---------- */
  function tone(freq, dur, { type = 'sine', vol = 0.18, to = null, at = 0, bus = null, vib = 0 } = {}) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + Math.max(0, at);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    if (vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 6; lg.gain.value = vib;
      l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  let noiseBuf = null;
  function noise(dur, { vol = 0.12, at = 0, hp = 5000, bus = null } = {}) {
    const c = ac(); if (!c) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = c.currentTime + Math.max(0, at);
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }

  const SYN = {
    perfect() { tone(880, 0.1, { type: 'triangle' }); tone(1318, 0.16, { type: 'triangle', at: 0.06 }); },
    good()    { tone(660, 0.12, { type: 'triangle', vol: 0.14 }); },
    fail()    { tone(190, 0.2, { type: 'sawtooth', vol: 0.09, to: 110 }); },
    select()  { tone(520, 0.06, { type: 'square', vol: 0.05 }); },
    gain()    { tone(784, 0.08, { vol: 0.1 }); tone(1046, 0.14, { at: 0.07, vol: 0.1 }); },
    stumble() { tone(320, 0.16, { type: 'square', vol: 0.06, to: 150 }); },
    breath()  { noise(1.3, { vol: 0.05, hp: 900 }); },
    laugh()   { for (let i = 0; i < 7; i++) tone(520 + (i % 2) * 90, 0.09, { type: 'square', vol: 0.045, at: i * 0.13, to: 430 }); },
    // trombón triste
    cringe()  {
      [[392, 370], [370, 349], [349, 330], [330, 262]].forEach(([a, b], i) =>
        tone(a, i < 3 ? 0.38 : 1.15, { type: 'sawtooth', vol: 0.11, to: b, at: i * 0.42, vib: i === 3 ? 9 : 0 }));
    },
    ulti()    { tone(110, 1.2, { type: 'sawtooth', vol: 0.1, to: 880 }); noise(1.2, { vol: 0.05, hp: 2500 }); },
    win()     { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, { type: 'triangle', at: i * 0.12 })); }
  };

  /* ---------- archivos ---------- */
  function file(path) {
    if (!path) return null;
    if (cache[path] === false) return null;
    if (!cache[path]) {
      const a = new Audio(path);
      a.preload = 'auto';
      a.addEventListener('error', () => { cache[path] = false; console.warn('[audio] No se encontró', path, '→ se usa sonido sintetizado'); });
      cache[path] = a;
    }
    return cache[path];
  }

  function sfx(name, override) {
    if (muted) return;
    const a = file(override || (SOUNDS.sfx && SOUNDS.sfx[name]));
    if (a) {
      const c = a.cloneNode();
      c.volume = SOUNDS.sfxVolume;
      c.play().catch(() => SYN[name] && SYN[name]());
    } else if (SYN[name]) { ac(); SYN[name](); }
  }

  /* ---------- música del emote ---------- */
  let emoteA = null;
  function playEmote(id, path, dur) {
    stopEmote();
    if (muted) return;
    duck(true);
    const a = file(path || (SOUNDS.emotes && SOUNDS.emotes[id]));
    if (a) {
      a.currentTime = 0; a.volume = SOUNDS.emoteVolume;
      a.play().catch(() => riff(dur));
      emoteA = a;
    } else riff(dur);
  }
  function riff(dur) {
    const c = ac(); if (!c) return;
    const notes = [0, 3, 5, 7, 10, 7, 5, 3], base = 220, beat = 0.18;
    for (let t = 0, i = 0; t < dur - 0.15; t += beat, i++) {
      tone(base * Math.pow(2, notes[i % 8] / 12), 0.14, { type: 'square', vol: 0.045, at: t });
      if (i % 2 === 0) tone(140, 0.18, { vol: 0.25, to: 45, at: t });
    }
  }
  function stopEmote() {
    if (emoteA) { emoteA.pause(); emoteA = null; }
    duck(false);
  }

  /* ---------- música de fondo ---------- */
  let musicA = null, loopTimer = null;
  function startMusic() {
    if (musicA || loopTimer) return;
    const a = file(SOUNDS.music);
    if (a) {
      a.loop = true; a.volume = muted ? 0 : SOUNDS.musicVolume;
      musicA = a;
      a.play().catch(err => {
        musicA = null;
        if (err && err.name === 'NotAllowedError') {
          // el navegador no deja sonar audio antes de que el usuario interactúe: reintentar en el primer clic/tecla
          const retry = () => { removeEventListener('pointerdown', retry); removeEventListener('keydown', retry); ac(); startMusic(); };
          addEventListener('pointerdown', retry); addEventListener('keydown', retry);
        } else startSynth();       // el archivo no existe o no se puede leer → música sintetizada
      });
    } else startSynth();
  }
  function startSynth() {
    const c = ac(); if (!c || loopTimer) return;
    let next = c.currentTime + 0.05, s = 0;
    const stepLen = 60 / 112 / 2;      // corcheas a 112 BPM
    loopTimer = setInterval(() => {
      while (next < c.currentTime + 0.25) { schedule(s, next - c.currentTime); next += stepLen; s++; }
    }, 60);
  }
  function schedule(s, at) {
    if (muted) return;
    if (s % 4 === 0) tone(150, 0.22, { vol: 0.32, to: 40, at, bus: musicBus });
    if (s % 4 === 2) noise(0.05, { vol: 0.05, at, hp: 7000, bus: musicBus });
    const bass = [55, 55, 65.4, 49][Math.floor(s / 8) % 4];
    if (s % 2 === 0) tone(bass * (s % 8 === 6 ? 2 : 1), 0.2, { type: 'triangle', vol: 0.12, at, bus: musicBus });
    if (s % 16 === 14) tone(880, 0.12, { vol: 0.03, at, bus: musicBus });
  }
  function stopMusic() {
    if (musicA) { musicA.pause(); musicA = null; }
    clearInterval(loopTimer); loopTimer = null;
  }
  function duck(on) {
    if (musicBus && ctx) musicBus.gain.setTargetAtTime(on ? 0.05 : 0.22, ctx.currentTime, 0.15);
    if (musicA) musicA.volume = muted ? 0 : (on ? SOUNDS.musicVolume * 0.25 : SOUNDS.musicVolume);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.7;
    if (musicA) musicA.volume = muted ? 0 : SOUNDS.musicVolume;
    if (emoteA) emoteA.volume = muted ? 0 : SOUNDS.emoteVolume;
    return muted;
  }

  return { sfx, playEmote, stopEmote, startMusic, stopMusic, toggleMute, unlock: ac };
})();
