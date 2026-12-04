// Klang: verbindet das Klangwerk (js/klangwerk.js, rechnet als Worker im Hintergrund) mit der Klang-Engine (js/audio.js).
//  · Geräusche: fertig gerechnete Proben mit mehreren Varianten. Solange eine Probe noch fehlt, spielt die alte Synth-Fassung.
//  · Material: jeder Gegner klingt nach dem, woraus er ist (Knochen, Metall, Holz, Papier, Glas …) – bei Treffer, Tod und als Boss.
//  · Räume: jedes Gebiet bekommt eine Impulsantwort nach seinen Maßen; gerechnet wird im Worker, das Spiel ruckelt dabei nicht.
// Optionen → EFFEKTKLANG schaltet auf die alten 8-Bit-Geräusche zurück (der Raumklang bleibt).
//  · Orchester: die Instrumente der Musik (js/orchester.js), ebenfalls im Worker gerechnet; Optionen → MUSIKKLANG.
'use strict';

const Klang = (() => {
  // Maße in Metern [Breite, Höhe, Tiefe], rt = Nachhall in Sekunden, lo/hi = Faktor für Tiefen/Höhen, spaet = Hallfahne je frühe
  // Reflexionen, echo = ferne Wände [Abstand s, Stärke], wet = Hallanteil der Geräusche
  const RAUM = {
    cathedral: { wet: 0.25, dim: [34, 26, 70], rt: 3.5, hi: 0.38, lo: 1.2, pre: 0.016, spaet: 2.6 }, spire: { wet: 0.22, dim: [16, 40, 16], rt: 2.9, hi: 0.42, pre: 0.006, spaet: 2.2 },
    crypt: { wet: 0.2, dim: [14, 5, 26], rt: 2.5, hi: 0.3, lo: 1.35, pre: 0.004, spaet: 2.2 }, cave: { wet: 0.17, dim: [22, 9, 30], rt: 2, hi: 0.34, lo: 1.4, spaet: 1.7 },
    ice: { wet: 0.18, dim: [26, 14, 30], rt: 2.2, hi: 0.75, lo: 0.95, spaet: 1.8 }, tower: { wet: 0.17, dim: [12, 26, 12], rt: 2.1, hi: 0.45, spaet: 1.9 }, hall: { wet: 0.16, dim: [18, 10, 34], rt: 1.9, hi: 0.42, spaet: 1.8 },
    foyer: { wet: 0.15, dim: [20, 12, 26], rt: 1.8, hi: 0.48, spaet: 1.8 }, gallery: { wet: 0.16, dim: [16, 10, 44], rt: 2, hi: 0.55, spaet: 1.9 }, throne: { wet: 0.21, dim: [20, 16, 40], rt: 2.7, hi: 0.4, lo: 1.2, pre: 0.01, spaet: 2.3 },
    ballroom: { wet: 0.16, dim: [26, 12, 40], rt: 2.1, hi: 0.58, spaet: 1.9 }, theater: { wet: 0.15, dim: [28, 16, 34], rt: 1.6, hi: 0.4, spaet: 1.5 }, library: { wet: 0.11, dim: [14, 8, 24], rt: 0.9, hi: 0.3, spaet: 1.1 },
    hotel: { wet: 0.11, dim: [14, 6, 18], rt: 0.95, hi: 0.34, spaet: 1.1 }, station: { wet: 0.17, dim: [30, 16, 80], rt: 2.5, hi: 0.45, pre: 0.012, spaet: 2 }, passage: { wet: 0.15, dim: [10, 12, 60], rt: 1.8, hi: 0.5, spaet: 1.7 },
    werk: { wet: 0.14, dim: [26, 12, 40], rt: 1.6, hi: 0.5, spaet: 1.5 }, lab: { wet: 0.13, dim: [14, 7, 18], rt: 1.2, hi: 0.55, spaet: 1.3 }, expo: { wet: 0.16, dim: [30, 18, 44], rt: 2.3, hi: 0.62, spaet: 1.8 },
    vortex: { wet: 0.22, dim: [20, 20, 20], rt: 3, hi: 0.8, lo: 0.9, spaet: 2.4 }, glass: { wet: 0.21, dim: [16, 30, 16], rt: 2.7, hi: 0.8, lo: 0.9, spaet: 2.1 }, mirror: { wet: 0.19, dim: [12, 8, 30], rt: 2.2, hi: 0.85, lo: 0.9, spaet: 1.9 },
    kaleido: { wet: 0.2, dim: [14, 14, 14], rt: 2.4, hi: 0.8, lo: 0.9, spaet: 2 }, courtyard: { wet: 0.1, dim: [40, 60, 50], rt: 0.9, hi: 0.4, spaet: 0.5, echo: [[0.11, 0.5], [0.19, 0.35]] },
    forest: { wet: 0.07, dim: [60, 60, 60], rt: 0.7, hi: 0.3, spaet: 0.8, echo: [[0.06, 0.3], [0.1, 0.25], [0.16, 0.2]] }, bridge: { wet: 0.08, dim: [80, 80, 80], rt: 1, hi: 0.35, spaet: 0.6, echo: [[0.2, 0.45], [0.33, 0.3]] },
    ship: { wet: 0.05, dim: [40, 50, 60], rt: 0.6, hi: 0.35, spaet: 0.5 },
  };
  const STD = { wet: 0.13, dim: [16, 9, 24], rt: 1.4, hi: 0.42, spaet: 1.5 };

  // Woraus die Gegner sind: [Material, Tonhöhe] – klein = höher, groß = tiefer. Unterklassen erben.
  const MATERIAL = {
    Ghoul: ['fleisch', 1], Bat: ['fleisch', 1.32], Fishman: ['fleisch', 1.02], Panther: ['fleisch', 0.95], Snake: ['fleisch', 1.2], Mondkalb: ['fleisch', 1.1], GiantBat: ['fleisch', 0.95], Medusa: ['fleisch', 0.95], Count: ['fleisch', 0.92],
    Doppel: ['fleisch', 1.02], Primadonna: ['fleisch', 1.05], AnglerFisch: ['fleisch', 0.8], Waldemar: ['fleisch', 0.76], Kettenhund: ['fleisch', 0.88], Amtsschimmel: ['fleisch', 0.8], Conductor: ['fleisch', 0.96], Awakened: ['funken', 0.82],
    Skeleton: ['knochen', 1], IceSkeleton: ['knochen', 1.12], Skull: ['knochen', 1.2], Pillar: ['knochen', 0.84], GiantSkeleton: ['knochen', 0.76], Theobald: ['knochen', 0.96], Hoehlenspinne: ['knochen', 1.4],
    Knight: ['metall', 1], LivingArmor: ['metall', 0.94], Schildwache: ['metall', 1.06], Hauptmann: ['metall', 0.92], SunWarden: ['metall', 0.88], Automat: ['metall', 1.15], Wetterhahn: ['metall', 1.42], Kasimir: ['metall', 1.18], Astrolab: ['metall', 1.3],
    Frankiermaschine: ['metall', 0.84], Reisswolf: ['metall', 0.78], Gargoyle: ['stein', 1], GolemBoss: ['stein', 0.74], Granitus: ['stein', 0.8], MannImMond: ['stein', 0.72], Puppet: ['holz', 1.25], Mannequin: ['holz', 1.05], Huepfsarg: ['holz', 0.86],
    Kunibert: ['holz', 0.74], Schreibtisch: ['holz', 0.8], Kuckucksuhr: ['holz', 0.95], Nachnahme: ['holz', 1.2], Lunatus: ['holz', 1.1], Snapper: ['pflanze', 1], Pitcher: ['pflanze', 0.92], ManTrap: ['pflanze', 0.78],
    FlyBook: ['papier', 1.1], Tome: ['papier', 0.86], Brief: ['papier', 1.25], Flieger: ['papier', 1.3], Ordner: ['papier', 0.92], Frostgeist: ['glas', 1], IceWitch: ['glas', 0.9], IceBoulder: ['glas', 0.78], Vitrina: ['glas', 0.88],
    Sternbild: ['glas', 1.12], Sternschnuppe: ['glas', 1.32], Ghost: ['geist', 1], Walzerpaar: ['geist', 1.06], Jelly: ['schleim', 1.1], Cocoon: ['schleim', 0.92], TentacleBoss: ['schleim', 0.78], Gustav: ['schleim', 0.86],
    Mimik: ['wachs', 1], Klingelbeutel: ['muenzen', 1], Raven: ['feder', 1.1], SeaEagle: ['feder', 0.96], Galvanifrosch: ['funken', 1.12],
  };
  const FLEISCH = ['fleisch', 1];
  function mat(e) { for (let c = e && e.constructor; c && c.name; c = Object.getPrototypeOf(c)) if (MATERIAL[c.name]) return MATERIAL[c.name]; return FLEISCH; }

  // Alte Namen ohne Material und neue Namen ohne alte Fassung
  const ALIAS = { hit: 'hit_fleisch', kill: 'kill_fleisch', bossHit: 'boss_fleisch' };
  const classic = (n) => (n.startsWith('hit_') ? 'hit' : n.startsWith('kill_') ? 'kill' : n.startsWith('boss_') ? 'bossHit' : n === 'blade' || n === 'pole' ? 'whip' : n);
  const CORE = ['select', 'whip', 'crack', 'candle', 'step', 'hit_fleisch', 'kill_fleisch', 'hit_knochen', 'kill_knochen', 'hurt', 'djump', 'land', 'whoosh', 'hit_metall', 'kill_metall', 'tink', 'throw', 'crit', 'door', 'latch', 'wall', 'crumble',
    'thunder', 'step_wood', 'stepWet', 'boss_fleisch', 'explode', 'splash', 'creak', 'shatter', 'boom', 'roar', 'growl', 'panther', 'raunen', 'hiss'];
  // Stimmen: lieber einmal stumm als die alte 8-Bit-Fassung, solange die gerechnete Probe noch fehlt
  const STIMME = new Set(['roar', 'growl', 'panther', 'raunen', 'hiss', 'psst']);

  let ac = null, w = null, dead = false, vars = null, seq = 0, flying = 0, bytes = 0;
  const bufs = Object.create(null), asked = Object.create(null), lastV = Object.create(null), open = new Map(), hi = [], lo = [], rooms = [];
  const on = () => (typeof Options === 'undefined' || Options.hdsfx !== false) && !(typeof Flug !== 'undefined' && Flug.stufe > 1);
  const spar = () => typeof Speicher !== 'undefined' && Speicher.on(); // Xbox: höchstens drei Varianten je Geräusch, 32 statt 48 kHz – halb so viel Speicher, kaum zu hören

  function pump() { while (w && !dead && flying < 2) { const j = hi.shift() || lo.shift(); if (!j) return; flying++; open.set(++seq, j); w.postMessage(Object.assign({ id: seq }, j.msg)); } }
  function fail() { // Worker ausgefallen: alle wartenden Aufträge absagen (Räume bekommen dann den alten Hall, Geräusche die Synth-Fassung)
    dead = true; const l = [...open.values(), ...hi, ...lo]; hi.length = lo.length = 0; open.clear(); flying = 0; l.forEach(j => j.lost && j.lost());
  }
  function attach(ctx) { // beim Aufbau der Klangkette; der Browser hält den Ton noch an, gerechnet wird trotzdem schon
    if (w || dead) return; ac = ctx;
    if (typeof Worker === 'undefined') { dead = true; return; }
    try { w = new Worker('js/klangwerk.js?v=' + (window.BUILD || '')); } catch (e) { dead = true; return; }
    w.onerror = fail; w.onmessageerror = fail;
    w.onmessage = (e) => { const m = e.data, j = open.get(m.id); if (!j) return; open.delete(m.id); flying--; if (!m.fehler) j.done(m); else if (j.lost) j.lost(); pump(); };
    hi.push({ msg: { k: 'names' }, done: (m) => { vars = m.vars; imeta = m.inst ? (spar() ? m.inst.spar : m.inst.normal) : null; preload(CORE); if (typeof W !== 'undefined' && W.ents) warm(W.ents); rest(); } }); pump();
  }
  const job = (n, v) => ({ n, msg: { k: 'sfx', n, v, sr: Math.min(spar() ? 32000 : 48000, ac.sampleRate) }, done: (m) => { const b = ac.createBuffer(1, m.data.length, m.rate); b.copyToChannel(m.data, 0); bytes += m.data.length * 4; (bufs[n] || (bufs[n] = [])).push(b); } });
  function preload(list) { // erst je eine Variante von allem, dann die übrigen
    if (!vars || dead) return; const neu = list.filter(n => vars[n] && !asked[n]); neu.forEach(n => { asked[n] = 1; });
    for (let v = 0; v < (spar() ? 3 : 4); v++) neu.forEach(n => { if (v < vars[n]) lo.push(job(n, v)); }); pump();
  }
  // Danach von allen übrigen Geräuschen je eine Variante (gut 3 MB): so klingt schon das erste Mal richtig. Wird eines gespielt, folgen die anderen
  function rest() {
    if (!vars || dead || (typeof Flug !== 'undefined' && Flug.tight)) return;
    for (const n of Object.keys(vars)) if (!asked[n]) { asked[n] = 2; lo.push(job(n, 0)); }
    pump();
  }
  function need(n) { // wird gerade gebraucht: nach vorn
    if (asked[n] === 2) { asked[n] = 1; for (let v = 1; v < (spar() ? 3 : 4); v++) if (v < vars[n]) lo.push(job(n, v)); } // die übrigen Varianten
    else if (!asked[n]) preload([n]);
    for (let i = lo.length - 1; i >= 0; i--) if (lo[i].n === n) hi.unshift(lo.splice(i, 1)[0]); pump();
  }
  function warm(ents) { // beim Betreten eines Raums: die Materialien seiner Gegner
    if (!vars || dead) return; const set = new Set();
    for (const e of ents) if (e && (e.kind === 'enemy' || e.kind === 'boss')) { const m = mat(e)[0]; set.add('hit_' + m); if (e.kind === 'boss') set.add('boss_' + m); else set.add('kill_' + m); }
    for (const n of set) if (asked[n] === 2) need(n);
    preload([...set]);
  }
  const has = (n) => on() && !dead && !!vars && (ALIAS[n] || n) in vars;
  function play(n, dst, rate) { // true = gespielt
    if (!has(n)) return false; const k = ALIAS[n] || n, b = bufs[k]; if (!b || !b.length) { need(k); return STIMME.has(k); }
    if (asked[k] === 2) need(k);
    let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === lastV[k]) i = (i + 1) % b.length; lastV[k] = i;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b[i]; s.playbackRate.value = (rate || 1) * (0.975 + Math.random() * 0.05); g.gain.value = 0.9 + Math.random() * 0.2; s.connect(g); g.connect(dst); s.start();
    return true;
  }
  // ---------------- Orchester (Optionen → MUSIKKLANG) ----------------
  // Je Instrument mehrere Lagen (Grundtöne). Ein Instrument ist erst bereit, wenn alle Lagen da sind – bis dahin spielt die Musik diese
  // Stimme noch mit dem alten Klang (kein Wechsel zwischen alt und neu mitten in einer Melodie). Gerechnet wird nur, was ein Stück braucht
  let imeta = null, ibytes = 0; const inst = Object.create(null);
  const musicOn = () => (typeof Options === 'undefined' || Options.hdmusic !== false) && !(typeof Flug !== 'undefined' && Flug.stufe > 1);
  function wantInst(names) { // false = Worker noch nicht so weit (später noch einmal fragen)
    if (dead) return true; if (!w || !vars) return false; if (!imeta) return true;
    for (const n of names) {
      const d = imeta[n]; if (!d || inst[n]) continue;
      const s = inst[n] = { st: 1, list: [], left: d.roots.length };
      for (const m of d.roots) iq.push({ msg: { k: 'inst', n, m, spar: spar() }, lost: () => { s.st = -1; }, done: (r) => {
        const b = ac.createBuffer(1, r.data.length, r.rate); b.copyToChannel(r.data, 0); ibytes += r.data.length * 4;
        s.list.push({ f: r.f, b, ls: r.ls, le: r.le }); if (--s.left === 0) s.st = 2;
      } });
    }
    ipump(); return true;
  }
  // Die Instrumente rechnet ein eigener Worker, einer nach dem anderen. Ist nichts mehr zu tun, wird er nach 3 s beendet: sein
  // Rechenspeicher (≈ 20 MB) ist dann sofort wieder frei, nur die fertigen Proben (≈ 5 MB auf der Xbox) bleiben
  let iw = null, iq = [], ibusy = null, iidle = 0;
  function ipump() {
    if (ibusy || dead) return;
    const j = iq.shift();
    if (!j) { clearTimeout(iidle); iidle = setTimeout(() => { if (iw && !ibusy && !iq.length) { iw.terminate(); iw = null; } }, 3000); return; }
    if (!iw) {
      try { iw = new Worker('js/klangwerk.js?v=' + (window.BUILD || '')); } catch (e) { [j, ...iq].forEach(x => x.lost()); iq = []; return; }
      iw.onmessage = (e) => { const m = e.data, x = ibusy; ibusy = null; if (x) { if (!m.fehler) x.done(m); else x.lost(); } ipump(); };
      iw.onerror = () => { const x = ibusy; ibusy = null; [x, ...iq].forEach(y => y && y.lost()); iq = []; if (iw) { iw.terminate(); iw = null; } };
    }
    ibusy = j; iw.postMessage(Object.assign({ id: 1 }, j.msg));
  }
  function voice(n, f) { // die Probe mit der nächstgelegenen Lage; null = noch nicht bereit
    const s = inst[n]; if (!s || s.st !== 2) return null;
    let best = null, bd = 9; for (const e of s.list) { const d = Math.abs(Math.log(f / e.f)); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  // Raum eines Gebiets als AudioBuffer; die letzten fünf bleiben gemerkt. Spar-Modus: kürzerer Hall. null = Worker fehlt (alter Hall)
  function room(theme, cb) {
    const P0 = RAUM[theme] || STD, lite = typeof View !== 'undefined' && View.lite, P = lite && P0.rt > 1.8 ? Object.assign({}, P0, { rt: 1.8 }) : P0, key = (RAUM[theme] ? theme : '') + (P === P0 ? '' : '*');
    if (dead || !w) { cb(null, 0); return; }
    const k = rooms.findIndex(r => r.key === key); if (k >= 0) { const r = rooms.splice(k, 1)[0]; rooms.unshift(r); cb(r.buf, P.wet); return; }
    hi.unshift({ msg: { k: 'room', P, sr: ac.sampleRate }, lost: () => cb(null, 0), done: (m) => { const b = ac.createBuffer(2, m.L.length, ac.sampleRate); b.copyToChannel(m.L, 0); b.copyToChannel(m.R, 1); rooms.unshift({ key, buf: b }); if (rooms.length > 5) rooms.pop(); cb(b, P.wet); } }); pump();
  }
  return {
    attach, play, has, classic, room, warm, preload, mat, RAUM, STD, MATERIAL, wantInst, voice, music: () => musicOn() && !dead && !!imeta,
    hit(e) { const m = mat(e); Audio8.sfx('hit_' + m[0], e.cx, m[1]); },
    kill(e) { const m = mat(e); Audio8.sfx('kill_' + m[0], e.cx, m[1]); },
    boss(e) { const m = mat(e); Audio8.sfx('boss_' + m[0], e.cx, m[1]); },
    get ok() { return !dead && !!vars; }, get stats() { return { klaenge: Object.keys(bufs).length, varianten: Object.values(bufs).reduce((a, b) => a + b.length, 0), mb: Math.round(bytes / 1e4) / 100, warten: hi.length + lo.length + flying + iq.length + (ibusy ? 1 : 0), rechner: !!iw, raeume: rooms.map(r => r.key), tot: dead, orchester: Object.keys(inst).filter(n => inst[n].st === 2), orchMb: Math.round(ibytes / 1e4) / 100 }; },
  };
})();
