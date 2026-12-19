// Chiptune-Engine: 2x Puls + Echo, Dreieck, Rauschen (Drum-Kit). Eigene Kompositionen + SFX-Synthese.
'use strict';

const Audio8 = (() => {
  let songGain = null; // Lautheitsausgleich je Lied
  let wetBus = null, wetLvl = 0.28; // Sendeweg der Orchesterstimmen in den Hall
  let dynK = -1; // aktueller Durchgang (Lautstärkestufe der langen Form)
  // gemessen 2026-11-06 in drei Echtzeit-Läufen (RMS, Ziel: Median aller Lieder). Die Messung schwankt je nach Rechnerlast um
  // ±2 dB – korrigiert ist nur, was in allen Läufen übereinstimmte (Amtsstuben-Walzer rund 5 dB zu leise, Dienstweg, Graf, stage2 zu laut)
  const SONG_GAIN = { amt: 1.6, sun: 1.2, amtsmarsch: 1.1, posthorn: 1.1, fahrstuhl: 1.15, mondmeer: 1.1, library: 0.92, chapel: 0.88, dienstweg: 0.8, galopp: 0.9, count: 0.82, stage2: 0.8, kuckuck: 1.1 };
  let ac = null, master, comp, output, musicBus, melBus, sfxBus, duckBus, voiceBus, muffleF, noiseBuf, pulseWaves = {};
  // Geräusche: sfxBus = Mitte (ohne Ort), sfxDry = direkter Weg, roomIn = Weg in den Raum, uiBus = Menü (trocken), ambBus = Klangbett
  let sfxDry = null, roomIn = null, uiBus = null, ambBus = null, hallIn = null, limiter = null, sfxLevel = 1;
  let conv = [], convIn = [], convOut = [], convCur = 0, roomWetV = 0, echoD = null, echoFb = null, echoLp = null, echoWet = null, acoustic = null, roomNet = null; const irCache = {}; // roomNet: Spar-Modus, Hall ohne Faltung (js/hallnetz.js)
  // Raumakustik je Gebiet: [Halllänge s, Helligkeit 0–1, Hallanteil, Echoanteil, Echozeit s]
  const ACOUS = { cathedral: [3.6, 0.35, 0.34, 0, 0], spire: [3.2, 0.4, 0.3, 0, 0], crypt: [2.8, 0.25, 0.3, 0.06, 0.24], cave: [2.2, 0.3, 0.22, 0.2, 0.32], ice: [2.4, 0.65, 0.26, 0.16, 0.28],
    tower: [2.4, 0.4, 0.22, 0, 0], hall: [2.2, 0.4, 0.2, 0, 0], foyer: [2.0, 0.45, 0.18, 0, 0], gallery: [2.2, 0.5, 0.2, 0, 0], throne: [3.0, 0.35, 0.3, 0, 0], ballroom: [2.4, 0.55, 0.22, 0, 0],
    theater: [2.0, 0.45, 0.2, 0, 0], library: [1.3, 0.3, 0.12, 0, 0], hotel: [1.4, 0.4, 0.12, 0, 0], station: [2.6, 0.45, 0.22, 0.08, 0.36], passage: [2.0, 0.5, 0.18, 0, 0],
    werk: [1.8, 0.45, 0.16, 0.06, 0.2], lab: [1.6, 0.5, 0.14, 0, 0], expo: [2.6, 0.55, 0.22, 0, 0], vortex: [3.4, 0.7, 0.34, 0.12, 0.4], glass: [3.0, 0.75, 0.3, 0, 0], mirror: [2.6, 0.8, 0.26, 0.1, 0.22],
    kaleido: [2.8, 0.75, 0.28, 0.1, 0.3], courtyard: [0.8, 0.5, 0.05, 0, 0], forest: [0.6, 0.5, 0.03, 0, 0], bridge: [0.9, 0.55, 0.06, 0.05, 0.45], ship: [0.8, 0.5, 0.05, 0, 0] };
  function roomIR(len, bright) { // erzeugte Impulsantwort: gefiltertes Rauschen, exponentiell abklingend (gemerkt je Länge/Helligkeit)
    const key = len + ':' + bright; if (irCache[key]) return irCache[key];
    const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(2, n, ac.sampleRate), a = 0.06 + bright * 0.5;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0, e = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = lp * Math.pow(1 - i / n, 3) * (i < 300 ? i / 300 : 1); e += d[i] * d[i]; } const k = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) d[i] *= k; }
    return (irCache[key] = b);
  }
  function setAcoustics(theme) {
    if (!ac || !(conv.length || roomNet) || theme === acoustic) return; acoustic = theme;
    const A = ACOUS[theme] || [1.6, 0.45, 0.12, 0, 0], t = ac.currentTime, alt = () => swapRoom(roomIR(A[0], A[1]), A[2], true);
    echoWet.gain.setTargetAtTime(A[3], t, 0.3); echoFb.gain.setTargetAtTime(A[3] ? 0.32 : 0, t, 0.3); if (A[4]) echoD.delayTime.setTargetAtTime(A[4], t, 0.2);
    if (roomNet) { const K = typeof Klang !== 'undefined', P = K ? Klang.RAUM[theme] || Klang.STD : { dim: [16, 9, 24], rt: A[0], hi: A[1], spaet: 1.8, wet: A[2] }; roomNet.room(P, P.wet); roomWetV = P.wet; return; }
    // Raum aus dem Klangwerk (Worker, js/klang.js); ohne Worker der einfache Rauschhall wie früher
    if (typeof Klang === 'undefined') return alt();
    Klang.room(theme, (buf, wet) => { if (acoustic !== theme) return; if (buf) swapRoom(buf, wet, false); else alt(); });
  }
  // Raumwechsel ohne Abriss: zwei Hallräume im Wechsel – der neue übernimmt den Eingang, der alte klingt in Ruhe aus
  function swapRoom(buf, wet, norm) {
    const t = ac.currentTime, n = 1 - convCur;
    conv[n].normalize = norm; conv[n].buffer = buf; convOut[n].gain.cancelScheduledValues(t); convOut[n].gain.setValueAtTime(wet, t);
    convIn[n].gain.setTargetAtTime(1, t, 0.1); convIn[convCur].gain.setTargetAtTime(0, t, 0.1); convCur = n; roomWetV = wet;
  }
  let muted = false;
  const LIM_TRIM = 0.769; // der Begrenzer hebt leise Töne automatisch an, das hier nimmt es zurück
  const MUSIC_VOL = 0.28; // ≈ bisher gehörter Pegel: früher 0.82, aber ab der ersten Kick ungewollt × 0.3 (Sidechain rief duck(on) auf)
  let musicLevel = 1;
  const NOTE = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 };

  let tapDest = null, preAc = null;
  // Kontext und Klangkette vorab aufbauen (der Browser hält ihn bis zur ersten Nutzeraktion angehalten): kostet ~0,3 s –
  // im Ladebildschirm statt als Ruckler beim ersten Tastendruck. Bis init() bleibt ac leer, damit nichts vorher eingereiht wird.
  function prepare() { if (ac || preAc) return; setup(); preAc = ac; ac = null; }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    if (preAc) { ac = preAc; preAc = null; if (ac.state === 'suspended') ac.resume().catch(() => {}); } else setup();
    if (!ac) return;
    if (pending) { const p = pending; pending = null; play(p); }
  }
  function setup() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    output = ac.createGain(); output.gain.value = muted ? 0 : 1;
    // Begrenzer hinter dem Kompressor: fängt Spitzen (Explosion auf Donner auf Brüllen) ab; der Ausgleich nimmt seine automatische Anhebung zurück
    limiter = ac.createDynamicsCompressor(); limiter.threshold.value = -4; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.09;
    const trim = ac.createGain(); trim.gain.value = LIM_TRIM; comp.connect(limiter); limiter.connect(trim); trim.connect(output); output.connect(ac.destination);
    master = ac.createGain(); master.gain.value = 0.7; master.connect(comp);
    // SNES-artiger Hall: erzeugte Impulsantwort (dunkel, ~2 s), leise beigemischt
    const spar = typeof HallNetz !== 'undefined' && Speicher.on(), wet = ac.createGain(); wet.gain.value = 0.32; let rev = null, revOut = null;
    if (spar) { const h = HallNetz.make(ac, { rt: 2.8, hi: 0.8, tone: 0.18 }); rev = h.in; revOut = h.out; } else {
    rev = revOut = ac.createConvolver(); const len = Math.floor(ac.sampleRate * 2.1), ir = ac.createBuffer(2, len, ac.sampleRate);
    const ENV = new Float32Array(1026); for (let k = 0; k <= 1025; k++) ENV[k] = Math.pow(Math.max(0, 1 - k / 1024), 2.6); // Abklingkurve als Tabelle
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      let e = 0;
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.18; const u = i / len * 1024, k0 = u | 0; d[i] = lp * (ENV[k0] + (ENV[k0 + 1] - ENV[k0]) * (u - k0)) * (i < 400 ? i / 400 : 1); e += d[i] * d[i]; }
      const k = 1 / Math.sqrt(e || 1); // auf Energie 1 normieren
      for (let i = 0; i < len; i++) d[i] *= k;
    }
    rev.buffer = ir; }
    hallIn = ac.createGain(); hallIn.gain.value = 0.7; hallIn.connect(rev); revOut.connect(wet); wet.connect(comp); // Musik und Erzähler; Geräusche haben ihren eigenen Raum
    wetBus = ac.createGain(); wetBus.gain.value = muted ? 0 : MUSIC_VOL * musicLevel * 2.1; wetBus.connect(rev);
    duckBus = ac.createGain(); duckBus.connect(master); duckBus.connect(hallIn); // wird während der Sprachausgabe abgesenkt
    voiceBus = ac.createGain(); voiceBus.gain.value = 1.3; voiceBus.connect(master); voiceBus.connect(hallIn);
    // Pause: Musik klingt wie hinter einer Tür (Tiefpass, sonst ganz offen)
    muffleF = ac.createBiquadFilter(); muffleF.type = 'lowpass'; muffleF.frequency.value = openFreq(); muffleF.Q.value = 0.8; muffleF.connect(duckBus);
    songGain = ac.createGain(); songGain.connect(muffleF); // Lautheitsausgleich je Lied (SONG_GAIN)
    musicBus = ac.createGain(); musicBus.gain.value = MUSIC_VOL * musicLevel; musicBus.connect(songGain || muffleF);
    melBus = ac.createGain(); melBus.connect(musicBus);
    sfxBus = ac.createGain(); sfxDry = ac.createGain(); uiBus = ac.createGain(); ambBus = ac.createGain(); roomIn = ac.createGain(); roomIn.channelCount = 1; roomIn.channelCountMode = 'explicit'; // der Raum hört mono
    sfxDry.gain.value = uiBus.gain.value = roomIn.gain.value = 0.7 * sfxLevel; ambBus.gain.value = sfxLevel;
    sfxBus.connect(sfxDry); sfxBus.connect(roomIn); sfxDry.connect(master); uiBus.connect(master); ambBus.connect(master);
    // Raumakustik: die Effekte schicken zusätzlich in einen Raumhall (Länge und Helligkeit je Gebiet) und ein Echo (Höhlen, Eis)
    if (spar) { roomNet = HallNetz.make(ac, { room: true, wet: 0 }); roomIn.connect(roomNet.in); roomNet.out.connect(comp); }
    else for (let k = 0; k < 2; k++) { convIn[k] = ac.createGain(); convIn[k].gain.value = k ? 0 : 1; conv[k] = ac.createConvolver(); convOut[k] = ac.createGain(); convOut[k].gain.value = 0; roomIn.connect(convIn[k]); convIn[k].connect(conv[k]); conv[k].connect(convOut[k]); convOut[k].connect(comp); }
    echoD = ac.createDelay(1.0); echoD.delayTime.value = 0.3; echoFb = ac.createGain(); echoFb.gain.value = 0; echoLp = ac.createBiquadFilter(); echoLp.type = 'lowpass'; echoLp.frequency.value = 1800;
    echoWet = ac.createGain(); echoWet.gain.value = 0; roomIn.connect(echoD); echoD.connect(echoLp); echoLp.connect(echoFb); echoFb.connect(echoD); echoLp.connect(echoWet); echoWet.connect(comp);
    if (typeof Klang !== 'undefined') Klang.attach(ac);
    loadSamples();
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let lfsr = 1;
    for (let i = 0; i < d.length; i++) { // NES-artiges LFSR-Rauschen
      const bit = (lfsr ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (bit << 14);
      d[i] = (lfsr & 1) ? 0.8 : -0.8;
    }
    [0.125, 0.25, 0.5].forEach(duty => {
      const n = 48, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      pulseWaves[duty] = ac.createPeriodicWave(re, im);
    });
  }
  const ready = () => !!ac && ac.state === 'running';

  const freq = (name) => {
    const m = /^([a-g]#?)(-?\d)$/.exec(name);
    if (!m) return 0;
    const midi = (parseInt(m[2], 10) + 1) * 12 + NOTE[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  };

  function osc(type, duty) {
    const o = ac.createOscillator();
    if (type === 'pulse') o.setPeriodicWave(pulseWaves[duty || 0.5]); else o.type = type;
    return o;
  }

  // ---------------- SFX ----------------
  let outBus = null; // während sfx(name, x): Stereo-Panner der aktuellen Quelle
  let vary = 1;      // während sfx(name): Tonhöhe leicht verstellt (± 5 %), damit oft gehörte Geräusche nicht jedes Mal gleich klingen
  const VARY = new Set(['step_wood', 'step_metal', 'step_snow', 'step_soft', 'whip', 'hit', 'kill', 'candle', 'hurt', 'bossHit', 'explode', 'wall', 'splash', 'step', 'stepWet', 'klack', 'klack2', 'crumble', 'crash', 'shatter', 'clank',
    'flap', 'page', 'splat', 'slime', 'chomp', 'squeak', 'bat', 'throw', 'axe', 'whoosh', 'tink', 'zap', 'laser', 'djump', 'crack', 'boom', 'raven', 'crit', 'ghost', 'stone', 'cast', 'kegel', 'rollen', 'glass', 'steam', 'growl', 'panther', 'raunen', 'roar', 'hiss', 'schleier']);
  // Mindestabstand in Sekunden: Tierlaute überlagern sich nicht und nutzen sich nicht ab
  const PAUSE = { schleier: 0.8, growl: 1.4, panther: 2.4, raunen: 16, roar: 0.5, hiss: 0.14 };
  function tone(type, f0, f1, dur, vol, duty, t0) {
    if (!ac) return;
    const t = t0 || ac.currentTime;
    const o = osc(type, duty), g = ac.createGain();
    o.frequency.setValueAtTime(f0 * vary, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * vary), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(outBus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, fType, f0, f1, t0, bus) {
    if (!ac) return;
    const t = t0 || ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = fType || 'lowpass';
    f.frequency.setValueAtTime(f0 || 4000, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || outBus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const arp = (notes, step, type, vol, duty) => {
    if (!ac) return;
    const t = ac.currentTime;
    notes.forEach((n, i) => tone(type, freq(n), freq(n), step * 1.4, vol, duty, t + i * step));
  };

  const last = {};
  const SFX = {
    // Mahre: der Wisch steigt auf, verfängt sich im Traumfänger; Ruf, leere MP, Geisterhaut, Versteinerung; kritischer Treffer; Herzschlag bei wenig HP
    mahrRise: () => { tone('sine', 220, 660, 0.5, 0.1); tone('sine', 223, 668, 0.5, 0.07); noise(0.5, 0.06, 'bandpass', 500, 2600); },
    mahrCatch: () => { arp(['a5', 'c#6', 'e6', 'a6', 'c#7'], 0.055, 'triangle', 0.16); arp(['e5', 'a5', 'c#6'], 0.11, 'sine', 0.08); noise(0.35, 0.07, 'highpass', 7000); },
    cast: () => { tone('sine', 420, 1260, 0.16, 0.12); tone('pulse', 840, 1680, 0.1, 0.05, 0.125); noise(0.14, 0.1, 'highpass', 3000, 9000); },
    mpOut: () => { const t = ac.currentTime; tone('triangle', 196, 147, 0.07, 0.16, 0.5, t); tone('triangle', 147, 110, 0.09, 0.14, 0.5, t + 0.08); },
    ghost: () => { noise(0.22, 0.14, 'bandpass', 2600, 700); tone('sine', 1100, 520, 0.2, 0.07); },
    crit: () => { tone('square', 2400, 1700, 0.05, 0.1); tone('triangle', 3200, 2400, 0.12, 0.09); tone('triangle', 190, 55, 0.14, 0.34); noise(0.05, 0.2, 'highpass', 5000); },
    stone: () => { const t = ac.currentTime; noise(0.3, 0.26, 'lowpass', 900, 160); tone('triangle', 130, 48, 0.24, 0.26); noise(0.04, 0.2, 'bandpass', 2400, 1200, t + 0.06); },
    heartbeat: () => { const t = ac.currentTime; tone('sine', 110, 52, 0.12, 0.4, 0.5, t); tone('triangle', 70, 40, 0.1, 0.26, 0.5, t); tone('sine', 96, 46, 0.13, 0.26, 0.5, t + 0.18); },
    whip: () => { noise(0.16, 0.35, 'bandpass', 900, 5000); tone('pulse', 1400, 300, 0.08, 0.08, 0.125); },
    hit: () => tone('pulse', 600, 120, 0.09, 0.22, 0.5),
    kill: () => { noise(0.28, 0.4, 'lowpass', 3000, 200); tone('pulse', 300, 60, 0.2, 0.15, 0.25); },
    candle: () => { noise(0.12, 0.3, 'highpass', 2000, 6000); tone('pulse', 900, 1800, 0.06, 0.1, 0.25); },
    iceFlame: () => {
      tone('triangle', 440, 440, 0.13, 0.16);
      tone('sine', 1328, 1320, 0.055, 0.07);
    },
    iceCadence: () => {
      const t = ac.currentTime;
      tone('triangle', 880, 880, 0.22, 0.18);
      tone('sine', 2648, 2640, 0.065, 0.07);
      tone('sine', 1319, 1319, 0.24, 0.12, null, t + 0.09);
    },
    heart: () => {
      const t = ac.currentTime;
      tone('triangle', 392, 494, 0.095, 0.21, null, t);
      tone('sine', 587, 659, 0.21, 0.19, null, t + 0.075);
    },
    item: () => {
      const t = ac.currentTime;
      tone('triangle', 587, 587, 0.15, 0.18, null, t);
      tone('triangle', 880, 880, 0.17, 0.15, null, t + 0.07);
      tone('sine', 1175, 1175, 0.28, 0.13, null, t + 0.16);
    },
    bigItem: () => {
      const t = ac.currentTime;
      SFX.item();
      tone('triangle', 440, 440, 0.35, 0.12, null, t + 0.16);
      tone('sine', 1760, 1760, 0.42, 0.12, null, t + 0.30);
    },
    money: () => {
      const t = ac.currentTime;
      noise(0.022, 0.10, 'bandpass', 2900, 1900, t);
      tone('sine', 1490, 1480, 0.12, 0.16, null, t);
      tone('sine', 2350, 2320, 0.085, 0.10, null, t + 0.032);
    },
    throw: () => { tone('pulse', 300, 900, 0.08, 0.12, 0.25); noise(0.06, 0.15, 'highpass', 3000); },
    axe: () => tone('triangle', 200, 600, 0.15, 0.3),
    hurt: () => { tone('pulse', 500, 80, 0.3, 0.25, 0.5); noise(0.15, 0.2, 'lowpass', 1500, 300); },
    die: () => { if (!ac) return; const t = ac.currentTime; ['a4', 'f4', 'd4', 'a3', 'f3', 'd3'].forEach((n, i) => tone('pulse', freq(n), freq(n) * 0.97, 0.22, 0.2, 0.5, t + i * 0.16)); },
    bossHit: () => { noise(0.12, 0.35, 'bandpass', 1200, 400); tone('pulse', 220, 90, 0.12, 0.2, 0.25); },
    explode: () => { noise(0.6, 0.5, 'lowpass', 2500, 80); tone('triangle', 120, 30, 0.5, 0.35); },
    wall: () => { noise(0.35, 0.45, 'lowpass', 1800, 150); tone('triangle', 160, 50, 0.25, 0.3); },
    splash: () => noise(0.4, 0.3, 'bandpass', 2500, 500),
    fire: () => { tone('pulse', 180, 600, 0.12, 0.12, 0.125); noise(0.12, 0.15, 'highpass', 1500); },
    pause: () => arp(['e6', 'c6', 'e6', 'c6'], 0.05, 'pulse', 0.12, 0.5),
    select: () => tone('pulse', 880, 880, 0.06, 0.15, 0.25),
    oneUp: () => arp(['e5', 'g5', 'e6', 'c6', 'd6', 'g6'], 0.07, 'pulse', 0.16, 0.25),
    tick: () => tone('pulse', 1760, 1760, 0.03, 0.07, 0.125),
    holy: () => { noise(0.25, 0.35, 'highpass', 4000, 1500); noise(0.6, 0.15, 'bandpass', 800, 300); },
    flameTick: () => noise(0.08, 0.08, 'bandpass', 900, 400),
    door: () => { tone('triangle', 90, 60, 0.6, 0.4); noise(0.6, 0.2, 'lowpass', 600, 100); },
    thunder: () => { noise(1.6, 0.45, 'lowpass', 900, 40); tone('triangle', 70, 30, 1.2, 0.25); },
    rosary: () => { arp(['c6', 'g6', 'c7', 'g6', 'c7'], 0.06, 'pulse', 0.15, 0.125); noise(0.8, 0.3, 'highpass', 6000, 2000); },
    orb: () => arp(['a4', 'c#5', 'e5', 'a5', 'c#6', 'e6', 'a6'], 0.06, 'pulse', 0.15, 0.5),
    teleport: () => tone('pulse', 200, 1600, 0.35, 0.12, 0.125),
    rise: () => noise(0.4, 0.15, 'lowpass', 400, 1200),
    stinger: () => { // Orchesterschlag beim Boss-Auftritt: Blechakkord in d-Moll, Pauke, Beckenschlag
      if (!ac) return; const t = ac.currentTime;
      [73.4, 110, 146.8, 174.6, 220, 293.7].forEach((f, i) => { tone('sawtooth', f, f * 0.992, 1.7, 0.1 - i * 0.011, 0, t); tone('pulse', f * 1.003, f, 1.1, 0.04, 0.25, t); });
      tone('triangle', 62, 36, 1.3, 0.5, 0, t); tone('triangle', 62, 40, 0.8, 0.34, 0, t + 0.2); noise(0.45, 0.32, 'lowpass', 420, 70, t); noise(1.9, 0.16, 'highpass', 4200, 8200, t);
    },
    eagle: () => { tone('pulse', 2400, 1300, 0.28, 0.07, 0.125); tone('pulse', 1800, 1100, 0.22, 0.05, 0.25); }, // Adlerschrei
    squeak: () => { if (!ac) return; const t = ac.currentTime; tone('pulse', 1400, 2300, 0.09, 0.07, 0.25, t); tone('pulse', 2300, 1500, 0.1, 0.06, 0.25, t + 0.1); }, // Gummihuhn
    bat: () => tone('pulse', 2400, 1800, 0.05, 0.05, 0.125),
    roar: () => { noise(1.4, 0.4, 'lowpass', 760, 90); tone('triangle', 120, 46, 1.2, 0.34); tone('triangle', 78, 38, 1.3, 0.36); },
    beat: () => { if (!ac) return; const t = ac.currentTime; tone('triangle', 75, 38, 0.14, 0.6, 0, t); tone('triangle', 70, 36, 0.12, 0.45, 0, t + 0.19); },
    bell: () => { // Kirchenglocke: unharmonische Teiltöne mit langem Ausklang
      if (!ac) return;
      const t = ac.currentTime, f = 98;
      [[1, 0.3, 4.5], [2.0, 0.16, 3.2], [2.76, 0.12, 2.6], [4.07, 0.08, 1.8], [5.4, 0.05, 1.2], [0.5, 0.14, 5]].forEach(([m, v, d]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f * m, t);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d);
        o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + 0.05);
      });
    },
    boom: () => { noise(2.2, 0.6, 'lowpass', 500, 35); tone('triangle', 70, 28, 1.8, 0.5); tone('pulse', 55, 30, 0.9, 0.12, 0.5); },
    crack: () => { noise(0.05, 0.42, 'highpass', 3500); tone('square', 2600, 900, 0.025, 0.07); },
    watch: () => { arp(['c6', 'g5', 'c6', 'g5', 'c6'], 0.08, 'pulse', 0.12, 0.125); tone('triangle', 1760, 1720, 0.9, 0.1); },
    creak: () => { tone('sawtooth', 74, 56, 0.55, 0.05); noise(0.45, 0.05, 'bandpass', 420, 240); },
    cuckoo: () => { if (!ac) return; const t = ac.currentTime; tone('triangle', 784, 780, 0.2, 0.34, 0, t); tone('pulse', 1568, 1560, 0.16, 0.05, 0.25, t); tone('triangle', 659, 655, 0.34, 0.34, 0, t + 0.24); tone('pulse', 1318, 1310, 0.28, 0.05, 0.25, t + 0.24); }, // Kuckucksruf (große Terz abwärts)
    rooster: () => { if (!ac) return; const t = ac.currentTime, n = (f0, f1, d, at) => { tone('pulse', f0, f1, d, 0.1, 0.25, t + at); tone('triangle', f0 * 2, f1 * 2, d, 0.04, 0, t + at); }; n(640, 820, 0.08, 0); n(760, 940, 0.08, 0.11); n(900, 1100, 0.09, 0.22); n(1080, 1380, 0.14, 0.35); n(1380, 820, 0.36, 0.5); noise(0.16, 0.04, 'bandpass', 2600, 1400); }, // Kikeriki (Kirchturmhahn)
    cog: () => { noise(0.03, 0.1, 'highpass', 3200); tone('pulse', 1900, 1750, 0.025, 0.045, 0.125); },
    latch: () => { tone('pulse', 1800, 2600, 0.06, 0.12, 0.125); noise(0.08, 0.2, 'highpass', 5000); },
    ringCatch: () => {
      noise(0.025, 0.20, 'bandpass', 2400, 1200);
      tone('triangle', 676, 659, 0.125, 0.16);
      tone('sine', 1690, 1675, 0.17, 0.085);
    },
    ringRelease: () => {
      const t = ac.currentTime;
      tone('triangle', 570, 245, 0.085, 0.17);
      noise(0.12, 0.20, 'bandpass', 3500, 820, t + 0.012);
    },
    whoosh: () => noise(0.22, 0.28, 'bandpass', 600, 3000),
    hiss: () => { noise(0.5, 0.13, 'bandpass', 3000, 2000); noise(0.35, 0.08, 'bandpass', 800, 460); }, // Dampf zischt (Automatenwerk)
    neigh: () => { // Geisterpferd wiehert: zitternd auf und ab, Atemrauschen, Schnauben am Ende (im Hall)
      const t = ac.currentTime, seq = [620, 1180, 1460, 1320, 1420, 1240, 1300, 1060, 1120, 820, 700, 520];
      seq.forEach((f, i) => tone('pulse', f, f * (i % 2 ? 0.88 : 1.1), 0.075, 0.07, 0.25, t + i * 0.055));
      noise(0.8, 0.12, 'bandpass', 2000, 600); noise(0.25, 0.14, 'lowpass', 700, 200, t + 0.72); tone('sawtooth', 180, 90, 0.3, 0.05, 0, t + 0.72);
    },
    neighBig: () => { // Urschrei des Amtsschimmels (ElevenLabs-Probe; sonst Synth): langes, sich überschlagendes Wiehern, dazu Brustdröhnen – die Wände wackeln
      const t = ac.currentTime;
      if (!sample('neighBig', 1.15)) {
        const seq = [520, 760, 1080, 1420, 1680, 1560, 1700, 1520, 1640, 1440, 1540, 1320, 1400, 1180, 1240, 1020, 1080, 860, 900, 700, 560];
        seq.forEach((f, i) => { const d = i < 4 ? 0.11 : 0.07, at = t + (i < 4 ? i * 0.1 : 0.4 + (i - 4) * 0.062); tone('sawtooth', f, f * (i % 2 ? 0.9 : 1.08), d + 0.02, 0.06, 0, at); tone('pulse', f * 1.005, f * (i % 2 ? 0.88 : 1.1), d, 0.05, 0.25, at); });
        noise(1.6, 0.16, 'bandpass', 2400, 900); noise(0.35, 0.18, 'lowpass', 800, 180, t + 1.5); tone('sawtooth', 160, 80, 0.35, 0.06, 0, t + 1.5);
      }
      tone('triangle', 64, 34, 1.6, 0.5); noise(1.4, 0.32, 'lowpass', 380, 50); noise(0.9, 0.1, 'bandpass', 900, 300, t + 0.2); // Dröhnen, Regale klappern
    },
    neighAmt: () => { if (!sample('neighBig', 0.62, 0, 1.14)) SFX.neigh(); }, // Amtsschimmel im Kampf: dieselbe Probe, kürzer und heller
    howl: () => { // Reißwolf heult: Motor dreht hoch und kippt in ein Wolfsheulen, darunter knirschen die Schneidwalzen
      const t = ac.currentTime;
      if (!sample('howl', 1.0)) {
        tone('sawtooth', 90, 420, 0.7, 0.12, 0, t); tone('square', 180, 840, 0.7, 0.04, 0, t);              // Motor dreht hoch
        [[560, 760, 0.5], [760, 900, 0.6], [900, 640, 0.9], [640, 420, 0.6]].forEach(([a, b, d], i) => { const at = t + 0.55 + [0, 0.5, 1.1, 2.0][i]; tone('triangle', a, b, d, 0.16, 0, at); tone('sine', a * 2, b * 2, d, 0.04, 0, at); }); // Heulen
        noise(2.4, 0.12, 'bandpass', 1800, 900, t + 0.2); noise(0.6, 0.2, 'highpass', 3000, 6000, t);       // Walzen, Papier
      }
      tone('triangle', 58, 36, 1.8, 0.4); noise(1.6, 0.24, 'lowpass', 300, 60);
    },
    shred: () => { if (!sample('shred', 0.8)) { const t = ac.currentTime; tone('sawtooth', 120, 150, 0.45, 0.06, 0, t); noise(0.45, 0.3, 'bandpass', 2600, 1400, t); noise(0.3, 0.2, 'highpass', 5000, 3000, t + 0.1); } }, // Aktenvernichter frisst Papier
    neighFar: () => { const t = ac.currentTime; [900, 1250, 1150, 1200, 950, 700].forEach((f, i) => tone('triangle', f, f * 0.9, 0.08, 0.035, 0, t + i * 0.06)); noise(0.6, 0.04, 'bandpass', 1400, 600); },
    hooves: () => { const t = ac.currentTime; [0, 0.08, 0.19, 0.26].forEach(d => { noise(0.08, 0.24, 'lowpass', 520, 120, t + d); tone('triangle', 92, 52, 0.09, 0.22, 0, t + d); }); }, // Galopp, Viertakt
    hoovesFar: () => { const t = ac.currentTime; [0, 0.08, 0.19, 0.26].forEach(d => noise(0.07, 0.07, 'lowpass', 320, 100, t + d)); },
    djump: () => { tone('pulse', 420, 1250, 0.11, 0.11, 0.25); noise(0.12, 0.12, 'highpass', 3500, 7000); },
    ready: () => arp(['e6', 'a6', 'e7'], 0.04, 'pulse', 0.12, 0.125),
    tell: () => { tone('triangle', 1320, 1760, 0.1, 0.07); tone('sine', 660, 880, 0.14, 0.05); }, // Boss holt aus: heller, kurzer Warnton
    crash: () => { arp(['a4', 'e5', 'a5', 'c#6', 'e6', 'a6', 'c#7'], 0.035, 'pulse', 0.16, 0.5); noise(0.9, 0.4, 'highpass', 5000, 800); tone('triangle', 220, 55, 0.7, 0.4); },
    schleier: () => { noise(0.3, 0.05, 'bandpass', 1400, 4200); tone('sine', 1047, 1568, 0.26, 0.035); }, // Lichtschleier vor einer Kammer teilt sich
    warp: () => { const t = ac.currentTime; noise(0.95, 0.15, 'bandpass', 260, 3000); tone('sine', 130, 520, 0.95, 0.15); [523, 784, 1047].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, null, t + 0.8 + i * 0.06)); }, // Reise durch den Wirbel
    checkpoint: () => {
      const t = ac.currentTime;
      // Zwei Glockenschläge; die längere Antwort schließt auf der offenen Quinte.
      tone('sine', 440, 440, 0.42, 0.22, null, t);
      tone('sine', 1178, 1167, 0.16, 0.075, null, t);
      tone('sine', 294, 294, 0.75, 0.23, null, t + 0.26);
      tone('triangle', 440, 440, 0.52, 0.12, null, t + 0.26);
      tone('sine', 792, 785, 0.22, 0.065, null, t + 0.26);
    },
    chest: () => { tone('triangle', 140, 90, 0.2, 0.3); arp(['c6', 'e6', 'g6', 'c7'], 0.05, 'pulse', 0.13, 0.25); },
    travelChest: () => {
      const t = ac.currentTime;
      noise(0.038, 0.24, 'bandpass', 2600, 1300, t); // Schnalle löst sich
      tone('triangle', 185, 115, 0.13, 0.16, null, t + 0.035);
      noise(0.12, 0.15, 'bandpass', 910, 440, t + 0.055);
      tone('sine', 126, 76, 0.11, 0.24, null, t + 0.18); // Holzdeckel am Anschlag
    },
    gildedChest: () => {
      const t = ac.currentTime;
      noise(0.045, 0.22, 'highpass', 2900, 1000, t);
      tone('triangle', 165, 110, 0.17, 0.21, null, t + 0.035);
      tone('sine', 587, 582, 0.35, 0.17, null, t + 0.10);
      tone('sine', 1517, 1493, 0.16, 0.09, null, t + 0.10); // Messingoberton
      tone('sine', 880, 875, 0.35, 0.13, null, t + 0.22);
    },
    heartChest: () => {
      const t = ac.currentTime;
      noise(0.04, 0.16, 'bandpass', 1600, 800, t);
      tone('sine', 129, 74, 0.16, 0.22, null, t + 0.035);
      tone('sine', 144, 83, 0.19, 0.24, null, t + 0.19); // Doppelpuls unter der Quinte
      tone('triangle', 392, 392, 0.34, 0.14, null, t + 0.19);
      tone('sine', 587, 587, 0.48, 0.15, null, t + 0.30);
    },
    crumble: () => noise(0.25, 0.25, 'lowpass', 1200, 200),
    raven: () => { tone('pulse', 900, 500, 0.12, 0.08, 0.125); noise(0.1, 0.1, 'bandpass', 2000, 900); },
    go: () => { arp(['g5', 'c6', 'e6', 'g6', 'c7'], 0.035, 'pulse', 0.16, 0.25); noise(0.35, 0.22, 'highpass', 6000, 2500); tone('triangle', 130, 260, 0.3, 0.35); },
    announce: () => { if (!ac) return; const t = ac.currentTime; ['c5', 'e5', 'g5', 'c6'].forEach(n => tone('pulse', freq(n), freq(n), 0.32, 0.07, 0.25, t)); tone('pulse', freq('c6'), freq('c6') * 1.01, 0.4, 0.09, 0.125, t + 0.09); noise(0.2, 0.18, 'highpass', 5000, 2000); },
    cert: () => { // Urkunde: Stempel aufs Papier, dann ein kleiner Tusch (ta-ta TAA ta TAAA) mit Oktave darunter
      if (!ac) return; const t = ac.currentTime;
      tone('triangle', 110, 40, 0.3, 0.5, 0.5, t); noise(0.25, 0.4, 'lowpass', 2000, 120, t);
      [['g5', 0.14], ['g5', 0.08], ['c6', 0.32], ['e6', 0.12], ['g6', 0.5]].reduce((d, [n, len]) => {
        const f = freq(n); tone('pulse', f, f, len * 0.95, 0.12, 0.25, t + 0.16 + d); tone('pulse', f / 2, f / 2, len * 0.9, 0.06, 0.5, t + 0.16 + d); return d + len;
      }, 0);
    },
    ding: () => { if (!ac) return; const t = ac.currentTime; tone('triangle', 1318.5, 1318.5, 0.45, 0.1, 0.5, t); tone('triangle', 1046.5, 1046.5, 0.7, 0.09, 0.5, t + 0.16); }, // Paternoster: Stockwerk (Fahrstuhlmusik verlangt das)
    stamp: () => { tone('triangle', 110, 40, 0.35, 0.55); noise(0.3, 0.45, 'lowpass', 2200, 120); arp(['c6', 'g6', 'c7'], 0.05, 'pulse', 0.13, 0.125); },
    step: () => { noise(0.045, 0.07, 'lowpass', 1100, 250); tone('triangle', 120, 70, 0.04, 0.05); },
    step_wood: () => { tone('triangle', 175, 95, 0.06, 0.08); noise(0.035, 0.04, 'bandpass', 900, 500); },   // Dielen
    step_metal: () => { tone('triangle', 1250, 900, 0.05, 0.022); tone('triangle', 420, 300, 0.04, 0.04); noise(0.03, 0.035, 'highpass', 2600, 2000); }, // Gitterrost und Blech
    step_snow: () => { noise(0.085, 0.075, 'bandpass', 2400, 1200); noise(0.05, 0.03, 'highpass', 4200, 3000); }, // knirschender Schnee
    step_soft: () => { noise(0.06, 0.06, 'lowpass', 520, 180); tone('sine', 90, 60, 0.05, 0.035); },          // Moos und Erde
    chain: () => { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 4; i++) { noise(0.03, 0.1, 'bandpass', 3400 - i * 200, 2200, t + i * 0.05); tone('square', 1900 - i * 120, 1500, 0.02, 0.025, null, t + i * 0.05); } }, // Kettenrasseln
    spin: () => noise(0.09, 0.07, 'bandpass', 1400, 2600), // wirbelndes Wurfkreuz
    glug: () => { tone('sine', 380, 190, 0.09, 0.22); noise(0.06, 0.08, 'lowpass', 700, 300); }, // Pflanze trinkt
    burp: () => { tone('sawtooth', 96, 62, 0.42, 0.34); tone('square', 120, 74, 0.38, 0.12); noise(0.36, 0.22, 'lowpass', 500, 160); }, // ... und rülpst
    snore: () => { tone('sawtooth', 72, 54, 0.62, 0.16); noise(0.6, 0.12, 'lowpass', 320, 120); }, // Walross Waldemar schnarcht (js/walross.js)
    clap: () => { noise(0.06, 0.4, 'bandpass', 1800, 900); noise(0.05, 0.26, 'bandpass', 2400, 1200, ac.currentTime + 0.03); }, // nasser Flossenklatscher
    trompete: () => { arp(['a4', 'd5', 'f#5', 'a5', 'd6'], 0.085, 'pulse', 0.09, 0.25); noise(0.5, 0.05, 'bandpass', 1800, 2400); }, // Mariachi-Trompete: Ständchen (js/kapelle.js)
    laugh: () => { arp(['a5', 'f5', 'a5', 'f5', 'd5'], 0.07, 'square', 0.06, 0.1); noise(0.38, 0.07, 'bandpass', 1500, 900); }, // Totengräber Theobald kichert (js/totengraeber.js)
    sneeze: () => { noise(0.26, 0.12, 'bandpass', 900, 1700); noise(0.32, 0.46, 'highpass', 2800, 5200, ac.currentTime + 0.3); tone('square', 320, 110, 0.22, 0.08); }, // Ha… TSCHI!
    chomp: () => { noise(0.07, 0.4, 'bandpass', 1500, 500); tone('square', 240, 70, 0.09, 0.16); tone('triangle', 120, 50, 0.12, 0.2); }, // Fangblatt schnappt zu
    growl: () => { noise(0.6, 0.16, 'lowpass', 420, 130); tone('triangle', 74, 48, 0.6, 0.24); }, // tiefes Knurren
    panther: () => { noise(0.34, 0.1, 'bandpass', 1100, 560); tone('triangle', 82, 56, 0.3, 0.12); }, // Jaguar holt Luft
    raunen: () => { noise(0.9, 0.05, 'bandpass', 520, 760); }, // hinter dem Ahnenbild atmet jemand
    shatter: () => { noise(0.5, 0.45, 'highpass', 5000, 1800); arp(['e7', 'c7', 'g6', 'e7', 'b6', 'g7'], 0.03, 'pulse', 0.06, 0.125); tone('triangle', 180, 60, 0.3, 0.3); }, // Kristall zerspringt
    clank: () => { tone('square', 340, 300, 0.07, 0.1); tone('square', 520, 470, 0.05, 0.07); noise(0.12, 0.2, 'bandpass', 2600, 1600); }, // Rüstung scheppert
    flap: () => { noise(0.07, 0.14, 'bandpass', 1300, 700); noise(0.05, 0.1, 'bandpass', 1700, 900, ac.currentTime + 0.08); }, // Buchdeckel schlagen
    page: () => noise(0.16, 0.09, 'highpass', 2600, 6000), // Papier raschelt
    shutter: () => {
      const t = ac.currentTime;
      noise(0.026, 0.20, 'bandpass', 2800, 1050, t);
      tone('triangle', 310, 110, 0.034, 0.15, null, t);
      noise(0.043, 0.16, 'highpass', 3400, 1450, t + 0.064);
    },
    klack: () => { tone('triangle', 320, 120, 0.07, 0.3); noise(0.05, 0.22, 'bandpass', 1300, 500); }, // Holzhuf setzt auf
    phone: () => { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) tone('square', i % 2 ? 1240 : 1480, i % 2 ? 1220 : 1460, 0.035, 0.045, 0.5, t + i * 0.042); noise(0.68, 0.035, 'bandpass', 2900, 2700, t); }, // Wählscheibentelefon: zwei Glocken, schnell im Wechsel
    klack2: () => { tone('triangle', 520, 260, 0.04, 0.18); noise(0.05, 0.16, 'bandpass', 2400, 900); noise(0.08, 0.05, 'highpass', 4000); }, // Leitz-Ordner klackt an seinen Platz
    tome: () => { tone('sine', 196, 98, 0.5, 0.14); tone('triangle', 392, 370, 0.4, 0.06); arp(['e6', 'g6', 'a#6', 'e7'], 0.05, 'pulse', 0.04, 0.125); }, // Zauberbuch schlägt auf
    slime: () => { noise(0.4, 0.18, 'lowpass', 600, 150); tone('sine', 140, 60, 0.4, 0.12); }, // Schleimkokon gluckert
    splat: () => { noise(0.3, 0.35, 'bandpass', 900, 200); tone('sine', 220, 50, 0.25, 0.18); }, // Kokon platzt
    laser: () => { tone('sawtooth', 1900, 260, 0.55, 0.09); tone('square', 960, 140, 0.55, 0.05, 0.25); noise(0.55, 0.12, 'bandpass', 3200, 700); }, // Augenlaser des Golems
    charge: () => { tone('triangle', 160, 1300, 0.7, 0.08); tone('sine', 80, 640, 0.7, 0.06); noise(0.7, 0.05, 'highpass', 5000); }, // Laser lädt auf
    tink: () => { tone('square', 2600, 2100, 0.05, 0.07); tone('pulse', 3400, 3000, 0.07, 0.05, 0.125); noise(0.05, 0.12, 'highpass', 6000); }, // abgeprallt
    zap: () => { noise(0.18, 0.3, 'highpass', 4200, 1800); tone('sawtooth', 120, 90, 0.16, 0.08); tone('square', 2400, 600, 0.06, 0.05); }, // Lichtbogen knistert
    stepWet: () => { noise(0.07, 0.06, 'bandpass', 2600, 900); noise(0.04, 0.05, 'lowpass', 900, 250); },
    chug: () => { noise(0.09, 0.14, 'lowpass', 900, 160); tone('triangle', 82, 52, 0.08, 0.1); }, // Dampfrad: Tschuff der Maschine
    horn: () => { tone('square', 330, 300, 0.26, 0.07, 0.5); tone('square', 249, 230, 0.26, 0.05, 0.5); noise(0.2, 0.04, 'bandpass', 1200, 900); }, // Ballhupe: Tröööt
    // Würze (js/wuerze.js)
    kegel: () => { tone('triangle', 640, 250, 0.07, 0.3); tone('square', 1040, 760, 0.03, 0.06); noise(0.05, 0.28, 'bandpass', 2200, 900); }, // Kegel klackt, Gegner prallt auf Gegner
    rollen: () => { noise(0.2, 0.1, 'lowpass', 260, 160); tone('sine', 64, 50, 0.16, 0.12); },                                                  // Steinkugel rollt
    glass: () => { [2093, 3136, 4186].forEach((f, i) => tone('sine', f, f * 0.998, 0.5 - i * 0.1, 0.07, 0, ac.currentTime + i * 0.03)); noise(0.08, 0.1, 'highpass', 6000, 3000); }, // Spiegel klingt an
    rip: () => { const t = ac.currentTime; for (let i = 0; i < 9; i++) noise(0.07, 0.16 + i * 0.012, 'bandpass', 1500 + i * 220, 900 + i * 160, t + i * 0.045); noise(0.5, 0.16, 'lowpass', 900, 240, t + 0.4); }, // Vorhang reißt
    steam: () => { noise(1.5, 0.3, 'highpass', 2600, 4800); noise(1.1, 0.2, 'bandpass', 700, 420); tone('triangle', 92, 60, 0.5, 0.18); },      // Dampf schießt aus dem Gitter
    psst: () => { const t = ac.currentTime; noise(0.03, 0.3, 'bandpass', 900, 500, t); noise(0.85, 0.26, 'bandpass', 6200, 5200, t + 0.05); noise(0.05, 0.3, 'highpass', 4200, 2400, t + 0.92); }, // „PSSST!“
  };
  // Studio-Geräusche (ElevenLabs Sound Effects) als Proben: beim Start geladen; solange eine fehlt, spielt die Synth-Fassung
  const SAMP = { neighBig: 'voice/neigh_big.mp3' }, sbuf = {};
  function loadSamples() {
    for (const [k, f] of Object.entries(SAMP)) if (!(k in sbuf)) {
      sbuf[k] = null;
      fetch(f + '?v=' + (window.BUILD || 1)).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => { if (b) ac.decodeAudioData(b, d => { sbuf[k] = d; }, () => {}); }).catch(() => {});
    }
  }
  function sample(k, vol, t, rate) { // true = gespielt
    const b = sbuf[k]; if (!b) return false;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; if (rate) s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(outBus || sfxBus); s.start(t || 0);
    return true;
  }
  // x (optional): Weltposition der Quelle → Stereo-Position relativ zur Bildmitte
  let floor = ''; // Untergrund des Raums: Schritte klingen auf Holz, Metall, Schnee und Moos anders
  // Eingang für ein Geräusch mit Ort: Richtung, und außerhalb des Bildes leiser und dumpfer. Der Raumanteil wird VOR der Richtung
  // abgegriffen und fällt langsamer ab (Regel aus der Audiorective-Anleitung): nah klingt trocken, fern klingt hallig
  function place(x) {
    if (typeof x !== 'number' || !ac.createStereoPanner || typeof W === 'undefined' || !W.cam) return sfxBus;
    const half = View.w / 2, d = (x - W.cam.x - half) / half, far = Math.max(0, Math.abs(d) - 1.1), inp = ac.createGain(), pan = ac.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, d / 1.1)) * 0.8; pan.connect(sfxDry);
    if (far > 0) {
      const lp = ac.createBiquadFilter(), g = ac.createGain(), s = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = Math.max(900, 15000 * Math.pow(2, -1.6 * far));
      g.gain.value = 1 / (1 + 1.8 * Math.pow(far * 1.1, 1.3)); s.gain.value = 1 / (1 + 0.6 * far); inp.connect(lp); lp.connect(g); g.connect(pan); lp.connect(s); s.connect(roomIn);
    } else { inp.connect(pan); inp.connect(roomIn); }
    return inp;
  }
  const UI = new Set(['select', 'pause']); // Menügeräusche: trocken, ohne Raum
  function sfx(name, x, rate) { // rate: Tonhöhe der Quelle (große Gegner tiefer)
    if (name === 'step' && floor) name = 'step_' + floor;
    if (!ac) return;
    const K = typeof Klang !== 'undefined' ? Klang : null, alt = K ? K.classic(name) : name, hd = !!K && K.has(name);
    if (!hd && !SFX[alt]) return;
    const now = ac.currentTime;
    if (last[name] && now - last[name] < (PAUSE[name] || 0.035)) return;
    last[name] = now;
    const dst = UI.has(name) ? uiBus : place(x);
    vary = (VARY.has(alt) ? 0.95 + Math.random() * 0.1 : 1) * (rate || 1);
    if (hd && K.play(name, dst, vary)) { vary = 1; return; } // gerechnete Probe (js/klang.js); fehlt sie noch, spielt die Synth-Fassung
    if (SFX[alt]) { outBus = dst; try { SFX[alt](); } finally { outBus = null; } }
    vary = 1;
  }

  // ---------------- Musik ----------------
  const rep = (s, n) => Array(n).fill(s).join(' ');
  const arp4 = (a, b, c, len = 1, times = 4) => rep(`${a}:${len} ${b}:${len} ${c}:${len} ${b}:${len}`, times);
  const oct = (lo, hi, n = 4) => rep(`${lo}:2 ${hi}:2`, n);
  const gallop = (lo, hi) => `${lo}:2 ${hi}:1 ${hi}:1 ${lo}:2 ${hi}:1 ${hi}:1 ${lo}:2 ${hi}:1 ${hi}:1 ${lo}:1 ${hi}:1 ${lo}:1 ${hi}:1`;
  const drive = (lo, hi) => rep(`${lo}:1 ${lo}:1 ${hi}:1 ${lo}:1`, 4);
  const ROCKX = 'x:1 h:1 h:1 h:1 s:1 h:1 h:1 k:1 k:1 h:1 k:1 h:1 s:1 h:1 o:1 h:1';
  const FILL = 'k:1 h:1 s:1 h:1 k:1 h:1 s:1 h:1 t:1 h:1 u:1 h:1 k:1 t:1 u:1 h:1';
  // Treibender Four-on-the-floor-Beat: Kick auf jedem Viertel, Snare 2+4, offene Hats auf den Offbeats
  const FOUR = 'k:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 h:1 -:1 s:1 -:1 h:1 -:1';
  const FOURX = 'x:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 h:1 -:1 s:1 -:1 h:1 -:1';
  const FILLS = 'k:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 h:1 -:1 s:1 -:1 t:1 u:1';
  const FILLB = 'k:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 t:1 u:1 s:1 -:1 s:1 -:1';
  // Im zweiten Durchgang tritt eine Terzstimme zur Melodie, die Kick geht in den Galopp über.
  let lastBars = null; // Takte der zuletzt gebauten Melodie (für die zweite Stimme in harmonyP2)
  const contrastLead = (chords, m, bars) => { lastBars = bars; return bars.join(' ') + ' ' + bars.join(' '); };
  // Alle Antworten füllen genau einen 4/4-Takt. Der Burgruf ist punktiert, die Krypta antwortet
  // nach einer Pause und im Bergfried steigt die Stimme in drei Stufen gegen die Hauptmelodie.
  const castleReply = (root, third, fifth, i) => i % 2
    ? `-:2 ${fifth}:3 ${third}:1 ${root}:4 -:2 ${third}:4`
    : `${root}:3 ${third}:1 ${fifth}:4 -:4 ${third}:3 ${root}:1`;
  const cryptReply = (root, third, fifth, i) => i % 2
    ? `-:4 ${fifth}:4 ${third}:6 ${root}:2`
    : `${root}:6 -:2 ${third}:3 -:1 ${fifth}:4`;
  const spireReply = (root, third, fifth, i) => i % 2
    ? `${fifth}:4 -:2 ${third}:2 ${root}:6 -:2`
    : `-:2 ${root}:2 ${third}:3 ${fifth}:1 ${third}:2 ${fifth}:6`;
  const thirdBelow = (tok, scale) => {
    const [n, len] = tok.split(':'), m = /^([a-g]#?)(\d)$/.exec(n);
    if (!m) return tok;
    const v = NN.indexOf(m[1]) + 12 * +m[2], pc = (x) => NN[((x % 12) + 12) % 12], inS = (x) => scale.includes(pc(x));
    const d = inS(v) ? (inS(v - 3) ? 3 : 4) : (inS(v - 4) ? 4 : 3), h = v - d;
    return pc(h) + Math.floor(h / 12) + ':' + len;
  };
  const harmonyP2 = (list, m, scale, reply) => list.map((c, i) => reply(...m[c], i)).join(' ') + ' ' + lastBars.map(bar => bar.split(' ').map(t => thirdBelow(t, scale)).join(' ')).join(' ');
  const section = () => rep([FOURX, FOUR, FOUR, FILLS, FOUR, FOUR, FOUR, FILLB].join(' '), 2);
  // B-Teil: galoppierende Kick (kein Dauerfeuer), Tom-Fill und Riser vor dem Loop
  const DK = 'k:1 -:1 h:1 k:1 s:1 -:1 h:1 -:1 k:1 k:1 h:1 -:1 s:1 -:1 h:1 -:1';
  const DKX = 'x:1 -:1 h:1 k:1 s:1 -:1 h:1 -:1 k:1 k:1 h:1 -:1 s:1 -:1 h:1 -:1';
  const FILLR = 'k:1 -:1 h:1 -:1 s:1 -:1 t:1 u:1 s:1 s:1 t:1 t:1 u:1 u:1 s:1 s:1';
  const sectionB = () => [DKX, DK, DK, FILLS, DK, DK, DK, FILLB, DKX, DK, DK, FILLS, DK, DK, DK, FILLR].join(' ');
  // 3er-Arpeggio gegen den 4er-Takt: verschiebt sich ständig und treibt nach vorn
  const arp3 = (a, b, c) => Array.from({ length: 16 }, (_, i) => [a, b, c][i % 3] + ':1').join(' ');
  const chordArps = (list, m) => list.map(c => arp3(...m[c])).join(' ');
  const arp3f = (a, b, c) => Array.from({ length: 32 }, (_, i) => [a, b, c][i % 3] + ':0.5').join(' '); // 32tel
  const chordArps2 = (list, m) => list.map(c => arp3(...m[c])).join(' ') + ' ' + list.map(c => arp3f(...m[c])).join(' ');
  const chordPad = (list, m) => rep(list.map(c => m[c].join('+') + ':16').join(' '), 2); // Streicher-Fläche
  const chordBass = (list, m, fn) => rep(list.map(c => fn(...m[c])).join(' '), 2);

  // Stage 1 – Burgsturm (d-Moll, 168 BPM)
  const S1 = { Dm: ['d4', 'f4', 'a4'], Bb: ['a#3', 'd4', 'f4'], C: ['c4', 'e4', 'g4'], A: ['a3', 'c#4', 'e4'], Gm: ['g3', 'a#3', 'd4'] };
  const S1B = { Dm: ['d2', 'd3'], Bb: ['a#1', 'a#2'], C: ['c2', 'c3'], A: ['a1', 'a2'], Gm: ['g1', 'g2'] };
  const S1C = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'A', 'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'];
  // Stage 2 – Katakomben-Ritt (a-Moll, 152 BPM)
  const S2 = { Am: ['a3', 'c4', 'e4'], F: ['f3', 'a3', 'c4'], G: ['g3', 'b3', 'd4'], E: ['e3', 'g#3', 'b3'], Dm: ['d4', 'f4', 'a4'] };
  const S2B = { Am: ['a1', 'a2'], F: ['f1', 'f2'], G: ['g1', 'g2'], E: ['e1', 'e2'], Dm: ['d2', 'd3'] };
  const S2C = ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'E', 'E', 'Dm', 'Dm', 'Am', 'Am', 'F', 'G', 'E', 'E'];
  // Schiff – Seemannslied (d-Moll, 6/8): Akkorde pro Takt
  const SEA = { Dm: ['d4', 'f4', 'a4'], C: ['c4', 'e4', 'g4'], A: ['a3', 'c#4', 'e4'], F: ['f3', 'a3', 'c4'], Bb: ['a#3', 'd4', 'f4'] };
  const SEA_B = { Dm: ['d2', 'a2'], C: ['c2', 'g2'], A: ['a1', 'e2'], F: ['f1', 'c2'], Bb: ['a#1', 'f2'] };
  const SEA_C = ['Dm', 'Dm', 'C', 'C', 'Dm', 'Dm', 'A', 'A', 'F', 'C', 'Dm', 'Bb', 'A', 'Dm', 'A', 'Dm'];
  // Stage 3 – Bergfried (e-Moll, 176 BPM)
  const S3 = { Em: ['e4', 'g4', 'b4'], C: ['c4', 'e4', 'g4'], D: ['d4', 'f#4', 'a4'], B: ['b3', 'd#4', 'f#4'], Am: ['a3', 'c4', 'e4'] };
  const S3B = { Em: ['e2', 'e3'], C: ['c2', 'c3'], D: ['d2', 'd3'], B: ['b1', 'b2'], Am: ['a1', 'a2'] };
  const S3C = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'B', 'B', 'Am', 'Am', 'Em', 'Em', 'C', 'D', 'B', 'B'];

  // Sonnenkathedrale – Sonnenaufgang über der Kathedrale (D-Dur, 168 BPM): Akkorde, Bass, Orgel-Lagen; der B-Teil steht einen
  // Ganzton höher (tp), die Brücke in E-Dur endet auf A-Dur und führt zurück an den Anfang
  const NN = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
  const TRACKS = ['p1', 'p2', 'tri', 'dr', 'pad', 'org', 'fl', 'hrp', 'str', 'brs', 'tmp', 'glk']; // die letzten sechs: Orchesterstimmen des Arrangeurs
  const tp = (str, k) => str.replace(/([a-g]#?)(\d)/g, (m, n, o) => { const v = NN.indexOf(n) + 12 * +o + k; return NN[((v % 12) + 12) % 12] + Math.floor(v / 12); });
  const SD = { D: ['d4', 'f#4', 'a4'], A: ['c#4', 'e4', 'a4'], Bm: ['b3', 'd4', 'f#4'], 'F#m': ['c#4', 'f#4', 'a4'], G: ['b3', 'd4', 'g4'], Em: ['e4', 'g4', 'b4'] };
  const SD_B = { D: ['d2', 'd3'], A: ['a1', 'a2'], Bm: ['b1', 'b2'], 'F#m': ['f#1', 'f#2'], G: ['g1', 'g2'], Em: ['e2', 'e3'] };
  const SD_O = { D: 'd3+a3+d4+f#4', A: 'a2+e3+a3+c#4', Bm: 'b2+f#3+b3+d4', 'F#m': 'f#2+c#3+f#3+a3', G: 'g2+d3+g3+b3', Em: 'e3+b3+e4+g4' };
  const SD_I = ['D', 'A', 'Bm', 'G'];
  const SD_C = ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'A', 'D', 'A', 'Bm', 'F#m', 'G', 'A', 'D', 'D'];
  const SBR = { 'C#m': ['c#4', 'e4', 'g#4'], A: ['c#4', 'e4', 'a4'], E: ['e4', 'g#4', 'b4'], B: ['d#4', 'f#4', 'b4'] };
  const SBR_B = { 'C#m': ['c#2', 'c#3'], A: ['a1', 'a2'], E: ['e2', 'e3'], B: ['b1', 'b2'] };
  const SBR_O = { 'C#m': 'c#3+g#3+c#4+e4', A: 'a2+e3+a3+c#4', E: 'e3+b3+e4+g#4', B: 'b2+f#3+b3+d#4' };
  const SBR_C = ['C#m', 'A', 'E', 'B', 'C#m', 'A', 'B', 'A'];
  const SUN_A = ['f#5:4 a5:4 d6:6 c#6:2', 'c#6:4 b5:2 a5:2 e5:8', 'd5:2 f#5:2 b5:4 d6:4 c#6:2 b5:2', 'a5:6 f#5:2 c#5:8',
    'b5:4 d6:4 g6:6 f#6:2', 'f#6:4 e6:2 d6:2 a5:8', 'g5:2 b5:2 e6:4 g6:4 f#6:2 e6:2', 'e6:4 c#6:2 a5:2 e5:4 a5:4',
    'f#5:4 a5:4 d6:4 f#6:4', 'e6:6 c#6:2 a5:4 c#6:4', 'd6:4 f#6:4 b6:6 a6:2', 'a6:4 f#6:2 e6:2 c#6:8',
    'd6:2 e6:2 g6:4 b6:4 a6:2 g6:2', 'a6:6 g6:2 e6:4 c#6:4', 'd6:12 c#6:2 e6:2', 'd6:8 -:4 a5:2 d6:2'].join(' ');
  const HALF = 'k:4 h:2 h:2 s:4 h:2 h:2', HALFG = 'g:1 -:3 h:2 h:2 s:4 h:2 h:2'; // Halftime für die Brücke


  // Krakenkampf – Seemannslied als Bosslied (d-Moll, 6/8, 12 Schritte pro Takt): Galopp im Bass, Tritonus-Schatten
  const KR = { Dm: ['d4', 'f4', 'a4'], Bb: ['a#3', 'd4', 'f4'], A: ['a3', 'c#4', 'e4'], Gm: ['g3', 'a#3', 'd4'], C: ['c4', 'e4', 'g4'] };
  const KR_B = { Dm: ['d2', 'd3'], Bb: ['a#1', 'a#2'], A: ['a1', 'a2'], Gm: ['g1', 'g2'], C: ['c2', 'c3'] };
  const KR_C = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'Gm', 'A', 'A'];
  // Glasturm – Orgel-Toccata (e-Moll): rauschende 16tel, Choralmelodie, Pedalbass, Pauken
  const CH = { Em: ['e4', 'g4', 'b4'], Am: ['a3', 'c4', 'e4'], B: ['b3', 'd#4', 'f#4'], C: ['c4', 'e4', 'g4'], G: ['g3', 'b3', 'd4'], D: ['d4', 'f#4', 'a4'] };
  const CH_B = { Em: 'e2', Am: 'a1', B: 'b1', C: 'c2', G: 'g1', D: 'd2' };
  const CH_C = ['Em', 'Em', 'Am', 'B', 'Em', 'C', 'Am', 'B', 'G', 'D', 'Em', 'C', 'Am', 'B', 'Em', 'B'];
  // Wintergarten – Höllenwalzer (d-Moll, 3/4, 12 Schritte pro Takt): die Spieluhr-Melodie über galoppierendem Oktavbass
  // und 16tel-Arpeggien, Snare auf „pah-pah"; im B-Teil 32tel, pumpender Bass und Doppel-Kick, Riser zurück zum Anfang
  const EX = { Dm: ['d4', 'f4', 'a4'], A: ['c#4', 'e4', 'a4'], Gm: ['d4', 'g4', 'a#4'], Bb: ['d4', 'f4', 'a#4'], C: ['e4', 'g4', 'c5'], F: ['c4', 'f4', 'a4'], E: ['e4', 'g#4', 'b4'] };
  const EX_B = { Dm: ['d2', 'd3'], A: ['a1', 'a2'], Gm: ['g1', 'g2'], Bb: ['a#1', 'a#2'], C: ['c2', 'c3'], F: ['f1', 'f2'], E: ['e2', 'e3'] };
  const EX_C = ['Dm', 'Dm', 'A', 'A', 'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'A', 'Dm', 'Gm', 'A', 'Dm', 'F', 'F', 'C', 'C', 'Bb', 'Bb', 'F', 'A', 'Dm', 'Dm', 'Gm', 'Gm', 'E', 'E', 'A', 'A'];
  // Bibliothek & Uhrturm – Cembalo-Toccata als Totentanz (a-Moll, 172 BPM): rauschende Cembalo-16tel, Oktavbass, Four-on-the-floor
  const LB = { Am: ['a3', 'c4', 'e4'], E: ['g#3', 'b3', 'e4'], Dm: ['d4', 'f4', 'a4'], G: ['g3', 'b3', 'd4'], C: ['c4', 'e4', 'g4'], F: ['f3', 'a3', 'c4'] };
  const LB_B = { Am: ['a1', 'a2'], E: ['e2', 'e3'], Dm: ['d2', 'd3'], G: ['g1', 'g2'], C: ['c2', 'c3'], F: ['f1', 'f2'] };
  const LB_C = ['Am', 'E', 'Am', 'G', 'F', 'C', 'Dm', 'E', 'Am', 'Dm', 'G', 'C', 'F', 'Dm', 'E', 'E'];
  // Pauken auf der Eins und ein Paukenwirbel als Fill (Glasturm)
  const PFOUR = 'p:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 h:1 -:1 s:1 -:1 h:1 -:1';
  const FILLP = 'k:1 -:1 h:1 -:1 s:1 -:1 h:1 -:1 p:1 -:1 p:1 -:1 p:1 p:1 p:1 p:1';
  const toccata = (a, b, c) => { const up = (n) => n.replace(/\d/, d => +d + 1); return `${a}:1 ${b}:1 ${c}:1 ${b}:1 ${a}:1 ${b}:1 ${c}:1 ${up(a)}:1 ${c}:1 ${up(a)}:1 ${up(b)}:1 ${up(a)}:1 ${c}:1 ${b}:1 ${a}:1 ${b}:1`; };

  // Graf – Bosslied (d-Moll): Akkorde, Pedalgrundtöne, Orgel-Lagen
  const CT = { Dm: ['d4', 'f4', 'a4'], Bb: ['a#3', 'd4', 'f4'], Gm: ['g3', 'a#3', 'd4'], A: ['a3', 'c#4', 'e4'], F: ['f3', 'a3', 'c4'], C: ['c4', 'e4', 'g4'], Cdim: ['c#4', 'e4', 'g4'] };
  const CT_B = { Dm: 'd2', Bb: 'a#1', Gm: 'g1', A: 'a1', F: 'f1', C: 'c2', Cdim: 'c#2' };
  const CT_O = { Dm: 'd3+a3+d4+f4', Bb: 'a#2+f3+a#3+d4', Gm: 'g2+d3+g3+a#3', A: 'a2+e3+a3+c#4', F: 'f2+c3+f3+a3', C: 'c3+g3+c4+e4', Cdim: 'c#3+g3+a#3+e4' };
  const CT_C = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Cdim', 'A', 'Dm', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'A'];
  const CT_C2 = ['Dm', 'Gm', 'Bb', 'A', 'Dm', 'Gm', 'A', 'A'];
  const GFOUR = 'g:1 -:1 h:1 -:1 s:1 -:1 h:1 k:1 k:1 -:1 h:1 -:1 s:1 -:1 h:1 -:1'; // Gong auf der Eins
  const DKD = 'k:1 d:1 s:1 d:1 k:1 d:1 s:1 d:1 k:1 d:1 s:1 d:1 k:1 d:1 s:1 d:1'; // Doppel-Kick unter Snare-Achteln
  const GDKD = 'g:1' + DKD.slice(3), BDKD = 'b:1' + DKD.slice(3); // mit Gong bzw. Glocke auf der Eins

  // Hotel Krat: ruhiger Walzer in d-Moll wie aus einer Spieluhr (Hommage an die Lobby aus „Lies of P“) – kein Schlagzeug,
  // nur Melodie, „pah-pah“ auf Schlag 2 und 3, Bass auf der Eins, Streicherfläche. A-Teil d-Moll, B-Teil F-Dur
  const HW_C = ['Dm', 'A7', 'Dm', 'Bb', 'Gm', 'Dm', 'E7', 'A7', 'Dm', 'A7', 'Dm', 'D7', 'Gm', 'Dm', 'A7', 'Dm',
    'F', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm', 'C', 'F', 'C', 'Dm', 'A7', 'Bb', 'Gm', 'A7', 'Dm'];
  const HW = { Dm: ['d4', 'f4', 'a4'], A7: ['c#4', 'e4', 'g4'], Bb: ['a#3', 'd4', 'f4'], Gm: ['g3', 'a#3', 'd4'], E7: ['g#3', 'b3', 'd4'], D7: ['f#3', 'a3', 'c4'], F: ['f3', 'a3', 'c4'], C: ['e3', 'g3', 'c4'], Am: ['e3', 'a3', 'c4'] };
  const HW_B = { Dm: 'd2', A7: 'a1', Bb: 'a#1', Gm: 'g1', E7: 'e2', D7: 'd2', F: 'f2', C: 'c2', Am: 'a1' };
  const HW_P1 = ['a5:6 f5:2 e5:2 d5:2', 'c#5:8 e5:4', 'd5:6 e5:2 f5:2 g5:2', 'a5:8 g5:4', 'g5:6 a#5:2 a5:2 g5:2', 'f5:8 a5:4', 'g#5:4 b5:4 d6:4', 'c#6:8 -:4',
    'd6:6 c6:2 a#5:2 a5:2', 'g5:6 f5:2 e5:2 c#5:2', 'd5:4 f5:4 a5:4', 'c6:8 a5:4', 'a#5:6 a5:2 g5:2 f5:2', 'f5:4 e5:4 d5:4', 'e5:6 c#5:2 e5:2 g5:2', 'd5:12',
    'c6:6 a5:2 f5:2 a5:2', 'g5:8 e5:4', 'f5:6 a5:2 d6:2 c6:2', 'c6:8 e5:4', 'd6:6 c6:2 a#5:2 a5:2', 'a5:8 f5:4', 'g5:4 a#5:4 d6:4', 'c6:8 -:4',
    'f6:6 e6:2 d6:2 c6:2', 'e6:6 d6:2 c6:2 g5:2', 'd6:4 a5:4 f5:4', 'e6:8 c#6:4', 'd6:6 c6:2 a#5:2 a5:2', 'g5:6 a#5:2 a5:2 g5:2', 'a5:4 c#6:4 e6:4', 'd6:12'];

  // Versuchsstrecke – Dampfgalopp (D-Dur, 200 BPM): ein Galopp der Belle Époque für das Dampfrad – hüpfende Tonrepetitionen über
  // Umpa-Bass, A-Teil D-Dur, B-Teil G-Dur über h-Moll und fis-Moll zurück, am Ende 32tel-Arpeggien und ein Lauf zurück zum Anfang
  const MO = { D: ['d4', 'f#4', 'a4'], A: ['c#4', 'e4', 'a4'], G: ['b3', 'd4', 'g4'], Bm: ['b3', 'd4', 'f#4'], 'F#m': ['c#4', 'f#4', 'a4'], E: ['e4', 'g#4', 'b4'], A7: ['c#4', 'e4', 'g4'] };
  const MO_B = { D: ['d2', 'a2'], A: ['a1', 'e2'], G: ['g1', 'd2'], Bm: ['b1', 'f#2'], 'F#m': ['f#1', 'c#2'], E: ['e2', 'b2'], A7: ['a1', 'e2'] };
  const MO_C = ['D', 'D', 'A', 'A', 'D', 'D', 'G', 'A', 'D', 'D', 'A', 'A', 'G', 'A', 'D', 'D', 'G', 'G', 'D', 'D', 'G', 'G', 'A', 'A', 'Bm', 'Bm', 'F#m', 'F#m', 'G', 'E', 'A', 'A7'];
  const MO_L = ['a5:1 -:1 a5:1 -:1 a5:2 f#5:2 d5:2 f#5:2 a5:2 d6:2', 'f#6:4 e6:2 d6:2 a5:4 -:4', 'g5:1 -:1 g5:1 -:1 g5:2 e5:2 c#5:2 e5:2 a5:2 c#6:2', 'e6:4 d6:2 c#6:2 a5:4 -:4',
    'a5:1 -:1 a5:1 -:1 a5:2 f#5:2 d5:2 f#5:2 a5:2 d6:2', 'f#6:2 g6:2 a6:2 f#6:2 d6:4 -:4', 'g6:2 f#6:2 e6:2 d6:2 b5:2 d6:2 g6:4', 'f#6:2 e6:2 d6:2 c#6:2 e6:8',
    'd6:1 c#6:1 d6:1 e6:1 f#6:2 d6:2 a5:2 d6:2 f#6:2 a6:2', 'a6:4 f#6:2 d6:2 a5:8', 'c#6:1 b5:1 c#6:1 d6:1 e6:2 c#6:2 a5:2 c#6:2 e6:2 g6:2', 'g6:4 e6:2 c#6:2 a5:8',
    'b5:2 d6:2 g6:2 b6:2 a6:2 g6:2 f#6:2 e6:2', 'e6:2 f#6:2 g6:2 e6:2 c#6:2 e6:2 a6:4', 'f#6:2 a6:2 d7:4 a6:2 f#6:2 d6:4', 'd6:2 a5:2 f#5:2 a5:2 d5:4 -:4',
    'd5:2 g5:2 b5:2 d6:6 b5:2 g5:2', 'a5:2 b5:2 c6:2 b5:2 a5:4 g5:4', 'f#5:2 a5:2 d6:2 f#6:6 d6:2 a5:2', 'g5:2 a5:2 b5:2 a5:2 f#5:4 d5:4',
    'd5:2 g5:2 b5:2 d6:6 e6:2 f#6:2', 'g6:4 f#6:2 e6:2 d6:4 b5:4', 'c#6:2 e6:2 a6:6 g6:2 f#6:2 e6:2', 'e6:2 d6:2 c#6:2 b5:2 a5:4 -:4',
    'b5:1 -:1 b5:1 -:1 b5:2 d6:2 f#6:2 d6:2 b5:2 d6:2', 'f#6:4 e6:2 d6:2 b5:8', 'a5:1 -:1 a5:1 -:1 a5:2 c#6:2 f#6:2 c#6:2 a5:2 c#6:2', 'f#6:4 e6:2 c#6:2 a5:8',
    'g5:2 b5:2 d6:2 g6:2 b6:4 a6:2 g6:2', 'g#6:2 f#6:2 e6:2 b5:2 e6:4 g#6:4', 'a6:2 g6:2 f#6:2 e6:2 d6:2 c#6:2 b5:2 a5:2', 'c#6:1 d6:1 e6:1 f#6:1 g6:1 a6:1 b6:1 c#7:1 a6:8'];

  // Fundbüro und Rohrpostamt – Amtsstuben-Walzer (G-Dur, 3/4, 150 BPM, 12 Schritte pro Takt): schläfrig-feierliche Melodie über
  // „Bumm-pah-pah“, dazu eine Schreibmaschine (klappernde Tasten); alle vier Takte läutet die Zeilenglocke, dann ratscht der Wagen zurück
  // Amtsmarsch (Amtsschimmel): Marsch in g-Moll – punktierte Melodie, Umtata (Bass auf den Vierteln, Nachschläge der Begleitung),
  // Trommelwirbel jeden vierten Takt, am Ende jeder Hälfte Tom-Wirbel und die Schalterglocke
  const AM = { Gm: ['g3', 'a#3', 'd4'], D7: ['f#3', 'a3', 'c4'], Cm: ['g3', 'c4', 'd#4'], Eb: ['g3', 'a#3', 'd#4'], Bb: ['f3', 'a#3', 'd4'], D: ['f#3', 'a3', 'd4'], Ad: ['a3', 'c4', 'd#4'] };
  const AM_B = { Gm: ['g2', 'd2'], D7: ['d2', 'a1'], Cm: ['c2', 'g1'], Eb: ['d#2', 'a#1'], Bb: ['a#1', 'f2'], D: ['d2', 'a1'], Ad: ['a1', 'd#2'] };
  const AM_C = ['Gm', 'Gm', 'D7', 'D7', 'Gm', 'Cm', 'D7', 'Gm', 'Eb', 'Bb', 'Cm', 'D', 'Eb', 'Bb', 'Ad', 'D7'];
  const AM_L = [
    'g5:3 g5:1 a#5:3 a#5:1 d6:4 a#5:4', 'g6:6 f6:2 d#6:2 d6:2 c6:2 a#5:2', 'a5:3 a5:1 c6:3 c6:1 f#6:4 a6:4', 'd6:8 -:2 d5:2 e5:2 f#5:2',
    'g5:3 g5:1 a#5:3 a#5:1 d6:4 g6:4', 'd#6:3 d6:1 c6:3 a#5:1 c6:4 g5:4', 'f#5:2 g5:2 a5:2 c6:2 a5:2 f#5:2 d5:4', 'g5:6 -:2 d5:2 d5:1 d5:1 g4:4',
    'g5:3 a#5:1 d#6:4 d#6:3 d6:1 c6:4', 'd6:3 c6:1 a#5:4 f5:4 a#5:4', 'c6:3 d6:1 d#6:4 g6:4 d#6:4', 'f#6:6 e6:2 d6:2 c6:2 a5:4',
    'g6:3 f6:1 d#6:3 d6:1 d#6:4 a#5:4', 'f6:3 d#6:1 d6:3 c6:1 d6:4 a#5:4', 'c6:2 d#6:2 a6:4 g6:2 f#6:2 d#6:2 c6:2', 'd6:4 c6:2 a5:2 f#5:4 d5:4',
  ];
  const AM_DR = ['k:2 h:2 s:2 h:2 k:2 h:2 s:1 s:1 h:2', 'k:2 r:2 s:2 r:2 k:2 r:2 s:1 s:1 s:1 s:1', 'x:2 h:2 s:2 h:2 k:2 h:2 s:1 s:1 h:2', 'k:2 s:1 s:1 t:2 t:2 u:2 u:2 b:4'];
  // Fahrstuhlmusik (Paternoster, Kantine): Bossa nova in F-Dur – Gitarre als Pulswelle im Bossa-Rhythmus, Bass Grundton/Quinte,
  // Rim-Clicks im Clave-Muster, Schellen auf Achteln; die Melodie so verbindlich wie ein Formular
  const FS = { F: ['f3', 'a3', 'c4', 'e4'], Gm: ['g3', 'a#3', 'd4', 'f4'], C7: ['g3', 'a#3', 'c4', 'e4'], Am: ['g3', 'a3', 'c4', 'e4'], D7: ['f#3', 'a3', 'c4', 'd4'], Bb: ['f3', 'a3', 'a#3', 'd4'], Bbm: ['f3', 'g3', 'a#3', 'c#4'] };
  const FS_B = { F: ['f2', 'c2'], Gm: ['g2', 'd2'], C7: ['c2', 'g1'], Am: ['a1', 'e2'], D7: ['d2', 'a1'], Bb: ['a#1', 'f2'], Bbm: ['a#1', 'f2'] };
  const FS_C = ['F', 'F', 'Gm', 'C7', 'Am', 'D7', 'Gm', 'C7', 'Bb', 'Bbm', 'Am', 'D7', 'Gm', 'C7', 'F', 'C7'];
  const FS_L = [
    'c5:3 a4:3 g4:2 a4:6 -:2', 'c5:3 a4:3 g4:2 a4:2 c5:2 e5:4', 'd5:3 a#4:3 a4:2 a#4:6 -:2', 'd5:3 a#4:3 a4:2 a#4:2 d5:2 g5:4',
    'e5:3 c5:3 b4:2 c5:6 -:2', 'f#5:3 d5:3 c5:2 a4:4 c5:4', 'a#4:2 d5:2 f5:4 e5:2 d5:2 c5:4', 'g4:4 a4:2 a#4:2 c5:8',
    'd5:3 f5:3 a5:2 a5:6 -:2', 'c#5:3 f5:3 g5:2 f5:6 -:2', 'e5:3 c5:3 a4:2 g5:4 e5:4', 'f#5:2 a5:2 c6:4 a5:2 f#5:2 d5:4',
    'f5:3 d5:3 a#4:2 a4:4 g4:4', 'e4:2 g4:2 a#4:2 c5:2 e5:4 g5:4', 'a5:6 g5:2 f5:8', '-:4 c5:2 d5:2 e5:2 g5:2 a#5:4',
  ];
  const FS_DR = ['z:2 h:1 c:1 h:2 c:2 z:2 h:1 c:1 h:2 h:2', 'z:2 h:2 c:2 h:2 z:2 c:2 h:2 c:2'];

  // Reißwolf (Bosskammer im Aktenkeller): treibender Industrial-Galopp in e-Moll, 168 BPM – Bass im Galopp, Akkorde in Achteln,
  // die Hi-Hat-Lücken füllt das Ratschen des Schneidwerks (r), alle acht Takte ein Tom-Wirbel mit Crash
  const RWC = { Em: ['e3', 'g3', 'b3'], C: ['e3', 'g3', 'c4'], D: ['f#3', 'a3', 'd4'], Am: ['e3', 'a3', 'c4'], B7: ['d#3', 'f#3', 'a3'] };
  const RWB = { Em: 'e2', C: 'c2', D: 'd2', Am: 'a1', B7: 'b1' };
  const RW_C = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B7', 'C', 'D', 'Em', 'Em', 'Am', 'B7', 'Em', 'B7'];
  const RW_L = [
    'e5:2 e5:1 e5:1 g5:2 e5:2 b5:3 a5:1 g5:2 f#5:2', 'e5:2 e5:1 e5:1 g5:2 b5:2 e6:4 d6:2 b5:2', 'c6:3 b5:1 a5:2 g5:2 e5:4 g5:2 a5:2', 'f#5:3 g5:1 a5:2 d6:2 c6:2 b5:2 a5:2 f#5:2',
    'e5:2 e5:1 e5:1 g5:2 e5:2 b5:3 a5:1 g5:2 f#5:2', 'g5:2 a5:2 b5:2 e6:2 d6:2 b5:2 g5:2 e5:2', 'a5:3 c6:1 e6:4 d6:2 c6:2 b5:2 a5:2', 'b5:4 a5:2 g5:2 f#5:4 d#5:4',
    'e6:3 d6:1 c6:2 g5:2 e5:2 g5:2 c6:4', 'f#6:3 e6:1 d6:2 a5:2 f#5:2 a5:2 d6:4', 'g6:4 f#6:2 e6:2 b5:4 g5:4', 'e6:2 d6:2 b5:2 g5:2 e5:4 -:4',
    'a5:2 a5:1 a5:1 c6:2 e6:2 a6:4 g6:2 e6:2', 'f#6:2 f#6:1 f#6:1 d#6:2 b5:2 a5:4 f#5:4', 'e5:2 g5:2 b5:2 e6:2 g6:4 e6:4', 'd#6:4 b5:4 f#5:4 b4:4',
  ];
  // Dienstweg (Schreibtischtäter, Chefetage): Endgegner des Behördentrakts in d-Moll, 176 BPM. Das Stempelmotiv (drei kurze
  // Schläge auf einem Ton) eröffnet die Phrasen, darunter Oktavbass im Achtelpuls, Schreibmaschinenklicks (y, ohne Kick) und
  // ein Ratschen (r) als Kurbel am Taktende; am Ende jeder Hälfte Röhrenglocke und Becken
  const DW = { Dm: ['d3', 'f3', 'a3'], Bb: ['d3', 'f3', 'a#3'], C: ['e3', 'g3', 'c4'], A7: ['c#3', 'e3', 'g3'], Gm: ['d3', 'g3', 'a#3'], Eb: ['d#3', 'g3', 'a#3'], F: ['f3', 'a3', 'c4'] };
  const DWB = { Dm: 'd2', Bb: 'a#1', C: 'c2', A7: 'a1', Gm: 'g1', Eb: 'd#2', F: 'f2' };
  const DW_C = ['Dm', 'Dm', 'Bb', 'A7', 'Dm', 'Dm', 'Gm', 'A7', 'Bb', 'C', 'F', 'Dm', 'Gm', 'Eb', 'A7', 'A7'];
  const DW_L = [
    'd5:2 d5:1 d5:1 f5:2 d5:2 a5:3 g5:1 f5:2 e5:2', 'd5:2 d5:1 d5:1 f5:2 a5:2 d6:4 c6:2 a5:2', 'a#5:3 a5:1 g5:2 f5:2 d5:4 f5:2 g5:2', 'e5:3 f5:1 g5:2 c#6:2 a5:4 e5:4',
    'd5:2 d5:1 d5:1 f5:2 d5:2 a5:3 g5:1 f5:2 e5:2', 'f5:2 g5:2 a5:2 d6:2 c6:2 a5:2 f5:2 d5:2', 'g5:3 a#5:1 d6:4 c6:2 a#5:2 a5:2 g5:2', 'a5:4 g5:2 f5:2 e5:4 c#5:4',
    'd6:3 c6:1 a#5:2 f5:2 d5:2 f5:2 a#5:4', 'e6:3 d6:1 c6:2 g5:2 e5:2 g5:2 c6:4', 'f6:4 e6:2 c6:2 a5:4 f5:4', 'd6:2 c6:2 a5:2 f5:2 d5:4 -:4',
    'g5:2 g5:1 g5:1 a#5:2 d6:2 g6:4 f6:2 d6:2', 'd#6:2 d#6:1 d#6:1 d6:2 a#5:2 g5:4 d#5:4', 'c#6:2 e6:2 a6:4 g6:2 e6:2 c#6:4', 'a5:4 e5:4 c#5:4 a4:4',
  ];
  const DW_DR = ['k:1 y:1 h:1 y:1 s:1 h:1 k:1 y:1 k:1 h:1 y:1 h:1 s:1 y:1 r:1 h:1', 'k:1 s:1 k:1 s:1 t:1 t:1 u:1 u:1 k:1 s:1 s:1 s:1 b:2 x:2'];
  const up8 = (n) => n.replace(/\d$/, (d) => String(+d + 1)); // eine Oktave höher
  // Warteschleife (Telefon des Schreibtischtäters): blecherne Wartemusik in C-Dur, 100 BPM – Melodie im Telefonklang, Bossa-Begleitung
  const WS = { C: ['e3', 'g3', 'c4'], Am: ['e3', 'a3', 'c4'], F: ['f3', 'a3', 'c4'], G: ['d3', 'g3', 'b3'], Dm: ['d3', 'f3', 'a3'] };
  const WSB = { C: 'c2', Am: 'a1', F: 'f2', G: 'g1', Dm: 'd2' };
  const WS_C = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'];
  const WS_L = ['e5:4 g5:2 c6:4 b5:2 a5:2 g5:2', 'a5:6 c6:2 e5:8', 'f5:4 a5:2 c6:4 a5:2 g5:2 f5:2', 'g5:6 a5:1 g5:1 d5:8', 'e5:4 g5:2 c6:4 d6:2 e6:2 c6:2', 'a5:6 g5:2 e5:8', 'd5:2 e5:2 f5:2 a5:2 d6:4 c6:2 a5:2', 'g5:4 b5:4 d6:4 -:4'];
  const WS_DR = 'd:2 h:2 c:2 h:2 d:2 c:2 h:2 c:2';
  // Sternwarte (Planetarium): verträumt in E-Dur mit lydischer Färbung (Ais), 92 BPM – Celesta-artige Melodie hoch oben mit langem
  // Echo, Harfen-Arpeggien, langsamer Bass, weiches Schlagzeug (Doppel-Kick, Rim, offene Becken), Röhrenglocke alle acht Takte
  const SW = { E: ['e3', 'g#3', 'b3'], Al: ['e3', 'a#3', 'c#4'], Cm: ['c#3', 'e3', 'g#3'], A: ['e3', 'a3', 'c#4'], B: ['d#3', 'f#3', 'b3'], Gm: ['d#3', 'g#3', 'b3'], Fm: ['c#3', 'f#3', 'a3'] };
  const SWB = { E: 'e2', Al: 'e2', Cm: 'c#2', A: 'a1', B: 'b1', Gm: 'g#1', Fm: 'f#1' };
  const SW_C = ['E', 'Al', 'E', 'Al', 'Cm', 'Cm', 'A', 'B', 'E', 'Gm', 'Cm', 'Fm', 'A', 'B', 'E', 'B'];
  const SW_L = [
    'b5:4 g#5:2 e5:2 b5:4 c#6:4', 'a#5:6 g#5:2 e5:8', 'b5:4 g#5:2 e5:2 f#5:2 g#5:2 b5:4', 'a#5:4 c#6:4 b5:8',
    'c#6:4 b5:2 g#5:2 e5:4 g#5:4', 'c#6:2 e6:2 g#6:4 e6:4 c#6:4', 'a5:4 c#6:2 e6:2 a6:4 e6:4', 'f#6:4 d#6:4 b5:4 f#5:4',
    'e6:6 d#6:2 b5:4 g#5:4', 'g#5:4 b5:2 d#6:2 g#6:8', 'e6:4 c#6:2 g#5:2 e5:4 g#5:4', 'f#5:4 a5:2 c#6:2 f#6:8',
    'e6:2 c#6:2 a5:2 e5:2 a5:4 c#6:4', 'd#6:4 f#6:4 b6:4 a6:2 f#6:2', 'g#6:8 e6:4 b5:4', 'd#6:4 b5:4 f#5:4 -:4',
  ];
  // Sternbild (Bosskampf in der Sternkuppel): fis-Moll, 160 BPM – drängende Melodie, Sechzehntel-Arpeggien, Oktavbass im Galopp,
  // Pfeifenorgel statt Flächenklang, Becken und Tomwirbel am Ende jeder Hälfte
  const SB = { Fm: ['f#3', 'a3', 'c#4'], D: ['f#3', 'a3', 'd4'], E: ['e3', 'g#3', 'b3'], C7: ['f3', 'g#3', 'b3'], Bm: ['f#3', 'b3', 'd4'], A: ['e3', 'a3', 'c#4'], G: ['d3', 'g3', 'b3'] };
  const SBB = { Fm: 'f#2', D: 'd2', E: 'e2', C7: 'c#2', Bm: 'b1', A: 'a1', G: 'g1' };
  const SB_C = ['Fm', 'Fm', 'D', 'E', 'Fm', 'Fm', 'Bm', 'C7', 'D', 'E', 'A', 'Fm', 'Bm', 'G', 'C7', 'C7'];
  const SB_L = [
    'f#5:2 c#6:2 f#6:4 e6:2 c#6:2 a5:4', 'b5:2 c#6:2 a5:4 f#5:8', 'f#5:2 a5:2 d6:4 c#6:2 a5:2 f#5:4', 'g#5:4 b5:4 e6:4 d6:2 b5:2',
    'f#5:2 c#6:2 f#6:4 g#6:2 a6:2 g#6:2 f#6:2', 'e6:2 c#6:2 a5:2 c#6:2 f#6:8', 'd6:4 f#6:4 b6:4 a6:2 f#6:2', 'f6:4 c#6:4 g#5:4 f5:4',
    'f#6:3 e6:1 d6:4 a5:4 f#5:4', 'g#5:3 b5:1 e6:4 g#6:4 b6:4', 'a6:4 e6:4 c#6:4 a5:4', 'f#6:2 f#6:1 f#6:1 c#6:4 a5:4 f#5:4',
    'b5:2 d6:2 f#6:4 e6:2 d6:2 b5:4', 'b5:2 d6:2 g6:4 f#6:2 d6:2 b5:4', 'c#6:4 f6:4 g#6:4 b6:4', 'c#7:4 g#6:4 f6:4 c#6:4',
  ];
  // Kuckucksuhr: verspielter Walzer (C-Dur, B-Teil a-Moll, 3/4, 12 Schritte pro Takt) – Spieluhr-Melodie mit dem fallenden
  // Kuckucksruf, Fagott-Bass auf der Eins, Nachschläge der Begleitung, Uhrticken (y) statt Becken, alle acht Takte die Stundenglocke
  const KU = { C: ['c4', 'e4', 'g4'], G7: ['b3', 'd4', 'f4'], F: ['a3', 'c4', 'f4'], Am: ['a3', 'c4', 'e4'], Dm: ['a3', 'd4', 'f4'], E7: ['g#3', 'b3', 'd4'] };
  const KU_B = { C: 'c3', G7: 'g2', F: 'f2', Am: 'a2', Dm: 'd2', E7: 'e2' };
  const KU_C = ['C', 'C', 'G7', 'G7', 'C', 'F', 'G7', 'C', 'Am', 'Am', 'Dm', 'G7', 'C', 'F', 'G7', 'C',
    'Am', 'E7', 'Am', 'E7', 'F', 'C', 'Dm', 'E7', 'Am', 'E7', 'Am', 'E7', 'F', 'G7', 'C', 'E7'];
  const KU_L = [
    'g5:4 e5:4 -:4', 'g5:4 e5:4 c5:2 e5:2', 'f5:4 d5:4 b4:2 d5:2', 'g5:4 f5:2 e5:2 d5:4',
    'g5:4 e5:4 -:4', 'a5:4 f5:4 c5:2 f5:2', 'b4:2 d5:2 f5:2 a5:2 g5:2 f5:2', 'e5:8 -:4',
    'e6:4 c6:4 -:4', 'e6:4 c6:4 a5:2 c6:2', 'd6:4 a5:4 f5:2 a5:2', 'g5:2 a5:2 b5:2 d6:2 f6:2 d6:2',
    'e6:4 c6:4 g5:4', 'a5:2 c6:2 f6:4 e6:2 d6:2', 'd6:2 c6:2 b5:2 g5:2 a5:2 b5:2', 'c6:8 -:4',
    'a5:2 c6:2 e6:2 c6:2 a5:2 e5:2', 'g#5:2 b5:2 e6:2 d6:2 b5:2 g#5:2', 'a5:2 c6:2 e6:4 c6:4', 'b5:4 g#5:4 e5:4',
    'f5:2 a5:2 c6:2 f6:2 e6:2 d6:2', 'e6:4 c6:4 g5:4', 'f5:2 a5:2 d6:4 c6:2 a5:2', 'b5:4 -:2 g#5:2 e6:4',
    'e6:4 c6:4 -:4', 'e6:4 b5:4 -:4', 'e6:4 c6:4 a5:4', 'g#5:2 a5:2 b5:2 d6:2 c6:2 b5:2',
    'a5:4 f5:4 c6:4', 'b5:4 g5:4 d6:4', 'g5:4 e5:4 c6:4', 'b5:2 g#5:2 e5:2 g#5:2 b5:2 d6:2',
  ];
  // Uhrwerk-Toccata (Glockenstuhl, Zeigerkammer, Kuckucksuhr): d-Moll, 4/4, 16 Schritte pro Takt. A: Zahnrad-Ostinato in
  // Sechzehnteln unter einer getragenen Orgelmelodie, Bass in Oktaven, Uhrticken (y) als Schlagwerk; B: Dur-Episode in F mit
  // Achtel-Begleitung, leichter; C: Steigerung über g-Moll und Es-Dur zurück zur Dominante. 40 Takte, dann von vorn
  const UW = { Dm: ['d4', 'f4', 'a4'], A7: ['c#4', 'e4', 'g4'], Gm: ['d4', 'g4', 'a#4'], Bb: ['d4', 'f4', 'a#4'], F: ['c4', 'f4', 'a4'], C: ['c4', 'e4', 'g4'], C7: ['c4', 'e4', 'a#4'], Am: ['c4', 'e4', 'a4'], Eb: ['d#4', 'g4', 'a#4'] };
  const UW_B = { Dm: 'd2', A7: 'a1', Gm: 'g1', Bb: 'a#1', F: 'f2', C: 'c2', C7: 'c2', Am: 'a1', Eb: 'd#2' };
  const UW_C = ['Dm', 'Dm', 'A7', 'A7', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Bb', 'F', 'F', 'Gm', 'A7', 'Dm', 'A7',
    'F', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm', 'C7', 'F', 'C', 'Dm', 'A7', 'Bb', 'Gm', 'A7', 'Dm',
    'Gm', 'Gm', 'Dm', 'Dm', 'Eb', 'Eb', 'A7', 'A7'];
  const UW_L = [
    'd5:6 e5:2 f5:4 a5:4', 'd6:8 c6:4 a5:4', 'c#6:6 d6:2 e6:4 c#6:4', 'a5:12 -:4',
    'f5:4 a5:4 d6:4 f6:4', 'g6:6 f6:2 d6:4 a#5:4', 'a5:4 g5:4 e5:4 c#5:4', 'd5:12 -:4',
    'd6:6 c6:2 a#5:4 f5:4', 'a#5:4 d6:4 f6:8', 'f6:6 e6:2 c6:4 a5:4', 'c6:12 -:4',
    'a#5:4 d6:4 g6:4 f6:4', 'e6:4 c#6:4 a5:4 e6:4', 'f6:6 e6:2 d6:4 a5:4', 'c#6:8 e6:4 a6:4',
    'a5:8 c6:4 f6:4', 'e6:8 g6:4 c6:4', 'f6:6 e6:2 d6:4 a5:4', 'c6:8 e6:8',
    'd6:6 c6:2 a#5:4 d6:4', 'c6:6 a5:2 f5:8', 'g5:4 a#5:4 d6:4 g6:4', 'e6:12 -:4',
    'a6:8 g6:4 f6:4', 'e6:4 g6:4 c6:8', 'd6:4 f6:4 a6:4 f6:4', 'e6:8 c#6:4 a5:4',
    'f6:6 d6:2 a#5:4 d6:4', 'g6:6 f6:2 d6:4 a#5:4', 'a5:4 c#6:4 e6:4 g6:4', 'f6:12 -:4',
    'g5:2 a#5:2 d6:2 g6:2 f6:2 d6:2 a#5:2 a5:2', 'g5:8 d6:8', 'f5:2 a5:2 d6:2 f6:2 e6:2 d6:2 a5:2 f5:2', 'd5:8 a5:8',
    'd#6:6 d6:2 a#5:4 g5:4', 'g5:4 a#5:4 d#6:8', 'e6:4 c#6:4 a5:4 g5:4', 'a5:2 c#6:2 e6:2 g6:2 a6:8',
  ];
  const SB_DR = ['k:2 h:1 h:1 s:2 h:1 k:1 k:2 h:1 h:1 s:2 h:2', 'k:1 s:1 s:1 s:1 t:2 t:2 u:2 u:2 s:1 s:1 x:2'];
  // Mondmeer: schwebend und ein wenig unheimlich, a-Moll mit neapolitanischem B, 84 BPM – lange Melodietöne (das Vibrato macht
  // daraus ein Theremin), Sci-Fi-Piepser in den Lücken, tiefer Liegebass, sparsames Schlagzeug, Röhrenglocke alle acht Takte
  const MM = { Am: ['a3', 'c4', 'e4'], F: ['a3', 'c4', 'f4'], Dm: ['a3', 'd4', 'f4'], E: ['g#3', 'b3', 'e4'], Bb: ['a#3', 'd4', 'f4'], C: ['g3', 'c4', 'e4'] };
  const MMB = { Am: 'a1', F: 'f1', Dm: 'd2', E: 'e2', Bb: 'a#1', C: 'c2' };
  const MM_C = ['Am', 'Am', 'F', 'E', 'Am', 'Am', 'Bb', 'E', 'Dm', 'Am', 'F', 'C', 'Dm', 'Bb', 'E', 'E'];
  const MM_L = [
    'e5:8 a5:4 g5:4', 'e5:12 -:4', 'f5:8 a5:4 c6:4', 'b5:12 g#5:4',
    'a5:6 c6:2 e6:8', 'd6:4 c6:4 a5:8', 'a#5:8 d6:4 f6:4', 'e6:12 -:4',
    'f6:6 e6:2 d6:8', 'c6:4 e6:4 a6:8', 'a6:6 g6:2 f6:8', 'e6:4 g6:4 c6:8',
    'd6:6 f6:2 a6:8', 'a#6:8 f6:4 d6:4', 'g#6:6 e6:2 b5:8', 'e6:12 -:4',
  ];
  // Mann im Mond (Bosskampf im Krater): a-Moll, 168 BPM – fallende Linien, Sechzehntel-Arpeggien, Galopp-Bass, Becken am Ende
  const MB = { Am: ['a3', 'c4', 'e4'], G: ['g3', 'b3', 'd4'], F: ['f3', 'a3', 'c4'], E: ['g#3', 'b3', 'e4'], Dm: ['f3', 'a3', 'd4'], Bb: ['f3', 'a#3', 'd4'] };
  const MBB = { Am: 'a1', G: 'g1', F: 'f1', E: 'e2', Dm: 'd2', Bb: 'a#1' };
  const MB_C = ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E', 'Dm', 'E', 'Am', 'Am', 'Bb', 'F', 'E', 'E'];
  const MB_L = [
    'a5:2 e6:2 a6:4 g6:2 e6:2 c6:4', 'b5:2 d6:2 g6:4 f6:2 d6:2 b5:4', 'a5:2 c6:2 f6:4 e6:2 c6:2 a5:4', 'g#5:4 b5:4 e6:4 g#6:4',
    'a6:3 g6:1 e6:2 c6:2 a5:4 c6:2 e6:2', 'g6:3 f6:1 d6:2 b5:2 g5:4 b5:2 d6:2', 'f6:4 e6:2 c6:2 a5:4 c6:4', 'b5:2 c6:2 d6:2 e6:2 g#6:8',
    'f6:2 f6:1 f6:1 e6:2 d6:2 a5:4 d6:4', 'e6:2 e6:1 e6:1 d6:2 b5:2 g#5:4 b5:4', 'a5:2 c6:2 e6:2 a6:2 c7:4 a6:4', 'e7:4 c7:4 a6:4 e6:4',
    'f6:2 d6:2 a#5:4 d6:2 f6:2 a#6:4', 'a6:2 f6:2 c6:4 f6:2 a6:2 c7:4', 'b6:4 g#6:4 e6:4 b5:4', 'e6:4 g#6:4 b6:4 e7:4',
  ];
  const MB_DR = ['k:2 h:1 h:1 s:2 h:2 k:2 k:1 h:1 s:2 h:2', 'k:1 s:1 s:1 s:1 t:2 u:2 t:1 t:1 u:1 u:1 s:1 s:1 x:2'];
  const RW_DR = ['k:1 h:1 r:1 h:1 s:1 h:1 k:1 h:1 k:1 h:1 r:1 h:1 s:1 h:1 o:1 h:1', 'k:1 s:1 s:1 s:1 t:1 t:1 u:1 u:1 k:1 s:1 r:1 r:1 r:1 r:1 x:2'];

  // Posthorn (Hauptpoststelle): flotte Posthorn-Polka in B-Dur, 132 BPM – das Signal (Dreiklang hinauf) eröffnet jede Phrase,
  // Bass auf eins und drei, die Begleitung auf den Nachschlägen, Röhrenglocke am Ende jeder Phrase
  const PH = { Bb: ['f3', 'a#3', 'd4'], F: ['f3', 'a3', 'c4'], Eb: ['g3', 'a#3', 'd#4'] };
  const PHB = { Bb: ['a#1', 'f2'], F: ['f1', 'c2'], Eb: ['d#2', 'a#1'] };
  const PH_C = ['Bb', 'Bb', 'F', 'F', 'Bb', 'Bb', 'Eb', 'F', 'Bb', 'Bb', 'F', 'F', 'Eb', 'F', 'Bb', 'Bb'];
  const PH_L = [
    'a#4:2 d5:2 f5:2 a#5:4 f5:2 d5:2 f5:2', 'a#5:4 a5:2 g5:2 f5:4 -:4', 'c5:2 f5:2 a5:2 c6:4 a5:2 f5:2 a5:2', 'c6:4 a#5:2 a5:2 g5:4 -:4',
    'd5:2 f5:2 a#5:2 d6:4 c6:2 a#5:2 a5:2', 'a#5:2 g5:2 f5:2 d5:2 f5:4 a#4:4', 'g5:3 f5:1 d#5:2 g5:2 a#5:4 g5:4', 'f5:2 a5:2 c6:2 f6:2 c6:4 -:4',
    'a#4:2 d5:2 f5:2 a#5:4 f5:2 d5:2 f5:2', 'd6:4 c6:2 a#5:2 a5:4 f5:4', 'c5:2 f5:2 a5:2 c6:4 d6:2 c6:2 a5:2', 'g5:2 a5:2 a#5:2 c6:2 a5:4 f5:4',
    'g5:2 a#5:2 d#6:4 d6:2 c6:2 a#5:2 g5:2', 'a5:2 c6:2 f6:4 d#6:2 c6:2 a5:4', 'a#5:2 f5:2 d5:2 f5:2 a#5:2 d6:2 f6:4', 'a#5:4 f5:2 d5:2 a#4:8',
  ];
  const PH_DR = ['k:2 h:2 s:2 h:2 k:2 h:2 s:2 h:2', 'k:2 s:1 s:1 s:2 s:1 s:1 t:2 t:2 u:2 b:2'];
  const AW = { G: ['g3', 'b3', 'd4'], D7: ['f#3', 'a3', 'c4'], C: ['e3', 'g3', 'c4'], E7: ['g#3', 'b3', 'd4'], Am: ['a3', 'c4', 'e4'], Em: ['e3', 'g3', 'b3'], B7: ['f#3', 'a3', 'd#4'], A7: ['g3', 'c#4', 'e4'] };
  const AW_B = { G: 'g2', D7: 'd2', C: 'c2', E7: 'e2', Am: 'a1', Em: 'e2', B7: 'b1', A7: 'a1' };
  const AW_C = ['G', 'D7', 'G', 'G', 'C', 'G', 'D7', 'G', 'G', 'D7', 'G', 'E7', 'Am', 'D7', 'G', 'G', 'Em', 'B7', 'Em', 'Em', 'C', 'G', 'A7', 'D7', 'G', 'D7', 'G', 'E7', 'Am', 'D7', 'G', 'G'];
  const AW_L = ['d5:6 b4:3 g4:3', 'c5:6 a4:3 f#4:3', 'b4:4 d5:4 g5:4', 'f#5:6 g5:6', 'e5:6 g5:3 e5:3', 'd5:6 b4:3 d5:3', 'c5:4 b4:4 a4:4', 'g4:12',
    'g5:6 f#5:3 g5:3', 'a5:6 g5:3 f#5:3', 'g5:4 b5:4 d6:4', 'd6:6 b5:6', 'c6:6 a5:3 e5:3', 'f#5:4 a5:4 c6:4', 'b5:6 a5:3 g5:3', 'g5:9 -:3',
    'e5:6 g5:3 b5:3', 'a5:6 f#5:3 d#5:3', 'e5:4 g5:4 e5:4', 'b4:12', 'c5:6 e5:3 g5:3', 'b5:6 g5:3 d5:3', 'c#5:4 e5:4 g5:4', 'f#5:6 -:6',
    'd5:6 b4:3 g4:3', 'c5:6 a4:3 f#4:3', 'b4:4 d5:4 g5:4', 'g#5:6 b5:6', 'a5:6 c6:3 a5:3', 'f#5:4 d5:4 a4:4', 'g5:6 d5:3 b4:3', 'g4:6 -:6'];
  // Schreibmaschine im Takt: y = Tastenanschlag (nur Klack, kein Kick – mit z, das auch die Bassdrum schlägt, stolperte der Walzer
  // über unregelmäßige Kicks samt Ducking), d = weicher Bumm auf der Eins; alle vier Takte Zeilenglocke auf 2, Wagenrücklauf auf 3
  const AW_TYPE = ['d:2 y:2 y:2 y:1 y:1 y:2 y:2', 'd:2 y:1 y:1 y:2 y:2 y:2 y:2', 'd:2 y:2 b:4 r:4'];

  // Arie der Primadonna Ottilie (Bühne des Hoftheaters): d-Moll im Dreivierteltakt, 120 BPM. Die Melodie singt in großen Bögen,
  // jede zweite Phrase endet höher – und die vorletzte gipfelt im hohen Cis, das die Kristallleuchter fürchten. Begleitung wie in
  // einer Opernarie: Bass auf der Eins, Akkorde auf zwei und drei, Pauke, Becken zum Strophenschluss.
  const AR = { Dm: ['d4', 'f4', 'a4'], Gm: ['g3', 'a#3', 'd4'], A7: ['c#4', 'e4', 'g4'], Bb: ['a#3', 'd4', 'f4'], A: ['c#4', 'e4', 'a4'], F: ['f3', 'a3', 'c4'], C: ['e3', 'g3', 'c4'] };
  const AR_B = { Dm: 'd2', Gm: 'g1', A7: 'a1', Bb: 'a#1', A: 'a1', F: 'f2', C: 'c2' };
  const AR_C = ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A', 'F', 'C', 'Dm', 'A7', 'Bb', 'Gm', 'A7', 'Dm'];
  const AR_L = ['a4:6 d5:3 f5:3', 'e5:6 d5:3 c#5:3', 'd5:4 g5:4 a#5:4', 'a5:6 g5:3 e5:3', 'f5:6 e5:3 d5:3', 'd5:4 f5:4 a#5:4', 'a#5:6 a5:3 g5:3', 'a5:9 -:3',
    'c5:6 f5:3 a5:3', 'g5:6 e5:3 c5:3', 'd5:4 f5:4 a5:4', 'c#6:6 a5:3 e5:3', 'd6:6 a#5:3 f5:3', 'g5:4 a#5:4 d6:4', 'c#6:3 e6:3 c#6:3 a5:3', 'd6:9 -:3'];
  // Traumlabyrinth (hinter dem Schlafspiegel, js/laby.js): Wiegenwalzer in F-Dur, 100 BPM, 32 Takte. Spieldose im Arpeggio,
  // Bass nur auf der Eins, leise Pauke jeden zweiten Takt und eine Röhrenglocke am Ende jeder Phrase; der Mittelteil träumt sich nach d-Moll und bis zum
  // A-Dur hinauf, die Rückkehr leiht sich ein b-Moll (Wiegenlied mit offenem Auge).
  const TL = { F: ['f4', 'a4', 'c5'], Dm: ['d4', 'f4', 'a4'], Bb: ['d4', 'f4', 'a#4'], C: ['e4', 'g4', 'c5'], Am: ['e4', 'a4', 'c5'], Gm: ['d4', 'g4', 'a#4'],
    C7: ['e4', 'g4', 'a#4'], E7: ['d4', 'g#4', 'b4'], A: ['c#4', 'e4', 'a4'], Bbm: ['c#4', 'f4', 'a#4'] };
  const TL_B = { F: 'f2', Dm: 'd2', Bb: 'a#1', C: 'c2', Am: 'a1', Gm: 'g1', C7: 'c2', E7: 'e2', A: 'a1', Bbm: 'a#1' };
  const TL_C = ['F', 'F', 'Dm', 'Dm', 'Bb', 'C', 'F', 'C', 'F', 'F', 'Dm', 'Am', 'Bb', 'Gm', 'C7', 'F',
    'Dm', 'Am', 'Bb', 'F', 'Gm', 'Dm', 'E7', 'A', 'F', 'Dm', 'Bb', 'Bbm', 'F', 'Gm', 'C7', 'F'];
  const TL_L = ['c5:6 a4:3 c5:3', 'f5:8 e5:2 f5:2', 'a5:6 f5:3 d5:3', 'e5:9 -:3', 'd5:6 f5:3 a#5:3', 'a5:4 g5:4 e5:4', 'f5:6 a5:3 c6:3', 'g5:9 -:3',
    'c5:6 a4:3 c5:3', 'a5:8 g5:2 f5:2', 'f5:6 d5:3 a5:3', 'e5:6 c5:3 e5:3', 'f5:4 d5:4 a#4:4', 'g5:6 a#5:3 d6:3', 'c6:6 a#5:3 e5:3', 'f5:9 -:3',
    'a5:6 d6:3 a5:3', 'g5:6 e5:3 c5:3', 'd5:4 f5:4 a#5:4', 'a5:9 f5:3', 'a#5:6 a5:3 g5:3', 'f5:6 e5:3 d5:3', 'g#5:6 b5:3 d6:3', 'c#6:9 -:3',
    'c6:6 a5:3 f5:3', 'd6:6 c6:3 a5:3', 'a#5:4 d6:4 f6:4', 'f6:6 c#6:3 a#5:3', 'a5:6 c6:3 a5:3', 'g5:4 a#5:4 d6:4', 'c6:6 a#5:3 g5:3', 'f5:9 -:3'];
  // Kleiderschrank-Tango (Kunibert, js/schrank.js): a-Moll, 112 BPM. Habanera im Bass (punktierte Achtel, Sechzehntel, zwei Achtel),
  // Marcato-Akkorde auf allen vier Schlägen, eine Melodie mit Vorschlägen und einer frechen kleinen None über dem E7.
  const TG = { Am: ['a4', 'c5', 'e5'], Dm: ['a4', 'd5', 'f5'], E7: ['g#4', 'b4', 'd5'], F: ['a4', 'c5', 'f5'], B7: ['a4', 'd#5', 'f#5'], E: ['g#4', 'b4', 'e5'], A7: ['g4', 'c#5', 'e5'] };
  const TG_B = { Am: ['a1', 'e2'], Dm: ['d2', 'a2'], E7: ['e2', 'b1'], F: ['f1', 'c2'], B7: ['b1', 'f#2'], E: ['e2', 'b1'], A7: ['a1', 'e2'] };
  const TG_C = ['Am', 'Am', 'Dm', 'E7', 'Am', 'F', 'B7', 'E', 'Am', 'A7', 'Dm', 'Dm', 'F', 'E7', 'Am', 'E7'];
  const TG_L = ['e5:3 e5:1 e5:2 a5:2 g#5:3 a5:1 b5:4', 'c6:6 b5:2 a5:4 e5:4', 'f5:3 f5:1 f5:2 a5:2 d6:3 c6:1 a5:4', 'g#5:6 f5:2 e5:4 d5:4',
    'c5:2 e5:2 a5:4 a5:3 g#5:1 a5:2 c6:2', 'c6:3 a5:1 f5:4 -:2 f5:2 g5:2 a5:2', 'd#6:3 c6:1 a5:2 f#5:2 d#5:4 b4:4', 'g#5:2 a5:2 b5:4 e5:6 -:2',
    'a5:3 a5:1 a5:2 c6:2 b5:3 a5:1 g#5:4', 'g5:6 e5:2 c#5:4 a4:4', 'd5:3 f5:1 a5:2 d6:2 c6:3 a5:1 f5:4', 'a5:6 g5:2 f5:4 d5:4',
    'c5:3 f5:1 a5:2 c6:2 a5:3 f5:1 c5:4', 'b4:3 e5:1 g#5:2 b5:2 d6:4 b5:4', 'c6:2 b5:2 a5:2 g#5:2 a5:4 e5:4', 'e5:3 f5:1 e5:2 d5:2 b4:4 g#4:4'];
  // Gewitter-Toccata (Kirchturmhahn Kasimir, js/kirchhahn.js): e-Moll, 126 BPM. Gebrochene Akkorde in Achteln wie Windböen, Orgelpunkt
  // im Bass, Paukenwirbel alle vier Takte wie ferner Donner, Becken zum Schluss; die Melodie steigt in großen Bögen.
  const ST = { Em: ['e4', 'g4', 'b4'], C: ['e4', 'g4', 'c5'], D: ['f#4', 'a4', 'd5'], Am: ['e4', 'a4', 'c5'], B7: ['d#4', 'f#4', 'a4'], G: ['d4', 'g4', 'b4'], Fd: ['f#4', 'a4', 'c5'] };
  const ST_B = { Em: 'e2', C: 'c2', D: 'd2', Am: 'a1', B7: 'b1', G: 'g1', Fd: 'f#1' };
  const ST_C = ['Em', 'Em', 'C', 'D', 'Em', 'Am', 'B7', 'B7', 'C', 'D', 'G', 'Em', 'Am', 'Fd', 'B7', 'B7'];
  const ST_L = ['e5:6 g5:2 b5:4 e6:4', 'd#6:6 e6:2 b5:8', 'c6:4 b5:2 a5:2 g5:4 e5:4', 'f#5:6 g5:2 a5:8',
    'b5:4 e6:4 d6:2 c6:2 b5:4', 'c6:6 b5:2 a5:4 e5:4', 'd#5:4 f#5:4 a5:4 c6:4', 'b5:12 -:4',
    'e6:4 g6:4 e6:2 c6:2 g5:4', 'f#6:4 a6:4 f#6:2 d6:2 a5:4', 'g6:6 f#6:2 e6:2 d6:2 b5:4', 'e6:6 b5:2 g5:4 e5:4',
    'a5:3 b5:1 c6:4 e6:4 a6:4', 'a6:6 g6:2 f#6:4 c6:4', 'b5:2 d#6:2 f#6:2 a6:2 g6:2 f#6:2 d#6:2 c6:2', 'b5:8 f#5:4 d#5:4'];
  // Lauschen (Grottenolm Gustav, js/olm.js): d-Moll, 100 BPM, auf Zehenspitzen. Gezupfter Bass in Vierteln mit Pausen, vereinzelte
  // Tupfer auf den Offbeats, Rimclicks statt Trommeln, eine Melodie, die sich chromatisch heranschleicht und immer wieder innehält.
  const OL = { Dm: ['a4', 'd5', 'f5'], Bb: ['a#4', 'd5', 'f5'], A: ['a4', 'c#5', 'e5'], Gm: ['a#4', 'd5', 'g5'], F: ['a4', 'c5', 'f5'], C: ['g4', 'c5', 'e5'], A7: ['g4', 'c#5', 'e5'] };
  const OL_B = { Dm: ['d2', 'f2', 'a2'], Bb: ['a#1', 'd2', 'f2'], A: ['a1', 'c#2', 'e2'], Gm: ['g1', 'a#1', 'd2'], F: ['f1', 'a1', 'c2'], C: ['c2', 'e2', 'g2'], A7: ['a1', 'c#2', 'g2'] };
  const OL_C = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A7', 'A7'];
  const OL_L = ['d5:2 -:2 f5:2 -:2 e5:1 f5:1 e5:2 d5:4', 'a4:2 -:2 c#5:2 d5:2 -:4 a4:4', 'a#4:2 -:2 d5:2 -:2 f5:2 e5:2 d5:4', 'c#5:6 d5:2 e5:4 -:4',
    'f5:2 -:2 a5:2 -:2 g#5:1 a5:1 g#5:2 f5:4', 'd5:2 -:2 f5:2 a5:2 -:4 d6:4', 'd6:2 c6:2 a#5:2 a5:2 g5:4 -:4', 'e5:2 f5:2 e5:2 c#5:2 a4:8',
    'a5:3 -:1 a5:2 -:2 g#5:2 a5:2 -:4', 'c6:3 -:1 c6:2 -:2 b5:2 c6:2 -:4', 'e6:2 d6:2 c6:2 g5:2 e5:4 -:4', 'f5:2 e5:2 d5:2 c#5:2 d5:4 -:4',
    'd5:2 -:2 f5:2 -:2 a#5:4 a5:4', 'g5:2 -:2 a#5:2 -:2 d6:4 c6:2 a#5:2', 'a5:2 g5:2 e5:2 c#5:2 e5:2 g5:2 a5:4', 'a5:2 -:2 a4:2 -:2 a4:2 -:6'];

  // Schlittschuh-Walzer (Walross Waldemar, js/walross.js): B-Dur, 3/4, ein wenig tapsig – Tuba auf der Eins, Pizzicato auf 2 und 3,
  // die Melodie schwingt in langen Bögen und landet jedes Mal etwas zu spät; im B-Teil nach Es-Dur und g-Moll
  const WR = { Bb: ['a#3', 'd4', 'f4'], F7: ['a3', 'c4', 'd#4'], Eb: ['a#3', 'd#4', 'g4'], Gm: ['a#3', 'd4', 'g4'], Cm: ['c4', 'd#4', 'g4'], C7: ['a#3', 'c4', 'e4'], F: ['a3', 'c4', 'f4'] };
  const WR_B = { Bb: 'a#1', F7: 'f1', Eb: 'd#2', Gm: 'g1', Cm: 'c2', C7: 'c2', F: 'f1' };
  const WR_C = ['Bb', 'Bb', 'F7', 'F7', 'F7', 'F7', 'Bb', 'Bb', 'Bb', 'Bb', 'Eb', 'Eb', 'F7', 'F7', 'Bb', 'Bb',
    'Eb', 'Eb', 'Bb', 'Bb', 'C7', 'C7', 'F', 'F', 'Gm', 'Gm', 'Cm', 'Cm', 'F7', 'F7', 'Bb', 'Bb'];
  const WR_L = ['f5:6 d5:3 f5:3', 'a#5:9 a5:3', 'a5:6 g5:3 f5:3', 'd#5:9 -:3', 'c5:6 d#5:3 f5:3', 'a5:6 g5:3 d#5:3', 'd5:6 f5:3 a#5:3', 'f5:9 -:3',
    'f5:6 d5:3 f5:3', 'a#5:6 c6:3 d6:3', 'd#6:9 d6:3', 'c6:6 a#5:3 g5:3', 'f5:6 a5:3 c6:3', 'd#6:6 c6:3 a5:3', 'a#5:9 f5:3', 'a#5:6 -:6',
    'g5:3 a#5:3 d#6:6', 'd#6:3 d6:3 c6:6', 'f5:3 a#5:3 d6:6', 'd6:3 c6:3 a#5:6', 'e5:3 g5:3 c6:6', 'a#5:6 a5:3 g5:3', 'a5:9 c6:3', 'f5:9 -:3',
    'g5:6 a#5:3 d6:3', 'g6:9 f6:3', 'd#6:6 d6:3 c6:3', 'g5:9 -:3', 'a5:6 c6:3 d#6:3', 'f6:6 d#6:3 c6:3', 'd6:6 c6:3 a#5:3', 'a#5:6 f5:3 a#4:3'];

  // Knochen-Polka (Totengräber Theobald, js/totengraeber.js): a-Moll, im B-Teil C-Dur; Tuba im Wechselbass, Nachschlag auf den
  // Achteln, Rimclicks wie klappernde Knochen – lustig, aber mit Grabesstaub
  const TB = { Am: ['a3', 'c4', 'e4'], E7: ['g#3', 'b3', 'd4'], Dm: ['a3', 'd4', 'f4'], C: ['g3', 'c4', 'e4'], G: ['g3', 'b3', 'd4'], F: ['a3', 'c4', 'f4'] };
  const TB_B = { Am: ['a1', 'e2'], E7: ['e1', 'b1'], Dm: ['d2', 'a1'], C: ['c2', 'g1'], G: ['g1', 'd2'], F: ['f1', 'c2'] };
  const TB_C = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am', 'Am', 'Am', 'Dm', 'Dm', 'E7', 'E7', 'Am', 'Am',
    'C', 'C', 'G', 'G', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'E7', 'E7', 'Am', 'Am'];
  const TB_L = ['e5:2 a5:2 c6:2 a5:2 e5:4 c5:4', 'a5:2 b5:2 c6:2 b5:2 a5:4 -:4', 'g#5:2 b5:2 d6:2 b5:2 g#5:4 e5:4', 'b5:2 c6:2 d6:2 c6:2 b5:4 -:4',
    'e6:3 d6:1 c6:2 b5:2 g#5:4 b5:4', 'd6:3 c6:1 b5:2 a5:2 g#5:4 e5:4', 'a5:2 e5:2 a5:2 c6:2 e6:4 c6:4', 'a5:4 e5:2 c5:2 a4:4 -:4',
    'e5:2 a5:2 c6:2 a5:2 e5:4 c5:4', 'a5:2 b5:2 c6:2 d6:2 e6:4 -:4', 'f6:3 e6:1 d6:2 a5:2 f5:4 a5:4', 'd6:2 e6:2 f6:2 e6:2 d6:4 -:4',
    'b5:2 d6:2 g#6:2 f6:2 e6:4 d6:4', 'c6:2 b5:2 a5:2 g#5:2 b5:4 e5:4', 'a5:2 c6:2 e6:2 c6:2 a5:4 e5:4', 'a5:4 -:2 e5:2 a4:4 -:4',
    'g5:2 c6:2 e6:2 c6:2 g5:4 e5:4', 'c6:2 d6:2 e6:2 f6:2 g6:4 -:4', 'f6:2 d6:2 b5:2 d6:2 g5:4 b5:4', 'd6:2 e6:2 f6:2 e6:2 d6:4 -:4',
    'b5:3 c6:1 d6:2 g6:2 f6:4 d6:4', 'b5:2 a5:2 g5:2 a5:2 b5:4 -:4', 'c6:2 e6:2 g6:2 e6:2 c6:4 g5:4', 'c6:4 g5:2 e5:2 c5:4 -:4',
    'a5:2 c6:2 f6:2 c6:2 a5:4 f5:4', 'a5:2 b5:2 c6:2 d6:2 c6:4 -:4', 'g5:2 c6:2 e6:2 g6:2 e6:4 c6:4', 'e6:2 d6:2 c6:2 b5:2 c6:4 -:4',
    'b5:2 d6:2 e6:2 g#6:2 b6:4 g#6:4', 'e6:2 d6:2 c6:2 b5:2 g#5:4 b5:4', 'a5:2 c6:2 e6:2 a6:2 e6:4 c6:4', 'a5:4 e5:2 c5:2 a4:4 -:4'];

  // Son der Knochenkapelle (js/kapelle.js): D-Dur, 6/8 mit Sesquialtera – gerade Takte in zwei Dreiergruppen, ungerade wie 3/4;
  // Guitarrón im Wechselbass, Vihuela-Schlag auf den Nachschlägen, Geige und Trompete im Wechsel; B-Teil nach h-Moll
  const MR = { D: ['a3', 'd4', 'f#4'], A7: ['a3', 'c#4', 'g4'], G: ['b3', 'd4', 'g4'], Bm: ['b3', 'd4', 'f#4'], 'F#7': ['a#3', 'c#4', 'e4'] };
  const MR_B = { D: ['d2', 'a1'], A7: ['a1', 'e2'], G: ['g1', 'd2'], Bm: ['b1', 'f#2'], 'F#7': ['f#1', 'c#2'] };
  const MR_C = ['D', 'D', 'A7', 'A7', 'A7', 'A7', 'D', 'D', 'D', 'D', 'G', 'G', 'A7', 'A7', 'D', 'D',
    'Bm', 'Bm', 'F#7', 'F#7', 'F#7', 'F#7', 'Bm', 'Bm', 'G', 'G', 'D', 'D', 'A7', 'A7', 'D', 'D'];
  const MR_L = ['a5:4 f#5:2 a5:4 d6:2', 'd6:6 c#6:2 b5:2 a5:2', 'g5:4 e5:2 g5:4 a5:2', 'c#6:6 b5:2 a5:2 g5:2', 'e6:2 d6:2 c#6:2 b5:2 a5:2 g5:2', 'f#5:4 e5:4 c#5:4', 'd5:4 f#5:2 a5:4 d6:2', 'd6:8 -:4',
    'f#6:4 e6:2 d6:4 a5:2', 'b5:2 a5:2 f#5:2 a5:6', 'g5:4 b5:2 d6:4 g6:2', 'g6:6 f#6:2 e6:2 d6:2', 'c#6:4 e6:4 a6:4', 'g6:2 f#6:2 e6:2 d6:2 c#6:2 e6:2', 'd6:4 a5:2 f#5:4 a5:2', 'd6:6 -:6',
    'f#5:4 b5:2 d6:4 f#6:2', 'e6:6 d6:2 c#6:2 b5:2', 'a#5:4 c#6:2 e6:4 f#6:2', 'e6:6 d6:2 c#6:2 a#5:2', 'c#6:4 a#5:4 f#5:4', 'e5:2 f#5:2 a#5:2 c#6:2 e6:2 c#6:2', 'd6:4 b5:2 f#5:4 b5:2', 'b5:8 -:4',
    'b5:4 d6:2 g6:4 b6:2', 'a6:6 g6:2 f#6:2 e6:2', 'f#6:4 d6:4 a5:4', 'd6:2 e6:2 f#6:2 a6:6', 'g6:4 e6:2 c#6:4 a5:2', 'b5:2 c#6:2 d6:2 e6:2 g6:4', 'f#6:4 e6:2 d6:4 a5:2', 'd6:6 a5:3 d6:3'];

  // Wanderlied der Grafschaft (js/umland.js): F-Dur, Marsch mit langem Atem – Hörner im A-Teil, im B-Teil nach d-Moll und zurück
  const UL = { F: ['a3', 'c4', 'f4'], C: ['g3', 'c4', 'e4'], Bb: ['a#3', 'd4', 'f4'], Dm: ['a3', 'd4', 'f4'], Gm: ['a#3', 'd4', 'g4'], C7: ['a#3', 'c4', 'e4'], Am: ['a3', 'c4', 'e4'] };
  const UL_B = { F: 'f2', C: 'c2', Bb: 'a#1', Dm: 'd2', Gm: 'g1', C7: 'c2', Am: 'a1' };
  const UL_C = ['F', 'F', 'C', 'C', 'Dm', 'Dm', 'Bb', 'C7', 'F', 'F', 'C', 'C', 'Bb', 'Gm', 'C7', 'F', 'Dm', 'Dm', 'Am', 'Am', 'Bb', 'Bb', 'F', 'C', 'Dm', 'Dm', 'Am', 'Am', 'Bb', 'C7', 'F', 'F'];
  const UL_L = ['c5:4 f5:4 a5:6 g5:2', 'f5:4 c5:4 a4:8', 'g4:4 c5:4 e5:6 d5:2', 'c5:4 g4:4 e4:8', 'd5:4 f5:4 a5:4 d6:4', 'c6:6 a#5:2 a5:8', 'a#5:4 a5:4 g5:4 f5:4', 'e5:6 f5:2 g5:8',
    'c5:4 f5:4 a5:6 c6:2', 'c6:4 a5:4 f5:8', 'g5:4 e5:4 c5:6 e5:2', 'g5:4 c6:4 e6:8', 'd6:4 c6:4 a#5:4 d6:4', 'c6:4 a#5:4 g5:8', 'e5:4 g5:4 a#5:4 e5:4', 'f5:12 -:4',
    'a5:6 g5:2 f5:4 e5:4', 'd5:4 f5:4 a5:8', 'e5:6 d5:2 c5:4 e5:4', 'a5:12 -:4', 'a#5:4 d6:4 f6:6 d6:2', 'c6:4 a#5:4 f5:8', 'a5:4 c6:4 f6:6 e6:2', 'g6:4 e6:4 c6:8',
    'd6:6 c6:2 a5:4 f5:4', 'a5:4 d6:4 f6:8', 'e6:6 d6:2 c6:4 a5:4', 'c6:4 e6:4 a6:8', 'f6:4 d6:4 a#5:4 d6:4', 'e6:4 c6:4 g5:4 a#5:4', 'a5:4 c6:4 f6:8', 'f6:8 c6:4 f5:4'];

  // Inselmelodie der Mondinsel (Wegkarte, js/pfad.js): G-Dur, hüpfender Bass, ein Lied zum Weiterlaufen
  const IN = { G: ['b3', 'd4', 'g4'], C: ['c4', 'e4', 'g4'], D: ['a3', 'd4', 'f#4'], Em: ['b3', 'e4', 'g4'], Am: ['a3', 'c4', 'e4'], D7: ['a3', 'c4', 'f#4'], Bm: ['b3', 'd4', 'f#4'] };
  const IN_B = { G: 'g1', C: 'c2', D: 'd2', Em: 'e2', Am: 'a1', D7: 'd2', Bm: 'b1' };
  const IN_C = ['G', 'G', 'C', 'G', 'Em', 'Am', 'D7', 'G', 'G', 'G', 'C', 'C', 'Am', 'D', 'G', 'G', 'Em', 'Em', 'C', 'C', 'G', 'G', 'Am', 'D7', 'G', 'Bm', 'C', 'Am', 'G', 'D7', 'G', 'G'];
  const IN_L = ['d5:2 g5:2 b5:4 a5:2 g5:2 d5:4', 'b4:2 d5:2 g5:6 -:2 g5:2 a5:2', 'c6:4 b5:2 a5:2 g5:4 e5:4', 'd5:6 b4:2 g4:8', 'e5:2 g5:2 b5:4 a5:2 g5:2 e5:4', 'c5:2 e5:2 a5:6 g5:2 a5:2 c6:2', 'd6:4 c6:2 a5:2 f#5:4 d5:4', 'g5:12 -:4',
    'b5:2 a5:2 g5:2 d5:2 g5:4 b5:4', 'd6:6 b5:2 g5:8', 'e6:4 d6:2 c6:2 g5:4 e5:4', 'c6:6 e5:2 g5:8', 'a5:2 c6:2 e6:4 d6:2 c6:2 a5:4', 'f#5:4 a5:4 d6:8', 'b5:2 d6:2 g6:4 f#6:2 e6:2 d6:4', 'g6:12 -:4',
    'g5:4 e5:2 g5:2 b5:6 a5:2', 'g5:4 f#5:4 e5:8', 'e5:4 g5:2 c6:2 e6:6 d6:2', 'c6:4 b5:4 a5:4 g5:4', 'b5:4 d6:2 b5:2 g5:4 d5:4', 'g5:4 a5:4 b5:8', 'c6:4 a5:2 e5:2 a5:4 c6:4', 'd6:6 c6:2 a5:4 f#5:4',
    'd5:2 g5:2 b5:4 a5:2 g5:2 d5:4', 'f#5:2 b5:2 d6:4 c#6:2 b5:2 f#5:4', 'e5:2 g5:2 c6:4 b5:2 a5:2 g5:4', 'a5:4 c6:4 e6:4 c6:4', 'd6:4 b5:2 g5:2 d6:4 g6:4', 'f#6:4 e6:2 d6:2 c6:4 a5:4', 'g6:8 d6:4 b5:4', 'g5:8 d5:4 g4:4'];

  // Unkenwalzer des Dorfs Unkenbrunn (js/dorf.js): D-Dur im Dreivierteltakt – Bass auf eins, Begleitung auf zwei und drei;
  // A-Teil in D, B-Teil über h-Moll und fis-Moll, Trio in G-Dur, dann zurück an den Anfang
  const DF = { D: ['a3', 'd4', 'f#4'], G: ['b3', 'd4', 'g4'], A7: ['a3', 'c#4', 'g4'], A: ['a3', 'c#4', 'e4'], Bm: ['b3', 'd4', 'f#4'], Em: ['b3', 'e4', 'g4'], 'F#m': ['a3', 'c#4', 'f#4'], E7: ['g#3', 'b3', 'e4'], Am: ['a3', 'c4', 'e4'], C: ['c4', 'e4', 'g4'] };
  const DF_B = { D: 'd2', G: 'g1', A7: 'a1', A: 'a1', Bm: 'b1', Em: 'e2', 'F#m': 'f#1', E7: 'e2', Am: 'a1', C: 'c2' };
  const DF_C = ['D', 'D', 'A7', 'A7', 'A7', 'A7', 'D', 'D', 'D', 'D', 'G', 'G', 'D', 'A7', 'D', 'D',
    'Bm', 'Bm', 'F#m', 'F#m', 'G', 'G', 'D', 'D', 'Em', 'Em', 'A', 'A', 'Bm', 'E7', 'A', 'A7',
    'G', 'G', 'D', 'D', 'Em', 'Am', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'A7', 'D', 'A7'];
  const DF_L = ['a4:4 d5:4 f#5:4', 'a5:8 f#5:4', 'e5:4 g5:4 a5:4', 'c#6:8 a5:4', 'g5:4 f#5:4 e5:4', 'a5:4 g5:4 e5:4', 'f#5:4 e5:4 d5:4', 'a4:8 -:4',
    'a4:4 d5:4 f#5:4', 'a5:6 b5:2 a5:4', 'g5:4 b5:4 d6:4', 'd6:8 b5:4', 'a5:4 f#5:4 d5:4', 'e5:4 g5:4 c#6:4', 'd6:8 a5:4', 'd6:8 -:4',
    'f#5:4 b5:4 d6:4', 'c#6:6 b5:2 a5:4', 'a5:4 c#6:4 f#6:4', 'e6:8 c#6:4', 'd6:4 b5:4 g5:4', 'b5:6 a5:2 g5:4', 'f#5:4 a5:4 d6:4', 'a5:8 -:4',
    'g5:4 b5:4 e6:4', 'd6:6 c#6:2 b5:4', 'a5:4 c#6:4 e6:4', 'e6:8 c#6:4', 'd6:4 b5:4 f#5:4', 'g#5:4 b5:4 e6:4', 'c#6:8 e6:4', 'a5:4 g5:4 e5:4',
    'd5:4 g5:4 b5:4', 'd6:8 b5:4', 'a5:4 f#5:4 a5:4', 'd6:8 a5:4', 'b5:4 g5:4 e5:4', 'c6:6 b5:2 a5:4', 'a5:4 f#5:4 d5:4', 'f#5:8 a5:4',
    'b5:4 d6:4 g6:4', 'f#6:4 e6:4 d6:4', 'e6:4 c6:4 g5:4', 'c6:6 b5:2 a5:4', 'b5:4 d6:4 b5:4', 'a5:4 c#6:4 e6:4', 'd6:8 f#5:4', 'e5:4 a5:4 c#6:4'];

  // Paradeplatzmarsch des Feldmarschalls Federkern (js/burg.js): d-Moll, Trommelwirbel, Mittelteil in F und B, 32 Takte
  const FM = { Dm: ['a3', 'd4', 'f4'], A7: ['g3', 'c#4', 'e4'], Gm: ['g3', 'a#3', 'd4'], F: ['a3', 'c4', 'f4'], C: ['g3', 'c4', 'e4'], Bb: ['f3', 'a#3', 'd4'] };
  const FM_B = { Dm: 'd2', A7: 'a1', Gm: 'g1', F: 'f1', C: 'c2', Bb: 'a#1' };
  const FM_C = ['Dm', 'Dm', 'A7', 'A7', 'Dm', 'Dm', 'Gm', 'A7', 'F', 'F', 'C', 'C', 'Gm', 'Gm', 'A7', 'A7', 'Bb', 'Bb', 'F', 'F', 'Gm', 'A7', 'Dm', 'A7', 'Dm', 'Dm', 'A7', 'A7', 'Dm', 'Dm', 'Gm', 'Dm'];
  const FM_A = ['d5:2 d5:1 d5:1 a5:4 f5:2 d5:2 a4:4', 'd5:2 e5:2 f5:2 g5:2 a5:4 d6:4', 'c#6:2 c#6:1 c#6:1 a5:4 e5:2 c#5:2 a4:4', 'e5:2 f5:2 g5:2 e5:2 c#5:8',
    'f5:2 f5:1 f5:1 d6:4 a5:2 f5:2 d5:4', 'a5:2 g5:2 f5:2 e5:2 d5:4 f5:4', 'g5:2 a#5:2 d6:2 a#5:2 g5:4 d5:4'];
  const FM_L = [...FM_A, 'e5:2 g5:2 c#6:2 e6:2 a5:8',
    'c6:4 a5:2 c6:2 f6:4 c6:4', 'a5:2 c6:2 a5:2 f5:2 c5:8', 'g5:4 e5:2 g5:2 c6:4 g5:4', 'e5:2 g5:2 a#5:2 g5:2 e5:8',
    'd6:2 a#5:2 g5:2 a#5:2 d6:4 g6:4', 'f6:2 e6:2 d6:2 c6:2 a#5:8', 'a5:2 c#6:2 e6:2 g6:2 f6:2 e6:2 c#6:4', 'a5:4 e5:4 c#5:4 a4:4',
    'a#5:2 d6:2 f6:2 d6:2 a#5:4 f5:4', 'd6:2 c6:2 a#5:2 a5:2 g5:8', 'a5:2 c6:2 f6:2 c6:2 a5:4 f5:4', 'c6:2 a#5:2 a5:2 g5:2 f5:8',
    'g5:1 g5:1 g5:2 a#5:4 d6:4 g6:4', 'e6:1 e6:1 e6:2 c#6:4 a5:4 e5:4', 'd6:2 f6:2 a6:4 f6:2 d6:2 a5:4', 'c#6:2 e6:2 g6:2 e6:2 c#6:2 a5:2 e5:4',
    ...FM_A, 'd6:4 a5:4 d5:4 -:4'];

  // Spieluhrmarsch der Klötzchenburg (js/burg.js): C-Dur, Zinnsoldaten-Nachschläge, Mittelteil in F, 32 Takte
  const BG = { C: ['g3', 'c4', 'e4'], G7: ['g3', 'b3', 'f4'], F: ['a3', 'c4', 'f4'], Am: ['a3', 'c4', 'e4'], Dm: ['a3', 'd4', 'f4'] };
  const BG_B = { C: 'c2', G7: 'g1', F: 'f1', Am: 'a1', Dm: 'd2' };
  const BG_C = ['C', 'C', 'G7', 'C', 'F', 'C', 'G7', 'C', 'C', 'C', 'G7', 'C', 'Am', 'Dm', 'G7', 'C', 'F', 'F', 'C', 'C', 'Dm', 'G7', 'C', 'G7', 'C', 'C', 'G7', 'C', 'F', 'C', 'G7', 'C'];
  const BG_A = ['e5:2 g5:2 c6:4 g5:2 e5:2 g5:4', 'c6:2 b5:2 a5:2 g5:2 e5:4 c5:4', 'd5:2 f5:2 b5:4 a5:2 g5:2 f5:4', 'e5:4 g5:4 c5:8',
    'f5:2 a5:2 c6:4 a5:2 f5:2 a5:4', 'g5:2 e5:2 c6:2 e5:2 g5:4 e5:4', 'f5:2 e5:2 d5:2 b4:2 d5:2 f5:2 b5:4'];
  const BG_L = [...BG_A, 'c6:4 g5:4 c5:4 -:4',
    'e5:2 g5:2 c6:4 g5:2 e5:2 g5:4', 'c6:2 d6:2 e6:2 d6:2 c6:4 g5:4', 'd5:2 f5:2 b5:4 d6:2 b5:2 g5:4', 'c6:4 e6:4 c6:8',
    'a5:2 c6:2 e6:4 c6:2 a5:2 e5:4', 'f5:2 a5:2 d6:4 a5:2 f5:2 d5:4', 'g5:2 a5:2 b5:2 c6:2 d6:2 b5:2 g5:4', 'c6:8 c5:4 -:4',
    'c6:4 a5:2 c6:2 f6:4 c6:4', 'a5:2 a#5:2 c6:2 a5:2 f5:8', 'g5:4 e5:2 g5:2 c6:4 g5:4', 'e5:2 f5:2 g5:2 e5:2 c5:8',
    'd5:2 f5:2 a5:2 d6:2 c6:2 a5:2 f5:4', 'g5:2 b5:2 d6:2 f6:2 e6:2 d6:2 b5:4', 'c6:2 e6:2 g6:4 e6:2 c6:2 g5:4', 'f5:2 g5:2 a5:2 b5:2 d6:4 -:4',
    ...BG_A, 'c6:2 g5:2 e5:2 g5:2 c6:8'];

  // Zirkusgalopp des Mondgauklers (Lunatus, js/gaukler.js): a-Moll, rasende Sechzehntel-Läufe, Oom-pah im Bass, Mittelteil in F und C
  const GK = { Am: ['a3', 'c4', 'e4'], E7: ['g#3', 'b3', 'e4'], Dm: ['a3', 'd4', 'f4'], F: ['a3', 'c4', 'f4'], C: ['g3', 'c4', 'e4'], G7: ['g3', 'b3', 'f4'], E: ['g#3', 'b3', 'e4'], A7: ['g3', 'c#4', 'e4'] };
  const GK_B = { Am: 'a1', E7: 'e2', Dm: 'd2', F: 'f1', C: 'c2', G7: 'g1', E: 'e2', A7: 'a1' };
  const GK_C = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am', 'Am', 'Am', 'Dm', 'Dm', 'E7', 'E7', 'Am', 'Am', 'F', 'F', 'C', 'C', 'G7', 'G7', 'C', 'C', 'Dm', 'Dm', 'Am', 'Am', 'E', 'E7', 'Am', 'A7'];
  const GK_L = ['e5:2 a5:2 c6:2 a5:2 e5:2 a5:2 c6:2 e6:2', 'd6:2 c6:2 b5:2 a5:2 g#5:4 a5:4', 'b4:2 e5:2 g#5:2 e5:2 b4:2 e5:2 g#5:2 b5:2', 'd6:2 c6:2 b5:2 a5:2 g#5:8',
    'e5:2 f5:2 e5:2 d#5:2 e5:2 g#5:2 b5:2 d6:2', 'c6:2 b5:2 a5:2 g#5:2 f5:4 e5:4', 'a4:2 c5:2 e5:2 a5:2 c6:2 b5:2 a5:2 g#5:2', 'a5:8 -:4 e5:4',
    'e6:2 d6:2 c6:2 b5:2 a5:2 b5:2 c6:2 e6:2', 'a6:4 e6:4 c6:4 a5:4', 'd6:2 f6:2 a6:2 f6:2 d6:2 a5:2 f5:2 d5:2', 'e5:2 f5:2 g5:2 a5:2 b5:2 c6:2 d6:4',
    'e6:2 d6:2 c6:2 b5:2 g#5:2 a5:2 b5:2 g#5:2', 'e5:4 g#5:4 b5:4 d6:4', 'c6:2 b5:2 a5:2 e5:2 c5:2 e5:2 a5:2 c6:2', 'a5:8 a4:4 -:4',
    'c6:2 a5:2 f5:2 a5:2 c6:2 f6:2 e6:2 d6:2', 'c6:4 a5:4 f5:8', 'g5:2 e5:2 c5:2 e5:2 g5:2 c6:2 b5:2 a5:2', 'g5:4 e5:4 c5:8',
    'd5:2 f5:2 g5:2 b5:2 d6:2 f6:2 e6:2 d6:2', 'b5:4 g5:4 f5:4 d5:4', 'e5:2 g5:2 c6:2 e6:2 g6:2 e6:2 c6:2 g5:2', 'c6:8 -:4 g5:4',
    'a5:2 d6:2 f6:2 d6:2 a5:2 f5:2 d5:2 f5:2', 'a5:4 d6:4 f6:8', 'e6:2 c6:2 a5:2 c6:2 e6:2 a6:2 g#6:2 a6:2', 'e6:4 c6:4 a5:8',
    'b5:2 g#5:2 e5:2 g#5:2 b5:2 e6:2 d6:2 b5:2', 'g#5:2 a5:2 b5:2 c6:2 d6:2 e6:2 f6:2 g#6:2', 'a6:4 e6:4 c6:4 a5:4', 'a5:2 g5:2 e5:2 c#5:2 a4:4 -:4'];

  // Palastmarsch des Moorpalasts (Pförtner Granitus, js/waechter.js): e-Moll, treibende Achtel wie eine Orgel, Blech im Bass
  const GR = { Em: ['e3', 'g3', 'b3'], C: ['e3', 'g3', 'c4'], D: ['f#3', 'a3', 'd4'], Am: ['e3', 'a3', 'c4'], B7: ['d#3', 'f#3', 'a3'], G: ['d3', 'g3', 'b3'] };
  const GR_B = { Em: 'e2', C: 'c2', D: 'd2', Am: 'a1', B7: 'b1', G: 'g1' };
  const GR_C = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B7', 'Em', 'Em', 'C', 'D', 'G', 'D', 'B7', 'Em', 'Am', 'Am', 'Em', 'Em', 'C', 'C', 'B7', 'B7', 'Am', 'D', 'G', 'Em', 'C', 'Am', 'B7', 'Em'];
  const GR_L = ['e5:4 b4:2 e5:2 g5:4 f#5:2 e5:2', 'd#5:4 e5:2 f#5:2 b4:8', 'c5:4 e5:2 g5:2 c6:4 b5:2 a5:2', 'a5:4 f#5:2 d5:2 a4:8',
    'e5:2 f#5:2 g5:2 a5:2 b5:4 g5:4', 'e6:6 d6:2 b5:8', 'c6:4 b5:2 a5:2 e5:4 a5:4', 'f#5:4 d#5:4 b4:8',
    'e5:4 b4:2 e5:2 g5:4 b5:4', 'a5:2 g5:2 f#5:2 e5:2 g5:8', 'g5:4 e5:2 c5:2 e5:4 g5:4', 'f#5:2 g5:2 a5:2 d6:2 c6:4 a5:4',
    'b5:4 d6:2 b5:2 g5:8', 'a5:4 f#5:2 a5:2 d6:8', 'c6:4 b5:2 a5:2 f#5:4 d#5:4', 'e5:12 -:4',
    'a4:4 c5:2 e5:2 a5:6 g5:2', 'f5:4 e5:4 c5:8', 'g5:4 b5:2 e6:2 d6:4 b5:4', 'g5:6 f#5:2 e5:8',
    'e5:4 g5:2 c6:2 e6:6 d6:2', 'c6:4 b5:2 a5:2 g5:8', 'f#5:4 a5:2 b5:2 d#6:6 c6:2', 'b5:12 -:4',
    'a5:4 c6:2 e6:2 a6:6 g6:2', 'f#6:4 d6:4 a5:8', 'g5:4 b5:2 d6:2 g6:6 f#6:2', 'e6:4 b5:4 g5:8',
    'c6:4 e6:2 g6:2 e6:4 c6:4', 'a5:4 c6:2 e6:2 a6:8', 'f#6:4 d#6:2 b5:2 a5:4 f#5:4', 'e6:8 b5:4 e5:4'];

  // Kesselrennen (js/kart.js): flotter Galopp in G-Dur, Mittelteil in e-Moll mit einem Ausflug nach Es, Schluss über F (bVII) heim
  const KZ = { G: ['g4', 'b4', 'd5'], C: ['e4', 'g4', 'c5'], D: ['d4', 'f#4', 'a4'], Em: ['e4', 'g4', 'b4'], Am: ['e4', 'a4', 'c5'], Bm: ['d4', 'f#4', 'b4'],
    D7: ['d4', 'f#4', 'c5'], Eb: ['d#4', 'g4', 'a#4'], F: ['f4', 'a4', 'c5'] };
  const KZ_B = { G: 'g2', C: 'c2', D: 'd2', Em: 'e2', Am: 'a1', Bm: 'b1', D7: 'd2', Eb: 'd#2', F: 'f2' };
  const KZ_C = ['G', 'G', 'C', 'D', 'Em', 'C', 'D', 'D', 'G', 'G', 'C', 'D', 'Em', 'C', 'D', 'G',
    'Em', 'Em', 'C', 'C', 'Am', 'Eb', 'D', 'D7', 'C', 'D', 'Bm', 'Em', 'C', 'F', 'D', 'G'];
  const KZ_L = ['d5:3 g5:3 b5:2 a5:2 g5:2 d5:4', 'e5:2 d5:2 b4:4 d5:8', 'e5:3 g5:3 e5:2 c5:4 e5:4', 'f#5:6 e5:2 d5:4 a4:4',
    'b4:3 e5:3 g5:2 b5:4 a5:4', 'g5:3 e5:3 c5:2 e5:4 g5:4', 'a5:4 f#5:4 d5:4 e5:2 f#5:2', 'a5:12 -:4',
    'd5:3 g5:3 b5:2 d6:4 b5:4', 'c6:2 b5:2 a5:4 g5:8', 'e5:3 g5:3 c6:2 b5:4 a5:4', 'f#5:6 g5:2 a5:4 d5:4',
    'g5:3 b5:3 e6:2 d6:4 b5:4', 'c6:3 b5:3 a5:2 g5:4 e5:4', 'f#5:4 a5:4 d6:4 c6:2 a5:2', 'g5:12 -:4',
    'e5:2 -:2 e5:2 g5:2 b5:4 a5:4', 'g5:2 f#5:2 e5:4 b4:8', 'c5:2 -:2 c5:2 e5:2 g5:4 f#5:4', 'e5:2 d5:2 c5:4 g4:8',
    'a4:2 c5:2 e5:2 a5:2 g5:4 e5:4', 'g5:3 a#5:3 g5:2 d#5:8', 'f#5:2 a5:2 d6:4 c6:2 a5:2 f#5:4', 'a5:4 c6:4 d6:4 -:4',
    'e6:6 d6:2 c6:4 g5:4', 'f#5:6 a5:2 d6:4 a5:4', 'b5:6 a5:2 f#5:4 d5:4', 'e5:3 g5:3 b5:2 e6:8',
    'e6:3 d6:3 c6:2 g5:4 e5:4', 'f5:3 a5:3 c6:2 a5:4 f5:4', 'd5:2 f#5:2 a5:2 d6:2 c6:2 a5:2 f#5:2 a5:2', 'g5:8 d5:2 g5:2 b5:4'];

  const SONGS = {
    title: {
      bpm: 104, loop: true,
      p1: 'd5:8 a4:4 f4:4 a#4:8 a4:4 g4:4 a4:6 g4:2 f4:4 e4:4 d4:12 -:4 f5:8 e5:4 d5:4 g5:8 f5:4 e5:4 f5:4 e5:4 d5:4 c#5:4 d5:12 -:4',
      p2: [arp4('d4', 'f4', 'a4', 2, 2), arp4('a#3', 'd4', 'f4', 2, 2), arp4('a3', 'c#4', 'e4', 2, 2), arp4('d4', 'f4', 'a4', 2, 2),
        arp4('d4', 'f4', 'a4', 2, 2), arp4('g3', 'a#3', 'd4', 2, 2), arp4('a3', 'c#4', 'e4', 2, 2), arp4('d4', 'f4', 'a4', 2, 2)].join(' '),
      tri: ['d2:16 a#1:16 a1:16 d2:16', drive('d2', 'd3'), drive('g1', 'g2'), drive('a1', 'a2'), drive('d2', 'd3')].join(' '),
      pad: 'd3+f3+a3+d4:16 a#2+d3+f3+a#3:16 a2+c#3+e3+a3:16 d3+f3+a3+d4:16 d3+f3+a3+d4:16 g2+a#2+d3+g3:16 a2+c#3+e3+a3:16 d3+f3+a3+d4:16',
      dr: [rep('u:4 -:4 u:2 u:2 t:4', 3), 'w:16', FOURX, FOUR, FOUR, FILLR].join(' '),
      echo: { delay: 4, vol: 0.3 },
    },
    stage1: {
      bpm: 176, loop: true, echo: { delay: 3, vol: 0.32 },
      p1: contrastLead(S1C, S1, [
        'd5:2 d5:1 e5:1 f5:2 d5:2 a5:3 g5:1 f5:2 e5:2', 'd5:1 c5:1 d5:2 a4:2 d5:2 f5:2 e5:2 d5:2 c5:2',
        'a#4:2 d5:2 f5:2 a#5:4 a5:2 g5:2 f5:2', 'g5:3 f5:1 e5:2 c5:2 e5:2 g5:2 c6:4',
        'd5:2 d5:1 e5:1 f5:2 d5:2 a5:3 g5:1 f5:2 e5:2', 'f5:2 g5:2 a5:2 d6:4 c6:2 a5:2 f5:2',
        'a#5:2 a5:2 g5:2 f5:2 g5:2 a5:2 a#5:2 d6:2', 'c#6:4 a5:2 e5:2 c#5:2 e5:2 a5:4',
        'g5:3 a#5:1 d6:4 c6:2 a#5:2 a5:2 g5:2', 'a5:2 a#5:2 a5:2 g5:2 f5:4 d5:4',
        'a5:3 f5:1 d5:2 f5:2 a5:2 d6:2 c6:2 a5:2', 'd6:6 c6:1 a#5:1 a5:4 f5:4',
        'f5:2 a#5:2 d6:2 f6:4 d6:2 a#5:2 f5:2', 'e5:2 g5:2 c6:2 e6:4 d6:2 c6:2 a#5:2',
        'a5:2 c#6:2 e6:2 a6:4 g6:2 f6:2 e6:2', 'c#6:2 a5:2 e5:2 c#5:2 a4:4 -:4',
      ]),
      p2: harmonyP2(S1C, S1, ['d', 'e', 'f', 'g', 'a', 'a#', 'c'], castleReply), tri: chordBass(S1C, S1B, drive), pad: chordPad(S1C, S1), dr: section() + ' ' + sectionB(),
      bridge: ['d4:8 f4:4 a4:4', 'a4:6 g4:2 f4:8', 'a#4:8 d5:4 a#4:4', 'c5:6 a#4:2 g4:4 e4:4', 'f4:8 a4:4 d5:4', 'd5:6 c5:2 a4:8', 'a#4:4 a4:4 g4:4 f4:4', 'e4:12 -:4',
        'g4:8 a#4:4 d5:4', 'd5:6 c5:2 a#4:8', 'a4:8 f4:4 d4:4', 'f4:6 e4:2 d4:8', 'a#4:4 d5:4 f5:8', 'e5:6 d5:2 c5:4 g4:4', 'a4:8 c#5:4 e5:4', 'e5:4 c#5:4 a4:4 -:4'],
    },
    stage2: {
      bpm: 166, loop: true, echo: { delay: 3, vol: 0.35 },
      p1: contrastLead(S2C, S2, [
        'a4:2 c5:2 e5:2 a5:3 g5:1 e5:2 c5:2 e5:2', 'd5:2 e5:2 c5:2 a4:2 b4:2 c5:2 b4:2 g4:2',
        'a4:2 c5:2 f5:4 e5:2 d5:2 c5:4', 'b4:2 d5:2 g5:4 f5:2 e5:2 d5:4',
        'e5:3 e5:1 a5:2 e5:2 c6:3 b5:1 a5:2 g5:2', 'a5:2 g5:2 e5:2 c5:2 d5:2 e5:2 c5:2 a4:2',
        'g#4:2 b4:2 e5:2 g#5:4 f5:2 e5:2 d5:2', 'b4:4 g#4:4 e4:4 -:2 e5:2',
        'f5:3 e5:1 d5:2 a4:2 d5:2 f5:2 a5:4', 'g5:2 f5:2 e5:2 d5:2 e5:4 f5:4',
        'e5:3 d5:1 c5:2 a4:2 c5:2 e5:2 a5:4', 'b5:2 a5:2 g5:2 e5:2 a5:8',
        'c6:3 b5:1 a5:2 f5:2 a5:2 c6:2 f6:4', 'd6:3 c6:1 b5:2 g5:2 b5:2 d6:2 g6:4',
        'e6:2 d6:2 b5:2 g#5:2 b5:2 g#5:2 e5:2 d5:2', 'b4:2 e5:2 g#5:2 b5:2 e6:8',
      ]),
      p2: harmonyP2(S2C, S2, ['a', 'b', 'c', 'd', 'e', 'f', 'g'], cryptReply), tri: chordBass(S2C, S2B, drive), pad: chordPad(S2C, S2), dr: section() + ' ' + sectionB(),
      bridge: ['e4:8 a4:4 c5:4', 'b4:6 a4:2 e4:8', 'f4:8 a4:4 c5:4', 'd5:6 c5:2 b4:4 g4:4', 'a4:8 c5:4 e5:4', 'e5:6 d5:2 c5:8', 'b4:4 g#4:4 e4:4 g#4:4', 'b4:12 -:4',
        'd5:8 f5:4 d5:4', 'a4:6 g4:2 f4:8', 'e4:8 a4:4 c5:4', 'c5:6 b4:2 a4:8', 'a4:4 c5:4 f5:8', 'g5:6 f5:2 d5:4 b4:4', 'e5:8 d5:4 b4:4', 'g#4:4 b4:4 e5:4 -:4'],
    },
    stage3: {
      bpm: 184, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: contrastLead(S3C, S3, [
        'e5:2 g5:2 b5:2 e6:3 d6:1 b5:2 g5:2 b5:2', 'a5:2 g5:2 f#5:2 e5:2 f#5:2 g5:2 a5:2 b5:2',
        'c6:3 b5:1 a5:2 g5:2 e5:2 g5:2 c6:4', 'd6:3 c6:1 b5:2 a5:2 f#5:2 a5:2 d6:4',
        'e6:2 e6:1 e6:1 d6:2 b5:2 e6:2 g6:2 f#6:2 e6:2', 'd6:2 b5:2 g5:2 b5:2 e5:4 g5:4',
        'f#5:2 a5:2 b5:2 d#6:4 c#6:2 b5:2 a5:2', 'f#6:4 d#6:4 b5:4 f#5:4',
        'a5:3 c6:1 e6:4 d6:2 c6:2 b5:2 a5:2', 'c6:2 b5:2 a5:2 g5:2 a5:4 e5:4',
        'g5:3 b5:1 e6:4 d6:2 b5:2 a5:2 g5:2', 'f#5:2 g5:2 a5:2 b5:2 e5:8',
        'e6:2 c6:2 g5:2 c6:2 e6:2 g6:2 e6:2 c6:2', 'f#6:2 d6:2 a5:2 d6:2 f#6:2 a6:2 f#6:2 d6:2',
        'd#6:2 f#6:2 b6:4 a6:2 f#6:2 d#6:2 b5:2', 'b5:4 a5:2 g5:2 f#5:4 d#5:4',
      ]),
      p2: harmonyP2(S3C, S3, ['e', 'f#', 'g', 'a', 'b', 'c', 'd'], spireReply), tri: chordBass(S3C, S3B, drive), pad: chordPad(S3C, S3), dr: section() + ' ' + sectionB(),
      bridge: ['b4:8 g4:4 e4:4', 'g4:6 a4:2 b4:8', 'c5:8 e5:4 c5:4', 'd5:6 c5:2 a4:4 f#4:4', 'e4:8 g4:4 b4:4', 'e5:6 d5:2 b4:8', 'd#5:4 b4:4 f#4:4 b4:4', 'f#4:12 -:4',
        'a4:8 c5:4 e5:4', 'e5:6 d5:2 c5:8', 'b4:8 g4:4 e4:4', 'g4:6 f#4:2 e4:8', 'g4:4 c5:4 e5:8', 'f#5:6 e5:2 d5:4 a4:4', 'b4:8 d#5:4 f#5:4', 'f#5:4 d#5:4 b4:4 -:4'],
    },
    boss: {
      bpm: 192, loop: true, echo: { delay: 2, vol: 0.28 },
      p1: [
        'd5:1 d5:1 d6:2 d5:1 d5:1 c6:2 d5:1 d5:1 a#5:2 a5:2 g#5:2', 'a5:2 f5:2 d5:2 f5:2 a5:2 d6:2 f6:4',
        'd#5:1 d#5:1 d#6:2 d#5:1 d#5:1 c#6:2 d#5:1 d#5:1 b5:2 a#5:2 a5:2', 'a#5:2 g5:2 d#5:2 g5:2 a#5:2 d#6:2 g6:4',
        'f6:2 e6:2 d6:2 a5:2 f6:2 e6:2 d6:2 a5:2', 'g6:2 f6:2 e6:2 c#6:2 a5:4 e5:4',
        'c#6:1 d6:1 e6:2 c#6:1 d6:1 e6:2 f6:2 e6:2 d6:2 c#6:2', 'e6:4 c#6:4 a5:4 e5:2 g5:2',
      ].join(' '),
      p2: [rep('d4:1 d5:1', 16), rep('d#4:1 d#5:1', 16), rep('d4:1 d5:1', 16), rep('c#4:1 c#5:1', 16)].join(' '),
      tri: [drive('d2', 'd3'), drive('d2', 'd3'), drive('d#2', 'd#3'), drive('d#2', 'd#3'), drive('d2', 'd3'), drive('d2', 'd3'), drive('c#2', 'c#3'), drive('c#2', 'c#3')].join(' '),
      pad: 'd3+f3+a3:32 d#3+g3+a#3:32 d3+f3+a3:32 c#3+e3+g#3:32',
      dr: [FOURX, DK, FOUR, FILLS, DK, DK, DK, FILLR].join(' '),
      bridge: ['d4:6 d4:2 f4:4 a4:4', 'a4:12 f4:4', 'd#4:6 d#4:2 g4:4 a#4:4', 'a#4:12 g4:4', 'd5:4 a4:4 f4:4 a4:4', 'd5:8 c5:4 a4:4', 'c#5:6 c#5:2 e5:4 g#4:4', 'g#4:8 e4:4 c#4:4'],
    },
    // Shanty im 6/8-Takt: Das Akkordeon antwortet auf den zweiten Pulsschlag; wenn die Singstimme
    // eine Oktave höher ausschmückt, trägt es die langen Töne und lässt den Läufen Platz.
    sea: {
      bpm: 176, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: ['a4:3 d5:3 d5:2 e5:1 f5:3', 'e5:3 d5:3 a4:6', 'g4:3 c5:3 c5:2 d5:1 e5:3', 'd5:3 c5:3 g4:6',
        'a4:3 d5:3 f5:2 e5:1 d5:3', 'f5:3 a5:3 g5:2 f5:1 e5:3', 'e5:3 c#5:3 a4:3 b4:3', 'c#5:3 e5:3 a5:6',
        'c5:3 f5:3 f5:2 g5:1 a5:3', 'g5:3 e5:3 c5:6', 'd5:3 f5:3 a5:2 g5:1 f5:3', 'f5:3 d5:3 a#4:6',
        'a4:3 c#5:3 e5:3 g5:3', 'f5:3 e5:3 d5:6', 'e5:3 c#5:2 d5:1 e5:3 a4:3', 'd5:6 a4:2 c#5:2 e5:2',
        'd5:1 e5:1 f5:2 a5:2 d6:3 c6:1 a5:2', 'f5:2 a5:2 d6:2 f6:3 e6:1 d6:2', 'e5:1 f5:1 g5:2 c6:2 e6:3 d6:1 c6:2', 'g5:2 c6:2 e6:2 g6:4 e6:2',
        'f6:2 e6:1 d6:1 a5:2 d6:2 f5:2 a5:2', 'd6:3 e6:1 f6:2 a6:4 g6:2', 'e6:2 c#6:1 a5:1 e5:2 a5:2 c#6:2 e6:2', 'g6:3 f6:1 e6:2 c#6:4 a5:2',
        'a5:2 c6:2 f6:2 a6:3 g6:1 f6:2', 'g6:2 e6:2 c6:2 g5:2 c6:2 e6:2', 'f6:2 d6:1 a5:1 f5:2 a5:2 d6:2 f6:2', 'f6:3 d6:1 a#5:2 f5:2 a#5:2 d6:2',
        'c#6:2 e6:2 a6:2 g6:2 f6:2 e6:2', 'f6:2 e6:2 d6:2 a5:4 f5:2', 'e5:1 f5:1 g5:1 a5:1 c#6:2 e6:2 g6:2 e6:2', 'd6:6 a5:2 f5:2 e5:2'].join(' '),
      p2: SEA_C.map((c, i) => { const [r, m, f] = SEA[c]; return i % 2 ? `-:3 ${m}:3 ${f}:4 ${m}:2` : `${r}:3 -:3 ${f}:3 ${m}:3`; }).join(' ') + ' ' +
        SEA_C.map((c, i) => { const [r, m, f] = SEA[c]; return i % 2 ? `${m}:4 ${r}:2 ${f}:6` : `${r}:6 ${m}:3 ${f}:3`; }).join(' '),
      tri: SEA_C.map(c => { const [lo, hi] = SEA_B[c]; return `${lo}:2 ${lo}:1 ${hi}:2 ${lo}:1 ${lo}:2 ${lo}:1 ${hi}:2 ${lo}:1`; }).join(' ') + ' ' + // Galopp
        SEA_C.map(c => { const [lo, hi] = SEA_B[c]; return rep(`${lo}:1 ${lo}:1 ${hi}:1`, 4); }).join(' '), // pumpend
      pad: rep(SEA_C.map(c => SEA[c].join('+') + ':12').join(' '), 2),
      // Schlagzeug im 12/8-Shuffle wie Melodie, Galopp und Arpeggien: vier Schläge zu je drei Schritten – Bassdrum auf 1 und 3,
      // Snare auf 2 und 4, Becken auf den Shuffle-Achteln; im B-Teil schiebt ein Vorschlag-Kick vor jede Snare
      dr: SEA_C.map((c, i) => i % 4 === 3 ? 'k:2 h:1 s:2 h:1 k:1 h:1 s:1 t:1 t:1 u:1' : i % 8 === 0 ? 'x:2 h:1 s:2 h:1 k:2 h:1 s:2 o:1' : 'k:2 h:1 s:2 h:1 k:2 h:1 s:2 o:1').join(' ') + ' ' +
        SEA_C.map((c, i) => i === 15 ? 'k:2 h:1 s:2 h:1 t:1 u:1 w:4' : i % 4 === 3 ? 'k:2 k:1 s:2 s:1 k:1 s:1 s:1 t:1 t:1 u:1' : i % 8 === 0 ? 'x:2 k:1 s:2 h:1 k:2 k:1 s:2 o:1' : 'k:2 k:1 s:2 h:1 k:2 k:1 s:2 o:1').join(' '),
    },
    // Miniboss auf dem Schiff: der lila Tentakel
    kraken: {
      bpm: 172, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: ['d5:3 a4:3 d5:2 e5:1 f5:3', 'e5:3 d5:3 c#5:3 a4:3', 'd5:3 f5:3 a#5:2 a5:1 g5:3', 'f5:3 e5:3 c#5:6',
        'd5:2 d5:1 a5:3 a5:2 g5:1 f5:3', 'g5:3 f5:3 e5:3 d5:3', 'g5:3 a#5:3 d6:3 a#5:3', 'a5:3 g#5:3 a5:6',
        'a#5:3 f5:3 d5:2 f5:1 a#5:3', 'c6:3 g5:3 e5:2 g5:1 c6:3', 'd6:3 c6:3 a5:3 f5:3', 'e5:3 f5:3 d5:6',
        'd5:3 g5:3 a#5:2 a5:1 g5:3', 'a#5:3 a5:3 g5:3 d5:3', 'c#6:3 a5:3 e5:3 g5:3', 'a5:3 e5:3 c#5:3 a4:3'].join(' '),
      p2: KR_C.map(c => { const [a, b, d] = KR[c]; return rep(`${a}:1 ${b}:1 ${d}:1`, 4); }).join(' '),
      tri: KR_C.map(c => { const [lo, hi] = KR_B[c]; return `${lo}:2 ${lo}:1 ${hi}:2 ${lo}:1 ${lo}:2 ${lo}:1 ${hi}:2 ${lo}:1`; }).join(' '),
      pad: KR_C.map(c => KR[c].join('+') + ':12').join(' '),
      dr: KR_C.map((c, i) => i % 4 === 3 ? 'k:2 h:1 s:2 h:1 t:1 t:1 u:1 s:1 u:1 q:1' : (i % 8 === 0 ? 'x:2 h:1 s:2 h:1 k:2 k:1 s:2 h:1' : 'k:2 h:1 s:2 h:1 k:2 k:1 s:2 h:1')).join(' '),
    },
    // Siegesfanfare nach dem Miniboss, danach geht die Musik des Raums weiter
    fanfare: {
      bpm: 150, loop: false,
      p1: 'a4:2 d5:2 f#5:2 a5:4 f#5:2 a5:2 d6:10 -:8',
      p2: 'f#4:2 a4:2 d5:2 f#5:4 d5:2 f#5:2 a5:10 -:8',
      tri: 'd3:6 a2:6 d2:12 -:8',
      pad: 'd3+f#3+a3:16 d3+f#3+a3+d4:16',
      dr: 'k:2 s:2 k:2 s:4 k:2 k:2 c:10 -:8',
    },
    // Glasturm, Brücke und Thronsaal: Orgel-Toccata (e-Moll, 152 BPM) – Choral über rauschenden 16teln, dann ein
    // rhythmischer B-Teil mit 32tel-Arpeggien; Pedalbass in treibenden 16teln, Pauken auf der Eins
    chapel: {
      bpm: 164, loop: true, echo: { delay: 3, vol: 0.32 },
      p1: ['b4:8 e5:4 g5:4', 'f#5:4 e5:4 d#5:4 e5:4', 'c5:8 e5:4 a5:4', 'g5:4 f#5:4 d#5:8',
        'e5:8 b5:4 g5:4', 'e5:4 g5:4 c6:8', 'b5:4 a5:4 g5:4 e5:4', 'f#5:12 -:4',
        'd5:8 g5:4 b5:4', 'a5:4 f#5:4 d5:8', 'e5:4 g5:4 b5:4 e6:4', 'd6:4 c6:4 b5:4 g5:4',
        'a5:8 c6:4 e6:4', 'd#6:4 c6:4 b5:4 a5:4', 'g5:4 f#5:4 e5:8', 'd#5:8 f#5:4 b4:4',
        'e5:2 g5:2 b5:2 e6:4 d6:2 b5:2 g5:2', 'f#5:2 g5:2 a5:2 b5:2 g5:2 e5:2 b4:4', 'c6:2 b5:2 a5:2 e5:2 a5:2 c6:2 e6:4', 'd#6:2 c6:2 b5:2 f#5:2 d#5:4 b4:4',
        'g5:2 b5:2 e6:4 g6:4 f#6:2 e6:2', 'e6:2 g6:2 c6:2 e6:2 g5:2 c6:2 e5:4', 'a5:2 c6:2 e6:2 a6:4 g6:2 f#6:2 e6:2', 'f#6:4 d#6:4 b5:4 a5:4',
        'g5:2 b5:2 d6:4 b5:2 d6:2 g6:4', 'f#6:2 e6:2 d6:2 a5:2 f#5:2 a5:2 d6:4', 'e6:3 f#6:1 g6:4 f#6:2 e6:2 d#6:2 e6:2', 'c6:2 e6:2 g6:4 e6:2 c6:2 g5:4',
        'a5:2 c6:2 e6:2 c6:2 a5:2 e5:2 c5:4', 'b4:2 d#5:2 f#5:2 b5:4 a5:2 g5:2 f#5:2', 'g5:4 f#5:2 e5:2 b5:4 e6:4', 'd#6:4 b5:4 f#5:4 d#5:4'].join(' '),
      p2: CH_C.map(c => toccata(...CH[c])).join(' ') + ' ' + CH_C.map(c => arp3f(...CH[c])).join(' '),
      tri: rep(CH_C.map(c => { const lo = CH_B[c]; return drive(lo, lo.replace(/\d/, d => +d + 1)); }).join(' '), 2), // Orgelpedal in 16teln
      pad: rep(CH_C.map(c => CH[c].join('+') + ':16').join(' '), 2),
      dr: rep([PFOUR, DK, FOUR, FILLS, PFOUR, DK, DK, FILLP].join(' '), 2) + ' ' + sectionB(), // galoppierende Kick schon im Choral-Teil
    },
    // Der Graf – Bosslied (d-Moll, 152 BPM): Pauken-Wirbel und Orgel-Toccata-Auftakt (gemeinfreies Motiv), verminderter Akkord löst
    // sich nach d-Moll auf, Gong; dann der Kampf: eigene Melodie, Orgel-Stakkato, rauschende Toccata-16tel, Pedalgalopp, Chor,
    // Pauken; Höhepunkt eine Oktave höher über vollen Orgelakkorden, 32tel, Doppel-Kick, Glocken, Riser zurück zum Anfang
    count: {
      bpm: 152, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: ['a5:1 g5:1 a5:4 -:2 g5:1 f5:1 e5:1 d5:1 c#5:4', 'd5:8 -:8', 'a4:1 g4:1 a4:4 -:2 g4:1 f4:1 e4:1 d4:1 c#4:4', 'd4:8 -:4 a3:1 d4:1 f4:1 a4:1',
        'd5:4 a5:4 f5:2 e5:2 d5:2 a4:2', 'a#4:4 f5:4 d5:2 c5:2 a#4:2 f4:2', 'g4:2 a#4:2 d5:4 g5:4 f5:2 d5:2', 'e5:6 c#5:2 a4:4 e5:4',
        'f5:4 a5:4 d6:4 c6:2 a5:2', 'a#5:4 f5:2 d5:2 a#5:4 a5:2 g5:2', 'g5:4 e5:4 c#5:4 a#4:4', 'a4:2 c#5:2 e5:2 a5:2 c#6:4 a5:4',
        'd6:6 c6:2 a5:4 f5:4', 'c6:4 a5:2 f5:2 c6:4 a5:4', 'g5:4 e5:2 c5:2 g5:4 e5:2 g5:2', 'a5:6 f5:2 d5:8',
        'd5:2 f5:2 a#5:4 d6:4 c6:2 a#5:2', 'a#5:2 a5:2 g5:4 d5:4 g5:4', 'c#6:4 e6:4 a5:4 g5:2 e5:2', 'c#5:8 e5:4 a5:4',
        'd6:8 e6:4 f6:4', 'g6:8 f6:4 d6:4', 'f6:8 d6:4 a#5:4', 'c#6:8 e6:8',
        'f6:4 e6:4 d6:4 a5:4', 'a#5:4 d6:4 g6:8', 'e6:4 c#6:4 a5:4 e6:4', 'a6:12 -:4'].join(' '),
      p2: ['-:16', rep('d4:1 f4:1 a4:1 d5:1', 4), '-:16', rep('c#4:1 e4:1 g4:1 a#4:1', 2) + ' ' + rep('d4:1 f4:1 a4:1 d5:1', 2)].join(' ') + ' ' +
        CT_C.map(c => toccata(...CT[c])).join(' ') + ' ' + CT_C2.map(c => arp3f(...CT[c])).join(' '),
      tri: 'a1:16 d2:16 a1:16 c#2:8 d2:8 ' + CT_C.map(c => gallop(CT_B[c], CT_B[c].replace(/\d/, d => +d + 1))).join(' ') + ' ' +
        CT_C2.map(c => drive(CT_B[c], CT_B[c].replace(/\d/, d => +d + 1))).join(' '),
      org: 'a2+a3:16 d2+a2+d3+f3+a3+d4:16 a1+a2:16 c#3+e3+g3+a#3:8 d3+f3+a3+d4:8 ' + // Auftakt: Orgelpunkt, volles d-Moll, verminderter Akkord
        CT_C.map(c => { const v = CT_O[c]; return `${v}:2 -:2 ${v}:2 -:2 ${v}:4 ${v}:2 -:2`; }).join(' ') + ' ' + // Stakkato
        CT_C2.map(c => CT_B[c].replace(/\d/, d => +d) + '+' + CT_O[c] + ':16').join(' '), // Höhepunkt: volle Akkorde mit Pedal
      pad: 'd3+f3+a3:32 a2+c#3+e3:16 d3+f3+a3:16 ' + CT_C.map(c => CT[c].join('+') + ':16').join(' ') + ' ' + CT_C2.map(c => CT[c].join('+') + ':16').join(' '),
      dr: ['p:1 -:7 p:1 p:1 p:1 p:1 p:1 p:1 p:1 p:1', 'g:1 -:15', 'p:1 -:7 p:1 p:1 p:1 p:1 p:1 p:1 p:1 p:1', 'g:1 -:11 t:1 t:1 u:1 u:1'].join(' ') + ' ' +
        rep([GFOUR, FOUR, FOUR, FILLS, PFOUR, FOUR, FOUR, FILLP].join(' '), 2) + ' ' +
        [GDKD, DKD, DKD, DKD, BDKD, DKD, DKD, 'k:1 h:1 s:1 h:1 p:1 p:1 p:1 p:1 w:8'].join(' '),
    },
    // Sonnenkathedrale und Sonnenturm: Sonnenaufgang – Fanfaren-Auftakt mit Kathedralglocken, Gong, Orgel und Chor; A-Teil mit
    // Heldenmelodie über getragenen Orgelakkorden, Harfen-Achteln und Galopp; B-Teil einen Ganzton höher mit 32tel-Sonnenstrahlen;
    // Brücke im Halftime mit langen Tönen, Paukenwirbel und Riser, endet auf A-Dur und führt zurück nach D-Dur
    sun: {
      bpm: 168, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: ['a4:2 d5:2 f#5:2 a5:10', 'e5:2 a5:2 c#6:2 e6:10', 'f#5:2 b5:2 d6:2 f#6:10', 'g6:4 f#6:4 e6:4 d6:4'].join(' ') + ' ' + SUN_A + ' ' + tp(SUN_A, 2) + ' ' +
        ['g#6:8 e6:8', 'e6:8 c#6:8', 'b5:8 e6:8', 'd#6:8 f#6:8', 'g#6:8 e6:4 c#6:4', 'c#6:8 e6:8', 'f#6:8 d#6:8', 'e6:8 c#6:4 a5:4'].join(' '),
      p2: SD_I.map(c => arp4(...SD[c], 2, 2)).join(' ') + ' ' + SD_C.map(c => arp4(...SD[c], 2, 2)).join(' ') + ' ' +
        tp(SD_C.map(c => arp3f(...SD[c])).join(' '), 2) + ' ' + SBR_C.map(c => arp3(...SBR[c])).join(' '),
      tri: 'd2:16 c#2:16 b1:16 g1:16 ' + SD_C.map(c => gallop(...SD_B[c])).join(' ') + ' ' + tp(SD_C.map(c => drive(...SD_B[c])).join(' '), 2) + ' ' +
        SBR_C.map(c => `${SBR_B[c][0]}:8 ${SBR_B[c][1]}:8`).join(' '),
      org: SD_I.map(c => SD_O[c] + ':16').join(' ') + ' ' + SD_C.map(c => SD_O[c] + ':16').join(' ') + ' ' +
        tp(SD_C.map(c => { const v = SD_O[c]; return `${v}:4 ${v}:4 ${v}:4 ${v}:4`; }).join(' '), 2) + ' ' + SBR_C.map(c => SBR_O[c] + ':16').join(' '),
      pad: SD_I.map(c => SD[c].join('+') + ':16').join(' ') + ' ' + SD_C.map(c => SD[c].join('+') + ':16').join(' ') + ' ' +
        tp(SD_C.map(c => SD[c].join('+') + ':16').join(' '), 2) + ' ' + SBR_C.map(c => SBR[c].join('+') + ':16').join(' '),
      dr: ['g:1 -:15', 'p:1 -:15', 'b:1 -:15', 'p:1 -:7 p:1 p:1 p:1 p:1 p:1 p:1 p:1 p:1'].join(' ') + ' ' + section() + ' ' + sectionB() + ' ' +
        [HALFG, HALF, HALF, HALF, HALFG, HALF, HALF, 'p:1 p:1 p:1 p:1 p:1 p:1 p:1 p:1 w:8'].join(' '),
    },
    // Bibliothek und Uhrturm: Cembalo-Toccata mit Ohrwurm-Melodie, im B-Teil 32tel-Arpeggien und galoppierende Kick
    library: {
      bpm: 172, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: contrastLead(LB_C, LB, [
        'a5:2 e5:1 a5:1 c6:2 b5:2 a5:2 e5:2 c5:2 e5:2', 'g#5:2 e5:1 g#5:1 b5:2 a5:2 g#5:2 e5:2 b4:2 e5:2',
        'a5:2 c6:2 e6:3 d6:1 c6:2 b5:2 a5:2 g#5:2', 'b5:2 g5:2 d5:2 g5:2 b5:4 a5:2 g5:2',
        'a5:2 f5:1 a5:1 c6:2 a5:2 f6:4 e6:2 d6:2', 'e6:3 d6:1 c6:2 g5:2 e5:2 g5:2 c6:4',
        'd6:2 c6:2 a5:2 f5:2 d5:2 f5:2 a5:2 d6:2', 'b5:4 g#5:4 e5:4 g#5:2 b5:2',
        'c6:2 b5:2 a5:2 e5:2 a5:3 b5:1 c6:4', 'd6:2 c6:2 a5:2 f5:2 d6:3 e6:1 f6:4',
        'g6:2 f6:2 d6:2 b5:2 g5:2 b5:2 d6:4', 'e6:2 d6:2 c6:2 g5:2 e5:4 c6:4',
        'a5:2 c6:2 f6:4 e6:2 d6:2 c6:2 a5:2', 'f6:2 e6:2 d6:2 a5:2 f5:2 a5:2 d6:4',
        'e6:2 d6:2 b5:2 g#5:2 e6:2 g#6:2 b6:4', 'g#6:4 e6:2 b5:2 g#5:4 e5:4',
      ]),
      p2: LB_C.map(c => toccata(...LB[c])).join(' ') + ' ' + LB_C.map(c => arp3f(...LB[c])).join(' '),
      tri: chordBass(LB_C, LB_B, drive), pad: chordPad(LB_C, LB), dr: section() + ' ' + sectionB(),
    },
    expo: {
      bpm: 196, loop: true, echo: { delay: 3, vol: 0.28 },
      p1: rep(['a5:6 f5:3 d5:3', 'e5:3 f5:3 a5:6', 'c#6:6 b5:3 a5:3', 'g5:6 e5:6', 'd6:6 a#5:3 g5:3', 'a5:3 a#5:3 d6:6', 'f6:6 e6:3 d6:3', 'a5:12',
        'f6:6 d6:3 a#5:3', 'c6:3 d6:3 f6:6', 'g6:6 f6:3 d6:3', 'e6:6 c#6:6', 'd6:4 f6:4 a6:4', 'a#6:6 a6:3 g6:3', 'e6:4 g6:4 c#6:4', 'd6:12',
        'c6:6 a5:3 f5:3', 'g5:3 a5:3 c6:6', 'e6:6 d6:3 c6:3', 'g5:12', 'd6:6 a#5:3 f5:3', 'g5:3 a5:3 a#5:6', 'a5:4 c6:4 f6:4', 'e6:6 c#6:6',
        'f6:6 e6:3 d6:3', 'a5:3 d6:3 f6:6', 'g6:6 f6:3 d6:3', 'a#5:6 d6:6', 'g#5:6 b5:3 d6:3', 'e6:6 d6:3 b5:3', 'c#6:4 e6:4 g6:4', 'a6:6 g6:3 e6:3'].join(' '), 2),
      p2: EX_C.map(c => { const [a, b, d] = EX[c]; return rep(`${a}:1 ${b}:1 ${d}:1 ${b}:1`, 3); }).join(' ') + ' ' + // 16tel-Arpeggien
        EX_C.map(c => Array.from({ length: 24 }, (_, i) => EX[c][i % 3] + ':0.5').join(' ')).join(' '), // 32tel im B-Teil
      tri: EX_C.map(c => { const [lo, hi] = EX_B[c]; return rep(`${lo}:2 ${lo}:1 ${hi}:1`, 3); }).join(' ') + ' ' + // Galopp
        EX_C.map(c => { const [lo, hi] = EX_B[c]; return rep(`${lo}:1 ${lo}:1 ${hi}:1 ${lo}:1`, 3); }).join(' '), // pumpend
      pad: rep(EX_C.map(c => EX[c].join('+') + ':12').join(' '), 2),
      // Walzer „Bumm-tss-tss“: Bassdrum nur auf der Eins (nur sie duckt die Melodie), auf 2 und 3 ein offenes Becken, dazwischen
      // leise Hi-Hat; Fill alle acht Takte. Vorher lagen Kick+Snare auch auf 2 und 3 (Melodie pumpte dreimal je Takt) und im
      // B-Teil ein Doppel-Kick in Dauer-16teln – das nervte. B-Teil jetzt: Snare auf 2 und 3, Hi-Hat in 16teln, keine Kick-Flut
      dr: EX_C.map((c, i) => i % 8 === 7 ? 'k:2 h:2 s:2 t:1 t:1 u:1 u:1 s:2' : i % 8 === 0 ? 'x:2 h:2 o:2 h:2 o:2 h:2' : 'k:2 h:2 o:2 h:2 o:2 h:2').join(' ') + ' ' +
        EX_C.map((c, i) => i === 31 ? 'k:2 h:2 s:2 w:6' : i % 8 === 7 ? 'k:2 s:1 s:1 s:2 t:1 t:1 u:1 u:1 s:2' : i % 8 === 0 ? 'x:2 h:1 h:1 s:2 h:2 s:2 h:1 h:1' : 'k:2 h:1 h:1 s:2 h:2 s:2 h:1 h:1').join(' '),
    },
    amt: {
      bpm: 150, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: AW_L.join(' '),
      p2: AW_C.map(c => `-:4 ${AW[c][1]}:4 ${AW[c][2]}:4`).join(' '),
      tri: AW_C.map(c => `${AW_B[c]}:4 -:8`).join(' '),
      pad: AW_C.map(c => AW[c].join('+') + ':12').join(' '),
      dr: AW_C.map((c, i) => AW_TYPE[i % 4 === 3 ? 2 : i % 2]).join(' '), // Schreibmaschine, Zeilenglocke, Wagenrücklauf – jede Phrase gleich
    },
    posthorn: {
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.22 },
      p1: PH_L.join(' '),
      p2: PH_C.map(c => `-:2 ${PH[c][1]}:2 -:2 ${PH[c][2]}:2 -:2 ${PH[c][1]}:2 -:2 ${PH[c][2]}:2`).join(' '),
      tri: PH_C.map(c => `${PHB[c][0]}:4 ${PHB[c][1]}:4 ${PHB[c][0]}:4 ${PHB[c][1]}:4`).join(' '),
      pad: PH_C.map(c => PH[c].join('+') + ':16').join(' '),
      dr: PH_C.map((c, i) => PH_DR[i % 8 === 7 ? 1 : 0]).join(' '),
    },
    reisswolf: {
      bpm: 168, loop: true, echo: { delay: 3, vol: 0.2 },
      p1: RW_L.join(' '),
      p2: RW_C.map(c => `${RWC[c][0]}:2 ${RWC[c][2]}:2 ${RWC[c][1]}:2 ${RWC[c][2]}:2 ${RWC[c][0]}:2 ${RWC[c][2]}:2 ${RWC[c][1]}:2 ${RWC[c][2]}:2`).join(' '),
      tri: RW_C.map(c => `${RWB[c]}:2 ${RWB[c]}:1 ${RWB[c]}:1 ${RWB[c]}:2 ${RWB[c]}:1 ${RWB[c]}:1 ${RWB[c]}:2 ${RWB[c]}:1 ${RWB[c]}:1 ${RWB[c]}:2 ${RWB[c]}:1 ${RWB[c]}:1`).join(' '),
      pad: RW_C.map(c => RWC[c].join('+') + ':16').join(' '),
      dr: RW_C.map((c, i) => RW_DR[i % 8 === 7 ? 1 : 0]).join(' '),
    },
    dienstweg: {
      bpm: 176, loop: true, echo: { delay: 3, vol: 0.2 },
      p1: DW_L.join(' '),
      p2: DW_C.map(c => `${DW[c][0]}:2 ${DW[c][2]}:2 ${DW[c][1]}:2 ${DW[c][2]}:2 ${DW[c][0]}:2 ${DW[c][2]}:2 ${DW[c][1]}:2 ${DW[c][2]}:2`).join(' '),
      tri: DW_C.map(c => { const b = DWB[c], o = up8(b); return `${b}:2 ${o}:2 ${b}:2 ${o}:2 ${b}:2 ${o}:2 ${b}:2 ${o}:2`; }).join(' '),
      pad: DW_C.map(c => DW[c].join('+') + ':16').join(' '),
      dr: DW_C.map((c, i) => DW_DR[i % 8 === 7 ? 1 : 0]).join(' '),
    },
    warteschleife: {
      bpm: 100, loop: true, echo: { delay: 2, vol: 0.12 },
      p1: WS_L.join(' '),
      p2: WS_C.map(c => `-:2 ${WS[c][1]}:2 ${WS[c][2]}:2 -:2 -:2 ${WS[c][1]}:2 ${WS[c][2]}:2 -:2`).join(' '),
      tri: WS_C.map(c => { const b = WSB[c]; return `${b}:6 ${b}:2 ${up8(b)}:6 ${b}:2`; }).join(' '),
      pad: WS_C.map(c => WS[c].join('+') + ':16').join(' '),
      dr: WS_C.map(() => WS_DR).join(' '),
    },
    sternwarte: {
      bpm: 92, loop: true, echo: { delay: 3, vol: 0.35 },
      p1: SW_L.join(' '),
      p2: SW_C.map(c => { const n = SW[c]; return `${n[0]}:2 ${n[1]}:2 ${n[2]}:2 ${up8(n[0])}:2 ${n[2]}:2 ${n[1]}:2 ${n[0]}:2 ${n[1]}:2`; }).join(' '),
      tri: SW_C.map(c => `${SWB[c]}:8 ${up8(SWB[c])}:8`).join(' '),
      pad: SW_C.map(c => SW[c].join('+') + ':16').join(' '),
      dr: SW_C.map((c, i) => (i % 8 === 7 ? 'b:4 h:4 h:2 h:2 o:4' : 'd:4 h:2 h:2 c:4 h:2 o:2')).join(' '),
    },
    sternbild: {
      bpm: 160, loop: true, echo: { delay: 3, vol: 0.25 },
      p1: SB_L.join(' '),
      p2: SB_C.map(c => { const n = SB[c]; return [0, 1, 2, 3].map(() => `${n[0]}:1 ${n[1]}:1 ${n[2]}:1 ${n[1]}:1`).join(' '); }).join(' '),
      tri: SB_C.map(c => { const b = SBB[c], o = up8(b); return [0, 1, 2, 3].map(() => `${b}:2 ${o}:1 ${b}:1`).join(' '); }).join(' '),
      org: SB_C.map(c => SB[c].join('+') + ':16').join(' '),
      dr: SB_C.map((c, i) => SB_DR[i % 8 === 7 ? 1 : 0]).join(' '),
    },
    arie: { // Primadonna Ottilie (Zwischengegnerin im Zuschauerraum, js/diva.js)
      bpm: 120, loop: true, bar: 12, echo: { delay: 3, vol: 0.3 },
      p1: AR_L.join(' '),
      p2: AR_C.map(c => `-:4 ${AR[c][1]}:2 -:2 ${AR[c][2]}:2 -:2`).join(' '),
      tri: AR_C.map(c => `${AR_B[c]}:4 -:8`).join(' '),
      pad: AR_C.map(c => AR[c].join('+') + ':12').join(' '),
      dr: AR_C.map((c, i) => i === 15 ? 'p:2 p:2 p:2 p:2 x:4' : i % 4 === 3 ? 'p:4 p:2 p:2 p:4' : 'p:4 -:8').join(' '),
    },
    traumlab: { // Traumlabyrinth hinter dem Schlafspiegel (js/laby.js)
      bpm: 100, loop: true, bar: 12, echo: { delay: 3, vol: 0.36 },
      p1: TL_L.join(' '),
      p2: TL_C.map(c => { const [a, b, d] = TL[c]; return `${a}:2 ${b}:2 ${d}:2 ${b}:2 ${d}:2 ${b}:2`; }).join(' '),
      tri: TL_C.map(c => `${TL_B[c]}:4 -:8`).join(' '),
      pad: TL_C.map(c => TL[c].join('+') + ':12').join(' '),
      dr: TL_C.map((c, i) => (i % 8 === 7 ? 'b:4 -:8' : i % 2 ? '-:8 z:2 -:2' : 'p:4 -:8')).join(' '),
    },
    kessel: { // Kesselrennen: Dampfkarts auf vier Strecken (js/kart.js)
      bpm: 152, loop: true, echo: { delay: 3, vol: 0.24 },
      p1: KZ_L.join(' '),
      p2: KZ_C.map((c, i) => { const [a, b, d] = KZ[c]; return i >= 16 && i < 24 ? `-:2 ${b}+${d}:2 -:2 ${b}+${d}:2 -:2 ${a}+${d}:2 -:2 ${b}+${d}:2` : Array.from({ length: 16 }, (_, j) => [a, b, d, b][j % 4] + ':1').join(' '); }).join(' '),
      tri: KZ_C.map(c => oct(KZ_B[c], up8(KZ_B[c]), 4)).join(' '),
      pad: KZ_C.map(c => KZ[c].join('+') + ':16').join(' '),
      dr: KZ_C.map((c, i) => i === 0 ? 'x:4 h:2 s:2 h:2 k:2 s:2 h:2' : i === 31 ? 'k:4 s:2 s:2 s:2 s:2 x:4' : i % 8 === 7 ? 'k:2 s:1 s:1 s:2 s:2 t:2 t:2 u:2 u:2' : 'k:2 h:2 s:2 h:2 k:2 k:2 s:2 h:2').join(' '),
    },
    tango: { // Kleiderschrank Kunibert (Zwischengegner in Zimmer 13, js/schrank.js)
      bpm: 112, loop: true, echo: { delay: 3, vol: 0.26 },
      p1: TG_L.join(' '),
      p2: TG_C.map((c, i) => { const [a, b, d] = TG[c]; return i % 4 === 3 ? `${b}:2 -:2 ${d}:2 -:2 ${b}:2 -:2 ${d}:1 ${b}:1 -:2` : `${a}+${d}:2 -:2 ${b}:2 -:2 ${a}+${d}:2 -:2 ${b}:2 -:2`; }).join(' '),
      tri: TG_C.map(c => { const [r, f] = TG_B[c]; return `${r}:3 ${r}:1 ${f}:2 ${r}:2 ${r}:3 ${r}:1 ${f}:2 ${r}:2`; }).join(' '),
      pad: TG_C.map(c => TG[c].join('+') + ':16').join(' '),
      dr: TG_C.map((c, i) => i === 15 ? 't:2 t:2 u:2 u:2 s:2 s:2 x:4' : i % 4 === 3 ? 'k:3 c:1 s:2 c:2 k:2 s:2 s:2 o:2' : 'k:3 c:1 s:2 c:2 k:3 c:1 s:2 c:2').join(' '),
    },
    sturm: { // Kirchturmhahn Kasimir (Zwischengegner auf der Himmelsbrücke, js/kirchhahn.js)
      bpm: 126, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: ST_L.join(' '),
      p2: ST_C.map(c => { const [a, b, d] = ST[c]; return `${a}:2 ${b}:2 ${d}:2 ${b}:2 ${a}:2 ${b}:2 ${d}:2 ${b}:2`; }).join(' '),
      tri: ST_C.map(c => { const r = ST_B[c]; return `${r}:6 ${r}:2 ${up8(r)}:4 ${r}:4`; }).join(' '),
      pad: ST_C.map(c => ST[c].join('+') + ':16').join(' '),
      dr: ST_C.map((c, i) => i === 15 ? 'p:2 p:2 p:2 p:2 u:2 u:2 x:4' : i % 4 === 3 ? 'k:4 s:2 s:2 p:2 p:2 p:2 p:2' : 'k:4 h:2 h:2 s:4 h:2 k:2').join(' '),
    },
    olm: { // Grottenolm Gustav (Zwischengegner im Unterirdischen Kanal, js/olm.js) – leise, damit man lauschen mag
      bpm: 100, loop: true, echo: { delay: 3, vol: 0.34 },
      p1: OL_L.join(' '),
      p2: OL_C.map(c => { const [a, b] = OL[c]; return `-:2 ${a}:1 -:5 -:2 ${b}:1 -:5`; }).join(' '),
      tri: OL_C.map(c => { const [a, b, d] = OL_B[c]; return `${a}:2 -:2 ${b}:2 -:2 ${d}:2 -:2 ${b}:2 -:2`; }).join(' '),
      pad: OL_C.map(c => OL[c].join('+') + ':16').join(' '),
      dr: OL_C.map((c, i) => i === 15 ? 'p:2 p:2 p:2 p:2 -:4 x:4' : i % 4 === 3 ? 'p:4 -:4 c:2 -:2 c:2 c:2' : 'c:2 -:6 c:2 -:2 h:2 -:2').join(' '),
    },
    umland: { // Die Grafschaft Krat (Oberwelt, js/umland.js)
      bpm: 120, loop: true, echo: { delay: 3, vol: 0.26 },
      p1: UL_L.join(' '),
      p2: UL_C.map(c => { const [a, b, d] = UL[c]; return `${a}:2 ${b}:2 ${d}:2 ${b}:2 ${a}:2 ${b}:2 ${d}:2 ${b}:2`; }).join(' '),
      tri: UL_C.map(c => { const r = UL_B[c]; return `${r}:4 -:2 ${r}:2 ${up8(r)}:4 ${r}:4`; }).join(' '),
      pad: UL_C.map(c => UL[c].join('+') + ':16').join(' '),
      dr: UL_C.map((c, i) => i === 31 ? 'k:4 s:4 x:8' : i % 8 === 7 ? 'k:4 s:2 s:2 t:2 t:2 u:2 u:2' : 'k:4 h:2 h:2 s:4 h:2 h:2').join(' '),
    },
    mariachi: { // Knochenkapelle (js/kapelle.js)
      bpm: 150, loop: true, bar: 12, echo: { delay: 3, vol: 0.2 },
      p1: MR_L.join(' '),
      p2: MR_C.map((c, i) => { const [a, b, d] = MR[c]; return i % 2 ? `-:2 ${b}:2 -:2 ${d}:2 -:2 ${b}:2` : `-:2 ${b}:2 ${d}:2 -:2 ${b}:2 ${d}:2`; }).join(' '),
      tri: MR_C.map((c, i) => { const [r, f] = MR_B[c]; return i % 2 ? `${r}:4 ${f}:4 ${r}:4` : `${r}:6 ${f}:6`; }).join(' '),
      pad: MR_C.map(c => MR[c].join('+') + ':12').join(' '),
      dr: MR_C.map((c, i) => i === 31 ? 'k:2 s:2 s:2 t:2 u:2 x:2' : i % 8 === 7 ? 'k:2 c:2 s:2 c:2 s:2 s:2' : i % 2 ? 'k:2 c:2 k:2 c:2 k:2 c:2' : 'k:2 c:2 c:2 k:2 c:2 c:2').join(' '),
    },
    insel: { // Mondinsel: Wegkarte (js/pfad.js)
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.24 },
      p1: IN_L.join(' '),
      p2: IN_C.map(c => { const [a, b, d] = IN[c]; return `${a}:2 ${b}:2 ${d}:2 ${b}:2 ${a}:2 ${b}:2 ${d}:2 ${b}:2`; }).join(' '),
      tri: IN_C.map(c => { const r = IN_B[c]; return `${r}:2 -:2 ${up8(r)}:2 -:2 ${r}:2 -:2 ${up8(r)}:2 -:2`; }).join(' '),
      pad: IN_C.map(c => IN[c].join('+') + ':16').join(' '),
      dr: IN_C.map((c, i) => i === 31 ? 'k:2 s:2 k:2 s:2 t:2 t:2 x:4' : i % 8 === 7 ? 'k:2 h:2 s:2 s:2 t:2 t:2 u:2 u:2' : 'k:2 h:2 s:2 h:2 k:2 h:2 s:2 h:2').join(' '),
    },
    dorf: { // Dorf Unkenbrunn: Unkenwalzer (js/dorf.js)
      bpm: 150, loop: true, echo: { delay: 3, vol: 0.2 },
      p1: DF_L.join(' '),
      p2: DF_C.map(c => { const [a, b, d] = DF[c]; return `-:4 ${b}:2 ${d}:2 ${a}:2 ${d}:2`; }).join(' '),
      tri: DF_C.map(c => { const r = DF_B[c]; return `${r}:4 -:4 ${up8(r)}:2 -:2`; }).join(' '),
      pad: DF_C.map(c => DF[c].join('+') + ':12').join(' '),
      dr: DF_C.map((c, i) => i === 47 ? 'k:4 s:2 s:2 t:2 x:2' : i % 8 === 7 ? 'k:4 s:4 s:2 s:2' : 'k:4 h:4 h:4').join(' '),
    },
    burgboss: { // Klötzchenburg, Paradeplatz: Feldmarschall Federkern (js/burg.js)
      bpm: 148, loop: true, echo: { delay: 3, vol: 0.22 },
      p1: FM_L.join(' '),
      p2: FM_C.map(c => { const [a, b, d] = FM[c]; return `-:2 ${b}+${d}:2 -:2 ${b}+${d}:2 -:2 ${a}+${d}:2 -:2 ${b}+${d}:2`; }).join(' '),
      tri: FM_C.map(c => { const r = FM_B[c]; return `${r}:2 -:2 ${up8(r)}:2 -:2 ${r}:2 -:2 ${up8(r)}:2 -:2`; }).join(' '),
      pad: FM_C.map(c => FM[c].join('+') + ':16').join(' '),
      dr: FM_C.map((c, i) => i === 31 ? 's:1 s:1 s:1 s:1 s:1 s:1 s:1 s:1 k:4 x:4' : i % 4 === 3 ? 'k:2 s:1 s:1 s:2 s:2 k:2 s:2 t:2 t:2' : 'k:4 s:2 s:2 k:4 s:2 s:2').join(' '),
    },
    burg: { // Klötzchenburg: Spieluhrmarsch (js/burg.js)
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.2 },
      p1: BG_L.join(' '),
      p2: BG_C.map(c => { const [a, b, d] = BG[c]; return `-:2 ${b}+${d}:2 -:2 ${b}+${d}:2 -:2 ${a}+${d}:2 -:2 ${b}+${d}:2`; }).join(' '),
      tri: BG_C.map(c => { const r = BG_B[c]; return `${r}:4 -:4 ${up8(r)}:4 -:4`; }).join(' '),
      pad: BG_C.map(c => BG[c].join('+') + ':16').join(' '),
      dr: BG_C.map((c, i) => i === 31 ? 'k:4 s:2 s:2 s:2 s:2 x:4' : i % 8 === 7 ? 'k:4 s:4 s:2 s:2 s:4' : 'k:4 s:4 k:4 s:4').join(' '),
    },
    gaukler: { // Mondfeste: Lunatus, der Mondgaukler (js/gaukler.js)
      bpm: 168, loop: true, echo: { delay: 3, vol: 0.22 },
      p1: GK_L.join(' '),
      p2: GK_C.map(c => { const [a, b, d] = GK[c]; return `-:2 ${b}+${d}:2 -:2 ${b}+${d}:2 -:2 ${a}+${d}:2 -:2 ${b}+${d}:2`; }).join(' '),
      tri: GK_C.map(c => { const r = GK_B[c]; return `${r}:2 -:2 ${up8(r)}:2 -:2 ${r}:2 -:2 ${up8(r)}:2 -:2`; }).join(' '),
      pad: GK_C.map(c => GK[c].join('+') + ':16').join(' '),
      dr: GK_C.map((c, i) => i === 31 ? 'k:2 s:2 s:2 s:2 t:2 t:2 x:4' : i % 8 === 7 ? 'k:2 s:2 k:2 s:2 s:2 s:2 t:2 u:2' : 'k:2 h:2 s:2 h:2 k:2 h:2 s:2 h:2').join(' '),
    },
    palast: { // Moorpalast: Pförtner Granitus (js/waechter.js)
      bpm: 136, loop: true, echo: { delay: 3, vol: 0.25 },
      p1: GR_L.join(' '),
      p2: GR_C.map(c => { const [a, b, d] = GR[c]; return `${a}:2 ${b}:2 ${d}:2 ${b}:2 ${a}:2 ${b}:2 ${d}:2 ${b}:2`; }).join(' '),
      tri: GR_C.map(c => { const r = GR_B[c]; return `${r}:2 ${r}:2 ${up8(r)}:2 ${r}:2 ${r}:2 ${r}:2 ${up8(r)}:2 ${r}:2`; }).join(' '),
      pad: GR_C.map(c => GR[c].join('+') + ':16').join(' '),
      dr: GR_C.map((c, i) => i === 31 ? 'k:2 s:2 s:2 s:2 t:2 t:2 x:4' : i % 8 === 7 ? 'k:2 s:2 k:2 s:2 t:2 t:2 u:2 u:2' : 'k:2 h:2 s:2 h:2 k:2 k:2 s:2 h:2').join(' '),
    },
    polka: { // Totengräber Theobald (Zwischengegner im Gruftgang, js/totengraeber.js)
      bpm: 152, loop: true, echo: { delay: 3, vol: 0.22 },
      p1: TB_L.join(' '),
      p2: TB_C.map(c => { const [a, b, d] = TB[c]; return `-:2 ${b}:2 -:2 ${d}:2 -:2 ${b}:2 -:2 ${d}:2`; }).join(' '),
      tri: TB_C.map(c => { const [r, f] = TB_B[c]; return `${r}:2 -:2 ${f}:2 -:2 ${r}:2 -:2 ${f}:2 -:2`; }).join(' '),
      pad: TB_C.map(c => TB[c].join('+') + ':16').join(' '),
      dr: TB_C.map((c, i) => i === 31 ? 'k:2 h:2 s:2 h:2 x:4 -:4' : i % 8 === 7 ? 'k:2 s:2 s:2 s:2 t:2 t:2 u:2 u:2' : i >= 16 ? 'k:2 c:2 s:2 c:2 k:2 c:2 s:2 c:2' : 'k:2 h:2 s:2 h:2 k:2 h:2 s:2 h:2').join(' '),
    },
    walross: { // Walross Waldemar (Zwischengegner im Eiskeller, js/walross.js)
      bpm: 150, loop: true, bar: 12, echo: { delay: 3, vol: 0.26 },
      p1: WR_L.join(' '),
      p2: WR_C.map(c => `-:4 ${WR[c][1]}:2 -:2 ${WR[c][2]}:2 -:2`).join(' '),
      tri: WR_C.map((c, i) => `${i % 2 ? up8(WR_B[c]) : WR_B[c]}:4 -:8`).join(' '),
      pad: WR_C.map(c => WR[c].join('+') + ':12').join(' '),
      dr: WR_C.map((c, i) => i === 31 ? 'k:2 h:2 s:2 w:6' : i % 8 === 7 ? 'k:2 h:2 s:2 t:1 t:1 u:1 u:1 s:2' : 'k:2 h:2 o:2 h:2 o:2 h:2').join(' '),
    },
    kuckuck: { // Kuckucksuhr (Nebenboss links an der Zeigerkammer)
      bpm: 156, loop: true, echo: { delay: 3, vol: 0.28 },
      p1: KU_L.join(' '),
      p2: KU_C.map(c => `-:4 ${KU[c][1]}:2 -:2 ${KU[c][2]}:2 -:2`).join(' '),
      tri: KU_C.map(c => `${KU_B[c]}:4 -:8`).join(' '),
      pad: KU_C.map(c => KU[c].join('+') + ':12').join(' '),
      dr: KU_C.map((c, i) => i % 8 === 7 ? 'd:4 y:2 y:2 b:4' : i >= 16 ? 'd:4 y:2 h:2 s:2 y:2' : 'd:4 y:2 y:2 y:2 y:2').join(' '),
    },
    uhrwerk: { // Uhrwerk-Toccata (Glockenstuhl, Zeigerkammer, Kuckucksuhr)
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.24 },
      p1: UW_L.join(' '),
      p2: UW_C.map((c, i) => { const [a, b, d] = UW[c]; return i >= 16 && i < 32 ? `${a}:2 ${d}:2 ${b}:2 ${d}:2 ${a}:2 ${d}:2 ${b}:2 ${d}:2` : `${a}:1 ${b}:1 ${d}:1 ${b}:1 `.repeat(4).trim(); }).join(' '),
      tri: UW_C.map((c, i) => { const b = UW_B[c], o = up8(b); return i >= 16 && i < 32 ? `${b}:6 ${b}:2 ${o}:8` : `${b}:4 ${o}:4 ${b}:4 ${o}:4`; }).join(' '),
      org: UW_C.map(c => UW[c].join('+') + ':16').join(' '),
      dr: UW_C.map((c, i) => i === 39 ? 'd:2 d:2 s:2 s:2 t:2 t:2 u:2 b:2' : i % 8 === 7 ? 'd:4 y:2 y:2 s:2 s:2 b:4' : i >= 16 && i < 32 ? 'd:4 y:2 y:2 y:4 y:2 y:2' : i >= 32 ? 'd:2 y:2 d:2 y:2 s:4 y:2 y:2' : 'd:4 y:2 y:2 d:4 y:2 y:2').join(' '),
    },
    mondmeer: {
      bpm: 84, loop: true, echo: { delay: 4, vol: 0.38 },
      p1: MM_L.join(' '),
      p2: MM_C.map(c => { const n = MM[c]; return `-:3 ${n[2]}:1 -:3 ${up8(n[0])}:1 -:3 ${n[1]}:1 -:3 ${n[2]}:1`; }).join(' '),
      tri: MM_C.map(c => `${MMB[c]}:12 ${up8(MMB[c])}:4`).join(' '),
      pad: MM_C.map(c => MM[c].join('+') + ':16').join(' '),
      dr: MM_C.map((c, i) => (i % 8 === 7 ? 'b:8 h:4 o:4' : 'd:4 h:4 c:4 h:2 h:2')).join(' '),
    },
    mondboss: {
      bpm: 168, loop: true, echo: { delay: 3, vol: 0.25 },
      p1: MB_L.join(' '),
      p2: MB_C.map(c => { const n = MB[c]; return [0, 1, 2, 3].map(() => `${n[0]}:1 ${n[1]}:1 ${n[2]}:1 ${n[1]}:1`).join(' '); }).join(' '),
      tri: MB_C.map(c => { const b = MBB[c], o = up8(b); return [0, 1, 2, 3].map(() => `${b}:2 ${o}:1 ${b}:1`).join(' '); }).join(' '),
      pad: MB_C.map(c => MB[c].join('+') + ':16').join(' '),
      dr: MB_C.map((c, i) => MB_DR[i % 8 === 7 ? 1 : 0]).join(' '),
    },
    amtsmarsch: {
      bpm: 150, loop: true, echo: { delay: 3, vol: 0.25 },
      p1: AM_L.join(' '),
      p2: AM_C.map(c => `-:2 ${AM[c][1]}:2 -:2 ${AM[c][2]}:2 -:2 ${AM[c][1]}:2 -:2 ${AM[c][2]}:2`).join(' '),
      tri: AM_C.map(c => `${AM_B[c][0]}:4 ${AM_B[c][1]}:4 ${AM_B[c][0]}:4 ${AM_B[c][1]}:4`).join(' '),
      pad: AM_C.map(c => AM[c].join('+') + ':16').join(' '),
      dr: AM_C.map((c, i) => (i === 0 || i === 8 ? AM_DR[2] : i === 7 || i === 15 ? AM_DR[3] : AM_DR[i % 4 === 3 ? 1 : 0])).join(' '),
    },
    fahrstuhl: {
      bpm: 116, loop: true, echo: { delay: 3, vol: 0.2 },
      p1: FS_L.join(' '),
      p2: FS_C.map(c => { const n = FS[c]; return `${n[1]}:3 ${n[2]}:3 ${n[3]}:4 ${n[2]}:2 ${n[1]}:4`; }).join(' '),
      tri: FS_C.map(c => `${FS_B[c][0]}:6 ${FS_B[c][1]}:2 ${FS_B[c][1]}:6 ${FS_B[c][0]}:2`).join(' '),
      pad: FS_C.map(c => FS[c].join('+') + ':16').join(' '),
      dr: FS_C.map((c, i) => FS_DR[i % 2]).join(' '),
    },
    galopp: {
      bpm: 200, loop: true, echo: { delay: 3, vol: 0.3 },
      p1: MO_L.join(' '),
      p2: MO_C.map((c, i) => (i < 24 ? arp3 : arp3f)(...MO[c])).join(' '),
      tri: MO_C.map(c => oct(MO_B[c][0], MO_B[c][1], 4)).join(' '),
      pad: MO_C.map(c => MO[c].join('+') + ':16').join(' '),
      dr: section() + ' ' + sectionB(),
    },
    hotel: {
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.32 },
      p1: HW_P1.join(' '),
      p2: HW_C.map(c => `-:4 ${HW[c][1]}:4 ${HW[c][2]}:4`).join(' '),
      tri: HW_C.map(c => `${HW_B[c]}:12`).join(' '),
      pad: HW_C.map(c => HW[c].join('+') + ':12').join(' '),
    },
    clear: {
      bpm: 150, loop: false,
      p1: 'd5:2 f5:2 a5:2 d6:6 c6:2 a#5:2 a5:2 c#6:2 d6:8',
      p2: 'a4:2 d5:2 f5:2 a5:6 a5:2 f5:2 e5:2 e5:2 f#5:8',
      tri: 'd3:12 a2:8 d3:8',
      dr: 'k:2 s:2 k:2 s:6 k:2 k:2 k:2 s:2 c:8',
    },
    names: { // Namenseingabe der Bestenliste: kurze, flotte Arcade-Schleife in D-Dur
      bpm: 132, loop: true, echo: { delay: 3, vol: 0.28 },
      p1: 'd5:2 f#5:2 a5:2 f#5:2 d5:2 f#5:2 a5:4 b5:2 a5:2 g5:2 e5:2 c#5:2 e5:2 g5:4 a5:2 g5:2 f#5:2 d5:2 a4:2 d5:2 f#5:4 e5:2 f#5:2 g5:2 e5:2 c#5:4 d5:4',
      p2: [arp4('d4', 'f#4', 'a4'), arp4('g3', 'b3', 'd4'), arp4('a3', 'c#4', 'e4'), arp4('d4', 'f#4', 'a4')].join(' '),
      tri: [drive('d2', 'd3'), drive('g1', 'g2'), drive('a1', 'a2'), drive('d2', 'd3')].join(' '),
      dr: rep('k:2 h:2 s:2 h:2', 8),
    },
    over: {
      bpm: 90, loop: false,
      p1: 'a4:4 g4:4 f4:4 e4:4 d4:12',
      p2: 'f4:4 e4:4 d4:4 c#4:4 a3:12',
      tri: 'd3:16 a2:4 d2:8',
      dr: '-:28',
    },
    ending: {
      bpm: 116, loop: true, echo: { delay: 4, vol: 0.3 },
      p1: 'f#5:4 a5:4 d6:8 b5:4 a5:4 g5:8 e5:4 f#5:4 g5:4 a5:4 f#5:16 d6:4 c#6:4 b5:8 g5:4 a5:4 b5:8 a5:4 g5:4 f#5:4 e5:4 d5:16',
      p2: [arp4('d4', 'f#4', 'a4', 2, 2), arp4('g3', 'b3', 'd4', 2, 2), arp4('a3', 'c#4', 'e4', 2, 2), arp4('d4', 'f#4', 'a4', 2, 2),
        arp4('b3', 'd4', 'f#4', 2, 2), arp4('g3', 'b3', 'd4', 2, 2), arp4('a3', 'c#4', 'e4', 2, 2), arp4('d4', 'f#4', 'a4', 2, 2)].join(' '),
      tri: [oct('d2', 'd3'), oct('g1', 'g2'), oct('a1', 'a2'), oct('d2', 'd3'), oct('b1', 'b2'), oct('g1', 'g2'), oct('a1', 'a2'), oct('d2', 'd3')].join(' '),
      dr: [ROCKX, rep('k:2 h:2 s:2 h:2 k:2 k:2 s:2 o:2', 6), FILL].join(' '),
    },
  };

  // ---------------- Arrangeur (seit 20261113) ----------------
  // Rückmeldung: „alle BGM-Stücke haben einen zu kurzen Loop und könnten variantenreicher, orchestraler sein“. Jedes Schleifenlied
  // wird beim Laden zu einer langen Form ausgebaut: mehrere Durchgänge desselben Materials, jeder anders instrumentiert, einer
  // in einer anderen Tonart mit einem neuen Thema, das aus den Akkorden entsteht. Der erste Durchgang bleibt das Original
  // (kurze Begegnungen klingen wie bisher; das Taktduell liest weiter die Originalspur). Neue Spuren: fl (Flöte), hrp (Harfe),
  // str (Streicher), brs (Blech), tmp (Pauke, gestimmt auf den Bass), glk (Glockenspiel).
  //   A Original · B Kammer (Flöte führt, Harfe begleitet, kaum Schlagzeug) bzw. bei Bossliedern Streicher mit vollem Schlagzeug
  //   C Brücke (Quarte höher: Blechthema aus den Akkorden, Streicher liegen darüber) · D Tutti (Melodie mit Streichern,
  //   Glockenspiel und Pauken) · E Mollterz höher (Streicher und Flöte) · F Zwischenspiel ohne Melodie · G Original mit Flöte
  // Länge: Lieder ab 40 s vier Durchgänge, ab 28 s fünf, kürzere acht.
  const DRIVE = new Set(['boss', 'boss2', 'kraken', 'count', 'mondboss', 'reisswolf', 'sternbild', 'dienstweg', 'amtsmarsch', 'galopp', 'arie', 'tango', 'sturm', 'walross', 'polka', 'palast']);
  const mOf = (n) => { const m = /^([a-g]#?)(-?\d)$/.exec(n); return m ? NN.indexOf(m[1]) + 12 * (+m[2] + 1) : null; };
  const nOf = (m) => NN[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  function arrange(s, name) {
    const evs = (str) => str.trim().split(/\s+/).map(tok => { const [n, l] = tok.split(':'); return [n, parseFloat(l || '1')]; });
    const total = (ev) => ev.reduce((a, e) => a + e[1], 0);
    const base = {};
    for (const k of ['p1', 'p2', 'tri', 'dr', 'pad', 'org']) if (s[k]) base[k] = evs(s[k]);
    if (!base.p1) return null;
    const L = total(base.p1);
    if (Object.values(base).some(ev => Math.abs(total(ev) - L) > 0.001) || L % 16) return null;
    const src = base.pad || base.org, hist = {};
    if (src) for (const e of src) hist[e[1]] = (hist[e[1]] || 0) + 1;
    const common = +(Object.keys(hist).sort((a, b) => hist[b] - hist[a])[0] || 16);
    const bar = s.bar || (common % 12 === 0 && common % 16 !== 0 && L % 12 === 0 ? 12 : 16), nb = L / bar;
    const mapN = (ev, fn) => ev.map(([n, l]) => [n === '-' ? n : n.split('+').map(x => { const m = mOf(x); return m === null ? x : nOf(fn(m)); }).join('+'), l]);
    const avg = (ev) => { let a = 0, w = 0; for (const [n, l] of ev) for (const x of n.split('+')) { const m = mOf(x); if (m !== null) { a += m * l; w += l; } } return w ? a / w : null; };
    const fit = (ev, lo, hi) => { const a = ev && avg(ev); if (a === null || a === undefined) return ev; let k = 0; while (a + k > hi) k -= 12; while (a + k < lo) k += 12; return k ? mapN(ev, m => m + k) : ev; };
    const T = (ev, k) => ev && mapN(ev, m => m + k);
    const near = (ev, k) => { if (!ev) return ev; const a = avg(ev); return a === null ? ev : fit(T(ev, k), a - 6, a + 6); }; // transponiert, bleibt aber in seiner Lage
    const atBars = (ev) => { // was klingt am Taktanfang? (Pause: der nächste Ton im Takt, sonst der vorige)
      const out = []; let i = 0, t = 0, last = null;
      for (let b = 0; b < nb; b++) {
        const t0 = b * bar;
        while (i < ev.length && t + ev[i][1] <= t0 + 0.001) { if (ev[i][0] !== '-') last = ev[i][0]; t += ev[i][1]; i++; }
        let n = null;
        for (let j = i, tt = t; j < ev.length && tt < t0 + bar - 0.001; tt += ev[j][1], j++) if (ev[j][0] !== '-') { n = ev[j][0]; break; }
        out.push(n || last);
      }
      return out;
    };
    const chords = src ? atBars(src).map(n => { const c = n ? n.split('+').map(mOf).filter(m => m !== null) : []; return c.length >= 2 ? c : null; }) : null;
    const roots = base.tri ? atBars(base.tri).map(n => (n ? mOf(n.split('+')[0]) : null)) : null;
    const reg = (ch, lo) => [...new Set(ch.map(m => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; }))].sort((a, b) => a - b);
    const N = (m, l) => [nOf(m), l];
    // Blechthema aus den Akkorden: viertaktige Phrasen (punktierter Abstieg, Aufstieg, Wechselnoten, langer Schlusston), die zweite Phrase setzt höher an
    const theme = (chs, lo) => chs.flatMap((ch, i) => {
      if (!ch) return [['-', bar]];
      const t = reg(ch, lo), a = t[0], b = t[1], c = t[Math.min(2, t.length - 1)], d = a + 12;
      const P = bar === 12
        ? [[N(c, 6), N(b, 6)], [N(a, 4), N(b, 4), N(c, 4)], [N(c, 4), N(d, 4), N(b, 4)], [N(b, 10), ['-', 2]], [N(d, 6), N(c, 6)], [N(b, 4), N(c, 4), N(d, 4)], [N(d, 4), N(c, 4), N(b, 4)], [N(a, 10), ['-', 2]]]
        : [[N(c, 6), N(b, 2), N(a, 4), N(b, 4)], [N(a, 4), N(b, 4), N(c, 8)], [N(c, 2), N(d, 2), N(c, 2), N(b, 2), N(a, 4), N(b, 4)], [N(b, 12), ['-', 4]],
          [N(d, 4), N(c, 4), N(b, 4), N(a, 4)], [N(b, 6), N(c, 2), N(d, 8)], [N(d, 2), N(c, 2), N(b, 2), N(c, 2), N(d, 4), N(c, 4)], [N(a, 12), ['-', 4]]];
      return P[i % 8];
    });
    const chorale = (chs, lo) => chs.map((ch, i) => (ch ? N(reg(ch, lo)[i % 4 < 2 ? 1 : Math.min(2, reg(ch, lo).length - 1)], bar) : ['-', bar])); // lange Töne (Zwischenspiel)
    const harp = (chs, lo) => chs.flatMap((ch) => { // gebrochene Akkorde in Achteln, hinauf und wieder herab
      if (!ch) return [['-', bar]];
      const t = reg(ch, lo), a = t[0], b = t[1], c = t[Math.min(2, t.length - 1)], d = a + 12;
      return (bar === 12 ? [a, b, c, d, c, b] : [a, b, c, d, c, b, a, b]).map(m => N(m, 2));
    });
    const sustain = (chs, lo) => { // Streicher: die beiden oberen Akkordtöne, gleiche Akkorde werden gebunden
      const out = [];
      for (const ch of chs) {
        const t = ch && reg(ch, lo), n = t ? nOf(t[t.length - 2]) + '+' + nOf(t[t.length - 1]) : '-';
        if (out.length && out[out.length - 1][0] === n && out[out.length - 1][1] < bar * 2) out[out.length - 1][1] += bar; else out.push([n, bar]);
      }
      return out;
    };
    const timp = (rs, full) => rs.flatMap((r, i) => {
      if (r === null) return [['-', bar]];
      let m = r; while (m < 36) m += 12; while (m > 47) m -= 12;
      if (!full) return i % 4 === 0 ? [N(m, bar)] : [['-', bar]];
      return i % 4 === 3 ? [['-', bar - 4], N(m, 2), N(m, 2)] : i % 2 === 0 ? [N(m, bar)] : [['-', bar]];
    });
    const cut = (ev, t0, t1) => { // Ausschnitt [t0, t1) einer Spur (angeschnittene Töne werden gekürzt)
      const out = []; let t = 0;
      for (const [n, l] of ev) { const a = Math.max(t, t0), b = Math.min(t + l, t1); if (b > a + 0.0001) out.push([t < t0 ? '-' : n, b - a]); t += l; }
      return out;
    };
    const lightEv = (ev) => ev.map(([n, l]) => ['hrzyo'.includes(n) ? n : '-', l]);
    const light = (dr) => (dr && nb >= 4 ? cut(lightEv(dr), 0, L - bar).concat([['w', bar]]) : dr && lightEv(dr)); // am Ende ein anschwellendes Rauschen in den nächsten Teil
    const pcsOf = (ch, k) => ch.map(c => (((c + k) % 12) + 12) % 12), pcOf = (m) => ((m % 12) + 12) % 12;
    const nearTone = (m, pcs) => { for (const d of [0, -1, 1, -2, 2, -3, 3]) if (pcs.includes(pcOf(m + d))) return m + d; return m; };
    // Glockenspiel: klingt lange nach, darum immer ein Akkordton (der nächste zum Melodieton)
    const glock = (p1) => atBars(p1).map((n, i) => { if (!n || i % 2) return ['-', bar]; const m = Math.min(96, mOf(n.split('+')[0]) + 12), ch = chords && chords[i]; return N(ch ? nearTone(m, pcsOf(ch, 0)) : m, bar); });
    // Melodie auf gehaltenen Orchesterstimmen: ein langer Ton einen Halbton neben dem Akkord reibt auf Streichern und Flöte viel härter
    // als auf der kurzen Pulswelle. Führt die Stimme allein, rückt er auf den nächsten Akkordton; spielt sie die Melodie nur mit
    // (rest), setzt sie dort aus und überlässt den Vorhalt der Melodiestimme
    const tame = (ev, k, rest) => {
      if (!ev || !chords) return ev; let t = 0;
      return ev.map(([n, l]) => {
        const t0 = t; t += l; if (n === '-' || l < 3 || n.includes('+')) return [n, l];
        const m = mOf(n), ch = chords[Math.min(nb - 1, Math.floor(t0 / bar))]; if (m === null || !ch) return [n, l];
        const pcs = pcsOf(ch, k), pc = pcOf(m);
        if (pcs.includes(pc) || !pcs.some(c => [1, 11].includes(pcOf(pc - c)))) return [n, l];
        return rest ? ['-', l] : [nOf(nearTone(m, pcs)), l];
      });
    };
    const cT = (k) => chords && chords.map(c => c && c.map(m => m + k)), rT = (k) => roots && roots.map(r => (r === null ? r : r + k));
    const drive = DRIVE.has(name), B = base;
    // eigene Mittelteil-Melodie (s.bridge, in der Grundtonart): füllt den Durchgang, wenn nötig mehrfach
    const own = s.bridge ? evs(s.bridge.join(' ')) : null, ownL = own ? total(own) : 0, reps = own && L % ownL === 0 ? L / ownL : 0;
    const br = reps ? T(Array(reps).fill(own).flat(), 5) : null;
    const KEY = { A: 0, B: 0, C: 5, D: 0, E: 3, F: 0, G: 0 }; // Tonart je Durchgang (Halbtöne über der Grundtonart)
    const SEC = {
      A: () => ({ ...B }),
      B: () => (drive
        ? { str: tame(fit(B.p1, 58, 74), 0), p2: B.p2, tri: B.tri, pad: B.pad, org: B.org, dr: B.dr, tmp: roots && timp(roots, true) }
        : { fl: tame(fit(B.p1, 70, 86), 0), hrp: chords ? harp(chords, 55) : B.p2, tri: B.tri, pad: B.pad, org: B.org, dr: light(B.dr), tmp: roots && timp(roots, false) }),
      C: () => ({ brs: br ? tame(fit(br, 53, 74), 5) : chords ? theme(cT(5), 55) : fit(T(B.p1, 5), 55, 72), fl: br && reps > 1 ? [['-', L / 2]].concat(cut(tame(fit(br, 70, 88), 5), L / 2, L)) : undefined,
        str: chords ? sustain(cT(5), 67) : undefined, hrp: chords ? harp(cT(5), 60) : undefined,
        p2: chords ? undefined : near(B.p2, 5), tri: near(B.tri, 5), pad: near(B.pad, 5), org: near(B.org, 5), dr: B.dr, tmp: roots && timp(rT(5), true) }),
      D: () => ({ p1: B.p1, str: tame(fit(T(B.p1, -12), 55, 76), 0, true), glk: glock(B.p1), p2: B.p2, tri: B.tri, pad: B.pad, org: B.org, dr: B.dr, tmp: roots && timp(roots, true) }),
      E: () => ({ str: tame(fit(T(B.p1, 3), 60, 79), 3), fl: tame(fit(T(B.p1, 3), 72, 88), 3), hrp: chords ? harp(cT(3), 55) : undefined, tri: near(B.tri, 3), pad: near(B.pad, 3), org: near(B.org, 3),
        dr: B.dr, tmp: roots && timp(rT(3), false) }),
      F: () => ({ brs: chords ? chorale(chords, 55) : undefined, hrp: chords ? harp(chords, 60) : B.p2, tri: B.tri, pad: B.pad, org: B.org,
        dr: B.dr && cut(lightEv(B.dr), 0, L / 2).concat(cut(B.dr, L / 2, L)), tmp: roots && timp(roots, true) }),
      G: () => ({ p1: B.p1, fl: tame(fit(B.p1, 70, 86), 0, true), glk: glock(B.p1), hrp: chords ? harp(chords, 55) : undefined, p2: chords ? undefined : B.p2, tri: B.tri, pad: B.pad, org: B.org,
        dr: B.dr, tmp: roots && timp(roots, false) }),
    };
    const secs = L * 15 / (s.bpm0 || s.bpm), plan = s.form || (secs >= 40 ? 'ABCD' : secs >= 28 ? 'ABCDE' : 'ABCDFEGD');
    const out = { bpm: s.bpm, loop: s.loop, echo: s.echo, form: plan };
    const parts = [...plan].map(c => SEC[c]());
    // Überleitung: wechselt der nächste Durchgang die Tonart, wird der letzte Takt zum Dominantseptakkord der neuen Tonart – Blech steigt
    // im Akkord auf, die Harfe läuft hinauf, die Pauke wirbelt, das Schlagzeug spielt ein Fill. Vorher sprang die Tonart unvermittelt
    [...plan].forEach((c, i) => {
      const nx = plan[(i + 1) % plan.length], r0 = roots && roots[0]; if (KEY[c] === KEY[nx] || r0 === null || r0 === undefined) return;
      const v = r0 + KEY[nx] + 7, tones = reg([v, v + 4, v + 7, v + 10], 55), part = parts[i], beats = bar / 4;
      const tail = (k, ev) => { part[k] = cut(part[k] || [['-', L]], 0, L - bar).concat(ev); };
      let bass = v; while (bass < 31) bass += 12; while (bass > 42) bass -= 12;
      let tim = v; while (tim < 36) tim += 12; while (tim > 47) tim -= 12;
      for (const k of ['p1', 'p2', 'fl', 'glk']) if (part[k]) tail(k, [['-', bar]]);
      if (part.pad) tail('pad', [[reg([v, v + 4, v + 7, v + 10], 52).map(nOf).join('+'), bar]]);
      if (part.org) tail('org', [[reg([v, v + 4, v + 7, v + 10], 52).map(nOf).join('+'), bar]]);
      if (part.tri) tail('tri', Array.from({ length: bar / 2 }, (_, j) => N(bass + (j % 2 ? 12 : 0), 2)));
      tail('brs', Array.from({ length: beats }, (_, j) => N(tones[j === beats - 1 ? 3 : j], 4)));
      tail('str', [[nOf(tones[2] + 12) + '+' + nOf(tones[3] + 12), bar]]);
      tail('hrp', Array.from({ length: bar / 2 }, (_, j) => N(tones[j % 4] + 12 * Math.floor(j / 4), 2)));
      tail('tmp', [['-', bar / 2]].concat(Array.from({ length: bar / 2 }, () => N(tim, 1))));
      if (part.dr) tail('dr', evs(bar === 12 ? 'k:2 h:2 s:2 t:1 t:1 u:1 u:1 s:1 s:1' : 'k:2 h:2 s:2 h:2 t:1 t:1 u:1 u:1 s:1 s:1 s:1 s:1'));
    });
    for (const k of TRACKS) {
      const ps = parts.map(p => p[k]);
      if (ps.every(x => !x || x.every(e => e[0] === '-'))) continue;
      out[k] = ps.map(x => (x || [['-', L]]).map(([n, l]) => n + ':' + l).join(' ')).join(' ');
    }
    return out;
  }

  function parse(str) {
    return str.trim().split(/\s+/).map(tok => {
      const [n, l] = tok.split(':');
      return { n, len: parseFloat(l || '1') };
    });
  }
  // Boss Phase 2: schneller und härter
  SONGS.boss2 = Object.assign({}, SONGS.boss, { bpm: 212, dr: [DKX, DK, DK, FILLR, DKX, DK, DK, FILLR].join(' ') });
  // Ruhiger (Rückmeldung: „etwas zu treibend und hektisch“): Erkundungslieder über 140 Schlägen pro Minute laufen 10 % langsamer,
  // Boss- und Jagdlieder 5 %; langsame Stücke und Fanfaren bleiben, wie sie sind. Die Form (Zahl der Durchgänge) richtet sich weiter
  // nach dem alten Tempo, damit kein Stück kürzer arrangiert wird. Taktduell und Ballsaal lesen das neue Tempo mit.
  for (const k in SONGS) { const s = SONGS[k]; if (s.bpm0) continue; s.bpm0 = s.bpm; if (s.loop && s.bpm > 140) s.bpm = Math.round(s.bpm * (DRIVE.has(k) ? 0.95 : 0.9)); }
  const parsed = {}, plain = {}; // parsed: was gespielt wird (lange Form), plain: das Original (Taktduell liest daraus die Noten)
  const build = (k, s) => {
    const tracks = TRACKS.filter(t => s[t]).map(t => ({ name: t, ev: parse(s[t]) }));
    const lens = tracks.map(t => t.ev.reduce((a, e) => a + e.len, 0));
    if (new Set(lens.map(l => Math.round(l * 100))).size > 1) console.warn('Songlänge ungleich', k, lens);
    const form = s.form || 'A', LV = DRIVE.has(k) ? { A: 1, B: 0.96, C: 1, D: 1.08, E: 1, F: 0.86, G: 1.04 } : { A: 1, B: 0.62, C: 0.92, D: 1.16, E: 0.95, F: 0.6, G: 1.05 }; // Lautstärke je Durchgang: leise Kammerteile, volles Tutti
    return { bpm: s.bpm, loop: s.loop, echo: s.echo, tracks, steps: lens[0], form, dyn: [...form].map(c => LV[c] || 1) };
  };
  for (const k in SONGS) {
    plain[k] = build(k, SONGS[k]);
    let a = null;
    try { a = SONGS[k].loop ? arrange(SONGS[k], k) : null; } catch (e) { console.warn('Arrangeur', k, e); }
    parsed[k] = a ? build(k, a) : plain[k];
  }

  let song = null, songName = null, pending = null, timer = null, tempoMul = 1, nextSong = null;
  let cursors = [];

  // Stereo wie beim SNES: jede Stimme hat ihren festen Platz im Panorama – Melodie halb links, Begleitung rechts, das Echo der
  // Melodie antwortet von der anderen Seite, die beiden Pad-Sägezähne liegen weit links und rechts, Becken und Toms verteilt.
  // Melodie- und Musikbus werden bei jedem Liedwechsel neu angelegt, darum je Bus ein eigener Satz Panner (bei Bedarf gebaut).
  const PAN = { p1: -0.45, p1c: 0.3, p2: 0.55, echo: 0.75, pb: -0.3, padL: -0.8, padR: 0.8, hat: 0.45, tomL: -0.5, tomR: 0.5,
    str: -0.3, brs: 0.3, fl: -0.5, hrp: 0.6, glk: 0.4, tmp: 0.15, str2: 0.05, brs2: 0.55 }; // Orchester: Streicher halb links, Blech halb rechts, Harfe rechts außen; str2/brs2: zweite Spieler im HD-Orchester
  let pans = null;
  // Adaptive Musik: das Schlagzeug läuft über einen eigenen Bus. Beim Erkunden spielt es zurückhaltend (60 %), sobald Gegner in
  // der Nähe sind oder ein Boss kämpft, schwillt es auf volle Stärke an (Audio8.intensity, von der Welt alle paar Bilder gesetzt)
  let drumBus = null, drumLvl = 1;
  function drumOut() {
    if (!drumBus || drumBus._to !== musicBus) { drumBus = ac.createGain(); drumBus.gain.value = drumLvl; drumBus.connect(musicBus); drumBus._to = musicBus; }
    return drumBus;
  }
  function intensity(x) {
    const v = 0.42 + 0.48 * Math.max(0, Math.min(1, x)); // Schlagzeug insgesamt etwas zurückgenommen (mehr Raum für die Harmonien)
    if (Math.abs(v - drumLvl) < 0.01) return;
    drumLvl = v;
    if (ac && drumBus) drumBus.gain.setTargetAtTime(v, ac.currentTime, v > drumBus.gain.value ? 0.25 : 1.2); // schnell hinauf, langsam zurück
  }
  function pan(key, bus) {
    if (!ac.createStereoPanner) return bus;
    if (!pans || pans.mel !== melBus || pans.mus !== musicBus || pans.dr !== drumBus) pans = { mel: melBus, mus: musicBus, dr: drumBus };
    const k = (bus === melBus ? 'm' : bus === drumBus && drumBus ? 'd' : 'u') + key;
    if (!pans[k]) { // davor √2: ein Mono-Ton, der vorher auf beiden Seiten voll lag, verliert im Panner sonst 3 dB gegen Bass und Schlagzeug
      const p = ac.createStereoPanner(), g = ac.createGain(); p.pan.value = PAN[key]; g.gain.value = Math.SQRT2; g.connect(p); p.connect(bus); pans[k] = g;
    }
    return pans[k];
  }
  // Sidechain: Melodie/Bass kurz absenken, wenn die Kick kommt
  function sidechain(t) {
    melBus.gain.setValueAtTime(0.88, t); // nur noch ein Hauch – das starke Pumpen klang nach Techno
    melBus.gain.linearRampToValueAtTime(1, t + 0.09);
  }
  let cueQ = [], songT0 = 0; // geplante Pauken-/Beckenschläge (Audiozeit) fürs Bild; Startzeit des laufenden Stücks
  // Hi-Hats auf den Sechzehntel-Nebenzeiten (ungerade Positionen) etwas leiser – fest, ohne Zufall (der wirkte wie Stolpern)
  const hatVel = (pos) => (Math.abs(pos % 2 - 1) < 0.01 ? 0.6 : 1); // Nebenzeiten deutlich leiser: weniger Gehetze
  function drum(n, t, dur, pos = 0) {
    const musicBus = drumOut(); // eigener Bus (adaptive Lautstärke)
    if (n === 'p' || n === 'x') { cueQ.push(t); if (cueQ.length > 32) cueQ.shift(); } // Pauke und Becken: Taktmarken fürs Bild (Ballsaal-Blitze)
    if (n === 'w') { // Riser: Rauschen schwillt an und steigt
      const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
      const g = ac.createGain(); g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.38, t + dur * 0.95); g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(f); f.connect(g); g.connect(musicBus); src.start(t); src.stop(t + dur + 0.02);
      return;
    }
    if (n === 'b' || n === 'g') { // Röhrenglocke in D (unharmonische Teiltöne, langer Ausklang); g: dazu Pauke und Becken – der Gong-Schlag
      [[1, 0.16], [2, 0.1], [2.76, 0.08], [5.4, 0.045], [8.9, 0.025]].forEach(([m, a]) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sine'; o.frequency.value = 293.66 * m;
        gg.gain.setValueAtTime(a, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 2.8 / Math.sqrt(m)); o.connect(gg); gg.connect(musicBus); o.start(t); o.stop(t + 2.9); });
      if (n === 'g') { cueQ.push(t); tone2('triangle', 120, 82, 0.55, 0.55, t); noise(0.18, 0.12, 'lowpass', 500, 120, t, musicBus); noise(1.3, 0.26, 'highpass', 5000, 2000, t, musicBus); }
      return;
    }
    if (n === 'r') { noise(0.06, 0.3, 'bandpass', 2000, 1100, t, musicBus); noise(0.06, 0.34, 'bandpass', 2000, 1100, t + dur / 2, musicBus); return; }
    if (n === 'y') { noise(0.022, 0.1, 'highpass', 6500, null, t, pan('hat', musicBus)); tone2('square', 2600, 2300, 0.008, 0.035, t, pan('hat', musicBus)); return; } // Schreibmaschinentaste
    if (n === 'z') noise(0.03, 0.1, 'highpass', 8000, null, t, pan('hat', musicBus));
    if (n === 'd') { // Doppel-Kick: kurz und trocken, ohne Sidechain (sonst pumpt die Musik bei 16teln)
      const o = osc('triangle'), g = ac.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.07);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.1);
      noise(0.012, 0.12, 'lowpass', 3000, null, t, musicBus);
      return;
    }
    if (n === 'k' || n === 'x' || n === 'q' || n === 'z') {
      sidechain(t);
      const o = osc('triangle'), g = ac.createGain();
      o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.85, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.16);
      noise(0.02, 0.25, 'lowpass', 2500, null, t, musicBus);
    }
    if (n === 'x' || n === 'c') noise(0.7, 0.22, 'highpass', 6000, 2500, t, musicBus);
    if (n === 's' || n === 'q') { noise(0.14, 0.3, 'bandpass', 1900, 900, t, musicBus); tone2('triangle', 240, 120, 0.06, 0.19, t, musicBus); }
    else if (n === 'h') noise(0.03, 0.13 * hatVel(pos) * (orchOn() ? 0.75 : 1), 'highpass', 8000, null, t, pan('hat', musicBus)); // zum Orchester leiser
    else if (n === 'c') { tone2('square', 1750, 1600, 0.025, 0.1, t, pan('tomL', musicBus)); noise(0.025, 0.12, 'bandpass', 3200, 2400, t, musicBus); } // Rim-Click (Bossa nova)
    else if (n === 'o') noise(0.12, 0.13, 'highpass', 7000, null, t, pan('hat', musicBus));
    else if (n === 't') tone2('triangle', 300, 120, 0.12, 0.45, t, pan('tomL', musicBus));
    else if (n === 'u') tone2('triangle', 200, 70, 0.15, 0.5, t, pan('tomR', musicBus));
    else if (n === 'p') { tone2('triangle', 120, 82, 0.55, 0.55, t, musicBus); noise(0.18, 0.12, 'lowpass', 500, 120, t, musicBus); } // Pauke
  }
  function tone2(type, f0, f1, dur, vol, t, dst) {
    const o = osc(type), g = ac.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dst || musicBus); o.start(t); o.stop(t + dur + 0.02);
  }

  function note(track, f, t, dur, volMul = 1, dutyOverride, side) { // side: eigener Platz im Panorama (Echo)
    const o = track === 'tri' ? osc('triangle') : osc('pulse', dutyOverride || (track === 'p1' ? 0.25 : 0.125));
    const g = ac.createGain();
    const vol = (track === 'p1' ? 0.2 : track === 'p2' ? 0.102 : track === 'pb' ? 0.04 : 0.42) * volMul; // zweite Stimme lauter, Kratzbass leiser
    const gate = Math.max(0.03, dur * (track === 'tri' ? 0.92 : track === 'pb' ? 0.55 : 0.82));
    o.frequency.setValueAtTime(f, t);
    if (track === 'p1' && dur > 0.22) { // Vibrato bei langen Tönen
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = 6.5; lg.gain.value = f * 0.009;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t + 0.1); lfo.stop(t + gate + 0.05);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol * (track === 'tri' ? 1 : 0.72), t + Math.min(gate, 0.07));
    g.gain.linearRampToValueAtTime(0, t + gate);
    o.connect(g); g.connect(track === 'tri' ? melBus : pan(side || track, melBus)); // Dreiecksbass bleibt in der Mitte
    if (track === 'p1' && !side) wet(g, 'p1');
    o.start(t); o.stop(t + gate + 0.02);
    if (track === 'p1' && !side && RICH) { // Chorus: zweite Stimme 9 Cent höher, halbe Pulsbreite, auf der anderen Seite, weich gefiltert
      const o2 = osc('pulse', 0.125), g2 = ac.createGain(), lp = ac.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 6); lp.Q.value = 0.5;
      o2.frequency.setValueAtTime(f, t); o2.detune.value = 9;
      g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vol * 0.42, t + 0.02); g2.gain.setValueAtTime(vol * 0.32, t + Math.min(gate, 0.09)); g2.gain.linearRampToValueAtTime(0, t + gate);
      o2.connect(lp); lp.connect(g2); g2.connect(pan('p1c', melBus)); o2.start(t); o2.stop(t + gate + 0.02);
    }
    if (track === 'tri' && RICH && f >= 90 && f < 420) { // Sub-Oktave: Sinus eine Oktave tiefer, trägt auf Fernsehlautsprechern
      const o3 = ac.createOscillator(), g3 = ac.createGain(); o3.type = 'sine'; o3.frequency.setValueAtTime(f / 2, t);
      g3.gain.setValueAtTime(0, t); g3.gain.linearRampToValueAtTime(vol * 0.38, t + 0.01); g3.gain.linearRampToValueAtTime(0, t + gate);
      o3.connect(g3); g3.connect(melBus); o3.start(t); o3.stop(t + gate + 0.02);
    }
  }
  const RICH = true; // volle Klangfarben (Chorus, Sub-Oktave)

  // Pfeifenorgel (Bosslied des Grafen): Register 16', 8', 4', 2 2/3', 2' – Grundton, Oktaven und Quinte, schnelle Ansprache,
  // Tremulant, kurzer Nachklang; Akkorde wie beim Pad als „a+b+c:Länge"
  function organNote(f, t, dur) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.7;
    const v = 0.017, rel = 0.14, end = t + Math.max(0.03, dur - 0.02);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.018); g.gain.setValueAtTime(v, end); g.gain.linearRampToValueAtTime(0, end + rel);
    const trem = ac.createOscillator(), tg = ac.createGain(); trem.frequency.value = 5.6; tg.gain.value = v * 0.16;
    trem.connect(tg); tg.connect(g.gain); trem.start(t); trem.stop(end + rel + 0.05);
    [[0.5, 'square', 0.5], [1, 'square', 0.7], [2, 'triangle', 0.65], [3, 'sine', 0.35], [4, 'sine', 0.28]].forEach(([m, type, a]) => {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end + rel + 0.05);
    });
    lp.connect(g); g.connect(melBus); wet(g, 'org');
  }

  // Orgel/Chor: verstimmte Sägezähne durch Tiefpass, langsamer Einsatz
  function padNote(f, t, dur) {
    [-7, 7].forEach(cents => { // je Sägezahn eigener Filter und Platz: der tiefere links, der höhere rechts – breit wie ein Chor
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 2;
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.054, t + 0.5); g.gain.setValueAtTime(0.054, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents;
      o.connect(lp); lp.connect(g); g.connect(pan(cents < 0 ? 'padL' : 'padR', melBus)); wet(g, 'pad'); o.start(t); o.stop(t + dur + 0.7);
    });
  }

  // ---------------- Raumklang ----------------
  // Die Orchesterstimmen schicken einen eigenen Anteil in den Hall des Mischpults (derselbe Faltungshall wie für alles andere, also keine
  // zusätzliche Rechenlast): sie stehen dadurch weiter im Raum als Melodie und Bass. Der Sendepegel folgt der Musiklautstärke;
  // im Spar-Modus bleibt nur der Grundhall
  const WET = { str: 0.42, brs: 0.3, fl: 0.4, hrp: 0.42, glk: 0.55, tmp: 0.22, pad: 0.34, org: 0.3, p1: 0.13, vl: 0.24, cem: 0.16, bass: 0.07, pz: 0.1 }; // vl … pz: HD-Orchester
  const revSend = {};
  function wet(node, key) {
    if (!wetBus || (typeof View !== 'undefined' && View.lite)) return;
    if (!revSend[key]) { revSend[key] = ac.createGain(); revSend[key].gain.value = WET[key] || 0.2; revSend[key].connect(wetBus); }
    node.connect(revSend[key]);
  }
  function syncWet(v) { wetLvl = v; if (wetBus && ac) wetBus.gain.setTargetAtTime(muted ? 0 : v * 2.1, ac.currentTime, 0.05); }

  // ---------------- Orchesterstimmen (Arrangeur) ----------------
  let orch = 1; // Pegel der Orchesterstimmen im laufenden Lied: leise Stücke werden insgesamt angehoben (SONG_GAIN), das Orchester gleicht das halb aus
  // Streicher: zwei verstimmte Sägezähne durch einen Tiefpass, weicher Einsatz, die Verstimmung wandert (lebendiger Ton)
  function strNote(f, t, dur) {
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(5200, 900 + f * 3); lp.Q.value = 0.6;
    const g = ac.createGain(), v = 0.044 * orch, a = Math.min(0.09, dur * 0.3), end = t + Math.max(0.05, dur * 0.96);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, end); g.gain.linearRampToValueAtTime(0, end + 0.12);
    let vib = null;
    if (dur > 0.45) { const lfo = ac.createOscillator(); vib = ac.createGain(); lfo.frequency.value = 5.4; vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(11, t + 0.32); lfo.connect(vib); lfo.start(t); lfo.stop(end + 0.15); }
    [-8, 8].forEach((c, i) => {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.setValueAtTime(c, t);
      if (dur > 0.3) o.detune.linearRampToValueAtTime(c + (i ? 7 : -7), t + dur);
      if (vib) vib.connect(o.detune);
      o.connect(lp); o.start(t); o.stop(end + 0.15);
    });
    lp.connect(g); g.connect(pan('str', melBus)); wet(g, 'str');
  }
  // Blech: Sägezahn und Rechteck durch einen Tiefpass, der beim Anstoß aufgeht (das „Schmettern“)
  function brassNote(f, t, dur) {
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(Math.min(4200, f * 5.5), t + 0.05); lp.frequency.setTargetAtTime(Math.min(3000, f * 3.5), t + 0.06, 0.2);
    const g = ac.createGain(), v = 0.066 * orch, end = t + Math.max(0.06, dur * 0.9);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.linearRampToValueAtTime(v * 0.8, t + Math.min(0.2, dur * 0.5)); g.gain.setValueAtTime(v * 0.8, end); g.gain.linearRampToValueAtTime(0, end + 0.08);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; o2.type = 'square'; o2.frequency.value = f; o2.detune.value = 5; g2.gain.value = 0.35;
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(pan('brs', melBus)); wet(g, 'brs');
    o.start(t); o2.start(t); o.stop(end + 0.1); o2.stop(end + 0.1);
  }
  // Flöte: Sinus mit leiser Oktave, Vibrato bei langen Tönen, ein Hauch Anblasgeräusch
  function fluteNote(f, t, dur) {
    const g = ac.createGain(), v = 0.13 * orch, end = t + Math.max(0.04, dur * 0.88), dst = pan('fl', melBus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.025); g.gain.setValueAtTime(v * 0.85, end); g.gain.linearRampToValueAtTime(0, end + 0.05);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = 0.15;
    if (dur > 0.25) { const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + 0.12); lfo.stop(end + 0.06); }
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dst); wet(g, 'fl'); o.start(t); o2.start(t); o.stop(end + 0.07); o2.stop(end + 0.07);
    noise(0.045, 0.022, 'bandpass', 2600, null, t, dst);
  }
  // Harfe / Pizzicato: Dreieck mit Sinus-Oktave, rascher Abklang
  function harpNote(f, t, dur) {
    const g = ac.createGain(), v = 0.09 * orch, d = Math.max(0.28, Math.min(0.9, dur * 1.8));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = 0.3;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(pan('hrp', melBus)); wet(g, 'hrp'); o.start(t); o2.start(t); o.stop(t + d + 0.02); o2.stop(t + d + 0.02);
  }
  // Glockenspiel: Sinus mit unharmonischem Oberton, klingt aus
  function glockNote(f, t) {
    [[1, 0.05], [2.76, 0.016], [5.4, 0.006]].forEach(([m, a]) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.1 / Math.sqrt(m));
      o.connect(g); g.connect(pan('glk', melBus)); wet(g, 'glk'); o.start(t); o.stop(t + 1.2);
    });
  }
  // Pauke, gestimmt auf den Basston: Sinus mit kurzem Tonhöhenabfall, Quinte darüber, dumpfer Anschlag
  function timpNote(f, t) {
    const dst = pan('tmp', musicBus), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o2.type = 'sine'; o2.frequency.value = f * 1.5; g2.gain.value = 0.22;
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dst); wet(g, 'tmp'); o.start(t); o2.start(t); o.stop(t + 0.8); o2.stop(t + 0.8);
    noise(0.1, 0.07, 'lowpass', 420, 110, t, dst);
  }

  // ---------------- HD-Orchester (Optionen → MUSIKKLANG: ORCHESTER) ----------------
  // Statt Pulswellen und Oszillatoren spielen gerechnete Instrumente (js/orchester.js; der Klang-Worker rechnet sie, js/klang.js hält sie).
  // Jede Spur hat ihr Instrument; solange es noch gerechnet wird, spielt die alte Stimme. g: etwa so laut wie die alte Stimme (je Spur
  // allein im Browser gemessen); die Geige bleibt 3 dB unter der alten Melodie samt Chorus und Echo (sonst zu hell), Bass, Cembalo und Horn eine Spur
  // leiser – die Musik soll nicht treibender werden. pan: je Eintrag ein Spieler
  // (eigene Seite, ± det Cent verstimmt: eine Gruppe statt eines Einzelnen); gate: gehaltene Töne enden nach gate × Dauer;
  // ring [× Dauer, mindestens s]: Gezupftes und Geschlagenes klingt so lange nach (höchstens bis zum Ende der Probe)
  const ORCH = {
    p1: { i: 'geige', g: 0.68, gate: 0.92, rel: 0.09, pan: ['p1'], wet: 'vl' },
    p2: { i: 'cembalo', g: 0.2, ring: [1, 0.12], rel: 0.05, pan: ['p2'], wet: 'cem' },
    pz: { i: 'pizz', g: 1.38, ring: [1.6, 0.18], rel: 0.06, pan: [null], wet: 'pz' },  // Bass, kurze Töne: gezupft
    bs: { i: 'bass', g: 1.55, gate: 0.92, rel: 0.12, pan: [null], wet: 'bass' },       // Bass, lange Töne: gestrichen
    pad: { i: 'chor', g: 0.28, gate: 1, rel: 0.4, pan: ['padL', 'padR'], det: 8, wet: 'pad', orch: true },
    str: { i: 'streicher', g: 0.23, gate: 0.97, rel: 0.22, pan: ['str', 'str2'], det: 7, wet: 'str', orch: true },
    brs: { i: 'horn', g: 0.148, gate: 0.92, rel: 0.1, pan: ['brs', 'brs2'], det: 5, wet: 'brs', orch: true },
    fl: { i: 'floete', g: 0.98, gate: 0.9, rel: 0.08, pan: ['fl'], wet: 'fl', orch: true },
    hrp: { i: 'harfe', g: 0.33, ring: [3, 0.5], rel: 0.15, pan: ['hrp'], wet: 'hrp', orch: true },
    glk: { i: 'celesta', g: 0.42, ring: [0, 9], rel: 0.2, pan: ['glk'], wet: 'glk', orch: true },
    tmp: { i: 'pauke', g: 1.42, ring: [0, 9], rel: 0.2, pan: ['tmp'], bus: 'music', wet: 'tmp', orch: true },
    org: { i: 'orgel', g: 0.16, gate: 1, rel: 0.14, pan: [null], wet: 'org', orch: true },
  };
  const INST_OF = { p1: ['geige'], tri: ['pizz', 'bass'], p2: ['cembalo'], str: ['streicher'], pad: ['chor'], fl: ['floete'], hrp: ['harfe'], brs: ['horn'], glk: ['celesta'], tmp: ['pauke'], org: ['orgel'] };
  const orchOn = () => typeof Klang !== 'undefined' && Klang.music();
  function orchWant() { // die Instrumente des laufenden Stücks anfordern – Melodie und Bass zuerst
    if (!song || song.oa || !orchOn()) return;
    const want = []; for (const k in INST_OF) if (song.tracks.some(tr => tr.name === k)) want.push(...INST_OF[k]);
    if (Klang.wantInst(want)) song.oa = true;
  }
  function hdNote(track, f, t, dur) { // true = vom Orchester gespielt
    const c = ORCH[track === 'tri' ? (dur < 0.2 ? 'pz' : 'bs') : track]; if (!c) return false;
    const v = Klang.voice(c.i, f); if (!v) return false;
    const g = c.g * (c.orch ? orch : 1);
    sound(c, v, f, t, dur, g);
    if (track === 'tri' && f >= 90 && f < 420) { const v2 = Klang.voice(c.i, f / 2); if (v2) sound(c, v2, f / 2, t, dur, g * 0.45); } // Kontrabässe eine Oktave tiefer (wie die alte Unteroktave)
    return true;
  }
  function sound(c, v, f, t, dur, g0) {
    const n = c.pan.length;
    for (let j = 0; j < n; j++) {
      const s = ac.createBufferSource(), g = ac.createGain(), pk = c.pan[j];
      s.buffer = v.b; s.playbackRate.value = f / v.f * (n > 1 ? Math.pow(2, (j ? c.det : -c.det) / 1200) : 1);
      if (v.le) { s.loop = true; s.loopStart = v.ls; s.loopEnd = v.le; }
      const t0 = t + (j ? 0.004 : 0), len = v.b.duration / s.playbackRate.value;
      const end = c.ring ? t0 + Math.max(0.02, Math.min(len - c.rel * 1.6, Math.max(dur * c.ring[0], c.ring[1]))) : t0 + Math.max(0.04, dur * c.gate);
      g.gain.setValueAtTime(g0, t0); g.gain.setValueAtTime(g0, end); g.gain.setTargetAtTime(0, end, c.rel / 3);
      s.connect(g); g.connect(pk ? pan(pk, c.bus === 'music' ? musicBus : melBus) : melBus); wet(g, c.wet);
      s.start(t0); s.stop(end + c.rel * 1.6);
    }
  }

  function playEvent(track, ev, t, stepDur, pos = 0) { // pos: Sechzehntel seit Beginn des Durchlaufs (für den Groove)
    if (ev.n === '-') return;
    if (track === 'dr') { drum(ev.n, t, ev.len * stepDur, pos); return; }
    const dur = ev.len * stepDur, hd = orchOn();
    if (track === 'pad' || track === 'org' || track === 'str' || track === 'hrp') { // Akkorde: „a+b+c“
      ev.n.split('+').forEach(n => { const f = freq(n); if (f && !(hd && hdNote(track, f, t, dur))) (track === 'pad' ? padNote : track === 'org' ? organNote : track === 'str' ? strNote : harpNote)(f, t, dur); });
      return;
    }
    const f = freq(ev.n);
    if (!f) return;
    if (hd && hdNote(track, f, t, dur)) return; // Orchester: ohne Echo und Kratzbass
    if (track === 'fl') return fluteNote(f, t, dur);
    if (track === 'brs') return brassNote(f, t, dur);
    if (track === 'glk') return glockNote(f, t);
    if (track === 'tmp') return timpNote(f, t);
    note(track, f, t, dur);
    if (track === 'tri' && song.loop && dur < 0.2) note('pb', f * 2, t, dur, 1, 0.125); // kratziger Bass
    if (track === 'p1' && song.echo) note('p1', f, t + song.echo.delay * stepDur, dur, song.echo.vol, 0.125, 'echo');
  }

  function schedule() {
    if (!song || !ac) return;
    orchWant();
    const stepDur = 60 / (song.bpm * tempoMul) / 4;
    const now = ac.currentTime, horizon = now + 0.3; // Vorlauf: ein langes Bild (Vorbau, schwerer Raum) bringt den Takt nicht ins Stolpern
    if (song.dyn.length > 1 && songGain) { // neuer Durchgang: die Gesamtlautstärke gleitet kurz vor der Naht auf seine Stufe (nach der Liedzeit, Spuren können lange pausieren)
      const pos = Math.max(0, (now + 0.5 - songT0) / stepDur) % song.steps, k = Math.min(song.dyn.length - 1, Math.floor(pos / (song.steps / song.dyn.length)));
      if (k !== dynK) { dynK = k; songGain.gain.setTargetAtTime((SONG_GAIN[songName] || 1) * song.dyn[k], now, 0.7); }
    }
    let allDone = true;
    cursors.forEach((c, i) => {
      const tr = song.tracks[i];
      while (!c.done && c.t < horizon) {
        if (c.i >= tr.ev.length) {
          if (!song.loop) { c.done = true; break; }
          c.i = 0; c.s = 0;
        }
        const ev = tr.ev[c.i++];
        if (c.t >= now - 0.03) playEvent(tr.name, ev, c.t, stepDur, c.s || 0); // nach einem Hänger verpasste Noten auslassen statt alle auf einmal nachzuholen – der Takt bleibt
        c.t += ev.len * stepDur; c.s = (c.s || 0) + ev.len;
      }
      if (!c.done) allDone = false;
    });
    if (allDone && !song.loop) { const nx = nextSong; stop(); if (nx) play(nx); } // Jingle zu Ende → weiter mit dem nächsten Lied
  }

  // fade (s): beim Raumwechsel blendet das alte Lied aus und das neue weich ein, statt hart zu schneiden
  function play(name, then = null, fade = 0, at = 0, orig = false) { // at: Sechzehntel ab Liedbeginn (Vorhören eines Durchgangs); orig: ohne lange Form (Taktduell)
    if (!ac) { pending = then || name; return; }
    if (songName === name && song) return;
    if (!parsed[name]) return;
    stop(song ? fade : 0);
    song = (orig ? plain : parsed)[name]; songName = name; nextSong = then; dynK = -1;
    if (songGain) { songGain.gain.cancelScheduledValues(ac.currentTime); songGain.gain.setTargetAtTime(SONG_GAIN[name] || 1, ac.currentTime, 0.08); }
    orch = 1 / Math.sqrt(SONG_GAIN[name] || 1);
    const t0 = ac.currentTime + 0.05 + (fade ? fade * 2 : 0);
    cursors = song.tracks.map((tr) => { // at > 0: jede Spur an ihr erstes Ereignis ab dieser Stelle setzen
      let i = 0, st = 0; if (at > 0) while (i < tr.ev.length && st + 0.001 < at) st += tr.ev[i++].len;
      return { i, t: t0 + (at > 0 ? (st - at) * 60 / (song.bpm * tempoMul) / 4 : 0), s: at > 0 ? st : 0, done: false };
    });
    songT0 = t0 - (at > 0 ? at * 60 / (song.bpm * tempoMul) / 4 : 0);
    schedule();
    timer = setInterval(schedule, 40);
  }
  function stop(fade = 0) {
    if (timer) clearInterval(timer);
    timer = null; song = null; songName = null; pending = null; nextSong = null; cueQ = [];
    if (musicBus && ac) { // laufende Noten weich abschneiden
      const old = musicBus, t = ac.currentTime, level = MUSIC_VOL * musicLevel;
      old.gain.setTargetAtTime(0, t, fade || 0.02);
      setTimeout(() => old.disconnect(), fade ? fade * 9000 : 300);
      musicBus = ac.createGain(); musicBus.connect(songGain || muffleF);
      if (fade) { musicBus.gain.setValueAtTime(0.0001, t); musicBus.gain.linearRampToValueAtTime(level, t + fade * 5); } else musicBus.gain.value = level;
      melBus = ac.createGain(); melBus.connect(musicBus);
    }
  }
  // ---------------- Ambiente pro Gebiet ----------------
  // Dauerhaftes Klangbett (Regen, Wind, Dröhnen, Orgel) + seltene Einzelgeräusche (Uhrwerk, Tropfen, Ketten).
  let amb = null, ambTheme = null, ambT = 0;
  function ambNoise(nodes, out, type, freq, q) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    s.connect(f); f.connect(out); s.start(0, Math.random()); nodes.push(s);
    return f;
  }
  function ambLfo(nodes, param, rate, depth) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); nodes.push(o);
  }
  function ambDrone(nodes, out, type, freq, vol) {
    const o = osc(type), g = ac.createGain(); o.frequency.value = freq; g.gain.value = vol;
    o.connect(g); g.connect(out); o.start(); nodes.push(o);
    return o;
  }
  function startAmb(theme) {
    const nodes = [], out = ac.createGain(), t = ac.currentTime;
    out.gain.value = 0; out.connect(ambBus);
    let level = 0.024;
    if (theme === 'courtyard' || theme === 'bridge') { // Regen + Windböen (auf der Brücke zusätzlich heulender Sturm)
      const hp = ambNoise(nodes, out, 'highpass', 700), lp = ac.createBiquadFilter();
      hp.disconnect(); lp.type = 'lowpass'; lp.frequency.value = 5200; hp.connect(lp); lp.connect(out);
      ambLfo(nodes, out.gain, 0.13, 0.01);
      if (theme === 'bridge') { const bp = ambNoise(nodes, out, 'bandpass', 380, 5); ambLfo(nodes, bp.frequency, 0.09, 240); level = 0.034; }
    } else if (theme === 'expo') { // feuchte, stille Halle: leises Rauschen der Lüftung, ein ferner Glasklang
      ambNoise(nodes, out, 'lowpass', 900); ambDrone(nodes, out, 'sine', 196, 0.12); ambDrone(nodes, out, 'sine', 293.7, 0.08);
      ambLfo(nodes, out.gain, 0.06, 0.008); level = 0.02;
    } else if (theme === 'forest') { // Wind rauscht in den Kronen, schwillt an und ab
      const bp = ambNoise(nodes, out, 'bandpass', 1600, 0.8); ambLfo(nodes, bp.frequency, 0.05, 500);
      ambNoise(nodes, out, 'lowpass', 300);
      ambLfo(nodes, out.gain, 0.08, 0.012); level = 0.026;
    } else if (theme === 'foyer' || theme === 'passage') { // Eingangshalle: Regen an den hohen Fenstern, Wind heult durch zerbrochene Scheiben (Lichterpassage: Regen auf dem Glasdach)
      const hp = ambNoise(nodes, out, 'highpass', 900), lp = ac.createBiquadFilter();
      hp.disconnect(); lp.type = 'lowpass'; lp.frequency.value = 4200; hp.connect(lp); lp.connect(out);
      const bp = ambNoise(nodes, out, 'bandpass', 480, 6); ambLfo(nodes, bp.frequency, 0.06, 220);
      ambLfo(nodes, out.gain, 0.1, 0.01); level = 0.028;
    } else if (theme === 'library' || theme === 'hotel' || theme === 'station') { // Bibliothek, Hotel-Lobby, Bahnhofshalle: gedämpfter Regen an den hohen Fenstern, tiefer Raumklang
      const hp = ambNoise(nodes, out, 'highpass', 1200), lp = ac.createBiquadFilter();
      hp.disconnect(); lp.type = 'lowpass'; lp.frequency.value = 3000; hp.connect(lp); lp.connect(out);
      ambDrone(nodes, out, 'sine', 65.4, 0.25);
      level = 0.018;
    } else if (theme === 'hall' || theme === 'tower') { // heulender Wind durch die Turmfenster
      const bp = ambNoise(nodes, out, 'bandpass', 520, 7);
      ambLfo(nodes, bp.frequency, 0.07, 260); ambLfo(nodes, out.gain, 0.11, 0.008);
      level = 0.03;
    } else if (theme === 'cave') { // tiefes Grollen unter der Erde
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.connect(out);
      ambDrone(nodes, lp, 'sawtooth', 41.2, 0.5); ambDrone(nodes, lp, 'sawtooth', 61.7, 0.3);
      ambNoise(nodes, out, 'lowpass', 220);
      ambLfo(nodes, out.gain, 0.09, 0.012);
      level = 0.03;
    } else if (theme === 'ice') { // Eishöhle: Wind heult durch die Spalten, darüber ein klirrend kaltes Schimmern
      const bp = ambNoise(nodes, out, 'bandpass', 600, 4); ambLfo(nodes, bp.frequency, 0.07, 340);
      ambDrone(nodes, out, 'sine', 1318.5, 0.05); ambDrone(nodes, out, 'sine', 1975.5, 0.035);
      ambLfo(nodes, out.gain, 0.06, 0.01); level = 0.026;
    } else if (theme === 'werk') { // Automatenwerk: tiefes Maschinenbrummen, Rauschen der Transmission, stampfender Takt
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.connect(out);
      ambDrone(nodes, lp, 'sawtooth', 49, 0.4); ambDrone(nodes, lp, 'sawtooth', 73.4, 0.2); ambNoise(nodes, out, 'lowpass', 320);
      ambLfo(nodes, out.gain, 1.4, 0.009); level = 0.03;
    } else if (theme === 'crypt') { // kaltes Dröhnen, leicht schwebend
      ambDrone(nodes, out, 'sine', 55, 0.6); ambDrone(nodes, out, 'sine', 55.7, 0.6); ambDrone(nodes, out, 'triangle', 82.4, 0.25);
      level = 0.034;
    } else if (theme === 'ballroom') { // Ballsaal: Gewitterregen an den hohen Fenstern, Wind in den Vorhängen
      const hp = ambNoise(nodes, out, 'highpass', 1000), lp = ac.createBiquadFilter();
      hp.disconnect(); lp.type = 'lowpass'; lp.frequency.value = 3600; hp.connect(lp); lp.connect(out);
      const bp = ambNoise(nodes, out, 'bandpass', 420, 6); ambLfo(nodes, bp.frequency, 0.05, 180);
      ambLfo(nodes, out.gain, 0.09, 0.008); level = 0.02;
    } else if (theme === 'throne') { // ferne Orgel (D-Moll-Quinte), schwillt langsam an und ab
      ambDrone(nodes, out, 'triangle', 73.4, 0.5); ambDrone(nodes, out, 'triangle', 110, 0.35); ambDrone(nodes, out, 'sine', 146.8, 0.2);
      ambLfo(nodes, out.gain, 0.05, 0.01);
      level = 0.022;
    } else if (theme === 'glass' || theme === 'gallery' || theme === 'mirror' || theme === 'kaleido') { // Glasturm, Marmorgalerie, Spiegeltunnel, Kaleidoskop: ferner Chor (A-Dur-Klang), schwebend
      ambDrone(nodes, out, 'sine', 220, 0.5); ambDrone(nodes, out, 'sine', 277.2, 0.35); ambDrone(nodes, out, 'sine', 329.6, 0.3); ambDrone(nodes, out, 'triangle', 110, 0.3);
      ambLfo(nodes, out.gain, 0.07, 0.008);
      level = 0.018;
    } else if (theme === 'ship') { // Brandung: anschwellendes Wellenrauschen + Wind in der Takelage
      const lp = ambNoise(nodes, out, 'lowpass', 600);
      ambLfo(nodes, lp.frequency, 0.08, 380); ambLfo(nodes, out.gain, 0.08, 0.014);
      const bp = ambNoise(nodes, out, 'bandpass', 1400, 5);
      ambLfo(nodes, bp.frequency, 0.05, 500);
      level = 0.03;
    } else if (theme === 'vortex') { // Sog: schnell kreisender Wind
      const bp = ambNoise(nodes, out, 'bandpass', 900, 4);
      ambLfo(nodes, bp.frequency, 0.6, 500);
      level = 0.028;
    } else if (theme === 'cathedral') { // Sonnenkathedrale: ferner Chor in D, hoch im Gewölbe ein Luftzug
      ambDrone(nodes, out, 'sine', 146.8, 0.42); ambDrone(nodes, out, 'sine', 220, 0.3); ambDrone(nodes, out, 'sine', 293.7, 0.2); ambDrone(nodes, out, 'sine', 370, 0.1);
      const bp = ambNoise(nodes, out, 'bandpass', 2100, 1.2); ambLfo(nodes, bp.frequency, 0.04, 700);
      ambLfo(nodes, out.gain, 0.05, 0.008); level = 0.02;
    } else if (theme === 'spire') { // Turmspitze: scharfer Höhenwind
      const bp = ambNoise(nodes, out, 'bandpass', 1150, 7); ambLfo(nodes, bp.frequency, 0.11, 480);
      ambNoise(nodes, out, 'lowpass', 260); ambLfo(nodes, out.gain, 0.16, 0.012); level = 0.032;
    } else if (theme === 'theater') { // Theater: Gemurmel im Saal, tief das Haus
      const bp = ambNoise(nodes, out, 'bandpass', 620, 0.9); ambLfo(nodes, bp.frequency, 0.23, 180); ambDrone(nodes, out, 'sine', 82.4, 0.14);
      ambLfo(nodes, out.gain, 0.12, 0.006); level = 0.017;
    } else if (theme === 'lab') { // Labor: Netzbrummen und Trafo
      ambDrone(nodes, out, 'sawtooth', 50, 0.1); ambDrone(nodes, out, 'sine', 100, 0.32); ambDrone(nodes, out, 'sine', 150.6, 0.12); ambNoise(nodes, out, 'highpass', 5200);
      ambLfo(nodes, out.gain, 3.1, 0.003); level = 0.016;
    } else { out.disconnect(); return null; }
    out.gain.setTargetAtTime(level, t, 0.8);
    return { nodes, out };
  }
  function stopAmb() {
    if (!amb) return;
    const a = amb; amb = null;
    a.out.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    setTimeout(() => { a.nodes.forEach(n => { try { n.stop(); } catch (e) { /* schon gestoppt */ } }); a.out.disconnect(); }, 1600);
  }
  // Einzelgeräusche über dem Klangbett (einmal pro Spiel-Frame aufgerufen)
  function ambEvents(theme) {
    ambT++;
    const t = ac.currentTime;
    if (theme === 'tower' && ambT % 32 === 0) { // Uhrwerk: Tick-Tack
      tone('triangle', ambT % 64 ? 1250 : 940, 0, 0.035, 0.035, 0, t);
      noise(0.025, 0.03, 'highpass', 4200, 0, t);
    } else if (theme === 'expo') { // Kondenswasser tropft vom Glas, ab und zu klirrt eine Scheibe im Rahmen
      if (Math.random() < 0.005) drip(null, 0.5);
      if (Math.random() < 0.0015) tone('sine', 1500 + Math.random() * 900, 0, 0.6, 0.014, 0, t);
    } else if (theme === 'forest') { // Grillen zirpen, ab und zu ruft ein Käuzchen (zweimal), irgendwo knackt ein Ast
      if (ambT % 26 < 6 && ambT % 2 === 0) tone('sine', 4300 + (ambT % 52 < 26 ? 0 : 160), 0, 0.03, 0.006, 0, t);
      if (Math.random() < 0.0018) { tone('sine', 430, 390, 0.32, 0.03, 0, t); tone('sine', 410, 360, 0.5, 0.03, 0, t + 0.45); }
      if (Math.random() < 0.0012) noise(0.06, 0.04, 'bandpass', 1800, 0, t);
    } else if (theme === 'cave' && Math.random() < 0.006) drip(null, 0.6);
    else if (theme === 'ice' && Math.random() < 0.012) { // Eiskristalle klingen
      const f = [1568, 2093, 2349, 2637, 3136][Math.floor(Math.random() * 5)];
      tone('sine', f, 0, 0.7, 0.018, 0, t); tone('sine', f * 2.01, 0, 0.35, 0.007, 0, t);
    } else if (theme === 'ice' && Math.random() < 0.004) drip(null, 0.5);
    else if (theme === 'crypt' && Math.random() < 0.0025) { // ferne Ketten
      for (let i = 0; i < 5; i++) noise(0.05, 0.035, 'bandpass', 3000 + Math.random() * 2000, 0, t + i * 0.07 + Math.random() * 0.03);
    } else if ((theme === 'glass' || theme === 'mirror' || theme === 'kaleido') && Math.random() < 0.003) { // Glas klingt
      tone('sine', 1800 + Math.random() * 1600, 0, 0.5, 0.02, 0, t);
    } else if (theme === 'ship' && Math.random() < 0.004) { // Schiffsrumpf ächzt
      tone('sawtooth', 60 + Math.random() * 25, 45, 0.7, 0.03, 0, t);
    } else if (theme === 'library' || theme === 'hotel') { // Standuhr tickt gemächlich, irgendwo raschelt eine Seite
      if (ambT % 45 === 0) tone('triangle', ambT % 90 ? 820 : 640, 0, 0.05, 0.03, 0, t);
      if (Math.random() < 0.002) noise(0.18, 0.025, 'highpass', 3000, 6000, t);
    } else if (theme === 'werk') { // Kolbenschlag der Dampfmaschine, fernes Zischen, ein Hammer auf Blech
      if (ambT % 75 === 0) { tone('triangle', 62, 34, 0.18, 0.06, 0, t); noise(0.08, 0.03, 'lowpass', 400, 120, t); }
      if (Math.random() < 0.003) noise(0.6, 0.02, 'highpass', 4500, 2500, t);
      if (Math.random() < 0.0015) { tone('square', 820, 760, 0.05, 0.012, null, t); tone('square', 820, 760, 0.05, 0.01, null, t + 0.22); }
    } else if (theme === 'hall' && Math.random() < 0.0015) { // Gebälk knarzt
      tone('sawtooth', 70 + Math.random() * 20, 50, 0.6, 0.025, 0, t);
    }
    ambMore(theme, t);
  }
  function ambBell(f, v, t) { tone('sine', f, 0, 2.8, 0.03 * v, 0, t); tone('sine', f * 2.01, 0, 1.7, 0.012 * v, 0, t); tone('sine', f * 2.76, 0, 0.9, 0.007 * v, 0, t); }
  function ambThunder(v, t) { noise(2.6, 0.07 * v, 'lowpass', 190, 46, t); noise(0.5, 0.04 * v, 'lowpass', 520, 110, t + 0.05); }
  function ambSteps(n, gap, v, t) { for (let i = 0; i < n; i++) { tone('triangle', 92, 60, 0.09, 0.03 * v, 0, t + i * gap); noise(0.05, 0.012 * v, 'lowpass', 500, 200, t + i * gap); } }
  // Jede Region lebt: seltene Einzelgeräusche über dem Klangbett (einmal je Spiel-Frame, also 0,001 = etwa alle 17 Sekunden)
  function ambMore(theme, t) {
    const R = Math.random;
    switch (theme) {
      case 'courtyard': // fernes Gewitter, Krähen über dem Hof
        if (R() < 0.0009) ambThunder(0.6 + R() * 0.6, t);
        if (R() < 0.001) for (let i = 0; i < 3; i++) tone('sawtooth', 640 - i * 60, 430, 0.16, 0.01, 0, t + i * 0.24);
        break;
      case 'foyer': case 'passage': // Gewitter hinter den Fenstern, ein Fensterladen schlägt
        if (R() < 0.0008) ambThunder(0.4 + R() * 0.5, t);
        if (R() < 0.0007) { noise(0.07, 0.04, 'lowpass', 700, 240, t); noise(0.05, 0.022, 'lowpass', 600, 200, t + 0.2); }
        break;
      case 'ballroom': // Gewitter, und irgendwo spielt noch eine Spieluhr den letzten Walzer
        if (R() < 0.0007) ambThunder(0.4 + R() * 0.4, t);
        if (R() < 0.0011) [659.3, 784, 987.8, 784, 659.3, 587.3].forEach((f, i) => tone('triangle', f, 0, 1.1, 0.009, 0, t + i * 0.4));
        break;
      case 'bridge': // Ketten der Zugbrücke, Wolf in der Ferne
        if (R() < 0.0014) for (let i = 0; i < 4; i++) noise(0.05, 0.022, 'bandpass', 2400 + R() * 1400, 0, t + i * 0.09);
        if (R() < 0.0005) { tone('sine', 300, 540, 0.9, 0.012, 0, t); tone('sine', 540, 330, 1.6, 0.012, 0, t + 0.9); }
        break;
      case 'forest': // Wolf in der Ferne
        if (R() < 0.0005) { tone('sine', 280, 500, 1, 0.011, 0, t); tone('sine', 500, 300, 1.8, 0.011, 0, t + 1); }
        break;
      case 'hall': // Mäuse im Gebälk
        if (R() < 0.001) for (let i = 0; i < 3; i++) tone('sine', 3400 + R() * 500, 0, 0.04, 0.006, 0, t + i * 0.1);
        break;
      case 'gallery': // Schritte in der Ferne, die plötzlich aufhören
        if (R() < 0.0009) ambSteps(4 + Math.floor(R() * 3), 0.52, 0.5, t);
        break;
      case 'library': // eine Leiter knarrt
        if (R() < 0.0008) tone('sawtooth', 110, 74, 0.5, 0.012, 0, t);
        break;
      case 'crypt': // tiefes Stöhnen, ein Stein rückt
        if (R() < 0.0008) tone('sine', 112, 78, 2.6, 0.016, 0, t);
        if (R() < 0.0006) noise(1.1, 0.03, 'lowpass', 220, 80, t);
        break;
      case 'hotel': // Aufzugsglocke, ein einsames Klavier im Salon
        if (R() < 0.0006) tone('sine', 1319, 0, 0.7, 0.014, 0, t);
        if (R() < 0.0008) { const f = [220, 261.6, 329.6, 392][Math.floor(R() * 4)]; tone('triangle', f, 0, 1.6, 0.012, 0, t); tone('triangle', f * 1.5, 0, 1.2, 0.007, 0, t + 0.42); }
        break;
      case 'station': // Bahnhofsgong, Pfiff und Grollen eines fernen Zuges
        if (R() < 0.0006) [659.3, 523.3, 392].forEach((f, i) => ambBell(f, 0.28, t + i * 0.55));
        if (R() < 0.0006) { tone('triangle', 540, 0, 1.2, 0.012, 0, t); tone('triangle', 680, 0, 1.2, 0.009, 0, t); noise(3, 0.04, 'lowpass', 130, 60, t + 0.5); }
        break;
      case 'cave': // Fledermäuse flattern auf, Steinchen rieseln
        if (R() < 0.0008) for (let i = 0; i < 7; i++) noise(0.03, 0.012, 'bandpass', 1500, 0, t + i * 0.07);
        if (R() < 0.0008) for (let i = 0; i < 5; i++) tone('triangle', 900 + R() * 900, 0, 0.04, 0.009, 0, t + i * (0.09 + R() * 0.07));
        break;
      case 'ice': // das Eis arbeitet
        if (R() < 0.0008) { noise(0.06, 0.05, 'highpass', 2600, 1200, t); tone('sine', 420, 90, 0.5, 0.016, 0, t); }
        break;
      case 'tower': // die große Glocke schlägt
        if (R() < 0.0005) ambBell(110, 0.8, t);
        break;
      case 'cathedral': // ferne Glocke, der Chor atmet
        if (R() < 0.0006) ambBell(146.8, 0.55, t);
        if (R() < 0.0007) [293.7, 370, 440].forEach((f, i) => tone('sine', f, 0, 3.4, 0.008, 0, t + i * 0.3));
        break;
      case 'spire': // eine Bö reißt an der Wetterfahne
        if (R() < 0.001) { noise(1.2, 0.03, 'bandpass', 1700, 700, t); tone('sawtooth', 240, 180, 0.4, 0.006, 0, t + 0.3); }
        break;
      case 'mirror': case 'kaleido': // ein Glissando, als fahre jemand mit dem Finger über den Spiegel
        if (R() < 0.0009) tone('sine', 880 + R() * 300, 1760 + R() * 500, 1.3, 0.008, 0, t);
        break;
      case 'expo': // im Wintergarten zwitschert es noch
        if (R() < 0.0016) for (let i = 0; i < 3; i++) tone('sine', 3100 + R() * 700, 3700 + R() * 500, 0.07, 0.007, 0, t + i * 0.13);
        break;
      case 'lab': // Funken, Blubbern im Kolben
        if (R() < 0.0014) noise(0.05 + R() * 0.08, 0.026, 'bandpass', 3400, 2200, t);
        if (R() < 0.0016) for (let i = 0; i < 4; i++) tone('sine', 240 + R() * 240, 520 + R() * 240, 0.07, 0.01, 0, t + i * 0.12);
        break;
      case 'theater': // Husten im Saal, das Orchester stimmt
        if (R() < 0.0009) { noise(0.09, 0.024, 'bandpass', 1100, 700, t); noise(0.08, 0.02, 'bandpass', 1000, 650, t + 0.2); }
        if (R() < 0.0007) { tone('sawtooth', 440, 0, 1.6, 0.006, 0, t); tone('sawtooth', 440.7, 0, 1.3, 0.005, 0, t + 0.5); tone('sawtooth', 220, 0, 1.1, 0.005, 0, t + 0.9); }
        break;
      case 'throne': // ein schwerer Herzschlag unter dem Thron
        if (R() < 0.0008) { tone('sine', 58, 40, 0.22, 0.05, 0, t); tone('sine', 52, 36, 0.26, 0.04, 0, t + 0.32); }
        break;
      case 'ship': // Möwen, ein Tau knarrt
        if (R() < 0.0012) for (let i = 0; i < 3; i++) tone('sine', 1500 + R() * 200, 1020, 0.26, 0.011, 0, t + i * 0.34);
        if (R() < 0.0009) tone('sawtooth', 130, 90, 0.5, 0.009, 0, t);
        break;
      case 'vortex': case 'glass': // ein Fauchen, das vorbeizieht
        if (R() < 0.0009) noise(1.4, 0.022, 'bandpass', 500, 2400, t);
        break;
    }
  }
  // Wassertropfen: hohes „Plink" mit Hall; x = Weltposition (für Stereo), vol = Lautstärke
  function drip(x, vol = 1) {
    if (!ac || muted) return;
    const f = 1300 + Math.random() * 1100, t = ac.currentTime;
    const o = osc('sine'), g = ac.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.09);
    g.gain.setValueAtTime(0.06 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    const dst = place(x);
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + 0.18);
  }
  // Quieken eines versteckten Goldhuhns: Richtung und Lautstärke verraten, wo es sitzt
  function peep(x, vol = 1) {
    if (!ac || muted) return;
    const t = ac.currentTime, dst = place(x);
    [[1500, 2300, 0], [2300, 1600, 0.1]].forEach(([a, b, d]) => { const o = osc('triangle'), g = ac.createGain(); o.frequency.setValueAtTime(a, t + d); o.frequency.exponentialRampToValueAtTime(b, t + d + 0.09); g.gain.setValueAtTime(0.11 * vol, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.1); o.connect(g); g.connect(dst); o.start(t + d); o.stop(t + d + 0.12); });
  }
  function ambProbe(theme) { // für den Test: baut das Klangbett einer Region auf und würfelt zwanzig Sekunden Einzelgeräusche
    if (!ac) return null;
    const a = startAmb(theme), ok = !!a;
    if (a) { a.nodes.forEach(n => { try { n.stop(); } catch (e) { /* schon gestoppt */ } }); a.out.disconnect(); }
    for (let i = 0; i < 1200; i++) ambEvents(theme);
    return ok;
  }
  // theme: Raumthema (string) oder null; true = Regen wie im Burghof (Titel)
  function ambience(theme) {
    if (!ac) return;
    if (theme === true) theme = 'courtyard';
    theme = theme || null;
    if (theme !== ambTheme) { stopAmb(); ambTheme = theme; if (theme) amb = startAmb(theme); }
    setAcoustics(theme); // Raumhall und Echo der Effekte folgen dem Gebiet
    if (theme && ac.state === 'running') ambEvents(theme);
  }

  function toggleMute() {
    muted = !muted;
    if (output) output.gain.setTargetAtTime(muted ? 0 : 1, output.context.currentTime, 0.02);
    syncWet(wetLvl);
    return muted;
  }
  function setMusicVolume(v) { if (musicBus && ac) { musicBus.gain.setTargetAtTime(v * (MUSIC_VOL / 0.5) * musicLevel, ac.currentTime, 0.05); syncWet(v * (MUSIC_VOL / 0.5) * musicLevel); } }
  function setSfxLevel(l) { sfxLevel = l; if (!ac || !sfxDry) return; const t = ac.currentTime; [sfxDry, uiBus, roomIn].forEach(n => n.gain.setTargetAtTime(0.7 * l, t, 0.03)); ambBus.gain.setTargetAtTime(l, t, 0.05); } // Optionen → EFFEKTE
  function setMusicLevel(l) { musicLevel = l; if (musicBus && ac) { musicBus.gain.setTargetAtTime(MUSIC_VOL * l, ac.currentTime, 0.05); syncWet(MUSIC_VOL * l); } }

  function tempo(m) { tempoMul = m; }
  const openFreq = () => Math.min(18000, ac.sampleRate / 2 - 100);
  let slowOn = false;
  function slow(on) { slowOn = !!on; if (muffleF && ac) muffleF.frequency.setTargetAtTime(on ? 1500 : rest(), ac.currentTime, on ? 0.05 : 0.3); }
  function muffle(on) { if (muffleF && ac) muffleF.frequency.setTargetAtTime(on ? 650 : slowOn ? 1500 : rest(), ac.currentTime, on ? 0.04 : 0.12); }
  // wenig HP: die Musik rückt etwas in den Hintergrund (sanfter Tiefpass), der Herzschlag tritt hervor
  let dangerOn = false;
  const rest = () => (dangerOn ? 3400 : openFreq());
  function danger(on) { on = !!on; if (on === dangerOn) return; dangerOn = on; if (muffleF && ac && !slowOn) muffleF.frequency.setTargetAtTime(rest(), ac.currentTime, on ? 0.5 : 0.8); }
  function duck(on) { if (duckBus && ac) duckBus.gain.setTargetAtTime(on ? 0.45 : 1, ac.currentTime, on ? 0.06 : 0.5); }

  return { setFloor(m) { floor = m || ''; }, get floor() { return floor; }, get acoustic() { return acoustic; }, get roomWet() { return roomWetV; }, get limiting() { return limiter ? limiter.reduction : 0; }, init, prepare, sfx, play, stop, ambience, orchWant, drip, peep, ambProbe, toggleMute, setMusicVolume, setMusicLevel, setSfxLevel, ready, duck, muffle, tempo, intensity, slow, danger,
    get drumLevel() { return drumLvl; },
    steps: () => (ac && song ? Math.max(0, ac.currentTime - songT0) * song.bpm * tempoMul / 15 : null), // Sechzehntel seit Liedbeginn (Taktduell)
    context: () => ac, voiceOut: () => voiceBus,
    beat: () => (ac && song ? Math.max(0, ac.currentTime - songT0) * song.bpm * tempoMul / 60 : null), // Schlag im laufenden Stück
    cues: () => { if (!ac) return 0; const now = ac.currentTime; let n = 0; while (cueQ.length && cueQ[0] <= now) { cueQ.shift(); n++; } return n; }, // fällige Stakkato-Schläge
    stream: () => { if (!ac) return null; if (!tapDest) { tapDest = ac.createMediaStreamDestination(); output.connect(tapDest); } return tapDest.stream; }, // Mitschnitt (Trailer-Aufnahme)
    get muted() { return muted; }, get current() { return songName; }, get filterHz() { return muffleF ? Math.round(muffleF.frequency.value) : 0; }, get songLevel() { return songGain ? songGain.gain.value : 0; }, _songs: plain, _arr: parsed };
})();
