// Schloss-Modus (Standard; ?arcade = lineares Arcade-Spiel – Plan in docs/SOTN-PLAN.md): aus den Kapiteln wird ein zusammenhängendes Schloss im Stil
// von Symphony of the Night. Die Kapitel sind Regionen, jeder Raum hat Türen in beide Richtungen (zurück durch den linken
// Rand, an den Türmen durch das Torhaus – nirgends muss man „hoch“ drücken), die Eingangshalle ist der Knoten: Kellerschacht hinab in die Katakomben (Aufzug
// zurück), Turmschacht über dem Sims hinauf zum Bergfried, Siegelschacht über der oberen Galerie zum Thron – auf der Karte liegen
// verbundene Räume Rand an Rand (Seitenausgänge links/rechts, Schächte oben/unten). Hinter besiegten Bossen öffnen sich neue Wege; Bosse bleiben
// besiegt und geben je ein Siegel. Kein Zeitlimit.
// Karte: jeder Raum zerfällt in Zellen zu 16×13 Kacheln (etwa ein Bildschirm); betretene Zellen werden aufgedeckt und mit
// den Siegeln im localStorage gemerkt. Pause → KARTE zeigt das ganze Schloss (Angriff: Zoom, Pfeile: Scrollen).
// Kammern wie in SotN: In der Speicherkammer (Steinnische mit Sarg und Kerzen) wird der Spielstand gesichert und die Energie aufgefüllt – er
// übersteht eine neue Browser-Sitzung (Titel: FORTSETZEN, ebenso nach Game Over). Die Warpkammer daneben wird beim
// Betreten freigeschaltet; mit ↑ geht es per Karte in jede freigeschaltete Warpkammer (Schnellreise).
// RPG wie in SotN: besiegte Gegner geben EXP, Stufenaufstieg („LEVEL UP!") erhöht max. HP, STR (Schaden) und CON (Abwehr);
// Treffer zeigen Schadenszahlen, Gegner lassen Gold, Herzen und Braten fallen. Pause → STATUS. Stufe, EXP, Besiegte und
// Spielzeit speichert die Speicherkammer (wie in SotN geht Ungespeichertes nach Game Over verloren).
// Geschichte: der zweite Held, der Bibliothekar und der lila Tentakel treiben sie in Gesprächen voran (Szenen an Relikten und Siegeln).
// Ausrüstung wie in SotN: Waffe, Rüstung, Amulett, Begleiter, Tränke (Pause → AUSRÜSTUNG), Funde, Beute und der Laden des Bibliothekars;
// MP und Zauber per Befehlseingabe (Zauberbücher im Laden).
'use strict';

const Castle = (() => {
  const on = /[?&]castle\b/.test(location.search) || !/[?&]arcade\b/.test(location.search); // Standard; ?arcade = lineares Arcade-Spiel
  const CW = 16, CH = 13;
  // Spielstände: Karte/Besitz (map), Speicherkammer (castle) und Fortsetzungspunkt (resume: beim Pausieren und beim Schließen des
  // Tabs). Der Testmodus (?test, Titel → TESTMODUS) hat eigene Plätze nachtmahr.test.*, der echte Spielstand bleibt unberührt.
  // Minispiele aus dem Titelmenü (free) spielen in einem eigenen Spielstand nachtmahr.mini.*: weit fortgeschritten, alles offen, und
  // weder der echte Spielstand noch der des Testmodus wird berührt
  let testing = on && /[?&]test\b/.test(location.search), free = false, KEY, SAVE_KEY, RESUME_KEY;
  const setKeys = () => { const p = free ? 'nachtmahr.mini.' : testing ? 'nachtmahr.test.' : 'nachtmahr.'; KEY = p + 'map'; SAVE_KEY = p + 'castle'; RESUME_KEY = p + 'resume'; };
  setKeys();
  const SOLID = '#=XYB', STAND = ['candle', 'chest', 'statue', 'ring', 'crumble', 'elevator', 'platform'];
  // Lage der Regionen auf der Schlosskarte (Zellen; jede Region ordnet ihre Räume selbst an, erster Raum bei 0,0). Die Übergänge
  // liegen Rand an Rand: unter der Eingangshalle die Katakomben (Kellerschacht), über ihr links der Bergfried (Turmschacht über dem
  // Sims), rechts der Thron (Siegelschacht unter der Decke); rechts der Großen Halle der Wintergarten, rechts der Marmorgalerie die Kathedrale
  const MOON_AT = [-25, -12]; // Mond: Kartenplatz hoch über der Sternwarte (Mondmeer; der Krater legt sich rechts an)
  const REGION_AT = { arrival: [-18, 0], 0: [0, 0], 1: [7, 1], 2: [2, -2], sun: [15, -11], expo: [20, -3], 3: [9, -2] };
  // Verbindungen zwischen den Regionen: [Raum A, Stelle A, Raum B, Stelle B, Bedingung]. Raum = [Kapitel-id, Index] (-1 = letzter),
  // Stelle: 'start' | 'exit' | 'right' (rechter Rand hinter der Bossarena) | { x, y } (Tür mit ↑, Kachel links unten, y = Standreihe)
  // | { e, x/y } (Randausgang, siehe isEdge). Die Schächte der Eingangshalle (y = Standreihe darunter, für Ziel und Wegweiser):
  // Kellerschacht im Boden zwischen Treppe und Rüstung, Turmschacht über dem Sims oben links, Siegelschacht über der oberen Galerie
  const CELLAR = { e: 'B', x: 56, door: 'cellar' }, SILL = { e: 'T', x: 3, y: 2, door: 'tower' }, SEAL = { e: 'T', x: 72, y: 2, door: 'seal' };
  const LINKS = [
    [['arrival', -1], 'exit', [0, 0], 'start', {}],               // Wald → Burghof (aufs Schiff geht es nicht zurück)
    [[0, 1], CELLAR, [1, 0], { e: 'T', x: 18 }, {}],               // Eingangshalle: Kellerschacht → Katakomben (Aufzug am Ufer wieder hinauf)
    [[0, 1], SILL, [2, 0], { e: 'B', x: 48 }, {}],                 // Eingangshalle: Turmschacht über dem Sims → Bergfried (Luke im Boden)
    [[0, 1], SEAL, [3, 0], { e: 'B', x: 0 }, { seals: true }],     // Eingangshalle: Siegelschacht über der oberen Galerie → Thron
    [[0, -1], 'right', ['expo', 0], 'start', { boss: true, vines: 1 }], // Große Halle hinter der Riesenfledermaus → Wintergarten (Dornenranken, bis die Sonne siegt)
    [[2, -1], 'right', ['sun', 0], 'start', { boss: true }],       // Marmorgalerie hinter Medusa → Sonnenkathedrale
  ];
  // Abkürzungen: Klappen zwischen Räumen, die auf der Karte übereinanderliegen, zu Fuß aber weit auseinander sind. Die Seite mit dem
  // Hebel öffnet sie (Peitsche; auch ↓ auf der Falltür oder ein Kopfstoß unter der Luke), danach gilt die Klappe für immer in beide
  // Richtungen: durch die Luke in der Decke springt man hinauf, auf der Falltür hält man ↓ und fällt hinab. Der Hebel steht stets auf
  // der Seite, die man später erreicht: so überspringt keine Klappe einen Boss, ein Siegel oder ein Relikt.
  // [id, Hebelseite, Stelle, Gegenseite, Stelle]; lever: Hebel (Kachelmitte), lrow: seine Standreihe (unter einer Luke)
  const BOLTS = [
    ['kolo', ['side', 'kolosseum'], { e: 'T', x: 80, lever: 82.6, lrow: 2 }, [0, 1], { e: 'B', x: 12 }],          // Kolosseum (über der Bahn) → Eingangshalle
    ['well', [1, 1], { e: 'T', x: 21, lever: 23.5, lrow: 4 }, [0, 3], { e: 'B', x: 21 }],                          // Brunnenschacht (oberer Steg) → Große Halle
    ['palm', ['expo', 0], { e: 'B', x: 14, lever: 12.6 }, [1, 2], { e: 'T', x: 91 }],                              // Palmenhaus → Eishöhle
    ['verl', ['side', 'verlies'], { e: 'B', x: 86, lever: 89.5 }, ['expo', 0], { e: 'T', x: 8 }],                  // Verlies (Sackgasse) → Palmenhaus
    ['werk', ['side', 'automatenwerk'], { e: 'B', x: 8, lever: 6 }, ['side', 'fundbuero'], { e: 'T', x: 54 }],     // Automatenwerk (Hallenende) → Fundbüro
    ['test', ['side', 'versuchsstrecke'], { e: 'B', x: 10, lever: 6.6 }, ['side', 'heldenamt'], { e: 'T', x: 44 }], // Versuchsstrecke (am Prellbock) → Amt für Heldentaten
    ['spie', [3, 2], { e: 'T', x: 61, lever: 64.5, lrow: 2 }, ['side', 'spiegeltunnel'], { e: 'B', x: 24 }],       // Brücke (über dem Engel) → Spiegeltunnel
    ['thea', ['side', 'theater'], { e: 'B', x: 108, lever: 110.6 }, ['expo', -1], { e: 'T', x: 8 }],               // Zuschauerraum (hinter den Rängen) → Menschenfalle
  ];
  for (const b of BOLTS) { b[2].door = 'bolt'; b[4].door = 'bolt'; }

  // ---------------- Spielstand: aufgedeckte Zellen, besiegte Bosse und Zwischengegner, freigeschaltete Warpkammern ----------------
  // seen: Raumschlüssel "<kapitel-id>:<raum>" → Set der Zellnummern; boss/mini/warp/vessel/relic/crack/flag: Schlüssel → 1;
  // inv: Gegenstand → Anzahl, eq: Platz (weapon/armor/acc/fam) → Gegenstand, famx: Begleiter → Erfahrung, best: Gegnerart → Siege
  let seen = {}, boss = {}, mini = {}, warp = {}, vessel = {}, relic = {}, crack = {}, flag = {}, inv = {}, eq = {}, famx = {}, best = {};
  const rel = (k) => !!relic[k] || (on && Options.allRelics); // Relikt vorhanden (Testhilfe „alle Relikte“ zählt mit)
  function loadState() { // Karten-Spielstand der aktuellen Plätze in den Speicher (beim Start und beim Wechsel Minispiele ⇄ echter Spielstand)
    seen = {}; boss = {}; mini = {}; warp = {}; vessel = {}; relic = {}; crack = {}; flag = {}; inv = {}; eq = {}; famx = {}; best = {};
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.v === 1) {
        for (const k in d.rooms) seen[k] = new Set(d.rooms[k]);
        boss = d.boss || {}; mini = d.mini || {}; warp = d.warp || {}; vessel = d.vessel || {};
        relic = d.relic || {}; crack = d.crack || {}; flag = d.flag || {}; inv = d.inv || {}; eq = d.eq || {}; famx = d.famx || {}; best = d.best || {};
      }
    } catch (e) { seen = {}; boss = {}; mini = {}; warp = {}; vessel = {}; relic = {}; crack = {}; flag = {}; inv = {}; eq = {}; famx = {}; best = {}; }
  }
  loadState();
  function save() {
    try {
      const rooms = {};
      for (const k in seen) rooms[k] = [...seen[k]];
      localStorage.setItem(KEY, JSON.stringify({ v: 1, rooms, boss, mini, warp, vessel, relic, crack, flag, inv, eq, famx, best }));
    } catch (e) { /* privater Modus: gilt nur für diese Sitzung */ }
  }
  // Spielstand der Speicherkammer: Ort (Kapitel-id, Raum, Kammer), Held, Herzen, Spezialwaffe, Peitsche, Punkte, Leben
  function readKey(k) {
    try {
      const d = JSON.parse(localStorage.getItem(k) || 'null'), s = d && d.v === 1 ? sIdx(d.s) : -1;
      if (s < 0 || !(d.r >= 0 && d.r < S()[s].rooms.length) || !d.place) return null;
      return { ...d, s };
    } catch (e) { return null; }
  }
  // Fortsetzen: der neuere von Speicherkammer und Fortsetzungspunkt; nach Game Over nur die Speicherkammer (wie in SotN)
  function readSave(chamberOnly) {
    const a = readKey(SAVE_KEY), b = chamberOnly ? null : readKey(RESUME_KEY);
    return a && b ? ((b.at || 0) > (a.at || 0) ? b : a) : a || b;
  }
  // Fortsetzungspunkt: Raum, Stelle (auf festem Boden die aktuelle, sonst der letzte sichere Punkt im Raum), Held, Werte
  function writeResume() {
    const p = W.player, s = W.stage, r = W.roomIdx;
    if (!on || !p || !p.alive || !S()[s] || inPrologue()) return;
    const cp = W.checkpoint && W.checkpoint.stage === s && W.checkpoint.room === r ? W.checkpoint : null;
    const here = p.onGround && p.state === 'normal' && !W.arenaOn;
    const place = here ? { px: Math.round(p.cx), feet: Math.round(p.feet), face: p.face, resume: 1 } : cp ? { px: cp.cx, feet: cp.feet, face: 1, resume: 1 } : 'start';
    try {
      localStorage.setItem(RESUME_KEY, JSON.stringify({ v: 1, s: S()[s].id, r, place, hero: Options.character, hearts: p.hearts, sub: p.sub, whip: p.whip,
        hp: p.hp, score: W.score, lives: W.lives, at: Date.now(), lv: rpg.lv, exp: rpg.exp, kills: rpg.kills, frames: rpg.frames, mp }));
    } catch (e) { /* privat */ }
  }
  const dropResume = () => { try { localStorage.removeItem(RESUME_KEY); } catch (e) { /* privat */ } };
  function writeSave(c, place) { // place: eigener Ort (Traumfeuer), sonst die Kammer
    const p = W.player;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, s: S()[c.s].id, r: c.r, place: place || { x: c.x, y: c.y, chamber: 'save' },
        hero: Options.character, hearts: p.hearts, sub: p.sub, whip: p.whip, score: W.score, lives: W.lives, at: Date.now(),
        lv: rpg.lv, exp: rpg.exp, kills: rpg.kills, frames: rpg.frames }));
      return true;
    } catch (e) { return false; }
  }

  const S = () => Levels.STAGES;
  const sIdx = (id) => S().findIndex(st => st.id === id);
  const roomKey = (s, r) => S()[s].id + ':' + r;
  const mainCount = (s) => S()[s].rooms.filter(d => !d.side).length; // ohne die Zusatzräume des Schloss-Modus
  const ref = ([id, r]) => { if (id === 'side') return SIDE[r] || null; const s = sIdx(id); return s < 0 ? null : { s, r: r < 0 ? mainCount(s) + r : r }; };
  const same = (a, s, r) => a && a.s === s && a.r === r;
  const dims = (def) => ({ cw: def.mapW || Math.ceil(def.w / CW), ch: def.mapH || Math.ceil(def.h / CH) }); // mapW/mapH: Kartenbreite/-höhe in Zellen (statt aufgerundet)
  const cellX = (x, cw, def) => clamp(Math.floor(def && def.mapW ? x * cw / def.w : x / CW), 0, cw - 1); // mapW: anteilig über die verkürzte Breite
  const cellY = (y, ch) => clamp(Math.floor(y / CH), 0, ch - 1);
  const floorRow = (def, col, from) => { for (let y = Math.max(0, from); y < def.h; y++) if (SOLID.includes(def.grid[y][col])) return y; return def.h - 1; };
  // Einbahn: vom Schiff (Prolog), vom Eisturm (Rutschpartie) und von der einstürzenden Brücke führt kein Weg zurück
  const oneWay = (def) => !!(def.atSea || def.dock || def.iceRamps || def.ents.some(e => e.type === 'bridgerun'));

  // ---------------- Zusatzräume: das Schloss wächst über die Kapitel hinaus ----------------
  // Räume, die es nur im Schloss-Modus gibt: sie hängen hinten an ihrer Region (der Arcade-Modus lädt sie nie) und sind nur
  // über Türen erreichbar. tier = Gefahrenstufe (stärkere Gegner, mehr EXP), at = Platz auf der Schlosskarte (Zellen, absolut).
  // In jedem liegt ein Lebensgefäß (max. HP +4, einmal je Gefäß) – Erkunden lohnt sich wie in SotN.
  const SIDE = {};
  // Hauptwege Rand an Rand (Schloss-Modus): Schächte statt ↑-Türen zwischen Eingangshalle, Katakomben, Bergfried und Thron
  function edgeHub() {
    const room = (id, i) => { const s = sIdx(id); return s >= 0 ? S()[s].rooms[i] : null; };
    const open = (def, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) def.grid[y][x] = '.'; };
    const ledge = (def, x0, x1, y) => { for (let x = x0; x <= x1; x++) def.grid[y][x] = '='; };
    const stair = (def, c0, r0, len, dir) => { for (let i = 0; i < len; i++) def.grid[r0 - i][c0 + i * dir] = dir > 0 ? '/' : '\\'; }; // wie levels.js
    const hall = room(0, 1), bell = room(0, 2), cave = room(1, 0), well = room(1, 1), keep = room(2, 0), vortex = room(3, 0);
    // Glockenturm und Brunnenschacht (30 Reihen, gut zwei Bildschirme) zählen auf der Karte zwei Zellen hoch: über dem Glockenturm
    // bleibt so Platz für den Thron, und die Große Halle liegt auf Höhe der oberen Halle
    if (bell) bell.mapH = 2;
    if (well) well.mapH = 2;
    if (hall) {
      open(hall, CELLAR.x, hall.h - 2, CELLAR.x + 1, hall.h - 1);                 // Kellerschacht im Boden
      ledge(hall, 24, 27, 5); ledge(hall, 14, 19, 3); ledge(hall, 0, 9, 3);       // vom Sims über der Galerie hinauf zum Turmschacht oben links
    }
    if (cave) stair(cave, 9, 10, 11, 1);                                          // Katakomben: Treppe am Ufer hinauf in den Kellerschacht
    if (keep) open(keep, 48, keep.h - 2, 49, keep.h - 1);                          // Bergfried: Luke im Boden (hinab in die Halle)
    if (vortex) open(vortex, 0, vortex.h - 2, 1, vortex.h - 1);                    // Seelenstrudel: Schacht links im Boden (hinab zum Siegeltor)
  }
  // Burghof Rand an Rand (Schloss-Modus): Schacht im Hof hinab ins Kolosseum (x 36, unter der Treppe); eine Treppe neben dem
  // rechten Torturm führt hinauf zum Absatz unter der Luke der Torstube (Reihe 3, x 30–32) – von dort ein einfacher Sprung hinein
  function edgeBurg() {
    const s = sIdx(0), yard = s >= 0 && S()[s].rooms[0];
    if (!yard) return;
    for (let y = yard.h - 2; y < yard.h; y++) for (let x = 36; x <= 37; x++) yard.grid[y][x] = '.';
    for (let i = 0; i < 8; i++) yard.grid[10 - i][40 - i] = '\\';              // Treppe von (40, 10) hinauf nach links bis (33, 3)
    for (let x = 30; x <= 32; x++) yard.grid[3][x] = '=';                    // Absatz unter der Luke
  }
  // Bergfried und Thron Rand an Rand (Schloss-Modus): Bibliothek rechts zur Schatzkammer, Loch in der Marmorgalerie hinab ins
  // Spiegelkabinett, im Glasturm ein Steg rechts zum Verlies, im Ballsaal ein Aufzug hinauf zur Luke ins Theaterfoyer
  function edgeKeep() {
    const room = (id, i) => { const s = sIdx(id); return s >= 0 ? S()[s].rooms[i] : null; };
    const lib = room(2, 1), gal = room(2, 3), glass = room(3, 1), ball = room(3, 3), gear = room(2, 2);
    if (lib) { for (let x = 29; x <= 34; x++) lib.grid[17][x] = '='; lib.grid[15][35] = lib.grid[16][35] = '.'; }
    if (lib) { lib.grid[2][0] = lib.grid[3][0] = '.'; for (let x = 1; x <= 2; x++) lib.grid[4][x] = '='; lib.ents.push({ type: 'hint', x: 1, y: 11, w: 4, h: 6, key: 'hintWall' }); } // Bibliothek: oben links eine Tür zum Glockenstuhl (Absatz an der Wand; x 3–4 bleibt offen: durch dieses Loch führt der Wandsprung-Schacht hinauf zur Galerie) // Bibliothek: Steg zur Öffnung rechts
    if (gal) for (let y = gal.h - 2; y < gal.h; y++) for (let x = 22; x <= 23; x++) gal.grid[y][x] = '.';      // Marmorgalerie: Loch ins Kabinett
    if (glass) glass.grid[14][26] = glass.grid[14][27] = '=';                                                 // Glasturm: Steg zur Öffnung rechts
    if (ball) { // Ballsaal: Treppe mit Podest hinauf zur Luke – Fuß auf dem sicheren Zielpodest (das Parkett davor ist verflucht)
      for (let i = 0; i < 6; i++) ball.grid[10 - i][108 - i] = '\\';
      for (let x = 97; x <= 102; x++) ball.grid[5][x] = '=';
      for (let i = 0; i < 5; i++) ball.grid[4 - i][97 + i] = '/';
    }
    if (gear) gear.grid[16][0] = gear.grid[17][0] = '.';                                                      // Uhrturm: Öffnung links zur Pendelhalle
    if (gear) gear.ents.unshift({ type: 'pendeco', x: 16, y: -4, z: 230, len: 600, R: 84, amp: 0.24, speed: 0.009 }); // Uhrturm: Riesenpendel tief hinten im Turm (Kulisse)
  }
  // Tiefe und Kammern Rand an Rand (Schloss-Modus): Löcher in der Eishöhle (Lücke in der Stachelgrube → Eisrutsche, vor dem Eisturm
  // → Eisaufzug) und in der Gruft (unter der Brücke → Gruftgang); Simse zu den Speicher-/Warpkammern an Brunnenschacht, Bibliothek,
  // Kathedrale und Palmenhaus; Aufzüge hinauf in die Menschenfalle (Luke des Himmelsaufzugs) und im Seelenstrudel (Vorzimmer)
  function edgeDeep() {
    const room = (id, i) => { const s = sIdx(id); return s >= 0 ? S()[s].rooms[i] : null; };
    const open = (def, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) def.grid[y][x] = '.'; };
    const ledge = (def, x0, x1, y) => { for (let x = x0; x <= x1; x++) def.grid[y][x] = '='; };
    const stair = (def, c0, r0, len, dir) => { for (let i = 0; i < len; i++) def.grid[r0 - i][c0 + i * dir] = dir > 0 ? '/' : '\\'; }; // wie levels.js
    const ice = room(1, 2), crypt = room(1, 4), well = room(1, 1), lib = room(2, 1), cath = room('sun', 0), palm = room('expo', 0), trap = room('expo', 3), vortex = room(3, 0), spire = room('sun', 1);
    if (ice) { open(ice, 40, 11, 41, 12); open(ice, 96, 11, 97, 12); }          // Eishöhle: Lücke in der Stachelgrube, Loch vor dem Eisturm
    if (crypt) open(crypt, 13, 11, 14, 12);                                       // Gruft: Loch unter der Brücke
    if (well) ledge(well, 27, 27, 22);                                            // Brunnenschacht: Steg bis zum rechten Rand
    if (lib) { open(lib, 0, 29, 0, 30); ledge(lib, 1, 2, 31); }                    // Bibliothek: Öffnung links über dem unteren Steg
    if (cath) { ledge(cath, 0, 4, 12); stair(cath, 13, 15, 8, -1); ledge(cath, 0, 5, 8); stair(cath, 0, 7, 8, 1); } // Kathedrale: Sims links oben (Doppelsprung); Treppe mit Podest hinauf ins Kaleidoskop
    if (palm) ledge(palm, 0, 11, 23);                                             // Palmenhaus: Sims links über dem Eingang
    if (trap) stair(trap, 11, 10, 11, 1);                                         // Menschenfalle: Treppe hinauf zur Luke
    if (vortex) { stair(vortex, 59, 10, 4, -1); ledge(vortex, 53, 55, 7); stair(vortex, 53, 6, 7, 1); } // Seelenstrudel: Treppe mit Podest hinauf ins Vorzimmer (Fuß vor dem Ausgang rechts)
    if (spire) spire.crumbleLedges = true;                                        // Sonnenturm: die Simse bröckeln unter den Füßen weg
    const itower = room(1, 3), dome = room('expo', 2);
    for (const def of [itower, spire]) if (def) { // Torhaus links vom Start (unsichtbar fest, gezeichnet von CastleDoor): der Held läuft nach links hinein
      for (let y = def.start.y - 3; y <= def.start.y; y++) def.grid[y][def.w - 1] = def.grid[y][def.w - 2] = 'G';
      for (const x of [def.w - 2, def.w - 1]) if (def.grid[def.start.y + 1][x] === '.') def.grid[def.start.y + 1][x] = '=';
    }
    if (dome) dome.start = { x: 2, y: dome.start.y };                              // Kuppel: Eingang am linken Rand statt mitten im Raum
    const mach = room('expo', 1); if (mach) open(mach, 70, mach.h - 2, 71, mach.h - 1); // Maschinenhalle: Luke hinab ins Galvani-Laboratorium
  }
  // Klappen (BOLTS): Simse und Treppen zu den Luken; wo die Decke offen ist, hält ein gemauerter Sturz die Luke
  function edgeHatch() {
    const room = (id, i) => { const s = sIdx(id); return s >= 0 ? S()[s].rooms[i] : null; }, side = (k) => SIDE[k] && S()[SIDE[k].s].rooms[SIDE[k].r];
    const ledge = (def, x0, x1, y) => { for (let x = x0; x <= x1; x++) def.grid[y][x] = '='; };
    const stair = (def, c0, r0, len, dir) => { for (let i = 0; i < len; i++) def.grid[r0 - i][c0 + i * dir] = dir > 0 ? '/' : '\\'; }; // wie levels.js
    const lintel = (def, x) => { for (const k of [-2, -1, 2, 3]) if (def.grid[0][x + k] === '.') def.grid[0][x + k] = '#'; };
    const kolo = side('kolosseum'), well = room(1, 1), ice = room(1, 2), palm = room('expo', 0), fund = side('fundbuero'), amt = side('heldenamt'), bridge = room(3, 2), trap = room('expo', 3), track = side('versuchsstrecke');
    if (kolo) { stair(kolo, 75, 7, 5, 1); ledge(kolo, 80, 83, 3); lintel(kolo, 80); }                                        // Kolosseum: vom letzten Steg die Treppe hinauf
    if (well) lintel(well, 21);
    if (ice) { stair(ice, 86, 7, 5, 1); ledge(ice, 91, 93, 3); lintel(ice, 91); ice.ents = ice.ents.filter(e => !(e.type === 'icicle' && (e.x === 89 || e.x === 92))); } // Eishöhle: Treppe hinter dem letzten Steg
    if (palm) { ledge(palm, 13, 15, 9); ledge(palm, 7, 10, 5); lintel(palm, 8); const c = palm.ents.find(e => e.type === 'candle' && e.x === 12 && e.y === 27); if (c) { c.x = 6; c.y = 25; } } // Palmenhaus: zwei Simse hinauf, Kerze macht dem Hebel Platz
    if (fund) { ledge(fund, 58, 60, 14); ledge(fund, 51, 53, 10); ledge(fund, 57, 59, 7); ledge(fund, 53, 56, 5); }           // Fundbüro: Regalböden hinauf
    if (amt) ledge(amt, 43, 46, 5);
    if (bridge) { ledge(bridge, 61, 65, 3); lintel(bridge, 61); }                                                             // Brücke: Sims über dem Engel
    if (trap) { ledge(trap, 2, 4, 7); ledge(trap, 6, 10, 3); lintel(trap, 8); }
    if (track) track.mapW = 8; // Versuchsstrecke: auf der Karte acht Zellen (ihr Ende liegt über dem Amt)
  }
  function buildSide() {
    const R = Levels.room;
    const add = (key, id, tier, at, def) => {
      const s = sIdx(id);
      if (s < 0) return;
      def.side = key; def.tier = tier; def.mapAt = at;
      S()[s].rooms.push(def); SIDE[key] = { s, r: S()[s].rooms.length - 1 };
    };
    edgeHub();
    edgeBurg();
    edgeKeep();
    edgeDeep();
    // Kolosseum (unter dem Burghof): Kampfbahn mit Rittern und Skeletten, Zombies und Schädel kommen immer nach – zum Aufleveln.
    // Hinein fällt man durch den Schacht im Burghof, hinauf führt eine Treppe (x 36); ein Loch in der Arena führt
    // hinab in den Kerker, rechts geht es durch die Kasematte in die Katakomben
    add('kolosseum', 0, 2, null, R(84, 'gallery')
      .ground(0, 83).fill(50, 11, 51, 12, '.').stair(27, 10, 11, 1)
      .fill(10, 8, 14, 8, '=').fill(24, 7, 28, 7, '=').fill(40, 8, 44, 8, '=').fill(54, 7, 60, 7, '=').fill(70, 8, 74, 8, '=')
      .candle(6, 9, 'H').candle(12, 6).candle(27, 5, '$').candle(42, 6, 'H').candle(57, 5).candle(72, 6, 'H')
      .enemy('knight', 20, 10).enemy('skel', 34, 10).enemy('knight', 48, 10).enemy('skel', 58, 10).enemy('knight', 76, 10)
      .enemy('ghost', 30, 4).enemy('ghost', 60, 4)
      .prop('wz', { k: 'bahn', x: 61, y: 4, ball: 54.5, pins: 63 }) // Kegelbahn mit neun mürrischen Kegelknochen (js/wuerze.js)
      .zone('ghoul', 8, 80, { interval: 120, max: 3 }).zone('skull', 20, 70, { interval: 300, max: 1 })
      .statue(4, 10).chest(78, 10, 'big').prop('vessel', { x: 72, y: 7 }) // am Ende liegt das erste Relikt (Doppelsprung)
      .label('KOLOSSEUM').start(2, 10).done());
    // Unterirdischer Kanal (rechts hinter der Gruft): zwei Becken mit Fischmenschen, Trittsteine, bröckelnde Steine; am Anfang ein Loch
    // hinab in die versunkene Kapelle, in der Mitte eine Treppe hinauf in den Pumpenschacht (zur Kuppel des Wintergartens)
    add('kanal', 1, 3, null, R(112, 'cave')
      .ground(0, 14).fill(6, 11, 7, 12, '.').fill(15, 11, 34, 12, '~')
      .fill(17, 9, 20, 9, '=').fill(24, 8, 27, 8, '=').fill(31, 9, 33, 9, '=')
      .ground(35, 52).fill(43, 8, 46, 8, '=').stair(39, 10, 11, 1)
      .fill(53, 11, 70, 12, '~').crumble(55, 9).crumble(59, 8).crumble(63, 9).fill(67, 9, 69, 9, '=')
      .ground(71, 111).fill(80, 8, 86, 8, '=').fill(94, 7, 100, 7, '=')
      .candle(4, 9).candle(10, 9, 'H').candle(25, 6).candle(43, 6, 'H').candle(50, 9, '$').candle(68, 7, 'H').candle(83, 6).candle(105, 9, 'H')
      .enemy('skel', 44, 10).enemy('skel', 107, 10).enemy('bat', 30, 3).enemy('bat', 64, 3).enemy('ghost', 60, 4).enemy('knight', 102, 10)
      .zone('fish', 15, 34, { interval: 180, max: 2 }).zone('fish', 53, 70, { interval: 180, max: 2 })
      .statue(37, 10).statue(73, 10).chest(95, 6, 'big').prop('vessel', { x: 98, y: 6 })
      .mini('olm', 73, 97, 75, 0)                                        // Grottenolm Gustav hinter dem zweiten Becken (js/olm.js)
      .label('UNTERIRDISCHER KANAL').start(2, 10).done());
    // Schatzkammer (rechts neben der Bibliothek, hinter rissigem Gestein): Empore mit dem Lebensgefäß, fliegende Bücher und ein Zauberbuch
    add('schatz', 2, 3, null, R(40, 'library')
      .ground(0, 39).stair(14, 10, 4, 1).fill(18, 7, 27, 7, '=').stair(31, 10, 4, -1)
      .prop('lectern', { x: 8, y: 10 }).prop('globe', { x: 35, y: 10 })
      .enemy('tome', 22, 4).enemy('book', 10, 9).enemy('book', 30, 9).enemy('book', 24, 6)
      .candle(5, 9, 'H').candle(12, 9).candle(20, 5, '$').candle(26, 5, 'H').candle(37, 9)
      .chest(37, 10, 'big').prop('vessel', { x: 22, y: 6 })
      .label('SCHATZKAMMER').start(2, 10).done());
    // Verlies (rechts am Glasturm, hinter rissigem Gestein): Ritter, Feuersäule, Geister – Stufe 7, für das Endspiel
    add('verlies', 3, 7, null, R(96, 'crypt')
      .ground(0, 95)
      .fill(12, 8, 16, 8, '=').fill(26, 7, 31, 7, '=').fill(42, 8, 46, 8, '=').fill(58, 7, 63, 7, '=').fill(74, 8, 78, 8, '=')
      .set(36, 10, 'X').set(36, 9, 'X')
      .candle(5, 9, 'H').candle(14, 6).candle(28, 5, 'H').candle(44, 6, '$').candle(62, 5, 'H').candle(76, 6, 'R').candle(88, 9, 'H')
      .enemy('knight', 22, 10).enemy('knight', 40, 10).enemy('pillar', 52, 10).enemy('knight', 68, 10).enemy('knight', 84, 10)
      .enemy('ghost', 30, 4).enemy('ghost', 70, 4).enemy('bat', 50, 3).enemy('bat', 86, 3)
      .zone('skull', 10, 90, { interval: 260, max: 2 }).zone('ghoul', 10, 90, { interval: 150, max: 2 })
      .statue(48, 10).chest(92, 10, 'big').prop('vessel', { x: 60, y: 6 })
      .mini('hauptmann', 50, 74, 52, 0)                                   // der Wachhauptmann (js/hauptmann.js)
      .label('VERLIES').start(2, 10).done());
    // Wehrgang (zwischen Hotelaufzug und Bergfried, Rand an Rand): Mauerkrone im Gewitter, zwei Scharten zum Überspringen, Raben und ein Ritter
    add('wehrgang', 2, 3, null, R(72, 'courtyard')
      .ground(0, 22).ground(26, 47).ground(51, 71)
      .fill(12, 7, 15, 7, '=').fill(36, 7, 40, 7, '=').fill(60, 7, 63, 7, '=')
      .candle(5, 9, 'H').candle(13, 5).candle(30, 9).candle(38, 5, '$').candle(44, 9, 'H').candle(61, 5).candle(68, 9)
      .enemy('raven', 18, 6).enemy('knight', 34, 10).enemy('raven', 45, 5).enemy('skel', 58, 10).enemy('bat', 66, 3)
      .statue(31, 10)
      .label('WEHRGANG').start(2, 10).done());
    // Himmelsbrücke (vom Kathedralendach zum Himmelsaufzug hinab zur Menschenfalle, offen nach beiden Bossen): Steg über dem Wolkenmeer
    add('himmel', 'sun', 5, null, R(128, 'bridge')
      .fill(0, 9, 5, 12, '#').fill(6, 9, 121, 9, '=').fill(122, 9, 127, 12, '#')
      .fill(24, 9, 26, 9, '.').fill(52, 9, 55, 9, '.').fill(72, 9, 74, 9, '.').fill(98, 9, 100, 9, '.')
      .fill(42, 6, 47, 6, '=').fill(106, 6, 110, 6, '=')
      .candle(10, 6, 'H').candle(30, 6).candle(44, 4, '$').candle(60, 6, 'H').candle(80, 6, '7').candle(96, 6).candle(108, 4, 'H')
      .enemy('raven', 20, 7).enemy('raven', 64, 7).enemy('ghost', 40, 5).enemy('raven', 104, 7)
      .statue(46, 8)
      .mini('hahn', 75, 97, 77, 0)                                      // Kirchturmhahn Kasimir zwischen zwei Lücken im Steg (js/kirchhahn.js)
      .label('HIMMELSBRÜCKE').start(2, 8).done());
    // Sims unter der Decke der Eingangshalle zwischen zwei Kronleuchtern (nur fliegend erreichbar): die obere Galerie mit dem
    // Siegelschacht (edgeHub). Der Dachboden liegt links neben der oberen Halle – vom Sims oben links (Doppelsprung) geht es hinein
    const foyer = sIdx(0) >= 0 && S()[sIdx(0)].rooms[1];
    if (foyer) for (let x = 62; x <= 74; x++) foyer.grid[3][x] = '=';
    add('attic', 0, 3, null, R(48, 'library')
      .ground(0, 47).fill(9, 8, 14, 8, '=').fill(21, 7, 28, 7, '=').fill(35, 8, 40, 8, '=')
      .candle(4, 9, 'H').candle(12, 6).candle(24, 5, '$').candle(38, 6, 'H').candle(44, 9)
      .enemy('bat', 16, 3).enemy('bat', 32, 3).enemy('ghost', 26, 4).enemy('book', 40, 9)
      .chest(44, 10, 'big').prop('vessel', { x: 24, y: 6 })
      .label('DACHBODEN').start(2, 10).done());
    LINKS.push([[0, 1], { e: 'L', y: 2 }, ['side', 'attic'], { e: 'R', y: 10 }, {}]); // Eingangshalle, Sims oben links → Dachboden
    // Kerker unter dem Kolosseum: früh betretbar, aber ein Gitter (bis zur Decke vermauert) trennt die Zelle des Gefangenen ab –
    // erst die Nebelgestalt schwebt hindurch (wie in SotN: das Ziel sieht man lange, bevor man es erreicht). Man fällt durch das Loch
    // in der Arena herein, eine Treppe (x 17) führt wieder hinauf
    const kerker = R(56, 'crypt')
      .ground(0, 55).fill(34, 0, 34, 6, '#').fill(8, 8, 12, 8, '=').fill(20, 7, 22, 7, '=').fill(44, 8, 48, 8, '=').stair(27, 10, 11, -1)
      .candle(5, 9, 'H').candle(10, 6).candle(23, 5, '$').candle(30, 9).candle(40, 9).candle(52, 9, 'H')
      .enemy('skel', 16, 10).enemy('ghost', 24, 4).enemy('skel', 28, 10).enemy('bat', 12, 3)
      .prop('vessel', { x: 50, y: 9 }).chest(53, 10, 'big')
      .label('KERKER').start(2, 10).done();
    kerker.grates = [{ x: 34, y0: 7, y1: 10 }];
    add('kerker', 0, 2, null, kerker);
    LINKS.push([['side', 'kolosseum'], { e: 'B', x: 50 }, ['side', 'kerker'], { e: 'T', x: 17 }, {}]); // Kolosseum: Loch in der Arena → Kerker
    // Hotel Krat (Hommage an „Lies of P“): Lobby über dem Burghof – ein sicherer Ort mit Sternlampe (Speichern), Aufzug (Warp),
    // Grammophon (Schallplatten), dem Portier (eine Puppe, die nicht lügen kann) und seinem Laden. Unter der Galerie hinter einer
    // Haustierklappe der Gepäckraum: nur die Wolfsgestalt kommt hinein. Links geht es in den Bahnhof, rechts von der Galerie in den
    // Hotelaufzug (hinab zum Zwinger über dem Burgtor, hinüber nach Zimmer 13). Möbel und Tresen sind
    // Blender-Modelle (img/krat3d.png); decor: [Bild, Anker x, Anker y (px), gespiegelt, unten abschneiden bei y]
    const D = (k, tx, row, flip) => [k, Math.round(tx * T + 8), (row + 1) * T, !!flip];
    const hotel = R(64, 'hotel', 20)
      .ground(0, 63, 18)
      .stair(31, 17, 7, 1).fill(38, 11, 63, 11, '=')            // Treppe mit rotem Läufer zur Galerie
      .fill(56, 12, 56, 16, '#')                                 // Wand des Gepäckraums, unten die Haustierklappe
      .candle(6, 14, 'H').candle(19, 14).candle(41, 8, '$').candle(52, 8, 'H').candle(60, 8)
      .chest(61, 10).chest(62, 17, 'big').prop('vessel', { x: 60, y: 17 })
      .prop('orakel', { x: 39, y: 17 })                         // unter der Galerie: Wahrsageautomat „Madame Mystika“ (js/orakel.js)
      .music('hotel').label('HOTEL KRAT').start(2, 17).done();
    hotel.grates = [{ x: 56, y0: 17, y1: 17, pet: true }];
    hotel.decor = [D('keys', 24, 14.6), D('chair', 6.6, 17), D('chair', 11.4, 17, true), D('cart', 17.5, 17), D('chair', 48, 17), D('cart', 52.5, 17, true)];
    add('hotel', 0, 1, null, hotel);
    // Bahnhof Krat: Bahnsteighalle mit Glasdach. Die Dampflok „KRAT“ steht mit zwei Wagen unter Dampf, davor Bahnsteigdächer,
    // Bänke und Gaslaternen, oben eine Fußgängerbrücke und die Abfahrtstafel. Hier sind die Puppen los: Gepäckträger ohne Fäden.
    const station = R(112, 'station', 20)
      .ground(0, 111, 18)
      .stair(36, 17, 7, 1).fill(43, 11, 69, 11, '=').stair(76, 17, 7, -1)   // Fußgängerbrücke über die Halle
      .fill(0, 9, 12, 9, '=').stair(21, 17, 9, -1).stair(2, 8, 9, 1)          // Sims am Stellwerk als Podest: Treppe hinauf, weiter zum Schacht in den Lokschuppen
      .fill(70, 4, 84, 4, '=').chest(84, 3)                                   // Signalbrücke unter dem Dach (nur mit Supersprung)
      .candle(4, 15, 'H').candle(28, 15, '6').candle(46, 8, '$').candle(56, 8, 'H').candle(66, 8).candle(88, 15, 'W').candle(104, 15)
      .enemy('raven', 30, 5).enemy('raven', 84, 4)
      .chest(0, 8, 'big').prop('vessel', { x: 56, y: 10 })
      .prop('zugtor', { x: 58, y: 17 }).prop('pfadtor', { x: 90, y: 17 })                                      // Gleis 2: Zug ins Umland (js/umland.js)
      .prop('abfahrt', { x: 49, y: 17 }).prop('saeule', { x: 32, y: 17 })                                      // Abfahrtstafel und Litfaßsäule (js/bahnhof.js)
      .music('stage1').label('BAHNHOF KRAT').start(2, 17).done();
    station.puppets = [[20, 17], [50, 10], [63, 10], [70, 17], [92, 17], [102, 17]];
    const rail = 18 * T + 10, plat = 18 * T; // Gleis hinter der Bahnsteigkante: die Räder verschwinden unter der Kante
    station.decor = [
      ['wagon', 400, rail, false, plat], ['wagon', 626, rail, false, plat], ['loco', 892, rail, false, plat],
      ...[64, 192, 320, 448, 1344, 1472, 1600, 1728].map(x => ['canopy', x, plat, false]),
      ['sign', 416, plat - 62, false], ['sign', 1536, plat - 62, false], ['clock', 56 * T + 8, 12 * T, false],
      ...[160, 352, 1408, 1632].map((x, i) => ['bench', x, plat, i % 2 === 1]), ...[96, 480, 1296, 1696].map(x => ['lamppost', x, plat, false]),
      ['board', 56 * T + 8, 40],
    ];
    add('bahnhof', 0, 2, null, station);
    // Lokschuppen (über dem Bahnhof, Lastenaufzug vom linken Bahnsteig, Luke links im Boden): Arena des Zugführers, einer riesigen
    // Schaffnerpuppe. Danach liegen die Dampfstiefel (Supersprung) im Schuppen, und gleich daneben ein Kransims, das man nur mit ihnen erreicht.
    const shed = R(40, 'station', 20)
      .ground(0, 39, 18).fill(1, 18, 2, 19, '.')                 // Luke des Lastenaufzugs
      .fill(0, 10, 10, 10, '=')                                   // Sims über dem Wasserkran (nur mit Supersprung), links hinaus ins Automatenwerk
      .candle(3, 14, 'H').candle(16, 14).candle(30, 13, '$').candle(37, 14, 'H')
      .prop('vessel', { x: 7, y: 9 })
      .mini('conductor', 18, 38, 20, 0)
      .music('stage1').label('LOKSCHUPPEN').start(4, 17).done();
    shed.decor = [['loco', 150, 18 * T + 10, false, 18 * T], ['crane', 6 * T, 18 * T, false], ...[2 * T, 17 * T, 26 * T, 36 * T].map(x => ['lamppost', x, 18 * T, false])];
    add('schuppen', 0, 3, null, shed);
    // Zimmer 13 (Hotel Krat, Galerie): seit 1391 abgeschlossen – der Schlüsselbund des Gefangenen passt nirgends, nur hier
    const room13 = R(28, 'hotel', 13)
      .ground(0, 27)
      .candle(6, 7, 'H').candle(24, 7)
      .mini('schrank', 1, 26, 4, 0)                                      // Kleiderschrank Kunibert, seit 1391 verschlossen (js/schrank.js)
      .music('hotel').label('ZIMMER 13').start(2, 10).done();
    room13.decor = [D('bed', 15.5, 10), D('chair', 10, 10), D('cart', 25, 10, true)];
    add('zimmer13', 0, 1, null, room13);
    // Spiegelkabinett (unter der Marmorgalerie: durch das Loch im Boden hinein, mit dem Aufzug links wieder hinauf): Galerie der
    // Spiegel wie in Versailles. Aus der Spiegelwand rechts tritt der Doppelgänger. Danach liegt sein Schatten als Begleiterkarte
    // im Saal; hinten eine brüchige Wand mit Mauerbraten, dahinter oben in den Spiegelschacht.
    const mirrors = R(40, 'mirror')
      .ground(0, 39)
      .fill(33, 7, 36, 7, '=')                                    // Empore mit dem Lebensgefäß
      .fill(36, 5, 39, 10, '#').fill(37, 8, 39, 10, '.').set(36, 10, 'X').set(36, 9, 'Y') // brüchige Wand: Braten, Goldsack – dahinter die Tür zum Spiegeltunnel
      .stair(0, 10, 6, 1).fill(6, 5, 8, 5, '=').stair(8, 4, 5, -1) // Treppe mit Podest hinauf zum Loch in der Galerie
      .candle(7, 6, 'H').candle(31, 6).candle(36, 4, '$')
      .prop('vessel', { x: 34, y: 6 })
      .mini('doppel', 9, 29, 11, 0)
      .music('stage3').label('SPIEGELKABINETT').start(2, 10).done();
    mirrors.mhall = true; // Galerie der Spiegel wie in Versailles: Rückwand aus echten Spiegeln (tiles.js drawMirrorHall)
    add('spiegel', 2, 4, null, mirrors);
    LINKS.push([[2, -1], { e: 'B', x: 22 }, ['side', 'spiegel'], { e: 'T', x: 4 }, {}]); // Marmorgalerie: Loch im Boden → Spiegelkabinett
    // Spiegeltunnel: eine Spiegelgalerie wie in Versailles als Röhre, die sich um ihre Längsachse dreht (wie der Seelenstrudel) –
    // riesige Arkadenspiegel aus vielen Scheiben, Pilaster aus rotem Marmor, Gold; die Spiegel spiegeln wirklich (js/mirror.js),
    // der Parkettboden auch. Davor der Spiegelschacht: gebaut wie der Glasturm – im Zickzack über Treppen und zwei Aufzüge vom
    // Kabinett oben hinab zum Tunnel, ringsum eine stehende Spiegelröhre, die sich auf den Treppen mitdreht. Der Tunnel endet am
    // Foyer des Hoftheaters: hinüber erst mit allen Siegeln, von dort zurück immer (Schleife zwischen Bergfried und Thron).
    const tunnel = R(128, 'mirror')
      .ground(0, 127)
      .fill(100, 9, 101, 10, '#').fill(110, 7, 115, 7, '=')                          // Verlängerung: Sockel, Konsole
      .candle(106, 8, 'H').candle(113, 5, '$').candle(122, 8)
      .enemy('ghost', 104, 4).enemy('knight', 118, 10)
      .prop('candelabra', { x: 108, y: 10 }).prop('candelabra', { x: 124, y: 10 })
      .fill(20, 9, 21, 10, '#').fill(44, 8, 45, 10, '#').fill(70, 9, 71, 10, '#')     // Marmorsockel zum Überspringen
      .fill(30, 7, 35, 7, '=').fill(56, 7, 61, 7, '=').fill(80, 8, 84, 8, '=')         // vergoldete Konsolen
      .candle(10, 8, 'H').candle(32, 5).candle(50, 8, '$').candle(58, 5, 'H').candle(76, 8).candle(90, 8, 'H')
      .enemy('ghost', 26, 4).enemy('bat', 40, 3).enemy('ghost', 64, 4).enemy('knight', 52, 10).enemy('bat', 86, 3)
      .prop('vessel', { x: 58, y: 6 })
      .prop('candelabra', { x: 6, y: 10 }).prop('candelabra', { x: 16, y: 10 }).prop('candelabra', { x: 38, y: 10 })
      .prop('candelabra', { x: 64, y: 10 }).prop('candelabra', { x: 76, y: 10 }).prop('candelabra', { x: 93, y: 10 })
      .music('stage3').label('SPIEGELTUNNEL').start(2, 10).done();
    add('spiegeltunnel', 2, 5, null, tunnel);
    const shaft = R(28, 'mirror', 44)
      .ground(0, 27)
      .stair(6, 41, 5, 1).fill(11, 37, 18, 37, '=')
      .stair(14, 36, 5, 1).fill(19, 32, 26, 32, '=')
      .stair(24, 31, 5, -1).fill(10, 27, 19, 27, '=')
      .elevator(8, 27, 19).fill(10, 19, 15, 19, '=')
      .stair(12, 18, 5, 1).fill(17, 14, 25, 14, '=')
      .stair(24, 13, 5, -1).fill(10, 9, 19, 9, '=')
      .elevator(8, 9, 3).fill(10, 3, 18, 3, '=').fill(0, 3, 7, 3, '=')                 // oben: Steg vom Kabinett herein
      .candle(12, 35).candle(17, 35, 'H').candle(21, 30).candle(25, 30, '$').candle(11, 25, 'H').candle(18, 25)
      .candle(11, 17, 'H').candle(19, 12, 'W').candle(24, 12).candle(12, 7, 'H').candle(17, 7)
      .enemy('knight', 14, 26).enemy('ghost', 16, 34).enemy('ghost', 20, 6).enemy('bat', 22, 24).enemy('bat', 6, 15)
      .chest(17, 2).prop('vessel', { x: 11, y: 2, id: 46 }) // id: Speicherschlüssel des alten Schachts (Gefäß stand bei x 46)
      .music('stage3').label('SPIEGELSCHACHT').start(2, 41).done();
    shaft.mtower = true; // Spiegelröhre wie der Glasturm (tiles.js drawMirrorTower)
    shaft.mapH = 3; // 44 Reihen: auf der Karte drei Zellen hoch (passt zwischen Galerie und Ballsaal)
    add('spiegelschacht', 2, 5, null, shaft);
    // Versunkene Kapelle (unter dem Kanal, Loch am Kanalanfang): oben eine Luftblase mit Steg, darunter alles unter Wasser – nur
    // mit dem Taucherhelm zu erkunden. Säulenstümpfe, Simse, eine versunkene Glocke (Blender), Quallen, Altar mit Lebensgefäß.
    const chapel = R(64, 'crypt', 26)
      .ground(0, 63, 24)
      .fill(0, 8, 10, 9, '#').stair(10, 7, 8, -1)                                       // Steg in der Luftblase, Treppe hinauf in den Kanal
      .fill(14, 14, 15, 23, '#').fill(30, 12, 31, 23, '#').fill(46, 14, 47, 23, '#')    // Säulenstümpfe
      .fill(8, 18, 12, 18, '=').fill(20, 15, 26, 15, '=').fill(36, 19, 42, 19, '=').fill(52, 16, 58, 16, '=')
      .fill(56, 21, 61, 23, '#')                                                        // Altar
      .candle(2, 5, 'H').candle(6, 5)
      .enemy('bat', 4, 3)
      .chest(24, 14, 'big').prop('vessel', { x: 58, y: 20 })
      .mini('angler', 36, 62, 38, 10)                                   // Angler Anselm mit dem Ewigen Licht (js/angler.js), nur unter Wasser
      .music('stage2').label('VERSUNKENE KAPELLE').start(2, 7).done();
    chapel.waterLine = 9;
    chapel.jellies = [[18, 11], [27, 18], [35, 13], [44, 20], [54, 12]];
    chapel.decor = [D('sbell', 33.5, 23)];
    add('kapelle', 1, 4, null, chapel);
    // Eisrutsche (Lücke in der Stachelgrube der Eishöhle, offen erst mit Enterhaken und Schattenmantel): eine Hindernis-Rutschpartie abwärts rund um einen
    // Turm aus Höhlenfels im Eis (PS2-3D wie der Eisturm, eigener Mantel mit Kristallbüscheln und gefrorenen Wasserfällen).
    // Vier Runden um den Turm: Stacheln im Rutschweg überspringen, eine Eiswand, die nur ein Dash zerschlägt, unter niedrigen
    // Eisdecken durchrutschen (geduckt mit Tempo: Bauchrutscher), eine unterbrochene Rampe (am Fuß Stacheln – vorher abspringen),
    // zwei Gruben, zu breit für jeden Sprung, nur am Ankerring zu überschwingen, Schanzen über Stachelreihen. Unten ein Schatz
    // und ein Lebensgefäß, dann durch das Loch hinab in den Eiskeller und mit dem Eisaufzug zurück hinauf.
    const slide = R(60, 'ice', 88)
      // Runde 1: Gipfel, Rampe, Stachelfeld, Eiswand (Dash), niedrige Eisdecke (rutschen), unterbrochene Rampe
      .fill(0, 6, 5, 7, '#').statue(3, 5)
      .stair(14, 14, 9, -1)                                                       // R1: (6,6) → (14,14)
      .fill(14, 15, 19, 16, '#').fill(20, 15, 23, 15, '^').fill(20, 16, 23, 16, '#').fill(24, 15, 41, 16, '#') // Stachelfeld im Boden
      .statue(25, 14)
      .fill(28, 5, 29, 12, '#').prop('icewall', { x: 28, y0: 13, y1: 14 })        // Fels, darunter die Eiswand
      .fill(32, 7, 38, 13, '#').prop('crawl', { x0: 32, x1: 38, row: 14, style: 'ice' }) // niedrige Eisdecke: eine Kachel Luft
      .stair(49, 22, 8, -1)                                                       // R2: (42,15) → (49,22)
      .fill(49, 23, 52, 23, '^').fill(49, 24, 52, 24, '#')                        // am Fuß Stacheln: vorher abspringen
      .stair(59, 32, 7, -1)                                                       // R3: (53,26) → (59,32), endet an der Naht
      // Runde 2: Grube mit zwei Ankerringen, Rampe, Schanze über Stacheln
      .fill(0, 33, 3, 34, '#').statue(1, 32)
      .fill(4, 37, 21, 37, '^').fill(4, 38, 21, 38, '#').ring(8, 29).ring(19, 24) // 18 breit: nur mit der Peitsche (zweiter Ring dort, wo der Bogen vom ersten vorbeiführt)
      .fill(22, 33, 27, 34, '#').statue(24, 32)
      .stair(35, 40, 8, -1).fill(35, 41, 37, 41, '=')                             // R4 mit Schanze
      .fill(38, 45, 43, 45, '^').fill(38, 46, 43, 46, '#')
      .stair(52, 51, 9, -1)                                                       // R5: (44,43) → (52,51)
      // Runde 3: zweite Eiswand, zweite Eisdecke, Rampe mit Schanze über Stacheln
      .fill(52, 52, 59, 53, '#').fill(0, 52, 24, 53, '#').statue(56, 51)
      .fill(5, 43, 6, 49, '#').prop('icewall', { x: 5, y0: 50, y1: 51 })
      .statue(9, 51)
      .fill(12, 44, 18, 50, '#').prop('crawl', { x0: 12, x1: 18, row: 51, style: 'ice' })
      .statue(21, 51)
      .stair(32, 59, 8, -1).fill(32, 60, 34, 60, '=')                             // R6: (25,52) → (32,59) mit Schanze
      .fill(35, 64, 40, 64, '^').fill(35, 65, 40, 65, '#')
      .stair(49, 70, 9, -1)                                                       // R7: (41,62) → (49,70)
      // Runde 4: zweite Ringgrube, lange Rampe hinab zum Turmfuß
      .fill(49, 71, 59, 72, '#').fill(0, 71, 3, 72, '#').statue(54, 70)
      .fill(4, 75, 21, 75, '^').fill(4, 76, 21, 76, '#').ring(8, 67).ring(19, 62)
      .fill(22, 71, 32, 72, '#').statue(26, 70)
      .stair(47, 85, 15, -1)                                                      // R8: (33,71) → (47,85)
      .ground(0, 59, 86).fill(57, 86, 58, 87, '.').statue(51, 85)                 // Turmfuß, Loch hinab in den Eiskeller
      .chest(55, 85, 'big').prop('vessel', { x: 13, y: 85 })
      .prop('hint', { x: 7, y: 3, w: 3, h: 3, key: 'hintRamp' })
      .prop('hint', { x: 24, y: 12, w: 4, h: 3, key: 'hintIceWall' })
      .prop('hint', { x: 29, y: 12, w: 3, h: 3, key: 'hintBelly' })
      .prop('hint', { x: 0, y: 30, w: 4, h: 3, key: 'hintRing' })
      .prop('hint', { x: 2, y: 49, w: 3, h: 3, key: 'hintIceWall' })
      .prop('ticicle', { x: 10, y: 3, ty: 10.5, len: 22 }).prop('ticicle', { x: 31, y: 29, ty: 36.5, len: 22 })
      .prop('ticicle', { x: 45, y: 59, ty: 66.5, len: 22 }).prop('ticicle', { x: 40, y: 71, ty: 78.5, len: 22 })
      .prop('boost', { x: 31, y: 36.5 }).prop('boost', { x: 36, y: 74.5 })
      .prop('flames', { pts: [[19.5, 13.6], [20.7, 12.7], [21.9, 12.4], [23.1, 12.7], [24.3, 13.6]] })
      .prop('flames', { pts: [[39.5, 38.1], [41.2, 37.4], [42.8, 37.9], [44.4, 39.9]] })
      .prop('flames', { pts: [[36.5, 57.1], [38.2, 56.4], [39.8, 56.9], [41.4, 58.9]] })
      .prop('rampchute', { bx: 48, by: 86 })
      .enemy('iceskel', 23, 51).enemy('iceskel', 30, 70).enemy('bat', 36, 24).enemy('bat', 44, 58)
      .candle(2, 3, 'H').candle(36, 13).candle(25, 30, '$').candle(10, 49, 'H').candle(23, 68).candle(58, 83, 'H')
      .wrap().ice().iceRamps().music('stage2').label('EISRUTSCHE').start(2, 5).done();
    slide.towerTex = 'cave'; // eigener Turmmantel (ps2.js caveTex)
    add('eisrutsche', 1, 3, null, slide);
    // Hoftheater (über dem Ballsaal: der Aufzug am Ende des Parketts fährt hinauf durch die Luke im Foyerboden): ein barockes Theater aus weißem Marmor und Gold, ein
    // wenig wie ein Wiener Hoftheater. Foyer mit riesigen Rundbogenfenstern (Mondlicht, Lichtstrahlen) und Prunkstiege mit rotem
    // Läufer hinauf zur Galerie, dort die Tür in den Zuschauerraum.
    const thFoyer = R(64, 'theater', 26)
      .ground(0, 63).fill(56, 24, 57, 25, '.')                               // Marmorboden (Oberkante Reihe 24), Luke hinab in den Ballsaal
      .stair(24, 23, 10, 1).fill(34, 14, 63, 14, '=')                        // Prunkstiege hinauf zur Galerie
      .fill(6, 20, 12, 20, '=').fill(12, 16, 18, 16, '=')                    // Balkone links (Doppelsprung)
      .candle(4, 21, 'H').candle(17, 21).candle(9, 18, '$').candle(15, 14, 'H').candle(40, 12).candle(47, 12, 'W').candle(54, 12)
      .prop('candelabra', { x: 3, y: 23 }).prop('candelabra', { x: 20, y: 23 }).prop('candelabra', { x: 46, y: 23 }).prop('candelabra', { x: 60, y: 23 })
      .enemy('ghost', 30, 10).enemy('knight', 48, 13).enemy('bat', 14, 8).enemy('ghost', 56, 18)
      .statue(10, 23)
      .music('hotel').label('FOYER DES HOFTHEATERS').start(5, 23).done();
    thFoyer.puppets = [[38, 23], [52, 23]];
    thFoyer.bloom = 0.12; add('theaterfoyer', 3, 6, null, thFoyer);
    // Zuschauerraum: man steht mitten im Rund – vier Logenränge, Kaiserloge, Geisterpublikum; das Rund dreht sich beim Durchlaufen
    // perspektivisch mit (tiles.js drawTheaterRound). Im Parkett Marionetten, Logenbalkone als Kletterweg, zwei Kronleuchter über
    // dem Orchestergraben, dahinter die Bühne: oben hebt sich der Vorhang und gibt Truhe und Lebensgefäß frei.
    const aud = R(112, 'theater', 26)
      .ground(0, 79)                                                         // Parkett (Oberkante Reihe 24)
      .ground(80, 89, 25)                                                    // Orchestergraben, eine Reihe tiefer
      .fill(90, 21, 111, 25, '#')                                            // Bühne (Oberkante Reihe 21)
      .fill(8, 20, 14, 20, '=').fill(24, 20, 30, 20, '=').fill(40, 20, 46, 20, '=').fill(56, 20, 62, 20, '=')   // 1. Rang
      .fill(16, 16, 22, 16, '=').fill(32, 16, 38, 16, '=').fill(48, 16, 54, 16, '=').fill(64, 16, 70, 16, '=')  // 2. Rang
      .fill(24, 12, 30, 12, '=').fill(56, 12, 62, 12, '=')                                                     // 3. Rang
      .grand(77, 6, 150, 0.24, 0).grand(86, 6, 136, 0.24, Math.PI)                                             // Kronleuchter über dem Graben
      .candle(11, 18, 'H').candle(27, 18).candle(43, 18, '$').candle(59, 18).candle(19, 14, 'W').candle(35, 14).candle(51, 14, 'H')
      .candle(67, 14).candle(27, 10, '$').candle(59, 10, 'H').candle(96, 18).candle(104, 18, '1')
      .enemy('ghost', 20, 10).enemy('ghost', 52, 8).enemy('bat', 36, 6).enemy('bat', 70, 8).enemy('knight', 66, 23)
      .chest(100, 20, 'big').prop('vessel', { x: 106, y: 20 })
      .prop('curtain', { x0: 92, y0: 9, x1: 111, y1: 20, trig: 91 })
      .mini('diva', 86, 111, 91, 0)                                     // Primadonna Ottilie auf der Bühne (js/diva.js): der Vorhang hebt sich, sie singt
      .statue(4, 23)
      .music('expo').label('ZUSCHAUERRAUM').start(2, 23).done();
    aud.round = true;
    aud.puppets = [[18, 23], [34, 23], [50, 23], [70, 23]];
    add('theater', 3, 6, null, aud);
    LINKS.push(
      [[3, 3], { e: 'T', x: 100 }, ['side', 'theaterfoyer'], { e: 'B', x: 56 }, {}],                        // Ballsaal: Aufzug → Luke im Foyer
      [['side', 'theaterfoyer'], { e: 'R', y: 13 }, ['side', 'theater'], 'start', {}],                     // Galerie → Zuschauerraum
    );
    LINKS.push(
      [['side', 'spiegel'], { e: 'R', y: 10 }, ['side', 'spiegelschacht'], { e: 'L', y: 2 }, {}],       // Kabinett (hinter der Wand) → oben in den Schacht
      [['side', 'spiegelschacht'], { e: 'R', y: 41 }, ['side', 'spiegeltunnel'], 'start', {}],          // Schachtfuß → Tunnel
      [['side', 'spiegeltunnel'], 'right', ['side', 'theaterfoyer'], { e: 'L', y: 23 }, { seals: true }], // Tunnel → Foyer (erst mit allen Siegeln, zurück immer)
    );
    LINKS.push(
      [['side', 'bahnhof'], { e: 'T', x: 9 }, ['side', 'schuppen'], { e: 'B', x: 1 }, {}],                                     // Bahnsteig: Lastenaufzug → Lokschuppen
    );
    LINKS.push(
      [['side', 'bahnhof'], 'right', ['side', 'hotel'], 'start', {}],                                  // Bahnhof ↔ Hotel-Lobby
    );
    LINKS.push( // Schleifen: das Schloss als 2D-Open-World, Regionen über Nebenwege verzahnt
      [[2, 0], 'start', ['side', 'wehrgang'], 'right', {}],                                       // Bergfried (linker Rand) ↔ Wehrgang
      // Himmelsbrücke: Kathedralendach hinter dem Wächter ↔ Kuppel hinter der Menschenfalle; in eine Arena mit lebendem Boss führt
      // sie nicht (beat: dieser Boss muss besiegt sein, sonst „von der anderen Seite verriegelt“; back: Bedingung der Rückrichtung)
      [['sun', -1], 'right', ['side', 'himmel'], 'start', { boss: true, back: { beat: ['sun', -1] } }],
    );
    LINKS.push( // crack: Tür mit rissigem Gestein verschlossen – erst der Steinbrecher (Medusas Relikt) zerschlägt es
      [[2, 1], { e: 'R', y: 16 }, ['side', 'schatz'], 'start', { crack: 'schatz' }],                 // Bibliothek (rechts) → Schatzkammer
      [[3, 1], { e: 'R', y: 13 }, ['side', 'verlies'], 'start', { crack: 'verlies' }],               // Glasturm (Steg rechts) → Verlies
    );
    // ---- Burghof und Stadt Rand an Rand: Kasematte, Torstube, Zwinger, Hotelaufzug (Plätze auf der Karte von selbst) ----
    // Kasematte zwischen Kolosseum und Katakomben: ruhige Speicherkammer mit Sarg und Kerzen (die der Eingangshalle ist hierher gezogen)
    const hall = (def) => { def.hall = true; def.mapW = 1; return def; }; // Kammer mit Gewölbe (js/kammer.js): bildfüllend breit, auf der Karte eine Zelle
    add('kasematte', 0, 1, null, hall(R(32, 'crypt')
      .ground(0, 31).candle(1, 9).candle(30, 9).prop('kammerhall', { bays: 3 }).prop('fountain', { x: 16, big: true })
      .music('stage1').label('KASEMATTE').start(2, 10).done()));
    // Torstube im rechten Torturm über dem Burgtor: Warpkammer; die Luke im Boden führt hinab auf den Absatz im Burghof, links der Zwinger
    add('torstube', 0, 1, null, hall(R(32, 'hall')
      .ground(0, 31).fill(10, 11, 11, 12, '.')
      .candle(1, 9).candle(30, 9).prop('kammerhall', { bays: 3 })
      .music('stage1').label('TORSTUBE').start(2, 10).done()));
    // Zwinger: Gang zwischen den Ringmauern unter dem Wehrgang, vom Torturm nach links bis zur Fassade des Hotels Krat (Hotelaufzug)
    add('zwinger', 0, 2, null, R(64, 'courtyard')
      .ground(0, 63)
      .fill(14, 8, 18, 8, '=').fill(30, 7, 34, 7, '=').fill(46, 8, 50, 8, '=')
      .candle(6, 9, 'H').candle(16, 6).candle(25, 9).candle(32, 5, '$').candle(40, 9).candle(48, 6, 'H').candle(57, 9)
      .enemy('raven', 22, 6).enemy('skel', 28, 10).enemy('raven', 42, 5).enemy('skel', 52, 10)
      .zone('ghoul', 10, 54, { interval: 170, max: 2 })
      .mini('hund', 20, 45, 22, 0)                                        // Kettenhund Brutus am Pfahl (js/hund.js)
      .music('stage1').label('ZWINGER').start(2, 10).done());
    // Offene Aufzugsschächte (js/shaft.js): die Kabine fährt in einem Stahlgitter frei durch eine Riesenhalle in PS2-3D. Fest sind nur
    // die Gitterspalten links und rechts der Kabine ('G', unsichtbar – das Gitter wird gezeichnet) mit Öffnungen an den Haltestellen,
    // und schmale Absätze von dort bis an den Rand; außerhalb des Raums keine Mauer (openOut), die Absätze laufen weiter
    const open = (b, style) => { const d = b.prop('liftshaft', { style }).done(); d.openOut = true; return d; };
    const cage = (b, h) => b.fill(5, 0, 5, h - 1, 'G').fill(9, 0, 9, h - 1, 'G'); // Gitterspalten neben der Kabine (x 6–8)
    // Hotelaufzug: Schacht im Lichthof des Hotels Krat (lift.js, ↑/↓). Oben links die Galerie, gegenüber Zimmer 13 (Schlüsselbund),
    // in der Mitte rechts der Wehrgang, unten rechts der Zwinger – ein senkrechter Schacht, der die Räume an ihren Haltestellen berührt
    const hlift = open(cage(R(16, 'hotel', 52), 52)
      .fill(5, 8, 5, 10, '.').fill(9, 8, 9, 10, '.').fill(0, 11, 5, 11, '#').fill(9, 11, 15, 11, '#') // oben: Galerie links, Zimmer 13 rechts
      .fill(9, 34, 9, 36, '.').fill(9, 37, 15, 37, '#')               // Mitte rechts: Wehrgang
      .fill(9, 47, 9, 49, '.').ground(0, 15, 50)                      // unten: Zwinger
      .lift(6, [10, 36, 49], { id: 'hotel' })
      .candle(2, 8).candle(13, 8).candle(13, 34).candle(13, 47)
      .music('hotel').label('HOTELAUFZUG').start(12, 49), 'hotel');
    add('hotelaufzug', 0, 1, null, hlift);
    LINKS.push(
      [[0, 0], { e: 'B', x: 36 }, ['side', 'kolosseum'], { e: 'T', x: 36 }, {}],                    // Burghof: Schacht im Hof → Kolosseum (Aufzug zurück)
      [['side', 'kolosseum'], 'right', ['side', 'kasematte'], 'start', {}],                          // Kolosseum → Kasematte (Speichern)
      [['side', 'kasematte'], 'right', [1, 0], 'start', {}],                                         // ... → Katakomben (linker Rand)
      [[0, 0], { e: 'T', x: 30, y: 2, door: 'gate' }, ['side', 'torstube'], { e: 'B', x: 10 }, {}],   // Burghof: Treppe am Torturm → Turmtür, Torstube (Warp)
      [['side', 'torstube'], 'start', ['side', 'zwinger'], 'right', {}],                             // Torstube → Zwinger
      [['side', 'zwinger'], { e: 'L', y: 10, door: 'hotel' }, ['side', 'hotelaufzug'], { e: 'R', y: 49, door: 'hotel' }, {}], // Zwinger → Hotelfassade → Aufzug
      [['side', 'hotelaufzug'], { e: 'L', y: 10 }, ['side', 'hotel'], { e: 'R', y: 10 }, {}],        // Aufzug oben → Galerie des Hotels
      [['side', 'hotelaufzug'], { e: 'R', y: 10, door: 'room13' }, ['side', 'zimmer13'], { e: 'L', y: 10, door: 'room13' }, { item: 'keyring' }], // ... → Zimmer 13
      [['side', 'wehrgang'], 'start', ['side', 'hotelaufzug'], { e: 'R', y: 36 }, {}],               // Wehrgang (linker Rand) → Aufzug
    );
    // ---- Katakomben Rand an Rand: Eisaufzug, Eiskeller, Gruftgang (Plätze auf der Karte von selbst) ----
    // Eisaufzug: Schacht zwischen Eisrutsche und Eisturm. Oben die Luke vor dem Eisturm (Eishöhle), unten links der Eiskeller unter
    // der Rutsche, ganz unten rechts der Gruftgang zur Gruft. Von oben verriegelt: die Kabine wartet oben unter der Luke (wer
    // hineinfällt, landet auf ihr) und fährt erst, wenn man sie einmal von unten heraufgeholt hat – der Rückweg aus der Tiefe
    add('eisaufzug', 1, 2, null, open(cage(R(16, 'ice', 117), 117)
      .fill(4, 2, 5, 2, '#').fill(9, 2, 10, 2, '#')                              // Schachtkopf unter der Luke (oberste Haltestelle)
      .fill(5, 98, 5, 100, '.').fill(0, 101, 5, 101, '#')                        // links: Absatz zum Eiskeller
      .fill(9, 111, 9, 113, '.').fill(0, 114, 15, 116, '#')                      // rechts unten: Absatz zum Gruftgang, Schachtgrund
      .lift(6, [1, 100, 113], { id: 'eis', start: 0, lock: 'top', speed: 5 })
      .candle(2, 98).candle(13, 111, 'H')
      .music('stage2').label('EISAUFZUG').start(2, 100), 'ice'));
    // Eiskeller unter der Eisrutsche: wer unten aus der Rutsche fällt, landet hier; rechts der Eisaufzug
    add('eiskeller', 1, 3, null, R(64, 'ice')
      .ground(0, 63)
      .fill(10, 8, 15, 8, '=').fill(28, 7, 34, 7, '=').fill(44, 8, 48, 8, '=')
      .candle(5, 9, 'H').candle(12, 6).candle(31, 5, '$').candle(46, 6).candle(58, 9, 'H')
      .enemy('iceskel', 20, 10).enemy('bat', 38, 3).enemy('iceskel', 40, 10).enemy('ghost', 54, 4)
      .chest(31, 6)
      .mini('walross', 30, 56, 32, 0)                                    // Walross Waldemar, der Kellermeister (js/walross.js)
      .music('stage2').label('EISKELLER').start(2, 10).done());
    // Gruftgang unter dem Eisturm: von der Luke unter der Brücke der Gruft (Treppe hinauf) nach links zum Eisaufzug
    add('gruftgang', 1, 3, null, R(80, 'crypt')
      .ground(0, 79).stair(61, 10, 11, 1)
      .fill(14, 8, 18, 8, '=').fill(32, 7, 37, 7, '=').fill(52, 8, 56, 8, '=')
      .candle(6, 9, 'H').candle(16, 6).candle(26, 9).candle(35, 5, '$').candle(46, 9, 'H').candle(54, 6).candle(64, 9)
      .enemy('skel', 24, 10).enemy('bat', 30, 3).enemy('skel', 44, 10).enemy('ghost', 58, 4).enemy('knight', 62, 10)
      .mini('theo', 30, 56, 32, 0)                                       // Totengräber Theobald (js/totengraeber.js)
      .music('stage2').label('GRUFTGANG').start(2, 10).done());
    // Pumpenschacht: vom Kanal (Aufzug durch die Luke) hinauf zur Kuppel des Wintergartens. Vom Kanal aus verriegelt – die
    // Abkürzung öffnet sich, wenn man sie einmal von der Kuppel aus hinabgefahren ist
    add('pumpenschacht', 'expo', 5, null, open(cage(R(16, 'expo', 117), 117)
      .fill(5, 8, 5, 10, '.').fill(0, 11, 5, 11, '#')                            // oben links: Absatz zur Kuppel
      .fill(9, 112, 9, 114, '.').fill(0, 115, 15, 116, '#').fill(11, 115, 12, 116, '.') // Grund mit der Luke hinab in den Kanal
      .lift(6, [10, 114], { id: 'pumpe', lock: 'bottom', speed: 5 })
      .candle(2, 8).candle(14, 112)
      .music('expo').label('PUMPENSCHACHT').start(2, 10), 'works'));
    // Himmelsaufzug: vom rechten Ende der Himmelsbrücke hinab zur Luke über der Menschenfalle. Von unten verriegelt – erst die
    // Fahrt von der Brücke aus öffnet ihn
    add('himmelsaufzug', 'sun', 5, null, open(cage(R(16, 'cathedral', 130), 130)
      .fill(5, 6, 5, 8, '.').fill(0, 9, 5, 9, '#')                               // oben links: Absatz zur Himmelsbrücke
      .fill(9, 125, 9, 127, '.').fill(0, 128, 15, 129, '#').fill(11, 128, 12, 129, '.') // Grund mit der Luke hinab in die Kuppel
      .lift(6, [8, 127], { id: 'himmel', lock: 'bottom', speed: 5 })
      .candle(2, 6).candle(14, 125)
      .music('sun').label('HIMMELSAUFZUG').start(2, 8), 'sky'));
    // ---- Speicher- und Warpkammern als eigene kleine Räume (wie in SotN), je Region ein Paar an einem Seitenausgang ----
    // Speicherkammer: ruhig, Kerzen, die Sargnische; Warpkammer daneben als Sackgasse mit dem leuchtenden Portal. Beide als kleine
    // Kapelle mit zwei Jochen unter einem Kreuzrippengewölbe (js/kammer.js): die Nische im hinteren Joch, im anderen ein Brunnen.
    // Die Kammern nehmen den alten Schlüssel mit (CHAMBERS), Spielstände und freigeschaltete Portale bleiben gültig
    // Die Kammer füllt das ganze Bild (32 Kacheln, drei Joche, keine Mauersäulen): Sackgassen enden am gemalten Pfeiler.
    // walls bleibt als Merkmal der Sackgasse (Seite ohne Ausgang), wird aber nicht mehr als Steinsäule gebaut
    const kammer = (key, id, theme, music, label, walls, save) => { // save: Speicherkammer mit dem Brunnen der Rast (sonst Warpkammer mit dem Kugelportal)
      const k = R(32, theme).ground(0, 31).candle(1, 9).candle(30, 9).prop('kammerhall', { bays: 3 });
      if (save) k.prop('fountain', { x: 16, big: true });
      const kd = hall(k.music(music).label(label).start(2, 10).done()); kd.bloom = 0.2; add(key, id, 1, null, kd);
    };
    kammer('felsenkammer', 1, 'cave', 'stage2', 'FELSENKAMMER', null, true);                 // Katakomben: rechts am Brunnenschacht
    kammer('grottenportal', 1, 'cave', 'stage2', 'GROTTENPORTAL', 'R');
    kammer('lesezimmer', 2, 'library', 'library', 'LESEZIMMER', null, true);                 // Bergfried: links unten an der Bibliothek
    kammer('turmstube', 2, 'tower', 'library', 'TURMSTUBE', 'L');
    kammer('sakristei', 'sun', 'cathedral', 'sun', 'SAKRISTEI', null, true);                 // Kathedrale: links oben am Vorplatz
    kammer('kreuzgang', 'sun', 'cathedral', 'sun', 'KREUZGANG', 'L');
    kammer('orangerie', 'expo', 'expo', 'expo', 'ORANGERIE', null, true);                    // Wintergarten: links am Sims über dem Eingang
    kammer('treibhaus', 'expo', 'expo', 'expo', 'TREIBHAUS', 'L');
    kammer('vorzimmer', 3, 'throne', 'chapel', 'VORZIMMER', 'R', true);               // Thron: über dem Ende des Seelenstrudels
    kammer('seelenportal', 3, 'throne', 'chapel', 'SEELENPORTAL', 'L');
    { const v = S()[SIDE.vorzimmer.s].rooms[SIDE.vorzimmer.r]; for (let y = 11; y <= 12; y++) for (let x = 2; x <= 3; x++) v.grid[y][x] = '.'; } // Luke hinab in den Strudel
    LINKS.push(
      [[1, 2], { e: 'B', x: 96 }, ['side', 'eisaufzug'], { e: 'T', x: 6 }, {}],                     // Eishöhle: Loch vor dem Eisturm → Eisaufzug
      [['side', 'eiskeller'], { e: 'R', y: 10 }, ['side', 'eisaufzug'], { e: 'L', y: 100 }, {}],     // Eiskeller → Eisaufzug (Mitte)
      [['side', 'eisaufzug'], { e: 'R', y: 113 }, ['side', 'gruftgang'], { e: 'L', y: 10 }, {}],     // Eisaufzug (unten) → Gruftgang
      [['side', 'gruftgang'], { e: 'T', x: 70 }, [1, 4], { e: 'B', x: 13 }, {}],                    // Gruftgang: Aufzug → Loch unter der Brücke der Gruft
      [[1, 2], { e: 'B', x: 40 }, ['side', 'eisrutsche'], { e: 'T', x: 2 }, { oneway: true }],       // Eishöhle: Lücke in der Stachelgrube → Eisrutsche (settle); nur hinab
      [['side', 'eisrutsche'], { e: 'B', x: 57 }, ['side', 'eiskeller'], { e: 'T', x: 50 }, { oneway: true }], // Turmfuß der Rutsche → Eiskeller; nur hinab
      // (der Schacht in der Eiskellerdecke liegt acht Kacheln über dem höchsten Sims – als Rückweg schickte der Wegweiser Spieler in die Sackgasse)
      [[1, 4], { e: 'R', y: 10 }, ['side', 'kanal'], 'start', { crack: 'kanal', back: { beat: [1, -1] } }], // Gruft (hinter dem Knochenriesen) → Kanal
      [['side', 'kanal'], { e: 'B', x: 6 }, ['side', 'kapelle'], { e: 'T', x: 3 }, {}],              // Kanal: Loch am Anfang → versunkene Kapelle
      [['side', 'kanal'], { e: 'T', x: 48 }, ['side', 'pumpenschacht'], { e: 'B', x: 11 }, {}],      // Kanal: Aufzug → Pumpenschacht
      [['side', 'pumpenschacht'], { e: 'L', y: 10 }, ['expo', 2], { e: 'R', y: 53 }, { vines: 1 }],  // ... oben zur Kuppel (rechts unten; auch hier Dornenranken)
      [['side', 'himmel'], 'right', ['side', 'himmelsaufzug'], { e: 'L', y: 8 }, { beat: ['expo', -1] }], // Himmelsbrücke → Himmelsaufzug
      [['side', 'himmelsaufzug'], { e: 'B', x: 11 }, ['expo', -1], { e: 'T', x: 20 }, {}],          // ... Luke hinab zur Menschenfalle
      [[1, 1], { e: 'R', y: 21 }, ['side', 'felsenkammer'], { e: 'L', y: 10 }, {}],                 // Kammern: Brunnenschacht → Felsenkammer → Grottenportal
      [['side', 'felsenkammer'], { e: 'R', y: 10 }, ['side', 'grottenportal'], { e: 'L', y: 10 }, {}],
      [[2, 1], { e: 'L', y: 30 }, ['side', 'lesezimmer'], { e: 'R', y: 10 }, {}],                  // Bibliothek → Lesezimmer → Turmstube
      [['side', 'lesezimmer'], { e: 'L', y: 10 }, ['side', 'turmstube'], { e: 'R', y: 10 }, {}],
      [['sun', 0], { e: 'L', y: 11 }, ['side', 'sakristei'], { e: 'R', y: 10 }, {}],               // Kathedrale → Sakristei → Kreuzgang
      [['side', 'sakristei'], { e: 'L', y: 10 }, ['side', 'kreuzgang'], { e: 'R', y: 10 }, {}],
      [['expo', 0], { e: 'L', y: 22 }, ['side', 'orangerie'], { e: 'R', y: 10 }, {}],              // Palmenhaus → Orangerie → Treibhaus
      [['side', 'orangerie'], { e: 'L', y: 10 }, ['side', 'treibhaus'], { e: 'R', y: 10 }, {}],
      [[3, 0], { e: 'T', x: 58 }, ['side', 'vorzimmer'], { e: 'B', x: 2 }, {}],                     // Seelenstrudel: Aufzug → Vorzimmer → Seelenportal
      [['side', 'vorzimmer'], { e: 'L', y: 10 }, ['side', 'seelenportal'], { e: 'R', y: 10 }, {}],
    );
    // Pendelhalle des Uhrturms (links am Zahnradwerk, Öffnung über dem Mauervorsprung; js/pendel.js), zwei Etagen: unten schwingen
    // sechs riesige Uhrpendel über dem Abgrund (Nachbarn gegenläufig – am Umkehrpunkt kommen sich zwei Gewichte nahe, dann
    // hinüberspringen), in der Mitte ein Steinpfeiler; am linken Ende führt eine Treppe hinauf, oben geht es über drei Zahnrad-
    // Riesenräder (Gondeln an den Speichen) zurück nach rechts zur Taschenuhr. Die Pendel hängen an den Trägern der oberen Etage,
    // dahinter das Zifferblatt von innen und ein gigantisches Zahnwerk in PS2-3D
    const ph = R(128, 'tower', 40)
      .fill(0, 0, 127, 1, '#')                                                         // Gewölbe
      .fill(0, 36, 12, 39, '#').fill(60, 36, 66, 39, '#').fill(114, 36, 127, 39, '#')  // unten: Absätze links, Pfeiler, rechts (Eingang)
      .stair(1, 35, 18, 1)                                                             // Treppe vom linken Absatz hinauf
      .fill(19, 18, 38, 19, '#').fill(49, 18, 58, 19, '#').fill(71, 18, 93, 19, '#').fill(102, 18, 127, 19, '#') // obere Etage (Träger der Pendel)
      .cog(702 / 16, 283 / 16, 64, 4, 0.011).cog(1040 / 16, 283 / 16, 82, 4, 0.011).cog(1568 / 16, 283 / 16, 50, 4, 0.011) // Zahnrad-Riesenräder über den Lücken
      .prop('pendglass', { list: [[16, 2, 0], [44, 2, 1], [84, 2, 2], [112, 2, 6], [16, 24, 3], [40, 24, 5], [88, 24, 4], [112, 24, 7]] }) // Rückwand aus Quadern mit den Figurenfenstern (oben vier, unten vier – zwei davon neben dem Zifferblatt)
      .prop('gearworks', {}).prop('clockface', { x: 64, y: 26, r: 150 }) // Zifferblatt als Öffnung in der Wand, das ferne Zahnwerk scheint durch sein Milchglas
      .prop('gears', { list: [ // Räderwerk wie im Uhrturm unter dem Gewölbe der oberen Etage (dreht mit, nicht begehbar)
        { type: 'wheel', ax: 30 * 16, ay: 4 * 16, r: 48, v: 0.4, walk: false, post: false }, { type: 'wheel', mesh: 0, ang: 20, r: 32, walk: false, post: false },
        { type: 'wheel', mesh: 1, ang: -30, r: 40, walk: false, post: false },
        { type: 'wheel', ax: 84 * 16, ay: 4 * 16, r: 56, v: -0.4, walk: false, post: false }, { type: 'wheel', mesh: 3, ang: 160, r: 36, walk: false, post: false },
        { type: 'wheel', mesh: 3, ang: 15, r: 30, walk: false, post: false },
        { type: 'wheel', ax: 112 * 16, ay: 5 * 16, r: 40, v: 0.4, walk: false, post: false }] })
      .candle(4, 33, 'H').candle(12, 33).candle(63, 33, '$').candle(118, 33, 'H').candle(124, 33)
      .candle(24, 15).candle(52, 15, 'H').candle(80, 15, '$').candle(110, 15, 'H')
      .enemy('bat', 46, 26).enemy('bat', 84, 24).enemy('bat', 60, 8).enemy('bat', 96, 10)
      .chest(3, 35).chest(124, 17, 'big').prop('vessel', { x: 120, y: 17 });
    for (const [x, phase] of [[105, 0], [90, Math.PI], [75, 0], [51, 0], [36, Math.PI], [21, 0]]) ph.prop('bigpend', { x, y: 20, len: 274, amp: 0.36, speed: 0.021, phase }); // am Umkehrpunkt je ~3 Kacheln Sprung
    { const pd = ph.music('stage3').label('PENDELHALLE').start(120, 35).done(); pd.mapH = 3; add('pendelhalle', 2, 4, null, pd); }
    LINKS.push([[2, 2], { e: 'L', y: 17 }, ['side', 'pendelhalle'], { e: 'R', y: 35 }, {}]); // Uhrturm: Öffnung über dem Mauervorsprung → Pendelhalle (untere Etage)
    // Glockenstuhl (links oben aus der Bibliothek, js/glocken.js): drei Hängeprüfungen am Ankerring, nach rechts → links.
    //  1) Seil kürzen: unter dem Ring eine Stachelsäule – wer mit dem eingeholten Seil (76 px) hängt, streift die Spitzen.
    //  2) ruhig hängen: Feuerdüsen im Pfeiler schießen im Wechsel auf drei Höhen (oben+unten, dann Mitte, dann eine Atempause);
    //     mit ↑↓ ausweichen, in der Pause hinüberschwingen. Unter dem Ring Stacheln: ganz lang hängen gilt nicht.
    //  3) Seil lang lassen: vor dem Stollen hängt die große Glocke. Mit kurzem Seil prallt man dagegen (BONG) und fällt, mit langem
    //     Seil (≥ ~90 px) schwingt man unter ihrem Rand hindurch in den Stollen: Truhe, Lebensgefäß, der Glöckner, Rückweg-Portal.
    // Die ganze Grube ist mit Stacheln ausgelegt: ein Sturz kostet etwas Leben und setzt an den Anfang des Abschnitts zurück
    // (letzter sicherer Boden) – kein Rückweg durch den ganzen Raum. Engel als Kontrollpunkte.
    add('glockenstuhl', 2, 4, null, R(80, 'tower', 26)
      .fill(0, 0, 79, 0, '#').fill(0, 0, 0, 25, '#').fill(79, 0, 79, 25, '#').fill(79, 10, 79, 11, '.') // Mauern, rechts die Tür zur Bibliothek
      .fill(1, 23, 78, 23, '^').fill(1, 24, 78, 25, '#')                           // Grube: Stacheln
      .fill(64, 12, 78, 13, '#').statue(70, 11)                                    // Eingang
      .ring(60, 3).fill(57, 9, 61, 9, '^').fill(57, 10, 61, 22, '#')               // 1) Ring über der Stachelsäule (mit eingeholtem Seil, 76 px, streift man die Spitzen)
      .fill(44, 11, 56, 12, '#').statue(48, 10)                                    // Sims 1 an der Säule
      .ring(38, 3).fill(34, 11, 41, 11, '^').fill(34, 12, 41, 22, '#')             // 2) Ring im Feuerschacht, darunter Stacheln (ganz lang hängen gilt nicht)
      .fill(26, 1, 27, 10, '#')                                                    // Pfeiler mit den Düsen
      .prop('fjet', { x0: 28, x1: 41, y: 4, from: 'L', period: 360, on: 70, phase: 0 })   // Takt (360 Schritte = 6 s): A = Reihen 4+8 brennen 0–70
      .prop('fjet', { x0: 28, x1: 41, y: 8, from: 'L', period: 360, on: 70, phase: 0 })   // (sicher: Seil ~32–64 oder ~96–105), dann Zeit zum Umgreifen,
      .prop('fjet', { x0: 28, x1: 41, y: 6, from: 'L', period: 360, on: 70, phase: 250 }) // B = Reihen 6+10 brennen 110–180 (sicher: ~64–96 oder ganz kurz),
      .prop('fjet', { x0: 28, x1: 41, y: 10, from: 'L', period: 360, on: 70, phase: 250 }) // dann drei Sekunden Ruhe zum Hinüberschwingen
      .fill(19, 15, 29, 16, '#').statue(23, 14)                                    // Sims 2 unter dem Pfeiler (wer am Pfeiler anschlägt, fällt noch darauf)
      .ring(14, 10)                                                                // 3) Ring vor der Glocke (auf Sprunghöhe: man hakt kurz ein und muss nachlassen)
      .fill(10, 10, 13, 14, 'G').prop('sbell', { x: 10, y: 10, w: 4, h: 5 })       // die große Glocke (fest: G), Rand bei Reihe 15: erst ab ~87 px Seil frei
      .fill(1, 1, 9, 14, '#').fill(1, 20, 9, 22, '#')                              // Fels über und unter dem Stollen (Reihen 15–19 frei)
      .chest(4, 19, 'big').prop('vessel', { x: 2, y: 19 }).prop('rgate', { x: 1, y: 19 }) // hinten Truhe und Gefäß, vorn (x 7) der Glöckner
      .prop('hint', { x: 64, y: 8, w: 6, h: 4, key: 'hintRopeUp' })
      .prop('hint', { x: 44, y: 7, w: 6, h: 4, key: 'hintRopeHold' })
      .prop('hint', { x: 19, y: 11, w: 6, h: 4, key: 'hintRopeDown' })
      .candle(74, 9, 'H').candle(66, 9).candle(51, 8).candle(26, 12, 'H').candle(5, 16, '$')
      .prop('gearwall', { y: 3, y2: 14 })
      .music('uhrwerk').label('GLOCKENSTUHL').start(76, 11).done());
    LINKS.push([[2, 1], { e: 'L', y: 3 }, ['side', 'glockenstuhl'], { e: 'R', y: 11 }, {}]); // Bibliothek: oben links (Steg) → Glockenstuhl
    // Tropfsteinklamm (rechts am Ende des unterirdischen Kanals, js/glocken.js): eine Seilbahn über die Stachelgrube. Hakt man an
    // der Laufkatze ein, fährt sie los und trägt einen mit; die Seillänge bestimmt man selbst. Stalagmiten von unten (kurz hängen),
    // Fledermausschwärme in festen Höhen (je nach Lage kurz oder lang), am Ende pendelt man mit langem Seil unter einem Felsüberhang
    // in den Stollen: Truhe, Lebensgefäß, Rückweg-Portal und der Bergführer, der seit 1840 auf die Talfahrt wartet.
    // Zwischen den Bahnen ein Sims (Kontrollpunkt): ein Sturz setzt nur an den Anfang der laufenden Bahn zurück.
    add('klamm', 1, 4, null, R(80, 'cave', 26)
      .fill(0, 0, 79, 0, '#').fill(0, 0, 0, 25, '#').fill(79, 0, 79, 25, '#').fill(0, 9, 0, 10, '.') // Mauern, links die Öffnung zum Kanal
      .fill(1, 23, 78, 23, '^').fill(1, 24, 78, 25, '#')                           // Grube: Tropfsteinspitzen
      .fill(1, 11, 8, 12, '#').statue(4, 10)                                       // Eingang
      .prop('trolley', { x: 10, y: 3, x0: 9, x1: 44, speed: 1.2 })                 // 1. Bahn
      .fill(16, 10, 18, 10, '^').fill(16, 11, 18, 22, '#')                         // Stalagmit (Seil < ~90)
      .prop('batwave', { at: 20, ring: 10, y0: 7, y1: 8, n: 6 })                   // Schwarm in mittlerer Höhe: kurz (≤ ~42) oder ganz lang hängen
      .fill(33, 8, 35, 8, '^').fill(33, 9, 35, 22, '#')                            // hoher Stalagmit (Seil < ~58)
      .prop('batwave', { at: 34, ring: 10, y0: 8, y1: 9, n: 6 })                   // tiefer Schwarm: kurz hängen
      .fill(44, 13, 46, 14, '#').statue(45, 12)                                    // Sims zwischen den Bahnen
      .prop('trolley', { x: 48, y: 7, x0: 47, x1: 73, speed: 1.2 })                // 2. Bahn (tiefer)
      .fill(52, 15, 53, 15, '^').fill(52, 16, 53, 22, '#')                         // Stalagmit (Seil < ~106)
      .prop('batwave', { at: 51, ring: 48, y0: 9, y1: 10, n: 7 })                  // Schwarm knapp unter der Bahn: lang hängen
      .fill(64, 14, 66, 14, '^').fill(64, 15, 66, 22, '#')                         // Stalagmit (Seil < ~90)
      .fill(74, 1, 78, 11, '#').fill(74, 17, 78, 22, '#')                          // Felsüberhang, darunter der Stollen (Reihen 12–16)
      .prop('rgate', { x: 78, y: 16 }).chest(77, 16, 'big').prop('vessel', { x: 76, y: 16 }) // vorn (x 74) der Bergführer
      .prop('hint', { x: 2, y: 7, w: 6, h: 4, key: 'hintTrolley' })
      .prop('hint', { x: 44, y: 9, w: 3, h: 4, key: 'hintTrolley2' })
      .candle(6, 8, 'H').candle(30, 13).candle(45, 10, 'H').candle(58, 12, '$').candle(70, 15)
      .music('stage2').label('TROPFSTEINKLAMM').start(2, 10).done());
    LINKS.push([['side', 'kanal'], { e: 'R', y: 10 }, ['side', 'klamm'], { e: 'L', y: 10 }, {}]); // Kanal: rechtes Ende → Tropfsteinklamm
    // Zeigerkammer (links unten an der Pendelhalle, js/glocken.js): zwei riesige Zifferblätter, an den Zeigerspitzen Ankerringe.
    // Zeiger A dreht im, Zeiger B gegen den Uhrzeigersinn – spiegelbildlich, einmal je Umdrehung (9 s) stehen A bei neun und B bei
    // drei Uhr nah beieinander: dann hinüberschwingen und B greifen. Unten unter beiden Zifferblättern Zahnräder mit Stacheln:
    // dort kurz hängen (↑). Für den Sprung zu B hilft mehr Seil (↓). Links die Werkstatt des Uhrmachers: Truhe, Gefäß, Portal.
    add('zeiger', 2, 4, null, R(80, 'tower', 26)
      .fill(0, 0, 79, 0, '#').fill(0, 0, 0, 25, '#').fill(79, 0, 79, 25, '#').fill(79, 10, 79, 11, '.').fill(0, 10, 0, 11, '.') // Mauern, rechts die Tür zur Pendelhalle, links zur Kuckucksuhr
      .fill(1, 23, 78, 23, '^').fill(1, 24, 78, 25, '#')                           // Grube: Stacheln
      .fill(66, 12, 78, 13, '#').statue(72, 11)                                    // Eingang
      .prop('hand', { x: 58, y: 10, r: 72, period: 540, dir: 1, phase: Math.PI / 2 })   // Zeiger A (startet bei drei Uhr, nah am Eingang)
      .fill(56, 18, 60, 18, '^').fill(56, 19, 60, 22, '#')                         // Zahnrad mit Stacheln unter A
      .prop('hand', { x: 45, y: 10, r: 72, period: 540, dir: -1, phase: -Math.PI / 2 }) // Zeiger B (spiegelbildlich)
      .fill(43, 18, 47, 18, '^').fill(43, 19, 47, 22, '#')                         // Zahnrad mit Stacheln unter B
      .fill(1, 12, 38, 13, '#').statue(20, 11)                                     // Werkstatt des Uhrmachers
      .chest(8, 11, 'big').prop('vessel', { x: 5, y: 11 }).prop('rgate', { x: 2, y: 11 }) // hinten Truhe, Gefäß, Portal; vorn (x 31) der Uhrmacher
      .prop('hint', { x: 66, y: 8, w: 6, h: 4, key: 'hintHand' })
      .candle(75, 9, 'H').candle(68, 9).candle(24, 9, 'H').candle(14, 9, '$').candle(4, 9)
      .prop('gearwall', { y: 2, y2: 16 })
      .music('uhrwerk').label('ZEIGERKAMMER').start(76, 11).done());
    LINKS.push([['side', 'pendelhalle'], { e: 'L', y: 35 }, ['side', 'zeiger'], { e: 'R', y: 11 }, {}]); // Pendelhalle: unten links (Treppenfuß) → Zeigerkammer
    // Kuckucksuhr (links an der Zeigerkammer, Tür hinter der Werkstatt; js/glocken.js): Nebenboss über einem Stachelboden. Links und
    // rechts ein Sims, dazwischen zwei Ankerringe; oben in der Mitte die Uhr, ihr Pendel fegt durch die Mitte. Der Kuckuck fährt nur
    // kurz heraus – Rammstoß vom Seil (die Seillänge bestimmt die Höhe) oder Peitsche. Danach: Truhe und Kuckucksfeder links.
    const kd = R(44, 'tower', 17)
      .fill(0, 0, 43, 0, '#').fill(0, 0, 0, 16, '#').fill(43, 0, 43, 16, '#').fill(43, 12, 43, 13, '.') // Mauern, rechts die Tür zur Zeigerkammer
      .fill(1, 14, 6, 16, '#')                                     // linker Sims
      .fill(7, 15, 24, 15, '^').fill(7, 16, 24, 16, '#')           // Stachelboden
      .fill(25, 14, 42, 16, '#')                                   // rechter Boden und Gang
      .ring(9, 6).ring(22, 6)                                      // Ringe hoch genug: auch das längste Seil (120) streift die Stacheln nicht
      .mini('kuckuck', 3, 29, 3, 0).prop('kwrack', { x0: 3, x1: 29 })      // die Uhr steht schon vor dem Kampf da und bleibt als Wrack
      .statue(36, 13)
      .prop('hint', { x: 30, y: 10, w: 5, h: 4, key: 'hintKuckuck' })
      .chest(2, 13, 'big')
      .candle(4, 11).candle(27, 11, 'H').candle(34, 11).candle(40, 11, '$')
      .prop('gearwall', { y: 7 })
      .music('uhrwerk').label('KUCKUCKSUHR').start(41, 13).done();
    kd.mapH = 1; add('kuckuck', 2, 4, null, kd);
    LINKS.push([['side', 'zeiger'], { e: 'L', y: 11 }, ['side', 'kuckuck'], { e: 'R', y: 13 }, {}]); // Zeigerkammer: Werkstatt links → Kuckucksuhr
    // Kaleidoskop (über der Sonnenkathedrale: Aufzug links im Vorplatz hinauf durch die Luke; js/kaleido.js): eine liegende Röhre
    // aus Buntglas in fünf Trommeln, die sich abwechselnd vorwärts und rückwärts um die Längsachse drehen. Unter den Trommeln nur
    // Abgrund – hinüber nur am Ankerring mit der Peitsche (je Trommel zwei Ringe), zwischen den Trommeln Steinringe zum
    // Verschnaufen; Verwandlungen reißt der Wirbel zurück. Am Ende Truhe, Lebensgefäß und die Prismenklinge, dann durch die
    // Luke hinab zurück in die Kathedrale (Einbahn)
    // Golemstollen (links vom Eiskeller, unter der Felsenkammer): ein Bergwerksstollen, an dessen Ende ein Steingolem kauert, der den
    // ganzen Stollen ausfüllt (js/golem.js). Augenlaser, Faustschlag, Steinschlag; danach liegt die Steinhaut im Staub
    add('golemstollen', 1, 3, null, R(72, 'cave')
      .ground(0, 71)
      .fill(40, 8, 44, 8, '=').fill(54, 7, 59, 7, '=')
      .candle(6, 8, 'H').candle(24, 8).candle(36, 9, 'H').candle(42, 6).candle(50, 9, '$').candle(57, 5, 'H').candle(66, 9)
      .enemy('bat', 46, 3).enemy('skel', 52, 10)
      .mini('golem', 2, 26, 3, 0)
      .music('stage2').label('GOLEMSTOLLEN').start(2, 10).done());
    LINKS.push([['side', 'eiskeller'], 'start', ['side', 'golemstollen'], 'right', {}]); // Eiskeller (linker Rand) → Golemstollen
    const kal = R(128, 'kaleido')
      .fill(0, 9, 7, 12, '#').fill(4, 9, 5, 12, '.')                                   // Anfang, Luke hinab in die Kathedrale
      .fill(105, 9, 127, 12, '#').fill(118, 9, 119, 12, '.')                           // Ende, Luke zurück (Einbahn)
      .prop('hint', { x: 0, y: 6, w: 4, h: 3, key: 'hintRing' })
      .candle(2, 6, 'H').candle(110, 6, '$').candle(125, 6, 'H')
      .enemy('ghost', 58, 4).enemy('ghost', 96, 3)
      .chest(113, 8, 'big').prop('vessel', { x: 124, y: 8 });
    for (let k = 0; k < 5; k++) { // Trommel k: Abgrund x0 … x0+16, zwei Ringe; danach ein Steinring (der letzte gehört zum Ende)
      const x0 = 8 + 20 * k;
      kal.ring(x0 + 5, 3).ring(x0 + 12, 3);
      if (k < 4) kal.fill(x0 + 17, 9, x0 + 19, 12, '#').candle(x0 + 18, 6, k % 2 ? 'H' : '$');
    }
    add('kaleido', 'sun', 5, null, kal.music('sun').label('KALEIDOSKOP').start(2, 8).done());
    LINKS.push(
      [['sun', 0], { e: 'T', x: 6 }, ['side', 'kaleido'], { e: 'B', x: 4 }, {}],                      // Kathedrale: Aufzug → Luke im Anfang
      [['side', 'kaleido'], { e: 'B', x: 118 }, ['sun', 0], { e: 'T', x: 118 }, { oneway: true }],     // Ende: Luke hinab auf den Pfeiler rechts
    );
    // Galvani-Laboratorium (unter der Maschinenhalle: Luke im Boden bei x 70, Aufzug vom Laufgang zurück): galvanische Versuchshalle unter einem Glasdach im Gewitter
    // (js/lab.js) – Glastank mit einer schwebenden Gestalt, Teslaspulen, Blitzableiter. Unten ein Gang mit Stromplatten und
    // Lichtbögen (Messerschalter legt ihn still), oben über eine Eisentreppe ein Laufgang mit Truhe und Lebensgefäß; ganz hinten
    // der Operationstisch: der Blitz erweckt den Erweckten (Zwischengegner), danach liegt sein Glasherz auf dem Tisch.
    const lab = R(112, 'lab', 28)
      .ground(0, 111)                                                           // Hallenboden (Oberkante Reihe 26)
      .stair(7, 25, 13, 1).fill(20, 13, 86, 13, '=')                            // Eisentreppe hinauf zum Laufgang
      .stair(59, 12, 13, 1)                                                     // vom Laufgang hinauf zur Luke in der Maschinenhalle
      .fill(77, 9, 81, 9, '=')                                                  // Rohrsims mit dem Lebensgefäß (Doppelsprung)
      .candle(4, 25, 'H').candle(21, 25).candle(35, 25, '$').candle(64, 25, 'H').candle(76, 25)
      .candle(23, 12, 'H').candle(38, 12).candle(51, 12, 'W').candle(73, 12).candle(84, 12, 'H').candle(81, 8, '$')
      .prop('lab', { k: 'ctl' })
      .prop('lab', { k: 'arc', x0: 25, x1: 30, y: 25, per: 150, ph: 0 })                       // unten: erstes Spulenpaar
      .prop('lab', { k: 'lever', x: 33, y: 25, g: 'a' })                                       // Messerschalter für den Gang
      .prop('lab', { k: 'plate', x0: 38, x1: 44, y: 26, per: 150, ph: 0, g: 'a' })
      .prop('lab', { k: 'plate', x0: 46, x1: 52, y: 26, per: 150, ph: 100, g: 'a' })
      .prop('lab', { k: 'plate', x0: 54, x1: 60, y: 26, per: 150, ph: 50, g: 'a' })
      .prop('lab', { k: 'arc', x0: 66, x1: 71, y: 25, per: 130, ph: 60, g: 'a' })
      .prop('lab', { k: 'arc', x0: 27, x1: 32, y: 12, per: 140, ph: 30 })                      // oben: Laufgang
      .prop('lab', { k: 'plate', x0: 36, x1: 44, y: 13, per: 120, ph: 0, g: 'b' })
      .prop('lab', { k: 'lever', x: 47, y: 12, g: 'b', dur: 360 })
      .prop('lab', { k: 'arc', x0: 55, x1: 60, y: 12, per: 120, ph: 80, g: 'b' })
      .prop('lab', { k: 'plate', x0: 63, x1: 70, y: 13, per: 120, ph: 60, g: 'b' })
      .prop('lab', { k: 'table', x: 97.5, y: 25 })
      .enemy('ghost', 44, 19).enemy('ghost', 70, 5).enemy('bat', 30, 4).enemy('bat', 58, 18)
      .chest(52, 12, 'big').prop('vessel', { x: 79, y: 8 })
      .statue(80, 25)
      .mini('awakened', 84, 111, 88, 20)
      .music('chapel').label('GALVANI-LABORATORIUM').start(2, 25).done();
    lab.puppets = [[49, 25], [61, 25], [42, 12]];
    add('galvani', 'expo', 5, null, lab);
    LINKS.push([['expo', 1], { e: 'B', x: 70 }, ['side', 'galvani'], { e: 'T', x: 70 }, {}]); // Maschinenhalle: Luke im Boden → Laufgang des Laboratoriums
    // Automatenwerk (links am Lokschuppen, über den Steg oben links; rechts ein Laufsteg bis zum Rand): Fabrikhalle der Belle Époque, in der Aufziehsoldaten gebaut werden (js/werk.js) –
    // Sheddach im Gewitter, Jugendstilbögen, hinten das Montageband mit hängenden Automaten, Schwungrad und Gießerei. Drei
    // Förderbänder mit Dampfhämmern im Takt (unter dem Stempel hindurch, wenn er hochfährt), Dampfdüsen tragen auf die Laufstege,
    // am Montageband senkt ein Kettenzug neue Automaten herab – sie fahren reglos auf dem Band, bis sie vom Ende fallen.
    const werk = R(128, 'werk', 24)
      .ground(0, 127, 22)                                                       // Hallenboden (Oberkante Reihe 22)
      .fill(34, 20, 38, 21, '#')                                                // Maschinensockel mit Dampfdüse
      .fill(39, 10, 52, 10, '=')                                                // Laufsteg über dem zweiten Band
      .fill(64, 20, 80, 21, '#')                                                // Montageband (Oberkante Reihe 20)
      .fill(85, 10, 127, 10, '=')                                               // Laufsteg über dem dritten Band bis zum rechten Rand (Lokschuppen)
      .fill(99, 4, 104, 4, '=')                                                 // Kransims mit dem Lebensgefäß
      .fill(110, 20, 127, 21, '#')                                              // Gießbühne
      .prop('werkhall', {})
      .prop('belt', { x0: 12, x1: 33, row: 22, v: 0.6 }).prop('press', { x: 16, row: 22, period: 130, phase: 0 }).prop('press', { x: 25, row: 22, period: 130, phase: 65 })
      .prop('vent', { x: 35, row: 20, h: 11, period: 220, phase: 0 })
      .prop('belt', { x0: 42, x1: 63, row: 22, v: -0.45 }).prop('press', { x: 47, row: 22, period: 130, phase: 20 }).prop('press', { x: 56, row: 22, period: 130, phase: 85 })
      .prop('belt', { x0: 64, x1: 80, row: 20, v: -0.4 }).prop('hatch', { x: 77, top: 11, row: 19, max: 2, every: 300 })
      .prop('vent', { x: 82, row: 22, h: 13, period: 240, phase: 60 }).prop('vent', { x: 96, row: 10, h: 7, period: 200, phase: 30 })
      .prop('belt', { x0: 84, x1: 105, row: 22, v: 0.9 }).prop('press', { x: 88, row: 22, period: 120, phase: 0 }).prop('press', { x: 94, row: 22, period: 120, phase: 80 }).prop('press', { x: 100, row: 22, period: 120, phase: 40 })
      .prop('hint', { x: 7, y: 17, w: 4, h: 5, key: 'hintPress' }).prop('hint', { x: 32, y: 15, w: 3, h: 5, key: 'hintVent' })
      .enemy('automat', 37, 19).enemy('automat', 46, 9).enemy('automat', 81, 21).enemy('automat', 92, 9).enemy('automat', 107, 21).enemy('automat', 116, 19).enemy('automat', 122, 19)
      .candle(5, 18, 'H').candle(13, 17).candle(30, 17, '$').candle(41, 18, 'H').candle(44, 7, '7').candle(50, 7, '1').candle(60, 17)
      .candle(68, 15, 'H').candle(83, 18, '$').candle(89, 7).candle(97, 7, 'H').candle(103, 1).candle(108, 18, 'H').candle(114, 16).candle(121, 16, '$').candle(126, 16)
      .chest(51, 9).chest(125, 19, 'big').prop('vessel', { x: 101, y: 3 })
      .music('stage3').label('AUTOMATENWERK').start(2, 21).done();
    add('automatenwerk', 0, 3, null, werk);
    LINKS.push([['side', 'schuppen'], { e: 'L', y: 9 }, ['side', 'automatenwerk'], { e: 'R', y: 9 }, {}]); // Lokschuppen (Steg oben links) → Automatenwerk (Laufsteg)
    // Lichterpassage (links am Bahnhof Krat; js/passage.js): Einkaufspassage der Belle Époque unter dem Glasdach im Regen, nach
    // Ladenschluss. Unten die Ladenzeile mit Schaufenstern (zerschlagbar) und dem Café, darüber zwei Galerien über Treppen;
    // Schaufensterpuppen bewegen sich nur, wenn man wegschaut; Kristalllüster stürzen, wenn man darunter durchläuft. Ganz links auf
    // der Galerie: Truhe, Lebensgefäß und der Schirm mit dem Entenkopf
    const passage = R(112, 'passage', 20)
      .ground(0, 111, 18)
      .fill(0, 10, 20, 10, '=').stair(28, 17, 8, -1)                     // linke Galerie, Treppe hinauf
      .fill(44, 10, 82, 10, '=').stair(90, 17, 8, -1)                    // lange Galerie, Treppe vom Café hinauf
      .prop('shopwin', { x: 7, y: 17, ware: 'dolls', col: '#1c1c24', doll: true }).prop('shopwin', { x: 38, y: 17, ware: 'hats', col: '#1c3c2c' })
      .prop('shopwin', { x: 58, y: 17, ware: 'bottles', col: '#2c1c48' }).prop('shopwin', { x: 74, y: 17, ware: 'cakes', col: '#5c1420', doll: true })
      .prop('bude', { x: 92, y: 17 }).prop('cafe', { x: 100, y: 17, n: 2 }) // Wurfbude „Dosenwerfen“ (js/bude.js)
      .prop('luster', { x: 34, y: 1, len: 118 }).prop('luster', { x: 52, y: 1, len: 44 }).prop('luster', { x: 66, y: 1, len: 44 }).prop('luster', { x: 84, y: 1, len: 118 }) // über dem Boden tief genug, dass man sie von unten sieht
      .enemy('mannequin', 13, 17).enemy('mannequin', 31, 17, { pose: 'point' }).enemy('mannequin', 49, 17).enemy('mannequin', 68, 17, { pose: 'wave' })
      .enemy('mannequin', 12, 9, { pose: 'shy' }).enemy('mannequin', 56, 9).enemy('mannequin', 72, 9, { pose: 'hip' }).enemy('mannequin', 104, 17, { pose: 'show' })
      .candle(4, 15, 'H').candle(24, 15).candle(46, 7, '$').candle(62, 7, 'H').candle(80, 7, '7').candle(86, 15, 'W').candle(108, 15)
      .chest(2, 9, 'big').prop('vessel', { x: 6, y: 9 })
      .mini('vitrina', 34, 59, 36, 12)                                    // Madame Vitrina in der Ladenzeile (js/vitrina.js): bewegt sich nur, wenn man wegschaut
      .music('hotel').label('LICHTERPASSAGE').start(108, 17).done();
    add('passage', 0, 2, null, passage);
    // Die Grafschaft Krat (js/umland.js): Kampfplätze der Oberwelt – ein Schatten zieht den Helden hierher (Gelände bestimmt den
    // Platz), über den linken oder rechten Rand geht es zurück. Ohne Platz auf der Schlosskarte (offmap), erreichbar über den Zug.
    const feld = (key, w, theme, label, music, f) => { const r = f(R(w, theme).ground(0, w - 1)).prop('feldrand', {}).music(music).label(label).start(2, 10).done(); r.offmap = true; add(key, 0, 2, null, r); };
    feld('umland_wiese', 40, 'forest', 'WIESE', 'stage1', r => r.fill(14, 8, 18, 8, '=').fill(26, 7, 30, 7, '=').enemy('panther', 30, 10).enemy('raven', 24, 4).enemy('bat', 16, 5).enemy('skel', 35, 10).candle(10, 9, 'H').candle(33, 9, '$'));
    feld('umland_wald', 40, 'forest', 'WALD', 'stage1', r => r.fill(10, 7, 13, 7, '=').fill(22, 8, 26, 8, '=').fill(32, 6, 35, 6, '=').enemy('skel', 18, 10).enemy('panther', 29, 10).enemy('bat', 22, 4).enemy('bat', 33, 3).candle(24, 6, 'H'));
    feld('umland_sumpf', 40, 'forest', 'SUMPF', 'stage1', r => r.fill(18, 8, 21, 8, '=').enemy('snapper', 14, 10).enemy('pitcher', 25, 10).enemy('snapper', 33, 10).enemy('bat', 20, 4).candle(28, 9, 'H'));
    feld('umland_friedhof', 40, 'courtyard', 'FRIEDHOF', 'chapel', r => r.statue(8, 10).fill(20, 8, 24, 8, '=').enemy('skel', 14, 10).enemy('skel', 26, 10).enemy('ghost', 20, 4).enemy('knight', 33, 10).candle(22, 7, '$'));
    feld('umland_hoehle', 56, 'cave', 'TIEFE HÖHLE', 'stage2', r => r.fill(12, 8, 16, 8, '=').fill(24, 7, 28, 7, '=').fill(36, 8, 40, 8, '=').enemy('skel', 14, 10).enemy('knight', 26, 10).enemy('bat', 20, 4).enemy('skel', 38, 10).enemy('knight', 46, 10).candle(26, 6, 'H').chest(50, 10, 'big').prop('vessel', { x: 53, y: 10 }));
    // Moorpalast (Umland-Ort P): Säulenhalle mit Rittern und Geistern, hinten Pförtner Granitus (js/waechter.js); über den linken Rand zurück
    { const r = R(64, 'hall').ground(0, 63).fill(8, 8, 12, 8, '=').fill(19, 7, 24, 7, '=').candle(4, 9, 'H').candle(10, 6).candle(21, 5, '$').candle(30, 9, 'H')
        .enemy('knight', 15, 10).enemy('ghost', 22, 4).enemy('skel', 28, 10).mini('waechter', 36, 62, 38, 0).prop('feldrand', { quiet: true })
        .music('palast').label('MOORPALAST').start(2, 10).done(); r.offmap = true; add('umland_palast', 0, 3, null, r); }
    // Dorf Unkenbrunn (Umland-Ort D, js/dorf.js): Dorfstraße bei Nacht ohne Gegner – Fachwerkhäuser, Gasthaus, Unkenbrunnen,
    // Wetterturm (Kulissen aus Blender); Wirtin, Bürgermeister und Wetterhexe stehen über BEATS davor. Über den Rand zurück.
    { const r = R(64, 'forest').ground(0, 63).prop('dorfbild', { x: 0, y: 10 }).prop('feldrand', { quiet: true })
        .music('dorf').label('UNKENBRUNN').start(2, 10).done(); r.offmap = true; r.safe = true; add('umland_dorf', 0, 3, null, r); }
    // Mondinsel (Gleis 3, js/pfad.js): Strecken wie in einem Jump'n'Run – je fünf Mondtaler, Zwischenglocke und Zielschranke; links zurück zur Karte
    const kurs = (key, n, w, theme, label, music, f) => { const r = f(R(w, theme).prop('pfadstart', { n })).music(music).label(label).start(2, 10).done(); r.offmap = true; add(key, 0, 3, null, r); };
    const taler = (r, n, list) => { list.forEach(([x, y], i) => r.prop('taler', { x, y, i, n })); return r; };
    kurs('pfad_1', 'L1', 96, 'forest', 'LATERNENSTEG', 'stage1', r => taler(r.ground(0, 95)
      .fill(12, 11, 14, 12, '.').fill(26, 11, 29, 12, '.').fill(44, 11, 46, 12, '.').fill(60, 11, 65, 12, '.').fill(78, 11, 80, 12, '.')
      .fill(18, 8, 21, 8, '=').fill(32, 7, 35, 7, '=').fill(39, 5, 41, 5, '=').fill(52, 8, 55, 8, '=').fill(68, 7, 71, 7, '=').fill(73, 4, 75, 4, '=')
      .platform(60, 63, 9).enemy('bat', 24, 5).enemy('skel', 37, 10).enemy('panther', 56, 10).enemy('raven', 70, 3).enemy('skel', 85, 10)
      .candle(8, 9, '$').candle(50, 9, 'H').candle(83, 9, '$').prop('zwglocke', { x: 48, y: 10, n: 'L1' }).prop('ziel', { x: 90, y: 10, n: 'L1' }), 'L1', [[19, 6], [33, 5], [40, 3], [62, 7], [74, 2]]));
    kurs('pfad_2', 'L2', 104, 'forest', 'GLÜHWURMWALD', 'stage1', r => taler(r.ground(0, 103)
      .fill(16, 11, 18, 12, '.').fill(34, 11, 37, 12, '.').fill(58, 11, 61, 12, '.').fill(82, 11, 85, 12, '.')
      .fill(22, 8, 25, 8, '=').fill(40, 7, 43, 7, '=').fill(64, 8, 67, 8, '=').fill(88, 7, 90, 7, '=')
      .fill(46, 8, 48, 8, '=').fill(50, 6, 52, 6, '=').fill(54, 4, 56, 4, '=').fill(58, 4, 79, 4, '=')            // oben: Weg des Schlüssels
      .prop('schluessel', { x: 55, y: 2 }).prop('schloss', { x: 78, y: 3, n: 'L2' })
      .enemy('bat', 28, 5).enemy('skel', 44, 10).enemy('ghost', 62, 2).enemy('panther', 72, 10).enemy('bat', 94, 4)
      .candle(10, 9, '$').candle(70, 9, 'H').prop('zwglocke', { x: 30, y: 10, n: 'L2' }).prop('ziel', { x: 98, y: 10, n: 'L2' }), 'L2', [[23, 6], [41, 5], [66, 6], [70, 2], [89, 5]]));
    kurs('pfad_3', 'L3', 96, 'cave', 'KRATERHÖHLE', 'stage2', r => taler(r.ground(0, 95)
      .fill(14, 11, 17, 11, '.').fill(14, 12, 17, 12, '^').fill(30, 11, 35, 11, '.').fill(30, 12, 35, 12, '^').fill(52, 11, 56, 12, '.').fill(70, 11, 74, 11, '.').fill(70, 12, 74, 12, '^')
      .crumble(15, 9).crumble(31, 8).crumble(34, 7).platform(52, 55, 8).crumble(70, 8).crumble(73, 8).fill(84, 9, 87, 9, '=')
      .enemy('bat', 20, 5).enemy('skel', 40, 10).enemy('bat', 46, 4).enemy('knight', 62, 10).enemy('bat', 80, 4)
      .candle(8, 9, 'H').candle(60, 9, '$').prop('zwglocke', { x: 44, y: 10, n: 'L3' }).prop('ziel', { x: 90, y: 10, n: 'L3' }), 'L3', [[16, 7], [33, 5], [53, 6], [72, 6], [86, 7]]));
    kurs('pfad_4', 'L4', 100, 'bridge', 'TURM DER WINDE', 'stage3', r => taler(r.ground(0, 99)
      .fill(20, 11, 22, 12, '.').fill(40, 11, 56, 12, '.').fill(70, 11, 73, 12, '.').fill(84, 11, 86, 12, '.')
      .fill(24, 8, 26, 8, '=').fill(75, 7, 78, 7, '=').prop('umriss', { x: 41, y: 8, w: 15 }).platform(40, 45, 10).platform(48, 53, 8)
      .enemy('raven', 30, 3).enemy('skel', 60, 10).enemy('panther', 66, 10).enemy('raven', 80, 4).enemy('knight', 90, 10)
      .candle(10, 9, '$').candle(64, 9, 'H').prop('zwglocke', { x: 62, y: 10, n: 'L4' }).prop('ziel', { x: 94, y: 10, n: 'L4' }), 'L4', [[25, 6], [44, 6], [52, 5], [76, 5], [85, 8]]));
    kurs('pfad_s', 'S', 80, 'kaleido', 'STERNENBRÜCKE', 'sternbild', r => taler(r.ground(0, 8).ground(66, 79)
      .fill(12, 9, 14, 9, '=').fill(18, 7, 20, 7, '=').fill(24, 9, 26, 9, '=').fill(30, 6, 33, 6, '=').fill(37, 8, 39, 8, '=').fill(43, 5, 46, 5, '=').fill(50, 8, 52, 8, '=').fill(56, 6, 58, 6, '=').fill(61, 9, 63, 9, '=')
      .enemy('bat', 22, 4).enemy('raven', 40, 3).enemy('bat', 54, 3)
      .prop('zwglocke', { x: 31, y: 5, n: 'S' }).prop('ziel', { x: 72, y: 10, n: 'S' }), 'S', [[13, 7], [19, 5], [32, 4], [44, 3], [57, 4]]));
    kurs('pfad_g', 'G', 26, 'hall', 'GLOCKENHAUS', 'chapel', r => r.ground(0, 25).candle(5, 9, 'H').candle(20, 9, '$').prop('riesenglocke', { x: 14, y: 10 }));
    kurs('pfad_f', 'F', 144, 'crypt', 'MONDFESTE', 'boss2', r => taler(r.ground(0, 143)
      .fill(14, 11, 18, 11, '.').fill(14, 12, 18, 12, '^').fill(32, 11, 36, 11, '.').fill(32, 12, 36, 12, '^').fill(60, 11, 66, 11, '.').fill(60, 12, 66, 12, '^').fill(88, 11, 92, 11, '.').fill(88, 12, 92, 12, '^')
      .crumble(15, 9).platform(32, 35, 9).fill(48, 6, 51, 6, '=').prop('umriss', { x: 60, y: 8, w: 7 }).platform(60, 64, 10).crumble(89, 9)
      .pendulum(24, 1, 110, 0.7, 0).pendulum(76, 1, 110, 0.7, 1.6)
      .enemy('knight', 28, 10).enemy('skel', 44, 10).enemy('knight', 70, 10).enemy('ghost', 80, 4).enemy('knight', 98, 10)
      .candle(8, 9, 'H').candle(54, 9, 'H').candle(84, 9, '$').prop('zwglocke', { x: 52, y: 10, n: 'F' }).candle(104, 9, 'H').mini('gaukler', 108, 134, 110, 0).prop('ziel', { x: 140, y: 10, n: 'F' }), 'F', [[16, 8], [34, 7], [50, 4], [63, 6], [90, 8]]));
    LINKS.push([['side', 'bahnhof'], { e: 'L', y: 17 }, ['side', 'passage'], { e: 'R', y: 17 }, {}]); // Bahnhof (links am Bahnsteig) → Lichterpassage
    // Fundbüro (links an der Lichterpassage; js/puzzle.js): Schalterrätsel in drei Abschnitten. Gepäckaufzug: ein Peitschenhieb legt den
    // Stellhebel um, der Aufzug trägt hinauf zur Öffnung in der Mauer. Gepäckwaage: der Held allein ist zu leicht – den Schrankkoffer
    // vom Gepäckbord stoßen und auf die Waage schieben, dann hebt sich das Rollgitter. Stempel: in der Reihenfolge des Dienstwegs
    // (Emailschild) geschlagen, füllen sie das Formular, und der Rückgabeschalter mit Truhe und Lebensgefäß öffnet sich
    const fund = R(64, 'station', 20)
      .ground(0, 63, 18).fill(0, 0, 63, 1, '#')                                // Boden (Oberkante Reihe 18), Decke
      .fill(44, 18, 46, 18, '.')                                                // Grube des Gepäckaufzugs
      .fill(40, 2, 43, 7, '#').fill(40, 12, 43, 17, '#')                        // Mauer mit der Öffnung (Reihen 8–11)
      .fill(30, 12, 39, 12, '=').stair(24, 17, 6, 1)                            // Gepäckbord, Treppe hinauf
      .fill(20, 2, 21, 11, '#').fill(4, 2, 5, 11, '#')                          // Wände über den Rollgittern
      .prop('pz', { k: 'lever', x: 48, y: 17, g: 'lift' }).prop('pz', { k: 'lift', x: 44, low: 18, high: 12, g: 'lift' })
      .prop('pz', { k: 'trunk', x: 35, y: 11, lim: [[12, 28, 39], [18, 22, 36]], hint: 'pzTrunk' })
      .prop('pz', { k: 'scale', x: 22, y: 17, g: 'waage', need: 100, save: 'fundWaage' })
      .prop('pz', { k: 'gate', x: 20, y0: 12, y1: 17, g: 'waage', save: 'fundWaage' })
      .prop('pz', { k: 'form', x: 7, y: 7.5, w: 12, h: 3, rail: 11, g: 'stempel', order: [0, 1, 2, 3], save: 'fundStempel' })
      .prop('pz', { k: 'stamp', x: 8, y: 16, top: 11, n: 3, g: 'stempel' }).prop('pz', { k: 'stamp', x: 11, y: 16, top: 11, n: 0, g: 'stempel' })
      .prop('pz', { k: 'stamp', x: 14, y: 16, top: 11, n: 2, g: 'stempel' }).prop('pz', { k: 'stamp', x: 17, y: 16, top: 11, n: 1, g: 'stempel' })
      .prop('pz', { k: 'gate', x: 4, y0: 12, y1: 17, g: 'stempel', save: 'fundStempel' })
      .prop('pz', { k: 'sign', x: 56, y: 10, title: 'pzOpenT', key: 'pzOpen', col: '#1c4c3c' })
      .prop('pz', { k: 'sign', x: 19, y: 10, title: 'pzWayT', key: 'pzWay' })
      .prop('hint', { x: 46, y: 14, w: 5, h: 4, key: 'pzLiftHint' })
      .candle(50, 15, 'H').candle(60, 15).candle(34, 9, '$').candle(27, 15).candle(12, 13, 'H').candle(2, 15)
      .enemy('ghost', 32, 5).enemy('ghost', 10, 9).enemy('bat', 54, 4)
      .chest(1, 17, 'big').prop('vessel', { x: 3, y: 17 })
      .music('amt').label('FUNDBÜRO').start(61, 17).done();
    add('fundbuero', 0, 2, null, fund);
    LINKS.push([['side', 'passage'], { e: 'L', y: 17 }, ['side', 'fundbuero'], { e: 'R', y: 17 }, {}]); // Lichterpassage (links unten) → Fundbüro
    // Versuchsstrecke (links am Automatenwerk, durch den Hallenboden; js/moto.js): die Prüfstrecke des Werks für das Dampfrad „Krat I“.
    // Am Eingang steht es unter Dampf (↑ aufsitzen), dann nach links: Mauerbrocken (peitschen oder springen), ein Graben, ein Träger
    // zum Ducken, zwei Holzschanzen über einen breiten Graben (oben auf der Schanze springen), Stacheln, ein Absatz mit niedrigem
    // Träger, ein Doppelgraben und am Ende der weiteste Graben – nur mit Dampfstoß (Dash) und Schanze. Dahinter Prellbock, Truhe und
    // Lebensgefäß; zurück fährt man dieselbe Strecke (im Stand gegenlenken = wenden). Prüfposten setzen nach einem Sturz wieder auf
    const ramp = (x0, x1, up) => ({ k: 'ramp', x0, x1, y: 10, h: 24, up });
    const track = R(200, 'werk')
      .ground(0, 199)
      .fill(164, 11, 167, 12, '.').set(176, 10, 'X')                                 // Graben, Mauerbrocken
      .fill(150, 8, 155, 8, '=')                                                     // niedriger Träger: ducken
      .fill(124, 11, 133, 12, '.').prop('moto', ramp(134, 139, -1)).prop('moto', ramp(118, 123, 1)) // breiter Graben mit Schanzen
      .set(108, 10, 'X')
      .fill(70, 9, 82, 12, '#').fill(74, 6, 77, 6, '=')                              // Absatz mit niedrigem Träger
      .fill(58, 11, 61, 12, '.').fill(50, 11, 53, 12, '.')                           // Doppelgraben
      .fill(96, 11, 97, 11, '^')                                                     // Stacheln (Platz zum Landen nach dem Absatz)
      .fill(18, 11, 30, 12, '.').prop('moto', ramp(31, 36, -1)).prop('moto', ramp(12, 17, 1)) // weitester Graben: Dampfstoß
      .fill(0, 6, 1, 10, '#')                                                        // Prellbock
      .prop('kart', { x: 172, y: 10 })                                              // Kesselgarage: Kesselrennen (js/kart.js)
      .prop('moto', { k: 'gate', x: 181, y: 10 }).prop('moto', { k: 'insp', x: 189, y: 10 }).prop('moto', { k: 'bike', x: 186, y: 10, dir: -1 }) // Start/Ziel-Tor des Zeitfahrens
      .prop('moto', { k: 'post', x: 112, y: 10 }).prop('moto', { k: 'post', x: 64, y: 10 }).prop('moto', { k: 'post', x: 39, y: 10 })
      .prop('pz', { k: 'sign', x: 192, y: 7, title: 'motoTitle', key: 'motoSign', col: '#5c2c14' })
      .prop('pz', { k: 'sign', x: 41, y: 7, title: 'motoBoostT', key: 'motoBoost', col: '#5c2c14', reach: 3 })
      .prop('pz', { k: 'sign', x: 8, y: 7, title: 'motoEndT', key: 'motoEnd', col: '#5c2c14' })
      .candle(196, 8, 'H').candle(146, 8).candle(112, 7, '$').candle(88, 8, 'H').candle(66, 8).candle(40, 7, 'H').candle(5, 8, 'H')
      .enemy('ghost', 160, 5).enemy('automat', 145, 10).enemy('bat', 114, 5).enemy('bat', 66, 5).enemy('raven', 100, 5).enemy('automat', 44, 10)
      .chest(4, 10, 'big').prop('vessel', { x: 8, y: 10 })
      .music('galopp').label('VERSUCHSSTRECKE').start(197, 10).done();
    add('versuchsstrecke', 0, 3, null, track);
    LINKS.push([['side', 'automatenwerk'], { e: 'L', y: 21 }, ['side', 'versuchsstrecke'], { e: 'R', y: 10 }, {}]); // Automatenwerk (Hallenboden links) → Versuchsstrecke
    // Rohrpostamt (links am Fundbüro, hinter dem Rückgabeschalter; js/puzzle.js): Rohrpost für Personen – am Einwurf steigt man in eine
    // Büchse und saust durch gläserne Rohre unter der Decke. Drei Weichen, drei Hebel (A stellt die erste, B die zweite und die dritte,
    // C nur die dritte); falsch gestellt landet man im Sack UNZUSTELLBAR, mit STRAFPORTO am Boden oder RETOUR am Einwurf, richtig oben
    // links auf dem Balkon mit Truhe und Lebensgefäß. Die Rohrnetz-Tafel zeigt den gestellten Weg
    const rohr = R(48, 'station', 20)
      .ground(0, 47, 18).fill(0, 0, 47, 1, '#').fill(2, 9, 10, 9, '=')                        // Boden, Decke, Balkon der Ausgabe
      .prop('pz', { k: 'tube', first: 'J1', inlet: [42.5, 17], j: { J1: [42.5, 3.5], J2: [25.5, 3.5], J3: [16.5, 3.5] },
        legs: { 'J1-0': [[45.5, 3.5], 'back'], 'J1-1': ['J2'], 'J2-0': ['bin'], 'J2-1': ['J3'], 'J3-0': ['porto'], 'J3-1': [[6.5, 3.5], 'prize'] },
        outs: { back: { x: 45.5, y: 14.5, say: 'pzTubeBack' }, bin: { x: 25.5, y: 13, say: 'pzTubeBin', sack: true }, porto: { x: 16.5, y: 13.5, say: 'pzTubePorto' }, prize: { x: 6.5, y: 6, say: 'pzTubePrize', prize: true } } })
      .prop('pz', { k: 'lever', x: 33, y: 17, g: 'tA', label: 'A' }).prop('pz', { k: 'lever', x: 36, y: 17, g: 'tB', label: 'B' }).prop('pz', { k: 'lever', x: 39, y: 17, g: 'tC', label: 'C' })
      .prop('pz', { k: 'tubeboard', x: 9, y: 11, w: 12, h: 5 })
      .prop('express', { x: 27, y: 17, dest: 'aktenkeller', need: 'flag' })                            // Rohrpost-Express in den Aktenkeller (erst nach der ersten Fahrt)
      .prop('pz', { k: 'sign', x: 38, y: 9, title: 'pzTubeT', key: 'pzTubeHint', col: '#5c2c14', reach: 4 })
      .candle(46, 15, 'H').candle(30, 15).candle(20, 15, '$').candle(5, 6, 'H')
      .enemy('bat', 30, 8)
      .chest(3, 8, 'big').prop('vessel', { x: 9, y: 8 })
      .music('amt').label('ROHRPOSTAMT').start(45, 17).done();
    add('rohrpost', 0, 2, null, rohr);
    LINKS.push([['side', 'fundbuero'], { e: 'L', y: 17 }, ['side', 'rohrpost'], { e: 'R', y: 17 }, {}]); // Fundbüro (hinter dem Rückgabeschalter) → Rohrpostamt
    // Amt für Heldentaten, Zimmer 13B (links am Rohrpostamt; js/amt.js): ein Aktenarchiv mit Regalen bis unter die Decke. Rechts am
    // Stehpult Oberamtsrat Stempelmann (stellt die Urkunden aus), links die Bosskammer des Amtsschimmels – eines Pferds aus Akten mit
    // einem Holzstempel als Kopf. Danach liegen Dienstsiegel, Truhe und Lebensgefäß in der Kammer
    const amt = R(64, 'library', 20)
      .ground(0, 63, 18).fill(0, 0, 63, 1, '#')
      .fill(32, 12, 40, 12, '=').fill(44, 9, 50, 9, '=')                                         // Regalbretter im Flur
      .prop('pz', { k: 'sign', x: 52, y: 10, title: 'amtSignT', key: 'amtSign', col: '#1c3c5c' })
      .candle(60, 15, 'H').candle(46, 15).candle(36, 9, '$').candle(30, 15, 'H').candle(20, 15).candle(8, 15, 'H')
      .enemy('ghost', 38, 6).enemy('ghost', 48, 4)
      .mini('amt', 2, 26, 3, 0)
      .prop('amtpile', {})                                                                          // Haufen Leitz-Ordner (der Amtsschimmel, noch unsortiert)
      .chest(4, 17, 'big').prop('vessel', { x: 7, y: 17 })
      .music('amt').label('AMT FÜR HELDENTATEN').start(61, 17).done();
    add('heldenamt', 0, 3, null, amt);
    LINKS.push([['side', 'rohrpost'], { e: 'L', y: 17 }, ['side', 'heldenamt'], { e: 'R', y: 17 }, {}]); // Rohrpostamt (links unten) → Amt für Heldentaten
    // ---- Behördentrakt (js/trakt.js): hinter der Bosskammer des Amtsschimmels links hinaus, hinab in die Untergeschosse ----
    // Paternoster: zwei Schächte mit offenen Kabinen im Umlauf (links hinauf, rechts hinab), vier Stockwerke. Links steigt man in
    // den Aufwärts-, rechts in den Abwärtsschacht. EG rechts: Amt; 1. UG links: Kantine; 2. UG: Aktenkeller; 3. UG rechts:
    // Registratur. Wer links über das EG hinauffährt, nimmt die obere Wende – laut Dienstvorschrift dreht sich dabei nichts
    const pat = R(32, 'hotel', 56).fill(0, 0, 31, 0, '#');
    for (const f of [9, 21, 33, 45]) pat.fill(0, f + 1, 12, f + 2, '#').fill(20, f + 1, 31, f + 2, '#');
    const patDef = pat.fill(0, 48, 12, 53, '#').fill(20, 48, 31, 53, '#').ground(0, 31)       // Kellergrube unter den Schächten (die Trennwand ist weg: quer über die Schächte geht es schneller)
      .prop('trakt', { k: 'pater', x: 13, top: 4, bot: 51, speed: 1, floors: [[9, 'patF0'], [21, 'patF1'], [33, 'patF2'], [45, 'patF3']] })
      .prop('pz', { k: 'sign', x: 25, y: 3, title: 'patSignT', key: 'patSign', col: '#0c1c3c', reach: 3 })
      .prop('trakt', { k: 'outbox', x: 6, y: 9 })
      .candle(2, 7, 'H').candle(10, 7).candle(22, 7, '$').candle(29, 7).candle(4, 19).candle(24, 19, 'H').candle(9, 31, 'H').candle(28, 31)
      .candle(3, 43).candle(23, 43, 'H').candle(29, 43)
      .enemy('ghost', 26, 15).enemy('ordner', 7, 33).enemy('ordner', 26, 33, { col: 1 }).enemy('ordner', 5, 45, { col: 2 })
      .chest(1, 33, 'big').prop('vessel', { x: 10, y: 33 })
      .music('fahrstuhl').label('PATERNOSTER').start(30, 9).done();
    add('paternoster', 0, 3, null, patDef);
    // Kantine (1. UG): Essensausgabe, Kaffeekessel und Tische (Blender), Speiseplan mit dem Tagesgericht des echten Wochentags.
    // Kantinenchefin Schöpfkelle verkauft Essen, das man gleich isst: heilt und stärkt drei Minuten lang. Keine Gegner
    const kant = R(40, 'hotel', 20).ground(0, 39, 18).fill(0, 0, 39, 1, '#')
      .prop('trakt', { k: 'menu', x: 4, y: 17 })
      .candle(2, 15, 'H').candle(21, 14).candle(29, 14, '$').candle(37, 15, 'H')
      .music('fahrstuhl').label('KANTINE').start(38, 17).done();
    kant.decor = [D('kcounter', 10.5, 17), D('kurn', 19, 17), D('chair', 24, 17), D('ktable', 26.5, 17), D('chair', 29, 17, true), D('chair', 31, 17), D('ktable', 33.5, 17), D('chair', 36, 17, true)];
    add('kantine', 0, 3, null, kant);
    // Registratur (3. UG): Aktenschränke bis unter die Decke. Ein Peitschenhieb zieht die Schubladen heraus – eine Treppe für sieben
    // Sekunden. Über Schrank A–F aufs Regal, über G–M auf die Galerie mit den Ärmelschonern. Unten die Ablage P und ein Postausgang
    const reg = R(40, 'library', 32).ground(0, 39, 30).fill(0, 0, 39, 1, '#')
      .fill(9, 15, 17, 15, '=').fill(17, 5, 38, 5, '=').fill(22, 23, 27, 23, '=').fill(31, 18, 36, 18, '=')  // Regal, Galerie, Ablagebretter
      .prop('trakt', { k: 'cab', x: 5, y: 29, n: 5, side: 1, lab: 'A-F' })    // Schubladen alle 40 px: eine Treppe für einfache Sprünge
      .prop('trakt', { k: 'cab', x: 15, y: 14, n: 4, side: -1, lab: 'G-M' })
      .prop('trakt', { k: 'cab', x: 28, y: 29, n: 1, ablage: true })
      .prop('trakt', { k: 'outbox', x: 37, y: 29 })
      .prop('pz', { k: 'sign', x: 2, y: 25, title: 'regSignT', key: 'regSign', col: '#3c2414', reach: 3 })
      .enemy('ordner', 23, 29).enemy('ordner', 34, 29, { col: 1 }).enemy('ordner', 33, 17, { col: 2 }).enemy('ordner', 24, 22, { col: 3 })
      .enemy('book', 30, 4).enemy('ghost', 26, 12)
      .candle(3, 27, 'H').candle(12, 13).candle(20, 3, '$').candle(31, 27, '6').candle(35, 16, 'H').candle(26, 3)
      .chest(38, 4, 'big').prop('vessel', { x: 33, y: 4 })
      .music('amt').label('REGISTRATUR').start(1, 29).done();
    add('registratur', 0, 3, null, reg);
    // Aktenkeller (2. UG, links am Paternoster; js/keller.js): eine Rollregalanlage vor der Registraturwand, dahinter die Kammer
    // des Reißwolfs. Am Steuerpult schicken die Kurbeln A, B, C die Regale zur Wand; der Größe nach (A hoch, B mittel, C niedrig)
    // ergeben sie eine Treppe hinauf und hinüber. Auf der Kammerseite führen Bretter zurück hinauf
    // Hauptpoststelle (rechts an der Registratur; js/post.js): Sortierhalle mit drei Förderbändern über dem Briefsackschacht, das
    // Paketlager (ein Paket vom Absatz schieben, an die Mauer rücken, hinauf) und die Frankierstelle mit der Frankiermaschine
    const post = R(110, 'station', 22).fill(0, 0, 109, 1, '#')
      .ground(0, 15, 20).ground(47, 109, 20)                                                             // Schacht x 16–46 offen
      .fill(18, 18, 25, 18, '=').fill(28, 16, 35, 16, '=').fill(38, 18, 44, 18, '=')                     // Bandreihen
      .prop('post', { k: 'band', x0: 18, x1: 25, row: 18, dir: 1, v: 0.8 })
      .prop('post', { k: 'band', x0: 28, x1: 35, row: 16, dir: -1, v: 0.95 })
      .prop('post', { k: 'band', x0: 38, x1: 44, row: 18, dir: 1, v: 0.8 })
      .fill(56, 18, 60, 19, '#')                                                                         // Absatz im Paketlager
      .prop('post', { k: 'paket', x: 58, row: 17 })
      .fill(72, 16, 73, 19, '#')                                                                         // Mauer zur Frankierstelle
      .fill(74, 18, 76, 18, '=')                                                                         // Rückweg aus der Kammer
      .prop('pz', { k: 'sign', x: 6, y: 16, title: 'postSignT', key: 'postSign', col: '#5c1c14', reach: 3 })
      .prop('pz', { k: 'sign', x: 50, y: 16, title: 'paketSignT', key: 'paketSign', col: '#5c3c14', reach: 3 })
      .mini('post', 75, 108, 75, 14)
      .enemy('brief', 22, 12).enemy('brief', 32, 9, { dir: 1 }).enemy('brief', 41, 12).enemy('nachnahme', 52, 19)
      .candle(3, 17, 'H').candle(12, 17).candle(31, 11, '$').candle(49, 13).candle(66, 17, 'H').candle(84, 17).candle(100, 17, 'H')
      .music('posthorn').label('HAUPTPOSTSTELLE').start(1, 19).done();
    post.mapH = 1; // eine Zellenreihe auf der Karte
    add('hauptpost', 0, 3, null, post);
    // Chefetage (rechts an der Frankierstelle; js/chef.js): nur mit vollständig gestempeltem Laufzettel. Vorzimmer mit Wartebank,
    // Wanduhr, Kaffeekessel und dem verwaisten Sekretariat; dahinter das Büro der Amtsleitung – der Amtsleiter ist zu Tisch,
    // sein Schreibtisch vertritt ihn: der Schreibtischtäter. Danach liegen der Goldene Stempel und ein Lebensgefäß im Büro
    const chf = R(76, 'hotel', 22).ground(0, 75, 20).fill(0, 0, 1, 1, '#').fill(4, 0, 75, 1, '#')               // Decke mit Luke (x 2–3) zur Sternwarte
      .stair(4, 19, 8, 1).fill(12, 12, 14, 12, '#').stair(14, 11, 8, -1).fill(1, 4, 6, 4, '=').fill(2, 2, 3, 2, '=') // Wendeltreppe: zwei Läufe, Absatz, Tritt unter der Luke
      .fill(11, 16, 15, 16, '=').fill(19, 13, 25, 13, '=').fill(30, 16, 34, 16, '=')                     // Aktenböcke im Vorzimmer
      .prop('pz', { k: 'sign', x: 40, y: 16, title: 'chefSignT', key: 'chefSign', col: '#3c1c0c', reach: 3 })
      .mini('chef', 44, 74, 46, 0)
      .enemy('ordner', 16, 19).enemy('ordner', 33, 15, { col: 2 }).enemy('flieger', 22, 7).enemy('brief', 30, 11).enemy('ghost', 8, 8)
      .candle(3, 17, 'H').candle(13, 13).candle(22, 10, '$').candle(32, 13, 'H').candle(52, 16).candle(62, 16, 'H').candle(70, 16)
      .chest(22, 12, 'big').prop('vessel', { x: 73, y: 19 })
      .music('fahrstuhl').label('CHEFETAGE').start(1, 19).done();
    chf.decor = [D('bench', 4.5, 19), D('bench', 7.5, 19), D('clock', 6, 13), D('desk', 26, 19), D('chair', 29.4, 19, true), D('kurn', 36, 19), D('starlamp', 42.5, 19)];
    chf.mapH = 1; // eine Zellenreihe auf der Karte
    add('chefetage', 0, 3, null, chf);
    // Sternwarte des Amtsleiters (rechts an der Chefetage, nach dem Schreibtischtäter; js/stern.js): offenes Planetarium mit einem
    // Messing-Orrery – auf dem Saturn (äußerste Bahn, streift am tiefsten Punkt fast den Boden) reitet man hinauf zum Balkon.
    // Dahinter die Sternkuppel mit dem Sternbild. Keine Decke: oben ist Himmel
    const pla = R(72, 'gallery', 34).ground(0, 71, 30).fill(2, 30, 3, 33, '.')                         // Einstieg von unten (Luke)
      .fill(35, 30, 38, 31, '.')                                                                        // Bodenschlitz: hier taucht der Saturn ein
      .fill(48, 8, 71, 9, '#')                                                                          // Balkon oben rechts
      .fill(8, 18, 13, 18, '=').fill(63, 21, 70, 21, '=')                                               // Simse
      .prop('stern', { k: 'sky', moon: true })
      .prop('stern', { k: 'orrery', x: 36, y: 18 })                                                   // Saturn am Tiefpunkt 16 px über dem Boden
      .prop('pz', { k: 'sign', x: 7, y: 26, title: 'sternSignT', key: 'sternSign', col: '#1c1c3c', reach: 3 })
      .enemy('schnuppe', 22, 6).enemy('schnuppe', 56, 3).enemy('astrolab', 12, 13).enemy('astrolab', 66, 15)
      .candle(3, 27, 'H').candle(16, 27).candle(30, 27, '$').candle(60, 27, 'H').candle(68, 5)
      .chest(68, 7, 'big').prop('vessel', { x: 10, y: 17 })
      .music('sternwarte').label('PLANETARIUM').start(6, 29).done();
    pla.mapH = 1; pla.openSky = true; // keine Säulen-Silhouetten vor dem Himmel
    add('planetarium', 0, 3, null, pla);
    const kup = R(44, 'gallery', 24).ground(0, 43, 22)
      .prop('stern', { k: 'sky', moon: false })
      .mini('stern', 6, 38, 8, 0)
      .candle(2, 19, 'H').candle(41, 19, 'H')
      .chest(3, 21, 'big').prop('vessel', { x: 42, y: 21 })
      .prop('mond', { k: 'cannon', x: 40, y: 21, dest: 'mondmeer' })                                  // Mondkanone (nach dem Sternbild)
      .music('sternwarte').label('STERNKUPPEL').start(1, 21).done();
    kup.mapH = 1; kup.openSky = true;
    add('sternkuppel', 0, 3, null, kup);
    // Mond (js/mond.js): Mondmeer mit geringer Schwerkraft (grav), Erde am Himmel, Mondkälber; dahinter der Krater mit dem
    // Mann im Mond. Erreichbar nur mit der Mondkanone (kein Randausgang zum Schloss); auf der Karte hoch über allem
    const mm = R(96, 'cave', 30).ground(0, 95, 26)
      .fill(40, 26, 50, 27, '.').fill(66, 26, 73, 27, '.')                                              // Krater im Mondboden
      .fill(14, 21, 17, 25, '#').fill(29, 19, 32, 25, '#').fill(56, 20, 60, 25, '#').fill(84, 22, 87, 25, '#') // Felsnadeln
      .fill(20, 16, 25, 16, '=').fill(35, 12, 40, 12, '=').fill(48, 14, 53, 14, '=').fill(63, 10, 69, 10, '=').fill(76, 16, 81, 16, '=') // schwebende Mondbrocken
      .prop('stern', { k: 'sky', moon: false }).prop('mond', { k: 'earth' })
      .prop('mond', { k: 'capsule', x: 3, y: 25, dest: 'sternkuppel' })
      .prop('pz', { k: 'sign', x: 9, y: 22, title: 'mondSignT', key: 'mondSign', col: '#2c2c3c', reach: 3 })
      .enemy('mondkalb', 22, 25).enemy('mondkalb', 36, 25).enemy('mondkalb', 53, 25).enemy('mondkalb', 79, 25).enemy('schnuppe', 46, 5).enemy('schnuppe', 72, 3)
      .chest(66, 9, 'big').prop('vessel', { x: 37, y: 11 })
      .music('mondmeer').label('MONDMEER').start(6, 25).done();
    mm.mapH = 1; mm.openSky = true; mm.grav = 0.42; mm.amb = 0.16; mm.mono = 'grayscale(0.88) brightness(1.18) contrast(1.05)'; mm.bloom = 0.7;
    add('mondmeer', 0, 3, MOON_AT, mm);
    const kr = R(44, 'cave', 22).ground(0, 43, 20).fill(0, 17, 4, 19, '#').fill(39, 17, 43, 19, '#')       // Kraterrand links und rechts
      .prop('stern', { k: 'sky', moon: false }).prop('mond', { k: 'earth' })
      .mini('mond', 5, 38, 7, 0)
      .music('mondmeer').label('KRATER').start(1, 16).done();
    kr.mapH = 1; kr.openSky = true; kr.grav = 0.42; kr.amb = 0.2; kr.mono = 'grayscale(0.88) brightness(1.18) contrast(1.05)'; kr.bloom = 0.4;
    add('krater', 0, 3, null, kr);
    const kel = R(80, 'library', 18).ground(0, 79, 16).fill(0, 0, 79, 1, '#')
      .fill(30, 8, 31, 15, '#')                                                                         // Registraturwand (oben frei)
      .fill(27, 14, 29, 14, '=').fill(24, 12, 26, 12, '=').fill(27, 10, 29, 10, '=')                    // Rückweg aus der Kammer
      .prop('keller', { k: 'rail', x0: 32, x1: 61, base: 16 })
      .prop('keller', { k: 'roll', id: 'A', x: 44, h: 6, base: 16, to: 32 })
      .prop('keller', { k: 'roll', id: 'B', x: 50, h: 4, base: 16, to: 34 })
      .prop('keller', { k: 'roll', id: 'C', x: 56, h: 2, base: 16, to: 36 })
      .prop('keller', { k: 'crank', id: 'A', x: 64, y: 14 }).prop('keller', { k: 'crank', id: 'B', x: 66, y: 14 }).prop('keller', { k: 'crank', id: 'C', x: 68, y: 14 })
      .prop('keller', { k: 'socket', x: 2, y: 14 })
      .prop('express', { x: 7, y: 15, dest: 'rohrpost', need: 'mini' })                                // Rohrpost-Express ins Rohrpostamt (nach dem Reißwolf)
      .prop('pz', { k: 'sign', x: 72, y: 12, title: 'kellerSignT', key: 'kellerSign', col: '#2c3430', reach: 3 })
      .mini('reiss', 1, 29, 1, 12)
      .enemy('ordner', 75, 15).enemy('ordner', 40, 15, { col: 1 }).enemy('flieger', 58, 6).enemy('ghost', 70, 8)
      .candle(78, 13, 'H').candle(71, 13).candle(62, 9, '$').candle(38, 5).candle(22, 13, 'H').candle(9, 13)
      .chest(76, 15, 'big')
      .music('amt').label('AKTENKELLER').start(78, 15).done();
    kel.mapH = 1; // auf der Karte eine Zellenreihe (sonst ragt er in die Zelle der Kantine darüber)
    add('aktenkeller', 0, 3, null, kel);
    LINKS.push(
      [['side', 'heldenamt'], { e: 'L', y: 17 }, ['side', 'paternoster'], { e: 'R', y: 9 }, { mini: ['side', 'heldenamt'] }], // Bosskammer (hinten links, erst nach dem Amtsschimmel) → Paternoster EG
      [['side', 'paternoster'], { e: 'L', y: 21 }, ['side', 'kantine'], { e: 'R', y: 17 }, {}],                               // 1. UG links → Kantine
      [['side', 'paternoster'], { e: 'R', y: 45 }, ['side', 'registratur'], { e: 'L', y: 29 }, {}],                           // 3. UG rechts → Registratur
      [['side', 'paternoster'], { e: 'L', y: 33 }, ['side', 'aktenkeller'], { e: 'R', y: 15 }, {}],                           // 2. UG links → Aktenkeller
      [['side', 'registratur'], { e: 'R', y: 29 }, ['side', 'hauptpost'], { e: 'L', y: 19 }, {}],                             // Registratur rechts → Hauptpoststelle
      [['side', 'hauptpost'], { e: 'R', y: 19 }, ['side', 'chefetage'], { e: 'L', y: 19 }, { laufzettel: 1 }],                // Frankierstelle rechts → Chefetage (Laufzettel)
      [['side', 'chefetage'], { e: 'T', x: 2 }, ['side', 'planetarium'], { e: 'B', x: 2 }, { mini: ['side', 'chefetage'] }],   // Luke im Vorzimmer → Sternwarte (nach dem Schreibtischtäter)
      [['side', 'planetarium'], { e: 'R', y: 7 }, ['side', 'sternkuppel'], { e: 'L', y: 21 }, {}],                            // Balkon → Sternkuppel
      [['side', 'mondmeer'], { e: 'R', y: 25 }, ['side', 'krater'], { e: 'L', y: 16 }, {}],                                   // Mondmeer → Krater
    );
  }
  if (on && Levels.room) { buildSide(); edgeHatch(); }
  for (const [id, A, pa, B, pb] of BOLTS) LINKS.push([A, pa, B, pb, { bolt: id, back: { bolt: id, far: true } }]); // zuletzt: keine Klappe bestimmt die Lage eines Raums
  // Gefahrenstufe je Region: tiefer im Schloss mehr Lebensenergie, Schaden und EXP der Gegner
  const TIER = { arrival: 1, 0: 1, 1: 2, 2: 3, sun: 4, expo: 5, 3: 6 };
  const tierOf = (s, r) => { const d = S()[s].rooms[r]; return ((d && d.tier) || TIER[S()[s].id] || 1) + 2 * (flag.ngp || 0); }; // Neues Spiel+: je Runde zwei Stufen mehr

  // Zellen, die für den Erkundungsgrad zählen: dort kann man stehen (Luft über Boden, Treppen) oder etwas finden –
  // reine Himmelszellen über Schiff und Abgründen zählen nicht, damit 100 % erreichbar bleiben
  function countable(def) {
    const { cw, ch } = dims(def), out = new Uint8Array(cw * ch), g = def.grid;
    const mark = (x, y) => { out[cellY(y, ch) * cw + cellX(x, cw, def)] = 1; };
    for (let y = 0; y < def.h - 1; y++) for (let x = 0; x < def.w; x++) {
      const c = g[y][x];
      if (c === '/' || c === '\\' || (!SOLID.includes(c) && SOLID.includes(g[y + 1][x]))) mark(x, y);
    }
    def.ents.forEach(e => { if (STAND.includes(e.type)) mark(e.x, e.y); });
    return out;
  }

  // Zelle, in der der Held den Raum verlässt, und die Richtung, in der der nächste Raum anschließt
  function exitCell(def) {
    const { cw, ch } = dims(def), ex = def.exit;
    if (!ex) return { x: cw - 1, y: cellY(def.start.y, ch), dir: 'right' };
    const col = Math.min(ex.x1, ex.x0 + 1), stand = clamp(floorRow(def, col, ex.y0) - 1, ex.y0, ex.y1);
    return { x: cellX(col, cw, def), y: cellY(stand, ch), dir: ex.x1 >= def.w - 1 || ex.y1 > def.h / 3 ? 'right' : 'up' };
  }

  // Anordnung einer Region: jeder Raum schließt mit seiner Startzelle an die Ausgangszelle des vorigen an
  // (rechts daneben oder darüber); überlappt er, rückt er weiter in dieselbe Richtung
  const lay = {};
  function layout(s) {
    if (lay[s]) return lay[s];
    const out = [], used = new Set();
    const fits = (gx, gy, cw, ch) => {
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (used.has((gx + x) + ',' + (gy + y))) return false;
      return true;
    };
    S()[s].rooms.forEach((def, i) => {
      const { cw, ch } = dims(def), sc = { x: cellX(def.start.x, cw, def), y: cellY(def.start.y, ch) };
      if (def.offmap) { out.push({ def, s, i, key: roomKey(s, i), gx: NaN, gy: NaN, cw, ch, start: sc, exit: sc, link: null, count: new Uint8Array(cw * ch), marks: [] }); return; } // Kampfplatz im Umland: nicht auf der Karte
      let gx = 0, gy = 0, link = null;
      if (def.side && !def.mapAt) { gx = NaN; gy = NaN; } // Zusatzraum ohne festen Platz: castle() legt ihn an seinen Randausgang
      else if (def.side) { const at = REGION_AT[S()[s].id] || [0, 0]; gx = def.mapAt[0] - at[0]; gy = def.mapAt[1] - at[1]; } // Zusatzraum: fester Platz
      else if (i > 0) {
        const p = out[i - 1], ax = p.gx + p.exit.x, ay = p.gy + p.exit.y, up = p.exit.dir === 'up';
        gx = up ? ax - sc.x : ax + 1 - sc.x; gy = up ? ay - 1 - sc.y : ay - sc.y;
        for (let n = 0; n < 64 && !fits(gx, gy, cw, ch); n++) { if (up) gy--; else gx++; }
        link = { ax, ay, bx: gx + sc.x, by: gy + sc.y, from: p.key, fromCell: p.exit.y * p.cw + p.exit.x, toCell: sc.y * cw + sc.x };
      }
      if (!Number.isNaN(gx)) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) used.add((gx + x) + ',' + (gy + y));
      const marks = [];
      def.ents.forEach(e => { if (e.type === 'statue') marks.push({ x: cellX(e.x, cw, def), y: cellY(e.y, ch), c: '#5cb8f8' }); }); // Engel: blau wie ihr Schein (rot = Speicherkammer)
      if (def.arena) marks.push({ x: cw - 1, y: cellY(def.start.y, ch), boss: true });
      if (def.mini) marks.push({ x: cellX((def.mini.x0 + def.mini.x1) / 2, cw, def), y: cellY(def.mini.minRow, ch), boss: true });
      out.push({ def, s, i, key: roomKey(s, i), gx, gy, cw, ch, start: sc, exit: exitCell(def), link, count: countable(def), marks });
    });
    return (lay[s] = out);
  }

  // ganzes Schloss: Regionen an ihre Plätze; unbekannte Kapitel (neu in levels.js) unten anhängen
  let castleLay = null;
  function castle() {
    if (castleLay) return castleLay;
    const rooms = [];
    let bottom = 0, extra = 0;
    S().forEach((st, s) => {
      const at = REGION_AT[st.id];
      layout(s).forEach(r => { if (at && !Number.isNaN(r.gy)) bottom = Math.max(bottom, at[1] + r.gy + r.ch); });
    });
    S().forEach((st, s) => {
      const at = REGION_AT[st.id] || [0, bottom + 2 + (extra++) * 4];
      layout(s).forEach(r => { if (!r.def.offmap) rooms.push({ ...r, ax: at[0] + r.gx, ay: at[1] + r.gy }); });
    });
    // Zusatzräume ohne festen Platz: an den Randausgang eines schon gelegten Nachbarn anlegen (Tür an Tür, Zelle an Zelle)
    const free = (r) => Number.isNaN(r.ax), find = (a) => a && rooms.find(x => x.s === a.s && x.i === a.r);
    for (let pass = 0; pass < 12 && rooms.some(free); pass++) for (const [A, pa, B, pb] of LINKS) {
      const ra = find(ref(A)), rb = find(ref(B));
      if (!ra || !rb) continue;
      for (const [p, pp, q, qp] of [[ra, pa, rb, pb], [rb, pb, ra, pa]]) {
        if (free(p) || !free(q) || pp === 'exit') continue;
        const d = edgeDir(p.def, pp), dq = edgeDir(q.def, qp); if (!d || !dq) continue; // nur Rand an Rand legt die Lage fest
        const pc = placeCell(p, pp), qc = placeCell(q, qp);
        q.ax = p.ax + pc.x + d[0] - qc.x; q.ay = p.ay + pc.y + d[1] - qc.y;
      }
    }
    for (const r of rooms) if (free(r)) { console.warn('[NACHTMAHR] Schlosskarte: ' + r.key + ' ohne Randverbindung zu einem gelegten Raum'); r.ax = 0; r.ay = bottom + 2 + (extra++) * 4; }
    const used = new Map(); // Überlappung melden (z. B. wenn ein Raum größer wurde) – die Karte zeichnet trotzdem
    for (const r of rooms) for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) {
      const k = (r.ax + x) + ',' + (r.ay + y);
      if (used.has(k)) console.warn('[NACHTMAHR] Schlosskarte: ' + r.key + ' überlappt ' + used.get(k));
      used.set(k, r.key);
    }
    return (castleLay = rooms);
  }
  const roomAt = (s, r) => castle().find(x => x.s === s && x.i === r);

  // ---------------- Schlossteile: das Vorspiel, die sechs Akte des Hauptwegs und der Westflügel ----------------
  // 0 Ankunft, 1–6 Burghof bis Thron (je Region ein Akt), 7 der Westflügel: Hotel, Bahnhof, Behörde, Sternwarte und Umland – lauter
  // Nebenwege. Auf der Karte hat jeder Teil seine Farbe, der Hauptweg kräftig, Nebenräume dunkler; beim Wechsel steht der Name im Bild.
  const WEST = new Set('hotelaufzug hotel zimmer13 bahnhof schuppen automatenwerk versuchsstrecke passage fundbuero rohrpost heldenamt paternoster kantine aktenkeller registratur hauptpost chefetage planetarium sternkuppel mondmeer krater'.split(' '));
  const WING_OF = { arrival: 0, 0: 1, 1: 2, 2: 3, sun: 4, expo: 5, 3: 6 }, WEST_W = 7;
  const WING = [ // Farben auf der Karte: [Hauptweg, Nebenraum, Raum des Helden, nur auf dem Plan]
    ['#5c648c', '#3a4060', '#98a2d0', '#1c2034'], ['#2450c8', '#1a2e74', '#6c94fc', '#121c40'], ['#128892', '#0c5058', '#34c8d8', '#0a2a30'], ['#7c3ec4', '#482874', '#b880fc', '#261640'],
    ['#b4861c', '#6a5214', '#f4c858', '#362a0e'], ['#2c8e3e', '#1c5628', '#60d474', '#102c18'], ['#b0243c', '#6c1828', '#f46480', '#380f1a'], ['#70543f', '#70543f', '#c09c80', '#2a1f18'],
  ];
  const wingOf = (s, r) => { const st = S()[s], d = st && st.rooms[r]; return d && d.side && (d.offmap || WEST.has(d.side)) ? WEST_W : st ? WING_OF[st.id] ?? 0 : 0; };
  const wingName = (w) => { const st = w !== WEST_W && S().find(x => WING_OF[x.id] === w); return st ? tr(st.nameKey) : tr('wingWest'); };
  const actName = (w) => (w === 0 ? tr('actPrologue') : w === WEST_W ? tr('actWest') : tr('actNo', I18N.cjk ? '一二三四五六'[w - 1] : ['I', 'II', 'III', 'IV', 'V', 'VI'][w - 1]));
  let wingNow; // Schlossteil, in dem der Held zuletzt war
  const wingShown = new Set(); // in dieser Sitzung schon groß angesagt
  function wingEnter(s, r) { // Teil gewechselt: beim ersten Mal groß, später als kleine Zeile oben rechts
    const w = wingOf(s, r), was = wingNow;
    wingNow = w;
    if (was === w || inPrologue()) { wingShown.add(w); return; }
    Game.areaTitle(w, !wingShown.has(w)); wingShown.add(w);
  }
  function wingPercent(w) { // Erkundungsgrad eines Schlossteils
    let a = 0, n = 0;
    for (const r of castle()) if (wingOf(r.s, r.i) === w) { const set = seen[r.key]; r.count.forEach((c, i) => { if (c) { n++; if (set && set.has(i)) a++; } }); }
    return pct(a, n);
  }

  // Kartenzelle einer Türstelle (für Türmarken und Verbindungen auf der Karte)
  function placeCell(rm, place) {
    if (place === 'start') return rm.start;
    if (place === 'exit') return rm.exit;
    if (place === 'right') return { x: rm.cw - 1, y: cellY(rm.def.start.y, rm.ch) };
    if (isEdge(place)) return place.e === 'L' ? { x: 0, y: cellY(place.y, rm.ch) } : place.e === 'R' ? { x: rm.cw - 1, y: cellY(place.y, rm.ch) }
      : { x: cellX(place.x, rm.cw, rm.def), y: place.e === 'T' ? 0 : rm.ch - 1 };
    return { x: cellX(place.x, rm.cw, rm.def), y: cellY(place.y, rm.ch) };
  }

  // ---------------- Türen ----------------
  // alle Türen eines Raums: { place, to: { s, r, place }, gate }
  const doorCache = {};
  function doorsOf(s, r) {
    const k = s + ':' + r;
    if (doorCache[k]) return doorCache[k];
    const rooms = S()[s].rooms, out = [];
    if (r > 0 && !rooms[r].side && !oneWay(rooms[r - 1])) out.push({ place: 'start', to: { s, r: r - 1, place: 'exit' } }); // zurück in den vorigen Raum
    for (const [A, pa, B, pb, g] of LINKS) {
      const a = ref(A), b = ref(B);
      if (!a || !b) continue;
      if (same(a, s, r) && pa !== 'exit') out.push({ place: pa, to: { s: b.s, r: b.r, place: pb }, gate: g });
      if (same(b, s, r) && !g.oneway && pb !== 'exit') out.push({ place: pb, to: { s: a.s, r: a.r, place: pa }, gate: g.back });
    }
    return (doorCache[k] = out);
  }
  // wohin führt der Ausgang des aktuellen Raums? (null = wie im Arcade-Modus)
  function forward() { return forwardOf(W.stage, W.roomIdx); }
  function forwardOf(s, r) { // dasselbe für einen beliebigen Raum (Wegweiser-Suche)
    if (r + 1 < S()[s].rooms.length && !S()[s].rooms[r + 1].side) return { s, r: r + 1, place: 'start' };
    for (const [A, pa, B, pb] of LINKS) { const a = ref(A), b = ref(B); if (a && b && same(a, s, r) && pa === 'exit') return { s: b.s, r: b.r, place: pb }; }
    return null;
  }
  const sealRooms = () => { const out = []; S().forEach((st, s) => { if (s < S().length - 1) st.rooms.forEach((d, r) => { if (d.arena) out.push(roomKey(s, r)); }); }); return out; };
  const seals = () => sealRooms().filter(k => boss[k]).length;
  function gateOpen(d) { return gateOk(d.gate, W.stage, W.roomIdx); }
  // Laufzettel (Behördentrakt): fünf Stempel – Amtsschimmel, Kantine, Reißwolf, Rohrpost-Express, Frankiermaschine. Vollständig
  // gestempelt öffnet er die Tür zur Chefetage (rechts an der Frankierstelle); jeder neue Stempel wird kurz eingeblendet
  const LAUF = [() => !!best.Amtsschimmel, () => !!flag.ate, () => !!best.Reisswolf, () => !!flag.express_done, () => !!best.Frankiermaschine];
  const lauf = () => LAUF.filter(f => f()).length;
  // Wintergarten: Dornenranken versperren ihn, bis der Sonnenwächter besiegt ist – so bleibt der Hauptweg in seiner Reihenfolge
  // (Akt I bis VI). Wer schon einmal drin war (alter Spielstand), findet sie offen.
  const vinesOpen = () => { const a = ref(['sun', -1]), e = ref(['expo', 0]); return !!((a && boss[roomKey(a.s, a.r)]) || (e && seen[roomKey(e.s, e.r)] && seen[roomKey(e.s, e.r)].size)); };
  function gateOk(g, s, r) { // Bedingung g einer Tür im Raum (s, r) erfüllt? (boss: der Boss dieses Raums)
    if (!g) return true;
    if (g.bolt) return !!flag['bolt_' + g.bolt];      // Abkürzung: einmal entriegelt, für immer offen
    if (g.boss && !boss[roomKey(s, r)]) return false;
    if (g.vines && !vinesOpen()) return false;
    if (g.seals) return seals() >= sealRooms().length;
    if (g.crack) return !!crack[g.crack];
    if (g.beat) { const a = ref(g.beat); return !!(a && boss[roomKey(a.s, a.r)]); }
    if (g.mini) { const a = ref(g.mini); return !!(a && mini[roomKey(a.s, a.r)]); } // Zwischengegner besiegt (Amtsschimmel → Behördentrakt)
    if (g.item) return !!inv[g.item];
    if (g.laufzettel) return lauf() >= LAUF.length;   // Chefetage: Laufzettel vollständig
    if (g.relics) return g.relics.every(k => rel(k)); // Relikte nötig (Eisrutsche: ohne Dash und Enterhaken säße man fest)
    return true;
  }
  // Randausgänge mit Lage (für eine stimmige Karte: Räume grenzen dort aneinander, wo man hinübergeht):
  // { e: 'L' | 'R', y } – Ausgang am linken/rechten Rand, y = Standreihe (Boden in y + 1);
  // { e: 'T' | 'B', x } – Schacht oben/unten, x = linke von zwei offenen Spalten. 'start'/'right' sind die alten Randausgänge.
  const isEdge = (pl) => !!(pl && typeof pl === 'object' && pl.e);
  function edgeRow(def, place) { // Standreihe eines Seitenausgangs
    if (isEdge(place)) return place.y;
    if (place === 'right') return floorRow(def, def.w - 2, def.start.y - 2) - 1;
    return def.start.y;
  }
  function edgeDir(def, place) { // Richtung, in der der Nachbarraum auf der Karte liegt (null: ↑-Tür, keine feste Lage)
    const k = kindOf(def, place);
    return k === 'edgeR' ? [1, 0] : k === 'edgeL' || k === 'gateL' ? [-1, 0] : k === 'edgeT' ? [0, -1] : k === 'edgeB' ? [0, 1] : null;
  }
  function holeSpot(def, x) { // aus dem Schacht unten heraufgekommen: neben der Öffnung auf dem untersten festen Boden stehen
    for (const dx of [2, -1, 3, -2, 4, -3, 5, -4]) { // (von unten gesucht: über einer Landestelle im Schacht kann massive Wand liegen)
      const col = x + dx; if (col < 1 || col > def.w - 2) continue;
      for (let y = def.h - 2; y >= 1; y--) if (SOLID.includes(def.grid[y + 1][col]) && !SOLID.includes(def.grid[y][col]) && !SOLID.includes(def.grid[y - 1][col])) return { cx: col * T + 8, feet: (y + 1) * T, face: dx > 0 ? 1 : -1 };
    }
    return { cx: (x + 1) * T, feet: (def.h - 1) * T, face: 1 };
  }
  // Art einer Tür: Rand (links/rechts durchgehen, oben/unten durch einen Schacht) oder Torhaus am Turm (gateL: nach links hineinlaufen).
  // 'up' (↑ davor drücken) kommt im Schloss nicht mehr vor – selfCheck meldet solche Türen
  function kindOf(def, place) {
    if (isEdge(place)) return 'edge' + place.e;
    if (place === 'right') return 'edgeR';
    if (place === 'start') return def.wrap ? 'gateL' : def.start.x <= 3 ? 'edgeL' : 'up';
    return 'up';
  }
  function edgeSpot(def, place) { // Seitenausgang: Mitte (px) und Standhöhe (Füße, px) knapp innerhalb des Rands (rissiges Gestein)
    return { cx: kindOf(def, place) === 'edgeL' ? 14 : def.w * T - 14, feet: (edgeRow(def, place) + 1) * T };
  }
  function upSpot(def, place) { // ↑-Tür: Mitte (px) und Standhöhe (Füße, px)
    const p = place === 'start' ? def.start : place;
    return { cx: p.x * T + (place === 'start' ? 8 : 16), feet: (p.y + 1) * T };
  }

  // Tür in der Welt: Torbogen mit Goldrahmen (Siegeltor: violett mit den Siegeln); am Rand nur ein Pfeil, wenn der Held nah ist
  // Rundbogen aus Pixelzeilen: Halbkreis oben (Radius r), darunter gerade Wangen bis zum Boden
  function arch(ctx, cx, top, r, bottom, col) {
    ctx.fillStyle = col;
    for (let y = 0; y < r; y++) { const h = Math.round(Math.sqrt(r * r - (r - y - 0.5) * (r - y - 0.5))); ctx.fillRect(cx - h, top + y, h * 2, 1); }
    ctx.fillRect(cx - r, top + r, r * 2, bottom - top - r);
  }
  // Winkelpfeil nach oben (dir -1) oder unten (dir 1) für Schächte, 13×7, mit dunkler Kante
  const CHEV = new Map(); // Pfeile als fertige Bildchen (jeder kostete sonst 26–33 Zeichenbefehle je Bild)
  function chevPic(key, w, h, paint) { let c = CHEV.get(key); if (!c) { c = Sprites.canvas(w, h); paint(c.getContext('2d')); CHEV.set(key, c); } return c; }
  function vchevron(ctx, cx, y, dir) {
    const c = chevPic('v' + dir, 16, 24, (g) => {
      for (const [col, o] of [['#1c1008', 1], ['#f8b800', 0]]) {
        g.fillStyle = col;
        for (let k = 0; k < 13; k++) { const d = 6 - Math.abs(k - 6); g.fillRect(1 + k + o, 12 + dir * d + o - (dir < 0 ? 2 : 0), 1, 3); }
      }
    });
    ctx.drawImage(c, Math.round(cx) - 7, Math.round(y) - 12);
  }
  // Turmtür über der Treppe im Burghof (Schacht oben, door 'gate'): Mauerblock aus den Kacheln des Raums mit dunklem Rundbogen
  // und Fackelschein, darunter die Steinplatte des Absatzes – vor dem Torturm gezeichnet, der die Kacheln sonst verdeckt
  function gateHatch(d, ctx, x, y) {
    const cx = Math.round(x + d.w / 2), bot = y + (d.d.place.y + 1) * T, t = d.t;
    const pc = doorBlock(ctx, cx, bot, 3, 3);
    arch(ctx, cx, bot - 42, 13, bot, pc.deep); arch(ctx, cx, bot - 41, 12, bot, pc.light); arch(ctx, cx, bot - 40, 11, bot, '#07050c');
    ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 0.06); arch(ctx, cx, bot - 30, 8, bot, '#c87830'); ctx.globalAlpha = 1; // Fackelschein von drinnen
    ctx.fillStyle = pc.joint; ctx.fillRect(cx - 26, bot, 52, 6); ctx.fillStyle = pc.mid; ctx.fillRect(cx - 26, bot, 52, 4); // Absatz
    ctx.fillStyle = pc.light; ctx.fillRect(cx - 26, bot, 52, 1);
  }
  // Siegelschacht in der Decke: steinerne Wangen, darunter das Siegelgitter mit den fünf Siegeln (besiegte Bosse rot);
  // offen schwingt es zu beiden Seiten auf und violettes Licht fällt herab. x, y: linke obere Ecke der Tür (Bildpunkte)
  function sealHatch(d, ctx, x, y, open) {
    const cx = Math.round(x + d.w / 2), n = sealRooms().length, h = seals(), t = d.t, gy = y + 24;
    ctx.fillStyle = '#2c1840'; ctx.fillRect(cx - 21, y, 5, gy - y + 4); ctx.fillRect(cx + 16, y, 5, gy - y + 4); // Wangen
    ctx.fillStyle = '#9c74c8'; ctx.fillRect(cx - 17, y, 1, gy - y + 4); ctx.fillRect(cx + 16, y, 1, gy - y + 4);
    if (open) {
      const a = 0.18 + 0.07 * Math.sin(t * 0.06);
      for (let k = 0; k < 4; k++) { ctx.globalAlpha = a * (4 - k) / 4; ctx.fillStyle = '#9c4cfc'; ctx.fillRect(cx - 15 + k * 2, y, 30 - k * 4, gy - y + 8 + k * 6); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3c3c4c'; ctx.fillRect(cx - 16, gy - 14, 2, 18); ctx.fillRect(cx + 14, gy - 14, 2, 18); // aufgeschwungene Gitterflügel
    } else { // Gitter mit violettem Schimmer der Runen
      ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 0.05); ctx.fillStyle = '#7c3cdc'; ctx.fillRect(cx - 16, y, 32, gy - y); ctx.globalAlpha = 1;
      ctx.fillStyle = '#5c5c74'; for (let i = -14; i < 15; i += 5) ctx.fillRect(cx + i, y, 2, gy - y);
      ctx.fillRect(cx - 16, gy - 2, 32, 4); ctx.fillRect(cx - 16, y + 10, 32, 2);
      ctx.fillStyle = '#b0b0c8'; for (let i = -14; i < 15; i += 5) { ctx.fillRect(cx + i, y, 1, gy - y); ctx.fillRect(cx + i, gy - 2, 1, 1); }
    }
    ctx.fillStyle = '#3c1c64'; ctx.fillRect(cx - n * 3 - 3, gy + 2, n * 6 + 5, 8); // Siegelleiste unter dem Gitter
    ctx.fillStyle = '#b070fc'; ctx.fillRect(cx - n * 3 - 3, gy + 2, n * 6 + 5, 1);
    for (let i = 0; i < n; i++) { const sx = cx - n * 3 + i * 6; ctx.fillStyle = '#1c0c2c'; ctx.fillRect(sx - 1, gy + 3, 6, 6); ctx.fillStyle = i < h ? '#fc3c3c' : '#4c3c5c'; ctx.fillRect(sx, gy + 4, 4, 4); }
  }
  // Winkelpfeil (7×13, drei Pixel stark, mit dunkler Kante) für Seitenausgänge; dir = 1 nach rechts, -1 nach links
  function chevron(ctx, x, y, dir) {
    const c = chevPic('h' + dir, 24, 16, (g) => {
      for (const [col, o] of [['#1c1008', 1], ['#f8b800', 0]]) {
        g.fillStyle = col;
        for (let k = 0; k < 13; k++) { const d = 6 - Math.abs(k - 6); g.fillRect(12 + dir * d + o - (dir < 0 ? 2 : 0), 1 + k + o, 3, 1); }
      }
      g.fillStyle = '#fce0a8'; for (let k = 3; k < 10; k++) { const d = 6 - Math.abs(k - 6); g.fillRect(12 + dir * d + (dir < 0 ? -2 : 2), 1 + k, 1, 1); } // Lichtkante
    });
    ctx.drawImage(c, Math.round(x) - 12, Math.round(y) - 1);
  }
  // Abkürzung: Ablauf des Öffnens in Bildern (Hebel kippt, Ketten rasseln, Flügel schwingen)
  const BOLT_SLIDE = 16, BOLT_SWING = 26, BOLT_END = 60, HATCH_DROP = 46;
  let boltBusy = 0, boltFarN = 0; // boltBusy: bis zu diesem Bild läuft das Öffnen, die Klappe nimmt noch niemanden an
  const boltsOpen = () => BOLTS.filter(b => flag['bolt_' + b[0]]).length;
  const isHatch = (d) => !!(d.place && d.place.door === 'bolt');
  const GATE_W = 48; // Torhaus: Breite des Bildes, der Held betritt es von rechts
  function hatchRows(def, pl) { // Kachelreihen der Klappe: Luke = Decke (mindestens eine Reihe), Falltür = Boden bis unten
    if (pl.e === 'T') { let n = 0; while (n < 4 && SOLID.includes(def.grid[n][pl.x])) n++; return [0, Math.max(0, n - 1)]; }
    let y = def.h - 1; while (y > 1 && SOLID.includes(def.grid[y - 1][pl.x])) y--;
    return [y, def.h - 1];
  }
  function hatchSet(d, open) { // Kacheln freigeben oder schließen (Luke: unsichtbar fest, das Bild zeigt die Klappe)
    const def = S()[W.stage].rooms[W.roomIdx], pl = d.place, [y0, y1] = hatchRows(def, pl);
    for (let y = y0; y <= y1; y++) for (let k = 0; k < 2; k++) W.room.grid[y][pl.x + k] = open ? '.' : pl.e === 'T' ? 'G' : def.grid[y][pl.x + k];
  }
  function openBolt(d) {
    const id = d.gate.bolt;
    if (flag['bolt_' + id]) return;
    flag['bolt_' + id] = 1; save();
    const e = W.ents.find(o => o instanceof CastleDoor && o.d === d);
    if (e) e.boltT = 1;
    boltBusy = W.frame + BOLT_END;
    Audio8.sfx('latch'); Input.rumble(0.3, 0.2, 100);
    Game.note('boltOpen', boltsOpen(), BOLTS.length, tr('boltSay_' + id));
  }
  class BoltLever extends Ent { // Hebel der Klappe: ein Peitschenhieb legt ihn um
    constructor(d, def) {
      const pl = d.place, row = pl.e === 'T' ? pl.lrow + 1 : hatchRows(def, pl)[0];
      super(pl.lever * T - 10, row * T - 28, 20, 28);
      this.d = d; this.done = !!flag['bolt_' + d.gate.bolt]; this.n = this.done ? 12 : 0; this.kind = this.done ? 'prop' : 'candle';
    }
    update() { this.t++; if (!this.done && flag['bolt_' + this.d.gate.bolt]) { this.done = true; this.kind = 'prop'; } if (this.done && this.n < 12) this.n++; }
    hit() { if (!this.done) { this.done = true; this.kind = 'prop'; Audio8.sfx('stamp', this.cx); openBolt(this.d); } }
    lightUp(L, cx, cy) { if (!this.done) L.push({ x: this.cx - 8 - cx, y: this.y + 6 - cy, r: 20 + Math.sin(this.t * 0.07) * 2, c: [252, 214, 160], a: 0.26 }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y + this.h - W.cam.y), p = W.player;
      Riegel.lever(ctx, x, y, this.n / 12, this.t, !this.done);
      if (!this.done && Math.abs(p.cx - this.cx) < 46 && Math.abs(p.feet - this.y - this.h) < 20) Font.draw(ctx, tr('boltHint'), x, y - 44 + Math.round(Math.sin(this.t * 0.12) * 2), '#fce0a8', { align: 'center', shadow: '#000' });
    }
  }
  function drawHatch(d, ctx) { // Klappe in Decke oder Boden; die Winkelpfeile zeichnet CastleDoor
    const cx = Math.round(d.x - W.cam.x) + 20, ey = Math.round(d.edge - W.cam.y), p = W.player, g = d.d.gate, open = gateOpen(d.d), n = d.boltT, up = d.k === 'edgeT';
    const anim = open && n > 0 && n < BOLT_END, ease = (v) => v * v * (3 - 2 * v), jig = d.rattle > 0 ? ((d.rattle >> 1) & 1 ? 1 : -1) : 0;
    const o = { t: d.t, far: !open && !!g.far, shine: !open && !g.far, depth: (d.rows[1] - d.rows[0] + 1) * T, k: 0 };
    if (up) { o.k = !open ? 0 : anim ? ease(clamp((n - BOLT_SWING) / (BOLT_END - BOLT_SWING), 0, 1)) : 1; Riegel.ceil(ctx, cx + jig, ey, o); }
    else {
      o.k = d.drop > 0 ? ease(clamp(Math.min((HATCH_DROP - d.drop) / 7, d.drop / 9), 0, 1)) : 0; Riegel.floor(ctx, cx + jig, ey + (anim && n > BOLT_SWING && n < BOLT_END - 14 ? (n >> 1) & 1 : 0), o);
      const near = Math.abs(p.cx - d.cx) < 18 && Math.abs(p.feet - d.edge) < 6 && !anim && !d.drop;
      if (near && (open || !g.far)) Font.draw(ctx, '↓', cx, ey - 46 + Math.round(Math.sin(d.t * 0.12) * 2), open ? '#fcfcfc' : '#fce0a8', { align: 'center', shadow: '#000' }); // was der Hebel tut, steht am Hebel
      if (near && d.dn > 0) { ctx.fillStyle = '#1c1008'; ctx.fillRect(cx - 9, ey - 34, 18, 3); ctx.fillStyle = '#f8b800'; ctx.fillRect(cx - 8, ey - 33, Math.round(16 * Math.min(1, d.dn / 13)), 1); } // ↓ gedrückt: Balken füllt sich
    }
  }
  class CastleDoor extends Ent {
    constructor(d, def) {
      const seal = !!(d.place && d.place.door === 'seal'), bolt = !!(d.place && d.place.door === 'bolt');
      super(0, 0, seal || bolt ? 40 : 32, seal ? 52 : bolt ? 30 : 44); this.kind = 'prop'; this.d = d; this.k = kindOf(def, d.place); this.seal = seal; this.bolt = bolt; this.boltT = 0; this.rattle = 0; this.dn = 0; this.drop = 0; this.bumpT = 0;
      this.vines = !!(d.gate && d.gate.vines); this.vt = 0; this.vk = this.vines && vinesOpen() && flag.vines ? 1 : 0; // Dornenranken (0 zu … 1 offen)
      if (bolt) { // Klappe: edge = Unterkante der Decke bzw. Bodenlinie
        this.rows = hatchRows(def, d.place); this.x = (d.place.x + 1) * T - 20; this.edge = this.k === 'edgeT' ? (this.rows[1] + 1) * T : this.rows[0] * T; this.y = this.k === 'edgeT' ? this.edge - 10 : this.edge - 12; return;
      }
      if (this.k === 'up') { const u = upSpot(def, d.place); this.x = u.cx - this.w / 2; this.y = u.feet - this.h; }
      else if (this.k === 'gateL') { this.w = GATE_W; this.h = 64; this.x = -32; this.y = (edgeRow(def, d.place) + 1) * T - this.h; } // Torhaus am Turm (dreht sich mit)
      else if (this.k === 'edgeR') { this.x = def.w * T - this.w; this.y = (edgeRow(def, d.place) + 1) * T - this.h; }
      else if (this.k === 'edgeT' || this.k === 'edgeB') { this.x = (d.place.x + 1) * T - this.w / 2; this.y = this.k === 'edgeT' ? 0 : def.h * T - this.h; } // Schacht oben/unten
      else { this.x = 0; this.y = (edgeRow(def, d.place) + 1) * T - this.h; this.noWrap = true; }
    }
    update() {
      this.t++;
      if (this.rattle > 0) this.rattle--;
      if (this.vines) this.vineTick();
      if (this.bolt) this.hatchTick();
      if (this.boltT > 0 && this.boltT < BOLT_END) { // Abkürzung geht auf: der Riegel fällt, dann schwingen die Flügel
        const n = ++this.boltT;
        if (n === BOLT_SLIDE) { Audio8.sfx('stamp', this.cx); this.rattle = 10; W.shake = Math.max(W.shake, 3); Input.rumble(0.4, 0.3, 120); }
        if (n === BOLT_SWING) { Audio8.sfx('creak', this.cx); Audio8.sfx('crumble', this.cx); for (let i = 0; i < 16; i++) W.spawn(new Particle(this.x + rnd(2, this.w - 2), this.y + rnd(0, 8), rnd(-0.4, 0.4), rnd(0.2, 1.1), i % 3 ? '#a89478' : '#6c5c48', 44, 1, 0.05)); }
        if (n === BOLT_END) { if (this.k === 'edgeT') hatchSet(this.d, true); Audio8.sfx('bigItem'); for (let i = 0; i < 18; i++) W.spawn(new Particle(this.cx + rnd(-13, 13), this.y + rnd(8, this.h), rnd(-0.5, 0.5), rnd(-1.3, -0.3), i % 2 ? '#fce0a8' : '#f8b800', 42, 1, 0)); }
      }
    }
    vineTick() { // Dornenranken: ist die Sonne befreit, weichen sie, sobald der Held sich nähert (einmal)
      const p = W.player, edge = this.k === 'edgeL' ? this.x : this.x + this.w, bot = this.y + this.h;
      if (this.vk >= 1 || !vinesOpen()) return;
      if (flag.vines) { this.vk = 1; return; }
      if (!this.vt && (W.arenaOn || Math.abs(p.cx - edge) > 13 * T)) return;
      if (!this.vt++) { Audio8.sfx('holy', this.cx); Game.note('castleVinesGo'); Input.rumble(0.3, 0.2, 500); }
      if (this.vt > 26) this.vk = Math.min(1, (this.vt - 26) / 96);
      if (this.vt === 30 || this.vt === 62) Audio8.sfx('crumble', this.cx);
      const dir = this.k === 'edgeL' ? 1 : -1;
      if (this.vt % 3 === 0) W.spawn(new Particle(edge + dir * rnd(4, 70), bot - rnd(4, 160), rnd(-0.5, 0.5), rnd(0.1, 0.7), this.vt % 2 ? '#b01838' : '#3c7438', 70, 1, 0.01)); // Blütenblätter und Laub
      if (this.vt % 2 === 0) W.spawn(new Particle(edge + dir * rnd(0, 60), bot - rnd(60, 170), dir * rnd(-0.2, 0.3), rnd(0.3, 0.9), '#fce8a0', 50, 1, 0)); // Goldstaub im Sonnenstrahl
      if (this.vk >= 1) { flag.vines = 1; save(); Audio8.sfx('bigItem'); for (let i = 0; i < 26; i++) W.spawn(new Particle(edge + dir * rnd(2, 74), bot - rnd(10, 160), rnd(-0.7, 0.7), rnd(-0.6, 0.4), i % 3 ? '#e04060' : '#fce890', 70, 1, 0.015)); }
    }
    locked() { // Gegenseite: rüttelt, bleibt zu
      if (lockT) return; lockT = 90; Game.note('boltFar' + (boltFarN++ % 3)); Audio8.sfx('wall'); this.rattle = 14;
    }
    hatchTick() { // Luke: Kopfstoß; Falltür: ↓ halten – verriegelt öffnet sie sich (Hebelseite), offen klappt sie weg
      const p = W.player, g = this.d.gate, open = gateOpen(this.d), over = Math.abs(p.cx - this.cx) < 16;
      if (this.bumpT > 0) this.bumpT--;
      if (this.drop > 0) { // Flügel hängen, der Held rutscht zur Mitte und fällt
        if (p.alive && over && p.feet < this.edge + 10) p.x += clamp(this.cx - p.cx, -2, 2);
        if (--this.drop === 0 && p.y < (this.rows[1] + 1) * T && p.feet > this.edge + 1 && over) this.drop = 1; // steckt noch darin
        if (!this.drop) { hatchSet(this.d, false); Audio8.sfx('wall', this.cx); for (let i = 0; i < 6; i++) W.spawn(new Particle(this.cx + rnd(-16, 16), this.edge, rnd(-0.5, 0.5), rnd(-0.8, -0.2), '#a89478', 26, 1, 0.04)); }
        return;
      }
      if (!p.alive || p.state !== 'normal' || W.frame < boltBusy || W.arenaOn) { this.dn = 0; return; } // im Bosskampf bleibt die Klappe, wie sie ist
      if (this.k === 'edgeT') {
        if (!open && over && !p.onGround && !this.bumpT && Math.abs(p.y - this.edge) < 1.5) { this.bumpT = 40; if (g.far) this.locked(); else openBolt(this.d); }
        return;
      }
      const on = p.onGround && over && Math.abs(p.feet - this.edge) < 3;
      this.dn = on && Input.held.down ? this.dn + 1 : 0;
      if (this.dn !== 13) return;
      this.dn = -40;
      if (!open) { if (g.far) this.locked(); else openBolt(this.d); return; }
      this.drop = HATCH_DROP; hatchSet(this.d, true); Audio8.sfx('creak', this.cx); Audio8.sfx('latch', this.cx); Input.rumble(0.3, 0.2, 90);
      for (let i = 0; i < 10; i++) W.spawn(new Particle(this.cx + rnd(-16, 16), this.edge + rnd(0, 4), rnd(-0.4, 0.4), rnd(0.1, 0.8), i % 2 ? '#a89478' : '#6c5c48', 34, 1, 0.05));
    }
    lightUp(L, cx, cy) {
      if (this.bolt) { // Hebelseite: warmer Schimmer zieht den Blick an; offen fällt Licht durch die Klappe
        const open = gateOpen(this.d);
        if (open ? this.k === 'edgeT' || this.drop > 0 : !this.d.gate.far) L.push({ x: this.cx - cx, y: this.edge - cy, r: open ? 32 : 20 + Math.sin(this.t * 0.06) * 2, c: [252, 214, 160], a: open ? 0.4 : 0.14 });
        return;
      }
      if (this.vines && (this.vk < 1 || this.vt)) { // Ranken: matter Schimmer auf den Knospen, beim Öffnen ein Sonnenstrahl
        const ex = (this.k === 'edgeL' ? this.x + 22 : this.x + this.w - 22) - cx, ey = this.y + this.h - cy, s = this.vt ? Math.sin(Math.min(1, this.vt / 130) * Math.PI) : 0;
        L.push({ x: ex, y: ey - 70, r: 62, c: [200, 120, 130], a: 0.26 * (1 - this.vk) + 0.1 }, { x: ex, y: ey - 130, r: 46, c: [150, 190, 140], a: 0.2 });
        if (s > 0.02) for (let i = 0; i < 4; i++) L.push({ x: ex + (i - 1.5) * 6, y: ey - 150 + i * 46, r: 46, c: [255, 224, 140], a: 0.28 * s });
      }
      if (!gateOpen(this.d)) { if (this.seal && this.k === 'edgeT') L.push({ x: this.cx - cx, y: this.y + 8 - cy, r: 22 + Math.sin(this.t * 0.05) * 3, c: [150, 80, 220], a: 0.3 }); return; } // Siegel glimmen
      if (this.k === 'up') { L.push({ x: this.cx - cx, y: this.y - cy + this.h / 2, r: 30 + Math.sin(this.t * 0.07) * 3, c: this.seal ? [190, 120, 252] : [252, 180, 110], a: 0.45 }); return; }
      if (this.k === 'edgeT' || this.k === 'edgeB') { // Schacht: Licht fällt aus der Öffnung (Siegelschacht violett)
        const p = W.player; if (this.seal || Math.abs(p.cx - this.cx) < 10 * T) L.push({ x: this.cx - cx, y: (this.k === 'edgeT' ? this.y : this.y + this.h) - cy, r: 34, c: this.seal ? [190, 120, 252] : [252, 210, 140], a: 0.35 });
        return;
      }
      if (this.k === 'gateL') { L.push({ x: this.x + 46 - cx, y: this.y + 16 - cy, r: 34 + Math.sin(this.t * 0.07) * 3, c: W.room.theme === 'ice' ? [120, 200, 255] : [255, 190, 110], a: 0.5 }); return; } // Laterne am Torhaus
      const p = W.player; // Seitenausgang: warmer Schein am Rand, sobald der Held in der Nähe ist
      if (Math.abs(p.cx - this.cx) < 12 * T) L.push({ x: (this.k === 'edgeL' ? this.x : this.x + this.w) - cx, y: this.y - cy + this.h / 2, r: 30, c: [252, 210, 140], a: 0.4 });
    }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), p = W.player, open = gateOpen(this.d);
      const near = Math.abs(p.cx - this.cx) < 14 && Math.abs(p.feet - (this.y + this.h)) < 8;
      if (this.k === 'edgeT' || this.k === 'edgeB') { // Schacht: drei Winkelpfeile wandern zur Öffnung (hinauf bzw. hinab), sobald der Held nah ist
        const dist = Math.abs(p.cx - this.cx), dir = this.k === 'edgeT' ? -1 : 1;
        if (this.bolt) { drawHatch(this, ctx); if (this.k === 'edgeB' || Math.abs(p.feet - this.edge) > 8 * T) return; } // Falltür: ↓ statt Pfeilen
        if (this.seal) sealHatch(this, ctx, x, y, open);
        else if (this.d.place.door === 'gate') gateHatch(this, ctx, x, y);
        if (!open || dist > 8 * T) return;
        const a = clamp(1.4 - dist / (6 * T), 0.4, 1), ey = this.bolt ? Math.round(this.edge - W.cam.y) : this.k === 'edgeT' ? y : y + this.h;
        for (let i = 0; i < 3; i++) {
          const ph = ((this.t * 0.5 + i * 9) % 27) / 27;
          ctx.globalAlpha = a * Math.sin(ph * Math.PI);
          vchevron(ctx, Math.round(x + this.w / 2), Math.round(ey - dir * (40 - ph * 26)), dir);
        }
        ctx.globalAlpha = 1;
        return;
      }
      if (this.k === 'gateL') { // Torhaus: davor laufen drei Winkelpfeile hinein
        Riegel.gate(ctx, x + 32, y + this.h, W.room.theme === 'ice', this.t);
        const dist = Math.abs(p.cx - (this.x + 40));
        if (!open || dist > 7 * T || Math.abs(p.feet - (this.y + this.h)) > 4 * T) return;
        const a = clamp(1.4 - dist / (5 * T), 0.4, 1);
        for (let i = 0; i < 3; i++) { const ph = ((this.t * 0.5 + i * 9) % 27) / 27; ctx.globalAlpha = a * Math.sin(ph * Math.PI); chevron(ctx, Math.round(x + 70 - ph * 24), y + this.h - 30, -1); }
        ctx.globalAlpha = 1;
        return;
      }
      if (this.vines) { // Dornenranken am Rand, darüber der Sonnenstrahl, wenn sie weichen
        const L0 = this.k === 'edgeL', ex = L0 ? x : x + this.w, s = this.vt ? Math.sin(Math.min(1, this.vt / 130) * Math.PI) : 0;
        Riegel.vines(ctx, ex, y + this.h + 1, this.vk, L0);
        if (s > 0.02) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 4; i++) { const w = 16 + i * 10, d = L0 ? 1 : -1; ctx.globalAlpha = 0.06 * s; ctx.fillStyle = '#ffe49a'; ctx.beginPath(); ctx.moveTo(ex + d * 96 - w / 2, y + this.h - 176); ctx.lineTo(ex + d * 96 + w / 2, y + this.h - 176); ctx.lineTo(ex + d * 26 + w * 0.9, y + this.h); ctx.lineTo(ex + d * 26 - w * 0.9, y + this.h); ctx.closePath(); ctx.fill(); }
          ctx.restore();
        }
      }
      if (this.k !== 'up') { // Seitenausgang: Lichtschein am Rand und drei Winkelpfeile, die hinauslaufen (hinter dem Boss erst nach dem Sieg)
        const door = this.d.place && this.d.place.door;
        if (door === 'hotel' || door === 'room13') { // Hoteltür / Zimmer 13 am Rand: dieselbe Tür, ein Stück vom Rand abgerückt, ohne ↑
          const o = Object.create(this), out = door === 'hotel' && W.room.theme !== 'hotel';
          o.x = this.x + (this.k === 'edgeL' ? 1 : -1) * (out ? 30 : 8);
          if (door === 'hotel') drawHotelDoor(o, ctx, true); else drawRoomDoor(o, ctx, true);
        }
        const dist = Math.abs(p.cx - this.cx);
        if (!open || dist > 12 * T || Math.abs(p.feet - (this.y + this.h)) > 4 * T) return;
        const dir = this.k === 'edgeL' ? -1 : 1, ex = this.k === 'edgeL' ? x : x + this.w, a = clamp(1.5 - dist / (8 * T), 0.45, 1);
        ctx.globalAlpha = a * (0.2 + 0.08 * Math.sin(this.t * 0.1)); ctx.fillStyle = '#fce0a8';
        for (let k = 0; k < 4; k++) ctx.fillRect(dir > 0 ? ex - 3 - k * 3 : ex + k * 3, y + 6 + k * 2, 3, this.h - 6 - k * 2); // Licht fällt herein
        for (let i = 0; i < 3; i++) {
          const ph = ((this.t * 0.5 + i * 9) % 27) / 27;
          ctx.globalAlpha = a * Math.sin(ph * Math.PI);
          chevron(ctx, Math.round(ex - dir * (36 - ph * 24)), y + this.h - 30, dir);
        }
        ctx.globalAlpha = 1;
        return;
      }
      if (this.d.place && this.d.place.door === 'hotel') { drawHotelDoor(this, ctx); return; } // Hoteltür
      if (this.d.place && this.d.place.door === 'room13') { drawRoomDoor(this, ctx); return; } // Zimmer 13
      // Torbogen aus Stein wie die Speicherkammer: Quaderring, Schlussstein, dunkler Gang mit Fackelschein; verschlossen: Fallgitter
      const cx = x + this.w / 2, bot = y + this.h, r = this.w / 2 - 4, t = this.t, room = W.room;
      // Mauerblock aus den Kacheln des Raums (3D wie die Levelblöcke), darin der Bogen in den Steinfarben des Raums
      const pw = this.seal ? 4 : 3, ph = this.seal ? 5 : 4, px0 = cx - pw * 8;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, bot, pw * 8 + 6, 4, 0, 0, Math.PI * 2); ctx.fill(); // Schatten am Boden
      const pc = Tiles.drawPortal(ctx, room, px0, bot - ph * 16, pw, ph, room.wrap || room.theme === 'glass' || room.mtower);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(px0, bot - ph * 16, pw * 16, ph * 16); // Block etwas zurücknehmen, die Tür bleibt der Blickfang
      arch(ctx, cx, y + 2, r + 5, bot, pc.deep); arch(ctx, cx, y + 3, r + 4, bot, pc.light); arch(ctx, cx, y + 4, r + 3, bot, pc.mid);
      ctx.fillStyle = pc.joint; // Fugen im Quaderring
      for (const a of [0.2, 0.55, 0.9, 1.25, 1.6, 1.95, 2.3, 2.65, 3.0]) { const ax = Math.round(cx - Math.cos(a) * (r + 3.5)), ay = Math.round(y + 4 + r + 3 - Math.sin(a) * (r + 3)); ctx.fillRect(ax, ay, 1, 2); }
      for (let yy = y + r + 8; yy < bot - 2; yy += 7) { ctx.fillRect(cx - r - 4, yy, 3, 1); ctx.fillRect(cx + r + 1, yy, 3, 1); }
      ctx.fillStyle = pc.light; ctx.fillRect(cx - r - 4, y + r + 6, 1, bot - y - r - 8); // Lichtkante links
      if (this.seal) { arch(ctx, cx, y + 5, r + 2, bot, '#3c1c64'); ctx.fillStyle = '#b070fc'; for (let i = 0; i < 5; i++) { const a = 0.3 + i * 0.62; ctx.fillRect(Math.round(cx - Math.cos(a) * (r + 3)), Math.round(y + 4 + r + 3 - Math.sin(a) * (r + 3)), 2, 2); } } // Runen
      arch(ctx, cx, y + 6, r + 1, bot, '#07050c');
      { const k = 0.22, VX = View.w / 2, VY = 60, bx = cx + (VX - cx) * k, by = y + 6 + (VY - y - 6) * k; // Laibung: der Gang führt perspektivisch in die Tiefe
        arch(ctx, cx, y + 6, r + 1, bot, pc.deep);
        ctx.save(); ctx.beginPath(); ctx.rect(cx - r - 1, y + 7 + r, (r + 1) * 2, bot - y - 7 - r); ctx.arc(cx, y + 7 + r, r + 1, Math.PI, 0); ctx.clip(); // nur innerhalb der Öffnung
        ctx.globalAlpha = 0.8; arch(ctx, Math.round(bx), Math.round(by + 3), Math.round((r + 1) * 0.8), Math.round(bot + (VY - bot) * k * 0.4), '#020104'); ctx.restore(); }
      if (open) { // Fackelschein aus dem Gang, unten am stärksten
        const a = 0.16 + 0.06 * Math.sin(t * 0.06);
        for (let k = 0; k < 4; k++) { ctx.globalAlpha = a * (k + 1) / 4; arch(ctx, cx, y + 16 + k * 6, r - 2, bot, this.seal ? '#9c4cfc' : '#c87830'); }
        ctx.globalAlpha = 1;
      } else { // Fallgitter mit Nieten
        ctx.fillStyle = '#3c3c4c'; for (let i = -r + 2; i < r; i += 5) ctx.fillRect(cx + i, y + 9, 2, bot - y - 9);
        ctx.fillRect(cx - r, y + 18, r * 2, 2); ctx.fillRect(cx - r, y + 30, r * 2, 2);
        ctx.fillStyle = '#7c7c8c'; for (let i = -r + 2; i < r; i += 5) { ctx.fillRect(cx + i, y + 18, 1, 1); ctx.fillRect(cx + i, y + 30, 1, 1); }
      }
      ctx.fillStyle = pc.joint; ctx.fillRect(cx - r - 5, bot - 2, (r + 5) * 2, 2); ctx.fillStyle = pc.mid; ctx.fillRect(cx - r - 5, bot - 2, (r + 5) * 2, 1); // Schwelle
      ctx.fillStyle = pc.light; ctx.fillRect(cx - 3, y + 1, 6, 4); ctx.fillStyle = pc.mid; ctx.fillRect(cx - 2, y + 2, 4, 3); // Schlussstein
      if (open && !this.seal) for (const s of [-1, 1]) { // Wandfackeln links und rechts
        const fx = cx + s * (r + 8), fy = y + 14;
        ctx.fillStyle = '#3c2c1c'; ctx.fillRect(fx - 1, fy, 2, 6); ctx.fillStyle = '#6c6c7c'; ctx.fillRect(fx - 2, fy, 4, 1);
        const f = ((t >> 2) + (s > 0 ? 2 : 0)) & 3;
        ctx.fillStyle = '#c84810'; ctx.fillRect(fx - 1, fy - 4 + (f & 1), 3, 4 - (f & 1)); ctx.fillStyle = '#fcc860'; ctx.fillRect(fx, fy - 3 + (f === 2 ? 1 : 0), 1, 2);
      }
      if (this.seal) { // fünf Siegelsockel über dem Tor, besiegte Bosse leuchten rot
        const n = sealRooms().length, h = seals();
        for (let i = 0; i < n; i++) { const sx = cx - n * 3 + i * 6 + 1; ctx.fillStyle = '#1c0c2c'; ctx.fillRect(sx - 1, y - 7, 6, 6); ctx.fillStyle = i < h ? '#fc3c3c' : '#4c3c5c'; ctx.fillRect(sx, y - 6, 4, 4); }
      }
      if (near) Font.draw(ctx, '↑', cx - 2, y - (this.seal ? 18 : 12) + Math.round(Math.sin(this.t * 0.12) * 2), open ? '#fcfcfc' : '#8c8c9c', { shadow: '#000' });
    }
  }

  // ---------------- Kammern: Speichern und Schnellreise ----------------
  // je Region eine Speicher- und eine Warpkammer, dazu Speichern am Waldrand des Prologs. Plätze von Hand gewählt (ebener Boden,
  // 2 Kacheln breit, 3 hoch frei, nicht vor Kerzen oder neben Gegnern, nicht auf den Randtüren): [Raum, Art, Kachel-x, Standreihe].
  // Passt ein Platz nach einem Umbau nicht mehr, sucht findSpot die nächste freie Bodenstelle rechts vom Start.
  const CHAMBERS = [
    [['arrival', -1], 'save', 7, 10],                              // Wald: gleich nach der Landung
    [['side', 'kasematte'], 'save', 15, 10, '0:1:save'], [['side', 'torstube'], 'warp', 15, 10, '0:1:warp'], // Eingangshalle → eigene Räume: Kasematte, Torstube
    [['side', 'felsenkammer'], 'save', 15, 10, '1:0:save'], [['side', 'grottenportal'], 'warp', 15, 10, '1:0:warp'], // Katakomben: am Brunnenschacht
    [['side', 'lesezimmer'], 'save', 15, 10, '2:0:save'], [['side', 'turmstube'], 'warp', 15, 10, '2:0:warp'],       // Bergfried: an der Bibliothek
    [['side', 'sakristei'], 'save', 15, 10, 'sun:0:save'], [['side', 'kreuzgang'], 'warp', 15, 10, 'sun:0:warp'],     // Kathedrale: am Vorplatz
    [['side', 'orangerie'], 'save', 15, 10, 'expo:0:save'], [['side', 'treibhaus'], 'warp', 15, 10, 'expo:0:warp'],   // Wintergarten: am Palmenhaus
    [['side', 'vorzimmer'], 'save', 15, 10, '3:0:save'], [['side', 'seelenportal'], 'warp', 15, 10, '3:2:warp'],      // Thron: über dem Seelenstrudel
    [['side', 'hotel'], 'save', 9, 17], [['side', 'hotel'], 'warp', 44, 17], // Hotel Krat: Sternlampe und Aufzug
  ];
  function spotOk(def, x, y) { // ebener Boden unter beiden Kacheln, darüber drei Reihen frei
    if (y < 3 || y + 1 >= def.h || x < 1 || x + 1 >= def.w) return false;
    for (let dx = 0; dx < 2; dx++) {
      if (!'#='.includes(def.grid[y + 1][x + dx])) return false;
      for (let dy = 0; dy < 3; dy++) if (def.grid[y - dy][x + dx] !== '.') return false;
    }
    return true;
  }
  function findSpot(def, from, taken) {
    const y = def.start.y, g = def.grid, ex = def.exit, last = def.arena ? def.w - 22 : def.w - 3;
    if (y < 3 || y + 1 >= def.h) return null;
    for (let x = Math.max(1, from); x < last; x++) {
      let ok = true;
      for (let dx = 0; dx < 2 && ok; dx++) {
        if (!'#='.includes(g[y + 1][x + dx])) ok = false;
        for (let dy = 0; dy < 3 && ok; dy++) if (g[y - dy][x + dx] !== '.') ok = false;
      }
      if (!ok || taken.some(t => Math.abs(t - x) < 4)) continue;
      if (ex && x + 1 >= ex.x0 - 1 && x <= ex.x1 + 1 && y >= ex.y0 - 2 && y <= ex.y1 + 2) continue;
      if (def.mini && x + 1 >= def.mini.x0 && x <= def.mini.x1) continue;
      if (def.ents.some(e => (typeof e.x === 'number' && typeof e.y === 'number' && Math.abs(e.x - (x + 0.5)) < 3 && Math.abs(e.y - y) < 4)
        || (typeof e.x0 === 'number' && typeof e.x1 === 'number' && x + 2 >= e.x0 && x - 1 <= e.x1 && (e.row === undefined || Math.abs(e.row - y) < 4)))) continue;
      return { x, y };
    }
    return null;
  }
  const chamberCache = {};
  function chambersOf(s, r) {
    const k = s + ':' + r;
    if (chamberCache[k]) return chamberCache[k];
    const def = S()[s].rooms[r], out = [], taken = [];
    for (const d of doorsOf(s, r)) if (d.place && typeof d.place === 'object') taken.push(d.place.x);
    let from = def.start.x + 3;
    for (const [R, kind, hx, hy, oldKey] of CHAMBERS) { // oldKey: Kammer in einen eigenen Raum umgezogen – Freischaltung und Spielstand bleiben gültig
      if (!same(ref(R), s, r)) continue;
      const spot = spotOk(def, hx, hy) ? { x: hx, y: hy } : findSpot(def, from, taken);
      if (!spot) { console.warn('[NACHTMAHR] Schloss: kein Platz für die ' + kind + '-Kammer in ' + roomKey(s, r)); continue; }
      out.push({ kind, s, r, x: spot.x, y: spot.y, key: oldKey || roomKey(s, r) + ':' + kind });
      taken.push(spot.x); from = spot.x + 4;
    }
    return (chamberCache[k] = out);
  }
  const allChambers = () => { const out = []; S().forEach((st, s) => st.rooms.forEach((d, r) => out.push(...chambersOf(s, r)))); return out; };
  // Kammertore (js/kammertor.js): jeder Durchgang zu einer Kammer leuchtet. chamberIn: die Kammer eines eigenen Kammerraums (nicht das
  // Hotel – dort stehen Sternlampe und Aufzug offen in der Lobby); gatesOf: alle Türen eines Raums, hinter denen eine Kammer liegt
  const chamberIn = (s, r) => { const d = S()[s] && S()[s].rooms[r]; return d && d.side && d.hall ? chambersOf(s, r)[0] || null : null; };
  const chamberFresh = (c) => (c.kind === 'warp' ? !warp[c.key] : !(seen[roomKey(c.s, c.r)] && seen[roomKey(c.s, c.r)].size)); // noch nie benutzt
  function gatesOf(s, r) {
    const def = S()[s].rooms[r], out = [];
    for (const d of doorsOf(s, r)) {
      const c = chamberIn(d.to.s, d.to.r), k = c && kindOf(def, d.place);
      if (!c) continue;
      const o = { kind: c.kind, c, d, fresh: () => chamberFresh(c) };
      if (k === 'edgeL' || k === 'edgeR') { o.side = k === 'edgeL' ? 'L' : 'R'; o.x = k === 'edgeL' ? 0 : def.w * T; o.feet = (edgeRow(def, d.place) + 1) * T; }
      else if (k === 'edgeT') { // Schacht nach oben: das Zeichen schwebt daneben, auf der Seite ohne Treppe
        const X = d.place.x; let left = true;
        for (let y = 0; y < Math.min(6, def.h); y++) for (let x = Math.max(0, X - 4); x < X; x++) if ('/\\'.includes(def.grid[y][x])) left = false;
        o.side = 'T'; o.x = (X + 1) * T + (left ? -40 : 40); o.feet = 6;
      } else continue;
      out.push(o);
    }
    return out;
  }
  // Warptore: wo ein Boss oder Nebenboss fiel, bleibt sein Portal stehen – Ankunft und Abfahrt wie eine Warpkammer. Der Ort ist der vom
  // Sieg (flag.rg_<Raum> = [Mitte, Füße] in px); bei älteren Spielständen die nächste freie Stelle an der Arena.
  const portalRoom = (s, r) => { const d = S()[s].rooms[r]; return !!(d.arena || d.mini) && !d.offmap && !d.wrap && d.waterLine === undefined && S()[s].id !== 'arrival' && !(s === S().length - 1 && d.arena); };
  function portalSpot(s, r) { // freie Stelle an der Arena, so nah wie möglich an ihrer Mitte
    const d = S()[s].rooms[r], fix = d.ents.find(e => e.type === 'rgate'); if (fix) return [(fix.x + 0.5) * T, (fix.y + 1) * T];
    const X = d.mini ? Math.round(((d.mini.x0 ?? d.mini.x) + (d.mini.x1 ?? d.mini.x)) / 2) : d.w - 14, Y = (d.start && d.start.y) || 10;
    const taken = doorsOf(s, r).map(o => (o.place && typeof o.place === 'object' ? o.place.x : undefined)).filter(x => x !== undefined);
    for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) for (let k = 0; k < 26; k++) {
      const x = X + (k & 1 ? -1 : 1) * ((k + 1) >> 1), y = Y + dy;
      if (x < 3 || x > d.w - 5 || !spotOk(d, x, y) || taken.some(t => Math.abs(t - x) < 4) || (d.lift && Math.abs(d.lift.x - x) < 5)) continue;
      if (d.ents.some(e => typeof e.x === 'number' && typeof e.y === 'number' && Math.abs(e.x - x) < 3 && Math.abs(e.y - y) < 4)) continue;
      return [(x + 1) * T, (y + 1) * T];
    }
    return null;
  }
  function portalAt(s, r) {
    const k = roomKey(s, r); if (!(boss[k] || mini[k]) || !portalRoom(s, r)) return null;
    const f = flag['rg_' + k]; if (Array.isArray(f)) return f;
    const q = portalSpot(s, r); return q && (flag['rg_' + k] = q);
  }
  const portalMemo = { f: -999, v: [] };
  function portals() { // alle Portale des Schlosses: { s, r, cx, feet }
    const m = portalMemo, f = rpg.frames; if (f >= m.f && f - m.f < 90 && m.n === Object.keys(boss).length + Object.keys(mini).length) return m.v;
    m.f = f; m.n = Object.keys(boss).length + Object.keys(mini).length; m.v = [];
    S().forEach((st, s) => st.rooms.forEach((d, r) => { if (!d.arena && !d.mini) return; const q = portalAt(s, r); if (q) m.v.push({ s, r, cx: q[0], feet: q[1], key: 'portal:' + roomKey(s, r), portal: true, h: 108 }); }));
    return m.v;
  }
  const stations = () => allChambers().filter(c => c.kind === 'warp' && warp[c.key]).map(c => ({ s: c.s, r: c.r, cx: (c.x + 1) * T, feet: (c.y + 1) * T, key: c.key, h: 96 })).concat(portals()); // alles, wovon man reisen kann
  const placeName = (s, r) => { const d = S()[s] && S()[s].rooms[r]; if (d && d.label) return d.label; const e = Game.sectionList().find(x => !x.head && x.s === s && x.r === r); return e ? e.label.replace(/^\S+\s+/, '').replace(/ +- .*$/, '') : tr(S()[s].nameKey); }; // Ortsname für Schilder

  // Kammer in der Welt: Steinnische mit Rundbogen; Speichern: Sarg zwischen zwei Kerzen im warmen Licht, Warp: kreisender Strudel
  class CastleChamber extends Ent {
    constructor(c) { super((c.x + 1) * T - 20, (c.y + 1) * T - 52, 40, 52); this.kind = 'prop'; this.c = c; this.pulse = 0; this.hold = 0; this.used = false; this.lastX = -99; }
    update() { this.t++; if (this.pulse > 0) this.pulse--; }
    lightUp(L, cx, cy) {
      const save = this.c.kind === 'save', on = save || warp[this.c.key];
      if (S()[this.c.s].rooms[this.c.r].side === 'hotel') { // Sternlampe: kühles Sternenlicht oben; Aufzug: warmes Licht aus der Kabine
        L.push(save ? { x: this.cx - cx, y: this.y + 15 - cy, r: 40 + Math.sin(this.t * 0.05) * 3 + this.pulse, c: [190, 205, 255], a: 0.35 } : { x: this.cx - cx, y: this.y + 30 - cy, r: 28, c: [252, 190, 110], a: on ? 0.3 : 0.12 });
        return;
      }
      L.push({ x: this.cx - cx, y: this.y - cy + 34, r: (save ? 32 : 40) + Math.sin(this.t * 0.05) * 3 + this.pulse, c: save ? [252, 196, 130] : on ? [110, 200, 255] : [90, 110, 160], a: save ? 0.45 : 0.55 });
    }
    draw(ctx) {
      if (S()[this.c.s].rooms[this.c.r].side === 'hotel' && drawHotelChamber(this, ctx)) return; // Hotel: Sternlampe und Aufzug
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), cx = x + 20, bot = y + 52, save = this.c.kind === 'save', t = this.t;
      if (W.room.hall && typeof ChamberPortal !== 'undefined') { // Gewölbekammer: Speichern am Brunnen (eigener Prop), Warp an der schwebenden Kugel
        if (save) return;
        const on = !!warp[this.c.key], p = W.player;
        ChamberPortal.floor(ctx, cx, bot, on, t); ChamberPortal.draw(ctx, cx, bot - 50 + Math.round(Math.sin(t * 0.03) * 2), on, t, this.pulse); // schwebt über dem Runenkreis
        if (this.hold > 4) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#bdf0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, bot - 50, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.hold / 52)); ctx.stroke(); ctx.restore(); } // der Ring füllt sich
        if (Math.abs(p.cx - this.cx) < 14 && Math.abs(p.feet - bot - W.cam.y) < 8 && on) Font.draw(ctx, '↑', cx - 2, bot - 102 + Math.round(Math.sin(t * 0.12) * 2), '#fcfcfc', { shadow: '#000' });
        return;
      }
      const hallRoom = W.room.hall && typeof ChamberHall !== 'undefined'; // Gewölbekammer: die Nische sitzt in der gemalten Schildwand
      if (hallRoom) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, bot, 30, 4, 0, 0, Math.PI * 2); ctx.fill(); }
      const pc = hallRoom ? ChamberHall.pc(W.room.theme) : doorBlock(ctx, cx, bot, 4, 4); // sonst Nische in einem Mauerblock aus den Kacheln des Raums
      ctx.fillStyle = pc.joint; for (const a of [0.25, 0.7, 1.15, 1.6, 2.05, 2.5, 2.95]) ctx.fillRect(Math.round(cx - Math.cos(a) * 21), Math.round(y + 21 - Math.sin(a) * 21), 1, 2); // Fugen im Bogenring
      const fr = save ? pc.mid : '#2c6cb0', dk = save ? pc.deep : '#0c1c3c', hi = save ? pc.light : '#a8dcfc';
      arch(ctx, cx, y - 1, 21, bot, pc.deep); arch(ctx, cx, y, 20, bot, pc.light); arch(ctx, cx, y + 1, 19, bot, pc.mid); // Quaderring in den Steinfarben des Raums
      arch(ctx, cx, y + 2, 18, bot, dk); arch(ctx, cx, y + 3, 17, bot, fr); if (!save) { arch(ctx, cx, y + 3, 17, bot, hi); arch(ctx, cx, y + 4, 16, bot, fr); } // Warp: blau leuchtender Innenring
      if (save) arch(ctx, cx, y + 4, 16, bot, '#9c7830'); // feine Goldkante
      arch(ctx, cx, y + 5, 15, bot, '#07050c');
      if (save) { // Ruhenische: dunkler Sarg aus poliertem Holz mit Messingbeschlag, zwei Kerzen, warmes Kerzenlicht
        for (let k = 0; k < 3; k++) { ctx.globalAlpha = (0.05 + 0.02 * Math.sin(t * 0.06)) * (k + 1) + this.pulse / 160; arch(ctx, cx, y + 16 + k * 6, 12 - k * 3, bot, '#c88440'); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#2c2430'; ctx.fillRect(cx - 10, bot - 5, 20, 5); ctx.fillStyle = '#4c4458'; ctx.fillRect(cx - 10, bot - 5, 20, 1); // Steinsockel
        ctx.fillStyle = '#24140e'; ctx.beginPath(); ctx.moveTo(cx - 4, bot - 36); ctx.lineTo(cx + 4, bot - 36); ctx.lineTo(cx + 6, bot - 28); ctx.lineTo(cx + 4, bot - 5); ctx.lineTo(cx - 4, bot - 5); ctx.lineTo(cx - 6, bot - 28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4c3020'; ctx.fillRect(cx - 4, bot - 36, 8, 1); ctx.fillRect(cx - 6, bot - 28, 1, 3); ctx.fillRect(cx - 4, bot - 34, 1, 26); // Glanzkante
        ctx.fillStyle = '#a88850'; ctx.fillRect(cx - 4, bot - 29, 8, 1); ctx.fillRect(cx - 3, bot - 12, 6, 1); // Messingbänder
        ctx.fillStyle = '#c8a860'; ctx.fillRect(cx - 1, bot - 23, 2, 2); ctx.fillRect(cx, bot - 24, 1, 4); ctx.fillRect(cx - 2, bot - 22, 4, 1); // kleine Raute
        for (const s of [-1, 1]) { // Kerzen links und rechts, die Flammen flackern
          const kx = cx + s * 9;
          ctx.fillStyle = '#e8dcc8'; ctx.fillRect(kx - 1, bot - 11, 2, 6); ctx.fillStyle = '#6c5c4c'; ctx.fillRect(kx - 2, bot - 5, 4, 1);
          const f = (t + (s > 0 ? 7 : 0)) >> 2 & 3; ctx.fillStyle = f === 3 ? '#fce0a8' : '#fcc860'; ctx.fillRect(kx - (f & 1), bot - 13 - (f === 2 ? 1 : 0), 1 + (f & 1), 2);
        }
      } else { // Strudel: Ringe kreisen, freigeschaltet leuchtend
        const on = warp[this.c.key], a = t * 0.06;
        for (let i = 0; i < 5; i++) {
          const rr = 13 - i * 2.4, ph = a * (i % 2 ? -1 : 1) + i;
          ctx.strokeStyle = on ? (i % 2 ? '#7cd8fc' : '#f0fcff') : '#3c4c6c'; ctx.globalAlpha = on ? 0.9 - i * 0.12 : 0.6;
          ctx.beginPath(); ctx.ellipse(cx, bot - 22, rr, rr * 1.25, 0, ph, ph + Math.PI * 1.4); ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = on ? '#ffffff' : '#5c6c8c'; ctx.fillRect(cx - 1, bot - 23, 2, 2);
        ctx.fillStyle = '#1c2c4c'; ctx.fillRect(cx - 12, bot - 3, 24, 3); ctx.fillStyle = on ? '#58b8f8' : '#3c4c6c'; ctx.fillRect(cx - 12, bot - 3, 24, 1); // Sockelplatte
      }
      const p = W.player;
      if (!save && Math.abs(p.cx - this.cx) < 14 && Math.abs(p.feet - bot - W.cam.y) < 8 && warp[this.c.key]) Font.draw(ctx, '↑', cx - 2, y - 12 + Math.round(Math.sin(t * 0.12) * 2), '#fcfcfc', { shadow: '#000' });
    }
  }
  // Lebensgefäß (in jedem Zusatzraum): schwebendes rotes Herz in einem Glaskolben auf Goldsockel – berühren: max. HP +4 für immer
  class LifeVessel extends Ent {
    constructor(d, key) { super(d.x * T, (d.y + 1) * T - 24, 16, 24); this.kind = 'prop'; this.key = key; this.taken = false; }
    update() {
      this.t++;
      const p = W.player;
      if (this.taken || !p.alive || !Phys.overlap(this, p)) return;
      this.taken = true; this.dead = true; vessel[this.key] = 1; save();
      applyHp(p); p.hp = p.maxHp;
      Game.note('castleVessel', vessels() * 4); Audio8.sfx('bigItem'); Audio8.sfx('oneUp'); Input.rumble(0.5, 0.4, 250);
      W.popup(this.cx, this.y - 6, 'MAX HP +4', '#fc7460'); W.flash = 6;
      for (let i = 0; i < 24; i++) W.spawn(new Particle(this.cx + rnd(-6, 6), this.y + rnd(0, 18), rnd(-1, 1), rnd(-2.2, -0.6), i % 2 ? '#fc3c3c' : '#fce0a8', 50, 1, 0));
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.y - cy + 8, r: 26 + Math.sin(this.t * 0.08) * 4, c: [252, 80, 90], a: 0.6 }); }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), bob = Math.round(Math.sin(this.t * 0.07) * 2), t = this.t;
      ctx.fillStyle = '#6c4410'; ctx.fillRect(x + 1, y + 20, 14, 4); ctx.fillStyle = '#c89020'; ctx.fillRect(x + 2, y + 19, 12, 2); ctx.fillStyle = '#fce0a8'; ctx.fillRect(x + 2, y + 19, 12, 1); // Sockel
      ctx.fillStyle = 'rgba(180,220,255,0.28)'; ctx.fillRect(x + 3, y + 3 + bob, 10, 15); ctx.fillStyle = 'rgba(230,245,255,0.6)'; ctx.fillRect(x + 4, y + 4 + bob, 1, 12); // Glaskolben
      ctx.fillStyle = '#c89020'; ctx.fillRect(x + 5, y + 1 + bob, 6, 2);
      const hx = x + 4, hy = y + 7 + bob, pulse = (t >> 4) % 2; // Herz
      ctx.fillStyle = pulse ? '#fc3c3c' : '#d81830';
      ctx.fillRect(hx, hy + 1, 3, 3); ctx.fillRect(hx + 5, hy + 1, 3, 3); ctx.fillRect(hx + 1, hy, 2, 1); ctx.fillRect(hx + 5, hy, 2, 1);
      ctx.fillRect(hx, hy + 3, 8, 2); ctx.fillRect(hx + 1, hy + 5, 6, 1); ctx.fillRect(hx + 2, hy + 6, 4, 1); ctx.fillRect(hx + 3, hy + 7, 2, 1);
      ctx.fillStyle = '#fcbca0'; ctx.fillRect(hx + 1, hy + 1, 1, 1);
    }
  }
  // ---------------- Relikte: Fähigkeiten, die den Weg öffnen (wie in SotN) ----------------
  // Am Burgtor raubt der Fluch des Grafen dem Helden Doppelsprung, Dash, Wandsprung und Ring-Greifen (Kante packen und Rutschen
  // bleiben); im Prolog auf dem Schiff kann er noch alles. Die Relikte liegen im Schloss: Doppelsprung am Ende des Kolosseums,
  // Dash bei der Riesenfledermaus, Ring-Greifen in der Eishöhle, Wandsprung beim Knochenriesen, Steinbrecher bei Medusa
  // (zerschlägt rissiges Gestein vor Kanal, Schatzkammer und Verlies). So führt ein Relikt zum nächsten.
  const RELICS = ['jump2', 'dash', 'ring', 'wall', 'breaker', 'bat', 'mist', 'wolf', 'boots', 'diver'];
  const RELIC_COL = { jump2: '#e8f0fc', dash: '#9c6cfc', ring: '#f8b800', wall: '#58f898', breaker: '#fc7460', bat: '#c8a0fc', mist: '#a4b4d8', wolf: '#8ca4c8', boots: '#e8e8f4', diver: '#d88c4c' };
  const towerHook = [[1, 3], 'ring', 39, 28]; // Einbahnstrecke: zweite Chance nach der Eishöhle
  const RELIC_AT = [
    [['side', 'kolosseum'], 'jump2', 81, 10],
    [[1, 2], 'ring', 12, 10],
    towerHook,
    [['side', 'kanal'], 'diver', 104, 10]
  ];
  // Belohnung der Regionsbosse (Sonnenwächter: Fledermausgestalt, Menschenfalle: Nebelgestalt)
  const BOSS_RELIC = [[[0, -1], 'dash'], [[1, -1], 'wall'], [[2, -1], 'breaker'], [['sun', -1], 'bat'], [['expo', -1], 'mist']];
  // Lohn eines Zwischengegners: [Raum, Relikt, x, Standreihe, Ersatzplatz]. Eishexe: Seele des Wolfs neben dem Eistor. Aus dem
  // Eisturm führt kein Weg zurück – wer am Relikt vorbeiläuft (oder einen Spielstand von vorher hat), findet es in der Gruft
  const MINI_RELIC = [[[1, 3], 'wolf', 29, 104, [[1, 4], 6, 10]], [['side', 'schuppen'], 'boots', 12, 17]];
  const inPrologue = () => !!(S()[W.stage] && S()[W.stage].id === 'arrival');
  const has = (k) => !on || rel(k) || inPrologue();
  let needT = 0; // Hinweis „dafür fehlt noch …“ höchstens alle zwei Sekunden
  const needNote = (k) => { if (W.frame - needT < 120) return; needT = W.frame; Game.note('needRelic', tr('relic_' + k)); Audio8.sfx('wall'); };
  if (on) { // Bewegungen hängen an den Relikten (Doppelsprung: siehe update)
    const sd = Player.prototype.startDash, wd = Player.prototype.wallDir, tl = Player.prototype.tryLatch;
    Player.prototype.startDash = function (...a) { // ↑ + DASH am Boden mit den Dampfstiefeln: Supersprung statt Dash
      if (on && rel('boots') && Input.held.up && this.onGround && this.state === 'normal') return superJump(this);
      if (has('dash')) return sd.apply(this, a);
      if (Input.pressed.dash) needNote('dash'); // Dash-Taste ohne Schattenmantel: sagen, was fehlt
    };
    Player.prototype.wallDir = function () { return has('wall') ? wd.call(this) : 0; };
    Player.prototype.tryLatch = function (...a) { // ohne Enterhaken: in Reichweite eines Rings sagen, was fehlt
      if (has('ring')) return tl.apply(this, a);
      if (this.atkT === 2 && this.state === 'normal') { // tickAttack zählt den ersten Hieb von 1 auf 2
        const aimed = this.onGround ? this.atkDir === 'up' || this.atkDir === 'upd' : this.atkDir !== 'down' && this.atkDir !== 'downd';
        if (aimed && this.nearRing(this.onGround ? this.wlen + 56 : undefined)) needNote('ring');
      }
      return false;
    };
  }
  class RelicStone extends Ent { // Steinsockel, darüber schwebt das Relikt als leuchtende Kugel
    constructor(k, x, y) { super(x * T, (y + 1) * T - 28, 16, 28); this.kind = 'prop'; this.k = k; }
    update() {
      this.t++;
      const p = W.player;
      if (rel(this.k) || !p.alive || !Phys.overlap(this, p)) return;
      relic[this.k] = 1; save(); this.dead = true;
      const tip = this.k === 'ring' && W.room.iceRamps ? 'hintIceRing' : 'relicD_' + this.k;
      Game.note('castleRelic', tr('relic_' + this.k), tr(tip)); announceGoal(250); gateT = 150; // danach: Portal zum nächsten Ziel, wenn es Wege spart
      Audio8.sfx('bigItem'); Audio8.sfx('rosary'); Input.rumble(0.6, 0.5, 400); W.flash = 8;
      for (let i = 0; i < 30; i++) W.spawn(new Particle(this.cx + rnd(-8, 8), this.y + rnd(0, 20), rnd(-1.4, 1.4), rnd(-2.4, -0.4), i % 2 ? RELIC_COL[this.k] : '#fcfcfc', 56, 1, 0));
    }
    lightUp(L, cx, cy) { const c = RELIC_COL[this.k], v = parseInt(c.slice(1), 16); L.push({ x: this.cx - cx, y: this.y - cy + 6, r: 34 + Math.sin(this.t * 0.06) * 5, c: [v >> 16, (v >> 8) & 255, v & 255], a: 0.7 }); }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), t = this.t, bob = Math.round(Math.sin(t * 0.07) * 2), c = RELIC_COL[this.k];
      ctx.fillStyle = '#3c3448'; ctx.fillRect(x, y + 20, 16, 8); ctx.fillStyle = '#6c6480'; ctx.fillRect(x, y + 20, 16, 1); ctx.fillRect(x + 2, y + 18, 12, 2); // Sockel
      if (this.k === 'diver' && k3at(ctx, 'helmet', x + 8, y + 17 + bob)) return; // Taucherhelm als Blender-Modell auf dem Sockel
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 0.1); ctx.fillStyle = c; ctx.fillRect(x + 2, y + 1 + bob, 12, 12); ctx.globalAlpha = 1; // Schein
      ctx.fillStyle = c; ctx.fillRect(x + 5, y + 3 + bob, 6, 8); ctx.fillRect(x + 4, y + 4 + bob, 8, 6);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 6, y + 4 + bob, 2, 2);
      for (let i = 0; i < 3; i++) { const a = t * 0.08 + i * 2.1; ctx.fillStyle = c; ctx.fillRect(Math.round(x + 8 + Math.cos(a) * 10), Math.round(y + 7 + bob + Math.sin(a) * 6), 1, 1); } // kreisende Funken
    }
  }
  class CrackedSeal extends Ent { // rissiges Gestein in einem Torbogen: nur der Steinbrecher zerschlägt es (Peitsche oder Spezialwaffe)
    constructor(key, cx, feet) { super(cx - 13, feet - 38, 26, 38); this.kind = 'candle'; this.key = key; this.cool = 0; }
    update() { this.t++; if (this.cool > 0) this.cool--; }
    hit() {
      if (crack[this.key]) return;
      if (!has('breaker')) { if (!this.cool) { this.cool = 50; Game.note('castleCrackHard'); Audio8.sfx('wall'); W.sparks(this.cx, this.cy, 4); } return; }
      crack[this.key] = 1; save(); this.dead = true;
      Audio8.sfx('crumble', this.cx); Audio8.sfx('boom'); W.shake = Math.max(W.shake, 12); Input.rumble(0.7, 0.6, 300);
      for (let i = 0; i < 28; i++) W.spawn(new Particle(this.x + rnd(0, this.w), this.y + rnd(0, this.h), rnd(-2.4, 2.4), rnd(-3.4, -0.4), i % 3 ? '#8c8478' : '#5c5448', 60, 2, 0.18));
    }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), w = this.w, h = this.h;
      ctx.fillStyle = '#5c5448'; ctx.fillRect(x, y + 6, w, h - 6); ctx.fillRect(x + 3, y + 2, w - 6, 4);
      ctx.fillStyle = '#7c7464'; for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) ctx.fillRect(x + 2 + c * 12 + (r % 2) * 6, y + 7 + r * 8, 9, 6); // Quader
      ctx.fillStyle = '#1c1814'; // Risse
      for (const [a, b] of [[6, 8], [7, 12], [9, 15], [8, 20], [11, 24], [13, 29], [16, 12], [18, 17], [17, 22], [20, 27]]) ctx.fillRect(x + a, y + b, 2, 3);
    }
  }
  // ---------------- Blender-Modelle im PS2-Look (Hotel Krat, Bahnhof Krat) ----------------
  // img/krat3d.png, je Bild: [x, y, w, h, Anker x, Anker y, Zusatzpunkte x/y …]. Anker = Standpunkt (Boden, Gleis) bzw. Aufhängung.
  // Zusatzpunkte: Lok – Schornstein, Zylinderhahn, Dampfdom, Führerhaus; Laterne – Licht; Tresen – Klingel, Lampe;
  // Grammophon – Trichter; Sternlampe – Stern; Aufzug – Stockwerkanzeige. Fehlt das Bild, zeichnet der Raum einfach ohne.
  const K3 = {"loco":[129,0,237,71,155,68,218,4,203,56,158,13,118,24],"wagon":[0,78,226,70,113,67],"canopy":[0,0,128,77,64,74],"bench":[197,149,31,19,16,18],"lamppost":[269,78,12,57,6,56,6,8],"clock":[181,149,15,23,8,1],"sign":[229,149,46,19,23,1],"desk":[27,149,92,29,46,28,60,8,21,4],"keys":[448,78,44,31,22,30],"gramo":[426,78,21,34,8,32,3,6],"starlamp":[346,78,16,49,8,47,8,10],"chair":[159,149,21,24,10,23],"lift":[282,78,36,52,18,51,18,8],"cart":[399,78,26,35,13,34],"bed":[120,149,38,27,19,26],"crane":[227,78,41,58,7,56],"mirror":[319,78,26,50,13,49,5,12,21,42],"helmet":[0,149,26,30,13,25],"sbell":[363,78,35,38,28,36],"kcounter":[0,182,100,36,50,35],"kurn":[102,182,21,35,10,34,10,1],"ktable":[125,182,40,17,20,16],"pcabin":[167,182,52,56,26,51],"hotelier":[221,182,60,80,0,0],"rr6":[283,182,33,96,0,96],"rr4":[317,182,33,64,0,64],"rr2":[351,182,33,32,0,32],"rrwheel":[385,182,13,13,6,6]};
  let k3 = null, k3raw = null, k3wait = [];
  if (on) {
    const img = new Image();
    img.onload = () => {
      const out = {}, raw = {};
      for (const k in K3) {
        const r = K3[k], c = Sprites.canvas(r[2], r[3]);
        c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
        raw[k] = c; if (k === 'hotelier') continue; // Gemälde: nur roh (wird in die Hotel-Tapete gemalt, tiles.js)
        out[k] = Sprites.fromCanvas(c, k !== 'canopy'); // das Bahnsteigdach wird aneinandergereiht: ohne Kontur
      }
      k3 = out; k3raw = raw;
      const w = k3wait; k3wait = []; w.forEach(f => { try { f(); } catch (e) { console.warn(e); } });
    };
    img.src = 'img/krat3d.png?v=' + (window.BUILD || '');
  }
  const art = (k) => (k3raw && k3raw[k]) || null; // rohes Bild aus dem Atlas (ohne Kontur), null solange er lädt
  const whenArt = (f) => { if (k3raw) f(); else k3wait.push(f); };
  function k3at(ctx, k, sx, sy, flip, flash) { // Bildschirmkoordinaten des Ankers
    const s = k3 && k3[k], r = K3[k];
    if (!s) return false;
    Sprites.draw(ctx, s, Math.round(sx - (flip ? r[2] - r[4] : r[4])), Math.round(sy - r[5]), flip, flash);
    return true;
  }
  function k3draw(ctx, k, wx, wy, flip, clipY) { // Weltkoordinaten; clipY: alles darunter bleibt verdeckt (Räder hinter der Bahnsteigkante)
    if (clipY === undefined) return k3at(ctx, k, wx - W.cam.x, wy - W.cam.y, flip);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, View.w, Math.round(clipY - W.cam.y)); ctx.clip();
    const ok = k3at(ctx, k, wx - W.cam.x, wy - W.cam.y, flip);
    ctx.restore();
    return ok;
  }
  const k3pt = (k, i, wx, wy, flip) => { const r = K3[k], px = r[6 + i * 2], py = r[7 + i * 2]; return { x: wx + (flip ? r[4] - px : px - r[4]), y: wy + py - r[5] }; };
  // Abfahrtstafel (Fallblattanzeiger): alle paar Sekunden klappert eine Zeile durch und bleibt beim alten Ziel stehen
  function drawBoard(ctx, wx, wy, t) {
    const rows = tr('boardRows'), w = Math.max(...rows.map(r => Font.width(r))) + 16, x = Math.round(wx - W.cam.x - w / 2), y = Math.round(wy - W.cam.y), h = 18 + rows.length * 11;
    if (x > View.w || x + w < 0 || y > 240 || y + h < 0) return;
    ctx.fillStyle = '#1c1c24'; ctx.fillRect(x + w / 2 - 30, y - 40, 1, 40); ctx.fillRect(x + w / 2 + 30, y - 40, 1, 40); // Aufhängung
    ctx.fillStyle = '#2c3c36'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.fillStyle = '#7c9488'; ctx.fillRect(x - 3, y - 3, w + 6, 1);
    ctx.fillStyle = '#08080c'; ctx.fillRect(x, y, w, h);
    Font.draw(ctx, tr('boardTitle'), x + w / 2, y + 3, '#f8b800', { align: 'center' });
    const flip = Math.floor(t / 200) % rows.length, ph = t % 200;
    rows.forEach((r, i) => {
      const ry = y + 15 + i * 11;
      ctx.fillStyle = '#16161c'; ctx.fillRect(x + 4, ry - 1, w - 8, 10); ctx.fillStyle = '#000'; ctx.fillRect(x + 4, ry + 4, w - 8, 1); // Klappe mit Mittelspalt
      let s = r;
      if (i === flip && ph < 24) { s = [...r].map((ch, k) => ch === ' ' || k < ph / 2 ? ch : 'ABCDEFGHKLMNRSTUZ0123456789'[(t * 7 + k * 13) % 27]).join(''); if (ph % 3 === 0) Audio8.sfx('tick'); }
      Font.draw(ctx, s, x + 8, ry, '#e8dcc0');
    });
  }
  class CastleDecor extends Ent { // alle Modelle eines Raums in der Reihenfolge der Liste (hinten zuerst), dazu Dampf und Licht
    constructor(list) { super(0, 0, 1, 1); this.kind = 'prop'; this.list = list; this.noWrap = true; }
    update() {
      this.t++;
      const p = W.player;
      if (p && this.list.some(d => d[0] === 'mirror')) { // Verlauf für die Spiegel (verzögertes Spiegelbild)
        mirrorHist.push({ x: p.cx, feet: p.feet, spr: p.batForm || p.mistForm || p.wolfForm ? null : p.sprite(), face: p.face });
        if (mirrorHist.length > 15) mirrorHist.shift();
      }
      for (const d of this.list) {
        if (d[0] === 'kurn' && this.t % 9 === 0) { const c = k3pt('kurn', 0, d[1], d[2], d[3]); W.spawn(new Particle(c.x + rnd(-1, 1), c.y - 1, rnd(-0.1, 0.2), rnd(-0.7, -0.4), (this.t / 9) % 2 ? '#9c98a8' : '#c8c4d4', 60, 2, -0.003)); } // Kaffeekessel dampft
        if (d[0] !== 'loco') continue;
        if (this.t % 6 === 0) { // Dampf aus dem Schornstein: steigt, wird heller, verweht
          const c = k3pt('loco', 0, d[1], d[2], d[3]);
          W.spawn(new Particle(c.x + rnd(-2, 2), c.y - 2, rnd(-0.1, 0.45), rnd(-1.0, -0.55), (this.t / 6) % 3 ? '#8c8898' : '#c8c4d4', 80, 3, -0.003));
        }
        if (this.t % 300 < 34 && this.t % 2 === 0) { // Zylinderhähne zischen
          const k = k3pt('loco', 1, d[1], d[2], d[3]);
          W.spawn(new Particle(k.x, k.y, rnd(0.8, 1.8) * (d[3] ? -1 : 1), rnd(-0.4, 0.05), '#dcdce8', 28, 2, -0.01));
          if (this.t % 300 === 0 && Math.abs(W.player.cx - k.x) < 260) Audio8.sfx('whoosh', k.x);
        }
      }
    }
    lightUp(L, cx, cy) {
      for (const d of this.list) {
        if (d[0] === 'lamppost') { const p = k3pt('lamppost', 0, d[1], d[2]); L.push({ x: p.x - cx, y: p.y - cy, r: 44 + Math.sin(this.t * 0.07 + d[1]) * 2, c: [252, 200, 120], a: 0.55 }); }
        else if (d[0] === 'loco') { const p = k3pt('loco', 3, d[1], d[2], d[3]); L.push({ x: p.x - cx, y: p.y - cy, r: 30 + Math.sin(this.t * 0.23) * 4, c: [252, 140, 50], a: 0.5 }); } // Feuerschein im Führerhaus
        else if (d[0] === 'wagon') L.push({ x: d[1] - cx, y: d[2] - 40 - cy, r: 80, c: [252, 170, 90], a: 0.25 });
        else if (d[0] === 'board') L.push({ x: d[1] - cx, y: d[2] + 30 - cy, r: 60, c: [252, 220, 160], a: 0.25 });
        else if (d[0] === 'kcounter') L.push({ x: d[1] - cx, y: d[2] - 28 - cy, r: 60, c: [252, 180, 100], a: 0.38 }); // Wärmelampen über dem Essen
      }
    }
    draw(ctx) {
      for (const d of this.list) {
        if (d[0] === 'board') drawBoard(ctx, d[1], d[2], this.t);
        else { k3draw(ctx, d[0], d[1], d[2], d[3], d[4]); if (d[0] === 'mirror') drawMirror(ctx, d); }
      }
    }
  }
  // Puppe (Bahnhof Krat): Gepäckträger aus Holz, die Fäden gerissen. Ruckt in Schüben auf den Helden zu, zittert beim Ausholen
  // und springt mit einem Satz nach vorn. Rote Mütze, Gelenkkugeln, Knopfaugen, ein abgerissener Faden über dem Kopf.
  class Puppet extends Enemy {
    constructor(tx, ty) { super(tx * T + 3, (ty + 1) * T - 28, 10, 28, 4, 2, 400); this.st = 'walk'; this.timer = Math.floor(rnd(0, 30)); this.face = -1; this.vy = 0; }
    update() {
      super.update();
      const p = W.player, dx = p.cx - this.cx;
      if (!this.onScreen(24)) { this.vx = 0; this.physics(); return; }
      this.timer++;
      if (this.st === 'walk') {
        this.face = Math.sign(dx) || this.face;
        this.vx = this.timer % 28 < 10 && this.groundAhead(this.face) ? this.face * 1.1 : 0; // ruckartig: Schub, Pause
        if (this.timer > 30 && Math.abs(dx) < 54 && Math.abs(p.feet - (this.y + this.h)) < 24) { this.st = 'wind'; this.timer = 0; this.vx = 0; Audio8.sfx('creak', this.cx); }
      } else if (this.st === 'wind') {
        this.vx = 0;
        if (this.timer > 22) { this.st = 'lunge'; this.timer = 0; this.vx = this.face * 3.2; this.vy = -2.2; Audio8.sfx('whoosh', this.cx); }
      } else if (this.timer > 8 && this.onGround) { this.st = 'walk'; this.timer = -24; this.vx = 0; }
      else this.vx *= 0.97;
      if (this.physics()) this.vx = 0;
      this.touch();
    }
    draw(ctx) {
      const f = this.face, x = Math.round(this.cx - W.cam.x) + (this.st === 'wind' ? ((this.t >> 1) & 1) * 2 - 1 : 0), y = Math.round(this.y + this.h - W.cam.y), fl = this.flash;
      const P = typeof Puppen !== 'undefined' && Puppen.S; // Blender-Holzpuppe (puppen.js)
      if (P) {
        ctx.fillStyle = 'rgba(200,200,220,0.5)'; for (let k = 0; k < 7; k++) ctx.fillRect(x + Math.round(Math.sin((this.t + k * 5) * 0.12) * 1.5), y - 31 - k, 1, 1); // abgerissener Faden
        const s = this.st === 'lunge' ? P.lunge : this.st === 'wind' ? P.wind : P.walk[this.st === 'walk' && this.vx !== 0 ? (this.t >> 2) & 1 : 0];
        this.spr(ctx, s, f < 0, this.st === 'wind' ? ((this.t >> 1) & 1) * 2 - 1 : 0, 0, fl); return;
      }
      const R = (a, b, w, h, c) => { ctx.fillStyle = fl ? '#fcfcfc' : c; ctx.fillRect(f > 0 ? x + a : x - a - w, y + b, w, h); };
      const WD = '#c89c64', WL = '#e8c088', JT = '#8c6438', st = this.st, step = st === 'walk' && this.vx !== 0 ? (this.t >> 2) & 1 : 0;
      ctx.fillStyle = 'rgba(200,200,220,0.5)'; for (let k = 0; k < 7; k++) ctx.fillRect(x + Math.round(Math.sin((this.t + k * 5) * 0.12) * 1.5), y - 36 - k, 1, 1); // abgerissener Faden
      R(-4 - step, -9, 2, 9, WD); R(2 + step, -9, 2, 9, WD); R(-4 - step, -10, 2, 2, JT); R(2 + step, -10, 2, 2, JT); R(-5 - step, -1, 4, 1, '#2c1c10'); R(1 + step, -1, 4, 1, '#2c1c10'); // Beine, Knie, Schuhe
      R(-5, -20, 10, 11, '#7c1c1c'); R(-5, -20, 10, 1, '#a83030'); R(0, -18, 1, 1, '#f8b800'); R(0, -15, 1, 1, '#f8b800'); R(0, -12, 1, 1, '#f8b800'); R(-5, -10, 10, 1, '#3c0c0c'); // Jacke mit Messingknöpfen
      if (st === 'lunge') { R(4, -19, 7, 2, WD); R(10, -19, 2, 2, WL); } // Arme nach vorn
      else { const sw = st === 'wind' ? -3 : step; R(-7, -19 + sw, 2, 8, WD); R(5, -19 - sw, 2, 8, WD); R(-7, -12 + sw, 2, 2, JT); R(5, -12 - sw, 2, 2, JT); }
      R(-1, -22, 3, 2, JT); // Hals
      R(-4, -30, 8, 8, WD); R(-4, -30, 8, 1, WL); R(-4, -23, 8, 1, JT); // Holzkopf
      R(0, -27, 2, 2, '#140c08'); R(3, -27, 1, 2, '#140c08'); R(0, -27, 1, 1, '#fcfcfc'); R(-1, -25, 2, 1, '#e86060'); R(1, -24, 3, 1, '#5c2c18'); // Knopfaugen, Wange, Mund
      R(-2, -29, 1, 3, '#8c6438'); // Riss im Holz
      R(-5, -33, 10, 3, '#a81c1c'); R(-4, -34, 8, 1, '#c83030'); R(2, -31, 5, 1, '#1c1414'); R(-1, -33, 2, 1, '#f8b800'); // Gepäckträgermütze mit Schild
    }
  }
  // ---------------- Der Zugführer (Zwischengegner im Lokschuppen) ----------------
  // Riesige Schaffnerpuppe aus Holz (Blender, img/cond3d.png, zwölf Posen). Ruckt heran, holt mit der Fahrkartenzange aus und
  // stürmt durch die Halle, wirft Glut aus der Laterne im Bogen und pfeift: eine Druckwelle läuft über den Boden (drüberspringen).
  // Ab halber Energie schneller, mehr Glut, und der Pfiff ruft zwei Puppen. Bild je Pose: [x, y, w, h, Anker x, Anker y,
  // Zange x/y, Laterne x/y]; ohne Bild bleibt eine schlichte Ersatzfigur.
  const K3C = {"idle0":[0,0,30,68,12,66,25,25,16,49],"idle1":[31,0,30,68,12,66,26,23,17,49],"walk0":[62,0,34,67,15,66,30,22,12,46],"walk1":[97,0,30,68,12,65,25,25,12,48],"walk2":[128,0,40,66,21,66,34,30,33,49],"walk3":[169,0,35,67,17,65,31,25,17,48],"raise":[205,0,37,84,26,82,4,17,27,65],"lunge":[0,85,46,62,12,60,41,24,9,33],"swing0":[47,85,34,68,18,66,30,23,5,38],"swing1":[82,85,48,68,13,66,26,36,42,8],"whistle":[131,85,30,68,18,67,4,15,22,50],"slump":[162,85,48,49,21,48,16,37,14,20]};
  let k3c = null;
  if (on) {
    const img = new Image();
    img.onload = () => { const out = {}; for (const k in K3C) { const r = K3C[k], c = Sprites.canvas(r[2], r[3]); c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); out[k] = Sprites.fromCanvas(c, true); } k3c = out; };
    img.src = 'img/cond3d.png?v=' + (window.BUILD || '');
  }
  class CondWave extends Ent { // Pfiff: Druckwelle aus Dampf läuft über den Boden bis an den Rand der Arena
    constructor(x, feet, vx, x0, x1) { super(x - 6, feet - 14, 12, 14); this.kind = 'eproj'; this.vx = vx; this.x0 = x0; this.x1 = x1; this.unstoppable = true; this.dmg = 2; }
    update() {
      this.t++; this.x += this.vx;
      if (this.x < this.x0 - 12 || this.x > this.x1 || this.t > 240) this.dead = true;
      const p = W.player;
      if (p.alive && Phys.overlap(this, p)) p.hurt(this.dmg, this.cx);
      if (this.t % 3 === 0) W.spawn(new Particle(this.cx, this.y + this.h - 2, -this.vx * 0.2, rnd(-1.2, -0.4), '#d8d8e8', 20, 2, 0.04));
    }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y + this.h - W.cam.y), d = Math.sign(this.vx);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#a8a8bc' : '#f0f0fc'; ctx.fillRect(x - d * k * 3 - 1, y - 14 + k * 2, 3, 14 - k * 2); }
    }
  }
  class Conductor extends Boss {
    constructor(ax, aw) {
      const gy = (W.room.h - 2) * T;
      super(ax + aw - 64, gy - 60, 24, 60, 26, 3); // steht hinten im Schuppen, der Held kommt von links
      this.ax = ax; this.aw = aw; this.gy = gy; this.mini = true; this.score = 6000; this.nameKey = 'bossConductor'; this.music = 'boss';
      this.face = -1; this.state = 'intro'; this.timer = 0; this.ph2 = false; this.lootY = gy - 40; this.walkF = 0; this.moving = false;
    }
    key() {
      const s = this.state, t = this.timer;
      if (this.dying) return 'slump';
      if (s === 'intro' || s === 'whistle') return 'whistle';
      if (s === 'raise' || s === 'lunge') return s;
      if (s === 'swing') return t < 18 ? 'swing0' : 'swing1';
      if (s === 'walk' && this.moving) return 'walk' + ((this.walkF >> 2) & 3);
      return (this.t >> 5) & 1 ? 'idle1' : 'idle0';
    }
    pt(i) { const r = K3C[this.key()], fl = this.face < 0, px = r[6 + i * 2], py = r[7 + i * 2]; return { x: this.cx + (fl ? r[4] - px : px - r[4]), y: this.y + this.h + py - r[5] }; }
    go(s) { this.state = s; this.timer = 0; }
    say(k, col) { W.popup(clamp(this.cx, W.cam.x + 90, W.cam.x + View.w - 90), this.y - 12, tr(k), col); } // Ruf im Bild halten
    update() {
      this.tick();
      if (this.dying) { this.y = this.gy - this.h; return this.updateDeath(110); }
      const p = W.player, dx = p.cx - this.cx, sp = this.ph2 ? 1.35 : 1;
      if (!this.ph2 && this.hp <= this.maxHp / 2) { // Phase 2: schneller, mehr Glut, der Pfiff ruft Puppen
        this.ph2 = true; W.flash = 8; W.shake = Math.max(W.shake, 12); Audio8.sfx('roar'); Audio8.tempo(1.1); Input.rumble(0.6, 0.5, 400);
        this.say('bossConductorRage', '#fc7460');
      }
      this.moving = false;
      if (this.state === 'intro') {
        if (this.timer === 12) { Audio8.sfx('bell'); this.say('bossConductorShout', '#f8b800'); }
        if (this.timer > 70) this.go('walk');
      } else if (this.state === 'walk') {
        this.face = Math.sign(dx) || this.face;
        if (this.timer % 24 < 12 && Math.abs(dx) > 30) { this.x += this.face * 1.1 * sp; this.moving = true; this.walkF++; } // ruckartig wie eine Puppe
        if (this.timer > (this.ph2 ? 50 : 80)) {
          const r = Math.random();
          this.go(Math.abs(dx) < 110 ? (r < 0.55 ? 'raise' : r < 0.75 ? 'swing' : 'whistle') : (r < 0.5 ? 'swing' : r < 0.75 ? 'whistle' : 'raise'));
          if (this.state === 'raise') Audio8.sfx('creak', this.cx);
        }
      } else if (this.state === 'raise') { // ausholen (Zange über dem Kopf), dann quer durch die Halle
        this.face = Math.sign(dx) || this.face;
        if (this.timer > (this.ph2 ? 16 : 26)) { this.go('lunge'); Audio8.sfx('whoosh', this.cx); W.shake = Math.max(W.shake, 4); }
      } else if (this.state === 'lunge') {
        this.x += this.face * 4.4 * sp;
        if (this.timer % 3 === 0) W.dust(this.cx - this.face * 10, this.y + this.h, 2);
        const tp = this.pt(0);
        if (p.alive && Phys.overlap({ x: tp.x - 8, y: tp.y - 8, w: 16, h: 16 }, p)) p.hurt(this.dmg, this.cx);
        if (this.timer > 30 || this.x <= this.ax + 3 || this.x + this.w >= this.ax + this.aw - 3) { this.go('recover'); W.shake = Math.max(W.shake, 6); Audio8.sfx('wall', this.cx); }
      } else if (this.state === 'recover') { if (this.timer > (this.ph2 ? 26 : 44)) this.go('walk'); } // verschnauft: Gelegenheit
      else if (this.state === 'swing') {
        if (this.timer === 18) { // Laterne: Glut im Bogen auf den Helden
          const l = this.pt(1), n = this.ph2 ? 5 : 3;
          for (let i = 0; i < n; i++) W.spawn(new EProj('fire', l.x, l.y, dx * (0.45 + i * 0.35 / n) / 48 + rnd(-0.3, 0.3), -3.4 - i * 0.2, 0.14, this.dmg));
          Audio8.sfx('fire', this.cx);
        }
        if (this.timer > 40) this.go('walk');
      } else if (this.state === 'whistle') {
        if (this.timer === 16) {
          Audio8.sfx('bell'); W.shake = Math.max(W.shake, 6);
          for (const d of [-1, 1]) W.spawn(new CondWave(this.cx, this.y + this.h, d * (this.ph2 ? 3 : 2.4), this.ax, this.ax + this.aw));
          if (this.ph2 && W.ents.filter(e => e instanceof Puppet && !e.dead).length < 2) for (const tx of [this.ax / T + 1, (this.ax + this.aw) / T - 2]) W.spawn(new Puppet(Math.round(tx), Math.round(this.gy / T) - 1));
        }
        if (this.timer > 44) this.go('walk');
      }
      this.x = clamp(this.x, this.ax + 2, this.ax + this.aw - this.w - 2);
      this.touch();
    }
    lightUp(L, cx, cy) { if (this.dying) return; const l = this.pt(1); L.push({ x: l.x - cx, y: l.y - cy, r: 26 + Math.sin(this.t * 0.2) * 3, c: [252, 90, 40], a: 0.6 }); }
    draw(ctx) {
      const X = Math.round(this.cx - W.cam.x), F = Math.round(this.y + this.h - W.cam.y), fl = this.face < 0, k = this.key(), s = k3c && k3c[k];
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(X, F - 1, 18, 3, 0, 0, Math.PI * 2); ctx.fill(); // Schatten
      const shake = this.dying ? ((this.t >> 1) & 1) * 2 - 1 : this.state === 'raise' ? ((this.t >> 1) & 1) : 0;
      if (s) { const r = K3C[k]; Sprites.draw(ctx, s, X - (fl ? r[2] - r[4] : r[4]) + shake, F - r[5], fl, this.flash); return; }
      ctx.fillStyle = this.flash ? '#fcfcfc' : '#1c2848'; ctx.fillRect(X - 12, F - 60, 24, 60); ctx.fillStyle = '#c89c64'; ctx.fillRect(X - 7, F - 74, 14, 14); // Ersatzfigur
    }
  }
  if (on && typeof BOSSES !== 'undefined') BOSSES.conductor = Conductor;
  // Dampfstiefel (Relikt, Lohn des Zugführers): ↑ + DASH am Boden = Supersprung – eine Dampfsäule trägt den Helden gut acht
  // Kacheln senkrecht hinauf (steuerbar nach links und rechts), danach ist der Doppelsprung noch frei. An der Decke prallt er ab.
  const SUPER_T = 22, SUPER_V = 6;
  function superJump(p) {
    p.superT = SUPER_T; p.vy = 0; p.onGround = false; p.jumping = true; p.canDouble = true; p.dashT = 0; p.setCrouch(false);
    Audio8.sfx('whoosh'); Audio8.sfx('djump'); Input.rumble(0.4, 0.3, 140); W.shake = Math.max(W.shake, 3);
    for (let i = 0; i < 14; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.feet - rnd(0, 4), rnd(-1.4, 1.4), rnd(-0.6, 0.2), i % 2 ? '#e8e8f4' : '#a8a8bc', 30, 2, -0.02));
  }
  function superUpdate(p) {
    const I = Input.held, tx = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    if (p.inv > 0) p.inv--;
    p.superT--;
    if (tx) p.face = tx;
    Phys.moveX(p, tx * 1.5);
    const r = Phys.moveY(p, -SUPER_V);
    if (p.superT % 2 === 0) W.spawn(new Particle(p.cx + rnd(-3, 3), p.feet, rnd(-0.3, 0.3), rnd(0.6, 1.4), '#d8d8e8', 18, 2, 0)); // Dampfspur
    if (r === -1 || p.superT <= 0) { p.superT = 0; p.vy = r === -1 ? 0.5 : -2.4; }
    p.onGround = false; p.state = 'normal'; p.clampRoom(); p.walkT++;
  }
  function drawRoomDoor(d, ctx, edge) { // Zimmertür 13: Mahagoni mit Füllungen, Messingschild, Schild „Bitte nicht stören“ am Knauf (edge: Randausgang, ohne ↑)
    const x = Math.round(d.x - W.cam.x), y = Math.round(d.y - W.cam.y), cx = x + 16, bot = y + d.h, open = gateOpen(d.d), t = d.t;
    doorBlock(ctx, cx, bot, 3, 4);
    ctx.fillStyle = '#2c1206'; ctx.fillRect(cx - 13, y + 2, 26, bot - y - 2); ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 13, y + 2, 26, 1);
    ctx.fillStyle = '#5c2810'; ctx.fillRect(cx - 11, y + 4, 22, bot - y - 4);
    ctx.fillStyle = '#3c1c08'; ctx.fillRect(cx - 9, y + 19, 18, 8); ctx.fillRect(cx - 9, y + 29, 18, 12); ctx.fillStyle = '#7c3c18'; ctx.fillRect(cx - 9, y + 19, 18, 1); ctx.fillRect(cx - 9, y + 29, 18, 1);
    ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 8, y + 6, 16, 10); ctx.fillStyle = '#7c5414'; ctx.fillRect(cx - 8, y + 15, 16, 1);
    Font.draw(ctx, '13', cx, y + 7, '#2c1206', { align: 'center' });
    ctx.fillStyle = '#f8b800'; ctx.fillRect(cx + 7, y + 25, 2, 2); // Knauf
    ctx.fillStyle = '#a81c28'; ctx.fillRect(cx + 6 + ((t >> 6) & 1 ? 1 : 0), y + 27, 5, 7); ctx.fillStyle = '#fce0a8'; ctx.fillRect(cx + 7 + ((t >> 6) & 1 ? 1 : 0), y + 29, 3, 1); ctx.fillRect(cx + 7 + ((t >> 6) & 1 ? 1 : 0), y + 31, 3, 1);
    const p = W.player;
    if (!edge && Math.abs(p.cx - d.cx) < 14 && Math.abs(p.feet - (d.y + d.h)) < 8) Font.draw(ctx, '↑', cx - 2, y - 12 + Math.round(Math.sin(t * 0.12) * 2), open ? '#fcfcfc' : '#8c8c9c', { shadow: '#000' });
  }
  // ---------------- Spiegelkabinett: der Doppelgänger und der Schattenzwilling ----------------
  // Schattenbild eines Heldenbilds: dunkelviolett eingefärbt, die Zeichnung schimmert durch (je Bild und Richtung einmal erzeugt)
  const tintCache = new WeakMap();
  function shadowOf(spr, flip) {
    let e = tintCache.get(spr);
    if (!e) { e = {}; tintCache.set(spr, e); }
    const k = flip ? 'f' : 'c';
    if (!e[k]) {
      const src = spr[k], c = Sprites.canvas(src.width, src.height), x = c.getContext('2d');
      x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(34,8,58,0.8)'; x.fillRect(0, 0, c.width, c.height);
      e[k] = c;
    }
    return e[k];
  }
  function drawShadow(ctx, spr, cx, feet, flip, alpha = 1) { // wie Player.draw: Bild am Mittelpunkt, Füße unten
    ctx.globalAlpha = alpha;
    ctx.drawImage(shadowOf(spr, flip), Math.round(cx - 8 - (spr.mx || 0) - W.cam.x) - spr.pad, Math.round(feet - spr.h - W.cam.y) - spr.pad);
    ctx.globalAlpha = 1;
  }
  const heroLen = () => { const p = W.player; return Math.max(26, p.wlen || 26); }; // Reichweite der Heldenwaffe
  class ShadowShard extends Ent { // Schattendolch (Doppelgänger, Phase 2): fliegt gerade, dreht sich
    constructor(x, y, vx) { super(x - 4, y - 2, 8, 4); this.kind = 'eproj'; this.vx = vx; this.dmg = 2; }
    update() { this.t++; this.x += this.vx; if (!this.onScreen(16) || this.t > 160) this.dead = true; const p = W.player; if (p.alive && Phys.overlap(this, p)) { p.hurt(this.dmg, this.cx); this.dead = true; } }
    draw(ctx) { const x = Math.round(this.cx - W.cam.x), y = Math.round(this.cy - W.cam.y), d = Math.sign(this.vx); ctx.fillStyle = '#5c2c8c'; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillStyle = '#d8b0fc'; ctx.fillRect(x + d * 3, y - 1, 2, 2); ctx.fillStyle = 'rgba(160,100,220,0.4)'; ctx.fillRect(x - d * 8, y, 6, 1); }
  }
  class Doppel extends Boss {
    constructor(ax, aw) {
      const gy = (W.room.h - 2) * T;
      super(ax + aw - 58, gy - 28, 10, 28, 30, 3); // tritt aus dem Spiegel rechts in der Arena
      this.ax = ax; this.aw = aw; this.gy = gy; this.mini = true; this.score = 7000; this.nameKey = 'bossDoppel'; this.music = 'boss2';
      this.face = -1; this.state = 'appear'; this.timer = 0; this.ph2 = false; this.lootY = gy - 40; this.vx = 0; this.vy = 0; this.onGround = true;
      this.cd = 40; this.jumps = 0; this.walkT = 0; this.trail = []; this.atkT = 0; this.atkId = 0; this.lastPlayerAtk = 0;
    }
    get H() { return HEROES.get(Options.character); }
    vulnerable() { return this.state !== 'appear' && this.state !== 'dodge'; }
    say(k, col) { W.popup(clamp(this.cx, W.cam.x + 90, W.cam.x + View.w - 90), this.y - 14, tr(k), col); }
    go(s) { this.state = s; this.timer = 0; }
    hit(dmg, id) { const r = super.hit(dmg, id); if (r && !this.dying) { this.vx = -this.face * 1.6; this.vy = Math.min(this.vy, -1.2); } return r; }
    spr() {
      const H = this.H;
      if (this.dying || this.state === 'hurt') return H.hurt;
      if (this.atkT) return H.atk[this.atkT < 7 ? 0 : this.atkT < 12 ? 1 : 2];
      if (this.state === 'dodge') return H.dash;
      if (!this.onGround) return this.vy < -1.2 ? H.jumpUp : this.vy < 1.3 ? H.jumpApex : H.jumpFall;
      if (Math.abs(this.vx) > 0.2) return H.walk[Math.floor(this.walkT / 5) % 8];
      return H.idle[Math.floor(this.t / 40) % 2];
    }
    update() {
      this.tick();
      if (this.dying) { this.vx = 0; return this.updateDeath(110); }
      const p = W.player, dx = p.cx - this.cx, dist = Math.abs(dx), reach = heroLen();
      if (!this.ph2 && this.hp <= this.maxHp / 2) { this.ph2 = true; W.flash = 10; W.shake = Math.max(W.shake, 12); Audio8.sfx('shatter'); Input.rumble(0.6, 0.5, 400); this.say('bossDoppelRage', '#d8b0fc'); }
      if (this.cd > 0) this.cd--;
      this.trail.push({ x: this.cx, feet: this.y + this.h, spr: this.spr(), face: this.face }); if (this.trail.length > 10) this.trail.shift();
      if (this.state === 'appear') { // steigt aus dem Spiegel
        if (this.timer === 20) this.say('bossDoppelShout', '#d8b0fc');
        if (this.timer > 70) this.go('stalk');
        return;
      }
      if (this.atkT) { // Hieb wie der Held: Ausholen, Treffer in Bild 12–17
        this.atkT++;
        if (this.atkT >= 12 && this.atkT <= 17) {
          const box = { x: this.face > 0 ? this.cx + 4 : this.cx - 4 - reach, y: this.y + 4, w: reach, h: 12 };
          if (p.alive && Phys.overlap(box, p)) p.hurt(this.dmg, this.cx);
        }
        if (this.atkT === 13) Audio8.sfx(W.player.sword ? 'whip' : 'crack', this.cx);
        if (this.atkT > 19) { this.atkT = 0; this.cd = this.ph2 ? 16 : 30; }
      } else if (this.state === 'dodge') { if (this.timer > 14) { this.go('stalk'); this.vx = 0; } }
      else {
        this.face = Math.sign(dx) || this.face;
        const want = dist > reach * 0.85 ? this.face : dist < reach * 0.5 ? -this.face : 0; // Abstand halten wie ein Fechter
        if (this.onGround) this.vx = want * (this.ph2 ? 1.7 : 1.45);
        if (want) this.walkT++;
        const pAtk = p.atkT > 0 && p.atkT < 5 && this.lastPlayerAtk !== p.atkId;
        if (pAtk) this.lastPlayerAtk = p.atkId;
        if (pAtk && dist < reach + 30 && this.onGround && Math.random() < (this.ph2 ? 0.5 : 0.35)) { // weicht aus: Rückwärts-Dash
          this.go('dodge'); this.vx = -this.face * 3.4; Audio8.sfx('whoosh', this.cx); W.dust(this.cx, this.y + this.h, 3);
        } else if (!this.cd && dist <= reach + 6 && Math.abs(p.feet - (this.y + this.h)) < 26) { this.atkT = 1; this.vx = 0; }
        else if (this.onGround && ((p.feet < this.y + this.h - 24 && dist < 90) || (this.timer % 140 === 139 && Math.random() < 0.5))) { this.vy = -4.3; this.onGround = false; this.jumps = 1; Audio8.sfx('djump', this.cx); }
        else if (!this.onGround && this.jumps === 1 && this.vy > 0.5 && p.feet < this.y && Math.random() < 0.04) { this.vy = -3.9; this.jumps = 2; W.puff(this.cx, this.y + this.h); }
        if (this.ph2 && this.timer % 210 === 200 && this.onGround) { // Schattendolche
          for (const dy of [-6, 0, 6]) W.spawn(new ShadowShard(this.cx, this.y + 12 + dy, this.face * (3 + Math.abs(dy) * 0.08)));
          Audio8.sfx('throw', this.cx);
        }
      }
      this.vy = Math.min(this.vy + 0.21, 4.2);
      if (Phys.moveX(this, this.vx) && this.state === 'dodge') this.vx = 0;
      const r = Phys.moveY(this, this.vy);
      if (r === 1) { this.onGround = true; this.vy = 0; this.jumps = 0; } else if (r === -1) this.vy = 0; else this.onGround = false;
      if (!this.atkT && this.state !== 'dodge' && this.onGround && Math.abs(this.vx) > 2) this.vx *= 0.7;
      this.x = clamp(this.x, this.ax + 2, this.ax + this.aw - this.w - 2);
      this.touch();
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.cy - cy, r: 26, c: [150, 80, 220], a: 0.35 }); }
    draw(ctx) {
      const feet = this.y + this.h, fl = this.face < 0, s = this.spr(), a = this.state === 'appear' ? Math.min(1, this.timer / 50) : 1;
      if (this.ph2) this.trail.forEach((t, i) => { if (i % 3 === 0) drawShadow(ctx, t.spr, t.x, t.feet, t.face < 0, 0.12 + i * 0.02); }); // Nachbilder
      if (this.flash) { Sprites.draw(ctx, s, Math.round(this.cx - 8 - (s.mx || 0) - W.cam.x), Math.round(feet - s.h - W.cam.y), fl, true); }
      else drawShadow(ctx, s, this.cx, feet + (this.dying ? 0 : 0), fl, this.dying ? Math.max(0, 1 - this.dying / 110) : a);
      if (!this.dying && a >= 1) { const ex = Math.round(this.cx + this.face * 2 - W.cam.x), ey = Math.round(feet - 25 - W.cam.y); ctx.fillStyle = '#fc3c3c'; ctx.fillRect(ex, ey, 1, 1); ctx.fillRect(ex + this.face * 2, ey, 1, 1); } // rote Augen
      if (this.atkT >= 9 && this.atkT <= 18) { // dunkle Waffe: Strich mit Glanz, ganz ausgestreckt ab Bild 12
        const len = this.atkT >= 12 ? heroLen() : heroLen() * 0.4, hx = Math.round(this.cx + this.face * 4 - W.cam.x), hy = Math.round(feet - 20 - W.cam.y);
        ctx.fillStyle = '#3c1c5c'; ctx.fillRect(this.face > 0 ? hx : hx - len, hy, len, 2); ctx.fillStyle = '#b080e8'; ctx.fillRect(this.face > 0 ? hx + len - 3 : hx - len, hy, 3, 1);
      }
      if (this.dying && this.dying % 9 === 1) for (let i = 0; i < 6; i++) W.spawn(new Particle(this.cx + rnd(-6, 6), this.y + rnd(0, 28), rnd(-1.4, 1.4), rnd(-2, -0.3), i % 2 ? '#d8e8fc' : '#8c6cbc', 30, 1, 0.12)); // Spiegelsplitter
    }
  }
  if (on && typeof BOSSES !== 'undefined') BOSSES.doppel = Doppel;
  if (on && typeof BOSSES !== 'undefined' && typeof Amtsschimmel !== 'undefined') BOSSES.amt = Amtsschimmel; // Amtsschimmel im Amt für Heldentaten (js/amt.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Frankiermaschine !== 'undefined') BOSSES.post = Frankiermaschine; // Frankiermaschine in der Hauptpoststelle (js/post.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Schreibtisch !== 'undefined') BOSSES.chef = Schreibtisch;        // Schreibtischtäter in der Chefetage (js/chef.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Sternbild !== 'undefined') BOSSES.stern = Sternbild;             // Sternbild in der Sternkuppel (js/stern.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Hauptmann !== 'undefined') BOSSES.hauptmann = Hauptmann;      // Wachhauptmann im Verlies (js/hauptmann.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Kettenhund !== 'undefined') BOSSES.hund = Kettenhund;
  if (on && typeof BOSSES !== 'undefined' && typeof AnglerFisch !== 'undefined') BOSSES.angler = AnglerFisch;
  if (on && typeof BOSSES !== 'undefined' && typeof Primadonna !== 'undefined') BOSSES.diva = Primadonna;
  if (on && typeof BOSSES !== 'undefined' && typeof Vitrina !== 'undefined') BOSSES.vitrina = Vitrina;
  if (on && typeof BOSSES !== 'undefined' && typeof Kunibert !== 'undefined') BOSSES.schrank = Kunibert;
  if (on && typeof BOSSES !== 'undefined' && typeof Kasimir !== 'undefined') BOSSES.hahn = Kasimir;
  if (on && typeof BOSSES !== 'undefined' && typeof Gustav !== 'undefined') BOSSES.olm = Gustav;                  // Grottenolm Gustav im Unterirdischen Kanal (js/olm.js)               // Kirchturmhahn Kasimir auf der Himmelsbrücke (js/kirchhahn.js)          // Kleiderschrank Kunibert in Zimmer 13 (js/schrank.js)            // Madame Vitrina in der Lichterpassage (js/vitrina.js)          // Primadonna Ottilie im Zuschauerraum (js/diva.js)       // Angler Anselm in der versunkenen Kapelle (js/angler.js)          // Kettenhund Brutus im Zwinger (js/hund.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Waldemar !== 'undefined') BOSSES.walross = Waldemar;               // Walross Waldemar im Eiskeller (js/walross.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Theobald !== 'undefined') BOSSES.theo = Theobald;
  if (on && typeof BOSSES !== 'undefined' && typeof Lunatus !== 'undefined') BOSSES.gaukler = Lunatus;                // Lunatus, der Mondgaukler, in der Mondfeste (js/gaukler.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Granitus !== 'undefined') BOSSES.waechter = Granitus;              // Pförtner Granitus im Moorpalast (js/waechter.js)               // Totengräber Theobald im Gruftgang (js/totengraeber.js)
  if (on && typeof BOSSES !== 'undefined' && typeof MannImMond !== 'undefined') BOSSES.mond = MannImMond;           // Mann im Mond im Krater (js/mond.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Reisswolf !== 'undefined') BOSSES.reiss = Reisswolf;     // Reißwolf im Aktenkeller (js/keller.js)
  if (on && typeof BOSSES !== 'undefined' && typeof GolemBoss !== 'undefined') BOSSES.golem = GolemBoss; // Steingolem im Golemstollen (js/golem.js)
  if (on && typeof BOSSES !== 'undefined' && typeof Kuckucksuhr !== 'undefined') BOSSES.kuckuck = Kuckucksuhr; // Kuckucksuhr links an der Zeigerkammer (js/glocken.js)
  // Spiegel im Kabinett: zeigen den Helden – solange der Doppelgänger lebt, mit Verzögerung (das Spiegelbild ist nicht ganz
  // bei der Sache), danach wieder brav. Der Doppelgänger selbst hat kein Spiegelbild.
  const mirrorHist = [];
  function drawMirror(ctx, d) {
    const p = W.player, g0 = k3pt('mirror', 0, d[1], d[2]), g1 = k3pt('mirror', 1, d[1], d[2]);
    const x0 = Math.round(g0.x - W.cam.x), y0 = Math.round(g0.y - W.cam.y), w = Math.round(g1.x - g0.x), h = Math.round(g1.y - g0.y);
    if (x0 > View.w || x0 + w < 0 || !p) return;
    const late = !mini[roomKey(W.stage, W.roomIdx)], h0 = late && mirrorHist.length > 14 ? mirrorHist[0] : null;
    const src = h0 || { x: p.cx, feet: p.feet, spr: p.batForm || p.mistForm || p.wolfForm ? null : p.sprite(), face: p.face };
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    if (src.spr && Math.abs(src.x - (g0.x + g1.x) / 2) < 30) { ctx.globalAlpha = 0.55; Sprites.draw(ctx, src.spr, Math.round(src.x - 8 - (src.spr.mx || 0) - W.cam.x), Math.round(src.feet - 2 - src.spr.h - W.cam.y), src.face > 0); ctx.globalAlpha = 1; }
    ctx.fillStyle = 'rgba(90,120,170,0.18)'; ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = 'rgba(220,235,255,0.22)'; for (let k = 0; k < h; k++) ctx.fillRect(x0 + Math.round(k * 0.6) - 4 + ((W.frame >> 3) % 40) - 10, y0 + k, 2, 1); // Glanzstreifen
    ctx.restore();
  }
  // ---------------- Unterwasser (Relikt „Taucherhelm“) ----------------
  // Mit dem Helm ertrinkt der Held nicht mehr: im Wasser (Kachel ~ oder unter der Wasserlinie eines Raums, def.waterLine) sinkt
  // er langsam, jeder Sprung ist ein Schwimmzug, er bewegt sich gebremst; am Boden des Beckens bleibt er stehen. Ohne Helm
  // ist Wasser wie bisher gefährlich, unter einer Wasserlinie ertrinkt er (zurück an den letzten sicheren Platz).
  const inWater = (p) => { const r = W.room; return (r.waterLine !== undefined && p.feet - 10 > r.waterLine * T) || Phys.tile(Math.floor(p.cx / T), Math.floor((p.feet - 6) / T)) === '~'; };
  function swimUpdate(p, up, a) {
    const x0 = p.x;
    p.canDouble = true; // jeder Sprung im Wasser ist ein Schwimmzug
    if (p.vy > 1.3) p.vy = 1.3;
    p.wallDir = () => 0; p.wallT = 0; p.wallSlide = 0; // im Wasser kein Wandsprung (der schob den Helden vom Ufer weg, statt hinauf)
    up.apply(p, a);
    delete p.wallDir;
    p.x = x0 + (p.x - x0) * 0.75; // Wasser bremst
    if (p.vy < -2.8) p.vy = -2.8; if (p.vy > 1.3) p.vy = 1.3;
    if (p.feet > W.room.h * T - 1) { p.y = W.room.h * T - 1 - p.h; p.vy = Math.min(0, p.vy); } // Grund des Beckens
    // Ausstiegshilfe: wer zum Ufer drückt und mit den Füßen höchstens gut eine Kachel unter der Uferkante schwimmt, steigt hinaus
    // (ein Schwimmzug reichte vorher nur bis knapp unter die Kante, am Ufer blieb man im Becken gefangen)
    const I = Input.held, dir = I.right ? 1 : I.left ? -1 : 0;
    if (dir && p.state === 'normal') {
      const col = Math.floor((dir > 0 ? p.x + p.w + 1 : p.x - 2) / T), row = Math.floor((p.feet - 2) / T), top = row * T;
      if (Phys.solidTile(col, row) && !Phys.solidTile(col, row - 1) && !Phys.solidTile(col, row - 2) && p.feet - top <= 22 && p.feet - top > 0) {
        p.y = top - p.h; p.vy = 0; p.x += dir * 3; p.onGround = false; W.dust(p.cx, p.feet, 2); Audio8.sfx('splash', p.cx);
      }
    }
    if ((W.frame % 18) === 0) W.spawn(new Particle(p.cx + p.face * 3, p.y + 6, rnd(-0.2, 0.2), -0.6, '#a4e4fc', 40, 1, -0.01)); // Luftblasen
  }
  class Jelly extends Enemy { // Qualle: pulst nach oben, sinkt langsam, treibt auf den Helden zu, leuchtet
    constructor(tx, ty) { super(tx * T + 2, ty * T, 12, 12, 2, 2, 300); this.vx = 0; this.vy = 0.3; this.ph = Math.floor(rnd(0, 60)); }
    update() {
      super.update();
      const p = W.player, top = (W.room.waterLine || 0) * T + 4;
      if ((this.t + this.ph) % 70 === 0) this.vy = -1.4; // Pulsschlag
      this.vy = Math.min(0.35, this.vy + 0.03);
      this.vx += (Math.sign(p.cx - this.cx) * 0.25 - this.vx) * 0.02;
      this.x += this.vx; this.y += this.vy;
      if (this.y < top) { this.y = top; this.vy = 0.2; }
      if (this.y + this.h > (W.room.h - 2) * T) { this.y = (W.room.h - 2) * T - this.h; this.vy = -0.6; }
      this.touch();
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.cy - cy, r: 18, c: [216, 128, 252], a: 0.45 }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y - W.cam.y), t = this.t + this.ph, sq = (t % 70) < 10 ? 1 : 0, fl = this.flash;
      const A = typeof Kleinvieh !== 'undefined' && Kleinvieh.S; // HD-3D-Qualle aus Blender (kleinvieh.js): Puls zieht die Glocke breit, sonst schwingen die Tentakel
      if (A) { const s = A.qualle[sq ? 'sq' : ((t >> 4) & 1) ? 'b' : 'a']; ctx.globalAlpha = 0.82; this.ds(ctx, s, Math.round(this.cx - s.w / 2 - W.cam.x), Math.round(this.y - 3 - W.cam.y), false, !!fl); ctx.globalAlpha = 1; return; }
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = fl ? '#fcfcfc' : '#c870e8'; ctx.fillRect(x - 6 + sq, y + sq, 12 - sq * 2, 6); ctx.fillRect(x - 4, y - 2 + sq, 8, 2);
      ctx.fillStyle = fl ? '#fcfcfc' : '#f0b8fc'; ctx.fillRect(x - 3, y - 1 + sq, 4, 2);
      ctx.fillStyle = '#e8a0fc'; for (let k = 0; k < 4; k++) { const tx = x - 5 + k * 3 + Math.round(Math.sin(t * 0.15 + k) * 1.5); ctx.fillRect(tx, y + 6, 1, 4 + (k % 2) * 3); }
      ctx.globalAlpha = 1;
    }
  }
  class CastleWater extends Ent { // Wasser über der Wasserlinie: Tönung, Wellenkante, Lichtstrahlen, Tang, Blasen (zeichnet über allem)
    constructor(line) { super(0, 0, 1, 1); this.kind = 'fx'; this.line = line; this.noWrap = true; }
    update() { this.t++; if (this.t % 9 === 0) W.spawn(new Particle(W.cam.x + rnd(0, View.w), W.cam.y + 208, rnd(-0.1, 0.1), -rnd(0.4, 0.9), '#a4e4fc', 260, 1, 0)); }
    draw(ctx) {
      const y0 = Math.round(this.line * T - W.cam.y), t = this.t, w = View.w, kelp = [3, 9, 18, 27, 38, 44, 51, 60];
      for (const kx of kelp) { // Tang vom Grund
        const bx = Math.round(kx * T + 8 - W.cam.x), by = Math.round((W.room.h - 2) * T - W.cam.y);
        if (bx < -20 || bx > w + 20) continue;
        for (let k = 0; k < 22; k++) { ctx.fillStyle = k % 4 ? '#1c5c3c' : '#2c7c4c'; ctx.fillRect(bx + Math.round(Math.sin(t * 0.04 + k * 0.35 + kx) * k * 0.25), by - k * 3, 2, 3); }
      }
      if (y0 >= 208) return;
      const top = Math.max(0, y0);
      ctx.fillStyle = 'rgba(20,70,150,0.32)'; ctx.fillRect(0, top, w, 208 - top);
      ctx.fillStyle = 'rgba(120,200,255,0.06)'; // Lichtstrahlen von der Oberfläche
      for (let k = 0; k < 5; k++) { const sx = ((k * 83 + t * 0.3) % (w + 60)) - 30; ctx.beginPath(); ctx.moveTo(sx, top); ctx.lineTo(sx + 14, top); ctx.lineTo(sx + 44, 208); ctx.lineTo(sx + 24, 208); ctx.closePath(); ctx.fill(); }
      if (y0 > -4) { ctx.fillStyle = '#7cd0fc'; for (let X = 0; X < w; X += 2) ctx.fillRect(X, y0 + Math.round(Math.sin((X + W.cam.x) * 0.08 + t * 0.06) * 1.5), 2, 1); ctx.fillStyle = 'rgba(200,240,255,0.35)'; ctx.fillRect(0, y0 + 2, w, 1); }
    }
  }
  // Aufzug hinter einem besiegten Boss (def.lift: Spalte, untere und obere Standreihe) – fährt in den Schacht oben
  const spawnLift = (def) => { if (def.lift) W.platforms.push(W.spawn(new Elevator(def.lift))); };
  function spawnRelics(s, r, def, arrive) {
    const here = ([R]) => same(ref(R), s, r);
    if (boss[roomKey(s, r)] && !Rausch.on) spawnLift(def);
    for (const e of RELIC_AT) if (here(e) && !rel(e[1])) W.spawn(new RelicStone(e[1], e[2], e[3]));
    for (const [R, k] of BOSS_RELIC) if (same(ref(R), s, r) && boss[roomKey(s, r)] && !rel(k)) W.spawn(new RelicStone(k, def.w - 10, def.start.y));
    for (const [R, k, x, y, F] of MINI_RELIC) {
      const a = ref(R);
      if (rel(k) || !a || !mini[roomKey(a.s, a.r)]) continue;
      if (here([R])) W.spawn(new RelicStone(k, x, y)); else if (F && here(F)) W.spawn(new RelicStone(k, F[1], F[2]));
    }
    for (const d of doorsOf(s, r)) {
      if (!d.gate || !d.gate.crack || crack[d.gate.crack]) continue;
      const p = arrive && arrive.place;
      if (p && typeof p === 'object' && p.x === d.place.x && p.y === d.place.y && p.e === d.place.e) { // von der anderen Seite her: das Gestein bricht von innen
        crack[d.gate.crack] = 1; save(); Audio8.sfx('crumble'); W.shake = Math.max(W.shake, 8); continue;
      }
      const u = isEdge(d.place) ? edgeSpot(def, d.place) : upSpot(def, d.place); W.spawn(new CrackedSeal(d.gate.crack, u.cx, u.feet));
    }
  }
  const atChamber = (c, p) => p.onGround && Math.abs(p.cx - (c.x + 1) * T) < 14 && Math.abs(p.feet - (c.y + 1) * T) < 8;
  let planT = 0; // Warpkammer: gleich wird der Plan ihres Schlossteils eingezeichnet
  let inSave = null; // Schlüssel der Speicherkammer, in der der Held gerade steht (erst nach dem Verlassen wieder speichern)
  function saveAt(c) {
    const p = W.player;
    p.hp = p.maxHp; mp = mpMax(); if (!Options.infHearts) p.hearts = Math.max(p.hearts, 10);
    const ok = writeSave(c);
    W.checkpoint = { stage: c.s, room: c.r, cx: (c.x + 1) * T, feet: (c.y + 1) * T };
    Game.note(ok ? 'castleSaved' : 'castleSaveFail'); Audio8.sfx('checkpoint'); Audio8.sfx('heart'); Input.rumble(0.3, 0.2, 150);
    const e = W.ents.find(o => o instanceof CastleChamber && o.c.key === c.key);
    if (e) e.pulse = 40;
    for (let i = 0; i < 18; i++) W.spawn(new Particle((c.x + 1) * T + rnd(-10, 10), (c.y + 1) * T - rnd(4, 40), rnd(-0.4, 0.4), rnd(-1.4, -0.3), i % 2 ? '#c8a860' : '#fce0a8', 46, 1, 0));
  }

  // nach jedem Raumaufbau (Tür, Kapitelstart, Wiedereinstieg nach dem Tod): Türen setzen, besiegte Bosse fernhalten,
  // bei Ankunft den Helden an die Tür stellen
  let guard = false, push = 0, lastX = 0, lockT = 0, roomT = 0;
  let nearGate = null, nearT = 0, gateT = 0; // Hinweis auf eine nahe Kammer; Frist bis zum Rückweg-Portal nach einem Fund
  function settle(arrive) {
    const s = W.stage, r = W.roomIdx, def = S()[s].rooms[r], key = roomKey(s, r);
    if (W.player) W.player.superT = 0;
    crumbling.clear(); // neuer Raum: bröckelnde Simse vergessen (das Raster ist ohnehin frisch)
    if (S()[s].id === 1 && r === 2 && !(rel('dash') && rel('ring'))) for (let x = 40; x <= 41; x++) W.room.grid[12][x] = '^'; // Eishöhle: Lücke zur Eisrutsche erst mit Dash und Enterhaken
    if (W.player && (W.player.batForm || W.player.mistForm || W.player.wolfForm)) { W.player.batForm = false; W.player.mistForm = false; W.player.wolfForm = false; W.player.h = HERO_H; } // Raumwechsel: wieder in Menschengestalt (reset hat Ort und Größe gesetzt)
    if (boss[key] && s < S().length - 1 && !Rausch.on) W.room.arena = null; // Bossarena: Boss besiegt, der Raum ist frei (außer im Bossrausch)
    if (mini[key] && !Rausch.on) W.miniDone[s + ':' + r] = true;
    W.ents = W.ents.filter(e => !(e instanceof CastleDoor) && !(e instanceof BoltLever) && !(e instanceof CastleChamber) && !(e instanceof CastleNPC) && !(e instanceof CastleLoot) && !(e instanceof CastleGrate) && !(e instanceof CastleDecor) && !(e instanceof Puppet));
    if (hasTraum()) W.ents = W.ents.filter(e => !(e instanceof Traum.Feuer) && !(e instanceof Traum.Nebel) && !(e instanceof Traum.Botschaft) && !(typeof Laby !== 'undefined' && e instanceof Laby.Spiegel));
    if (def.decor) W.ents.unshift(new CastleDecor(def.decor)); // Blender-Modelle ganz hinten (vor Türen und Figuren)
    for (const [x, y] of def.puppets || []) W.spawn(new Puppet(x, y)); // Puppen im Bahnhof
    W.ents = W.ents.filter(e => !(e instanceof CastleWater) && !(e instanceof Jelly));
    if (def.waterLine !== undefined) W.spawn(new CastleWater(def.waterLine)); // Wasser-Ebene über allem
    for (const [x, y] of def.jellies || []) W.spawn(new Jelly(x, y)); // Quallen
    for (const d of doorsOf(s, r)) W.spawn(new CastleDoor(d, def));
    for (const d of doorsOf(s, r)) if (isHatch(d)) { hatchSet(d, d.place.e === 'T' && gateOpen(d)); if (!d.gate.far) W.spawn(new BoltLever(d, def)); } // Abkürzung: Klappe und Hebel
    for (const g of def.grates || []) W.spawn(new CastleGrate(g)); // Gitter (nur Nebel kommt durch)
    for (const c of chambersOf(s, r)) W.spawn(new CastleChamber(c));
    if (typeof Kammertor !== 'undefined') { // leuchtende Tore vor den Kammern; die erste noch unbekannte Kammer meldet sich einmal unten im Bild
      W.ents = W.ents.filter(e => !(e instanceof Kammertor.Tor));
      nearGate = null; gateT = 0;
      for (const g of gatesOf(s, r)) { W.spawn(new Kammertor.Tor(g)); if (arrive && g.fresh() && !flag['near_' + g.c.key] && !nearGate) { nearGate = g.c; nearT = 150; } }
    }
    for (const e of def.ents) if (e.type === 'vessel') { const k = key + ':v' + (e.id ?? e.x); if (!vessel[k]) W.spawn(new LifeVessel(e, k)); } // Lebensgefäße
    W.ents = W.ents.filter(e => !(e instanceof ReturnGate));
    if (toast && toast.col === 'warp') toast = null; for (let k = toastQ.length - 1; k >= 0; k--) if (toastQ[k].col === 'warp') toastQ.splice(k, 1); // Hinweis auf eine Abkürzung gilt nur in seinem Raum
    for (const e of def.ents) if (e.type === 'rgate') W.spawn(new ReturnGate((e.x + 0.5) * T, (e.y + 1) * T, true)); // fester Rückweg (Glockenstuhl: Stollen am Ende)
    { const q = !Rausch.on && !def.ents.some(e => e.type === 'rgate') && portalAt(s, r); if (q) W.spawn(new ReturnGate(q[0], q[1], true)); } // Boss schon besiegt: sein Warptor steht noch
    if (arrive) wingEnter(s, r);
    if (arrive && def.side) { const ci = chamberIn(s, r); if (ci) Game.note(ci.kind === 'save' ? 'castleRoomSave' : 'castleRoomWarp', def.label); else if (def.safe) Game.note('castleSideSafe', def.label); else Game.note('castleSideRoom', def.label, '*'.repeat(def.tier)); } // Zusatzraum: Name und Gefahrenstufe (Kammer, Dorf: sicher)
    if (arrive && arrive.place && (arrive.place.chamber === 'save' || arrive.place.resume)) announceGoal(90); // Fortsetzen: woran war ich?
    spawnRelics(s, r, def, arrive);
    if (S()[s].id === 0 && !flag.curse) { // Burgtor: der Fluch des Grafen raubt die Kräfte (einmal)
      flag.curse = 1; save();
      Game.note('castleCurse'); announceGoal(260); W.flash = 10; W.shake = Math.max(W.shake, 14); Audio8.sfx('roar'); Audio8.sfx('thunder'); Input.rumble(0.8, 0.6, 600);
    }
    if (hasTraum() && S()[s].id === 0 && r === 1) Traum.SLEEP.forEach((id, i) => { if (actDone(i + 1) && !flag['fire_' + id]) { flag['fire_' + id] = 1; save(); } }); // Erwachte sitzen jetzt am Traumfeuer
    spawnNpcs(s, r); roomT = 0; if (typeof Kapelle !== 'undefined') Kapelle.enter();
    if (hasTraum() && !Rausch.on) Traum.enter(R => same(ref(R), s, r), def); // Traumfeuer, Bodenbotschaften, Nebel vor dem Boss (js/traum.js) // Knochenkapelle (js/kapelle.js) // Figuren der Geschichte (nach dem Fluch: der zweite Held wartet schon im Burghof)
    spawnFinds(s, r); // Einzelstücke der Ausrüstung
    markNew(s, r, def); // neu in dieser Ausgabe: Band und Rahmen (Abschnittswahl: immer)
    hpSeen.clear(); applyHp(W.player); // neuer Raum: Gegner des alten zählen nicht als besiegt
    const sc = chambersOf(s, r).find(c => c.kind === 'save');
    inSave = arrive && arrive.place && arrive.place.chamber === 'save' && sc ? sc.key : null; // beim Fortsetzen nicht gleich noch einmal speichern
    if (arrive && arrive.place !== 'start') {
      const p = W.player;
      let cx, feet, face = 1;
      if (arrive.place === 'exit') { // vor der Ausgangszone, wenn dort Boden in ihrer Höhe ist – sonst mitten darin (dann gilt sie erst nach dem Verlassen)
        const ex = def.exit, out = ex.x0 - 1, fo = out >= 0 ? floorRow(def, out, ex.y0) : def.h;
        const col = out >= 0 && fo >= 1 && fo - 1 <= ex.y1 + 1 && !SOLID.includes(def.grid[fo - 1][out]) ? out : Math.min(ex.x1, Math.floor((ex.x0 + ex.x1 + 1) / 2));
        cx = col * T + 8; feet = floorRow(def, col, ex.y0) * T; face = ex.x1 >= def.w - 1 || cx > def.w * T / 2 ? -1 : 1;
      } else if (arrive.place === 'right') {
        cx = (def.w - 2) * T + 8; feet = floorRow(def, def.w - 2, def.start.y - 2) * T; face = -1;
      } else if (isEdge(arrive.place)) { // Randausgang mit Lage
        const pl = arrive.place;
        if (pl.e === 'L') { cx = T + 8; feet = (pl.y + 1) * T; face = 1; }
        else if (pl.e === 'R') { cx = (def.w - 2) * T + 8; feet = (pl.y + 1) * T; face = -1; }
        else if (pl.e === 'T') { cx = (pl.x + 1) * T; feet = HERO_H + 6; face = p.face || 1; } // von oben herein: fällt durch den Schacht
        else if (pl.door === 'bolt') { cx = (pl.x + 1) * T; feet = hatchRows(def, pl)[0] * T; face = p.face || 1; } // durch die Falltür herauf: er steht darauf
        else { const h = holeSpot(def, pl.x); cx = h.cx; feet = h.feet; face = h.face; } // von unten herauf: neben der Öffnung
      } else if (arrive.place.px !== undefined) { cx = arrive.place.px; feet = arrive.place.feet; face = arrive.place.face || 1; } // Fortsetzungspunkt
      else { const u = upSpot(def, arrive.place); cx = u.cx; feet = u.feet; }
      p.reset(cx, feet); p.face = face;
      W.checkpoint = { stage: s, room: r, cx, feet }; // nach dem Tod hier wieder einsteigen
      W.snapCam();
    }
    guard = true; push = 0; lastX = W.player.x;
    if (inExit()) W.exiting = true; // in der Ausgangszone angekommen: erst hinaus, dann gilt sie wieder
    if (arrive) writeResume(); // jeder Raumwechsel ist ein Fortsetzungspunkt
  }
  // Sonnenturm (Schloss-Modus): die Steinsimse bröckeln unter den Füßen weg – wer auf einem Sims steht, löst nach kurzem Wackeln
  // (Staub, Knirschen) die Steine darunter; sie stürzen in Brocken in die Tiefe und wachsen nach ein paar Sekunden wieder nach,
  // damit der Aufstieg nach einem Sturz möglich bleibt. Der Turmfuß, die Pfeiler und die Simse unter den Engeln halten.
  const crumbling = new Map();
  function crumbleTick(p, def) {
    const g = W.room.grid, w = W.room.w;
    if (p.alive && p.onGround && !p.ridePlat && p.state === 'normal') {
      const row = Math.floor((p.feet + 1) / T);
      for (const px of [p.x + 2, p.x + p.w - 2]) {
        const x = ((Math.floor(px / T) % w) + w) % w, k = x + ',' + row;
        if (g[row] && g[row][x] === '=' && !crumbling.has(k) && !def.ents.some(e => e.type === 'statue' && e.y === row - 1 && Math.abs(e.x - x) <= 1)) {
          crumbling.set(k, { x, y: row, t: 0, gone: false }); Audio8.sfx('creak', px);
          for (const d of [-1, 1]) { const nx = (x + d + w) % w, nk = nx + ',' + row; if (g[row][nx] === '=' && !crumbling.has(nk)) crumbling.set(nk, { x: nx, y: row, t: -10, gone: false }); } // die Nachbarsteine reißt es mit
        }
      }
    }
    for (const [k, c] of crumbling) {
      c.t++;
      const wx = c.x * T + 8, wy = c.y * T;
      if (!c.gone) {
        if (c.t > 0 && c.t % 3 === 0) W.spawn(new Particle(wx + rnd(-7, 7), wy + rnd(10, 15), rnd(-0.3, 0.3), rnd(0.4, 1.2), c.t % 2 ? '#e0cca4' : '#a89470', 34, c.t > 24 ? 2 : 1, 0.08)); // Staub rieselt, immer dichter
        if (c.t >= 38) {
          g[c.y][c.x] = '.'; c.gone = true; c.t = 0; Audio8.sfx('crumble', wx); W.shake = Math.max(W.shake, 3); Input.rumble(0.25, 0.2, 120);
          for (let i = 0; i < 12; i++) W.spawn(new Particle(wx + rnd(-8, 8), wy + rnd(0, 14), rnd(-0.9, 0.9), rnd(-1.4, 0.6), i % 3 ? '#d8c49c' : '#7c6848', 80, i % 3 ? 3 : 4, 0.24)); // Brocken stürzen in die Tiefe
          for (let i = 0; i < 6; i++) W.spawn(new Particle(wx + rnd(-10, 10), wy + rnd(4, 12), rnd(-0.5, 0.5), rnd(-0.6, -0.1), 'rgba(220,200,160,0.6)', 40, 4, -0.01)); // Staubwolke
        }
      } else if (c.t >= 300 && !(Math.abs(p.cx - wx) < 14 && Math.abs(p.feet - wy) < 20)) { // nachgewachsen (nicht unter dem Helden)
        g[c.y][c.x] = '='; crumbling.delete(k);
        for (let i = 0; i < 4; i++) W.spawn(new Particle(wx + rnd(-6, 6), wy + rnd(0, 8), 0, -0.3, '#fce0a8', 24, 1, 0));
      }
    }
  }
  function inExit() {
    const ex = W.room && W.room.exit, p = W.player;
    return !!ex && p.cx >= ex.x0 * T && p.cx < (ex.x1 + 1) * T && p.feet > ex.y0 * T && p.feet <= (ex.y1 + 1) * T + 0.5;
  }

  // Zelle des Helden im aktuellen Raum (Turmräume: Umfang modulo)
  function heroCell() {
    const p = W.player, def = W.room;
    if (!p || !def) return null;
    const { cw, ch } = dims(def), C = def.w * T;
    let x = p.cx;
    if (def.wrap) x = ((x % C) + C) % C;
    return { x: cellX(x / T, cw, def), y: cellY((p.feet - 1) / T, ch), cw };
  }

  // jedes Spielbild (Zustand play): Zelle aufdecken, Zwischengegner merken, Türen benutzen
  function update(P) {
    const c = heroCell(), s = W.stage, r = W.roomIdx, key = roomKey(s, r);
    if (!c) return;
    rpg.frames++; applyHp(W.player); trackHits(); // RPG: Spielzeit, max. HP der Stufe, Treffer und Besiegte
    famTick(); // Begleiter
    if (rpg.frames % Math.max(12, Math.round(45 / (1 + gear('mpreg') / 100))) === 0) mp = Math.min(mpMax(), mp + 1); // MP füllen sich langsam (Uhrwerk-Mahr: schneller)
    if (mahrCd > 0) mahrCd--;
    if (mpWarnT > 0) mpWarnT--;
    if (typeof Mahr !== 'undefined' && W.frame % 8 === 0) mahrHint();
    const hero = W.player; // Blutstein: alle vier Sekunden 1 HP
    if (buff && --buff.t <= 0) { buff = null; Game.note('buffEnd'); } // Mahlzeit verdaut
    if (sere && --sere.t <= 0) { sere = null; Game.note('kapelleEnd'); } // Ständchen verklungen
    if (gear('regen') && rpg.frames % 240 === 0 && hero.alive && hero.hp < hero.maxHp) { hero.hp = Math.min(hero.maxHp, hero.hp + 1); W.popup(hero.cx, hero.y - 6, '+10', '#d81830'); }
    if (!has('jump2')) W.player.canDouble = false; // ohne Rabenfeder kein Doppelsprung
    goalTick(); achTick(); // Wegweiser- und Urkunden-Einblendungen
    if (hasTraum()) Traum.tick(); // nach dem Akt-Boss: der Schläfer erwacht
    let dirty = false;
    const set = seen[key] || (seen[key] = new Set()), i = c.y * c.cw + c.x;
    if (!set.has(i)) { set.add(i); dirty = true; }
    if (W.miniDone[s + ':' + r] && !mini[key]) { // Zwischengegner besiegt: gemerkt, sein Relikt erscheint
      mini[key] = 1; dirty = true;
      bossReward(tierOf(s, r) * 1000); // Nebenboss: Kopfgeld, HP und MP voll
      for (const [R, k, x, y] of MINI_RELIC) if (same(ref(R), s, r) && !rel(k)) W.spawn(new RelicStone(k, x, y));
      for (const [R, id, x, y] of MINI_LOOT) if (same(ref(R), s, r) && !inv[id]) W.spawn(new CastleLoot(id, x * T + 8, (y + 1) * T - 8, id));
    }
    if (dirty) save();
    if (guard && !inExit()) { guard = false; W.exiting = false; }
    if (lockT > 0) lockT--;
    roomT++;
    if (gateT > 1) gateT--; else if (gateT === 1 && W.player.onGround && !W.arenaOn && !W.boss) { gateT = 0; if (nextStop()) spawnReturnGate(); } // Relikt gefunden: Portal zum nächsten Ziel, wenn es Wege spart
    const p = W.player, def = S()[s].rooms[r];
    if (def.grates) grateBlock(p); // Gitter: nur Nebel kommt durch
    if (def.crumbleLedges) crumbleTick(p, def);
    if (def.side === 'kaleido' && (p.batForm || p.mistForm || p.wolfForm) && Kaleido.drum(p.cx) >= 0) { // der Wirbel der Trommeln: nur die Peitsche bringt hinüber
      if (p.wolfForm) fromWolf(p, true); else fromBat(p, true);
      Game.note('kaleidoForm'); Audio8.sfx('whoosh'); W.puff(p.cx, p.feet);
    }
    if (def.waterLine !== undefined && !rel('diver') && p.alive && p.feet > def.waterLine * T + 22 && p.state !== 'dead') { Game.note(testing ? 'castleDrownTest' : 'castleDrown'); p.fallPenalty(3); } // ohne Helm: ertrinken (im Testmodus: wo es den Helm sofort gibt)
    if (!p.alive || p.state !== 'normal' || W.arenaOn || (typeof Geist !== 'undefined' && Geist.on)) { push = 0; lastX = p.x; return; } // Geisterkamera oben: der Held steht still, Tore und Türen sollen das nicht als Warten deuten
    const rg = W.ents.find(e => e instanceof ReturnGate && !e.dead); // Rückweg-Portal nach einem Bosssieg (vor Türen und Figuren geprüft): stehen bleiben, bis der Ring voll ist (↑ öffnet sofort)
    if (rg) {
      const inside = p.onGround && Math.abs(p.cx - rg.cx) < 13 && Math.abs(p.feet - (rg.y + rg.h)) < 12 && travelOk();
      if (!inside) { rg.hold = 0; rg.used = false; }
      else if (roomT < 30) rg.used = true; // gerade darin angekommen: erst hinausgehen
      else if (!rg.used) {
        rg.hold = Math.abs(p.cx - rg.lastX) < 0.3 && !P.attack ? rg.hold + 1 : 0;
        if (rg.hold % 12 === 11) Audio8.sfx('tick');
        if (rg.hold >= 52 && rg.next) { const w = rg.next.to; push = 0; rg.hold = 0; rg.used = true; Game.warpGo({ s: w.s, r: w.r, place: w.place || { x: w.x, y: w.y, chamber: 'warp' } }); return; } // gleich zum nächsten Ziel (Schild darüber)
        if (P.up || rg.hold >= 52) { push = 0; rg.hold = 0; rg.used = true; openTravel(); Game.go('warp'); Audio8.sfx('select'); return; }
      }
      rg.lastX = p.cx;
    }
    for (const e of W.ents) { // Figuren: neue Szene beim Herantreten, danach ↑ für den Rat
      if (!(e instanceof CastleNPC) || e.go || !p.onGround || Math.abs(p.feet - (e.y + e.h)) > 16) continue;
      const dx = Math.abs(p.cx - e.cx), fresh = !beatDone(e.b);
      if (e.b.who === 'gramo') { if (dx < 18 && P.up) { push = 0; openShop('gramo'); Game.go('shop'); Audio8.sfx('select'); return; } continue; } // Grammophon
      if (e.rise > 0) continue; // erscheint gerade (Schläfer)
      if ((fresh && !e.b.quiet && dx < (e.b.reach || 48) && roomT > (e.b.wait || 40)) || ((!fresh || e.b.quiet) && dx < (e.b.reach ? e.b.reach - 20 : 18) && P.up)) { push = 0; startTalk(e, !fresh); return; } // leise Szene (am Traumfeuer): nur mit ↑
    }
    for (const c of chambersOf(s, r)) { // Speicherkammer: hineingehen = speichern; Warpkammer: betreten schaltet frei, ↑ reist
      const at = atChamber(c, p);
      if (c.kind === 'save') {
        if (at && inSave !== c.key) { inSave = c.key; saveAt(c); } else if (!at && inSave === c.key) inSave = null;
      } else if (at) {
        const pw = wingOf(s, r);
        if (!warp[c.key]) { warp[c.key] = 1; save(); Game.note('castleWarpOn'); Audio8.sfx('bigItem'); planT = flag['plan_' + pw] ? 0 : 150; }
        else if (!flag['plan_' + pw] && planT <= 0) planT = 1;
        if (planT > 0 && --planT === 0 && !flag['plan_' + pw]) { flag['plan_' + pw] = 1; save(); Game.note('castlePlan', wingName(pw)); Audio8.sfx('page'); } // Kartenstation: der Plan dieses Schlossteils steht jetzt auf der Karte
        const e = W.ents.find(o => o instanceof CastleChamber && o.c.key === c.key); // stehen bleiben, bis der Ring um die Kugel voll ist (↑ öffnet sofort); wer gerade ankam oder sie eben erst aktiviert hat, geht erst einmal weg
        if (e) {
          if (roomT < 30 || planT > 0) e.used = true;
          e.hold = !e.used && Math.abs(p.cx - e.lastX) < 0.3 && !P.attack && travelOk() ? e.hold + 1 : 0;
          e.lastX = p.cx;
          if (e.hold % 12 === 11) Audio8.sfx('tick');
        }
        if (P.up || (e && e.hold >= 52)) { push = 0; if (e) { e.hold = 0; e.used = true; } Game.openWarp(c); return; }
      } else { const e = W.ents.find(o => o instanceof CastleChamber && o.c.key === c.key); if (e && (e.used || e.hold)) { e.hold = 0; e.used = false; } }
    }
    const I = Input.held;
    for (const d of doorsOf(s, r)) {
      const k = kindOf(def, d.place);
      let use = false;
      if (k === 'up') { const u = upSpot(def, d.place); use = P.up && p.onGround && Math.abs(p.cx - u.cx) < 14 && Math.abs(p.feet - u.feet) < 8; }
      else if (k === 'gateL') use = I.left && (p.onGround || p.batForm || p.mistForm) && p.cx > -T && p.cx < 1.5 * T && Math.abs(p.feet - (def.start.y + 1) * T) <= 2 * T && push >= 6; // Torhaus am Turm
      else if (k === 'edgeL') use = I.left && (p.onGround || p.batForm || p.mistForm) && p.cx < ((isEdge(d.place) ? 0 : def.start.x) + 1.5) * T && Math.abs(p.feet - (edgeRow(def, d.place) + 1) * T) <= 2 * T && push >= 6;
      else if (k === 'edgeT') use = p.feet < T * 0.75 && p.cx >= d.place.x * T - 6 && p.cx <= (d.place.x + 2) * T + 6; // oben durch den Schacht hinaus
      else if (k === 'edgeB') use = p.y > def.h * T - 10 && p.cx >= d.place.x * T - 6 && p.cx <= (d.place.x + 2) * T + 6; // durch die Öffnung im Boden hinab
      else use = I.right && (p.onGround || p.batForm || p.mistForm) && p.cx > (def.w - 2.5) * T && (!isEdge(d.place) || Math.abs(p.feet - (d.place.y + 1) * T) <= 2 * T) && push >= 6; // Fledermaus und Nebel ziehen durch Seitenausgänge
      if (!use) continue;
      if (d.gate && d.gate.bolt && W.frame < boltBusy) { push = 0; break; } // die Flügel schwingen noch
      if (!gateOpen(d) && d.gate.bolt && !d.gate.far) { push = 0; openBolt(d); return; } // Hebelseite: aufstoßen
      if (!gateOpen(d)) {
        if (d.gate.bolt && !lockT) { lockT = 90; Game.note('boltFar' + (boltFarN++ % 3)); Audio8.sfx('wall'); const e = W.ents.find(o => o instanceof CastleDoor && o.d === d); if (e) e.rattle = 14; push = 0; break; } // Gegenseite: rüttelt, bleibt zu
        if (!lockT) { lockT = 90; if (d.gate.seals) Game.note('castleSeals', seals(), sealRooms().length); else if (d.gate.vines && !(d.gate.boss && !boss[roomKey(s, r)])) { Game.note('castleVines'); } else if (d.gate.crack) Game.note('castleCrackHard'); else if (d.gate.beat || d.gate.mini) Game.note('castleBarred'); else if (d.gate.laufzettel) Game.note('laufLocked', lauf(), LAUF.length); else if (d.gate.item) Game.note('castleLocked13'); else if (d.gate.relics) Game.note('castleNeedRelic', d.gate.relics.filter(k => !rel(k)).map(k => tr('relic_' + k)).join(' + ')); else Game.note('castleLocked'); Audio8.sfx('select'); }
        push = 0; break;
      }
      push = 0; Game.castleGo(d.to); return;
    }
    const pushing = (I.left || I.right) && Math.abs(p.x - lastX) < 0.05;
    push = pushing ? push + 1 : 0; lastX = p.x;
  }

  // Rückweg-Portal: erscheint nach einem Bosssieg oder Fund neben dem Helden (bleibt, bis der Raum verlassen wird). Spart eine Reise
  // mindestens zwei Räume bis zum nächsten Ziel, steht der Ort darüber und Stehenbleiben führt gleich dorthin; sonst (und mit ↑) öffnet
  // es die Karte der Schnellreise.
  class ReturnGate extends Ent {
    constructor(cx, feet, perm = false) { super(cx - 8, feet - 30, 16, 30); this.kind = 'prop'; this.hold = 0; this.used = perm; this.lastX = -99; this.next = null; this.grow = perm ? 1 : 0; } // perm: stand beim Betreten schon da
    update() {
      this.t++; this.grow = Math.min(1, this.grow + 0.016);
      if (this.t === 2 && this.grow < 0.5) Audio8.sfx('warp', this.cx);
      if (this.t % 45 === 1) { this.next = nextStop(); this.label = this.next ? tr('gateNext', placeName(this.next.to.s, this.next.to.r)) : tr('pauseTravel'); }
      if (this.t % 4 === 0) W.spawn(new Particle(this.cx + rnd(-6, 6), this.y + this.h - rnd(0, 6), rnd(-0.2, 0.2), rnd(-1.1, -0.4), this.t % 8 ? '#7cdcfc' : '#fcfcfc', 30, 1, 0));
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.y + this.h - 32 - cy, r: 44, c: [110, 200, 252], a: 0.36 * this.grow }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y + this.h - W.cam.y), t = this.t, grow = this.grow, p = W.player;
      if (x < -60 || x > View.w + 60) return;
      const rg = typeof Kammertor !== 'undefined' && Kammertor.ring(ctx, x, y, t, grow); // Ring mit Wirbel (js/kammertor.js)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (rg) { if (this.hold > 4) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fce8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 32, 17, 24, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.hold / 52)); ctx.stroke(); } } else {
      for (let k = 0; k < 3; k++) { // drei pulsierende Ovale, innen heller
        const pu = 1 + Math.sin(t * 0.09 + k * 2.1) * 0.06, rx = (9 - k * 2.4) * grow * pu, ry = (15 - k * 4) * grow * pu;
        ctx.globalAlpha = 0.28 + k * 0.16; ctx.fillStyle = k === 2 ? '#e8f8ff' : k ? '#7cdcfc' : '#2c6cc8';
        ctx.beginPath(); ctx.ellipse(x, y - 15, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#a4e4fc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y - 15, 10 * grow, 16 * grow, 0, 0, Math.PI * 2); ctx.stroke();
      if (this.hold > 4) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fce8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 15, 13, 19, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.hold / 52)); ctx.stroke(); } // der Ring füllt sich
      }
      ctx.restore();
      if (p && Math.abs(p.cx - this.cx) < 22 && this.hold <= 4 && !this.used && ((t >> 4) & 1)) { ctx.fillStyle = '#fcfcfc'; for (let k = 0; k < 3; k++) ctx.fillRect(x - 5 + k * 4, y - 68 - (((t >> 3) % 3) === k ? 1 : 0), 2, 2); } // drei Punkte: kurz warten
      if (this.label && grow >= 1 && p && Math.abs(p.cx - this.cx) < 150) { // Schild: wohin es geht
        const lw = Font.width(this.label) + 10, lx = clamp(x, lw / 2 + 3, View.w - lw / 2 - 3) | 0, ly = y - 84;
        ctx.globalAlpha = 0.78; ctx.fillStyle = '#04101e'; ctx.fillRect(Math.round(lx - lw / 2), ly, Math.round(lw), 12); ctx.globalAlpha = 1;
        ctx.fillStyle = this.next ? '#7cdcfc' : '#587890'; ctx.fillRect(Math.round(lx - lw / 2), ly, Math.round(lw), 1); ctx.fillRect(Math.round(lx - lw / 2), ly + 11, Math.round(lw), 1);
        Font.draw(ctx, this.label, lx, ly + 2, this.next ? '#e0f8ff' : '#a8c0d0', { align: 'center', shadow: '#000' });
      }
    }
  }
  function spawnReturnGate() { // liefert den Platz [Mitte, Füße], wenn dort fester ebener Boden ist (dann darf das Portal bleiben)
    const p = W.player; if (!p || W.ents.some(e => e instanceof ReturnGate && !e.dead)) return null;
    const sleepX = BEATS.filter(b => isDreamer(b.who) && same(ref(b.at[0]), W.stage, W.roomIdx)).map(b => b.at[1] * T + 8); // hier erwacht gleich ein Schläfer
    const free = (x) => !W.ents.some(e => (e instanceof CastleDoor || e instanceof CastleChamber || e instanceof RelicStone) && !e.dead && Math.abs(e.cx - x) < 30) && !sleepX.some(q => Math.abs(q - x) < 40); // nicht auf eine Tür stellen
    const ground = (x) => { const tx = Math.floor(x / T); let ty = Math.floor((p.feet - 1) / T); for (let k = 0; k < 14; k++, ty++) if (Phys.solidTile(tx, ty)) return k ? ty : -1; return -1; };
    const flat = (x) => { const ty = ground(x); return ty > 3 && [x - 10, x + 10].every(c => { const a = Math.floor(c / T); return Phys.solidTile(a, ty) && !Phys.solidTile(a, ty - 1) && !Phys.solidTile(a, ty - 2); }); };
    const cand = [-30, 30, -62, 62, -94, 94, -126, 126].map(d => clamp(p.cx + d * (p.face > 0 ? 1 : -1), 28, W.room.w * T - 28));
    const good = cand.find(x => free(x) && flat(x)), gx = Math.round(good ?? cand.find(free) ?? cand[0]), ty = ground(gx), feet = ty > 0 ? ty * T : p.feet;
    W.spawn(new ReturnGate(gx, feet));
    return good !== undefined ? [gx, feet] : null;
  }
  // Lohn nach jedem Bosssieg (Fluss wie in Infernax: Sieg → Lohn → gleich weiter): Kopfgeld, HP und MP voll; beim ersten Mal
  // der Hinweis auf die Schnellreise
  function bossReward(gold) {
    const p = W.player; if (!p) return;
    W.addScore(gold); p.hp = p.maxHp; if (mpMax()) mp = mpMax();
    W.popup(p.cx, p.y - 30, tr('bounty', gold), '#f8b800'); Audio8.sfx('money');
    if (!flag.travelTip) { flag.travelTip = 1; Game.note('travelTip'); }
    const k = roomKey(W.stage, W.roomIdx), q = spawnReturnGate(); // das Portal bleibt: sein Platz wird gemerkt
    if (q && (boss[k] || mini[k]) && !flag['rg_' + k]) { flag['rg_' + k] = q; save(); }
  }
  // Boss besiegt (Orb eingesammelt): Siegel statt Kapitelende – die Arena öffnet sich, weiter geht es zu Fuß
  function bossBeaten() {
    const s = W.stage;
    if (s >= S().length - 1) return false; // der Graf: Abspann wie gewohnt
    boss[roomKey(s, W.roomIdx)] = 1; save();
    { const w = actOf(s, W.roomIdx); if (w >= 1 && w <= 5 && hasTraum()) Traum.wake(w); } // sein Albtraum ist vorbei: der Schläfer wacht auf
    bossReward(tierOf(s, W.roomIdx) * 2000);
    W.cleared = false; W.arenaOn = false; W.camLock = false; W.arenaW = 0; W.camEase = 1; W.boss = null; W.room.arena = null;
    W.ents = W.ents.filter(e => !(e instanceof CastleDoor));
    for (const d of doorsOf(s, W.roomIdx)) W.spawn(new CastleDoor(d, S()[s].rooms[W.roomIdx]));
    const def = S()[s].rooms[W.roomIdx];
    for (const [R, k] of BOSS_RELIC) if (same(ref(R), s, W.roomIdx) && !rel(k)) W.spawn(new RelicStone(k, def.w - 10, def.start.y)); // Relikt des Bosses
    spawnLift(def); // Aufzug hinter dem Boss (def.lift), falls der Raum einen hat
    for (const [R, id] of BOSS_LOOT) if (same(ref(R), s, W.roomIdx) && !flag['find_' + id] && !inv[id]) W.spawn(new CastleLoot(id, (def.w - 14) * T + 8, (def.start.y + 1) * T - 10, id)); // sein Junges
    Game.bossName = 0; Audio8.tempo(1); Audio8.play('fanfare', W.songName()); Audio8.sfx('bigItem');
    Game.note('castleSeal', seals(), sealRooms().length); announceGoal(260);
    return true;
  }

  // ---------------- RPG: EXP, Stufe, Werte, Schadenszahlen, Beute ----------------
  const rpg = { lv: 1, exp: 0, kills: 0, frames: 0 }, MAXLV = 99;
  const lvl = () => (Options.maxLevel ? MAXLV : rpg.lv); // wirksame Stufe (Testhilfe „maximale Stufe“; der Fortschritt im Spielstand bleibt)
  const expFor = (lv) => 15 * lv * (lv - 1); // Gesamt-EXP für Stufe lv: LV2 30, LV5 300, LV10 1350, LV20 5700
  const vessels = () => Object.keys(vessel).length;
  const values = () => { const b = lvl() - 1; return { str: 10 + b, con: 10 + b, hp: Options.maxHp + 2 * b + 4 * vessels() + gear('hp') + Gewissen.hpBonus() + (typeof Laby !== 'undefined' ? Laby.hpBonus() : 0) }; }; // Laby: Traumsplitter je +4 max. HP (js/laby.js)
  // Kritische Treffer: Grundchance 3 %, je Glückspunkt +1,5 %, dazu der Raubtierblick (Mahr); Schaden ×1,75. Ob ein Hieb kritisch
  // ist, hängt fest an seiner Nummer (atkId) – so bleibt er über alle Bilder des Hiebs und für alle getroffenen Gegner gleich
  const CRIT_MUL = 1.75;
  const critChance = () => 3 + 1.5 * gear('luck') + gear('crit');
  const swingCrit = (id) => (((id * 2654435761) >>> 0) % 1000) / 10 < critChance();
  const critNow = () => { const p = W.player; return !!(p && p.atkT > 0 && !p.atkSub && (W.slowT > 0 || swingCrit(p.atkId))); }; // in der Zeitlupe nach Perfekt-Ausweichen trifft jeder Hieb kritisch
  let critShown = 0;
  const strMul = () => (1 + (values().str - 10 + gear('atk')) * 0.05) * Gewissen.atkMul(), conDiv = () => (1 + (values().con - 10 + gear('def')) * 0.04) * Gewissen.defDiv(); // Ausrüstung zählt wie STR/CON-Punkte
  if (on) { // STR verstärkt Peitsche und Spezialwaffen, CON mindert erlittenen Schaden – nur im Schloss-Modus
    Object.defineProperty(Options, 'dmgMul', { get: () => (Options.easy ? 2 : 1) * strMul() * (critNow() ? CRIT_MUL : 1), configurable: true });
    const hurt = Player.prototype.hurt;
    Player.prototype.hurt = function (dmg, srcX) {
      const dg = gear('dodge'); // Geisterhaut (Mahr): der Treffer geht manchmal einfach hindurch
      if (dg && this.alive && !(this.inv > 0) && !Options.god && this.state !== 'cannon' && Math.random() * 100 < dg) {
        this.inv = 45; W.popup(this.cx, this.y - 12, tr('mahrDodge'), '#78b4fc'); Audio8.sfx('ghost');
        for (let i = 0; i < 8; i++) W.spawn(new Particle(this.cx + rnd(-6, 6), this.cy + rnd(-12, 12), rnd(-0.8, 0.8), rnd(-0.8, 0.4), '#a4d0fc', 24, 1, 0));
        return;
      }
      return hurt.call(this, Math.max(1, Math.round(dmg / conDiv())), srcX);
    };
    const pd = W.perfectDodge; // Perfekt-Ausweichen lädt 6 MP nach (dazu in der Zeitlupe: jeder Hieb kritisch, siehe critNow)
    W.perfectDodge = function (p) { pd.call(this, p); const m = mpMax(); if (m && mp < m) { mp = Math.min(m, mp + 6); this.popup(p.cx, p.y - 25, 'MP +6', '#7cc8fc'); } };
    const ehit = Enemy.prototype.hit; // Versteinerte (Steinblick) sind spröde: jeder Treffer zählt anderthalbfach, Splitter fliegen
    Enemy.prototype.hit = function (dmg, id) {
      if (!(this.stunT > 0) || (id && this.lastHit === id)) return ehit.call(this, dmg, id);
      const ok = ehit.call(this, dmg * 1.5, id);
      if (ok) for (let i = 0; i < 4; i++) W.spawn(new Particle(this.cx + rnd(-5, 5), this.cy + rnd(-8, 8), rnd(-1.6, 1.6), rnd(-2, -0.4), '#b8b8c4', 22, 2, 0.14));
      return ok;
    };
  }
  function applyHp(p) { // max. HP folgt der Stufe (Leicht-Modus verdoppelt die Grundleiste weiter)
    const want = values().hp;
    if (!p || p.maxHp === want) return;
    const d = want - p.maxHp; p.maxHp = want; p.hp = clamp(p.hp + Math.max(0, d), 0, want);
  }
  function gainExp(n) {
    rpg.exp += n;
    let up = 0;
    while (rpg.lv < MAXLV && rpg.exp >= expFor(rpg.lv + 1)) { rpg.lv++; up++; }
    if (!up) return;
    const p = W.player; applyHp(p);
    if (mpMax()) mp = mpMax(); // der Aufstieg füllt die MP
    Game.shout('castleLvUp'); Audio8.sfx('oneUp'); Input.rumble(0.4, 0.3, 200);
    W.popup(p.cx, p.y - 12, 'LV ' + rpg.lv, '#58f898');
    for (let i = 0; i < 20; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.y + rnd(0, 28), rnd(-0.6, 0.6), rnd(-2, -0.6), i % 2 ? '#58f898' : '#fce0a8', 44, 1, 0));
  }
  // Treffer: an der gesunkenen Lebensenergie erkennen (gilt für jede Gegnerart, ohne ihre Klassen anzufassen);
  // verschwindet ein Gegner mit 0 Energie, war er besiegt – sonst nur aus dem Bild gelaufen oder vom Raumwechsel entfernt
  const hpSeen = new Map();
  function dmgNumber(e, d) {
    const cr = critNow(), p = W.player;
    if (cr && e.kind === 'enemy' && !e.dead && e.onGround === true && !(e.stunT > 0)) Phys.moveX(e, (e.cx >= p.cx ? 1 : -1) * 5); // kritischer Treffer schiebt Laufende ein Stück zurück
    W.popup(e.cx + rnd(-4, 4), e.y - 2, String(Math.max(1, Math.round(d * 10))) + (cr ? '!' : ''), cr ? '#fcd070' : e.kind === 'boss' ? '#f8b800' : '#fcfcfc');
    if (cr && critShown !== p.atkId) { // einmal je Hieb: Ruf, Funkenkranz, kurzes Innehalten
      critShown = p.atkId; W.popup(e.cx, e.y - 13, tr('crit'), '#fcd070'); Audio8.sfx('crit', e.cx); if (typeof Mahr !== 'undefined') W.spawn(new Mahr.CritStar(e.cx, e.cy)); W.hitstop = Math.max(W.hitstop, 5);
      W.spawn(new Shock(e.cx, e.cy, 20, '#fcd070', 3));
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; W.spawn(new Particle(e.cx, e.cy, Math.cos(a) * 2.2, Math.sin(a) * 2.2, i % 2 ? '#fcd070' : '#ffffff', 16, 1, 0)); }
    }
  }
  function defeated(e) {
    const big = e.kind === 'boss', kind = e.constructor && e.constructor.name;
    rpg.kills++; if (e.champ) Champ.reward(e);
    if (BEAST_SET.has(kind)) { const first = !best[kind]; best[kind] = (best[kind] || 0) + 1; if (first) { save(); W.popup(e.cx, e.y - 14, tr('beastNew'), '#c8a0fc'); } } // Bestiarium
    gainExp(Math.max(1, Math.round(big ? Math.max((e.score || 0) / 20, (e.maxHp || 20) * 6) : (e.score || 100) / 15 * (e.expMul || 1))));
    const r = Math.random(), drop = big ? 'bagBig' : r < 0.05 ? 'roast' : r < 0.12 ? 'bag' : r < 0.17 ? 'heartB' : null; // Beute wie in SotN
    if (drop) W.spawn(new Item(drop, e.cx, Math.min(e.cy, W.room.h * T - 24)));
    lootDrop(e, big); // selten Ausrüstung oder Tränke
    if (!big && typeof Kueche !== 'undefined') Kueche.drop(e); // je Gegnerart ihre Zutat für die Kantinenküche (js/kueche.js)
    if (!big) mahrDrop(e); // mit etwas Glück bleibt sein Mahr zurück (js/mahr.js)
  }
  // ---------------- Mahre: gefangene Albträume der Gegner (js/mahr.js) ----------------
  // Spielstand in flag: mahr_<id> = Rang (1–9), mahrRuf / mahrBann = angelegter Mahr, mpity_<id> = Siege ohne Fang (Trostzähler)
  const MAHR_MAX = 9;
  const mahrRank = (id) => Math.min(MAHR_MAX, flag['mahr_' + id] || 0);
  const mahrEq = (slot) => { const id = flag[slot === 'ruf' ? 'mahrRuf' : 'mahrBann']; return id && typeof Mahr !== 'undefined' && Mahr.BY[id] && mahrRank(id) ? Mahr.BY[id] : null; };
  function mahrStat(stat) { const d = mahrEq('bann'); return d ? d.st(mahrRank(d.id))[stat] || 0 : 0; }
  function mahrGive(d, e) { // Rang heben (oder Gold, wenn schon Rang IX), freien Platz gleich belegen, Fang-Animation
    const r0 = mahrRank(d.id), x = e ? e.cx : W.player.cx, y = e ? e.cy : W.player.y - 30;
    if (r0 >= MAHR_MAX) { W.addScore(500); W.spawn(new Mahr.Wisp(x, y, d, r0, false, 500)); return; }
    flag['mahr_' + d.id] = r0 + 1;
    if (!mahrEq(d.slot)) flag[d.slot === 'ruf' ? 'mahrRuf' : 'mahrBann'] = d.id;
    const first = !flag.mahr_seen; flag.mahr_seen = 1;
    if (d.slot === 'ruf') { flag.mahr_ruf = 1; mp = Math.max(mp, Math.min(mpMax(), d.mp * 2)); } // der Fang bringt genug MP für zwei Versuche mit
    save();
    W.spawn(new Mahr.Wisp(x, y, d, r0 + 1, first, 0));
  }
  function mahrDrop(e) {
    if (typeof Mahr === 'undefined') return;
    const d = Mahr.FROM[e.constructor && e.constructor.name]; if (!d) return;
    const pk = 'mpity_' + d.id;
    const ch = d.rate * (1 + 0.15 * gear('luck')) * (W.bloodT > 0 ? 2 : 1) + (flag[pk] || 0) * 0.015;
    if (flag.mahr_seen && Math.random() >= ch) { flag[pk] = (flag[pk] || 0) + 1; return; } // der allererste Mahr ist sicher
    delete flag[pk];
    mahrGive(d, e);
  }
  let mahrCd = 0, mpWarnT = 0;
  function mahrCycle() { // ↑ + Karte: zum nächsten gefangenen Ruf-Mahr wechseln (ohne Menü); false = es gibt keinen zweiten
    if (typeof Mahr === 'undefined') return false;
    const have = Mahr.LIST.filter(d => d.slot === 'ruf' && mahrRank(d.id)); if (have.length < 2) return false;
    const cur = have.findIndex(d => d.id === flag.mahrRuf), d = have[(cur + 1) % have.length], p = W.player;
    flag.mahrRuf = d.id; save();
    W.popup(p.cx, p.y - 14, tr('mahr_' + d.id), d.col); Audio8.sfx('select'); mahrCd = Math.max(mahrCd, 8);
    for (let i = 0; i < 6; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.y + rnd(4, 24), rnd(-0.4, 0.4), rnd(-1.2, -0.3), i % 2 ? d.col : '#2c1840', 20, 1, 0));
    return true;
  }
  function mahrHint() { // wer einen noch nicht gefangenen Mahr in sich trägt, verrät sich ab und zu durch ein violettes Glimmen
    for (const e of W.ents) {
      if (e.dead || e.kind !== 'enemy' || Math.random() > 0.3) continue;
      const d = Mahr.FROM[e.constructor.name]; if (!d || mahrRank(d.id)) continue;
      if (e.cx < W.cam.x - 8 || e.cx > W.cam.x + View.w + 8) continue;
      W.spawn(new Particle(e.cx + rnd(-e.w / 2, e.w / 2), e.y + rnd(0, e.h * 0.6), rnd(-0.15, 0.15), rnd(-0.7, -0.3), Math.random() < 0.5 ? '#b48cfc' : d.col, 26, 1, 0));
    }
  }
  function mahrCast(p) { // ↑ + SUB: Ruf-Mahr auslösen (aus preUpdate)
    const d = mahrEq('ruf'); if (!d || mahrCd > 0) return;
    if (mp < d.mp) { W.popup(p.cx, p.y - 10, 'MP!', '#7c84a8'); Audio8.sfx('mpOut'); mahrCd = 12; mpWarnT = 30; return; }
    mp -= d.mp; mahrCd = 22;
    Mahr.cast(d, p, mahrRank(d.id), strMul() * (Options.easy ? 2 : 1));
    W.popup(p.cx, p.y - 14, tr('mahr_' + d.id), d.col); p.powerT = Math.max(p.powerT || 0, 12); Input.rumble(0.25, 0.3, 100);
    for (let i = 0; i < 10; i++) W.spawn(new Particle(p.cx + rnd(-10, 10), p.y + rnd(0, 30), rnd(-0.6, 0.6), rnd(-1.6, -0.2), i % 2 ? d.col : '#2c1840', 26, 1, 0));
    flag.mahr_casts = (flag.mahr_casts || 0) + 1;
  }
  const MAHR_LAB = { def: 'DEF', hp: 'HP', regen: 'REG', luck: 'LUCK', greed: 'GOLD', crit: 'CRIT', dodge: 'DODGE', mpreg: 'MP-REG', float: 'GRAV' };
  const mahrStats = (d, r) => Object.entries(d.st(r)).filter(([, v]) => v).map(([k, v]) => MAHR_LAB[k] + (k === 'float' ? ' -15%' : ' +' + v + (k === 'crit' || k === 'dodge' || k === 'mpreg' ? '%' : ''))).join('  ');
  const mahrUi = { sel: 0 };
  function mahrInput(P) { // Statusseite MAHRE: ↑↓ wählen, Angriff legt an bzw. ab
    const L = Mahr.LIST;
    if (P.up || P.down) { mahrUi.sel = clamp(mahrUi.sel + (P.down ? 1 : -1), 0, L.length - 1); Audio8.sfx('select'); }
    if (P.attack) {
      const d = L[mahrUi.sel], key = d.slot === 'ruf' ? 'mahrRuf' : 'mahrBann';
      if (!mahrRank(d.id)) { Audio8.sfx('wall'); return; }
      if (flag[key] === d.id) delete flag[key]; else flag[key] = d.id;
      Audio8.sfx('item'); save(); applyHp(W.player);
    }
  }
  function drawMahre(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16), L = Mahr.LIST, rows = 10;
    const got = L.filter(d => mahrRank(d.id)).length, top = clamp(mahrUi.sel - 4, 0, L.length - rows);
    Font.draw(ctx, tr('mahrCount', got, L.length), cx, 36, '#c8a0fc', { align: 'center', shadow: '#000' });
    if (top > 0) Font.draw(ctx, '↑', rx, 36, '#9c6cfc');
    if (top + rows < L.length) Font.draw(ctx, '↓', rx, 48 + rows * 12, '#9c6cfc');
    L.slice(top, top + rows).forEach((d, n) => {
      const i = top + n, y = 50 + n * 12, on = i === mahrUi.sel, r = mahrRank(d.id), worn = !!r && mahrEq(d.slot) === d;
      if (on) { ctx.fillStyle = 'rgba(156,108,252,0.2)'; ctx.fillRect(lx - 4, y - 2, rx - lx + 8, 11); }
      Font.draw(ctx, tr(d.slot === 'ruf' ? 'mahrRuf' : 'mahrBann'), lx, y, r ? (d.slot === 'ruf' ? '#fc9c6c' : '#7cdcfc') : '#5c5c6c');
      Mahr.icon(ctx, d, lx + 34, y - 2, !r);
      Font.draw(ctx, r ? tr('mahr_' + d.id) : '???', lx + 50, y, r ? (worn ? '#f8d878' : on ? '#fcfcfc' : '#c8c8d8') : '#5c5c6c', { shadow: '#000' });
      if (r) Font.draw(ctx, Mahr.ROMAN[r], rx - (worn ? Font.width(tr('mahrOn')) + 8 : 0), y, '#c8a0fc', { align: 'right', shadow: '#000' });
      if (worn) Font.draw(ctx, tr('mahrOn'), rx, y, '#58f898', { align: 'right', shadow: '#000' });
    });
    const d = L[mahrUi.sel], r = mahrRank(d.id), seen = !!best[d.from];
    Font.draw(ctx, (r ? (d.slot === 'ruf' ? 'MP ' + d.mp : mahrStats(d, r)) + '   ' : '') + tr('mahrFrom', seen || r ? beastName(d.from) : '???'), cx, 174, r ? '#7cdcfc' : '#7c7c8c', { align: 'center', shadow: '#000' });
    wrap(r ? tr('mahrD_' + d.id) : tr('mahrUnknown'), rx - lx).slice(0, 3).forEach((l, i) => Font.draw(ctx, l, cx, 186 + i * 10, r ? '#fce0a8' : '#5c5c6c', { align: 'center', shadow: '#000' }));
  }
  // Gefahrenstufe: jeder Gegner (auch nachkommende und Geschosse) wird beim ersten Auftauchen einmal verstärkt
  const scaled = new WeakSet();
  function scale(e) {
    scaled.add(e);
    const t = tierOf(W.stage, W.roomIdx), k = t - 1;
    if (k <= 0) return;
    if (typeof e.dmg === 'number') e.dmg = Math.max(1, Math.round(e.dmg * (1 + 0.25 * k)));
    if (e.kind === 'eproj') return;
    const hm = e.kind === 'boss' ? 1 + 0.3 * k : 1 + 0.5 * k;
    e.hp *= hm; if (e.maxHp) e.maxHp *= hm;
    e.expMul = 1 + 0.6 * k;
  }
  function trackHits() {
    const live = new Set();
    for (const e of W.ents) {
      if (e.kind === 'eproj' && !scaled.has(e)) { scale(e); continue; }
      if ((e.kind !== 'enemy' && e.kind !== 'boss') || typeof e.hp !== 'number') continue;
      if (!scaled.has(e)) scale(e);
      live.add(e);
      const was = hpSeen.get(e);
      if (was !== undefined && e.hp < was) dmgNumber(e, was - e.hp);
      hpSeen.set(e, e.hp);
    }
    for (const [e, was] of hpSeen) {
      if (live.has(e)) continue;
      hpSeen.delete(e);
      if (e.hp < was) dmgNumber(e, was - e.hp);
      if (e.hp <= 0) defeated(e);
    }
  }
  function newRun() { Object.assign(rpg, { lv: 1, exp: 0, kills: 0, frames: 0 }); hpSeen.clear(); mp = mpMax(); }
  const expProgress = () => rpg.lv >= MAXLV ? 1 : (rpg.exp - expFor(rpg.lv)) / (expFor(rpg.lv + 1) - expFor(rpg.lv));
  const playTime = () => { const s = Math.floor(rpg.frames / 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h + ':' + String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  // ---------------- Ausrüstung, Tränke und der Laden des Bibliothekars (wie in SotN) ----------------
  // Drei Plätze: Waffe (Beschläge und Runen für jede Heldenwaffe: ATT wie STR-Punkte), Rüstung (DEF wie CON-Punkte) und Amulett
  // (max. HP, langsame Heilung, mehr Beute, mehr Gold). Tränke benutzt man in Pause → AUSRÜSTUNG, die Schlosskarte zeigt
  // unbetretene Räume grau. Gegner lassen selten etwas fallen, Einzelstücke liegen in den Zusatzräumen, der Bibliothekar verkauft
  // (Gold = Punkte). Besitz wird wie die Relikte sofort gemerkt; ein Kauf zieht das Gold auch vom Spielstand der Speicherkammer
  // ab, sonst ließe sich nach Game Over mit demselben Gold noch einmal kaufen.
  const GEAR = {
    silver: { slot: 'weapon', atk: 2, price: 3000, col: '#d8dcf4' },
    bloodrune: { slot: 'weapon', atk: 4, col: '#fc3c3c' },
    dragonfang: { slot: 'weapon', atk: 7, col: '#f8b800' },
    leather: { slot: 'armor', def: 2, price: 2000, col: '#c87c44' },
    chain: { slot: 'armor', def: 4, price: 6000, col: '#a8a8bc' },
    mirror: { slot: 'armor', def: 7, col: '#a4e4fc' },
    heartamulet: { slot: 'acc', hp: 8, price: 5000, col: '#fc7460' },
    bloodstone: { slot: 'acc', regen: 1, col: '#d81830' },
    luckcoin: { slot: 'acc', luck: 1, col: '#f8d878' },
    greedring: { slot: 'acc', greed: 1, col: '#f8b800' },
    chicken: { slot: 'acc', luck: 1, greed: 1, col: '#f8f070' },
    smoking: { slot: 'armor', def: 5, luck: 1, col: '#2c2c3c' },            // Smoking von 1391 (Zimmer 13, Lohn von Kleiderschrank Kunibert)
    puppenkrone: { slot: 'acc', def: 2, luck: 1, col: '#e8b848' },
    windrose: { slot: 'acc', dodge: 8, luck: 2, col: '#5c9a86' },
    sammelteller: { slot: 'acc', greed: 2, luck: 1, col: '#e0b040' },
    lebkuchen: { slot: 'acc', hp: 6, luck: 1, col: '#c86c3c' },                 // Lebkuchenherz von der Wurfbude (ab 900 Punkten)           // Sammelteller des Küsters (Lohn für drei erwischte Klingelbeutel)
    filz: { slot: 'acc', crit: 6, luck: 1, col: '#9c8c78' },
    strickschal: { slot: 'acc', def: 3, hp: 4, col: '#b02828' },
    kraeuter: { slot: 'acc', mp: 8, hp: 4, col: '#6c9c3c' },                  // Kräuterbeutel von Walburga (Umland, js/umland.js)
    schaufel: { slot: 'weapon', atk: 5, col: '#8c6c4c' },
    schellenkappe: { slot: 'acc', luck: 4, mp: 6, col: '#3c5cc8' },                // Schellenkappe des Mondgauklers (Mondfeste, Lohn von Lunatus)
    hellebarde: { slot: 'weapon', atk: 6, col: '#9c9cac' },                      // Hellebarde des Pförtners (Moorpalast, Lohn von Pförtner Granitus)                     // Theobalds Schaufel (Gruftgang, Lohn von Totengräber Theobald)              // Strickschal (Eiskeller, Lohn von Walross Waldemar)                   // Filzpantoffeln (Kanal, Lohn von Grottenolm Gustav)            // Windrose vom Turmknauf (Himmelsbrücke, Lohn von Kirchturmhahn Kasimir)        // Krone der Madame Vitrina (Lichterpassage)
    opernglas: { slot: 'acc', luck: 2, crit: 4, col: '#e8b848' },          // Opernglas der Primadonna (Zuschauerraum)
    ewigeslicht: { slot: 'acc', mp: 6, luck: 1, col: '#fc5c3c' },        // Ewiges Licht der versunkenen Kapelle (Lohn von Angler Anselm)
    halsband: { slot: 'acc', atk: 2, col: '#c8c8d8' },                  // Stachelhalsband von Kettenhund Brutus (Zwinger)        // Gummihuhn mit Seilrolle (Dachboden): mehr Beute und Gold
    keyring: { slot: 'acc', atk: 2, def: 2, col: '#c8c8d8' },            // Schlüsselbund des Gefangenen: passt nirgends, fühlt sich aber wichtig an
    potion: { heal: 0.5, price: 800, col: '#58f898' },
    elixir: { heal: 1, price: 4000, col: '#7cdcfc' },
    map: { key: 1, price: 3000, col: '#e8d8a8' },
    batcard: { slot: 'fam', fam: 'bat', col: '#9c6cfc' },              // Junges der Riesenfledermaus (liegt nach dem Sieg in ihrer Arena)
    fairy: { slot: 'fam', fam: 'fairy', price: 7000, col: '#58f898' },  // Fee im Glas (Laden des Bibliothekars)
    tentling: { slot: 'fam', fam: 'tent', col: '#d880fc' },            // Neffe des Tentakels (Kolosseum, nach der Rabenfeder)
    shadowcard: { slot: 'fam', fam: 'shadow', col: '#8c5cc8' },
    welpe: { slot: 'fam', fam: 'dog', col: '#b08c64' },                  // Krümel, Brutus' Welpe (Zwinger, nach dem Sieg über den Kettenhund)        // Schatten des Doppelgängers: wiederholt jeden Hieb
    reisszahn: { slot: 'weapon', atk: 6, col: '#c8ccd4' },
    posthorn: { slot: 'acc', luck: 3, greed: 1, col: '#f8d048' },
    goldstempel: { slot: 'acc', atk: 4, def: 3, luck: 2, col: '#f8d048' },       // Goldener Stempel (Lohn des Schreibtischtäters)
    orrery: { slot: 'acc', mp: 12, luck: 2, def: 1, col: '#c8dcff' },              // Taschen-Orrery (Lohn des Sternbilds)
    kuckucksfeder: { slot: 'acc', luck: 3, mp: 6, def: 1, col: '#c8a060' },          // Kuckucksfeder (Lohn der Kuckucksuhr)
    mondstein: { slot: 'acc', float: 1, luck: 1, col: '#e8e4d0' },                 // Mondstein (Lohn des Mannes im Mond): Schwerkraft −15 %               // Posthorn (Lohn der Frankiermaschine)                // Reißzahn (Lohn des Reißwolfs): Schneidwalze am Stiel
    dienstsiegel: { slot: 'acc', def: 1, cert: 1, col: '#c8182c' },     // Dienstsiegel (Lohn des Amtsschimmels): Urkunden zahlen doppelt
    galvheart: { slot: 'acc', hp: 6, atk: 3, col: '#58f8b0' },          // Glasherz des Erweckten (Galvani-Laboratorium)
    book_spirit: { spell: 'spirit', price: 2500, col: '#a4e4fc' },      // Zauberbücher (Laden): lehren je einen Zauber
    book_hellfire: { spell: 'hellfire', price: 6000, col: '#fc7c1c' },
    book_soulsteal: { spell: 'soulsteal', price: 12000, col: '#d880fc' },
    robe: { slot: 'armor', def: 3, regen: 1, price: 4500, col: '#f0e8e0' },
    pillow: { slot: 'armor', def: 5, col: '#e8e4f8' },                       // Daunenkissen aus Zimmer 13 (Geschenk des Tentakels)
    turmschild: { slot: 'armor', def: 8, col: '#e0c070' },                // Turmschild des Wachhauptmanns (Verlies)
    frostklinge: { slot: 'weapon', atk: 5, col: '#a4e4fc' },             // Frostklinge (Eiskeller): Kunst Eisschlag
    sternstab: { slot: 'weapon', atk: 6, col: '#fce890' },               // Sternenstab (Planetarium): Kunst Sternschnuppen
    donner: { slot: 'weapon', atk: 8, col: '#f8f070' },                  // Donnerpeitsche (erster ganzer Bossrausch): Kunst Kettenblitz
    kelle: { slot: 'acc', hp: 6, regen: 1, col: '#f8d048' },            // Goldene Schöpfkelle (Lohn der Kantinenchefin)
    unruh: { slot: 'acc', mp: 10, luck: 2, col: '#c8a060' },            // Unruh aus der Taschenuhr (Lohn des Uhrmachers)
    qing_pfeffer: { quest: 'ing', col: '#d83818' }, qing_kaese: { quest: 'ing', col: '#f8d048' }, qing_ei: { quest: 'ing', col: '#f0ece0' },
    qrad1: { quest: 'cog', col: '#c8a060' }, qrad2: { quest: 'cog', col: '#a8acb8' }, qrad3: { quest: 'cog', col: '#d88c40' },
    // Nebenaufträge: drei entlaufene Bücher (Bibliothekar), drei Koffer aus Zimmer 7 (Portier), die Untertasse (Gefangener)
    qbook_cook: { quest: 'book', col: '#e8a848' }, qbook_love: { quest: 'book', col: '#fc7cc8' }, qbook_phone: { quest: 'book', col: '#7cb8fc' },
    qcase1: { quest: 'case', col: '#a86c34' }, qcase2: { quest: 'case', col: '#7c4c24' }, qcase3: { quest: 'case', col: '#c8884c' },
    saucer: { quest: 'saucer', col: '#f0f0f8' },
    book_tetra: { spell: 'tetra', col: '#58f8f8' },
    book_donner: { spell: 'donner', col: '#c8ecff' },                        // Lohn der Wetterhexe Eulalia (Dorf Unkenbrunn): Donnerwort
    unkenkrone: { quest: 'crown', col: '#e8c040' },
    angel: { quest: 'rod', kram: 1, col: '#a87444' }, klammer: { quest: 'clip', kram: 1, col: '#d8dce8' }, angelhaken: { quest: 'rodhook', kram: 1, col: '#a87444' }, // Dorf-Abenteuer (js/dorf.js)
    stiefel: { quest: 'boot', kram: 1, col: '#5c3c24' }, goldkugel: { quest: 'ball', kram: 1, col: '#f8d048' },
    froschring: { slot: 'acc', luck: 3, mp: 6, col: '#78d860' },                // Siegelring der Brunnenunke (Dorf-Abenteuer)                          // Auftrag des Bürgermeisters: die Unkenkrone liegt im Moorpalast                          // Lohn des Bibliothekars: Tetra-Seelen
    porter: { slot: 'acc', mp: 12, def: 1, col: '#c83040' },                  // Portiersmütze (Lohn für die Koffer)
    ironball: { slot: 'acc', atk: 4, col: '#8c8c9c' },                        // Eisenkugel des Gefangenen (Lohn für die Untertasse)
    trident: { slot: 'weapon', atk: 5, col: '#58c8d8' },                     // Dreizack des Wassermanns (versunkene Kapelle)
    prisma: { slot: 'weapon', atk: 6, col: '#fc7cf8' },                      // Prismenklinge (Ende des Kaleidoskops)
    steinhaut: { slot: 'armor', def: 6, col: '#8c8478' },                    // Steinhaut (Lohn des Steingolems)
    taschenuhr: { slot: 'acc', atk: 1, def: 2, luck: 1, col: '#e8c060' },   // Taschenuhr des Grafen (Ende der Pendelhalle)
    schirm: { slot: 'acc', def: 3, luck: 1, col: '#3c5a4a' },              // Schirm mit Entenkopf (Ende der Lichterpassage)
    rec_kraken: { rec: 'kraken', col: '#7c4cc8' },     // Hotelbademantel (Portier): weich, heilt langsam
    // Schallplatten fürs Grammophon im Hotel (spielen ein Stück des Schlosses): gefunden, gekauft, eine liegt schon auf dem Teller
    rec_hotel: { rec: 'hotel', col: '#c89020' }, rec_title: { rec: 'title', col: '#9c6cfc' }, rec_stage1: { rec: 'stage1', price: 1500, col: '#fc7460' },
    rec_sea: { rec: 'sea', price: 1500, col: '#3cbcfc' }, rec_boss: { rec: 'boss', price: 3000, col: '#fc3c3c' }, rec_stage2: { rec: 'stage2', col: '#58f898' },
    rec_library: { rec: 'library', col: '#e8b070' }, rec_expo: { rec: 'expo', col: '#88d8a0' }, rec_chapel: { rec: 'chapel', col: '#d880fc' }, rec_sun: { rec: 'sun', col: '#f8b800' },
    rec_ending: { rec: 'ending', col: '#fce0a8' },
    rec_amtsmarsch: { rec: 'amtsmarsch', col: '#c8182c' }, rec_fahrstuhl: { rec: 'fahrstuhl', price: 2000, col: '#e8a848' }, // Behördentrakt
    aermel: { slot: 'armor', def: 4, col: '#2c2c38' },                         // Ärmelschoner (Registratur, oben auf der Galerie)
    // Kantine: wird gleich gegessen (nicht eingepackt) – heilt, das Tagesgericht stärkt drei Minuten lang (food: Werte wie Ausrüstung)
    linsen: { dish: 1, food: { def: 3 }, heal: 1, price: 1500, col: '#8c6428' }, schnitzel: { dish: 1, food: { atk: 3 }, heal: 1, price: 1500, col: '#d8a040' },
    currywurst: { dish: 1, food: { atk: 2, luck: 1 }, heal: 1, price: 1500, col: '#c84020' }, erbsen: { dish: 1, food: { def: 2, regen: 1 }, heal: 1, price: 1500, col: '#78a030' },
    fisch: { dish: 1, food: { luck: 1, greed: 1 }, heal: 1, price: 1500, col: '#e8c870' },
    kaffee: { dish: 1, mpFull: 1, price: 200, col: '#5c3818' }, kuchen: { dish: 1, heal: 0.5, price: 600, col: '#f0c060' },
  };
  const RECORDS = ['hotel', 'title', 'stage1', 'sea', 'boss', 'stage2', 'library', 'expo', 'chapel', 'sun', 'kraken', 'amtsmarsch', 'fahrstuhl', 'ending'];
  const hasRec = (id) => id === 'hotel' || !!inv['rec_' + id];
  const SLOTS = ['weapon', 'armor', 'acc', 'fam'], DRINKS = ['potion', 'elixir'];
  const STOCK = ['potion', 'elixir', 'leather', 'chain', 'silver', 'heartamulet', 'fairy', 'map', 'book_spirit', 'book_hellfire', 'book_soulsteal'];
  const once = (g) => !!(g.slot || g.key || g.spell || g.rec || g.quest); // gibt es nur einmal
  const BOSS_LOOT = [[[0, -1], 'batcard']];
  const MINI_LOOT = [[['side', 'pfad_f'], 'schellenkappe', 124, 10], [['side', 'umland_palast'], 'hellebarde', 56, 10], [['side', 'umland_palast'], 'unkenkrone', 59, 10], [['side', 'gruftgang'], 'schaufel', 43, 10], [['side', 'eiskeller'], 'strickschal', 44, 10], [['side', 'kanal'], 'filz', 85, 10], [['side', 'himmel'], 'windrose', 86, 8], [['side', 'zimmer13'], 'smoking', 13, 10], [['side', 'passage'], 'puppenkrone', 46, 17], [['side', 'theater'], 'opernglas', 96, 20], [['side', 'kapelle'], 'ewigeslicht', 44, 20], [['side', 'zwinger'], 'halsband', 32, 10], [['side', 'zwinger'], 'welpe', 27, 10], [['side', 'verlies'], 'turmschild', 62, 10], [['side', 'spiegel'], 'shadowcard', 20, 10], [['side', 'golemstollen'], 'steinhaut', 12, 10], [['side', 'galvani'], 'galvheart', 97, 25], [['side', 'heldenamt'], 'dienstsiegel', 14, 17], [['side', 'aktenkeller'], 'reisszahn', 8, 15], [['side', 'hauptpost'], 'posthorn', 100, 19], [['side', 'chefetage'], 'goldstempel', 69, 19], [['side', 'sternkuppel'], 'orrery', 30, 21], [['side', 'krater'], 'mondstein', 30, 19], [['side', 'kuckuck'], 'kuckucksfeder', 4, 13]]; // nach dem Doppelgänger: sein Schatten; nach dem Steingolem: Steinhaut; nach dem Erweckten: sein Glasherz
  const FINDS = [ // Einzelstücke: [Raum, Gegenstand, Kachel-x, Standreihe]
    [['side', 'kolosseum'], 'leather', 12, 7], [['side', 'kanal'], 'bloodstone', 43, 7], [['side', 'schatz'], 'greedring', 25, 6],
    [['side', 'verlies'], 'dragonfang', 28, 6], [['side', 'wehrgang'], 'luckcoin', 37, 6], [['side', 'himmel'], 'mirror', 44, 5],
    [['side', 'attic'], 'chicken', 12, 7], [['side', 'registratur'], 'aermel', 36, 4], [['side', 'paternoster'], 'rec_amtsmarsch', 3, 9],
    [['side', 'schatz'], 'rec_library', 19, 6], [['side', 'kanal'], 'rec_expo', 81, 7], [['side', 'verlies'], 'rec_chapel', 13, 7],
    [['side', 'himmel'], 'rec_sun', 66, 8], [['side', 'hotel'], 'rec_title', 58, 16], [['side', 'bahnhof'], 'rec_stage2', 66, 10],
    [['side', 'bahnhof'], 'rec_ending', 76, 3],
    [['side', 'hotel'], 'qbook_cook', 54, 10], [['side', 'wehrgang'], 'qbook_love', 38, 6], [['side', 'bahnhof'], 'qbook_phone', 5, 8],
    [['side', 'kolosseum'], 'qcase1', 57, 6], [['side', 'attic'], 'qcase2', 30, 10], [['side', 'kanal'], 'qcase3', 100, 10],
    [['side', 'zimmer13'], 'saucer', 7, 10],
    [['side', 'kapelle'], 'trident', 10, 17], [['side', 'kapelle'], 'rec_kraken', 39, 18],
    [['side', 'kaleido'], 'prisma', 108, 8], [['side', 'pendelhalle'], 'taschenuhr', 116, 17], [['side', 'passage'], 'schirm', 10, 9],
    [['side', 'eiskeller'], 'frostklinge', 15, 7], [['side', 'planetarium'], 'sternstab', 64, 7],
    [['side', 'eiskeller'], 'qing_pfeffer', 47, 7], [['side', 'mondmeer'], 'qing_kaese', 76, 15], [['side', 'theater'], 'qing_ei', 56, 11],
    [['side', 'automatenwerk'], 'qrad1', 87, 9], [['side', 'pendelhalle'], 'qrad2', 24, 17], [['side', 'glockenstuhl'], 'qrad3', 54, 10],
  ];
  // Nebenaufträge (Status, vierte Seite): Auftraggeber, Stücke, Szene zum Annehmen und zum Abgeben
  const QUESTS = [
    { id: 'books', who: 'lib', items: ['qbook_cook', 'qbook_love', 'qbook_phone'], start: 'libq', end: 'libq2' },
    { id: 'cases', who: 'conc', items: ['qcase1', 'qcase2', 'qcase3'], start: 'concq', end: 'concq2' },
    { id: 'saucer', who: 'pris', items: ['saucer'], start: 'pris2', end: 'pris3' },
    { id: 'kitchen', who: 'cook', items: ['qing_pfeffer', 'qing_kaese', 'qing_ei'], start: 'cookq', end: 'cookq2' },
    { id: 'clock', who: 'clock', items: ['qrad1', 'qrad2', 'qrad3'], start: 'clockq', end: 'clockq2' },
    { id: 'krone', who: 'buerger', items: ['unkenkrone'], start: 'buerger', end: 'buergerq2' },
  ];
  const questHas = (q) => q.items.every(i => inv[i]);
  const questState = (q) => flag['story_' + q.end] ? 'done' : flag['story_' + q.start] || q.items.some(i => inv[i]) ? 'open' : null;
  const DROPS = [['potion', 'potion', 'leather', 'silver'], ['potion', 'potion', 'chain', 'bloodrune', 'elixir'], ['potion', 'elixir', 'elixir', 'chain', 'bloodrune']];
  let buff = null; // Kantinenessen: { id, st: Werte, t: Restzeit in Spielschritten }
  let sere = null; // Ständchen der Knochenkapelle (js/kapelle.js): { st, t }
  function gear(stat) { let n = (buff && buff.st[stat] ? buff.st[stat] : 0) + (sere && sere.st[stat] ? sere.st[stat] : 0); for (const s of SLOTS) { const g = eq[s] && GEAR[eq[s]]; if (g && g[stat]) n += g[stat]; } return n + mahrStat(stat) + (typeof Kueche !== 'undefined' ? Kueche.stat(stat) : 0); } // Bann-Mahr zählt mit
  const DISHES = [null, 'linsen', 'schnitzel', 'currywurst', 'erbsen', 'fisch', null], BUFF_T = 10800; // So–Sa: Tagesgericht (am Wochenende nur Kaffee und Kuchen); drei Minuten
  const dishToday = () => DISHES[new Date().getDay()];
  function eat(id) { // Mahlzeit! Heilt, Kaffee füllt die MP, das Tagesgericht stärkt
    const g = GEAR[id], p = W.player;
    if (g.food) buff = { id, st: g.food, t: BUFF_T };
    if (g.heal) p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * g.heal));
    if (g.mpFull) mp = mpMax();
    if (!flag.ate) { flag.ate = 1; save(); }
    W.popup(p.cx, p.y - 8, tr('eatPop'), '#f8d878'); Audio8.sfx('chomp'); Audio8.sfx('heart');
  }
  const itemName = (id) => tr('item_' + id), itemDesc = (id) => tr('itemD_' + id);
  // Beschreibung unter einer Liste: eine Zeile, auf schmalen Schirmen (Handy quer mit Daumenrändern ~310, hoch 256) zwei Zeilen
  // statt über den Bildrand hinaus; up = wie weit die erste Zeile dann über y beginnt
  function drawDesc(ctx, s, cx, y, col, up = 5) {
    if (Font.width(s) <= View.w - 16) { Font.draw(ctx, s, cx, y, col, { align: 'center', shadow: '#000' }); return; }
    wrap(s, View.w - 16).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, cx, y - up + i * 10, col, { align: 'center', shadow: '#000' }));
  }
  if (on) { // Ring der Gier: jedes Gold zählt anderthalbfach
    const add = W.addScore;
    W.addScore = function (n, ...a) { return add.call(this, n > 0 && gear('greed') ? Math.round(n * 1.5) : n, ...a); };
  }
  function giveItem(id, found) { // found: Fund (Meldung, leeren Platz gleich belegen)
    const g = GEAR[id];
    inv[id] = (inv[id] || 0) + 1;
    let worn = false;
    if (found && g.slot && !eq[g.slot]) { eq[g.slot] = id; worn = true; applyHp(W.player); }
    save();
    if (g.spell) mp = mpMax(); // erster Zauber: volle MP
    if (found) { Game.note(worn ? 'castleFoundEq' : 'castleFound', itemName(id)); Audio8.sfx(once(g) ? 'bigItem' : 'item'); }
  }
  // Symbol 10×10: Klinge (Waffe), Brustpanzer (Rüstung), Ring (Amulett), Fläschchen (Trank), Rolle (Karte)
  function itemIcon(ctx, id, x, y) {
    const g = GEAR[id], c = g.col, R = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + a, y + b, w, h); };
    if (g.slot === 'weapon') { for (let i = 0; i < 7; i++) R(2 + i, 7 - i, 2, 1, c); R(8, 0, 1, 1, '#fcfcfc'); R(1, 7, 3, 1, '#6c4410'); R(2, 6, 1, 3, '#6c4410'); R(0, 9, 2, 1, '#c89020'); }
    else if (g.slot === 'armor') { R(1, 1, 3, 2, c); R(6, 1, 3, 2, c); R(2, 3, 6, 6, c); R(4, 1, 2, 1, '#000'); R(3, 4, 1, 4, '#fcfcfc'); R(2, 8, 6, 1, '#6c6c7c'); }
    else if (g.slot === 'acc') { R(2, 3, 6, 1, '#c89020'); R(2, 8, 6, 1, '#c89020'); R(1, 4, 1, 4, '#c89020'); R(8, 4, 1, 4, '#c89020'); R(3, 0, 4, 3, c); R(4, 1, 1, 1, '#fcfcfc'); }
    else if (g.slot === 'fam') { R(1, 0, 8, 10, c); R(2, 1, 6, 8, '#1c1028'); R(3, 3, 4, 3, c); R(4, 2, 2, 1, c); R(3, 7, 4, 1, '#c89020'); } // Begleiterkarte wie in SotN
    else if (g.spell) { R(1, 1, 8, 8, '#3c1c5c'); R(1, 1, 8, 1, '#c89020'); R(1, 8, 8, 1, '#c89020'); R(2, 2, 6, 6, '#24103c'); R(4, 3, 2, 3, c); R(3, 4, 4, 1, c); R(8, 2, 1, 6, '#e8e0c8'); } // Zauberbuch
    else if (g.quest === 'book') { R(1, 1, 8, 8, c); R(1, 1, 8, 1, '#fce0a8'); R(2, 2, 6, 6, '#3c2410'); R(3, 3, 4, 1, c); R(3, 5, 3, 1, c); R(8, 2, 1, 6, '#e8e0c8'); R(0, 8, 2, 2, c); R(8, 8, 2, 2, c); } // entlaufenes Buch (mit Beinchen)
    else if (g.quest === 'case') { R(1, 3, 8, 6, c); R(1, 3, 8, 1, '#e8c088'); R(3, 1, 4, 2, '#3c2410'); R(4, 1, 2, 1, '#c89020'); R(1, 6, 8, 1, '#3c2410'); R(4, 5, 2, 2, '#f8b800'); } // Koffer
    else if (g.quest === 'saucer') { R(0, 5, 10, 2, c); R(1, 7, 8, 1, '#a8a8b8'); R(3, 4, 4, 1, '#d8d8e8'); R(1, 5, 2, 1, '#7c9cd8'); } // Untertasse mit blauem Rand
    else if (g.quest === 'ing' && id === 'qing_pfeffer') { R(4, 0, 2, 2, '#3c8c2c'); R(3, 2, 4, 3, c); R(4, 5, 4, 3, c); R(6, 8, 3, 2, c); R(4, 3, 1, 2, '#fc8c6c'); } // Drachenpfeffer (Schote)
    else if (g.quest === 'ing' && id === 'qing_kaese') { R(0, 4, 10, 5, c); R(2, 2, 8, 2, c); R(5, 1, 5, 1, c); R(2, 5, 2, 2, '#c89020'); R(6, 6, 1, 1, '#c89020'); R(7, 3, 1, 1, '#c89020'); R(0, 8, 10, 1, '#a87c18'); } // Mondkäse (Ecke mit Kratern)
    else if (g.quest === 'ing') { R(3, 0, 4, 1, c); R(2, 1, 6, 2, c); R(1, 3, 8, 5, c); R(2, 8, 6, 2, c); R(3, 2, 1, 2, '#fcfcfc'); R(4, 5, 1, 1, '#1c1c1c'); R(6, 5, 1, 1, '#1c1c1c'); } // Riesenei (mit Augen, zwinkert)
    else if (g.quest === 'rod' || g.quest === 'rodhook') { for (let i = 0; i < 9; i++) R(1 + i, 9 - i, 1, 1, c); R(1, 8, 2, 2, '#c8a070'); R(9, 0, 1, 6, '#e8e8f0'); if (g.quest === 'rodhook') { R(8, 6, 1, 2, '#d8dce8'); R(9, 7, 1, 1, '#d8dce8'); } } // Angel (mit Büroklammerhaken)
    else if (g.quest === 'clip') { R(3, 0, 4, 1, c); R(2, 1, 1, 8, c); R(7, 1, 1, 6, c); R(3, 9, 4, 1, c); R(4, 2, 1, 6, c); R(5, 7, 1, 1, c); R(5, 2, 2, 1, '#fcfcfc'); } // Büroklammer
    else if (g.quest === 'boot') { R(2, 0, 4, 7, c); R(2, 6, 8, 3, c); R(2, 9, 8, 1, '#2c1c10'); R(3, 1, 1, 5, '#7c5434'); R(8, 6, 1, 1, '#7c5434'); } // alter Stiefel
    else if (g.quest === 'ball') { R(2, 1, 6, 8, c); R(1, 2, 8, 6, c); R(3, 2, 2, 2, '#fcfce0'); R(6, 7, 2, 1, '#a87018'); R(7, 6, 1, 1, '#a87018'); } // goldene Kugel
    else if (g.quest === 'crown') { R(1, 4, 8, 5, c); R(1, 1, 2, 3, c); R(4, 0, 2, 4, c); R(7, 1, 2, 3, c); R(1, 8, 8, 1, '#a87018'); R(4, 5, 2, 2, '#58f898'); R(2, 2, 1, 1, '#fce0a8'); R(5, 1, 1, 1, '#fce0a8'); } // Unkenkrone mit grünem Stein
    else if (g.quest === 'cog') { R(3, 0, 4, 10, c); R(0, 3, 10, 4, c); R(1, 1, 8, 8, c); R(4, 4, 2, 2, '#1c1410'); R(2, 2, 1, 1, '#fcfcfc'); R(1, 1, 1, 1, '#000'); R(8, 1, 1, 1, '#000'); R(1, 8, 1, 1, '#000'); R(8, 8, 1, 1, '#000'); } // Zahnrad
    else if (g.rec) { R(1, 1, 8, 8, '#141418'); R(0, 2, 10, 6, '#141418'); R(2, 0, 6, 10, '#141418'); R(2, 2, 1, 1, '#4c4c5c'); R(3, 3, 4, 4, c); R(4, 4, 2, 2, '#fcfcfc'); } // Schallplatte
    else if (g.dish) { R(0, 6, 10, 2, '#e8e4d8'); R(1, 8, 8, 1, '#a8a49c'); R(2, 3, 6, 3, c); R(3, 2, 4, 1, c); R(3, 3, 1, 1, '#fcfcfc'); R(8, 0, 1, 6, '#c8c8d8'); } // Teller
    else if (g.heal) { R(4, 0, 2, 1, '#8c5c2c'); R(4, 1, 2, 2, '#c8d8e8'); R(2, 3, 6, 6, '#c8d8e8'); R(3, 5, 4, 4, c); R(3, 4, 1, 2, '#fcfcfc'); }
    else { R(1, 2, 8, 6, c); R(0, 1, 2, 8, '#a89060'); R(8, 1, 2, 8, '#a89060'); R(3, 4, 4, 1, '#6c4410'); R(3, 6, 3, 1, '#6c4410'); }
  }
  class CastleLoot extends Ent { // Fund: schwebt (Einzelstück) oder fällt zu Boden (Beute), leuchtet in seiner Farbe
    constructor(id, x, y, find) { super(x - 5, y - 5, 10, 10); this.kind = 'prop'; this.id = id; this.find = find; this.vy = find ? 0 : -2.2; this.landed = !!find; }
    update() {
      this.t++;
      if (!this.landed) { this.vy = Math.min(this.vy + 0.15, 2.4); if (Phys.moveY(this, this.vy) === 1 || this.y > W.room.h * T) this.landed = true; }
      const p = W.player;
      if (!p.alive || this.t < 20 || !Phys.overlap(this, p)) return;
      this.dead = true;
      if (this.find) flag['find_' + this.find] = 1;
      giveItem(this.id, true);
      for (let i = 0; i < 16; i++) W.spawn(new Particle(this.cx + rnd(-5, 5), this.cy + rnd(-5, 5), rnd(-1, 1), rnd(-1.8, -0.4), i % 2 ? GEAR[this.id].col : '#fcfcfc', 40, 1, 0));
    }
    lightUp(L, cx, cy) { const v = parseInt(GEAR[this.id].col.slice(1), 16); L.push({ x: this.cx - cx, y: this.cy - cy, r: 22 + Math.sin(this.t * 0.08) * 3, c: [v >> 16, (v >> 8) & 255, v & 255], a: 0.55 }); }
    draw(ctx) {
      const bob = this.find || this.landed ? Math.round(Math.sin(this.t * 0.08) * 2) : 0;
      itemIcon(ctx, this.id, Math.round(this.x - W.cam.x), Math.round(this.y - W.cam.y) + bob - (this.find ? 2 : 0));
      if ((this.t >> 3) % 5 === 0) { ctx.fillStyle = '#fcfcfc'; ctx.fillRect(Math.round(this.x - W.cam.x) + 9, Math.round(this.y - W.cam.y) - 1 + bob, 1, 1); } // Funkeln
    }
  }
  function spawnFinds(s, r) {
    for (const [R, id, x, y] of FINDS) if (same(ref(R), s, r) && !flag['find_' + id]) W.spawn(new CastleLoot(id, x * T + 8, (y + 1) * T - 8, id));
    const def = S()[s].rooms[r];
    for (const [R, id] of BOSS_LOOT) if (same(ref(R), s, r) && boss[roomKey(s, r)] && !flag['find_' + id] && !inv[id]) W.spawn(new CastleLoot(id, (def.w - 14) * T + 8, (def.start.y + 1) * T - 10, id));
    for (const [R, id, x, y] of MINI_LOOT) if (same(ref(R), s, r) && mini[roomKey(s, r)] && !flag['find_' + id] && !inv[id]) W.spawn(new CastleLoot(id, x * T + 8, (y + 1) * T - 8, id));
  }

  // ---------------- Begleiter (Familiars wie in SotN): folgen dem Helden, steigen mit jedem Einsatz auf (bis LV 9) ----------------
  // Fledermausjunges: stürzt sich auf Gegner in der Nähe. Fee: heilt, wenn die Energie unter die Hälfte fällt (und will dafür
  // Komplimente). Tentakelchen: haut zu, was nah kommt, und redet zu viel. Treffer gehen wie bei der Peitsche über die
  // Trefferzonen der Gegner, aber nie auf Kerzen, Geschosse oder Geheimwände.
  const famLv = (id) => Math.min(9, 1 + Math.floor((famx[id] || 0) / 12));
  let famHits = 0;
  function famStrike(box, dmg, id = 'fam' + (++famHits)) { // id: ein Biss trifft jeden Gegner nur einmal
    let hit = false;
    for (const e of W.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
      if (e.kind === 'enemy' && e.rise !== undefined && e.rise < 12) continue;
      const vul = e.hurtBoxes ? e.hurtBoxes().some(b => Phys.overlap(box, b)) : Phys.overlap(box, e.hurtBox ? e.hurtBox() : e);
      if (vul && e.hit(dmg, id)) hit = true;
    }
    return hit;
  }
  function famTarget(f, rx, ry) { // nächster lebender Gegner im Bild innerhalb rx/ry um den Begleiter
    let best = null, bd = 1e9;
    for (const e of W.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss') || !(e.hp > 0) || e.dying || !e.onScreen(0)) continue;
      const dx = Math.abs(e.cx - f.cx), dy = Math.abs(e.cy - f.cy);
      if (dx > rx || dy > ry) continue;
      if (dx + dy < bd) { bd = dx + dy; best = e; }
    }
    return best;
  }
  class CastleFamiliar extends Ent {
    constructor(id) {
      const p = W.player;
      super(p.cx - 6, p.y - 10, 12, 10); this.kind = 'fx'; this.id = id; this.type = GEAR[id].fam; this.room = W.room; this.hist = []; this.ghost = null; this.swing = 0;
      this.cd = 60; this.target = null; this.dive = 0; this.slap = 0; this.say = null; this.sayT = 0; this.quip = 600 + Math.floor(Math.random() * 900); this.face = p.face;
    }
    gain(n) { // Erfahrung: alle 12 Punkte eine Stufe
      const before = famLv(this.id);
      famx[this.id] = (famx[this.id] || 0) + n;
      if (famLv(this.id) > before) { save(); W.popup(this.cx, this.y - 8, 'LV ' + famLv(this.id), '#58f898'); Audio8.sfx('oneUp'); }
    }
    talk() { const l = tr('famSay_' + this.type); this.say = Array.isArray(l) ? l[Math.floor(Math.random() * l.length)] : l; this.sayT = 150; }
    update() {
      this.t++;
      const p = W.player, lv = famLv(this.id);
      if (this.cd > 0) this.cd--;
      if (this.sayT > 0) this.sayT--;
      if (--this.quip <= 0) { this.quip = 1200 + Math.floor(Math.random() * 1200); if (this.type !== 'fairy') this.talk(); }
      if (this.type === 'dog') { this.dogTick(p, lv); return; }
      let tx = p.cx - p.face * (this.type === 'tent' ? 13 : 18), ty = p.feet - (this.type === 'tent' ? 12 : this.type === 'fairy' ? 42 : 34) + Math.sin(this.t * 0.07) * 3, k = 0.12;
      if (this.type === 'bat') {
        if (!this.target && !this.cd) { this.target = famTarget(this, 110, 70); this.dive = 0; }
        if (this.target) {
          const e = this.target;
          if (e.dead || !(e.hp > 0) || ++this.dive > 70) { this.target = null; this.cd = 30; }
          else {
            tx = e.cx; ty = e.cy; k = 0.2;
            if (Math.abs(e.cx - this.cx) < 9 && Math.abs(e.cy - this.cy) < 10) {
              if (famStrike({ x: this.x - 2, y: this.y - 2, w: this.w + 4, h: this.h + 4 }, 0.5 + 0.1 * (lv - 1))) { this.gain(1); Audio8.sfx('bat', this.cx); }
              this.target = null; this.cd = 70 - lv * 3;
            }
          }
        }
      } else if (this.type === 'tent') {
        if (this.slap > 0 && --this.slap === 6) {
          if (famStrike({ x: this.face > 0 ? this.cx : this.cx - 30, y: this.y - 6, w: 30, h: 20 }, 0.8 + 0.15 * (lv - 1))) this.gain(1);
        }
        if (!this.slap && !this.cd) { const e = famTarget(this, 34, 26); if (e) { this.face = e.cx > this.cx ? 1 : -1; this.slap = 12; this.cd = 48 - lv * 2; Audio8.sfx('slime', this.cx); } }
      } else if (this.type === 'shadow') { // Schattenzwilling: läuft 18 Bilder hinter dem Helden her und wiederholt jeden Hieb
        const form = p.batForm || p.mistForm || p.wolfForm;
        this.hist.push(form || !p.alive ? null : { x: p.cx, feet: p.feet, face: p.face, spr: p.sprite(), box: !p.atkSub && p.atkT >= 12 && p.atkT <= 17 ? p.whipBox() : null, id: p.atkId });
        if (this.hist.length > 18) this.hist.shift();
        const h = this.ghost = this.hist[0];
        if (h) {
          const off = -h.face * 14;
          tx = h.x + off; ty = h.feet - 14; k = 1; this.face = h.face;
          if (h.box) {
            let hit = false;
            for (const b of h.box) if (famStrike({ x: b.x + off, y: b.y, w: b.w, h: b.h }, 0.7 + 0.1 * (lv - 1), 'sh' + h.id)) hit = true;
            if (hit && this.swing !== h.id) { this.swing = h.id; this.gain(1); }
          }
        }
      } else if (this.type === 'fairy' && !this.cd && p.alive && p.hp < p.maxHp * 0.5) { // Fee: heilen
        const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * (0.12 + 0.02 * lv)));
        W.popup(p.cx, p.y - 10, '+' + Math.round((p.hp - before) * 10), '#58f898'); Audio8.sfx('holy');
        for (let i = 0; i < 12; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.y + rnd(0, 28), rnd(-0.4, 0.4), rnd(-1.2, -0.2), i % 2 ? '#58f898' : '#fcfcfc', 36, 1, 0));
        this.cd = 900 - lv * 60; this.gain(2); this.talk();
      }
      this.x += (tx - this.cx) * k; this.y += (ty - this.cy) * k;
      if (Math.abs(p.cx - this.cx) > 220 || Math.abs(p.cy - this.cy) > 160) { this.x = p.cx - 6; this.y = p.y - 10; } // zu weit weg: zurück zum Helden
      if (!this.slap && this.type !== 'shadow') this.face = this.target ? (this.target.cx > this.cx ? 1 : -1) : p.face;
    }
    dogTick(p, lv) { // Welpe: läuft am Boden hinter dem Helden her, springt nach, wenn er höher steht, und beißt Gegner in der Nähe
      if (this.h !== 12) { this.y += this.h - 12; this.w = 14; this.h = 12; this.vy = 0; }
      if (this.bite > 0) this.bite--;
      if (!this.target && !this.cd) this.target = famTarget(this, 96, 28);
      const e = this.target;
      if (e && (e.dead || !(e.hp > 0) || e.dying || Math.abs(e.cx - p.cx) > 150)) { this.target = null; this.cd = 20; }
      const gx = this.target ? this.target.cx : p.cx - p.face * 22, dx = gx - this.cx;
      this.vx = Math.abs(dx) > 5 ? Math.sign(dx) * Math.min(2.8, 0.7 + Math.abs(dx) * 0.06) : 0;
      if (this.vx) this.face = Math.sign(this.vx); else if (!this.target) this.face = p.face;
      this.vy = Math.min((this.vy || 0) + 0.26, 5.5);
      const wall = Phys.moveX(this, this.vx), r = Phys.moveY(this, this.vy); this.onGround = r === 1; if (r) this.vy = 0;
      if (this.onGround && (wall || (p.onGround && p.feet < this.y + this.h - 18 && Math.abs(p.cx - this.cx) < 70))) { this.vy = -4.4; Audio8.sfx('djump', this.cx); }
      if (this.target && Math.abs(this.target.cx - this.cx) < 14 && Math.abs(this.target.cy - this.cy) < 22 && !this.bite) { // Biss
        this.bite = 14; this.face = this.target.cx > this.cx ? 1 : -1; Audio8.sfx('chomp', this.cx);
        if (famStrike({ x: this.face > 0 ? this.cx : this.cx - 16, y: this.y - 6, w: 16, h: 18 }, 0.6 + 0.12 * (lv - 1))) this.gain(1);
        this.target = null; this.cd = 54 - lv * 3;
      }
      if (Math.abs(p.cx - this.cx) > 220 || Math.abs(p.cy - this.cy) > 140 || this.y > W.room.h * T) { this.x = p.cx - 7 - p.face * 16; this.y = p.feet - this.h; this.vy = 0; } // zu weit weg: zurück zum Helden
    }
    lightUp(L, cx, cy) { if (this.type === 'fairy') { const p = W.player, d = Math.hypot(p.cx - this.cx, p.cy - 8 - this.cy); L.push({ x: this.cx - cx, y: this.cy - cy, r: 32 + Math.sin(this.t * 0.1) * 3, c: [150, 240, 180], a: 0.1 + 0.16 * clamp((d - 10) / 30, 0, 1) }); } } // schwebt sie am Kopf des Helden, glimmt sie nur
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.cy - W.cam.y), t = this.t, f = this.face;
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(f > 0 ? x + a : x - a - w, y + b, w, h); };
      if (this.type === 'dog') { // Welpe Krümel: Blender-Bilder aus dem Atlas des Kettenhunds (hund.js)
        const A = typeof HUND_ART !== 'undefined' && HUND_ART.get(), P = A && A.pup;
        if (P) { const s = this.bite > 0 ? P.bite : Math.abs(this.vx) > 0.4 || !this.onGround ? P.run[(t >> 3) & 1] : P.sit; Sprites.draw(ctx, s, Math.round(this.cx - s.w / 2 - W.cam.x), Math.round(this.y + this.h - s.h + 1 - W.cam.y), f < 0); }
      } else if (this.type === 'shadow') { // Schattenzwilling: das Heldenbild von vor 18 Bildern, durchscheinend, mit Waffenstrich
        const h = this.ghost;
        if (h && h.spr) {
          const off = -h.face * 14;
          drawShadow(ctx, h.spr, h.x + off, h.feet, h.face < 0, 0.55);
          if (h.box) { ctx.fillStyle = 'rgba(160,110,230,0.5)'; for (const b of h.box) ctx.fillRect(Math.round(b.x + off + b.w / 2 - W.cam.x) - 1, Math.round(b.y + b.h / 2 - W.cam.y) - 1, 2, 2); }
        }
      } else if (this.type === 'bat') { // Fledermausjunges: zwei Flügelschläge, rote Augen
        const up = (t >> 2) & 1;
        R(-2, -2, 5, 4, '#2c1c3c'); R(-1, -3, 1, 1, '#2c1c3c'); R(2, -3, 1, 1, '#2c1c3c'); R(0, -1, 1, 1, '#fc3c3c'); R(2, -1, 1, 1, '#fc3c3c');
        if (up) { R(-7, -5, 5, 2, '#4c2c6c'); R(3, -5, 5, 2, '#4c2c6c'); R(-5, -3, 3, 1, '#4c2c6c'); R(3, -3, 3, 1, '#4c2c6c'); }
        else { R(-7, 0, 5, 2, '#4c2c6c'); R(3, 0, 5, 2, '#4c2c6c'); R(-5, -1, 3, 1, '#4c2c6c'); R(3, -1, 3, 1, '#4c2c6c'); }
      } else if (this.type === 'fairy') { // Fee: flirrende Flügel, grünes Haar, Funkenschweif
        const flap = (t >> 1) & 1;
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 0.6);
        R(-7, -8 + flap, 5, 4, '#a4e4fc'); R(3, -8 + flap, 5, 4, '#a4e4fc'); R(-6, -4, 4, 3, '#d8f4fc'); R(3, -4, 4, 3, '#d8f4fc'); // Flügel
        ctx.globalAlpha = 1;
        R(-1, -7, 3, 3, '#fce0a8'); R(-2, -8, 5, 1, '#f8d878'); R(-2, -7, 1, 3, '#f8d878'); R(1, -6, 1, 1, '#000'); // Kopf, goldenes Haar
        R(-1, -4, 3, 3, '#fc9cdc'); R(-2, -1, 5, 2, '#fc7cc8'); R(-1, 1, 1, 2, '#fce0a8'); R(1, 1, 1, 2, '#fce0a8'); // rosa Kleid, Beine
        R(3, -3, 1, 4, '#c89020'); R(3, -4, 1, 1, '#fcfcfc'); // Zauberstab
        if ((t >> 2) % 3 === 0) R(-4 - (t % 5), 3 + (t % 3), 1, 1, '#fcfcfc');
      } else { // Tentakelchen: kleiner lila Arm mit einem Auge, haut mit der Spitze zu
        const sw = Math.round(Math.sin(t * 0.12) * 1.5);
        for (let k = 0; k < 12; k++) { const hw = k < 7 ? 2 : 1; R(-hw + (k > 6 ? sw : 0), 6 - k, hw * 2, 1, '#7c2c98'); }
        R(-2, 6, 1, 1, '#4e1666'); R(1, 0, 1, 1, '#f0bcd8'); R(1, 3, 1, 1, '#f0bcd8');
        R(-1, -2 + 0, 3, 2, '#fcfcfc'); R(0, -2, 1, 1, '#1c0418'); R(-2, -3, 2, 1, '#16041e'); // Auge, Braue
        if (this.slap) { const e = this.slap > 6 ? 12 - this.slap : this.slap; R(2, 1, 4 + e * 3, 2, '#7c2c98'); R(4 + e * 3, 0, 2, 4, '#ac58c8'); } // Schlag
      }
      if (this.sayT > 0 && this.say) { // Sprechblase
        ctx.globalAlpha = Math.min(1, this.sayT / 20);
        const w = Font.width(this.say) + 6, bx = clamp(x - w / 2, 2, View.w - w - 2), by = y - 22;
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, by, w, 11);
        Font.draw(ctx, this.say, bx + 3, by + 2, this.type === 'fairy' ? '#b8fcd0' : this.type === 'dog' ? '#f8d8a8' : this.type === 'bat' ? '#c8a0fc' : this.type === 'shadow' ? '#b890f0' : '#e8b0fc');
        ctx.globalAlpha = 1;
      }
    }
  }
  // ---------------- Zauber wie in SotN: Befehl mit dem Steuerkreuz, dann Angriff (statt des Hiebs) ----------------
  // Gelernt aus Zauberbüchern (Laden des Bibliothekars). MP: 24 + 3 je Stufe, füllt sich langsam (1 MP alle 0,75 s), in der
  // Speicherkammer und beim Bibliothekar ganz. Befehle relativ zur Blickrichtung beim Angriff: F = vorwärts, B = rückwärts.
  // Seelenruf: B F ↑ ↓ – eine verirrte Seele sucht sich einen Gegner. Höllenfeuer: ↑ ↓ ↘ → – drei Feuerbälle im Fächer.
  // Seelenraub: B F ↘ ↓ ↙ B F – trifft alles im Bild und heilt pro Treffer. Schaden wächst mit der Stufe des Helden.
  const SPELLS = {
    spirit: { mp: 5, cmd: ['B', 'F', 'U', 'D'], col: '#a4e4fc' },
    hellfire: { mp: 12, cmd: ['U', 'D', 'DF', 'F'], col: '#fc7c1c' },
    soulsteal: { mp: 24, cmd: ['B', 'F', 'DF', 'D', 'DB', 'B', 'F'], col: '#d880fc' },
    tetra: { mp: 20, cmd: ['U', 'UF', 'F', 'DF', 'D'], col: '#58f8f8' },      // Tetra-Seelen: vier Seelen auf einmal (Lohn des Bibliothekars)
    donner: { mp: 16, cmd: ['F', 'D', 'U'], col: '#c8ecff' },                 // Donnerwort: Blitze in bis zu drei Gegner im Bild (Lohn der Wetterhexe)
  };
  const SPELL_IDS = ['spirit', 'hellfire', 'donner', 'tetra', 'soulsteal'];
  const known = (id) => !!inv['book_' + id];
  const mpMax = () => SPELL_IDS.some(known) || rel('bat') || rel('mist') || rel('wolf') || flag.mahr_ruf ? 24 + 3 * (lvl() - 1) + gear('mp') + Gewissen.mpBonus() : 0;
  let mp = 0, lastDir = '';
  const hist = [];
  const absDir = (s, face) => s.replace('F', face > 0 ? 'R' : 'L').replace('B', face > 0 ? 'L' : 'R');
  function cmdMatch(cmd, face) { // Schritte in dieser Reihenfolge, je höchstens 24 Bilder auseinander (Zwischenschritte erlaubt)
    let j = cmd.length - 1, last = rpg.frames;
    for (let i = hist.length - 1; i >= 0 && j >= 0; i--) {
      if (last - hist[i].f > 24) return false;
      if (hist[i].c === absDir(cmd[j], face)) { last = hist[i].f; j--; }
    }
    return j < 0;
  }
  function preUpdate(P) { // vor W.update: Steuerkreuz mitschreiben; Angriff nach einem Befehl wird zum Zauber
    const max = mpMax(), p = W.player;
    if (!max || !p || !p.alive) return;
    mp = Math.min(mp, max);
    const I = Input.held, c = (I.up ? 'U' : I.down ? 'D' : '') + (I.right ? 'R' : I.left ? 'L' : '');
    if (c !== lastDir) { if (c) { hist.push({ c, f: rpg.frames }); if (hist.length > 16) hist.shift(); } lastDir = c; }
    if (p.batForm || p.mistForm || p.wolfForm) return; // verwandelt: keine Zauber (zurück mit Sprung/Angriff, der Wolf mit ↑)
    if (P.jump && rel('wolf') && p.state === 'normal' && cmdMatch(['D', 'DF', 'F'], p.face)) { // ↓ ↘ → + Sprung: Wolfsgestalt
      hist.length = 0; P.jump = false;
      if (mp < WOLF_COST) { W.popup(p.cx, p.y - 10, 'MP!', '#7c84a8'); Audio8.sfx('wall'); return; }
      toWolf(p); return;
    }
    if (P.jump && rel('mist') && p.state === 'normal' && cmdMatch(['U', 'D'], p.face)) { // ↑ ↓ + Sprung: Nebelgestalt
      hist.length = 0; P.jump = false;
      if (mp < MIST_COST) { W.popup(p.cx, p.y - 10, 'MP!', '#7c84a8'); Audio8.sfx('wall'); return; }
      toMist(p); return;
    }
    if (P.jump && rel('bat') && p.state === 'normal' && cmdMatch(['D', 'U'], p.face)) { // ↓ ↑ + Sprung: Fledermausgestalt
      hist.length = 0; P.jump = false;
      if (mp < BAT_COST) { W.popup(p.cx, p.y - 10, 'MP!', '#7c84a8'); Audio8.sfx('wall'); return; }
      toBat(p); return;
    }
    if (P.sub && I.up && p.state === 'normal' && mahrEq('ruf')) { P.sub = false; mahrCast(p); return; } // ↑ + SUB: Ruf-Mahr (statt Spezialwaffe)
    if (!P.attack || p.state !== 'normal') return;
    for (const id of ['soulsteal', 'tetra', 'hellfire', 'donner', 'spirit']) {
      if (!known(id) || !cmdMatch(SPELLS[id].cmd, p.face)) continue;
      hist.length = 0; P.attack = false; // kein Hieb dazu
      if (mp < SPELLS[id].mp) { W.popup(p.cx, p.y - 10, 'MP!', '#7c84a8'); Audio8.sfx('wall'); return; }
      mp -= SPELLS[id].mp; cast(id);
      return;
    }
  }
  function cast(id) {
    const p = W.player, lv = lvl(), col = SPELLS[id].col;
    W.popup(p.cx, p.y - 14, tr('spell_' + id), col); p.powerT = Math.max(p.powerT || 0, 16); Input.rumble(0.3, 0.3, 120);
    for (let i = 0; i < 14; i++) W.spawn(new Particle(p.cx + rnd(-10, 10), p.y + rnd(0, 30), rnd(-0.6, 0.6), rnd(-1.6, -0.2), i % 2 ? col : '#fcfcfc', 30, 1, 0));
    if (id === 'spirit') { W.spawn(new CastleSpell('spirit', p.cx, p.y + 4, p.face * 1.5, -1.2, 2 + 0.12 * lv)); Audio8.sfx('holy'); }
    else if (id === 'tetra') { // vier Seelen fächern aus, jede sucht sich einen Gegner
      for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + (k - 1.5) * 0.7; W.spawn(new CastleSpell('spirit', p.cx, p.y + 4, Math.cos(a) * 1.8 * (k < 2 ? -1 : 1) * p.face + p.face * 0.6, Math.sin(a) * 1.6, 1.8 + 0.1 * lv)); }
      Audio8.sfx('holy'); Audio8.sfx('rosary');
    }
    else if (id === 'hellfire') {
      for (const a of [-0.28, 0, 0.28]) W.spawn(new CastleSpell('fire', p.cx + p.face * 8, p.y + 12, Math.cos(a) * 3.4 * p.face, Math.sin(a) * 3.4, 2.2 + 0.1 * lv));
      Audio8.sfx('fire'); Audio8.sfx('boom'); W.shake = Math.max(W.shake, 4);
    } else if (id === 'donner') { // die nächsten drei Gegner im Bild trifft je ein Blitz von oben; ohne Gegner schlägt er vor dem Helden ein
      const hit = [...W.ents].filter(e => !e.dead && (e.kind === 'enemy' || e.kind === 'boss') && e.hp > 0 && !e.dying && e.onScreen(0))
        .sort((a, b) => Math.abs(a.cx - p.cx) - Math.abs(b.cx - p.cx)).slice(0, 3);
      for (const e of hit) { famStrike({ x: e.x, y: e.y, w: e.w, h: e.h }, 2.6 + 0.12 * lv); W.spawn(new Dorf.Blitz(e.cx, e.cy)); W.sparks(e.cx, e.cy, 10); }
      if (!hit.length) W.spawn(new Dorf.Blitz(p.cx + p.face * 40, p.feet - 4));
      W.flash = 6; W.shake = Math.max(W.shake, 5); Audio8.sfx('boom'); Audio8.sfx('zap'); Input.rumble(0.6, 0.6, 200);
    } else { // Seelenraub: alles im Bild, jede Seele heilt
      W.flash = 8; Audio8.sfx('rosary');
      let n = 0;
      for (const e of [...W.ents]) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss') || !(e.hp > 0) || e.dying || !e.onScreen(0)) continue;
        if (famStrike({ x: e.x, y: e.y, w: e.w, h: e.h }, 1.5 + 0.06 * lv)) { n++; W.spawn(new CastleSpell('soul', e.cx, e.cy, 0, -1, 0)); }
      }
      if (n) { const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.min(8, n * 1 + 1)); W.popup(p.cx, p.y - 4, '+' + Math.round((p.hp - before) * 10), '#58f898'); }
    }
  }
  class CastleSpell extends Ent { // spirit: suchende Seele, fire: Feuerball, soul: geraubte Seele fliegt zum Helden
    constructor(type, x, y, vx, vy, dmg) { super(x - 4, y - 4, 8, 8); this.kind = 'fx'; this.type = type; this.vx = vx; this.vy = vy; this.dmg = dmg; this.target = null; }
    update() {
      this.t++;
      const p = W.player;
      if (this.type === 'soul') { // zum Helden ziehen
        const dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy) || 1;
        this.vx += dx / d * 0.5; this.vy += dy / d * 0.5; this.vx *= 0.9; this.vy *= 0.9;
        if (d < 10 || this.t > 90) this.dead = true;
      } else if (this.type === 'spirit') {
        if (!this.target || this.target.dead || !(this.target.hp > 0)) this.target = this.t > 8 ? famTarget(this, 220, 140) : null;
        if (this.target) { const dx = this.target.cx - this.cx, dy = this.target.cy - this.cy, d = Math.hypot(dx, dy) || 1; this.vx += dx / d * 0.35; this.vy += dy / d * 0.35; }
        const sp = Math.hypot(this.vx, this.vy); if (sp > 3) { this.vx *= 3 / sp; this.vy *= 3 / sp; }
        if (famStrike(this, this.dmg) || this.t > 200) { this.dead = true; W.sparks(this.cx, this.cy, 6); }
      } else { // Feuerball: bis zur Wand oder zum ersten Treffer
        const ch = Phys.tile(Math.floor(this.cx / T), Math.floor(this.cy / T));
        if (famStrike(this, this.dmg) || SOLID.includes(ch) || this.t > 90) { this.dead = true; W.sparks(this.cx, this.cy, 8); Audio8.sfx('explode', this.cx); }
        if (this.t % 3 === 0) W.spawn(new Particle(this.cx, this.cy, rnd(-0.3, 0.3), rnd(-0.6, 0), this.t % 2 ? '#fc7c1c' : '#f8b800', 14, 1, 0));
      }
      this.x += this.vx; this.y += this.vy;
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.cy - cy, r: this.type === 'fire' ? 26 : 20, c: this.type === 'fire' ? [252, 140, 40] : this.type === 'soul' ? [216, 128, 252] : [164, 228, 252], a: 0.6 }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.cy - W.cam.y), t = this.t;
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
      if (this.type === 'fire') { R(-3, -3, 6, 6, '#fc7c1c'); R(-2, -2, 4, 4, '#f8b800'); R(-1, -1, 2, 2, '#fcfcfc'); if (t & 2) R(-4 - Math.sign(this.vx) * 2, -1, 2, 2, '#fc3c1c'); }
      else if (this.type === 'soul') { R(-2, -2, 4, 4, '#d880fc'); R(-1, -1, 2, 2, '#fcfcfc'); }
      else { // Seele: kleiner Schädel mit Schweif
        ctx.globalAlpha = 0.5; R(-Math.round(this.vx * 2) - 2, -Math.round(this.vy * 2) - 1, 3, 3, '#a4e4fc'); ctx.globalAlpha = 1;
        R(-3, -3, 6, 5, '#d8f4fc'); R(-2, 2, 4, 2, '#d8f4fc'); R(-2, -1, 1, 2, '#1c2c4c'); R(1, -1, 1, 2, '#1c2c4c'); if ((t >> 3) & 1) R(-1, 3, 2, 1, '#1c2c4c');
      }
    }
  }
  // ---------------- Fledermausgestalt (Relikt „Seele der Fledermaus“, Lohn des Sonnenwächters) ----------------
  // ↓ ↑ + Sprung verwandelt (4 MP, dann 1 MP alle 0,6 s); Sprung oder Angriff verwandelt zurück, wenn Platz ist, bei 0 MP von
  // selbst. Die Fledermaus fliegt frei in alle Richtungen, ist nur 10×10 groß (passt durch enge Lücken) und greift nicht an.
  // Ein Raumwechsel verwandelt zurück. Der Held bleibt derselbe (Player), nur Update und Zeichnen laufen hier.
  const BAT_H = 10, BAT_COST = 4, HERO_H = 28;
  function freeBox(x, y, w, h) {
    for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 1) / T); ty++) for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 1) / T); tx++) if (SOLID.includes(Phys.tile(tx, ty))) return false;
    return true;
  }
  function toBat(p) {
    p.batForm = true; p.batT = 0; p.state = 'normal'; p.atkT = 0; p.dashT = 0; p.ledge = null; p.wallSlide = 0; p.crouch = false; p.crouchAtk = false;
    const feet = p.y + p.h; p.h = BAT_H; p.y = feet - HERO_H + 4; p.vx = 0; p.vy = -0.5; p.onGround = false; // ab den Füßen, auch wenn geduckt
    mp -= BAT_COST; Audio8.sfx('bat'); Input.rumble(0.3, 0.2, 100);
    for (let i = 0; i < 16; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.cy + rnd(-10, 10), rnd(-1, 1), rnd(-1, 1), i % 2 ? '#9c6cfc' : '#2c1c3c', 26, 1, 0));
  }
  function fromBat(p, force) { // Gestalt zurück (Fledermaus oder Nebel): Füße knapp darunter, sonst etwas höher oder tiefer, wo Platz ist
    const base = p.y + p.h + 14, col = p.mistForm ? '#a4b4d8' : '#9c6cfc';
    for (const dy of [0, -8, 8, -16, 16, -24]) {
      const y = base + dy - HERO_H;
      if (freeBox(p.x, y, p.w, HERO_H) && !grateAt(p.x, y, p.w, HERO_H)) {
        p.batForm = false; p.mistForm = false; p.h = HERO_H; p.y = y; p.vy = 0; Audio8.sfx('bat');
        for (let i = 0; i < 12; i++) W.spawn(new Particle(p.cx + rnd(-6, 6), p.cy + rnd(-12, 12), rnd(-1, 1), rnd(-1, 1), col, 22, 1, 0));
        return true;
      }
    }
    if (force) { p.y = p.y + p.h - HERO_H; p.batForm = false; p.mistForm = false; p.h = HERO_H; return true; }
    W.popup(p.cx, p.y - 8, '!', '#fc7460'); Audio8.sfx('wall'); return false; // zu eng (oder mitten im Gitter)
  }
  // ---------------- Nebelgestalt (Relikt „Asche des Nebels“, Lohn der Menschenfalle) ----------------
  // ↑ ↓ + Sprung (6 MP, dann 1 MP alle 0,5 s): langsam schwebender Nebel, unverwundbar, schwebt durch Gitter (CastleGrate).
  // Sprung oder Angriff: zurück, wenn Platz ist (nicht mitten im Gitter). Raumwechsel verwandelt zurück.
  const MIST_H = 12, MIST_COST = 6;
  function toMist(p) {
    p.mistForm = true; p.batT = 0; p.state = 'normal'; p.atkT = 0; p.dashT = 0; p.ledge = null; p.wallSlide = 0; p.crouch = false; p.crouchAtk = false;
    const feet = p.y + p.h; p.h = MIST_H; p.y = feet - MIST_H - 6; p.vx = 0; p.vy = 0; p.onGround = false; // ab den Füßen (der Befehl endet geduckt)
    mp -= MIST_COST; Audio8.sfx('whoosh'); Input.rumble(0.2, 0.2, 100);
    for (let i = 0; i < 20; i++) W.spawn(new Particle(p.cx + rnd(-10, 10), p.cy + rnd(-14, 6), rnd(-0.6, 0.6), rnd(-0.8, 0.2), i % 2 ? '#a4b4d8' : '#e8ecfc', 30, 1, 0));
  }
  function mistUpdate(p) {
    p.inv = Math.max(p.inv, 2); p.state = 'normal'; // Nebel ist nicht zu treffen
    const I = Input.held, P = Input.pressed;
    if ((P.jump || P.attack) && p.batT > 10 && fromBat(p)) { p.inv = 30; return; }
    p.batT++;
    if (p.batT % 30 === 0 && --mp <= 0) { mp = 0; fromBat(p, true); return; }
    const tx = (I.right ? 1 : 0) - (I.left ? 1 : 0), ty = (I.down ? 1 : 0) - (I.up ? 1 : 0);
    p.vx += (tx * 1.4 - p.vx) * 0.15; p.vy += (ty * 1.2 - p.vy) * 0.15;
    if (tx) p.face = tx;
    Phys.moveX(p, p.vx); Phys.moveY(p, p.vy);
    const H = W.room.h * T;
    if (p.y < 0) { p.y = 0; p.vy = 0; }
    if (p.y + p.h > H) { p.y = H - p.h; p.vy = 0; }
    if (!W.room.wrap) p.x = clamp(p.x, 0, W.room.w * T - p.w);
    p.onGround = false;
  }
  function mistDraw(p, ctx, cam) {
    const x = p.cx - cam.x, y = p.cy - cam.y, t = p.batT;
    for (let i = 0; i < 7; i++) { // wabernde Nebelballen
      const a = t * 0.05 + i * 0.9, r = 4 + (i % 3);
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 0.1 + i);
      ctx.fillStyle = i % 2 ? '#a4b4d8' : '#e8ecfc';
      ctx.beginPath(); ctx.arc(Math.round(x + Math.cos(a) * 6), Math.round(y + Math.sin(a * 1.3) * 4), r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fc3c3c'; ctx.fillRect(Math.round(x) - 2 + p.face, Math.round(y) - 1, 1, 1); ctx.fillRect(Math.round(x) + 1 + p.face, Math.round(y) - 1, 1, 1); // zwei Augen im Nebel
  }
  // Gitter: Eisenstäbe über einige Kachelreihen; schiebt jeden Helden zurück, der kein Nebel ist (Gegner und Geschosse stört es nicht).
  // pet: Haustierklappe (eine Kachel hoch, in einer Wand) – nur der Wolf kommt durch, sie schwingt hinter ihm nach
  class CastleGrate extends Ent {
    constructor(g) { super(g.x * T + 4, g.y0 * T, 8, (g.y1 - g.y0 + 1) * T); this.kind = 'prop'; this.pet = !!g.pet; this.swing = 0; }
    update() { this.t++; const p = W.player; if (this.pet && p && p.wolfForm && Phys.overlap(this, p)) { if (this.swing < 8) Audio8.sfx('creak'); this.swing = 24; } else if (this.swing > 0) this.swing--; }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x) - 4, y = Math.round(this.y - W.cam.y), h = this.h;
      if (this.pet) { // Rahmen aus Messing, Klappe aus Holz mit Pfote; schwingt, wenn der Wolf durchläuft
        const a = Math.round(Math.sin(this.swing * 0.5) * this.swing / 3);
        ctx.fillStyle = '#5c3a14'; ctx.fillRect(x, y, 16, h); ctx.fillStyle = '#c8a050'; ctx.fillRect(x, y, 16, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + 15, y, 1, h);
        ctx.fillStyle = '#2c1a0a'; ctx.fillRect(x + 2, y + 2, 12, h - 2);
        ctx.fillStyle = '#7c5428'; ctx.fillRect(x + 2 + Math.max(0, a), y + 2, 12 - Math.abs(a), h - 2); ctx.fillStyle = '#9c6c34'; ctx.fillRect(x + 2 + Math.max(0, a), y + 2, 12 - Math.abs(a), 1);
        if (!a) { ctx.fillStyle = '#e8c070'; ctx.fillRect(x + 7, y + 8, 3, 3); ctx.fillRect(x + 6, y + 6, 1, 1); ctx.fillRect(x + 8, y + 5, 1, 1); ctx.fillRect(x + 10, y + 6, 1, 1); } // Pfote
        return;
      }
      ctx.fillStyle = '#1c1c24'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 1 + i * 4, y, 3, h);
      ctx.fillStyle = '#4c4c5c'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 1 + i * 4, y, 2, h);
      ctx.fillStyle = '#8c8c9c'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 1 + i * 4, y, 1, h);
      ctx.fillStyle = '#3c3c4c'; ctx.fillRect(x, y + 3, 16, 3); ctx.fillRect(x, y + Math.round(h / 2), 16, 3); ctx.fillRect(x, y + h - 4, 16, 3); // Querstreben
      ctx.fillStyle = '#7c7c8c'; ctx.fillRect(x, y + 3, 16, 1); ctx.fillRect(x, y + Math.round(h / 2), 16, 1); ctx.fillRect(x, y + h - 4, 16, 1);
    }
  }
  const grateAt = (x, y, w, h) => W.ents.some(e => e instanceof CastleGrate && x < e.x + e.w && x + w > e.x && y < e.y + e.h && y + h > e.y);
  function grateBlock(p) { // nach der Bewegung: wer kein Nebel ist, wird vor das Gitter zurückgeschoben (an der Klappe: wer kein Wolf ist)
    for (const g of W.ents) if (g instanceof CastleGrate && (g.pet ? !p.wolfForm : !p.mistForm) && Phys.overlap(p, g)) { p.x = p.cx < g.cx ? g.x - p.w : g.x + g.w; p.vx = 0; p.dashT = 0; }
  }
  // Der Gefangene (Kerker): Skelett in Lumpen, Kette am Knöchel, eine Teetasse in der Hand – sitzt dort seit 1391
  function drawPrisoner(ctx, cx, feet, t, flip) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, B = '#e8e0c8', S = '#a8a088';
    for (let i = 0; i < 6; i++) R(-7 - i * 3, -2, 2, 1, '#5c5c6c'); R(-4, -3, 3, 2, '#6c6c7c'); // Kette zur Wand, Fußfessel
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_prisoner' + ((t >> 3) & 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur, der Kiefer klappert
    R(-3, -2, 2, 2, B); R(2, -2, 2, 2, B); R(-2, -10, 1, 8, B); R(2, -10, 1, 8, B); // Beine
    R(-4, -22 + bob, 9, 12, '#6c4c2c'); R(-4, -12 + bob, 2, 2, '#6c4c2c'); R(2, -12 + bob, 3, 3, '#6c4c2c'); R(-3, -21 + bob, 7, 1, '#8c6c44'); // Lumpen
    R(-1, -19 + bob, 3, 1, B); R(-1, -17 + bob, 3, 1, B); R(-1, -15 + bob, 3, 1, B); // Rippen im Riss
    R(-5, -20 + bob, 1, 8, B); R(5, -20 + bob, 1, 5, B); R(6, -16 + bob, 3, 2, '#fcfcfc'); R(8, -16 + bob, 1, 1, '#c8c8d8'); // Arme, Teetasse
    R(-3, -30 + bob, 7, 6, B); R(-3, -25 + bob, 7, 1, S); R(-1, -28 + bob, 1, 2, '#1c1410'); R(2, -28 + bob, 1, 2, '#1c1410'); // Schädel
    R(-2, -24 + bob, 5, 1, S); R(-1, -23 + bob + ((t >> 3) & 1), 3, 1, B); // Kiefer klappert
  }
  function batUpdate(p) {
    if (p.inv > 0) p.inv--;
    p.state = 'normal'; // Treffer werfen die Fledermaus nur kurz zurück
    const I = Input.held, P = Input.pressed;
    if ((P.jump || P.attack) && p.batT > 10 && fromBat(p)) return;
    p.batT++; p.walkT++;
    if (p.batT % 36 === 0 && --mp <= 0) { mp = 0; fromBat(p, true); return; }
    const tx = (I.right ? 1 : 0) - (I.left ? 1 : 0), ty = (I.down ? 1 : 0) - (I.up ? 1 : 0);
    p.vx += (tx * 2.4 - p.vx) * 0.25; p.vy += (ty * 2.1 + (ty ? 0 : Math.sin(p.batT * 0.15) * 0.25) - p.vy) * 0.25;
    if (tx) p.face = tx;
    Phys.moveX(p, p.vx); Phys.moveY(p, p.vy);
    const H = W.room.h * T;
    if (p.y < 0) { p.y = 0; p.vy = 0; }
    if (p.y + p.h > H) { p.y = H - p.h; p.vy = 0; }
    if (!W.room.wrap) p.x = clamp(p.x, 0, W.room.w * T - p.w);
    p.onGround = false;
  }
  function batDraw(p, ctx, cam) {
    if (p.inv > 0 && (W.frame & 2)) return;
    const x = Math.round(p.cx - cam.x), y = Math.round(p.cy - cam.y), f = p.face, up = (p.batT >> 2) & 1;
    const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(f > 0 ? x + a : x - a - w, y + b, w, h); };
    R(-3, -3, 7, 6, '#1c1028'); R(-2, -4, 2, 1, '#1c1028'); R(2, -4, 2, 1, '#1c1028'); // Körper, Ohren
    R(1, -1, 1, 1, '#fc3c3c'); R(3, -1, 1, 1, '#fc3c3c'); R(-2, 2, 6, 1, '#3c2850'); // Augen, Bauch
    const wy = up ? -6 : 1, wc = '#4c2c6c', wh = '#9c6cfc';
    R(-11, wy, 8, 2, wc); R(-8, wy + 2, 5, 1, wc); R(4, wy, 8, 2, wc); R(4, wy + 2, 5, 1, wc); // Flügel
    R(-11, wy, 8, 1, wh); R(4, wy, 8, 1, wh);
    if (p.batT % 6 < 3) R(-1, 4, 1, 1, '#9c6cfc'); // Schimmer
  }
  // ---------------- Wolfsgestalt (Relikt „Seele des Wolfs“, Lohn der Eishexe) ----------------
  // ↓ ↘ → + Sprung (4 MP, dann 1 MP je Sekunde): flach und schnell am Boden, springt, Angriff = Biss mit einem Satz nach vorn.
  // ↑ am Boden verwandelt zurück, wenn über dem Wolf Platz ist; bei 0 MP von selbst, sobald es geht. Nur der Wolf passt durch
  // Haustierklappen (CastleGrate mit pet). Raumwechsel verwandelt zurück.
  const WOLF_H = 12, WOLF_COST = 4, WOLF_RUN = 2.7, WOLF_JUMP = -4.4, WOLF_GRAV = 0.21, WOLF_FALL = 4.2;
  function toWolf(p) {
    p.wolfForm = true; p.batT = 0; p.biteT = 0; p.wolfHurt = 0; p.state = 'normal'; p.atkT = 0; p.dashT = 0; p.ledge = null; p.wallSlide = 0;
    p.crouch = false; p.crouchAtk = false; p.slideT = 0;
    const feet = p.y + p.h; p.h = WOLF_H; p.y = feet - WOLF_H; p.vy = Math.min(p.vy, 0); // ab den Füßen
    mp -= WOLF_COST; Audio8.sfx('growl'); Input.rumble(0.3, 0.2, 100);
    for (let i = 0; i < 16; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.feet - rnd(0, 20), rnd(-1, 1), rnd(-1.2, 0.2), i % 2 ? '#8ca4c8' : '#2c3448', 26, 1, 0));
  }
  function fromWolf(p, quiet) { // zurück: stehend, sonst geduckt – im Tunnel oder in der Klappe geht es nicht
    const feet = p.y + p.h;
    for (const h of [HERO_H, 20]) {
      const y = feet - h;
      if (!freeBox(p.x, y, p.w, h) || grateAt(p.x, y, p.w, h)) continue;
      p.wolfForm = false; p.h = h; p.y = y; p.crouch = h < HERO_H; p.biteT = 0; p.vx *= 0.3;
      Audio8.sfx('bat');
      for (let i = 0; i < 12; i++) W.spawn(new Particle(p.cx + rnd(-6, 6), p.feet - rnd(0, 24), rnd(-1, 1), rnd(-1, 0.4), '#8ca4c8', 22, 1, 0));
      return true;
    }
    if (!quiet) { W.popup(p.cx, p.y - 8, '!', '#fc7460'); Audio8.sfx('wall'); }
    return false;
  }
  const biteBox = (p) => ({ x: p.face > 0 ? p.x + p.w - 2 : p.x - 14, y: p.y - 2, w: 16, h: p.h + 2 });
  function wolfUpdate(p) {
    const I = Input.held, P = Input.pressed;
    if (p.inv > 0) p.inv--;
    if (p.state === 'hurt') { p.state = 'normal'; p.wolfHurt = 18; p.biteT = 0; } // Treffer: kurz zurückgeworfen (Schwung aus hurt)
    if (p.plat) { const [cdx, cdy] = p.plat.carryAt ? p.plat.carryAt(p.cx) : [p.plat.dx, p.plat.dy || 0]; Phys.moveX(p, cdx); p.y += cdy; p.plat = null; }
    if (P.up && p.onGround && p.batT > 10 && !p.wolfHurt && fromWolf(p)) return;
    p.batT++;
    if (p.batT % 60 === 0) { if (mp > 0) mp--; if (mp <= 0 && fromWolf(p, true)) return; } // leer: zurück, sobald Platz ist
    const ctl = p.wolfHurt > 0 ? 0 : 1, tx = ctl * ((I.right ? 1 : 0) - (I.left ? 1 : 0));
    if (p.wolfHurt > 0) p.wolfHurt--;
    if (p.biteT > 0) { // Biss: Satz nach vorn, die Schnauze trifft jeden Gegner einmal
      p.biteT--;
      if (p.biteT > 4 && famStrike(biteBox(p), 1.5 + 0.1 * lvl(), p.biteId) && !p.biteHit) { p.biteHit = true; Audio8.sfx('chomp'); Input.rumble(0.3, 0.3, 80); }
    } else if (tx) { p.face = tx; p.vx += (tx * WOLF_RUN - p.vx) * (p.onGround ? 0.22 : 0.1); }
    else p.vx *= p.onGround ? 0.72 : 0.97;
    if (ctl && P.attack && p.biteT <= 0) { p.biteT = 16; p.biteHit = false; p.biteId = 'wolf' + (++famHits); p.vx = p.face * 4.2; if (p.onGround) p.vy = -1.4; Audio8.sfx('whoosh'); }
    if (ctl && P.jump && p.onGround) { p.vy = WOLF_JUMP; p.onGround = false; Audio8.sfx('djump'); }
    if (!I.jump && p.vy < -1.6 && p.biteT <= 0) p.vy = -1.6; // kurz gedrückt = kleiner Sprung
    p.vy = Math.min(p.vy + WOLF_GRAV, WOLF_FALL);
    if (Phys.moveX(p, p.vx)) { p.vx = 0; if (p.biteT > 4) p.biteT = 4; }
    const r = Phys.moveY(p, p.vy);
    p.onGround = r === 1;
    if (r) p.vy = 0;
    p.checkPlatforms(); p.clampRoom(); p.hazards(); p.trackSafe();
    if (p.onGround && Math.abs(p.vx) > 0.6) { p.walkT += Math.abs(p.vx) / 1.6; if (p.batT % 14 === 0) Audio8.sfx('step'); }
  }
  // Wolf (seitlich, gut 30×16): dunkles Fell, heller Rücken, rotes Auge; Laufen in vier Bildern, im Sprung gestreckt, beim Biss offene Schnauze
  const WOLF_LEGS = [ // [x, Anhebung, Länge] für Hinterbein, Hinterbein, Vorderbein, Vorderbein
    [[-9, 0, 4], [-6, 1, 3], [4, 1, 3], [7, 0, 4]], [[-8, 0, 4], [-4, 0, 4], [2, 0, 4], [6, 0, 4]],
    [[-7, 1, 3], [-4, 0, 4], [3, 0, 4], [8, 1, 3]], [[-8, 0, 4], [-5, 0, 4], [5, 0, 4], [7, 0, 4]],
    [[-8, 0, 4], [-5, 0, 4], [3, 0, 4], [6, 0, 4]], // steht
    [[-11, 2, 3], [-9, 3, 3], [6, 3, 3], [9, 2, 3]], // im Sprung gestreckt
  ];
  function wolfDraw(p, ctx, cam) {
    if (p.inv > 0 && (W.frame & 2)) return;
    const x = Math.round(p.cx - cam.x), y = Math.round(p.y + p.h - cam.y), f = p.face;
    const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(f > 0 ? x + a : x - a - w, y + b, w, h); };
    const D = '#1c2030', M = '#3c4660', L = '#7c8cac', HI = '#b8c8e4', air = !p.onGround, bite = p.biteT > 4;
    const ph = air ? 5 : Math.abs(p.vx) > 0.6 ? Math.floor(p.walkT / 3) & 3 : 4, bob = ph === 1 || ph === 3 ? -1 : 0;
    for (const [lx, up, lh] of WOLF_LEGS[ph]) { R(lx, -lh - up, 2, lh, D); R(lx, -1 - up, 3, 1, D); } // Beine, Pfoten
    R(-10, -10 + bob, 16, 6, M); R(-9, -11 + bob, 13, 1, L); R(-7, -10 + bob, 8, 1, HI); // Rumpf, heller Rücken
    R(-10, -5 + bob, 14, 1, D); R(-8, -4 + bob, 10, 1, '#2c3448'); // Bauch
    const sw = air ? 1 : (p.batT >> 3) & 1; // Rute weht
    R(-15, -12 + bob - sw, 3, 2, M); R(-13, -11 + bob - sw, 3, 2, M); R(-11, -10 + bob, 2, 2, M); R(-16, -12 + bob - sw, 1, 1, HI);
    const hx = bite ? 2 : 0, hy = bite ? 1 : 0; // Kopf: beim Biss nach vorn gestreckt
    R(4 + hx, -13 + bob + hy, 6, 6, M); R(4 + hx, -13 + bob + hy, 5, 1, L); R(5 + hx, -15 + bob + hy, 2, 2, M); R(5 + hx, -15 + bob + hy, 1, 1, L); // Kopf, Ohr
    R(10 + hx, -11 + bob + hy, 4, 2, M); R(13 + hx, -11 + bob + hy, 1, 1, D); // Schnauze, Nase
    if (bite) { R(10 + hx, -8 + bob + hy, 4, 1, M); R(10 + hx, -9 + bob + hy, 1, 1, '#fcfcfc'); R(12 + hx, -9 + bob + hy, 1, 1, '#fcfcfc'); } // offener Kiefer, Zähne
    else R(10 + hx, -9 + bob + hy, 3, 1, D);
    R(7 + hx, -11 + bob + hy, 2, 1, (p.batT >> 2) % 20 === 0 ? M : '#fc3c3c'); // Auge (blinzelt)
    R(3, -8 + bob, 2, 3, L); // Halskrause
  }
  if (on) {
    const up = Player.prototype.update, dr = Player.prototype.draw, sc = Player.prototype.setCrouch;
    Player.prototype.update = function (...a) {
      if ((this.batForm || this.mistForm || this.wolfForm) && this.state === 'dead') { this.y -= HERO_H - this.h; this.batForm = false; this.mistForm = false; this.wolfForm = false; this.h = HERO_H; }
      if (this.superT > 0) { if (this.state === 'normal' && this.alive && !this.batForm && !this.mistForm && !this.wolfForm) return superUpdate(this); this.superT = 0; } // Supersprung
      if (rel('diver') && this.alive && (this.state === 'normal' || this.state === 'hurt') && !this.batForm && !this.mistForm && !this.wolfForm && inWater(this)) return swimUpdate(this, up, a); // Taucherhelm
      return this.batForm ? batUpdate(this) : this.mistForm ? mistUpdate(this) : this.wolfForm ? wolfUpdate(this) : up.apply(this, a);
    };
    Player.prototype.draw = function (ctx, cam) { return this.batForm ? batDraw(this, ctx, cam) : this.mistForm ? mistDraw(this, ctx, cam) : this.wolfForm ? wolfDraw(this, ctx, cam) : dr.call(this, ctx, cam); };
    Player.prototype.setCrouch = function (on) { if (!this.batForm && !this.mistForm && !this.wolfForm) return sc.call(this, on); }; // Treffer und Stürze ändern die Tiergestalt nicht
    const hz = Player.prototype.hazards;
    Player.prototype.hazards = function () { // mit Taucherhelm ist Wasser kein Abgrund mehr; durch einen Schacht unten geht es weiter, statt abzustürzen
      if (this.y > W.room.h * T - 12 && doorsOf(W.stage, W.roomIdx).some(d => isEdge(d.place) && d.place.e === 'B' && this.cx >= d.place.x * T - 6 && this.cx <= (d.place.x + 2) * T + 6)) return;
      if (rel('diver') && Phys.tile(Math.floor(this.cx / T), Math.floor((this.feet - 6) / T)) === '~') { if (this.y > W.room.h * T + 8) this.fallPenalty(4); return; }
      return hz.call(this);
    };
  }
  // Statusbildschirm, Seite 2: gelernte Zauber mit Befehl (Blick nach rechts) und MP-Kosten
  function drawSpells(ctx) {
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16);
    const ARROW = { F: '→', B: '←', U: '↑', D: '↓', DF: '↘', DB: '↙', UF: '↗' };
    Font.draw(ctx, 'MP ' + mp + '/' + mpMax(), cx, 38, '#7cdcfc', { align: 'center', shadow: '#000' });
    const tight = SPELL_IDS.length > 4;
    SPELL_IDS.forEach((id, i) => {
      const y = tight ? 50 + i * 21 : 52 + i * 27, k = known(id), s = SPELLS[id]; // fünf Zauber: Name und Befehl, ohne Spruch (der steht beim Buch)
      Font.draw(ctx, k ? tr('spell_' + id) : '???', lx, y, k ? s.col : '#5c5c6c', { shadow: '#000' });
      Font.draw(ctx, s.mp + ' MP', rx, y, k ? '#7cdcfc' : '#5c5c6c', { align: 'right', shadow: '#000' });
      if (k) {
        Font.draw(ctx, s.cmd.map(c => ARROW[c]).join(' ') + '  + ' + tr('spellAttack'), lx + 8, y + 9, '#fcfcfc', { shadow: '#000' });
        if (!tight) Font.draw(ctx, itemDesc('book_' + id), lx + 8, y + 18, '#b0a080', { fit: rx - lx - 8 });
      } else Font.draw(ctx, tr('spellUnknown'), lx + 8, y + 9, '#5c5c6c', { fit: rx - lx - 8 });
    });
    const J = ' + ' + tr('spellJump'), forms = [['bat', '↓ ↑' + J, BAT_COST], ['mist', '↑ ↓' + J, MIST_COST], ['wolf', '↓ ↘ →' + J, WOLF_COST], ['boots', '↑ + ' + tr('dashKey'), 0]].filter(([k]) => rel(k));
    forms.forEach(([k, cmd, cost], i) => { // Verwandlungen und Supersprung: eine Zeile je Relikt (Befehl, MP)
      const y = 162 + i * 10;
      Font.draw(ctx, tr('relic_' + k), lx, y, RELIC_COL[k], { shadow: '#000', fit: Math.max(40, rx - 44 - Font.width(cmd) - 6 - lx) }); // schmal: der Name weicht dem Befehl
      Font.draw(ctx, cmd, rx - 44, y, '#fcfcfc', { align: 'right', shadow: '#000' });
      if (cost) Font.draw(ctx, cost + '+ MP', rx, y, '#7cdcfc', { align: 'right', shadow: '#000' });
    });
    if (forms.some(f => f[2])) Font.draw(ctx, tr('formBack'), cx, 203, '#b0a080', { align: 'center' });
    Font.draw(ctx, tr('spellNote'), cx, forms.length ? 213 : 200, '#7c7c8c', { align: 'center' });
  }
  let famEnt = null;
  function famTick() { // genau ein Begleiter, passend zum belegten Platz; nach Raumwechsel neu beim Helden
    const id = eq.fam || null;
    if (famEnt && (famEnt.dead || famEnt.room !== W.room || famEnt.id !== id)) { famEnt.dead = true; famEnt = null; }
    if (id && !famEnt && W.player && W.player.alive) famEnt = W.spawn(new CastleFamiliar(id));
  }
  function lootDrop(e, big) { // Beute nach Gefahrenstufe; Ausrüstung, die man schon hat, wird zum Heiltrank
    const t = tierOf(W.stage, W.roomIdx), chance = big ? 1 : 0.03 * (gear('luck') ? 2.5 : 1);
    if (Math.random() >= chance) return;
    const pool = DROPS[t <= 2 ? 0 : t <= 4 ? 1 : 2];
    let id = big ? 'elixir' : pool[Math.floor(Math.random() * pool.length)];
    if (GEAR[id].slot && inv[id]) id = 'potion';
    W.spawn(new CastleLoot(id, e.cx, Math.min(e.cy, W.room.h * T - 24), null));
  }
  function drink(id) { // Trank: heilt einen Anteil der max. HP
    const p = W.player, g = GEAR[id];
    if (!inv[id] || p.hp >= p.maxHp) return false;
    inv[id]--; if (!inv[id]) delete inv[id]; save();
    const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * g.heal));
    W.popup(p.cx, p.y - 8, 'HP +' + Math.round((p.hp - before) * 10), '#58f898'); Audio8.sfx('heart'); Audio8.sfx('glug');
    return true;
  }

  // Ausrüstungsmenü (Pause → AUSRÜSTUNG): ↑↓ wählt, ←→ (oder Sprung) wechselt das Teil, auf den Tränken trinkt Sprung/Angriff
  const menu = { sel: 0, msg: null };
  function openEquip() { menu.sel = 0; menu.msg = null; }
  const equipRows = () => [...SLOTS, ...DRINKS];
  function equipInput(P) { // true = zurück zur Pause
    if (P.start) return true;
    const rows = equipRows(), n = rows.length;
    if (P.up || P.down) { menu.sel = (menu.sel + (P.down ? 1 : n - 1)) % n; menu.msg = null; Audio8.sfx('select'); }
    const row = rows[menu.sel];
    if (SLOTS.includes(row) && (P.left || P.right || P.jump || P.attack)) {
      const own = [null, ...Object.keys(GEAR).filter(id => GEAR[id].slot === row && inv[id])];
      const i = own.indexOf(eq[row] || null), next = own[(i + (P.left ? own.length - 1 : 1)) % own.length];
      if (next) eq[row] = next; else delete eq[row];
      save(); applyHp(W.player); Audio8.sfx(own.length > 1 ? 'item' : 'select');
    } else if (DRINKS.includes(row) && (P.jump || P.attack)) { if (!drink(row)) Audio8.sfx('wall'); }
    return false;
  }
  function panel(ctx, title, col) { // Vollbild wie Status und Karte
    const w = View.w, cx = View.cx;
    Zier.frame(ctx, col); // deckend: das HUD dahinter schien sonst als blasse, unlesbare Schrift durch
    Game.big(ctx, title, cx, 12, 2, LOGO, null, '#000');
  }
  function drawEquip(ctx, t) {
    const cx = View.cx, p = W.player, rows = equipRows(), lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16);
    panel(ctx, tr('equipTitle'), '#c89020');
    rows.forEach((row, i) => {
      const y = 40 + i * 18 + (i >= SLOTS.length ? 8 : 0), on = i === menu.sel, slot = SLOTS.includes(row), id = slot ? eq[row] : row;
      if (on) { ctx.fillStyle = 'rgba(200,144,32,0.18)'; ctx.fillRect(lx - 6, y - 4, rx - lx + 12, 16); if ((t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx - 4, y); }
      Font.draw(ctx, slot ? tr('slot_' + row) : '', lx + 8, y, '#b0a080');
      if (id && GEAR[id]) itemIcon(ctx, id, lx + 70, y - 2);
      const name = id ? itemName(id) + (slot ? (GEAR[id].fam ? '  LV ' + famLv(id) : '') : '  ×' + (inv[id] || 0)) : tr('slotNone');
      Font.draw(ctx, name, lx + 84, y, !id || (!slot && !inv[id]) ? '#5c5c6c' : on ? '#fcfcfc' : '#c8c8d8', { shadow: '#000' });
      if (on && slot) Font.draw(ctx, '← →', rx, y, '#7c7c8c', { align: 'right' });
    });
    const row = rows[menu.sel], id = SLOTS.includes(row) ? eq[row] : row;
    ctx.fillStyle = '#c89020'; ctx.fillRect(lx - 6, 156, rx - lx + 12, 1);
    if (id && GEAR[id]) drawDesc(ctx, itemDesc(id), cx, 162, '#fce0a8', 2);
    const att = Math.round((p.whip >= 2 ? 2 : 1) * 10 * Options.dmgMul);
    Font.draw(ctx, 'ATT ' + att + '    DEF ' + Math.round(10 * conDiv()) + '    HP ' + Math.ceil(Math.max(0, p.hp)) + '/' + p.maxHp, cx, 180, '#fcfcfc', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('item_map') + ': ' + (inv.map ? '✓' : '-') + '    GOLD ' + W.score, cx, 196, inv.map ? '#e8d8a8' : '#7c7c8c', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('equipHelp'), cx, 218, '#7c7c8c', { align: 'center' });
  }

  // Laden des Bibliothekars: öffnet nach jedem Gespräch mit ihm; Sprung/Angriff kauft, Start geht
  // ←→ wechselt zwischen KAUFEN und VERKAUFEN. Verkaufen: alles außer Zauberbüchern, Schlosskarte, Begleitern und dem einzigen
  // angelegten Stück; Preis = halber Ladenpreis bzw. ein fester Wert für Einzelstücke. Der Erlös landet auch im Spielstand der
  // Speicherkammer (der Gegenstand ist ja sofort weg).
  const SELL = { bloodrune: 2000, dragonfang: 6000, mirror: 6000, bloodstone: 4000, luckcoin: 3000, greedring: 5000, chicken: 2500 };
  const sellPrice = (id) => SELL[id] || Math.floor((GEAR[id].price || 1000) / 2);
  const sellable = () => Object.keys(GEAR).filter(id => { const g = GEAR[id]; if (!inv[id] || g.spell || g.key || g.rec || g.quest || g.slot === 'fam') return false; return !(g.slot && eq[g.slot] === id && inv[id] <= 1); });
  // Der Portier im Hotel Krat führt einen eigenen Laden (Texte conc*), das Grammophon zeigt die Schallplatten (gramo*)
  const STOCKS = { lib: STOCK, conc: ['potion', 'elixir', 'robe', 'rec_stage1', 'rec_sea', 'rec_boss'], get cook() { return [dishToday(), 'kaffee', 'kuchen', 'rec_fahrstuhl'].filter(Boolean); } };
  const shop = { sel: 0, say: 'shopHi', mode: 'buy', who: 'lib' };
  const sayKey = (k) => shop.who === 'conc' || shop.who === 'cook' ? k.replace('shop', shop.who) : k;
  function openShop(who = 'lib') { shop.sel = 0; shop.who = who; shop.mode = who === 'gramo' ? 'play' : 'buy'; shop.say = who === 'gramo' ? 'gramoHi' : who === 'cook' && typeof Kueche !== 'undefined' && Kueche.anyReady() ? 'kuecheHi' : who === 'cook' && !dishToday() ? 'cookHiWE' : sayKey('shopHi'); }
  function gramoInput(P) { // Grammophon: ↑↓ wählt, Sprung legt die Platte auf (sie spielt, bis man die Lobby verlässt), Angriff: Taktduell
    if (typeof Takt !== 'undefined' && Takt.active()) { // Taktduell (js/takt.js): Bestwert je Platte, Gold für jede Verbesserung
      const live = Takt.result();
      if (live && !live.paid) {
        live.paid = true; const k = 'takt_' + live.id, old = flag[k] || 0;
        if (live.score > old) { flag[k] = live.score; live.gold = Math.max(10, Math.floor((live.score - old) / 20)); W.score += live.gold; saveGold(live.gold); }
        if (live.rank === 'S') flag.takt_s = 1;
        save();
      }
      const r = Takt.input(P);
      if (r) shop.say = r.quit ? 'gramoHi' : 'takt' + r.rank;
      return false;
    }
    if (P.start) return true;
    const n = RECORDS.length;
    if (P.up || P.down) { shop.sel = (shop.sel + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
    if (P.jump || P.attack) {
      const id = RECORDS[shop.sel];
      if (!hasRec(id)) { shop.say = 'gramoMissing'; Audio8.sfx('wall'); }
      else if (P.attack && typeof Takt !== 'undefined') { if (Takt.start(id)) shop.say = 'taktHi'; }
      else { Audio8.play(id); shop.say = 'gramoPlay'; Audio8.sfx('tink'); }
    }
    return false;
  }
  function saveGold(d) { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s.score === 'number') { s.score = Math.max(0, s.score + d); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } } catch (e) { /* privat */ } }
  const shopModes = () => shop.who === 'cook' && typeof Kueche !== 'undefined' ? ['buy', 'sell', 'cook'] : ['buy', 'sell']; // die Kantine kocht auch
  function shopInput(P) { // true = Laden verlassen
    if (shop.who === 'gramo') return gramoInput(P);
    if (P.start) return true;
    if (P.left || P.right) { const M = shopModes(), i = Math.max(0, M.indexOf(shop.mode)); shop.mode = M[(i + (P.right ? 1 : M.length - 1)) % M.length]; shop.sel = 0; Audio8.sfx('select'); }
    if (shop.mode === 'cook') { const r = Kueche.input(P); if (r) shop.say = r; return false; } // Kantinenküche: aus Zutaten kochen
    const stock = STOCKS[shop.who] || STOCK, list = shop.mode === 'buy' ? stock : sellable(), n = list.length;
    if (n && (P.up || P.down)) { shop.sel = (shop.sel + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
    shop.sel = Math.min(shop.sel, Math.max(0, n - 1));
    if ((P.jump || P.attack) && shop.mode === 'sell') {
      const id = list[shop.sel];
      if (!id) { Audio8.sfx('wall'); return false; }
      const v = sellPrice(id);
      inv[id]--; if (!inv[id]) delete inv[id]; save();
      W.score += v; saveGold(v); Audio8.sfx('money'); shop.say = sayKey('shopSold');
      return false;
    }
    if (P.jump || P.attack) {
      const id = stock[shop.sel], g = GEAR[id];
      if (once(g) && inv[id]) { shop.say = sayKey('shopOwned'); Audio8.sfx('wall'); }
      else if (W.score < g.price) { shop.say = sayKey('shopPoor'); Audio8.sfx('wall'); }
      else if (g.dish) { W.score -= g.price; saveGold(-g.price); eat(id); shop.say = 'cookEat' + (1 + Math.floor(Math.random() * 3)); } // Kantine: gleich gegessen
      else {
        W.score -= g.price; giveItem(id, false); Audio8.sfx('money');
        saveGold(-g.price); // auch im Spielstand der Speicherkammer bezahlen
        shop.say = sayKey('shopThanks' + (1 + Math.floor(Math.random() * 3)));
      }
    }
    return false;
  }
  function drawGramo(ctx, t) { // Plattenliste: unbekannte Platten als ???, die aufgelegte leuchtet
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16);
    if (typeof Takt !== 'undefined' && Takt.active()) { // Taktduell: Bahnen statt Liste, das Grammophon schaut zu
      panel(ctx, tr('taktTitle'), '#c89020');
      const gx = Math.max(24, lx - 4), gy = 170 + Math.round(Math.sin(t * 0.25) * 2);
      ctx.save(); ctx.translate(gx, gy); ctx.scale(2, 2); k3at(ctx, 'gramo', 0, 0); ctx.restore(); // Grammophon doppelt so groß, wippt im Takt
      Takt.draw(ctx, t, flag['takt_' + Takt.state().id] || 0, gx + 6, gy - 58);
      Font.draw(ctx, tr('taktHelp'), cx, 218, '#7c7c8c', { align: 'center' });
      return;
    }
    panel(ctx, tr('gramoTitle'), '#c89020');
    k3at(ctx, 'gramo', lx + 8, 70);
    wrap(tr(shop.say), rx - lx - 28).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, lx + 24, 38 + i * 10, '#fce0a8', { shadow: '#000' }));
    const top = clamp(shop.sel - 4, 0, Math.max(0, RECORDS.length - 9));
    RECORDS.slice(top, top + 9).forEach((id, n) => {
      const i = top + n, y = 76 + n * 12, on = i === shop.sel, own = hasRec(id), now = Audio8.current === id;
      if (on) { ctx.fillStyle = 'rgba(44,28,6,0.92)'; ctx.fillRect(lx - 6, y - 3, rx - lx + 12, 12); ctx.fillStyle = '#c89020'; ctx.fillRect(lx - 6, y - 3, rx - lx + 12, 1); ctx.fillRect(lx - 6, y + 8, rx - lx + 12, 1); if ((t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx - 4, y - 1); }
      if (own) itemIcon(ctx, 'rec_' + id, lx + 8, y - 2);
      Font.draw(ctx, own ? itemName('rec_' + id) : '???', lx + 22, y, now ? '#f8b800' : own ? (on ? '#fcfcfc' : '#c8c8d8') : '#5c5c6c', { shadow: '#000' });
      if (now) Font.draw(ctx, tr('gramoNow'), rx, y, '#f8b800', { align: 'right', shadow: '#000' });
    });
    const id = RECORDS[shop.sel];
    if (hasRec(id)) drawDesc(ctx, itemDesc('rec_' + id), cx, 190, '#fce0a8');
    Font.draw(ctx, tr('gramoHelp'), cx, 218, '#7c7c8c', { align: 'center' });
  }
  function drawShop(ctx, t) {
    if (shop.who === 'gramo') return drawGramo(ctx, t);
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16), conc = shop.who === 'conc', cook = shop.who === 'cook';
    panel(ctx, tr(cook ? 'cookTitle' : conc ? 'concTitle' : 'shopTitle'), cook ? '#e8a848' : conc ? '#58a878' : '#9c6cfc');
    ctx.save(); ctx.translate(lx + 4, 72); if (cook) drawCook(ctx, 0, 0, t, false); else if (conc) drawConcierge(ctx, 0, 0, t, false); else drawLibrarian(ctx, 0, 0, t, false); ctx.restore();
    const say = wrap(tr(shop.say), rx - lx - 24);
    say.slice(0, 3).forEach((l, i) => Font.draw(ctx, l, lx + 20, 36 + i * 10, cook ? '#f8d8a0' : conc ? '#a8e8c0' : '#c8a0fc', { shadow: '#000' }));
    const sell = shop.mode === 'sell', list = sell ? sellable() : STOCKS[shop.who] || STOCK;
    const tabs = shopModes(), tw = tabs.length > 2 ? 64 : 80, aw = tabs.length > 2 ? 104 : 84;
    tabs.forEach((m, i) => { const k = { buy: 'shopBuy', sell: 'shopSell', cook: 'kuecheTab' }[m], on = shop.mode === m, x = cx + (i - (tabs.length - 1) / 2) * tw; Font.draw(ctx, tr(k), x, 66, on ? '#fcfcfc' : '#5c5c6c', { align: 'center', shadow: '#000' }); if (on) { ctx.fillStyle = '#9c6cfc'; ctx.fillRect(x - Font.width(tr(k)) / 2, 74, Font.width(tr(k)), 1); } });
    Font.draw(ctx, '←', cx - aw, 66, '#7c7c8c'); Font.draw(ctx, '→', cx + aw - 4, 66, '#7c7c8c');
    if (shop.mode === 'cook') { Kueche.draw(ctx, t, lx, rx, cx); return; }
    const top = clamp(shop.sel - 3, 0, Math.max(0, list.length - 8)); // acht Zeilen sichtbar, die Liste rollt mit
    if (top > 0) Font.draw(ctx, '↑', rx - 4, 66, '#9c6cfc');
    if (top + 8 < list.length) Font.draw(ctx, '↓', rx - 4, 178, '#9c6cfc');
    if (!list.length) Font.draw(ctx, tr('shopNothing'), cx, 110, '#7c7c8c', { align: 'center' });
    list.slice(top, top + 8).forEach((id, n) => {
      const i = top + n, y = 80 + n * 12, on = i === shop.sel, g = GEAR[id], own = !sell && once(g) && inv[id], poor = !sell && W.score < g.price;
      if (on) { ctx.fillStyle = 'rgba(156,108,252,0.2)'; ctx.fillRect(lx - 6, y - 3, rx - lx + 12, 12); if ((t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx - 4, y - 1); }
      itemIcon(ctx, id, lx + 8, y - 2);
      Font.draw(ctx, itemName(id) + ((sell || DRINKS.includes(id)) && inv[id] ? '  ×' + inv[id] : ''), lx + 22, y, own ? '#5c5c6c' : on ? '#fcfcfc' : '#c8c8d8', { shadow: '#000' });
      Font.draw(ctx, sell ? '+' + sellPrice(id) + ' G' : own ? tr('equipOwned') : g.price + ' G', rx, y, own ? '#5c5c6c' : poor ? '#a84848' : sell ? '#58f898' : '#f8b800', { align: 'right', shadow: '#000' });
    });
    if (list[shop.sel]) drawDesc(ctx, itemDesc(list[shop.sel]), cx, 186, '#fce0a8');
    Font.draw(ctx, 'GOLD ' + W.score, cx, 202, '#f8b800', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('shopHelp'), cx, 218, '#7c7c8c', { align: 'center' });
  }

  // ---------------- Bestiarium wie die Gegnerliste in SotN (Status, dritte Seite): Siege je Gegnerart, absurde Einträge ----------------
  const BEASTS = ['Bat', 'Skeleton', 'Ghoul', 'Raven', 'Knight', 'LivingArmor', 'Panther', 'Skull', 'Fishman', 'Ghost', 'Snake', 'FlyBook', 'Tome',
    'Pillar', 'MedusaHead', 'IceSkeleton', 'IceBoulder', 'SeaEagle', 'Snapper', 'Pitcher', 'Cocoon', 'Puppet', 'Automat', 'Mannequin', 'Jelly', 'Ordner', 'Flieger', 'Klingelbeutel', 'Conductor', 'Doppel', 'GolemBoss', 'Awakened', 'Amtsschimmel', 'Reisswolf', 'Brief', 'Nachnahme', 'Frankiermaschine', 'Schreibtisch', 'Sternschnuppe', 'Astrolab', 'Sternbild', 'Mondkalb', 'Mimik', 'Gargoyle', 'Schildwache', 'Hoehlenspinne', 'Frostgeist', 'Galvanifrosch', 'Wetterhahn', 'Huepfsarg', 'Walzerpaar', 'MannImMond', 'Kuckucksuhr',
    'Hauptmann', 'Kettenhund', 'AnglerFisch', 'Primadonna', 'Vitrina', 'Kunibert', 'Kasimir', 'Gustav', 'Waldemar', 'Theobald', 'Granitus', 'Lunatus', 'TentacleBoss', 'GiantBat', 'IceWitch', 'GiantSkeleton', 'Medusa', 'SunWarden', 'ManTrap', 'Count'];
  const BEAST_BOSS = { Lunatus: 'bossGaukler', Hauptmann: 'bossHauptmann', Kettenhund: 'bossHund', AnglerFisch: 'bossAngler', Primadonna: 'bossDiva', Vitrina: 'bossVitrina', Kunibert: 'bossSchrank', Kasimir: 'bossHahn', Gustav: 'bossOlm', Waldemar: 'bossWalross', Theobald: 'bossTheo', Granitus: 'bossWaechter', TentacleBoss: 'bossTentacle', GiantBat: 'boss1', IceWitch: 'bossWitch', GiantSkeleton: 'boss2', Medusa: 'boss3', SunWarden: 'bossKnight', ManTrap: 'bossTrap', Count: 'boss4', Conductor: 'bossConductor', Doppel: 'bossDoppel', GolemBoss: 'bossGolem', Amtsschimmel: 'bossAmt', Reisswolf: 'bossReiss', Frankiermaschine: 'bossFrank', Schreibtisch: 'bossChef', Sternbild: 'bossStern', MannImMond: 'bossMond', Awakened: 'bossAwakened', Kuckucksuhr: 'bossKuckuck' };
  const BEAST_SET = new Set(BEASTS);
  const beastName = (k) => tr(BEAST_BOSS[k] || 'beast_' + k);
  const beasts = { sel: 0 };
  function drawBeasts(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16), rows = 10;
    const known = BEASTS.filter(k => best[k]).length, top = clamp(beasts.sel - 4, 0, BEASTS.length - rows);
    Font.draw(ctx, tr('beastCount', known, BEASTS.length), cx, 36, '#c8a0fc', { align: 'center', shadow: '#000' });
    if (top > 0) Font.draw(ctx, '↑', rx, 36, '#9c6cfc');
    if (top + rows < BEASTS.length) Font.draw(ctx, '↓', rx, 48 + rows * 12, '#9c6cfc');
    BEASTS.slice(top, top + rows).forEach((k, n) => {
      const i = top + n, y = 50 + n * 12, on = i === beasts.sel, got = best[k], bossy = !!BEAST_BOSS[k];
      if (on) { ctx.fillStyle = 'rgba(156,108,252,0.2)'; ctx.fillRect(lx - 4, y - 2, rx - lx + 8, 11); }
      Font.draw(ctx, String(i + 1).padStart(2, '0'), lx, y, '#5c5c6c');
      Font.draw(ctx, got ? beastName(k) : '???', lx + 18, y, got ? (bossy ? '#f8b800' : on ? '#fcfcfc' : '#c8c8d8') : '#5c5c6c', { shadow: '#000' });
      if (got) Font.draw(ctx, '×' + got, rx, y, '#7cdcfc', { align: 'right', shadow: '#000' });
      const rk = got && bossy ? flag['rank_' + BEAST_BOSS[k]] | 0 : 0; // bester Rang aus der Kampfakte
      if (rk) Font.draw(ctx, 'CBAS'[rk - 1], rx - 32, y, rk === 4 ? '#f8d848' : rk === 3 ? '#7cdcfc' : '#c8c8d8', { align: 'right', shadow: '#000' });
    });
    const k = BEASTS[beasts.sel];
    wrap(best[k] ? tr('beastD_' + k) : tr('beastUnknown'), rx - lx).slice(0, 3).forEach((l, i) => Font.draw(ctx, l, cx, 180 + i * 10, best[k] ? '#fce0a8' : '#5c5c6c', { align: 'center', shadow: '#000' }));
    if (best[k] && typeof Kueche !== 'undefined') Kueche.beastLine(ctx, k, cx, 169); // Beute dieser Art (Kantinenküche)
  }

  // Statusbildschirm (Pause → STATUS): Werte wie in SotN in zwei Spalten, darunter EXP-Leiste, Karte, Siegel, Warpkammern
  let statusPage = 0; // 0 = Werte, 1 = Zauber, 2 = Bestiarium, 3 = Aufträge, 4 = Urkunden, 5 = Mahre, 6 = Kopfgeld, 7 = Fotoalbum (←→ blättert, in Listen ↑↓ wählen)
  function statusInput(P) {
    if (P.left || P.right) { statusPage = (statusPage + (P.right ? 1 : 7)) % 8; Audio8.sfx('select'); }
    if (statusPage === 5) mahrInput(P);
    if (statusPage === 4 && (P.up || P.down)) { ach.sel = clamp(ach.sel + (P.down ? 1 : -1), 0, ACH.length - 1); Audio8.sfx('select'); }
    if (statusPage === 2 && (P.up || P.down)) { beasts.sel = clamp(beasts.sel + (P.down ? 1 : -1), 0, BEASTS.length - 1); Audio8.sfx('select'); }
    if (statusPage === 3) taskInput(P);
    if (statusPage === 7 && typeof Geist !== 'undefined') Geist.albumInput(P); // Fotoalbum der Geisterkamera
  }
  // Statusseite AUFGABEN: oben der Hauptweg (Akte I–VI, ihre Schläfer, das nächste Ziel), darunter freiwillige Nebenaufgaben –
  // offene Aufträge und die vier nächsten Nebenbosse. ↑↓ wählt, Sprung verfolgt: dann führt der Wegweiser dorthin.
  const tasks = { sel: 0 }, taskMemo = { f: -1, tk: '', list: [] };
  function sideTasks() { // [{ id, name, where, prog, q }]
    if (taskMemo.f === rpg.frames && taskMemo.tk === (flag.track || '')) return taskMemo.list;
    const out = [], here = W.stage + ':' + W.roomIdx, mins = [];
    for (const q of QUESTS) if (questState(q) === 'open') out.push({ id: 'q_' + q.id, name: tr('quest_' + q.id), where: tr('questFrom', tr(NPC_NAME[q.who])), prog: q.items.filter(id => inv[id]).length + '/' + q.items.length, q });
    for (const b of sideBosses()) {
      if (sideDone(b) || (b.d.waterLine !== undefined && !rel('diver'))) continue;
      const h = hopsFrom(b.s + ':' + b.r, true)[here];
      if (h !== undefined || flag.track === 'm' + b.id) mins.push({ b, sc: tierOf(b.s, b.r) * 100 + (h ?? 99) + (flag.track === 'm' + b.id ? -1e4 : 0) });
    }
    mins.sort((a, b) => a.sc - b.sc);
    for (const { b } of mins.slice(0, 4)) out.push({ id: 'm' + b.id, name: tr(MINI_NAME[b.id]), where: b.d.label || '', prog: '*'.repeat(tierOf(b.s, b.r)) });
    taskMemo.f = rpg.frames; taskMemo.tk = flag.track || ''; taskMemo.list = out;
    return out;
  }
  function taskInput(P) {
    const L = sideTasks();
    if (P.up || P.down) { tasks.sel = clamp(tasks.sel + (P.down ? 1 : -1), 0, Math.max(0, L.length - 1)); Audio8.sfx('select'); }
    if (P.jump && L.length) {
      const o = L[clamp(tasks.sel, 0, L.length - 1)];
      if (flag.track === o.id) { delete flag.track; say(tr('taskBack'), ''); } else { flag.track = o.id; say(tr('taskToast'), o.name); announceGoal(200); }
      save(); taskMemo.f = -1; Audio8.sfx('select');
    }
  }
  function drawTasks(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(150, View.w / 2 - 14), rx = cx + Math.min(150, View.w / 2 - 14), ROM = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    Font.draw(ctx, tr('taskMain'), lx, 32, '#f8b800', { shadow: '#000' });
    const sp = Math.min(48, (rx - lx) / 6), x0 = cx - sp * 3;
    let cur = 0; for (let w = 1; w <= 6 && !cur; w++) if (!(w < 6 ? actDone(w) : flag.cleared)) cur = w;
    for (let w = 1; w <= 6; w++) { // je Akt: Nummer, der Schläfer (wach: hell, sonst schlafend dunkel), Haken
      const x = Math.round(x0 + (w - 0.5) * sp), done = w < 6 ? actDone(w) : !!flag.cleared, id = hasTraum() && Traum.SLEEP[w - 1], c = id && Traum.C[id + (done && t % 150 < 10 ? 1 : 0)];
      if (w === cur && (t >> 4) & 1) { ctx.fillStyle = 'rgba(248,184,0,0.18)'; ctx.fillRect(x - sp / 2 + 2, 41, sp - 4, 44); }
      Font.draw(ctx, I18N.cjk ? '一二三四五六'[w - 1] : ROM[w - 1], x, 43, done ? '#58f898' : w === cur ? '#fcfcfc' : '#8c8c9c', { align: 'center', shadow: '#000' });
      if (c) { ctx.save(); ctx.globalAlpha = done ? 1 : 0.28; ctx.imageSmoothingEnabled = true; ctx.drawImage(c, x - 10, 53, 20, 24); ctx.restore(); }
      else { ctx.fillStyle = done ? '#fc6c88' : '#4c2434'; ctx.fillRect(x - 5, 62, 10, 3); for (const k of [-5, -1, 3]) ctx.fillRect(x + k, 58, 2, 4); } // Akt VI: die Krone des Grafen
      if (done) Font.draw(ctx, '✓', x + 6, 72, '#58f898', { shadow: '#000' });
    }
    const g = mainGoal();
    if (g) { Font.draw(ctx, goalText(g), cx, 88, '#fcfcfc', { align: 'center', shadow: '#000', fit: rx - lx }); Font.draw(ctx, whereText(g), cx, 98, '#8c9cc8', { align: 'center', fit: rx - lx }); }
    Font.draw(ctx, tr('taskSide'), lx, 114, '#c8a0fc', { shadow: '#000' });
    const L = sideTasks();
    if (!L.length) { wrap(tr('taskTip'), rx - lx).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, cx, 140 + i * 11, '#7c7c8c', { align: 'center' })); return; }
    tasks.sel = clamp(tasks.sel, 0, L.length - 1);
    const N = 5, top = clamp(tasks.sel - 2, 0, Math.max(0, L.length - N));
    L.slice(top, top + N).forEach((o, i) => {
      const y = 126 + i * 18, on = top + i === tasks.sel, tracked = flag.track === o.id;
      if (on) { ctx.fillStyle = 'rgba(176,128,252,0.18)'; ctx.fillRect(lx - 4, y - 2, rx - lx + 8, 18); if ((t >> 4) & 1) Sprites.draw(ctx, Sprites.S.heartS, lx - 12, y); }
      const right = tracked ? '◆ ' + tr('taskTrack') : o.prog, rw = Font.width(right) + 6;
      Font.draw(ctx, o.name, lx, y, tracked ? '#8ce4fc' : on ? '#fcfcfc' : '#f8d878', { shadow: '#000', fit: rx - lx - rw });
      Font.draw(ctx, right, rx, y, tracked ? '#8ce4fc' : '#b0a080', { align: 'right', shadow: '#000' });
      let wx = lx + 8;
      if (o.q) for (const id of o.q.items) { if (inv[id]) itemIcon(ctx, id, wx, y + 7); else { ctx.fillStyle = '#2c2c3c'; ctx.fillRect(wx, y + 7, 8, 8); } wx += 10; }
      Font.draw(ctx, o.where, wx + 2, y + 8, '#7c7c8c', { fit: rx - wx - 2 });
    });
    if (top > 0) Font.draw(ctx, '▲', rx + 6, 126, '#7c7c8c');
    if (top + N < L.length) Font.draw(ctx, '▼', rx + 6, 200, '#7c7c8c');
  }
  function drawQuests(ctx, t) { // Auftragsbuch: Name, Auftraggeber, Stücke (gefundene farbig), erledigt
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16), NPC = { lib: 'npcLib', conc: 'npcConcierge', pris: 'npcPrisoner', cook: 'npcCook', clock: 'npcClock' };
    const list = QUESTS.filter(questState);
    if (!list.length) { wrap(tr('questNone'), View.w - 32).slice(0, 3).forEach((l, i) => Font.draw(ctx, l, cx, 100 + i * 11, '#7c7c8c', { align: 'center' })); return; }
    const gap = list.length > 3 ? 35 : 52; // fünf Aufträge passen enger zusammen
    list.forEach((q, i) => {
      const y = 44 + i * gap, st = questState(q), done = st === 'done';
      Font.draw(ctx, tr('quest_' + q.id), lx, y, done ? '#58f898' : '#f8b800', { shadow: '#000' });
      Font.draw(ctx, done ? tr('questDone') : q.items.filter(id => inv[id]).length + '/' + q.items.length, rx, y, done ? '#58f898' : '#fcfcfc', { align: 'right', shadow: '#000' });
      Font.draw(ctx, tr('questFrom', tr(NPC[q.who])), lx + 8, y + 11, '#b0a080');
      q.items.forEach((id, k) => { const x = lx + 8 + k * 14; if (inv[id] || done) itemIcon(ctx, id, x, y + 22); else { ctx.fillStyle = '#2c2c3c'; ctx.fillRect(x, y + 22, 10, 10); Font.draw(ctx, '?', x + 3, y + 23, '#5c5c6c'); } });
      if (!done) Font.draw(ctx, tr('questHint_' + q.id), lx + 8 + q.items.length * 14 + 6, y + 23, '#7c7c8c');
    });
  }
  // Statusseite KOPFGELD: alle Bosse des Schlosses als Steckbriefliste – Name, Ort, Lohn (oder Haken). Das aktuelle Ziel blinkt.
  function bountyList() {
    const out = [];
    S().forEach((st, s) => st.rooms.forEach((d, r) => { if (d.arena && !d.side) out.push({ id: 'b' + s, name: tr(st.bossKey), where: tr(st.nameKey), done: !!boss[roomKey(s, r)], gold: s < S().length - 1 ? tierOf(s, r) * 2000 : 0 }); }));
    for (const b of sideBosses()) out.push({ id: 'm' + b.id, name: tr(MINI_NAME[b.id]), where: b.d.label || '', done: sideDone(b), gold: tierOf(b.s, b.r) * 1000 });
    return out;
  }
  const shortTo = (s, ww) => { // schmaler Schirm: erst den Artikel weglassen, dann an Wortgrenzen kürzen, erst zuletzt hart („GALVANI-LAB.“)
    const fits = (x) => Font.width(x) * 0.8 <= ww;
    if (fits(s)) return s;
    const b = s.replace(/^(?:DER|DIE|DAS|THE|LE|LA|LES|EL|LOS|LAS|IL|LO|GLI) +/, '').replace(/^L['’]/, '');
    if (fits(b)) return b;
    const wd = b.split(' ');
    while (wd.length > 1 && !fits(wd.join(' '))) { wd.pop(); while (wd.length > 1 && wd[wd.length - 1].length <= 3) wd.pop(); } // „THRON DER“ → „THRON“
    if (wd.length > 1 || fits(wd[0])) return wd.join(' ');
    let c = wd[0]; while (c.length > 4 && Font.width(c + '.') * 0.85 > ww) c = c.slice(0, -1);
    return c.replace(/[\s'’\-]+$/, '') + '.';
  };
  function drawBounties(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(150, View.w / 2 - 12), rx = cx + Math.min(150, View.w / 2 - 12), L = bountyList(), bt = bossTally(), g = goal(), gid = g && g.id;
    Font.draw(ctx, tr('castleBossCount', bt[0], bt[1]), cx, 34, '#fc9c6c', { align: 'center', shadow: '#000' });
    const nw = Math.min(Math.max(60, (rx - lx) * 0.52), Math.max(60, ...L.map(b => Font.width(b.name)))); // Namensspalte nur so breit wie nötig: der Rest gehört dem Ort
    L.forEach((b, i) => {
      const y = 47 + i * 10.6, cur = !b.done && gid === b.id, rw = b.done ? '✓' : b.gold ? b.gold + ' G' : '???', rww = Font.width(rw);
      if (cur && (t >> 4) & 1) { ctx.fillStyle = 'rgba(248,184,0,0.16)'; ctx.fillRect(lx - 3, y - 2, rx - lx + 6, 10); }
      Font.draw(ctx, b.name, lx, y, b.done ? '#58a868' : cur ? '#fcfcfc' : '#f8d878', { shadow: '#000', fit: nw });
      Font.draw(ctx, rw, rx, y, b.done ? '#58f898' : '#f8b800', { align: 'right', shadow: '#000' });
      const wx = lx + nw + 6, ww = rx - rww - 8 - wx;
      if (ww > 40) Font.draw(ctx, shortTo(b.where, ww), wx, y, b.done ? '#4c5c50' : '#8c9cc8', { fit: ww });
    });
  }
  function drawStatus(ctx, t) {
    const w = View.w, cx = View.cx, p = W.player, v = values();
    if (statusPage === 1) { panel(ctx, tr('spellTitle'), '#7cdcfc'); drawSpells(ctx); Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    if (statusPage === 2) { panel(ctx, tr('beastTitle'), '#9c6cfc'); drawBeasts(ctx, t); Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    if (statusPage === 3) { panel(ctx, tr('taskTitle'), '#f8b800'); drawTasks(ctx, t); Font.draw(ctx, tr(sideTasks().length ? 'taskHelp' : 'statusHelp'), cx, 222, '#7c7c8c', { align: 'center', fit: View.w - 16 }); return; }
    if (statusPage === 4) { panel(ctx, tr('achTitle'), '#f8d878'); drawAch(ctx, t); Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    if (statusPage === 6) { panel(ctx, tr('bountyTitle'), '#f8b800'); drawBounties(ctx, t); Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    if (statusPage === 7) { panel(ctx, tr('fotoTitle'), '#a8d8fc'); if (typeof Geist !== 'undefined') Geist.drawAlbum(ctx, t); Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    if (statusPage === 5) { panel(ctx, tr('mahrTitle'), '#b080fc'); drawMahre(ctx, t); Font.draw(ctx, tr(t % 420 < 240 ? 'mahrHelp' : 'mahrSwap'), cx, 222, '#7c7c8c', { align: 'center' }); return; }
    Zier.frame(ctx, '#c89020'); Zier.hero(ctx, p, t); Gewissen.drawStatus(ctx);
    Game.big(ctx, tr('castleStatus'), cx, 12, 2, LOGO, null, '#000');
    Font.draw(ctx, (p.def && p.def.name ? p.def.name : '') + '    LV ' + lvl(), cx, 34, '#f8b800', { align: 'center', shadow: '#000' });
    const att = Math.round((p.whip >= 2 ? 2 : 1) * 10 * Options.dmgMul), next = rpg.lv >= MAXLV ? 0 : expFor(rpg.lv + 1) - rpg.exp;
    const rows = [
      [['HP', Math.ceil(Math.max(0, p.hp)) + '/' + p.maxHp], ['STR', v.str]],
      [['EXP', rpg.exp], ['CON', v.con]],
      [['NEXT', next], ['ATT', att]],
      [['GOLD', W.score], ['DEF', Math.round(10 * conDiv())]],
      [['KILLS', rpg.kills], ['TIME', playTime()]],
    ];
    const lx = cx - Math.min(118, w / 2 - 14), rx = cx + 8, colW = Math.min(110, w / 2 - 22);
    rows.forEach((row, i) => row.forEach(([k, val], c) => {
      const x = c ? rx : lx, y = 52 + i * 14;
      Font.draw(ctx, k, x, y, '#b0a080');
      Font.draw(ctx, String(val), x + colW, y, '#fcfcfc', { align: 'right', shadow: '#000' });
    }));
    const by = 124, bw = Math.min(220, w - 40), bx = Math.round(cx - bw / 2), k = expProgress(); // EXP bis zur nächsten Stufe
    ctx.fillStyle = '#000'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7); ctx.fillStyle = '#1c2c14'; ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = '#58f898'; ctx.fillRect(bx, by, Math.round(bw * clamp(k, 0, 1)), 5); ctx.fillStyle = '#b8fcd0'; ctx.fillRect(bx, by, Math.round(bw * clamp(k, 0, 1)), 1);
    Font.draw(ctx, tr('mapCastle', percent()), cx, 138, '#fcfcfc', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('castleSealsShort', seals(), sealRooms().length), cx, 150, '#c8a0fc', { align: 'center', shadow: '#000' });
    const bt = bossTally(); Font.draw(ctx, tr('castleBossCount', bt[0], bt[1]), cx, 162, '#fc9c6c', { align: 'center', shadow: '#000' });
    const wl = allChambers().filter(c => c.kind === 'warp');
    Font.draw(ctx, tr('warpCount', wl.filter(c => warp[c.key]).length, wl.length), cx, 174, '#7cdcfc', { align: 'center', shadow: '#000' });
    const vAll = S().reduce((n, st) => n + st.rooms.reduce((m, d) => m + d.ents.filter(e => e.type === 'vessel').length, 0), 0);
    Font.draw(ctx, tr('castleVesselCount', vessels(), vAll), cx, 186, '#fc7460', { align: 'center', shadow: '#000' });
    const own = RELICS.filter(k => rel(k)); // Relikte: Anzahl, darunter je eine farbige Kugel (leer = noch nicht gefunden)
    Font.draw(ctx, tr('castleRelicCount', own.length, RELICS.length), cx, 198, '#e0d0fc', { align: 'center', shadow: '#000' });
    RELICS.forEach((k, i) => { const x = Math.round(cx - RELICS.length * 7 + i * 14 + 2), y = 208; ctx.fillStyle = '#1c1428'; ctx.fillRect(x - 1, y - 1, 10, 7); ctx.fillStyle = rel(k) ? RELIC_COL[k] : '#3c3448'; ctx.fillRect(x, y, 8, 5); });
    Font.draw(ctx, tr('statusHelp'), cx, 222, '#7c7c8c', { align: 'center' });
  }

  // ---------------- Urkunden (Errungenschaften): das Amt für Heldentaten stellt sie aus ----------------
  // Geprüft wird alle 30 Bilder am Spielstand (kein Einhaken in jedes Ereignis); erteilt = flag['ach_' + id] im Karten-Spielstand
  // (der Testmodus hat seinen eigenen). Neue Urkunde: Einblendung unten, sobald der Wegweiser schweigt; mehr als drei auf einmal
  // (älterer Spielstand) → eine Sammelmeldung. Liste: Status, fünfte Seite (↑↓ wählt, darunter die Beschreibung).
  const ACH = [
    { id: 'kills100', ok: () => rpg.kills >= 100 },
    { id: 'lv20', ok: () => rpg.lv >= 20 },
    { id: 'map50', ok: () => +percent() >= 50 },
    { id: 'map100', ok: () => +percent() >= 100 },
    { id: 'vessels', ok: () => vessels() >= 5 },
    { id: 'relics', ok: () => RELICS.every(k => relic[k]), arg: () => RELICS.length },
    { id: 'seals', ok: () => seals() >= sealRooms().length, arg: () => sealRooms().length },
    { id: 'gold', ok: () => W.score >= 20000 },
    { id: 'beasts', ok: () => BEASTS.filter(k => best[k]).length >= 25 },
    { id: 'golem', ok: () => !!best.GolemBoss },
    { id: 'doppel', ok: () => !!best.Doppel },
    { id: 'amt', ok: () => !!best.Amtsschimmel },
    { id: 'reiss', ok: () => !!best.Reisswolf },
    { id: 'post', ok: () => !!best.Frankiermaschine },
    { id: 'lauf', ok: () => lauf() >= LAUF.length },   // Laufzettel vollständig
    { id: 'chef', ok: () => !!best.Schreibtisch },     // Schreibtischtäter (Chefetage)
    { id: 'kuckuck', ok: () => !!best.Kuckucksuhr },   // Kuckucksuhr (links an der Zeigerkammer)
    { id: 'konter', ok: () => (flag.konter || 0) >= 25 }, // 25 Geschosse zurückgeschleudert
    { id: 'dodge', ok: () => (flag.dodge || 0) >= 10 },   // zehnmal perfekt ausgewichen
    { id: 'takt', ok: () => !!flag.takt_s },              // Taktduell mit Wertung S
    { id: 'stern', ok: () => !!best.Sternbild },          // Sternbild (Sternkuppel)
    { id: 'orrery', ok: () => [0, 1, 2, 3].every(i => flag['planet' + i]) }, // auf allen vier Planeten gestanden
    { id: 'landung', ok: () => !!flag.mond_landed },     // mit der Mondkanone auf dem Mond gelandet
    { id: 'mahr1', ok: () => !!flag.mahr_seen },         // den ersten Mahr gefangen
    { id: 'mahrAll', ok: () => typeof Mahr !== 'undefined' && Mahr.LIST.every(d => mahrRank(d.id)), arg: () => (typeof Mahr !== 'undefined' ? Mahr.LIST.length : 0) }, // alle Mahre gefangen
    { id: 'geister', ok: () => typeof Geist !== 'undefined' && Geist.count() >= Geist.total, arg: () => (typeof Geist !== 'undefined' ? Geist.total : 0) }, // jeden Geist einmal fotografiert (js/geist.js)
    { id: 'mond', ok: () => !!best.MannImMond },         // Mann im Mond (Krater)
    { id: 'express', ok: () => !!flag.express_perfect }, // Rohrpost-Express ohne Kratzer
    { id: 'kopf', ok: () => !!flag.pat_flip },  // Paternoster: oben durchgefahren
    { id: 'mahl', ok: () => !!flag.ate },       // Kantine: gegessen
    { id: 'ablage', ok: () => !!inv.aermel },   // Registratur: die Ärmelschoner geholt
    { id: 'moto', ok: () => !!(MotoRun.load().medals || {}).gold },
    { id: 'spells', ok: () => SPELL_IDS.every(known), arg: () => SPELL_IDS.length },
    { id: 'quests', ok: () => QUESTS.every(q => questState(q) === 'done') },
    { id: 'count', ok: () => !!best.Count },
    { id: 'bolts', ok: () => BOLTS.every(b => flag['bolt_' + b[0]]), arg: () => BOLTS.length }, // alle Abkürzungen geöffnet
    { id: 'champs', ok: () => (flag.champs || 0) >= Champ.GOAL, arg: () => Champ.GOAL }, // goldene Gegner besiegt
    { id: 'arena', ok: () => !!flag.arena_t3 }, // Gold-Prüfung im Kolosseum bestanden
    { id: 'huhn', ok: () => !!flag.huhn_all }, // alle zwölf goldenen Gummihühner gefunden
    { id: 'rausch', ok: () => !!flag.rausch_all }, // Bossrausch mit allen Bossen überstanden
    { id: 'saint', ok: () => Gewissen.all(1), arg: () => Gewissen.CASES.length }, // alle Gewissensfragen anständig gelöst
    { id: 'fiend', ok: () => Gewissen.all(2), arg: () => Gewissen.CASES.length }, // alle Gewissensfragen schäbig gelöst
    { id: 'gourmet', ok: () => typeof Kueche !== 'undefined' && Kueche.DISHES.every(Kueche.eaten), arg: () => (typeof Kueche !== 'undefined' ? Kueche.DISHES.length : 8) }, // alle Gerichte der Kantinenküche gegessen
    { id: 'wetter', ok: () => (flag.wetter_ram || 0) >= 5 }, // Wetterhähne fünfmal in die Wand rammen lassen
    { id: 'walzer', ok: () => !!best.Walzerpaar }, // dem Walzerpaar den letzten Tanz bereitet
    { id: 'petri', ok: () => !!best.AnglerFisch },                  // Angler Anselm besiegt
    { id: 'zugabe', ok: () => (flag.diva_bow || 0) >= 5 },          // Ottilie fünfmal beim Knicks getroffen (js/diva.js)
    { id: 'erwischt', ok: () => (flag.vitrina_caught || 0) >= 10 }, // Madame Vitrina zehnmal beim Gleiten erwischt (js/vitrina.js)
    { id: 'kleider', ok: () => !!flag.schrank_clean },              // Kunibert besiegt, ohne verschluckt zu werden (js/schrank.js)
    { id: 'blitzab', ok: () => !!flag.hahn_clean },
    { id: 'quietsch', ok: () => (flag.quietsch_hits || 0) >= 50 },        // 50 Treffer mit dem Gummihuhn (enemies.js)
    { id: 'kette', ok: () => !!flag.kette5 },                             // ein Blitz der Leidener Flasche trifft fünf Gegner
    { id: 'spende', ok: () => !!flag.beutel_back },
    { id: 'schuetze', ok: () => (flag.bude_best || 0) >= 1500 },
    { id: 'orakel', ok: () => (flag.orakel_n || 0) >= 5 },
    { id: 'mariachi', ok: () => (flag.kapelle_n || 0) >= 3 },
    { id: 'wandern', ok: () => !!(flag.umland_hut && flag.umland_grab && flag.umland_hoehle) },
    { id: 'palast', ok: () => !!flag.umland_palast_frei },
    { id: 'insel', ok: () => !!flag.pfad_F },
    { id: 'gaukler', ok: () => !!flag.pfad_gaukler }, // Mondfeste: Lunatus, der Mondgaukler, besiegt (js/gaukler.js)
    { id: 'burg', ok: () => !!flag.burg_done },       // Klötzchenburg bezwungen, Kreisel geholt (js/burg.js)
    { id: 'burgboss', ok: () => !!flag.burg_boss },  // Feldmarschall Federkern besiegt (js/burg.js)
    { id: 'kart', ok: () => !!flag.kart_gold },       // Goldpokal im Kesselrennen (js/kart.js)
    { id: 'laby', ok: () => !!flag.laby_all },        // alle fünf Ebenen des Traumlabyrinths geschafft (js/laby.js)
    { id: 'froschkoenig', ok: () => !!flag.dorf_prinz }, // Dorf Unkenbrunn: die goldene Kugel zur Brunnenunke gebracht (js/dorf.js) // Mondinsel: die Mondfeste geschafft (js/pfad.js)
    { id: 'kegel', ok: () => (flag.kegel_n || 0) >= 50 },     // 50 Gegner mit Gegnern umgekegelt (js/wuerze.js, auch die folgenden)
    { id: 'neune', ok: () => !!flag.wz_neune },               // Kegelbahn: alle neune
    { id: 'leuchter', ok: () => !!flag.wz_leuchter },         // Riesenfledermaus mit dem Kronleuchter heruntergeholt
    { id: 'licht', ok: () => !!flag.wz_licht },               // acht Untote im Laternenlicht
    { id: 'blinzel', ok: () => !!flag.wz_blinzel },           // Lauerstatuen zerstört
    { id: 'spiegel', ok: () => !!flag.wz_spiegel },           // Medusa versteinert
    { id: 'morgen', ok: () => !!flag.wz_morgen },             // Sonnenlicht trifft den Grafen
    { id: 'leise', ok: () => !!flag.wz_leise },               // Bibliotheksturm ohne „PSSST!“
    { id: 'taler', ok: () => Object.keys(flag).filter(k => /^pfad_[A-Z0-9]+_t\d$/.test(k) && flag[k]).length >= 30 }, // alle 30 Mondtaler // Moorpalast: Pförtner Granitus besiegt (js/waechter.js) // Umland: Hütte, Grab und Höhle (js/umland.js)               // drei Ständchen der Knochenkapelle (js/kapelle.js)                  // Madame Mystika fünfmal befragt (js/orakel.js)          // Wurfbude: 1500 Punkte (js/bude.js)                       // Klingelbeutel auf der Flucht erwischt (js/beutel.js)                 // Kasimir besiegt, ohne vom Blitz getroffen zu werden (js/kirchhahn.js)
  ];
  const ach = { q: [], cur: null, sel: 0 }, ACH_PAY = 500; // je Urkunde zahlt das Amt 500 Gold Aufwandsentschädigung
  const achGot = (a) => !!flag['ach_' + a.id];
  const achPay = () => ACH_PAY * (gear('cert') ? 2 : 1); // mit dem Dienstsiegel doppelt
  const achDesc = (a) => tr('achD_' + a.id, a.arg ? a.arg() : undefined);
  function achTick() {
    if (rpg.frames % 30 === 15 && W.player && Game.state === 'play' && !(Game.noteT > 0)) { // Laufzettel: neuer Stempel
      const n = lauf();
      if (n > (flag.lauf || 0)) {
        flag.lauf = n; save();
        W.popup(W.player.cx, W.player.y - 24, tr('laufStamp', n, LAUF.length), '#fc5c5c'); Audio8.sfx('stamp');
        if (n >= LAUF.length) Game.note('laufDone');
      }
    }
    if (rpg.frames % 30 === 0) {
      const fresh = ACH.filter(a => !achGot(a) && a.ok());
      if (fresh.length) {
        for (const a of fresh) flag['ach_' + a.id] = 1;
        const pay = achPay(); W.addScore(pay * fresh.length); // gleich gutschreiben (die Einblendung kommt evtl. erst später)
        save();
        if (fresh.length > 3) ach.q.push({ a: tr('achMany', fresh.length) + '  +' + pay * fresh.length + ' G', b: tr('achManyB') });
        else for (const a of fresh) ach.q.push({ a: tr('achToast', tr('ach_' + a.id)) + '  +' + pay + ' G', b: achDesc(a) });
      }
    }
    if (ach.cur && --ach.cur.t <= 0) ach.cur = null;
    if (!ach.cur && !toast && !goalWait && ach.q.length) { ach.cur = Object.assign(ach.q.shift(), { t: 240 }); Audio8.sfx('cert'); }
  }
  function achSeal(ctx, x, y, got, t) { // Siegel des Amts: roter Wachstropfen mit Goldrand, ab und zu ein Glanzpunkt (offen: grau)
    ctx.fillStyle = got ? '#c89020' : '#3c3c4c'; ctx.fillRect(x - 3, y - 4, 7, 9); ctx.fillRect(x - 4, y - 3, 9, 7);
    ctx.fillStyle = got ? '#b8182c' : '#24242e'; ctx.fillRect(x - 2, y - 3, 5, 7); ctx.fillRect(x - 3, y - 2, 7, 5);
    if (got) { ctx.fillStyle = '#fc7460'; ctx.fillRect(x - 1, y - 2, 2, 1); if (((t + x) >> 3) % 6 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y - 1, 1, 1); } }
  }
  function drawAchToast(ctx) {
    const c = ach.cur;
    if (!c) return;
    const k = c.t, a = Math.min(1, (240 - k) / 16, k / 24), bl = Game.wrapLine(c.b, View.w - 44).slice(0, 3); // schmaler Schirm: Beschreibung umbrechen, der Kasten wächst nach oben
    const w = Math.min(View.w - 8, Math.max(Font.width(c.a), ...bl.map(l => Font.width(l))) + 32), h = 14 + bl.length * 10, x = Math.round(View.cx - w / 2), y = 230 - h;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,6,0,0.86)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f8d878'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    achSeal(ctx, x + 10, y + Math.round(h / 2), true, k);
    Font.draw(ctx, c.a, View.cx + 8, y + 4, '#f8d878', { align: 'center', shadow: '#000', fit: w - 30 });
    bl.forEach((l, i) => Font.draw(ctx, l, View.cx + 8, y + 14 + i * 10, '#e0d0b0', { align: 'center', shadow: '#000', fit: w - 30 }));
    ctx.globalAlpha = 1;
  }
  function drawAch(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(130, View.w / 2 - 16), rx = cx + Math.min(130, View.w / 2 - 16), rows = 10;
    const top = clamp(ach.sel - 4, 0, ACH.length - rows);
    Font.draw(ctx, tr('achCount', ACH.filter(achGot).length, ACH.length), cx, 36, '#f8d878', { align: 'center', shadow: '#000' });
    if (top > 0) Font.draw(ctx, '↑', rx, 36, '#c89020');
    if (top + rows < ACH.length) Font.draw(ctx, '↓', rx, 48 + rows * 12, '#c89020');
    ACH.slice(top, top + rows).forEach((a, n) => {
      const i = top + n, y = 50 + n * 12, on = i === ach.sel, got = achGot(a);
      if (on) { ctx.fillStyle = 'rgba(44,28,6,0.92)'; ctx.fillRect(lx - 4, y - 3, rx - lx + 8, 12); ctx.fillStyle = '#c89020'; ctx.fillRect(lx - 4, y - 3, rx - lx + 8, 1); ctx.fillRect(lx - 4, y + 8, rx - lx + 8, 1); }
      achSeal(ctx, lx + 4, y + 3, got, t);
      Font.draw(ctx, tr('ach_' + a.id), lx + 14, y, got ? '#f8d878' : on ? '#a8a8b8' : '#6c6c7c', { shadow: '#000' });
    });
    const a = ACH[ach.sel];
    const al = wrap(achDesc(a), rx - lx).slice(0, 3), a3 = al.length > 2; // schmal: drei Zeilen, etwas enger
    al.forEach((l, i) => Font.draw(ctx, l, cx, (a3 ? 172 : 176) + i * (a3 ? 9 : 10), achGot(a) ? '#fce0a8' : '#8c8c9c', { align: 'center', shadow: '#000' }));
    Font.draw(ctx, tr('achReward', achPay()), cx, 198, '#c89020', { align: 'center' });
    Font.draw(ctx, tr('achFooter'), cx, 208, '#7c6c4c', { align: 'center' });
  }

  // ---------------- Wegweiser: was als Nächstes, und wo ----------------
  // Ziele in der empfohlenen Reihenfolge; das erste unerledigte ist das nächste. at = Kartenziel ([Raum], 'arena' | x, y).
  const bossDone = (R) => { const a = ref(R); return !!(a && boss[roomKey(a.s, a.r)]); };
  // Akte I–VI: der Boss am Ende jedes Hauptflügels. Akt 1–5 sind die Albträume der fünf Schläfer (js/traum.js), Akt 6 der Graf.
  const ACTS = [[0, -1], [1, -1], [2, -1], ['sun', -1], ['expo', -1], [3, -1]];
  const actDone = (w) => w >= 1 && w <= ACTS.length && bossDone(ACTS[w - 1]);
  const actOf = (s, r) => { for (let w = 1; w <= ACTS.length; w++) if (same(ref(ACTS[w - 1]), s, r)) return w; return 0; };
  const hasTraum = () => typeof Traum !== 'undefined';
  const isDreamer = (who) => hasTraum() && Traum.isSleeper(who);
  const dreamers = () => (hasTraum() ? Traum.awake().length : 0);
  const fireAt = (w) => actDone(w) && hasTraum() && !!flag['fire_' + Traum.SLEEP[w - 1]];
  const dreamName = (w) => (hasTraum() && w >= 1 && w <= 7 && on ? tr('dream' + w) : ''); // Untertitel der Flügel: wessen Traum ist das?
  const bossName = (id) => { const s = sIdx(id); return s < 0 ? '' : tr(S()[s].bossKey); };
  const bossAcc = (id) => { const n = bossName(id); return Options.lang === 'de' ? n.replace(/^DER KRAKE$/, 'DEN KRAKEN').replace(/^DER /, 'DEN ') : n; }; // „BESIEGE DEN SONNENWÄCHTER“
  const GOALS = [
    { done: () => rel('jump2'), verb: 'castleGoalFind', obj: () => tr('relic_jump2'), where: 'whereKolo', at: [['side', 'kolosseum'], 81, 10] },
    { done: () => bossDone([0, -1]), verb: 'castleGoalBeat', obj: () => bossAcc(0), where: 'whereHall', at: [[0, -1], 'arena'] },
    { done: () => rel('dash'), verb: 'castleGoalFind', obj: () => tr('relic_dash'), where: 'whereHall', at: [[0, -1], 'arena'] },
    { done: () => rel('ring'), verb: 'castleGoalFind', obj: () => tr('relic_ring'), where: 'whereIce', at: [[1, 2], 12, 10] },
    { done: () => bossDone([1, -1]), verb: 'castleGoalBeat', obj: () => bossAcc(1), where: 'whereCrypt', at: [[1, -1], 'arena'] },
    { done: () => rel('wall'), verb: 'castleGoalFind', obj: () => tr('relic_wall'), where: 'whereCrypt', at: [[1, -1], 'arena'] },
    { done: () => bossDone([2, -1]), verb: 'castleGoalBeat', obj: () => bossAcc(2), where: 'whereGallery', at: [[2, -1], 'arena'] },
    { done: () => rel('breaker'), verb: 'castleGoalFind', obj: () => tr('relic_breaker'), where: 'whereGallery', at: [[2, -1], 'arena'] },
    { done: () => bossDone(['sun', -1]), verb: 'castleGoalBeat', obj: () => bossAcc('sun'), where: 'whereRoof', at: [['sun', -1], 'arena'] },
    { done: () => rel('bat'), verb: 'castleGoalFind', obj: () => tr('relic_bat'), where: 'whereRoof', at: [['sun', -1], 'arena'] },
    { done: () => bossDone(['expo', -1]), verb: 'castleGoalBeat', obj: () => bossAcc('expo'), where: 'whereDome', at: [['expo', -1], 'arena'] },
    { done: () => rel('mist'), verb: 'castleGoalFind', obj: () => tr('relic_mist'), where: 'whereDome', at: [['expo', -1], 'arena'] },
    { done: () => S().some((st, s) => st.id === 3 && layout(s).some(r => seen[r.key] && seen[r.key].size)), verb: 'castleGoalGate', obj: () => '', where: 'whereSeal', at: [[0, 1], SEAL.x, SEAL.y] },
    { done: () => false, verb: 'castleGoalBeat', obj: () => bossAcc(3), where: 'whereThrone', at: [[3, -1], 'arena'] },
  ];
  const towerHookGoal = {
    id: 'towerHook', verb: 'castleGoalFind', obj: () => tr('relic_ring'),
    where: 'whereTowerHook', at: [towerHook[0], towerHook[2], towerHook[3]]
  };
  function mainGoal() {
    if (!rel('ring') && same(ref(towerHook[0]), W.stage, W.roomIdx)) return towerHookGoal;
    return GOALS.find(g => !g.done()) || null;
  }
  // Nebenbosse (Zusatzräume mit .mini) und die Wolfsgestalt sind freiwillig: der Wegweiser führt nur den Hauptweg entlang (seit
  // 202612, vorher ging er zu jedem erreichbaren Nebenboss); erst wenn kein Hauptziel mehr offen ist, zeigt er zu ihnen.
  // Der Mond hängt nur an der Mondkanone (kein Türweg): nach dem Sternbild zeigt das Ziel auf die Sternkuppel.
  const MINI_NAME = { hauptmann: 'bossHauptmann', hund: 'bossHund', angler: 'bossAngler', diva: 'bossDiva', vitrina: 'bossVitrina', schrank: 'bossSchrank', hahn: 'bossHahn', olm: 'bossOlm', walross: 'bossWalross', theo: 'bossTheo', waechter: 'bossWaechter', gaukler: 'bossGaukler', conductor: 'bossConductor', doppel: 'bossDoppel', golem: 'bossGolem', awakened: 'bossAwakened', amt: 'bossAmt', post: 'bossFrank', chef: 'bossChef', stern: 'bossStern', mond: 'bossMond', reiss: 'bossReiss', kuckuck: 'bossKuckuck' };
  let sideMemo = null;
  function sideBosses() {
    if (!sideMemo) { sideMemo = []; S().forEach((st, s) => st.rooms.forEach((d, r) => { if (d.mini && MINI_NAME[d.mini.boss] && !d.offmap) sideMemo.push({ s, r, d, id: d.mini.boss }); })); }
    return sideMemo;
  }
  const sideDone = (b) => !!mini[roomKey(b.s, b.r)];
  // Wahrsageautomat (js/orakel.js): was liegt noch verborgen? Lebensgefäße, unbesiegte Nebenbosse, nie betretene Zusatzräume.
  // Zuerst Räume, in denen man schon war (also erreichbar), dann nach Gefahrenstufe. Gemerkt in flag.orakel (Kapitel-id, Raum,
  // Stelle), auf der Karte violett umrahmt, bis es gefunden ist.
  function prophecy() {
    const out = [];
    S().forEach((st, s) => st.rooms.forEach((d, r) => {
      if (d.offmap) return; // Kampfplätze im Umland zählen nicht
      const k = roomKey(s, r), been = !!seen[k], where = d.label || tr(st.nameKey);
      for (const e of d.ents || []) if (e.type === 'vessel') { const vk = k + ':v' + (e.id ?? e.x); if (!vessel[vk]) out.push({ kind: 'vessel', s, r, x: e.x, y: e.y, vk, where, pri: been ? 0 : 1 }); }
      if (d.mini && MINI_NAME[d.mini.boss] && !mini[k]) out.push({ kind: 'mini', s, r, x: d.mini.x, y: (d.start && d.start.y) || 10, name: MINI_NAME[d.mini.boss], where, pri: been ? 0 : 1 });
      if (d.side && !been) out.push({ kind: 'room', s, r, x: d.start ? d.start.x : 0, y: d.start ? d.start.y : 0, where, pri: 2 });
    }));
    out.sort((a, b) => a.pri - b.pri || tierOf(a.s, a.r) - tierOf(b.s, b.r) || a.s - b.s || a.r - b.r);
    return out[0] || null;
  }
  function orakelSet(p) { flag.orakel = { kind: p.kind, sid: S()[p.s].id, r: p.r, x: p.x, y: p.y, vk: p.vk || '' }; save(); }
  function orakelMark() { // offene Weissagung oder null (gefunden: vergessen)
    const o = flag.orakel; if (!o || typeof o !== 'object') return null;
    const s = S().findIndex(st => st.id === o.sid), k = s >= 0 ? roomKey(s, o.r) : '';
    const open = s >= 0 && (o.kind === 'vessel' ? !vessel[o.vk] : o.kind === 'mini' ? !mini[k] : !seen[k]);
    if (!open) { delete flag.orakel; return null; }
    return { s, r: o.r, x: o.x, y: o.y, kind: o.kind };
  }
  const sideGoalOf = (b, via) => { const t = via || b; return { side: b, id: 'm' + b.id, done: () => sideDone(b), verb: 'castleGoalBoss', obj: () => tr(MINI_NAME[b.id]), whereRaw: t.d.label || '', at: [[S()[t.s].id, t.r], t.d.mini.x, (t.d.start && t.d.start.y) || 10] }; };
  const sgMemo = { key: '', f: -999, g: null };
  function sideGoal() {
    const here = W.stage + ':' + W.roomIdx, f = rpg.frames, m = sgMemo;
    if (m.key === here && f >= m.f && f - m.f < 180 && !(m.g && m.g.done())) return m.g;
    m.key = here; m.f = f; m.g = null;
    let best = null, bs = Infinity;
    for (const b of sideBosses()) {
      if (sideDone(b)) continue;
      if (b.d.waterLine !== undefined && !rel('diver')) continue; // unter Wasser: erst mit dem Taucherhelm
      let h = hopsFrom(b.s + ':' + b.r, true)[here], via = null;
      if (h === undefined && b.id === 'mond') { const st = sideBosses().find(x => x.id === 'stern'); if (st && sideDone(st)) { h = hopsFrom(st.s + ':' + st.r, true)[here]; via = st; } }
      if (h === undefined) continue;
      const sc = tierOf(b.s, b.r) * 100 + h;
      if (sc < bs) { bs = sc; best = sideGoalOf(b, via); }
    }
    return (m.g = best);
  }
  // Verfolgte Nebenaufgabe (Statusseite AUFGABEN, flag.track): 'm<Boss>' oder 'q_<Auftrag>'. Erledigt: zurück zum Hauptweg.
  const NPC_NAME = { lib: 'npcLib', conc: 'npcConcierge', pris: 'npcPrisoner', cook: 'npcCook', clock: 'npcClock', buerger: 'npcBuerger' };
  const placeOf = (R) => { const a = ref(R); return a ? placeName(a.s, a.r) : ''; };
  function questGoal(q) { // nächstes fehlendes Stück (Fundort), sonst zurück zum Auftraggeber
    for (const id of q.items) {
      if (inv[id]) continue;
      const f = FINDS.find(x => x[1] === id) || MINI_LOOT.find(x => x[1] === id);
      if (f) return { id: 'q_' + q.id + ':' + id, done: () => !!inv[id] || questState(q) === 'done', verb: 'castleGoalQuest', obj: () => tr('quest_' + q.id), whereRaw: placeOf(f[0]), at: [f[0], f[2], f[3]] };
    }
    const e = BEATS.find(b => b.id === q.end);
    return e ? { id: 'q_' + q.id + ':end', done: () => questState(q) === 'done', verb: 'taskReturn', obj: () => tr(NPC_NAME[q.who]), whereRaw: placeOf(e.at[0]), at: [e.at[0], e.at[1], e.at[2]] } : null;
  }
  function trackGoal() {
    const tk = flag.track; if (!tk) return null;
    let g = null;
    if (tk[0] === 'm') { const b = sideBosses().find(x => 'm' + x.id === tk); if (b && !sideDone(b)) g = sideGoalOf(b); }
    else if (tk.startsWith('q_')) { const q = QUESTS.find(x => 'q_' + x.id === tk); if (q && questState(q) !== 'done') g = questGoal(q); }
    if (!g) { delete flag.track; save(); taskMemo.f = -1; say(tr('taskBack'), '', 'gold', 260); announceGoal(170); } // geschafft (oder nicht mehr da)
    return g;
  }
  const goal = () => trackGoal() || mainGoal() || sideGoal();
  const whereText = (g) => (g.whereRaw !== undefined ? g.whereRaw : tr(g.where));
  const bossTally = () => { // [besiegt, alle]: Hauptbosse (Arenen) und Nebenbosse
    let n = 0, all = 0;
    S().forEach((st, s) => st.rooms.forEach((d, r) => { if (d.arena && !d.side) { all++; if (boss[roomKey(s, r)]) n++; } }));
    for (const b of sideBosses()) { all++; if (sideDone(b)) n++; }
    return [n, all];
  };
  const goalText = (g) => tr(g.verb, g.obj());
  function goalCell(g) { // Kartenzelle des Ziels (absolut)
    const a = ref(g.at[0]), rm = a && roomAt(a.s, a.r);
    if (!rm) return null;
    const c = g.at[1] === 'arena' ? { x: rm.cw - 1, y: cellY(rm.def.start.y, rm.ch) } : placeCell(rm, { x: g.at[1], y: g.at[2] });
    return { x: rm.ax + c.x, y: rm.ay + c.y };
  }
  // eigene Einblendung unten im Bild (unabhängig von den Raum-Hinweisen oben, die sie sonst überschreiben würden)
  let toast = null, goalWait = 0, lastGoalId, wayTold;
  const toastQ = []; // weitere Zeilen warten, bis die laufende verschwunden ist
  const TOAST = { gold: ['#c89020', '#f8b800', '#d0c0a0'], warp: ['#2c8cd8', '#8ce4fc', '#b8d0e0'], save: ['#c03448', '#ff8c94', '#e0c0c0'] };
  function say(a, b, col = 'gold', t = 330) {
    const o = { a, b, col, t, t0: t };
    if (toast && toast.a === a || toastQ.some(q => q.a === a)) return;
    if (toast && toast.t > 30) { if (toastQ.length < 3) toastQ.push(o); } else toast = o;
  }
  function announceGoal(delay = 200) { goalWait = Math.max(1, delay); }
  function goalTick() {
    const cur = goal(), cid = cur ? (cur.id || GOALS.indexOf(cur)) : -1; // neues Ziel (auch ein Nebenboss, dessen Tor gerade aufging): ansagen
    if (cid !== lastGoalId) { if (lastGoalId !== undefined && !goalWait && typeof cid === 'string') goalWait = 160; lastGoalId = cid; }
    if (goalWait > 0 && --goalWait === 0) { const g = goal(); if (g) say(tr('castleGoalNote', goalText(g)), whereText(g)); }
    else if (toast && --toast.t <= 0) toast = toastQ.shift() || null;
    if (nearT > 0 && --nearT === 0 && nearGate) { const c = nearGate; nearGate = null; if (chamberFresh(c) && !flag['near_' + c.key]) { flag['near_' + c.key] = 1; save(); say(tr(c.kind === 'save' ? 'nearSave' : 'nearWarp'), placeName(c.s, c.r), c.kind, 300); } }
    if (rpg.frames % 50 === 25 && roomT > 120 && !toast && !goalWait && !W.arenaOn && !W.boss && Options.guide !== false) { // lohnt sich die Warpkammer? einmal je Ziel sagen
      const tg = guideTarget(), ww = tg && !(tg.s === W.stage && tg.r === W.roomIdx) && wayTold !== tg.id && warpWay(W.stage, W.roomIdx, tg.s + ':' + tg.r);
      if (ww) { wayTold = tg.id; say(tr(ww.c.portal ? 'warpShortP' : 'warpShort', placeName(ww.c.s, ww.c.r)), tr('warpShort2', ww.saved), 'warp', 360); }
    }
  }
  function drawGoalToast(ctx) {
    if (!toast) { drawAchToast(ctx); return; }
    const k = toast.t, a = Math.max(0, Math.min(1, (toast.t0 - k) / 20, k / 30)), C = TOAST[toast.col] || TOAST.gold, ic = toast.col === 'gold' ? 0 : 22;
    const w = Math.min(View.w - 8, Math.max(Font.width(toast.a), Font.width(toast.b)) + 16 + ic), x = Math.round(View.cx - w / 2), y = 206, tx = View.cx + ic / 2, fit = w - 12 - ic;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(x, y, w, 24);
    ctx.fillStyle = C[0]; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 23, w, 1);
    const med = ic && typeof Kammertor !== 'undefined' && Kammertor.pic('med' + (toast.col === 'save' ? 'S' : 'W')); if (med) ctx.drawImage(med, x + 4, y + 1);
    Font.draw(ctx, toast.a, tx, y + 4, C[1], { align: 'center', shadow: '#000', fit });
    Font.draw(ctx, toast.b, tx, y + 14, C[2], { align: 'center', shadow: '#000', fit });
    ctx.globalAlpha = 1;
  }
  function drawGoalBanner(ctx, y) { // Pausenmenü: nächstes Ziel oben im Bild
    const g = goal();
    if (!g) return;
    const w = View.w, cx = View.cx, n = travelOk() && nextStop(), up = n ? 11 : 0; // spart die Schnellreise Wege, steht es als dritte Zeile darüber
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(0, y - 3 - up, w, 25 + up);
    ctx.fillStyle = '#c89020'; ctx.fillRect(0, y - 3 - up, w, 1); ctx.fillRect(0, y + 21, w, 1);
    Font.draw(ctx, tr('castleGoalLabel') + ': ' + goalText(g), cx, y - up, '#f8b800', { align: 'center', shadow: '#000' });
    Font.draw(ctx, whereText(g), cx, y + 11 - up, '#d0c0a0', { align: 'center', shadow: '#000' });
    if (n) Font.draw(ctx, tr('travelSaves', n.saved), cx, y + 11, '#8ce4fc', { align: 'center', shadow: '#000', fit: w - 8 });
  }

  // ---------------- Wegweiser im Bild: goldener Pfeil zur nächsten Tür auf dem Weg zum Ziel ----------------
  // Zielraum = Raum des nächsten Ziels (ohne Ziel: der nächste unbesiegte Boss). Eine Breitensuche über den Raumgraphen (Ausgang,
  // Türen, Verbindungen) ergibt die Tür, durch die es in diesem Raum weitergeht; Tore, die der Held noch nicht öffnen kann, zählen
  // nicht (gibt es so keinen Weg, dann doch – der Pfeil führt ans verschlossene Tor, dessen Meldung sagt, was fehlt). Steht die Tür
  // im Bild, wippt der Pfeil über ihr (Randausgänge: Pfeil zur Seite), sonst zeigt er vom Bildrand in ihre Richtung (Turm: kürzerer
  // Weg über die Naht). Im Zielraum zeigt er auf das Ziel selbst. Gesucht wird bei Raum- oder Zielwechsel und sonst alle 30 Bilder
  // (Tore öffnen sich); gezeichnet nach dem Licht (game.js), nicht im Bosskampf, in Szenen, Menüs und im Prolog. Optionen → WEGWEISER.
  const stepMemo = {};
  function stepsOf(s, r) { // alle Wege aus einem Raum: Ausgang { to, exit } und Türen { to, door, gate }
    const k = s + ':' + r;
    if (stepMemo[k]) return stepMemo[k];
    const def = S()[s].rooms[r], f = def.exit && forwardOf(s, r), out = f ? [{ to: f, exit: true }] : [];
    for (const d of doorsOf(s, r)) out.push({ to: d.to, door: d, gate: d.gate });
    return (stepMemo[k] = out);
  }
  // Prüfhilfe (Tests): alle Schächte, durch die ein Raum nach OBEN verlassen wird – gibt es dort einen Aufzug, eine Tür mit
  // Standreihe oder Boden in Sprunghöhe? Sonst ist es nur ein Fallschacht und die Verbindung muss { oneway: true } tragen,
  // damit der Wegweiser niemanden dorthin schickt (Eiskeller unter der Eisrutsche, 20261113).
  function shaftAudit() {
    const out = [];
    S().forEach((stg, s) => stg.rooms.forEach((def, r) => { for (const d of doorsOf(s, r)) {
      const pl = d.place; if (!isEdge(pl) || pl.e !== 'T') continue;
      const lift = (def.ents || []).some(e => (e.type === 'lift' || e.type === 'elevator') && Math.abs(e.x - pl.x) <= 6);
      let row = 99, stairs = false; // row: höchste Standreihe am Schacht (Doppelsprung reicht etwa 5 Kacheln), stairs: Treppe bis an die Decke
      for (let col = Math.max(0, pl.x - 4); col <= Math.min(def.w - 1, pl.x + 5); col++) {
        if ('/\\'.includes(def.grid[0][col]) || '/\\'.includes(def.grid[1][col])) stairs = true;
        for (let y = 0; y < def.h - 1; y++) if (SOLID.includes(def.grid[y + 1][col]) && !SOLID.includes(def.grid[y][col])) { row = Math.min(row, y); break; }
      }
      out.push({ room: def.label || s + ':' + r, s, r, x: pl.x, y: pl.y, lift, stairs, row, ok: lift || stairs || pl.y !== undefined || row <= 4 });
    } }));
    return out;
  }
  const boltShut = (g) => !!(g && g.bolt && g.far && !flag['bolt_' + g.bolt]); // Abkürzung von der Gegenseite: von hier aus nie zu öffnen
  const routeOk = (g, s, r) => gateOk(g, s, r) || !!(g && g.bolt && !g.far);     // Riegelseite: zählt als offen, der Held schiebt selbst auf
  let backEdges = null;
  function edgesInto() { // der Raumgraph rückwärts: 's:r' → alle Schritte, die in diesen Raum führen ({ s, r, gate } = woher, Bedingung)
    if (backEdges) return backEdges;
    const out = {};
    S().forEach((stg, s) => stg.rooms.forEach((d, r) => { for (const st of stepsOf(s, r)) { const k = st.to.s + ':' + st.to.r; (out[k] || (out[k] = [])).push({ s, r, gate: st.gate }); } }));
    return (backEdges = out);
  }
  function hopsFrom(tk, open) { // Breitensuche rückwärts vom Zielraum tk: 's:r' → Raumwechsel bis dorthin; open: nur Tore, die schon offen sind
    const dist = { [tk]: 0 }, into = edgesInto();
    for (let ring = [tk]; ring.length;) {
      const next = [];
      for (const k of ring) for (const e of into[k] || []) {
        const kk = e.s + ':' + e.r;
        if (dist[kk] === undefined && !boltShut(e.gate) && (!open || routeOk(e.gate, e.s, e.r))) { dist[kk] = dist[k] + 1; next.push(kk); }
      }
      ring = next;
    }
    return dist;
  }
  const seamDx = (def, dx) => { if (!def.wrap) return dx; const C = def.w * T; return ((dx + C / 2) % C + C) % C - C / 2; }; // Turmmantel: kürzerer Weg über die Naht
  // Stelle eines Schritts im Raum: k = 'up' (↑-Tür) | 'edgeL' | 'edgeR' (Rand) | 'exit' (Ausgangszone) | 'spot' (Ziel), x = Mitte (px),
  // feet = Standhöhe (px), h = Höhe dessen, worüber der Pfeil schwebt
  function stepSpot(def, st) {
    if (st.exit) {
      const ex = def.exit, col = Math.min(ex.x1, ex.x0 + 1), feet = (clamp(floorRow(def, col, ex.y0) - 1, ex.y0, ex.y1) + 1) * T;
      return !def.wrap && ex.x1 >= def.w - 1 ? { k: 'edgeR', x: def.w * T, feet } : { k: 'exit', x: (ex.x0 + ex.x1 + 1) * T / 2, feet, h: 16 };
    }
    const k = kindOf(def, st.door.place);
    if (k === 'edgeR') return { k, x: def.w * T, feet: (edgeRow(def, st.door.place) + 1) * T };
    if (k === 'edgeL') return { k, x: 0, feet: (edgeRow(def, st.door.place) + 1) * T };
    if (k === 'gateL') return { k: 'spot', x: 8, feet: (edgeRow(def, st.door.place) + 1) * T, h: 44 }; // Torhaus
    if (k === 'edgeT' || k === 'edgeB') return { k: 'spot', x: (st.door.place.x + 1) * T, feet: k === 'edgeT' ? 3 * T : isHatch(st.door) ? hatchRows(def, st.door.place)[0] * T : def.h * T - 4, h: 28 }; // Schacht, Klappe
    const u = upSpot(def, st.door.place);
    return { k, x: u.cx, feet: u.feet, h: st.door.place.door === 'seal' ? 52 : 44 };
  }
  function goalSpot(s, r, def, at) { // Zielstelle im Zielraum: Arena (dort liegt danach das Relikt), Tür oder Fundort
    if (at[1] === 'arena') return { k: 'spot', x: (def.w - 10) * T + 8, feet: (def.start.y + 1) * T, h: 28 };
    const d = doorsOf(s, r).find(o => o.place && typeof o.place === 'object' && o.place.x === at[1] && o.place.y === at[2]);
    return d ? stepSpot(def, { door: d }) : { k: 'spot', x: at[1] * T + 8, feet: (at[2] + 1) * T, h: 28 };
  }
  function guideTarget() { // Zielraum und -stelle: das nächste Ziel, sonst der nächste unbesiegte Boss
    const g = goal(), at = g && g.at, a = at && ref(at[0]);
    if (a) return { s: a.s, r: a.r, at, id: g.id || GOALS.indexOf(g) };
    for (let s = 0; s < S().length; s++) for (let r = 0; r < S()[s].rooms.length; r++) {
      const d = S()[s].rooms[r];
      if (d.arena && !d.side && !boss[roomKey(s, r)]) return { s, r, at: [null, 'arena'], id: 'b' + s };
    }
    return null;
  }
  // Abkürzungen: bestes Reiseziel in Richtung des nächsten Ziels (nextStop) und die Warpkammer, über die es am kürzesten geht (warpWay)
  function bestTrip(dist) { // Reiseziel mit den wenigsten Raumwechseln bis zum Ziel (bei Gleichstand eine Kammer vor einem Raumeingang)
    let to = null, bc = Infinity;
    for (const w of tripList()) {
      const d = dist[w.s + ':' + w.r]; if (d === undefined) continue;
      const c = d * 4 + (w.room ? 1 : 0) + (w.s === W.stage ? 0 : 0.5);
      if (c < bc) { bc = c; to = w; }
    }
    return to;
  }
  const nsMemo = { key: '', f: -999, v: null };
  function nextStop() { // { to, saved }: so viele Raumwechsel spart eine Reise von hier (mindestens zwei), sonst null
    const tg = on && travelAny() && guideTarget(); if (!tg || (tg.s === W.stage && tg.r === W.roomIdx)) return null;
    const key = W.stage + ':' + W.roomIdx + '>' + tg.id, f = rpg.frames;
    if (nsMemo.key === key && f >= nsMemo.f && f - nsMemo.f < 60) return nsMemo.v;
    nsMemo.key = key; nsMemo.f = f; nsMemo.v = null;
    const dist = hopsFrom(tg.s + ':' + tg.r, true), here = dist[W.stage + ':' + W.roomIdx], to = bestTrip(dist);
    if (!to) return null;
    const saved = (here === undefined ? 99 : here) - dist[to.s + ':' + to.r];
    return (nsMemo.v = saved >= 2 ? { to, saved: Math.min(saved, 99) } : null);
  }
  const wwMemo = { key: '', f: -999, v: null };
  function warpWay(s, r, tk) { // { c, to, saved }: über die freigeschaltete Warpkammer c zum Reiseziel to – lohnt sich ab drei gesparten Räumen
    const key = s + ':' + r + '>' + tk, f = rpg.frames;
    if (wwMemo.key === key && f >= wwMemo.f && f - wwMemo.f < 90) return wwMemo.v;
    wwMemo.key = key; wwMemo.f = f; wwMemo.v = null;
    if (inPrologue()) return null;
    const dist = hopsFrom(tk, true), here = dist[s + ':' + r], to = bestTrip(dist);
    if (!to) return null;
    let best = null, bh = Infinity; // nächste Station: freigeschaltete Warpkammer oder Portal eines besiegten Bosses
    for (const c of stations()) { const h = c.s === s && c.r === r ? 0 : hopsFrom(c.s + ':' + c.r, true)[s + ':' + r]; if (h !== undefined && h < bh) { bh = h; best = c; } }
    if (!best) return null;
    const saved = (here === undefined ? 99 : here) - (bh + 1 + dist[to.s + ':' + to.r]);
    return (wwMemo.v = saved >= 3 ? { c: best, to, saved: Math.min(saved, 99) } : null);
  }
  const guide = { key: '', t: -99, step: null, spot: null, ww: null };
  function guideSpot(s, r, def, p) {
    const tg = guideTarget();
    if (!tg) return null;
    const key = s + ':' + r + '>' + tg.id, f = W.frame;
    if (guide.key === key && f >= guide.t && f - guide.t < 30) return guide.spot;
    const keep = guide.key === key ? guide.step : null;
    guide.key = key; guide.t = f; guide.step = null; guide.spot = null; guide.ww = null;
    if (tg.s === s && tg.r === r) {
      guide.spot = goalSpot(s, r, def, tg.at);
      if (tg.id === towerHookGoal.id) guide.spot.followSlope = true;
      return guide.spot;
    }
    const ww = guide.ww = warpWay(s, r, tg.s + ':' + tg.r), tk = ww ? ww.c.s + ':' + ww.c.r : tg.s + ':' + tg.r; // kürzer über eine Warpkammer: dorthin (blauer Pfeil)
    if (ww && ww.c.s === s && ww.c.r === r) return (guide.spot = { k: 'spot', x: ww.c.cx, feet: ww.c.feet, h: ww.c.h }); // schon da: auf die Kugel oder das Portal
    for (const open of [true, false]) {
      const dist = hopsFrom(tk, open);
      let best = null, bh = Infinity, bd = Infinity;
      for (const st of stepsOf(s, r)) {
        if (boltShut(st.gate) || (open && !routeOk(st.gate, s, r))) continue;
        const h = dist[st.to.s + ':' + st.to.r];
        if (h === undefined || h > bh) continue;
        const sp = stepSpot(def, st), dx = st === keep ? -1 : Math.abs(seamDx(def, sp.x - p.cx)); // Gleichstand: bisherige Wahl, sonst die nächste Tür
        if (h < bh || dx < bd) { best = st; bh = h; bd = dx; guide.spot = sp; }
      }
      if (best) { guide.step = best; return guide.spot; }
    }
    return null;
  }
  function guidePlan(s = W.stage, r = W.roomIdx) { // Konsole/Test: Zielraum und erster Schritt von (s, r) aus
    const def = S()[s] && S()[s].rooms[r];
    if (!def) return null;
    guide.key = '';
    const sp = guideSpot(s, r, def, W.player || { cx: 0 }), st = guide.step, tg = guideTarget(), ww = guide.ww, at = ww && ww.c.s === s && ww.c.r === r;
    guide.key = '';
    return { target: tg ? roomKey(tg.s, tg.r) : null, spot: sp, to: st ? roomKey(st.to.s, st.to.r) : null, next: st ? { s: st.to.s, r: st.to.r } : at ? { s: ww.to.s, r: ww.to.r, warp: true } : null, saved: ww ? ww.saved : 0 };
  }
  function guideProj(wx, wy) { // Weltpunkt → Bildpunkt im Spielfeld; Turm: auf dem Zylinder (null = hinter dem Turm)
    const room = W.room, cam = W.cam, TW = typeof PS2 !== 'undefined' && PS2.Tower;
    if (room.wrap && TW) { const k0 = TW.k, x = TW.place(room, cam, { cx: wx }), k = TW.k; TW.k = k0; return x === null ? null : { x, y: TW.H0 + (wy - cam.y - TW.H0) * k }; }
    if ((room.theme === 'glass' || room.mtower) && typeof W.bendK === 'function') return { x: wx - cam.x, y: 104 + (wy - cam.y - 104) * W.bendK(wx - cam.x) }; // gewölbte Innenansicht
    return { x: wx - cam.x, y: wy - cam.y };
  }
  // goldener Pfeil mit dunkler Kante, Spitze bei (x, y); dir: 'down' | 'up' | 'left' | 'right'; 14 px lang, Spitze 13 px breit
  function guideArrow(ctx, x, y, dir, t, warpC = false) { // warpC: Abkürzung über eine Warpkammer – blauer Pfeil
    x = Math.round(x); y = Math.round(y);
    const row = (u, v0, v1) => { // Zeile u Pixel hinter der Spitze, quer von v0 bis v1
      const n = v1 - v0 + 1;
      if (dir === 'down') ctx.fillRect(x + v0, y - u, n, 1); else if (dir === 'up') ctx.fillRect(x + v0, y + u, n, 1);
      else if (dir === 'right') ctx.fillRect(x - u, y + v0, 1, n); else ctx.fillRect(x + u, y + v0, 1, n);
    };
    const k = 0.5 + 0.5 * Math.sin(t * 0.15), ax = dir === 'left' ? 7 : dir === 'right' ? -7 : 0, ay = dir === 'up' ? 7 : dir === 'down' ? -7 : 0;
    ctx.globalAlpha = 0.14 + 0.16 * k; ctx.fillStyle = warpC ? '#38b0ff' : '#f8b800'; // pulsierender Schein um den Pfeil
    ctx.beginPath(); ctx.arc(x + ax, y + ay, 12, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = warpC ? '#06142c' : '#1c1008'; // dunkle Kante
    row(-1, 0, 0); for (let u = 0; u < 7; u++) row(u, -u - 1, u + 1); row(7, -6, 6); for (let u = 8; u < 14; u++) row(u, -3, 3); row(14, -2, 2);
    ctx.fillStyle = warpC ? 'rgb(' + (60 + k * 90 | 0) + ',' + (176 + k * 50 | 0) + ',252)' : 'rgb(252,' + (184 + k * 44 | 0) + ',' + (k * 90 | 0) + ')'; // Gold (Abkürzung: Blau), pulsiert ins Helle
    for (let u = 0; u < 7; u++) row(u, -u, u); for (let u = 7; u < 14; u++) row(u, -2, 2);
    ctx.fillStyle = warpC ? '#e0f8ff' : '#fcf0c8'; for (let u = 2; u < 7; u++) row(u, 1 - u, 1 - u); for (let u = 7; u < 13; u++) row(u, -1, -1); // Lichtkante
  }
  function drawGuide(ctx) { // Bildkoordinaten: das Spielfeld beginnt bei y = 32
    const p = W.player, s = W.stage, r = W.roomIdx, st = S()[s], def = st && st.rooms[r], room = W.room;
    if (!on || Options.guide === false || !p || !p.alive || !def || !room || !W.cam || W.arenaOn || W.cinema > 0 || overlayOn || inPrologue() || p.state === 'express') return; // im Rohrpost-Express: kein Wegweiser über dem Bullauge
    const sp = guideSpot(s, r, def, p);
    if (!sp) return;
    const wx = p.cx + seamDx(def, sp.x - p.cx), vw = View.w, t = W.frame || 0, bob = 2 + 2 * Math.sin(t * 0.15); // wippt zur Spitze hin
    if (sp.k === 'spot' && Math.abs(wx - p.cx) < 24 && Math.abs(sp.feet - p.feet) < 40) return; // am Ziel angekommen
    let x, y, dir;
    if (sp.k === 'edgeL' || sp.k === 'edgeR') { // Randausgang: waagrechter Pfeil am Raumrand (außer Sicht: am Bildrand)
      const R = sp.k === 'edgeR', q = guideProj(wx, sp.feet - 20);
      dir = R ? 'right' : 'left';
      x = R ? Math.min(q ? q.x - 4 : vw, vw - 7) + bob : Math.max(q ? q.x + 4 : 0, 7) - bob;
      y = clamp(q ? q.y : 104, 12, 196);
    } else {
      const ty = sp.feet - (sp.h || 16) - 12, q = guideProj(wx, ty), yv = q ? q.y : ty - W.cam.y;
      const ox = q ? Math.max(0, 8 - q.x, q.x - vw + 8) : 1e3, oy = Math.max(0, -24 - yv, yv - 216); // wie weit außer Sicht (Turm: hinter dem Mantel)
      // Auf der ersten Abfahrt führt der kürzere Weg um den Turm nach links in den Abgrund.
      if (sp.followSlope && !q && p.feet < sp.feet - 3 * T) { dir = 'right'; x = vw - 7 + bob; y = 112; }
      else if (!ox && !oy) { dir = 'down'; x = q.x; y = clamp(q.y, 18, 200) + bob; } // im Bild: über der Tür
      else if (oy > ox || (!q && oy > 0)) { dir = yv < 0 ? 'up' : 'down'; x = q ? clamp(q.x, 10, vw - 10) : wx > p.cx ? vw * 0.75 : vw * 0.25; y = yv < 0 ? 7 - bob : 201 + bob; } // darüber oder darunter
      else { const R = q ? q.x > vw / 2 : wx > p.cx; dir = R ? 'right' : 'left'; x = R ? vw - 7 + bob : 7 - bob; y = clamp(yv, 12, 196); } // seitlich
    }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 32, vw, 208); ctx.clip(); ctx.translate(0, 32);
    guideArrow(ctx, x, y, dir, t, !!guide.ww);
    ctx.restore();
  }

  // ---------------- Geschichte: Figuren, die die Handlung vorantreiben ----------------
  // Drei Figuren, absurd wie in Maniac Mansion: der zweite Held (der, den man gerade nicht spielt – auch ihn hat der Fluch am Tor
  // getroffen; er hält die Eingangshalle und weiß nach jedem Relikt, wohin es weitergeht), der alte Bibliothekar im Bergfried
  // (Chronik des Grafen, heilt bei jedem Gespräch) und der lila Tentakel vom Schiff (gefeuert, sitzt im Eimer, plant die
  // Weltherrschaft). Szene = Figur, Ort ([Raum], Kachel-x, Standreihe), Bedingung; eine Figur steht dort, wo ihre letzte
  // erfüllte Szene spielt. Neue Szene: das Gespräch beginnt beim Herantreten (die Welt steht still), danach wiederholt ↑ den Rat.
  // Gesehene Szenen: flag['story_<id>']. Texte: i18n story_<id> (Seiten) und story_<id>Again (Wiederholung).
  const BEATS = [
    { id: 'meet', who: 'ally', at: [[0, 0], 4, 10], when: () => flag.curse, leave: true, wait: 70 },  // Burghof: gleich nach dem Fluch
    { id: 'wait', who: 'ally', at: [[0, 1], 40, 17], when: () => flag.story_meet, lines: false },     // Eingangshalle: wartet
    { id: 'feather', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('jump2') },
    { id: 'cloak', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('dash') },
    { id: 'howl', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('wolf') },                         // Wolfsgestalt: Haustierklappe im Hotel
    { id: 'steam', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('boots') },                       // Dampfstiefel: Signalbrücke im Bahnhof
    { id: 'claw', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('wall') },
    { id: 'stone', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('breaker') },
    { id: 'dive', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('diver') },                         // Taucherhelm: versunkene Kapelle
    { id: 'wings', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('bat') },                         // Fledermausgestalt: Sims unter der Decke
    { id: 'fog', who: 'ally', at: [[0, 1], 40, 17], when: () => rel('mist') },                          // Nebelgestalt: Gitter im Kerker
    { id: 'seals', who: 'ally', at: [[0, 1], 32, 11], when: () => seals() >= sealRooms().length },  // auf der Galerie am Siegeltor
    { id: 'lib', who: 'lib', at: [[2, 1], 15, 47], when: () => true, heal: true },                    // Bibliothek: neben dem Lesepult
    { id: 'libq', who: 'lib', at: [[2, 1], 15, 47], when: () => !!flag.story_lib, heal: true },                       // Auftrag: die Ausreißer
    { id: 'lib2', who: 'lib', at: [[2, 1], 15, 47], when: () => rel('breaker'), heal: true, again: 'lib' },
    { id: 'libq2', who: 'lib', at: [[2, 1], 15, 47], when: () => questHas(QUESTS[0]) || !!flag.story_libq2, heal: true, give: 'book_tetra', take: QUESTS[0].items },
    { id: 'tent', who: 'tent', at: [['side', 'kolosseum'], 8, 10], when: () => flag.curse },          // Kolosseum: der gefeuerte Tentakel im Eimer
    { id: 'tent3', who: 'tent', at: [['side', 'kolosseum'], 8, 10], when: () => rel('jump2'), give: 'tentling' }, // gibt seinen Neffen mit
    { id: 'tent2', who: 'tent', at: [['side', 'himmel'], 14, 8], when: () => rel('breaker') && (flag.story_tent3 || inv.tentling), gold: 1000 }, // Himmelsbrücke: erobert die Wolken
    { id: 'pris1', who: 'pris', at: [['side', 'kerker'], 37, 10], when: () => true, reach: 84 },        // Kerker: der Gefangene hinter dem Gitter
    { id: 'pris2', who: 'pris', at: [['side', 'kerker'], 37, 10], when: () => rel('mist'), give: 'keyring' }, // als Nebel in der Zelle
    { id: 'pris3', who: 'pris', at: [['side', 'kerker'], 37, 10], when: () => !!inv.saucer || !!flag.story_pris3, reach: 84, give: 'ironball', take: ['saucer'] }, // die Untertasse
    { id: 'conc1', who: 'conc', at: [['side', 'hotel'], 24, 17], when: () => true, reach: 40 },          // Hotel Krat: der Portier
    { id: 'concq', who: 'conc', at: [['side', 'hotel'], 24, 17], when: () => !!flag.story_conc1 },         // Auftrag: die Koffer aus Zimmer 7
    { id: 'conc2', who: 'conc', at: [['side', 'hotel'], 24, 17], when: () => rel('wolf') },               // ... und Haustiere
    { id: 'conc3', who: 'conc', at: [['side', 'hotel'], 24, 17], when: () => !!inv.keyring },            // ... erkennt den Schlüsselbund
    { id: 'concq2', who: 'conc', at: [['side', 'hotel'], 24, 17], when: () => questHas(QUESTS[1]) || !!flag.story_concq2, give: 'porter', take: QUESTS[1].items },
    { id: 'tent4', who: 'tent', at: [['side', 'zimmer13'], 21, 10], when: () => !!inv.keyring, give: 'pillow' }, // Zimmer 13: der Tentakel wohnt jetzt hier
    { id: 'gramo', who: 'gramo', at: [['side', 'hotel'], 14, 17], when: () => true, lines: false },      // Grammophon (↑: Platten)
    { id: 'speed', who: 'speed', at: [['side', 'kaleido'], 6, 8], when: () => true },                   // Kaleidoskop: der Geist eines Speedrunners
    { id: 'kuester', who: 'kuester', at: [['sun', 0], 7, 15], when: () => true },                         // Sonnenkathedrale: Küster Ruprecht, die Klingelbeutel sind ausgeflogen (js/kuester.js)
    { id: 'kuester2', who: 'kuester', at: [['sun', 0], 7, 15], when: () => (flag.beutel_n || 0) >= 3, give: 'sammelteller', gold: 2000 }, // ... drei auf der Flucht erwischt
    { id: 'bones', who: 'bones', at: [['side', 'gruftgang'], 10, 10], when: () => true, gold: 500 },     // Gruftgang: der Betriebsrat der Skelette (Streikgeld)
    { id: 'chick', who: 'chick', at: [['side', 'fundbuero'], 58, 17], when: () => true },                // Fundbüro: Fundsache Nr. 13
    { id: 'barber', who: 'barber', at: [['side', 'passage'], 22, 17], when: () => true },               // Lichterpassage: Medusas Friseur
    { id: 'carto', who: 'carto', at: [['side', 'pendelhalle'], 108, 17], when: () => true },           // Pendelhalle oben: der Kartograf
    { id: 'clerk', who: 'clerk', at: [['side', 'heldenamt'], 56, 17], when: () => true },              // Amt für Heldentaten: Oberamtsrat Stempelmann
    { id: 'clerk2', who: 'clerk', at: [['side', 'heldenamt'], 56, 17], when: () => !!best.Amtsschimmel }, // ... nach dem Amtsschimmel
    { id: 'clerk3', who: 'clerk', at: [['side', 'heldenamt'], 56, 17], when: () => !!flag.story_clerk2 },  // ... erklärt den Laufzettel
    { id: 'clerk4', who: 'clerk', at: [['side', 'heldenamt'], 56, 17], when: () => !!best.Schreibtisch },  // ... nach dem Schreibtischtäter
    { id: 'cook', who: 'cook', at: [['side', 'kantine'], 16, 17], when: () => true },                // Kantine: Kantinenchefin Schöpfkelle (danach ihr Laden)
    { id: 'cookq', who: 'cook', at: [['side', 'kantine'], 16, 17], when: () => !!flag.story_cook },  // Auftrag: das Gulasch des Grafen
    { id: 'cook2', who: 'cook', at: [['side', 'kantine'], 16, 17], when: () => !!flag.pat_flip },    // ... nach der Fahrt durch die obere Wende
    { id: 'cookq2', who: 'cook', at: [['side', 'kantine'], 16, 17], when: () => questHas(QUESTS[3]) || !!flag.story_cookq2, give: 'kelle', take: QUESTS[3].items },
    { id: 'bell', who: 'bell', at: [['side', 'glockenstuhl'], 7, 19], when: () => true, gold: 1500 },   // Glockenstuhl: der Glöckner im Stollen (Schweigegeld)
    { id: 'guide', who: 'guide', at: [['side', 'klamm'], 74, 16], when: () => true, gold: 1500 },  // Tropfsteinklamm: der Bergführer im Stollen (Trostprämie)
    { id: 'clock', who: 'clock', at: [['side', 'zeiger'], 31, 11], when: () => true, gold: 1500 },  // Zeigerkammer: der Uhrmacher in seiner Werkstatt
    { id: 'clockq', who: 'clock', at: [['side', 'zeiger'], 31, 11], when: () => !!flag.story_clock },  // Auftrag: die verlorene Zeit
    { id: 'clockq2', who: 'clock', at: [['side', 'zeiger'], 31, 11], when: () => questHas(QUESTS[4]) || !!flag.story_clockq2, give: 'unruh', take: QUESTS[4].items },
    { id: 'wirtin', who: 'wirtin', at: [['side', 'umland_dorf'], 20, 10], when: () => true, heal: true },                 // Dorf Unkenbrunn: Wirtin Hulda Quappe (Gasthaus „Zur Fetten Unke“), heilt
    { id: 'buerger', who: 'buerger', at: [['side', 'umland_dorf'], 34, 10], when: () => true },                          // Bürgermeister Ysidor Unkel: die Unkenkrone ist weg (Auftrag)
    { id: 'buergerq2', who: 'buerger', at: [['side', 'umland_dorf'], 34, 10], when: () => questHas(QUESTS[5]) || !!flag.story_buergerq2, gold: 5000, take: QUESTS[5].items },
    { id: 'eulalia', who: 'eulalia', at: [['side', 'umland_dorf'], 51, 10], when: () => true },                          // Wetterhexe Eulalia Zunder vor ihrem Turm
    { id: 'eulalia2', who: 'eulalia', at: [['side', 'umland_dorf'], 51, 10], when: () => !!flag.story_buergerq2, give: 'book_donner' }, // ... nach der Krone: das Donnerwort
    // Das Schloss aus gestohlenen Träumen (js/traum.js): nach jedem Akt-Boss erwacht sein Schläfer in der Bosskammer und erzählt
    // seinen Traum; danach sitzt er am Traumfeuer der Eingangshalle (dort leise: nur ↑). Ritter Wachholder wacht dort seit 1591.
    { id: 'wake1', who: 'turm', at: [[0, -1], 86, 10], when: () => actDone(1), leave: true, wait: 50 },        // Große Halle: Türmerin Gisa
    { id: 'wake2', who: 'brunnen', at: [[1, -1], 78, 10], when: () => actDone(2), leave: true, wait: 50 },     // Gruft: Brunnenbauer Urs
    { id: 'wake3', who: 'bild', at: [[2, -1], 78, 10], when: () => actDone(3), leave: true, wait: 50 },        // Marmorgalerie: Bildhauerin Petra
    { id: 'wake4', who: 'bau', at: [['sun', -1], 28, 10], when: () => actDone(4), leave: true, wait: 50 },     // Dach: Baumeister Lux
    { id: 'wake5', who: 'garten', at: [['expo', -1], 28, 10], when: () => actDone(5), leave: true, wait: 50 }, // Menschenfalle: Gärtnerin Flora
    { id: 'wake1', who: 'turm', at: [[0, 1], 31, 17], when: () => fireAt(1), quiet: true },                    // ... und am Traumfeuer
    { id: 'wake2', who: 'brunnen', at: [[0, 1], 28, 17], when: () => fireAt(2), quiet: true },
    { id: 'wake3', who: 'bild', at: [[0, 1], 43, 17], when: () => fireAt(3), quiet: true },
    { id: 'wake4', who: 'bau', at: [[0, 1], 45, 17], when: () => fireAt(4), quiet: true },
    { id: 'wake5', who: 'garten', at: [[0, 1], 26, 17], when: () => fireAt(5), quiet: true },
    { id: 'wach', who: 'wach', at: [[0, 1], 33, 17], when: () => true, reach: 40 },                             // Ritter Wachholder am Traumfeuer
    { id: 'wach2', who: 'wach', at: [[0, 1], 33, 17], when: () => !!flag.story_wach && dreamers() >= 1, quiet: true },
    { id: 'wach3', who: 'wach', at: [[0, 1], 33, 17], when: () => !!flag.story_wach && dreamers() >= 3, quiet: true },
    { id: 'wach5', who: 'wach', at: [[0, 1], 33, 17], when: () => !!flag.story_wach && dreamers() >= 5, quiet: true },
    // erzählt einmal vom Schlafspiegel (js/laby.js): nach wach2, mit drei oder mehr Erwachten auch vorher; danach geht es mit wach3/wach5 weiter
    { id: 'wachlaby', who: 'wach', at: [[0, 1], 33, 17], when: () => !!flag.story_wach && dreamers() >= 1 && !flag.story_wachlaby && (!!flag.story_wach2 || dreamers() >= 3), quiet: true },
  ];
  const WHO = ['ally', 'lib', 'tent', 'pris', 'conc', 'gramo', 'speed', 'bones', 'chick', 'barber', 'carto', 'clerk', 'cook', 'bell', 'guide', 'clock', 'kuester', 'wirtin', 'buerger', 'eulalia', 'turm', 'brunnen', 'bild', 'bau', 'garten', 'wach'], VOICE = { ally: 'A', lib: 'L', tent: 'T', pris: 'P', conc: 'C', speed: 'S', bones: 'B', chick: 'W', barber: 'F', carto: 'M', clerk: 'O', cook: 'E', bell: 'N', guide: 'G', clock: 'U', kuester: 'R', wirtin: 'Q', buerger: 'Y', eulalia: 'Z', turm: '1', brunnen: '2', bild: '3', bau: '4', garten: '5', wach: '6' }; // K ist Kaspar vorbehalten (startTalk); Ziffern: die Schläfer und Wachholder
  const allyId = () => { const ids = HEROES.list.map(d => d.id), i = Math.max(0, ids.indexOf(Options.character)); return ids[(i + 1) % ids.length]; };
  const beatDone = (b) => b.lines === false || !!flag['story_' + b.id];
  function beatNow(who) { let b = null; for (const x of BEATS) if (x.who === who && x.when()) b = x; return b; }

  // Bibliothekar (1×, Mitte unten = Füße): Gelehrtenkappe, weißer Bart, Brille, violette Robe mit Goldsaum, aufgeschlagenes Buch
  function drawLibrarian(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_librarian' + (t % 170 < 12 ? 1 : 0), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur (npc_bl.py), blättert um
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) % 2, turn = t % 170 < 12;
    R(-5, -2, 4, 2, '#2c1c14'); R(1, -2, 4, 2, '#2c1c14'); // Schuhe
    for (let k = 0; k < 20; k++) { const hw = 7 - Math.floor(k / 6); R(-hw, -2 - k, hw * 2, 1, '#4c3478'); R(-hw, -2 - k, 2, 1, '#2c1c4c'); }
    R(-7, -3, 14, 1, '#d8a838'); R(0, -20, 1, 17, '#a07c28'); // Goldsaum
    R(-5, -23 + bob, 10, 2, '#4c3478'); R(-5, -23 + bob, 2, 2, '#2c1c4c'); // Schultern
    R(-3, -30 + bob, 7, 7, '#e8b088'); R(-3, -24 + bob, 7, 1, '#b87850'); // Gesicht
    R(-3, -32 + bob, 7, 2, '#6c1c2c'); R(-2, -33 + bob, 5, 1, '#6c1c2c'); R(-1, -33 + bob, 2, 1, '#a03040'); // Kappe
    R(-4, -30 + bob, 2, 5, '#e0e0e8'); R(4, -29 + bob, 1, 3, '#e0e0e8'); // Haar
    R(1, -28 + bob, 3, 2, '#f8e070'); R(2, -27 + bob, 1, 1, '#1c1020'); R(4, -27 + bob, 1, 2, '#b87850'); // Brille, Nase
    R(-2, -24 + bob, 6, 3, '#e0e0e8'); R(-1, -21 + bob, 5, 3, '#e0e0e8'); R(0, -18 + bob, 3, 3, '#c8c8d4'); R(1, -15 + bob, 1, 2, '#a0a0b0'); // Bart
    R(2, -18, 4, 4, '#3c2868'); R(6, -16, 2, 2, '#e8b088'); // Ärmel, Hand
    R(3, -14, 9, 2, '#7c2c1c'); R(3, -16, 9, 2, '#f4ecd4'); R(7, -16, 1, 2, '#c8bca0'); // Buch
    if (turn) R(8, -19, 3, 3, '#f4ecd4'); // Seite wird umgeblättert
    if ((t >> 3) % 6 === 0) R(9, -18, 1, 1, '#fce0a8'); // Funkeln über dem Buch
  }
  // Lila Tentakel (1×, Mitte unten = Füße): Holzeimer mit Meerwasser, daraus der Fangarm – wiegt sich, Saugnäpfe, ein Auge mit Schurkenbraue
  // Blender-Figur (tools/blender/tentakel_bl.py → pack_tentakel.py → img/tentakel3d.png): sechs Schwungphasen, i = ruhig, b = blinzelt, s = spricht
  const TENT_MAP = {"i0":[0,0,40,48],"i1":[41,0,40,48],"i2":[82,0,40,48],"i3":[123,0,40,48],"i4":[164,0,40,48],"i5":[205,0,40,48],"b0":[0,49,40,48],"b1":[41,49,40,48],"b2":[82,49,40,48],"b3":[123,49,40,48],"b4":[164,49,40,48],"b5":[205,49,40,48],"s0":[0,98,40,48],"s1":[41,98,40,48],"s2":[82,98,40,48],"s3":[123,98,40,48],"s4":[164,98,40,48],"s5":[205,98,40,48]};
  const TENT = (() => { let ok = false; const img = new Image(); img.onload = () => { ok = true; }; img.src = 'img/tentakel3d.png?v=' + (window.BUILD || ''); return { img, ok: () => ok }; })();
  function drawTentacle(ctx, cx, feet, t, flip) {
    if (TENT.ok()) {
      const pg = talk && talk.pages[talk.i], say = !!pg && pg.who === 'T' && talk.n < pg.len, k = Math.floor(t * 0.05 / (Math.PI * 2) * 6) % 6, r = TENT_MAP[(say && (t >> 3) & 1 ? 's' : t % 140 < 7 ? 'b' : 'i') + k];
      ctx.save(); ctx.translate(cx, feet); if (flip) ctx.scale(-1, 1); ctx.drawImage(TENT.img, r[0], r[1], r[2], r[3], -20, -48, 40, 48);
      if (t % 90 < 5) { ctx.fillStyle = '#a4e4fc'; ctx.fillRect(6, -16 - (t % 90), 1, 1); ctx.fillRect(-6, -15 - (t % 90), 1, 1); } // Tropfen spritzen
      ctx.restore(); return;
    }
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    for (let k = 0; k < 24; k++) { // Arm von unten nach oben: schmaler, schwingt oben weiter aus
      const y = -12 - k, hw = k < 16 ? 4 : k < 21 ? 3 : 2, sw = Math.round(Math.sin(t * 0.05 - k * 0.18) * k / 9);
      R(-hw + sw, y, hw * 2, 1, '#7c2c98'); R(-hw + sw, y, 1, 1, '#4e1666'); R(hw - 2 + sw, y, 1, 1, '#ac58c8');
      if (k % 4 === 1 && k < 20) R(hw - 1 + sw, y, 1, 1, '#f0bcd8'); // Saugnäpfe
    }
    const top = Math.round(Math.sin(t * 0.05 - 23 * 0.18) * 23 / 9);
    R(top - 2, -37, 4, 1, '#7c2c98'); R(top + 1, -38, 3, 2, '#7c2c98'); R(top + 3, -37, 1, 2, '#ac58c8'); // eingerollte Spitze
    const ex = Math.round(Math.sin(t * 0.05 - 17 * 0.18) * 17 / 9), blink = t % 140 < 6;
    R(ex - 2, -31, 5, blink ? 1 : 4, blink ? '#4e1666' : '#fcfcfc'); // Auge
    if (!blink) { R(ex + 1, -30, 2, 2, '#1c0418'); R(ex + 1, -30, 1, 1, '#fc6c9c'); }
    R(ex - 3, -33, 3, 1, '#16041e'); R(ex, -34, 3, 1, '#16041e'); // böse Braue
    R(ex - 1, -25, 4, 1, '#16041e'); R(ex - 1, -24, 1, 1, '#16041e'); // schiefer Mund
    R(-7, -13, 14, 2, '#5c3418'); R(-6, -13, 12, 1, '#3c7cbc'); // Eimerrand mit Wasser
    R(-6, -11, 12, 11, '#7c4c24'); R(-6, -11, 2, 11, '#4c2c14'); R(3, -11, 1, 11, '#9c6434'); // Holz
    R(-7, -9, 14, 1, '#8c8c9c'); R(-7, -3, 14, 1, '#8c8c9c'); // Eisenbänder
    if (t % 90 < 4) R(5, -15 - (t % 90), 1, 1, '#a4e4fc'); // ein Tropfen spritzt
  }
  // Der Portier (Hotel Krat): eine Holzpuppe im grünen Frack mit Monokel und Fliege. Er kann nicht lügen – also, er kann schon,
  // aber dann wächst seine Nase (nose: 0 … 9 px). Steht hinter dem Tresen (Blender-Modell davor).
  // Blender-Figur (tools/blender/portier_bl.py → pack_portier.py → img/portier3d.png): idle0/idle1, blink, gruss (lädt ein), sprich; Füße 20/48
  const PORT_MAP = {"idle0":[0,0,40,48],"idle1":[41,0,40,48],"blink":[82,0,40,48],"gruss":[123,0,40,48],"sprich":[164,0,40,48]};
  const PORT = (() => { let ok = false; const img = new Image(); img.onload = () => { ok = true; }; img.src = 'img/portier3d.png?v=' + (window.BUILD || ''); return { img, ok: () => ok }; })();
  function drawPortier(ctx, cx, feet, t, flip, nose) {
    const pg = talk && talk.pages[talk.i], say = !!pg && pg.who === 'C', u = t % 420;
    const pose = say ? ((t >> 3) & 1 ? 'sprich' : 'idle0') : u < 8 || (u > 200 && u < 206) ? 'blink' : u > 300 && u < 372 ? 'gruss' : (t >> 5) & 1 ? 'idle1' : 'idle0', r = PORT_MAP[pose], bob = pose === 'idle1' ? 1 : 0;
    ctx.save(); ctx.translate(cx, feet); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(PORT.img, r[0], r[1], r[2], r[3], -20, -48, 40, 48);
    const n = Math.round(nose), y = -28 - bob, x0 = 2; // Nase: rundes Holzstäbchen, wächst beim Lügen und treibt aus
    ctx.fillStyle = '#6c4420'; ctx.fillRect(x0, y + 2, 3 + n, 1); ctx.fillRect(x0 + 3 + n, y, 1, 2);
    ctx.fillStyle = '#d09858'; ctx.fillRect(x0, y, 3 + n, 2); ctx.fillStyle = '#f4d0a0'; ctx.fillRect(x0 + 1, y, 1 + n, 1);
    for (let k = 3; k < n; k += 3) { ctx.fillStyle = '#a87440'; ctx.fillRect(x0 + 1 + k, y + 1, 1, 1); } // Maserung
    if (n > 4) { ctx.fillStyle = '#3c8c34'; ctx.fillRect(x0 + 1 + n, y - 2, 1, 2); ctx.fillStyle = '#7cd060'; ctx.fillRect(x0 + 2 + n, y - 3, 2, 1); ctx.fillRect(x0 + n - 1, y - 3, 2, 1); } // Blättchen
    ctx.restore();
  }
  function drawConcierge(ctx, cx, feet, t, flip, nose = 0) {
    if (PORT.ok()) return drawPortier(ctx, cx, feet, t, flip, nose);
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, WD = '#d8a86c', WL = '#f0c890', JT = '#9c6c3c';
    R(-4, -2, 3, 2, '#1c1410'); R(1, -2, 3, 2, '#1c1410'); R(-3, -10, 2, 8, '#1c1c24'); R(1, -10, 2, 8, '#1c1c24'); // Schuhe, Hose
    R(-5, -21 + bob, 10, 12, '#1c4c34'); R(-5, -21 + bob, 2, 12, '#14382a'); R(4, -12 + bob, 2, 5, '#1c4c34'); R(-6, -12 + bob, 2, 5, '#1c4c34'); // Frack mit Schößen
    R(-1, -21 + bob, 3, 7, '#e8e4dc'); R(-2, -20 + bob, 5, 2, '#a81c28'); R(0, -16 + bob, 1, 1, '#f8b800'); R(0, -13 + bob, 1, 1, '#f8b800'); // Hemd, Fliege, Knöpfe
    R(-7, -20 + bob, 2, 8, '#1c4c34'); R(5, -20 + bob, 2, 6, '#1c4c34'); R(-7, -12 + bob, 2, 2, WD); R(6, -14 + bob, 3, 2, WD); // Arme, Holzhände (eine zeigt einladend)
    R(-1, -23 + bob, 3, 2, JT); // Hals mit Gelenk
    R(-4, -31 + bob, 8, 8, WD); R(-4, -31 + bob, 8, 1, WL); R(-4, -24 + bob, 8, 1, JT); // Kopf
    R(-4, -33 + bob, 8, 3, '#141414'); R(-5, -31 + bob, 2, 3, '#141414'); R(2, -33 + bob, 2, 1, '#3c3c4c'); // gemaltes, pomadiges Haar
    R(0, -28 + bob, 1, 2, '#140c08'); R(3, -28 + bob, 1, 2, '#140c08'); R(2, -29 + bob, 3, 3, '#c89020'); R(3, -28 + bob, 1, 1, '#fce0a8'); // Augen, Monokel
    R(-2, -26 + bob, 2, 1, '#e87070'); R(0, -25 + bob, 3, 1, '#7c3c20'); // Wange, Lächeln
    const n = Math.round(nose); R(4, -27 + bob, 2 + n, 2, WD); R(4, -27 + bob, 2 + n, 1, WL); if (n > 4) R(4 + n, -28 + bob, 1, 1, '#58a838'); // Nase (wächst beim Lügen; ab und zu treibt sie aus)
  }
  // ---- Easter-Egg-Figuren (je eine Szene, jederzeit ansprechbar) ----
  // Geist eines Speedrunners (Kaleidoskop): schwebt, flackert vor Ungeduld, Stirnband, Stoppuhr in der Hand (die Uhr ist nicht durchsichtig)
  function drawSpeedGhost(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.get('n_speed0')) { // Blender-Figur: schwebt, flackert vor Ungeduld; die Stoppuhr ist nicht durchsichtig
      const bob = Math.round(Math.sin(t * 0.08) * 2) - 4, dir = flip ? -1 : 1;
      ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 0.3) * Math.sin(t * 0.07);
      UHR3D.draw(ctx, 'n_speed' + ((t >> 2) & 1), cx, feet + bob, 20, 48, 0, flip); ctx.restore();
      UHR3D.draw(ctx, 'n_watch', cx + dir * 9 - 5, feet + bob - 25); return;
    }
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = Math.round(Math.sin(t * 0.08) * 2) - 4;
    ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 0.3) * Math.sin(t * 0.07);
    for (let k = 0; k < 8; k++) { const sw = Math.round(Math.sin(t * 0.2 + k) * 1.5); R(-4 + sw + (k >> 1), bob - 2 - k, Math.max(2, 8 - (8 - k)), 1, '#b8d4ff'); } // wehender Schweif
    R(-5, bob - 20, 10, 10, '#d8e8ff'); R(-5, bob - 20, 2, 10, '#a8c4f0');                       // Leib
    R(-4, bob - 28, 8, 8, '#e8f0ff'); R(-4, bob - 28, 8, 1, '#ffffff');                         // Kopf
    R(-4, bob - 26, 8, 2, '#e83c3c'); R(-6, bob - 26 + ((t >> 2) & 1), 2, 1, '#e83c3c'); R(-8, bob - 25, 2, 1, '#e83c3c'); // Stirnband, die Enden wehen
    R(0, bob - 23, 1, 2, '#24304c'); R(3, bob - 23, 1, 2, '#24304c'); R(1, bob - 21, 3, 1, '#24304c'); // Augen, verbissener Mund
    R(5, bob - 18, 3, 2, '#d8e8ff');                                                             // Arm
    ctx.restore();
    const tick = (t >> 3) & 1;
    R(7, bob - 21, 5, 5, '#c89020'); R(8, bob - 20, 3, 3, '#fcf0c8'); R(9, bob - 22, 1, 1, '#c89020'); R(9, bob - 20 + tick, 1, 2 - tick, '#1c1c24'); // Stoppuhr
  }
  // Knochen-Kalle, Betriebsrat der Skelette (Gruftgang): Schiebermütze, rote Armbinde, Protestschild auf dem Stiel
  function drawBones(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_kalle' + ((t >> 5) & 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py)
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 4) & 1, wave = Math.round(Math.sin(t * 0.1) * 1.5), BN = '#e8e4d0', BD = '#a8a490';
    R(-4, -2, 3, 2, BN); R(1, -2, 3, 2, BN); R(-3, -12, 1, 10, BN); R(2, -12, 1, 10, BN);     // Füße, Beine
    R(-4, -14, 8, 2, BD);                                                                     // Becken
    R(-1, -24, 2, 10, BN); for (let k = 0; k < 4; k++) R(-4, -23 + k * 2, 8, 1, BN);           // Wirbel, Rippen
    R(-5, -25 + bob, 10, 2, BN); R(-6, -24 + bob, 1, 9, BN); R(-7, -21 + bob, 3, 2, '#c82828'); // Schultern, Arm mit Armbinde
    R(-4, -32 + bob, 8, 7, BN); R(-3, -30 + bob, 2, 2, '#1c1c24'); R(1, -30 + bob, 2, 2, '#1c1c24'); R(-1, -28 + bob, 1, 1, '#1c1c24'); R(-2, -26 + bob, 5, 1, BD); // Schädel
    R(-5, -34 + bob, 10, 2, '#5c5c6c'); R(2, -33 + bob, 4, 1, '#5c5c6c'); R(-5, -34 + bob, 10, 1, '#7c7c8c'); // Schiebermütze
    R(5, -24 + bob, 1, 6, BN); R(6, -42 + wave, 1, 24, '#7c5c34');                           // Arm, Stiel
    R(1, -45 + wave, 13, 9, '#f4ecd4'); R(1, -45 + wave, 13, 1, '#c82828'); R(1, -37 + wave, 13, 1, '#c82828'); // Schild
    R(3, -43 + wave, 9, 1, '#c82828'); R(3, -41 + wave, 6, 1, '#c82828'); R(10, -41 + wave, 2, 1, '#c82828'); R(3, -39 + wave, 8, 1, '#c82828'); // „Schrift“
  }
  // Wandhuhn (Fundbüro): sitzt auf einer Fundkiste, Fundzettel Nr. 13 am Bein, pickt ab und zu, blinzelt
  function drawChicken(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_chicken' + (t % 120 < 10 ? 1 : 0), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur, pickt ab und zu
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const peck = t % 120 < 10 ? 2 : 0, blink = t % 90 < 5;
    R(-8, -10, 16, 10, '#7c5428'); R(-8, -10, 16, 1, '#a07040'); R(-8, -5, 16, 1, '#5c3c1c'); R(-1, -10, 2, 10, '#5c3c1c'); // Kiste
    R(-5, -18, 10, 8, '#f4f0e4'); R(-5, -12, 10, 2, '#d8d0bc'); R(-3, -16, 4, 3, '#e8e0cc');     // Leib, Flügel
    R(-8, -21, 3, 5, '#f4f0e4'); R(-9, -22, 2, 2, '#e8e0cc');                                     // Schwanzfedern
    R(3, -24 + peck, 5, 7, '#f4f0e4'); R(4, -26 + peck, 2, 2, '#d82828'); R(6, -25 + peck, 1, 1, '#d82828'); // Kopf, Kamm
    R(8, -22 + peck, 2, 1, '#f8b800'); R(7, -20 + peck, 1, 2, '#d82828');                         // Schnabel, Kehllappen
    R(6, -23 + peck, 1, 1, blink ? '#d8d0bc' : '#1c1c24');                                        // Auge
    R(1, -10, 1, 1, '#f8b800'); R(2, -9, 5, 4, '#fcf4c8'); R(3, -8, 3, 1, '#8c7c5c'); R(3, -6, 2, 1, '#8c7c5c'); // Fuß, Fundzettel
  }
  // Friseur Anatol (Lichterpassage): hager, gestreiftes Hemd, Schürze, gezwirbelter Schnurrbart, klappernde Schere, Pflaster an jedem Finger
  function drawBarber(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_anatol' + ((t >> 5) & 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py)
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, snip = (t >> 3) % 4 < 2, SK = '#e8b088';
    R(-4, -2, 3, 2, '#1c1410'); R(1, -2, 3, 2, '#1c1410'); R(-3, -12, 2, 10, '#2c2c3c'); R(1, -12, 2, 10, '#2c2c3c'); // Schuhe, Hose
    for (let k = 0; k < 10; k++) R(-4, -22 + k + bob, 8, 1, k % 2 ? '#f4f0e8' : '#c83c3c');       // gestreiftes Hemd
    R(-3, -18 + bob, 6, 9, '#e8e8f0'); R(-3, -18 + bob, 6, 1, '#b8b8c8');                           // Schürze
    R(-6, -21 + bob, 2, 7, '#c83c3c'); R(4, -21 + bob, 2, 5, '#c83c3c');                             // Arme
    R(-6, -14 + bob, 2, 2, SK); R(-6, -14 + bob, 2, 1, '#f4ecd4'); R(5, -16 + bob, 2, 2, SK); R(5, -16 + bob, 1, 1, '#f4ecd4'); // Hände mit Pflastern
    R(7, -18 + bob, 4, 1, '#c8ccd8'); R(7, -16 + bob, 4, 1, snip ? '#c8ccd8' : '#9ca0b0'); if (!snip) R(10, -17 + bob, 1, 1, '#c8ccd8'); // Schere
    R(-1, -24 + bob, 3, 2, SK); R(-3, -31 + bob, 7, 7, SK); R(-3, -33 + bob, 7, 3, '#2c1c14'); R(-4, -32 + bob, 1, 3, '#2c1c14'); // Hals, Kopf, Pomade
    R(1, -29 + bob, 1, 1, '#1c1020'); R(3, -29 + bob, 1, 1, '#1c1020');                              // Augen (zugekniffen – nie hinsehen)
    R(-1, -26 + bob, 6, 1, '#2c1c14'); R(-2, -27 + bob, 1, 1, '#2c1c14'); R(5, -27 + bob, 1, 1, '#2c1c14'); // gezwirbelter Schnurrbart
    R(-4, -30 + bob, 1, 3, '#f4c8a0'); R(-5, -30 + bob, 1, 1, '#f8b800');                            // Kamm hinterm Ohr
  }
  // Der Kartograf (Pendelhalle, oben): alter Mann mit Kneifer und zerzaustem Haar, Kartenrollen unterm Arm, der Federkiel kritzelt, die Karte schleift am Boden
  function drawCarto(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_carto' + ((t >> 5) & 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py)
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, scr = (t >> 2) & 1;
    R(-15, -2, 12, 2, '#e8dcb8'); R(-15, -2, 12, 1, '#c8b890'); R(-12, -1, 3, 1, '#7c5c34'); R(-7, -1, 2, 1, '#2c6c9c'); // Karte am Boden
    R(-3, -2, 3, 2, '#2c1c14'); R(1, -2, 3, 2, '#2c1c14');                                          // Schuhe
    R(-4, -20 + bob, 9, 18, '#5c4c2c'); R(-4, -20 + bob, 2, 18, '#3c3018'); R(-4, -3, 9, 1, '#3c3018'); // Mantel
    R(-7, -19 + bob, 4, 3, '#e8dcb8'); R(-8, -17 + bob, 4, 3, '#d8c8a0'); R(-6, -20 + bob, 1, 6, '#c8b890'); // Kartenrollen
    R(4, -18 + bob, 3, 2, '#5c4c2c'); R(6, -18 + bob, 2, 2, '#e8b088'); R(7, -23 + bob, 1, 5, '#f4f4fc'); R(7, -24 + bob + scr, 1, 1, '#1c1c24'); // Arm, Federkiel
    R(-3, -28 + bob, 7, 8, '#e8b088'); R(-3, -21 + bob, 7, 1, '#c88860');                             // Kopf
    R(-4, -30 + bob, 9, 2, '#e8e8f0'); R(-4, -28 + bob, 2, 4, '#e8e8f0'); R(4, -31 + bob, 2, 2, '#e8e8f0'); // zerzaustes Haar
    R(0, -26 + bob, 2, 2, '#c89020'); R(3, -26 + bob, 2, 2, '#c89020'); R(2, -26 + bob, 1, 1, '#c89020'); // Kneifer
    R(0, -25 + bob, 1, 1, '#1c1c24'); R(3, -25 + bob, 1, 1, '#1c1c24'); R(1, -22 + bob, 4, 1, '#e8e8f0'); // Augen, Bart
  }
  // Oberamtsrat Stempelmann (Amt für Heldentaten): blasser Beamter mit grünem Augenschirm, runder Brille, Ärmelschonern und Weste,
  // am Stehpult – der Stempel saust im Takt auf das Kissen
  function drawClerk(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_clerk' + ((t >> 3) % 6 < 3 ? 0 : 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur, der Stempel saust aufs Kissen
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, st = (t >> 3) % 6, up = st < 3 ? st : 6 - st, SK = '#e0d8c8';
    R(-3, -2, 3, 2, '#1c1418'); R(1, -2, 3, 2, '#1c1418'); R(-3, -12, 2, 10, '#3c3c48'); R(1, -12, 2, 10, '#3c3c48'); // Schuhe, Hose
    R(-4, -22 + bob, 8, 11, '#f0ece0'); R(-3, -22 + bob, 6, 10, '#5c5c6c'); R(-1, -22 + bob, 2, 8, '#f0ece0'); R(0, -21 + bob, 1, 6, '#8c1c2c'); // Hemd, Weste, Krawatte
    R(-6, -21 + bob, 2, 8, '#f0ece0'); R(-6, -16 + bob, 2, 4, '#1c1c24'); R(-6, -13 + bob, 2, 2, SK);   // linker Arm mit Ärmelschoner
    R(4, -21 + bob, 2, 5, '#f0ece0'); R(5, -18 + bob - up, 4, 2, '#1c1c24'); R(8, -19 + bob - up, 2, 2, SK); // rechter Arm hebt den Stempel
    R(9, -24 + bob - up, 3, 4, '#74482c'); R(8, -20 + bob - up, 5, 2, '#b81e2a'); R(9, -25 + bob - up, 3, 1, '#9c643a'); // Stempel
    R(7, -12, 8, 1, '#5c3c24'); R(7, -11, 8, 11, '#4c3020'); R(8, -13, 6, 1, '#2c4c8c');               // Stehpult mit Stempelkissen
    R(-1, -24 + bob, 3, 2, SK); R(-3, -31 + bob, 7, 7, SK); R(-3, -32 + bob, 7, 2, '#c8c4b8');        // Hals, Kopf, schütteres Haar
    R(-4, -33 + bob, 9, 2, '#2c7c4c'); R(1, -32 + bob, 5, 1, '#58b878');                              // grüner Augenschirm
    R(0, -29 + bob, 2, 2, '#c8c8d8'); R(3, -29 + bob, 2, 2, '#c8c8d8'); R(2, -29 + bob, 1, 1, '#c8c8d8'); R(1, -28 + bob, 1, 1, '#1c1c24'); R(4, -28 + bob, 1, 1, '#1c1c24'); // Brille, Augen
    R(1, -26 + bob, 4, 1, '#a89c8c');                                                                  // Mund
  }
  // Kantinenchefin Schöpfkelle: weiße Kochjacke, Haube, Schürze, rote Wangen; rührt mit der Kelle im Topf
  // der Uhrmacher (Zeigerkammer): Lupenbrille mit einem dicken Glas, Lederschürze, Taschenuhr an der Kette, Schraubenzieher
  function drawClockmaker(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_clock' + ((t >> 5) & 1), cx, feet, 14, 44, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py), zwei Atemphasen
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, sw = Math.round(Math.sin(t * 0.08) * 2);
    R(-5, -2, 4, 2, '#2c1c10'); R(1, -2, 4, 2, '#2c1c10');                                    // Schuhe
    R(-4, -10, 3, 8, '#3c3c4c'); R(1, -10, 3, 8, '#3c3c4c');                                  // Hose
    R(-6, -22, 12, 12, '#6c4c8c'); R(-6, -22, 2, 12, '#5c3c7c');                              // Weste
    R(-5, -20, 10, 12, '#8c5c2c'); R(-5, -20, 10, 1, '#a87444');                              // Lederschürze
    R(4, -16, 1, 4, '#c89020'); R(3 + sw, -12, 3, 3, '#f8d878'); R(4 + sw, -11, 1, 1, '#3c2c1c'); // Taschenuhr an der Kette (pendelt)
    R(-4, -30 + bob, 8, 8, '#d0905c'); R(-4, -31 + bob, 8, 2, '#8c8c9c'); R(-5, -29 + bob, 1, 3, '#8c8c9c'); R(4, -29 + bob, 1, 3, '#8c8c9c'); // Kopf, graues Haar (Glatze mit Kranz)
    R(-5, -27 + bob, 4, 4, '#1c1c24'); R(-4, -26 + bob, 2, 2, '#7cdcfc'); R(1, -26 + bob, 2, 2, '#1c1c24'); // Lupe vorm Auge, anderes Auge
    R(-3, -24 + bob, 6, 1, '#a8a8b8'); R(-3, -23 + bob, 1, 1, '#a8a8b8'); R(2, -23 + bob, 1, 1, '#a8a8b8'); // Schnurrbart (Zwirbel)
    R(6, -18, 1, 6, '#c8c8d8'); R(6, -20, 1, 2, '#a83c2c');                                   // Schraubenzieher
  }
  // der Bergführer (Tropfsteinklamm): Skelett mit Bergsteigerhut samt Feder, Kniebundhose, Seil über der Schulter, Pickel
  function drawMountainGuide(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_guide' + ((t >> 5) & 1), cx, feet, 14, 44, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py), zwei Atemphasen
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const BN = '#e8e4d0', BD = '#a8a490', bob = (t >> 5) & 1, wave = Math.round(Math.sin(t * 0.06) * 1);
    R(-5, -3, 4, 3, '#4c3420'); R(1, -3, 4, 3, '#4c3420');                                    // Bergschuhe
    R(-4, -10, 3, 7, '#c8a868'); R(1, -10, 3, 7, '#c8a868'); R(-4, -6, 3, 1, '#a83c2c'); R(1, -6, 3, 1, '#a83c2c'); // Strümpfe mit roter Borte
    R(-5, -16, 10, 6, '#5c4428'); R(-5, -16, 10, 1, '#7c5c34');                               // Kniebundhose
    R(-1, -25, 2, 9, BN); for (let k = 0; k < 4; k++) R(-4, -24 + k * 2, 8, 1, BN);           // Rippen
    R(-5, -24, 2, 9, '#a87c40'); R(3, -24, 2, 9, '#a87c40'); R(-5, -17, 10, 1, '#a87c40');    // Hosenträger
    R(-7, -23 + bob, 3, 8, '#c8a868'); R(-8, -21 + bob, 5, 4, '#c8a868'); R(-7, -20 + bob, 3, 2, '#a87c40'); // Seil über der Schulter
    R(-4, -32 + bob, 8, 7, BN); R(-3, -30 + bob, 2, 2, '#1c1c24'); R(1, -30 + bob, 2, 2, '#1c1c24'); R(-2, -26 + bob, 5, 1, BD); // Schädel
    R(-6, -34 + bob, 12, 2, '#3c5c34'); R(-4, -38 + bob, 8, 4, '#3c5c34'); R(-4, -35 + bob, 8, 1, '#a83c2c'); // Hut mit Band
    R(4, -42 + bob + wave, 1, 6, '#fcfcfc'); R(5, -43 + bob + wave, 1, 3, '#d8d8d8');         // Feder
    R(6, -24, 1, 22, '#7c5c34'); R(4, -26, 6, 2, '#7c7c8c'); R(9, -25, 2, 1, '#5c5c6c');      // Pickel
  }
  // der Glöckner (Glockenstuhl): gebückt, Kutte mit Strick, Glatze mit Haarkranz, dicke Wattebäusche in den Ohren, Glockenseil in der Hand
  function drawBellRinger(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_bell' + ((t >> 5) & 1), cx, feet, 14, 44, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py), zwei Atemphasen
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, sh = t % 160 < 12 ? 1 : 0; // ab und zu ein „Psst“-Zucken
    R(-6, -2, 5, 2, '#3c2c1c'); R(1, -2, 5, 2, '#3c2c1c');                                    // Sandalen
    R(-6, -20, 12, 18, '#5c4c34'); R(-6, -20, 2, 18, '#4c3c28'); R(3, -18, 3, 16, '#6c5c40');   // Kutte
    R(-6, -12, 12, 1, '#c8a868'); R(4, -12, 1, 6, '#c8a868'); R(4, -6, 2, 1, '#c8a868');       // Strick
    R(-7, -24 + bob, 10, 6, '#5c4c34');                                                       // Buckel, Schultern
    R(-5, -31 + bob, 9, 8, '#e8c098'); R(-5, -31 + bob, 9, 2, '#fce0b8');                      // Kopf (Glatze glänzt)
    R(-6, -27 + bob, 2, 3, '#a8a8b0'); R(4, -27 + bob, 1, 3, '#a8a8b0');                       // Haarkranz
    R(-7, -26 + bob, 2, 2, '#fcfcfc'); R(5, -26 + bob, 2, 2, '#fcfcfc');                       // Ohrstöpsel aus Watte
    R(0, -27 + bob, 1, 1, '#1c1c24'); R(2, -27 + bob, 1, 1, '#1c1c24'); R(0, -24 + bob, 3, 1, '#a86858'); // Augen, Mund
    R(-2 - sh, -25 + bob, 1, 3, '#e8c098');                                                   // Finger vor den Lippen
    R(6, -40, 1, 22, '#c8a868'); R(5, -19, 3, 3, '#a87c40');                                  // Glockenseil mit Griff
  }
  function drawCook(ctx, cx, feet, t, flip) {
    if (typeof UHR3D !== 'undefined' && UHR3D.draw(ctx, 'n_cook' + ((t >> 5) & 1), cx, feet, 20, 48, 0, flip)) return; // Blender-Figur (tools/blender/npc_bl.py)
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(flip ? cx - x - w : cx + x, feet + y, w, h); };
    const bob = (t >> 5) & 1, st = (t >> 3) % 8, SK = '#f0c0a0', sw = [0, 1, 2, 1, 0, -1, -2, -1][st];
    R(-4, -2, 3, 2, '#e8e8e8'); R(1, -2, 3, 2, '#e8e8e8'); R(-4, -10, 3, 8, '#3c3c58'); R(1, -10, 3, 8, '#3c3c58');                 // Clogs, Beine
    R(-6, -24 + bob, 12, 15, '#f4f0e8'); R(-5, -22 + bob, 10, 13, '#5c7cc8'); R(-5, -22 + bob, 10, 1, '#f4f0e8');                  // Kochjacke, blaue Schürze
    R(-1, -21 + bob, 1, 1, '#c8c8d8'); R(-1, -18 + bob, 1, 1, '#c8c8d8');                                                          // Knöpfe
    R(-8, -22 + bob, 2, 8, '#f4f0e8'); R(-8, -14 + bob, 2, 2, SK);                                                                // linker Arm
    R(6, -22 + bob, 2, 5, '#f4f0e8'); R(7 + sw, -17 + bob, 2, 2, SK); R(8 + sw, -27 + bob, 1, 11, '#a8a8b8'); R(7 + sw, -17 + bob, 3, 2, '#c8c8d8'); // Kelle
    R(6, -12, 10, 8, '#8c8c9c'); R(6, -12, 10, 1, '#c8c8d8'); R(7, -13, 8, 1, '#a86c2c'); R(5, -10, 1, 2, '#5c5c6c'); R(16, -10, 1, 2, '#5c5c6c'); // Topf mit Suppe
    if ((t >> 4) % 3 === 0) { R(9, -16 - ((t >> 2) & 3), 1, 2, '#c8c4d4'); R(12, -15 - ((t >> 3) & 3), 1, 2, '#c8c4d4'); }           // Dampf
    R(-4, -33 + bob, 8, 8, SK); R(-3, -27 + bob, 1, 1, '#e87c7c'); R(3, -27 + bob, 1, 1, '#e87c7c');                               // Kopf, rote Wangen
    R(-5, -38 + bob, 10, 6, '#fcfcfc'); R(-4, -40 + bob, 8, 2, '#fcfcfc'); R(-5, -33 + bob, 10, 1, '#d8d8d8');                     // Haube
    R(0, -30 + bob, 1, 1, '#1c1c24'); R(3, -30 + bob, 1, 1, '#1c1c24'); R(0, -28 + bob, 3, 1, '#a84848');                         // Augen, Lächeln
  }
  const EGG = { speed: drawSpeedGhost, bones: drawBones, chick: drawChicken, barber: drawBarber, carto: drawCarto, clerk: drawClerk, cook: drawCook, bell: drawBellRinger, guide: drawMountainGuide, clock: drawClockmaker, kuester: drawKuester, wirtin: drawWirtin, buerger: drawBuerger, eulalia: drawEulalia }; // Figur je Sprecher
  const EGG_OF = { S: 'speed', B: 'bones', W: 'chick', F: 'barber', M: 'carto', O: 'clerk', E: 'cook', N: 'bell', G: 'guide', U: 'clock', R: 'kuester', Q: 'wirtin', Y: 'buerger', Z: 'eulalia', 1: 'turm', 2: 'brunnen', 3: 'bild', 4: 'bau', 5: 'garten', 6: 'wach' };
  if (typeof Traum !== 'undefined') Object.assign(EGG, Traum.FIG); // Schläfer und Wachholder (Blender, img/traum3d.png)
  const noseOf = (npc) => { if (!talk || talk.npc !== npc) return 0; const pg = talk.pages[talk.i]; return pg && pg.lie ? Math.min(9, (Game.t - (talk.lieAt || 0)) * 0.35) : 0; };
  // Kammern im Hotel: Sternlampe (Speichern) und Aufzug (Schnellreise) statt Steinnische – Blender-Modelle
  function drawHotelChamber(ch, ctx) {
    const c = ch.c, cx = Math.round((c.x + 1) * T - W.cam.x), feet = Math.round((c.y + 1) * T - W.cam.y), t = ch.t;
    if (c.kind === 'save') {
      if (!k3at(ctx, 'starlamp', cx, feet)) return false;
      const sy = feet - 37, r = 14 + Math.sin(t * 0.06) * 2 + ch.pulse / 3, g = ctx.createRadialGradient(cx, sy, 0, cx, sy, r);
      g.addColorStop(0, 'rgba(255,214,120,0.28)'); g.addColorStop(1, 'rgba(120,150,255,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(cx - r, sy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over';
      if ((t >> 3) % 5 === 0) { ctx.fillStyle = '#fcfcfc'; ctx.fillRect(cx + 3, sy - 4, 1, 1); } // Funkeln
      return true;
    }
    if (!k3at(ctx, 'lift', cx, feet)) return false;
    const on = warp[c.key], dy = feet - 42, a = Math.PI + (on ? 0.5 + 0.5 * Math.sin(t * 0.02) : 0.15) * Math.PI; // Stockwerkanzeiger: der Zeiger wandert
    ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx + 0.5, dy + 0.5); ctx.lineTo(cx + 0.5 + Math.cos(a) * 4, dy + 0.5 + Math.sin(a) * 4); ctx.stroke();
    if (on) { ctx.globalAlpha = 0.08 + 0.03 * Math.sin(t * 0.05); ctx.fillStyle = '#fcc860'; ctx.fillRect(cx - 12, feet - 38, 24, 37); ctx.globalAlpha = 1; } // Licht in der Kabine
    const p = W.player;
    if (on && Math.abs(p.cx - (c.x + 1) * T) < 14 && Math.abs(p.feet - (c.y + 1) * T) < 8) Font.draw(ctx, '↑', cx - 2, feet - 62 + Math.round(Math.sin(t * 0.12) * 2), '#fcfcfc', { shadow: '#000' });
    return true;
  }
  // Hoteltür (Burghof und Lobby): Flügeltür aus Mahagoni mit Glasoberlicht und Messinggriffen, darüber das Schild
  // Mauerblock hinter einer Tür: aus den Kacheln des Raums, 3D wie die Levelblöcke, mit Schatten am Boden (siehe CastleDoor.draw)
  function doorBlock(ctx, cx, bot, pw, ph) {
    const room = W.room, px0 = cx - pw * 8;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, bot, pw * 8 + 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    const pc = Tiles.drawPortal(ctx, room, px0, bot - ph * 16, pw, ph, room.wrap || room.theme === 'glass' || room.mtower);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(px0, bot - ph * 16, pw * 16, ph * 16);
    return pc;
  }
  function drawHotelDoor(d, ctx, edge) { // edge: Randausgang (ohne ↑)
    const x = Math.round(d.x - W.cam.x), y = Math.round(d.y - W.cam.y), cx = x + 16, bot = y + d.h, t = d.t, outside = W.room.theme !== 'hotel';
    doorBlock(ctx, cx, bot, outside ? 5 : 3, outside ? 5 : 4); // im Burghof eine Hotelfassade, in der Lobby ein Mauerblock
    if (outside) { // Fassade: zwei warm erleuchtete Fenster mit Vorhängen, Vordach mit Laternen
      for (const sx of [-30, 30]) {
        const wx = cx + sx - 6, wy = y + 6;
        ctx.fillStyle = '#2c1206'; ctx.fillRect(wx - 1, wy - 1, 14, 22); ctx.fillStyle = '#c89020'; ctx.fillRect(wx - 1, wy - 1, 14, 1);
        ctx.fillStyle = '#e8a848'; ctx.fillRect(wx, wy, 12, 20); ctx.globalAlpha = 0.25 + 0.08 * Math.sin(t * 0.05 + sx); ctx.fillStyle = '#fff0b8'; ctx.fillRect(wx + 2, wy + 2, 8, 16); ctx.globalAlpha = 1;
        ctx.fillStyle = '#8c1c24'; ctx.fillRect(wx, wy, 3, 20); ctx.fillRect(wx + 9, wy, 3, 20); ctx.fillStyle = '#5c2c10'; ctx.fillRect(wx + 5, wy, 2, 20); ctx.fillRect(wx, wy + 9, 12, 1);
        ctx.fillStyle = '#d8c8b0'; ctx.fillRect(wx - 2, wy + 20, 16, 2); // Fensterbank
      }
      ctx.fillStyle = '#1c1410'; ctx.fillRect(cx - 20, y + 1, 40, 3); ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 20, y + 1, 40, 1); // Vordach
      for (const sx of [-18, 17]) { const f = ((t >> 3) + (sx > 0 ? 1 : 0)) & 1; ctx.fillStyle = '#3c3428'; ctx.fillRect(cx + sx, y + 4, 2, 3); ctx.fillStyle = f ? '#fce0a8' : '#f8c060'; ctx.fillRect(cx + sx - 1, y + 7, 4, 4); }
    }
    ctx.fillStyle = '#2c1206'; ctx.fillRect(cx - 15, y + 4, 30, bot - y - 4); ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 15, y + 4, 30, 1); ctx.fillRect(cx - 15, y + 4, 1, bot - y - 4); ctx.fillRect(cx + 14, y + 4, 1, bot - y - 4); // Rahmen
    arch(ctx, cx, y + 6, 12, y + 18, '#5c2c10'); arch(ctx, cx, y + 7, 11, y + 18, '#e8a848'); // Oberlicht, innen warm
    ctx.fillStyle = '#5c2c10'; ctx.fillRect(cx, y + 7, 1, 11); ctx.fillRect(cx - 11, y + 13, 22, 1);
    for (const s of [-1, 1]) { // Türflügel mit Glasfeld und Griff
      const fx = s < 0 ? cx - 12 : cx + 1;
      ctx.fillStyle = '#5c2810'; ctx.fillRect(fx, y + 19, 11, bot - y - 19); ctx.fillStyle = '#7c3c18'; ctx.fillRect(fx, y + 19, 11, 1);
      ctx.fillStyle = '#c87830'; ctx.fillRect(fx + 2, y + 21, 7, 9); ctx.fillStyle = '#e8a848'; ctx.fillRect(fx + 2, y + 21, 7, 1);
      ctx.fillStyle = '#3c1c08'; ctx.fillRect(fx + 2, y + 33, 7, 7); ctx.fillStyle = '#f8b800'; ctx.fillRect(s < 0 ? fx + 9 : fx + 1, y + 30, 1, 3);
    }
    ctx.globalAlpha = 0.2 + 0.05 * Math.sin(t * 0.07); ctx.fillStyle = '#fcc860'; ctx.fillRect(cx - 10, y + 21, 20, 9); ctx.globalAlpha = 1;
    if (outside) { // Schild mit Sternen über der Tür
      const s = tr('hotelSign'), w = Font.width(s) + 8;
      ctx.fillStyle = '#14100c'; ctx.fillRect(cx - w / 2, y - 12, w, 11); ctx.fillStyle = '#c89020'; ctx.fillRect(cx - w / 2, y - 12, w, 1); ctx.fillRect(cx - w / 2, y - 2, w, 1);
      Font.draw(ctx, s, cx, y - 10, (t >> 5) % 8 ? '#fce0a8' : '#f8b800', { align: 'center' });
    }
    const p = W.player;
    if (!edge && Math.abs(p.cx - d.cx) < 14 && Math.abs(p.feet - (d.y + d.h)) < 8) Font.draw(ctx, '↑', cx - 2, y - (outside ? 24 : 12) + Math.round(Math.sin(t * 0.12) * 2), '#fcfcfc', { shadow: '#000' });
  }
  class CastleNPC extends Ent {
    constructor(b) { super(b.at[1] * T, (b.at[2] + 1) * T - 30, 16, 30); this.kind = 'prop'; this.b = b; this.face = -1; this.go = 0; this.walk = 0; this.rise = 0; }
    fade() { return this.rise > 0 ? 1 - this.rise / 70 : this.go ? clamp(1 - this.t / 40, 0, 1) : 1; } // Schläfer: blendet ein bzw. löst sich in Traumlicht auf
    update() {
      this.t++;
      if (this.rise > 0) { this.rise--; if (this.rise % 4 === 0) W.spawn(new Particle(this.cx + rnd(-8, 8), this.y + this.h - rnd(0, 40), rnd(-0.2, 0.2), rnd(-0.9, -0.2), this.rise % 8 ? Traum.COL[this.b.who] : '#fcfcfc', 36, 1, 0)); }
      if (this.go && isDreamer(this.b.who)) { // geht ans Traumfeuer: löst sich in Traumlicht auf
        if (this.t % 3 === 0) W.spawn(new Particle(this.cx + rnd(-8, 8), this.y + this.h - rnd(0, 44), rnd(-0.3, 0.3), rnd(-1.3, -0.4), this.t % 2 ? Traum.COL[this.b.who] : '#fcfcfc', 40, 1, 0));
        if (this.t > 44) this.dead = true; return;
      }
      if (this.go) { this.x += 1.6 * this.go; this.walk++; if (this.t > 36) this.dead = true; return; } // geht davon und verschwindet in den Schatten
      const p = W.player; if (p && this.b.who !== 'gramo') this.face = p.cx < this.cx ? -1 : 1;
      if (this.b.who === 'gramo' && Audio8.current !== 'hotel' && RECORDS.includes(Audio8.current) && this.t % 24 === 0) { // Noten steigen aus dem Trichter
        const h = k3pt('gramo', 0, this.cx, this.y + this.h); W.spawn(new Particle(h.x + rnd(-2, 2), h.y, rnd(-0.3, 0.3), -0.5, this.t % 48 ? '#f8b800' : '#fce0a8', 60, 2, 0));
      }
      const b = beatNow(this.b.who); // neue Szene am selben Platz (z. B. Relikt im selben Raum gefunden): gleich übernehmen
      if (b && b !== this.b && same(ref(b.at[0]), W.stage, W.roomIdx) && b.at[1] === this.b.at[1] && b.at[2] === this.b.at[2]) this.b = b;
    }
    lightUp(L, cx, cy) {
      if (W.boss && W.boss.shoo && W.arenaOn) return;
      if (this.b.who === 'conc') { const l = k3pt('desk', 1, this.cx, this.y + this.h); L.push({ x: l.x - cx, y: l.y - cy, r: 36, c: [140, 252, 160], a: 0.2 }); } // grüne Tresenlampe
      if (hasTraum() && Traum.COL[this.b.who]) { const v = parseInt(Traum.COL[this.b.who].slice(1), 16); L.push({ x: this.cx - cx, y: this.y - cy + 4, r: 34 + Math.sin(this.t * 0.05) * 2, c: [v >> 16, (v >> 8) & 255, v & 255], a: 0.2 * this.fade() }); return; } // Schläfer: Schein in der Farbe ihres Traums
      const hd = ['conc', 'wirtin', 'buerger', 'eulalia', 'kuester', 'bell', 'guide', 'clock', 'bones', 'barber', 'carto', 'cook', 'lib', 'pris', 'speed', 'clerk', 'chick', 'tent'].includes(this.b.who); // Blender-Figuren sind schon beleuchtet: nur ein schwacher, warmer Schein (sonst überstrahlen Glatzen und Schädel)
      L.push({ x: this.cx - cx, y: this.y - cy + (hd ? 18 : 10), r: 30 + Math.sin(this.t * 0.05) * 2, c: this.b.who === 'tent' ? [170, 110, 230] : hd ? [252, 210, 160] : this.b.who === 'gramo' ? [252, 200, 130] : [190, 200, 255], a: hd ? 0.14 : 0.4 });
    }
    draw(ctx) {
      const cam = W.cam, feet = this.y + this.h;
      if (W.boss && W.boss.shoo && W.arenaOn) return; // verkriecht sich während des Kampfs (z. B. Zimmer 13)
      if (this.b.who === 'lib') drawLibrarian(ctx, Math.round(this.cx - cam.x), Math.round(feet - cam.y), this.t, this.face < 0);
      else if (this.b.who === 'tent') drawTentacle(ctx, Math.round(this.cx - cam.x), Math.round(feet - cam.y), this.t, this.face < 0);
      else if (this.b.who === 'pris') drawPrisoner(ctx, Math.round(this.cx - cam.x), Math.round(feet - cam.y), this.t, this.face < 0);
      else if (this.b.who === 'conc') { // hinter dem Tresen (etwas erhöht), der Tresen davor
        drawConcierge(ctx, Math.round(this.cx - cam.x), Math.round(feet - cam.y) - 4, this.t, this.face < 0, noseOf(this));
        k3draw(ctx, 'desk', this.cx, feet);
      } else if (this.b.who === 'gramo') k3draw(ctx, 'gramo', this.cx, feet);
      else if (EGG[this.b.who]) { const f = this.fade(); if (f < 1) ctx.globalAlpha = f; EGG[this.b.who](ctx, Math.round(this.cx - cam.x), Math.round(feet - cam.y), this.t, this.face < 0); ctx.globalAlpha = 1; }
      else {
        const H = HEROES.get(allyId()), spr = this.go ? H.walk[Math.floor(this.walk / 5) % 8] : H.idle[Math.floor(this.t / 40) % 2];
        if (this.go) ctx.globalAlpha = clamp(1 - (this.t - 10) / 26, 0, 1);
        Sprites.draw(ctx, spr, this.cx - 8 - (spr.mx || 0) - cam.x, Math.round(feet - spr.h - cam.y), this.go ? this.go < 0 : this.face < 0);
        ctx.globalAlpha = 1;
      }
      if (this.go || this.rise > 0 || (talk && talk.npc === this)) return;
      const p = W.player, bx = Math.round(this.cx - cam.x) - 2, by = Math.round(this.y - cam.y) - (this.b.who === 'tent' ? 25 : hasTraum() && Traum.COL[this.b.who] ? 30 : 14) + Math.round(Math.sin(this.t * 0.12) * 2);
      if (!beatDone(this.b)) Font.draw(ctx, '!', bx, by, '#f8b800', { shadow: '#000' }); // Neues zu erzählen
      else if (Math.abs(p.cx - this.cx) < 18 && Math.abs(p.feet - feet) < 12) Font.draw(ctx, '↑', bx, by, '#fcfcfc', { shadow: '#000' });
    }
  }
  function sleeperHere(id) { // die Figur dieses Schläfers im Raum (sonst gleich hinstellen, wenn seine Szene hier spielt)
    let n = W.ents.find(e => e instanceof CastleNPC && !e.dead && !e.go && e.b.who === id);
    if (!n) { const b = beatNow(id); if (b && same(ref(b.at[0]), W.stage, W.roomIdx) && !(b.leave && beatDone(b))) n = W.spawn(new CastleNPC(b)); }
    return n || null;
  }
  function fireSave() { // Traumfeuer: speichert wie eine Speicherkammer, Ort neben dem Feuer
    const F = Traum.FIRE; return writeSave({ s: W.stage, r: W.roomIdx }, { px: F.x - 24, feet: F.y, face: 1, chamber: 'save' });
  }
  function spawnNpcs(s, r) {
    for (const who of WHO) {
      const b = beatNow(who);
      if (b && same(ref(b.at[0]), s, r) && !(b.leave && beatDone(b))) W.spawn(new CastleNPC(b));
    }
  }

  // Gespräch: Textkasten unten mit Porträt (Figur links, Held rechts), Name und Schreibmaschinentext
  let talk = null;
  function wrap(s, maxW) { // Wortumbruch; Wörter ohne Leerzeichen (Japanisch/Chinesisch) und überlange Wörter Zeichen für Zeichen
    const out = [];
    let line = '';
    const add = (tok, sep) => { const t = line ? line + sep + tok : tok; if (!line || Font.width(t) <= maxW) line = t; else { out.push(line); line = tok; } };
    for (const word of s.split(' ')) {
      if (Font.width(word) <= maxW) add(word, ' ');
      else { let first = true; for (const ch of word) { add(ch, first ? ' ' : ''); first = false; } }
    }
    if (line) out.push(line);
    return out;
  }
  const talkBox = () => { // unten im Bild – stehen die Sprecher dort, oben unter der Statusleiste
    const w = Math.min(View.w - 12, 360), low = talk && talk.npc && talk.npc.y - W.cam.y > 96;
    return { x: Math.round(View.cx - w / 2), y: low ? 32 : 164, w, h: 72 };
  };
  function page() { // aktuelle Seite, umbrochen (beim ersten Zugriff)
    const pg = talk.pages[talk.i];
    if (!pg.lines) { pg.lines = wrap(pg.text, talkBox().w - 62); pg.len = pg.lines.reduce((n, l) => n + [...l].length, 0); }
    return pg;
  }
  const DREAM_AT = { meet: 4, lib: 5, seals: 1 }; // nach dieser Seite kommen die Traum-Seiten (story_<id>Dream)
  function startTalk(npc, again) {
    const b = npc.b, ally = HEROES.def(allyId()).name, hero = HEROES.def(Options.character).name;
    let raw = again ? VOICE[b.who] + ':' + tr('story_' + (b.again || b.id) + 'Again') : tr('story_' + b.id);
    const da = DREAM_AT[b.id], dr = !again && da !== undefined && hasTraum() && tr('story_' + b.id + 'Dream'); // die Geschichte der gestohlenen Träume
    if (Array.isArray(raw) && Array.isArray(dr)) raw = [...raw.slice(0, da), ...dr, ...raw.slice(da)];
    const pages = (Array.isArray(raw) ? raw : [raw]).filter(s => s[0] !== 'K' || Options.character === 'kaspar')
      .map(s => ({ who: s[0] === 'K' ? 'H' : s[0], lie: s[2] === '~', text: s.slice(s[2] === '~' ? 3 : 2).replace(/\{0\}/g, ally).replace(/\{1\}/g, hero) })); // ~ = gelogen (die Nase wächst)
    const p = W.player;
    talk = { npc, b, again, pages, i: 0, n: 0, lieAt: Game.t };
    if (pages[0] && pages[0].lie) Audio8.sfx('squeak');
    npc.face = p.cx < npc.cx ? -1 : 1; p.face = -npc.face; p.vx = 0;
    Audio8.sfx(b.who === 'lib' ? 'page' : b.who === 'tent' ? 'slime' : b.who === 'conc' ? 'bell' : b.who === 'chick' ? 'squeak' : 'select');
    Game.go('talk');
  }
  function endTalk() {
    if (talk.epi) { talk = null; return 'results'; } // Epilog vorbei: Ergebnis
    const { npc, b, again } = talk;
    talk = null;
    if (b.gold && !again && !beatDone(b)) { // Tentakel: klebriges Goldstück fürs Schweigen
      const p = W.player;
      W.addScore(b.gold); W.popup(p.cx, p.y - 8, '+' + b.gold + ' G', '#f8b800'); Audio8.sfx('money');
    }
    if (b.give && !inv[b.give]) giveItem(b.give, true); // Geschenk (Begleiter)
    if (b.take && !again) { for (const id of b.take) delete inv[id]; save(); } // Auftrag abgegeben: die Stücke bleiben beim Auftraggeber
    if (!again && !beatDone(b)) { flag['story_' + b.id] = 1; save(); announceGoal(50); }
    if (b.leave && !again) { npc.go = 1; npc.t = 0; } // macht sich auf den Weg
    if (b.heal) { // Bibliothekar: Kerzenschein heilt
      const p = W.player;
      p.hp = p.maxHp; mp = mpMax(); if (!Options.infHearts) p.hearts = Math.max(p.hearts, 10);
      W.popup(p.cx, p.y - 8, 'HP MAX', '#58f898'); Audio8.sfx('heart');
      for (let i = 0; i < 14; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.y + rnd(0, 28), rnd(-0.4, 0.4), rnd(-1.4, -0.3), i % 2 ? '#58f898' : '#fce0a8', 40, 1, 0));
    }
    if (b.who === 'lib' || b.who === 'conc' || b.who === 'cook') { openShop(b.who); return 'shop'; } // danach sein Laden
    return true;
  }
  function talkInput(P) { // true = Gespräch vorbei, 'shop' = weiter in den Laden (Sprung/Angriff/↑: Seite fertig schreiben bzw. weiterblättern, Start: alles überspringen)
    if (!talk) return true;
    if (Game.t < 6) return false;
    const pg = page();
    if (talk.n < pg.len) { talk.n = Math.min(pg.len, talk.n + 1); if (talk.n % 4 === 0) Audio8.sfx('tink'); }
    if (P.start) return endTalk();
    if (P.jump || P.attack || P.up) {
      if (talk.n < pg.len) talk.n = pg.len;
      else if (++talk.i >= talk.pages.length) return endTalk();
      else { talk.n = 0; Audio8.sfx('select'); if (talk.pages[talk.i].lie) { talk.lieAt = Game.t; Audio8.sfx('squeak'); } }
    }
    return false;
  }
  function portrait(ctx, who, x, y, t) { // 40×40: Figur in doppelter Größe, Kopf und Schultern
    ctx.fillStyle = '#c89020'; ctx.fillRect(x - 2, y - 2, 44, 44);
    ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, 42, 42);
    ctx.fillStyle = who === 'L' ? '#24183c' : who === 'H' ? '#0c1c34' : who === 'T' ? '#0c2434' : who === 'C' ? '#0c2418' : { S: '#101c3c', B: '#241414', W: '#2c2010', F: '#2c1018', M: '#20200c', O: '#14241c', E: '#2c1c10' }[who] || '#1c1028'; ctx.fillRect(x, y, 40, 40);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, 40, 40); ctx.clip();
    if (who === 'L') { ctx.translate(x + 20, y + 70); ctx.scale(2, 2); drawLibrarian(ctx, 0, 0, t, false); }
    else if (who === 'T') { ctx.translate(x + 18, y + (TENT.ok() ? 73 : 80)); ctx.scale(2, 2); drawTentacle(ctx, 0, 0, t, false); }
    else if (who === 'P') { ctx.translate(x + 20, y + 66); ctx.scale(2, 2); drawPrisoner(ctx, 0, 0, t, false); }
    else if (who === 'C') { ctx.translate(x + 18, y + 70); ctx.scale(2, 2); drawConcierge(ctx, 0, 0, t, false, talk ? noseOf(talk.npc) : 0); }
    else if (EGG_OF[who]) { const lift = { S: 66, B: 74, W: 54, F: 70, M: 70, O: 70, E: 74 , N: 70 , G: 74 , U: 70 , R: 74, Q: 74, Y: 74, Z: 76, 1: 74, 2: 74, 3: 76, 4: 80, 5: 76, 6: 74 }[who]; ctx.translate(x + 18, y + lift); ctx.scale(2, 2); EGG[EGG_OF[who]](ctx, 0, 0, t, false); }
    else {
      const H = HEROES.get(who === 'A' ? allyId() : Options.character), spr = H.idle[0], img = who === 'H' ? spr.f : spr.c;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x + 20 - img.width, y + 4 - spr.pad * 2, img.width * 2, img.height * 2); // Bildmitte = Figurmitte (wie in der Heldenwahl)
    }
    ctx.restore();
  }
  function drawTalk(ctx, t) {
    if (!talk) return;
    const pg = page(), B = talkBox(), hero = pg.who === 'H';
    const { x, w } = B, h = Math.max(B.h, 24 + pg.lines.length * 11), y = Math.min(B.y, 236 - h); // schmal: mehr Zeilen – der Kasten wächst nach oben mit
    ctx.fillStyle = 'rgba(4,2,16,0.94)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = '#5c3c10'; ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
    ctx.fillStyle = '#fce0a8'; for (const [ex, ey] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) { ctx.fillRect(ex - 1, ey, 3, 1); ctx.fillRect(ex, ey - 1, 1, 3); }
    const px = hero ? x + w - 48 : x + 8, tx = hero ? x + 10 : x + 56;
    portrait(ctx, pg.who, px, y + 10, t);
    const EGN = { S: 'npcSpeed', B: 'npcBones', W: 'npcChicken', F: 'npcBarber', M: 'npcCarto', O: 'npcClerk', E: 'npcCook', N: 'npcBell', G: 'npcGuide', U: 'npcClock', R: 'npcKuester', Q: 'npcWirtin', Y: 'npcBuerger', Z: 'npcEulalia', 1: 'npcTurm', 2: 'npcBrunnen', 3: 'npcBild', 4: 'npcBau', 5: 'npcGarten', 6: 'npcWach' }, EGC = { 1: '#8cb0fc', 2: '#50dcec', 3: '#c896fc', 4: '#fcd468', 5: '#78ec8c', 6: '#b8c4d8', S: '#b8d4ff', B: '#e8e4d0', W: '#fcf4c8', F: '#f0a0a0', M: '#e8dcb8', O: '#c8e0b0', E: '#f8d8a0', N: '#f0d890', G: '#a8d8f8', U: '#e8c8a0', R: '#d8d8f0', Q: '#f8b8a0', Y: '#e8d080', Z: '#b8c8ff' };
    const name = pg.who === 'L' ? tr('npcLib') : pg.who === 'T' ? tr('bossTentacle') : pg.who === 'P' ? tr('npcPrisoner') : pg.who === 'C' ? tr('npcConcierge') : EGN[pg.who] ? tr(EGN[pg.who]) : HEROES.def(pg.who === 'A' ? allyId() : Options.character).name;
    Font.draw(ctx, name, tx, y + 7, hero ? '#7cdcfc' : pg.who === 'L' ? '#c8a0fc' : pg.who === 'T' ? '#d880fc' : pg.who === 'P' ? '#e8e0c8' : pg.who === 'C' ? '#a8e8c0' : EGC[pg.who] || '#f8b800', { shadow: '#000' });
    let left = Math.floor(talk.n);
    pg.lines.forEach((l, i) => {
      const ch = [...l], s = ch.slice(0, Math.max(0, left)).join('');
      left -= ch.length;
      if (s) Font.draw(ctx, s, tx, y + 21 + i * 11, '#fcfcfc', { shadow: '#000' });
    });
    if (talk.n >= pg.len && (t >> 4) % 2 === 0) Font.draw(ctx, talk.i + 1 < talk.pages.length ? '↓' : '·', hero ? x + w - 60 : x + w - 12, y + h - 12, '#f8b800', { shadow: '#000' });
  }

  // ---------------- Ende im Schloss-Modus: Epilog, Ergebnis, Neues Spiel+ ----------------
  // Nach dem Grafen: die drei Figuren verabschieden sich über der Morgendämmerung (Gesprächsfenster wie im Spiel), dann das
  // Ergebnis wie in SotN (Erkundungsgrad, Zeit, Stufe, Relikte, Gefäße, Rang nach Erkundungsgrad) mit der Wahl zwischen
  // NEUES SPIEL+ (Stufe, Gold, Ausrüstung, Begleiter und Zauber bleiben; Karte, Relikte, Bosse, Gefäße und Warpkammern auf
  // Anfang; jede Runde zwei Gefahrenstufen mehr; Start am Burgtor) und dem Abspann.
  function startEpilogue() {
    flag.cleared = (flag.cleared || 0) + 1; save();
    const ep = [...tr('story_epilogue')], ed = hasTraum() && tr('story_epilogueDream'); if (Array.isArray(ed)) ep.splice(2, 0, ...ed); // die Glocke läutet, Wachholder schläft
    const ally = HEROES.def(allyId()).name, hero = HEROES.def(Options.character).name, raw = [...ep, ...tr('gwEnd_' + Gewissen.tier())]; // die Chronik erzählt je nach Gewissen ein anderes Ende
    talk = { npc: null, b: null, again: false, epi: true, i: 0, n: 0,
      pages: (Array.isArray(raw) ? raw : [raw]).map(s => ({ who: s[0], text: s.slice(2).replace(/\{0\}/g, ally).replace(/\{1\}/g, hero) })) };
  }
  const ngp = () => flag.ngp || 0;
  const RANKS = [[95, 'S'], [80, 'A'], [60, 'B'], [0, 'C']];
  const rankOf = () => { const p = +percent(); return RANKS.find(([min]) => p >= min)[1]; };
  const results = { sel: 0 };
  function resultsInput(P) { // 'ngplus', 'credits' oder null
    if (P.up || P.down) { results.sel = 1 - results.sel; Audio8.sfx('select'); }
    if (P.jump || P.attack || P.start) return results.sel === 0 ? 'ngplus' : 'credits';
    return null;
  }
  function drawResults(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(110, View.w / 2 - 20), rx = cx + Math.min(110, View.w / 2 - 20), rank = rankOf();
    panel(ctx, tr('endTitle'), '#f8b800');
    const vAll = S().reduce((n, st) => n + st.rooms.reduce((m, d) => m + d.ents.filter(e => e.type === 'vessel').length, 0), 0);
    const rows = [[tr('mapCastle', percent()), ''], ['TIME', playTime()], ['LV', rpg.lv], ['KILLS', rpg.kills], [tr('castleRelicCount', RELICS.filter(k => rel(k)).length, RELICS.length), ''],
      [tr('castleVesselCount', vessels(), vAll), ''], ['GOLD', W.score]];
    rows.push([tr('gwLabel'), tr('gwTier_' + Gewissen.tier())]);
    if (ngp()) rows.push(['NG+', ngp()]);
    rows.forEach(([k, v], i) => { Font.draw(ctx, k, lx, 40 + i * 12, '#d0c0a0', { shadow: '#000' }); if (v !== '') Font.draw(ctx, String(v), rx, 40 + i * 12, '#fcfcfc', { align: 'right', shadow: '#000' }); });
    const ry = 40 + rows.length * 12 + 8; // Rang mit Kommentar
    Game.big(ctx, rank, cx, ry, 3, rank === 'S' ? LOGO : ['#fcfcfc', '#fce0a8', '#f8b800', '#c89020', '#9c6400', '#6c4410', '#2c1408'], null, '#000');
    wrap(tr('endRank' + rank), rx - lx).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, cx, ry + 26 + i * 10, '#c8a0fc', { align: 'center', shadow: '#000' }));
    ['endNgPlus', 'endCredits'].forEach((k, i) => {
      const y = 200 + i * 12, on = results.sel === i;
      Font.draw(ctx, tr(k), cx, y, on ? '#fcfcfc' : '#7c7c8c', { align: 'center', shadow: '#000' });
      if (on && (t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, cx - Font.width(tr(k)) / 2 - 12, y - 1);
    });
  }
  function ngPlus() { // Fortschritt zurück, Held behalten; Rückgabe: was Game nach newGame wieder einsetzt
    const keep = { lv: rpg.lv, exp: rpg.exp, kills: rpg.kills, frames: rpg.frames, gold: W.score };
    const next = ngp() + 1;
    seen = {}; boss = {}; mini = {}; warp = {}; vessel = {}; relic = {}; crack = {};
    delete flag.curse; flag.ngp = next; // Szenen und Funde bleiben gesehen, der Fluch schlägt wieder zu
    save(); dropResume(); try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* privat */ }
    return keep;
  }
  function ngRestore(keep) { Object.assign(rpg, { lv: keep.lv, exp: keep.exp, kills: keep.kills, frames: keep.frames }); W.score = keep.gold; const p = W.player; applyHp(p); p.hp = p.maxHp; mp = mpMax(); }

  // ---------------- Erkundungsgrad ----------------
  function stats(s) { // [aufgedeckt, gesamt] der zählenden Zellen einer Region (oder eines Raums)
    let a = 0, n = 0;
    for (const r of layout(s)) {
      const set = seen[r.key];
      r.count.forEach((c, i) => { if (c) { n++; if (set && set.has(i)) a++; } });
    }
    return [a, n];
  }
  const pct = (a, n) => (n ? (a / n) * 100 : 0).toFixed(1);
  function percent(s) {
    if (s !== undefined) return pct(...stats(s));
    let a = 0, n = 0;
    S().forEach((st, i) => { const [x, y] = stats(i); a += x; n += y; });
    return pct(a, n);
  }
  // Neueste Änderungen: die Abschnittswahl markiert diese Räume mit NEU und zeigt darunter, was sich geändert hat (SUB springt zum
  // nächsten). Betritt man so einen Raum, zeigt ein grünes Band die Neuerung und ein pulsierender Rahmen mit NEU-Schild die Stelle
  // (markNew). Bei jeder Auslieferung neu füllen. Eintrag: [Raum, Text, Stellen [x, y, b, h] in Kacheln (x < 0: vom rechten Rand)]
  const RECENT = [
    [[0, 1], 'chgIrrlicht10', [[33, 14.5, 7, 3.5]]],                      // Eingangshalle, am Traumfeuer: ein zweiter Controller lässt ein Irrlicht mitspielen (js/irrlicht.js)
  ];
  const recentEntry = (s, r) => { for (const e of RECENT) { const a = ref(e[0]); if (a && a.s === s && a.r === r) return e; } return null; };
  function recentNote(s, r) { const e = recentEntry(s, r); return e ? e[1] : null; }
  // „Neu“-Markierung (Wunsch 20261114: beim Abschnittswechsel hervorheben, was neu ist – nur wenn etwas neu ist): über die
  // Abschnittswahl immer, beim normalen Spielen einmal je Ausgabe (BUILD) und Raum
  function markNew(s, r, def) {
    const force = Game.secArrive; Game.secArrive = false;
    const e = recentEntry(s, r); if (!e) return;
    const b = String(window.BUILD || ''), k = roomKey(s, r); let sn = { b, k: [] };
    try { const v = JSON.parse(localStorage.getItem('nachtmahr.newSeen') || 'null'); if (v && v.b === b && Array.isArray(v.k)) sn = v; } catch (err) { /* privat */ }
    if (!force && sn.k.includes(k)) return;
    if (!sn.k.includes(k)) { sn.k.push(k); try { localStorage.setItem('nachtmahr.newSeen', JSON.stringify(sn)); } catch (err) { /* privat */ } }
    W.spawn(new NewMark(e[1], (e[2] || []).map(([x, y, w, h]) => ({ x: (x < 0 ? def.w + x : x) * T, y: y * T, w: w * T, h: h * T })), e[3]));
  }
  class NewMark extends Ent {
    constructor(key, spots, when) { super(0, 0, 1, 1); this.kind = 'fx'; this.key = key; this.spots = spots; this.when = when; this.noWrap = true; this.life = 540; }
    update() { if (++this.t > this.life || (this.t === 1 && this.when && !this.when())) this.dead = true; } // when: nur wenn das Neue gerade da ist
    draw() {}
    drawLit(ctx) { // nach Licht und Nebel: der Rahmen leuchtet auch im dunklen Raum
      const t = this.t, a = Math.max(0, Math.min(1, (this.life - t) / 60, t / 8)), g = (t >> 4) % 2 ? '#3cb860' : '#2c9c4c', tag = tr('secNew'), bw = Font.width(tag) + 6;
      ctx.save(); ctx.globalAlpha = a;
      const label = (x, y) => { ctx.fillStyle = g; ctx.fillRect(x, y, bw, 11); ctx.fillStyle = '#0c3c1c'; ctx.fillRect(x, y + 10, bw, 1); Font.draw(ctx, tag, x + 3, y + 2, '#fcfcfc', { shadow: '#000' }); };
      for (const sp of this.spots) {
        const x = Math.round(sp.x - W.cam.x), y = Math.round(sp.y - W.cam.y);
        if (x + sp.w > 0 && x < View.w && y + sp.h > 0 && y < 208) { // im Bild (Weltbild: 208 px unter dem HUD): Eckwinkel und Strichrahmen, darüber das Schild
          const p = 2 + Math.round(1.5 + 1.5 * Math.sin(t * 0.15)), X = x - p, Y = y - p, Wd = sp.w + 2 * p, Hd = sp.h + 2 * p, c = 7;
          ctx.fillStyle = '#7cf0a0';
          ctx.fillRect(X, Y, c, 2); ctx.fillRect(X, Y, 2, c); ctx.fillRect(X + Wd - c, Y, c, 2); ctx.fillRect(X + Wd - 2, Y, 2, c);
          ctx.fillRect(X, Y + Hd - 2, c, 2); ctx.fillRect(X, Y + Hd - c, 2, c); ctx.fillRect(X + Wd - c, Y + Hd - 2, c, 2); ctx.fillRect(X + Wd - 2, Y + Hd - c, 2, c);
          ctx.globalAlpha = a * 0.55; const o = (t >> 2) % 6;
          for (let i = c + o; i < Wd - c; i += 6) { ctx.fillRect(X + i, Y, 3, 1); ctx.fillRect(X + Wd - i - 3, Y + Hd - 1, 3, 1); }
          for (let i = c + o; i < Hd - c; i += 6) { ctx.fillRect(X, Y + Hd - i - 3, 1, 3); ctx.fillRect(X + Wd - 1, Y + i, 1, 3); }
          ctx.globalAlpha = a; label(clamp(Math.round(x + sp.w / 2 - bw / 2), 2, View.w - bw - 2), Y - 14 >= 42 ? Y - 14 : Y + Hd + 14 <= 196 ? Y + Hd + 3 : clamp(Y + 4, 42, 196)); // oben kein Platz (HUD, Band): Schild unter den Rahmen, sonst hinein
        } else { // außerhalb: Pfeil am Bildrand, daneben das Schild
          const cx = x + sp.w / 2, cy = y + sp.h / 2, ex = clamp(cx, 12, View.w - 12), ey = clamp(cy, 46, 196), an = Math.atan2(cy - ey, cx - ex), bob = Math.sin(t * 0.2) * 2;
          const hx = ex + Math.cos(an) * bob, hy = ey + Math.sin(an) * bob;
          ctx.fillStyle = '#0c3c1c'; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an) * 9, hy + Math.sin(an) * 9); ctx.lineTo(hx + Math.cos(an + 2.4) * 8, hy + Math.sin(an + 2.4) * 8); ctx.lineTo(hx + Math.cos(an - 2.4) * 8, hy + Math.sin(an - 2.4) * 8); ctx.fill();
          ctx.fillStyle = '#7cf0a0'; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an) * 7, hy + Math.sin(an) * 7); ctx.lineTo(hx + Math.cos(an + 2.4) * 6, hy + Math.sin(an + 2.4) * 6); ctx.lineTo(hx + Math.cos(an - 2.4) * 6, hy + Math.sin(an - 2.4) * 6); ctx.fill();
          label(clamp(Math.round(ex - bw / 2 - Math.cos(an) * 18), 2, View.w - bw - 2), clamp(Math.round(ey - 5 - Math.sin(an) * 14), 40, 196));
        }
      }
      ctx.restore();
    }
    drawHud(ctx) { // Band: was ist hier neu (unter dem Hinweisband, im HUD – nicht abgedunkelt)
      const t = this.t, a = Math.max(0, Math.min(1, (this.life - t) / 60, t / 8)), g = (t >> 4) % 2 ? '#3cb860' : '#2c9c4c';
      ctx.save(); ctx.globalAlpha = a;
      {
        const lines = Game.wrapLine(tr('newHere', tr(this.key)), View.w - 40), y = Game.noteT > 0 ? Game.noteBox().bottom + 3 : 48;
        const wm = Math.max(...lines.map(l => Font.width(l))) + 12, x = Math.round(View.w / 2 - wm / 2), h = lines.length * 10 + 4;
        ctx.fillStyle = 'rgba(4,28,12,0.92)'; ctx.fillRect(x, y, wm, h); ctx.fillStyle = g; ctx.fillRect(x, y, wm, 1); ctx.fillRect(x, y + h - 1, wm, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + wm - 1, y, 1, h);
        lines.forEach((l, i) => Font.draw(ctx, l, View.w / 2, y + 3 + i * 10, '#c8fcd8', { align: 'center', shadow: '#000' }));
      }
      ctx.restore();
    }
  }
  function roomPercent(s, r) {
    const rm = layout(s)[r], set = seen[rm.key];
    let a = 0, n = 0;
    rm.count.forEach((c, i) => { if (c) { n++; if (set && set.has(i)) a++; } });
    return Math.floor(n ? (a / n) * 100 : 0);
  }
  const firstVisit = (s) => !layout(s).some(r => seen[r.key] && seen[r.key].size);

  // ---------------- Karte ----------------
  const view = { zoom: false, x: 0, y: 0 };
  function openMap() { const c = heroCell(), rm = roomAt(W.stage, W.roomIdx); view.zoom = false; if (c && rm) { view.x = rm.ax + c.x; view.y = rm.ay + c.y; } }
  function mapInput(P) {
    if (P.attack) { view.zoom = !view.zoom; Audio8.sfx('select'); }
    if (view.zoom) { if (P.left) view.x--; if (P.right) view.x++; if (P.up) view.y--; if (P.down) view.y++; }
  }
  // Schnellreise: Auswahl unter allen freigeschalteten Warpkammern auf der Schlosskarte
  const trip = { list: [], sel: 0, from: null };
  function openWarp(c) { // vorgewählt wie bei der Schnellreise; ist die eigene Kammer schon der beste Ort, bleibt sie gewählt
    openTravel(); trip.from = c.key;
  }
  // Schnellreise aus dem Pausenmenü (seit 20261112): von überall zu jeder schon betretenen Warpkammer – nicht im Bosskampf,
  // nicht im Vorspiel. Spart die Lauferei zurück zur nächsten Kammer.
  const travelOk = () => travelAny();
  function bossDoors() { // schon betretene Räume mit unbesiegtem Boss: Reiseziel ist ihr Eingang (kein langer Anmarsch nach einer Niederlage)
    const out = [], add = (s, r, d, title) => { const k = roomKey(s, r); if (seen[k] && seen[k].size && !(s === W.stage && r === W.roomIdx)) out.push({ key: 'boss:' + k, kind: 'warp', s, r, x: d.start.x, y: d.start.y, place: 'start', title }); };
    S().forEach((st, s) => st.rooms.forEach((d, r) => { if (d.arena && !d.side && !boss[roomKey(s, r)] && s < S().length - 1) add(s, r, d, tr(st.bossKey)); }));
    for (const b of sideBosses()) if (!sideDone(b)) add(b.s, b.r, b.d, tr(MINI_NAME[b.id]));
    return out;
  }
  // Seit 20261113 (Rückmeldung „immer noch zu viel Backtracking“): Reiseziel ist auch der Eingang JEDES schon betretenen Raums
  // (nicht die Ankunft – aufs Schiff geht es nicht zurück – und nicht der Thronsaal). Räume, die schon als Warpkammer oder
  // Bossraum in der Liste stehen, kommen nicht doppelt.
  function roomDoors(skip) {
    const out = [], last = S().length - 1;
    S().forEach((st, s) => st.rooms.forEach((d, r) => {
      const k = roomKey(s, r);
      if (!seen[k] || !seen[k].size || !d.start || st.id === 'arrival' || (s === last && d.arena) || (s === W.stage && r === W.roomIdx) || skip.has(s + ':' + r)) return;
      const q = portalAt(s, r); // besiegter Boss: Ankunft an seinem Warptor
      if (hasTraum() && st.id === 0 && r === 1 && flag.feuer) { const F = Traum.FIRE; out.push({ key: 'feuer', kind: 'warp', s, r, x: Math.floor(F.x / T), y: Math.floor(F.y / T) - 1, place: { px: F.x - 24, feet: F.y, face: 1 }, fire: true }); } // Eingangshalle: Ankunft am Traumfeuer
      else if (q) out.push({ key: 'portal:' + k, kind: 'warp', s, r, x: Math.floor(q[0] / T), y: Math.floor(q[1] / T) - 1, place: { px: q[0], feet: q[1], face: 1 }, portal: true });
      else out.push({ key: 'room:' + k, kind: 'warp', s, r, x: d.start.x, y: d.start.y, place: 'start', room: true });
    }));
    return out;
  }
  function fireIcon(ctx, x, y, t) { // Traumfeuer auf der Karte und in der Legende: Flamme, 5×6
    const f = (t >> 3) & 1;
    ctx.fillStyle = '#2c0c04'; ctx.fillRect(x - 3, y - 3, 6, 7);
    ctx.fillStyle = '#e8541c'; ctx.fillRect(x - 2, y, 4, 3); ctx.fillRect(x - 1 - f, y - 2, 2, 2);
    ctx.fillStyle = '#fcd060'; ctx.fillRect(x - 1, y + 1, 2, 2); ctx.fillRect(x + f - 1, y - 1, 1, 1);
  }
  function tripList() {
    const base = allChambers().filter(w => w.kind === 'warp' && warp[w.key]).concat(bossDoors());
    return base.concat(roomDoors(new Set(base.map(w => w.s + ':' + w.r))));
  }
  const tripPos = (w) => { const rr = roomAt(w.s, w.r), cc = rr && placeCell(rr, w.place === 'start' ? 'start' : w); return cc ? { x: rr.ax + cc.x, y: rr.ay + cc.y } : { x: 0, y: 0 }; };
  function openTravel() {
    trip.list = tripList(); trip.from = '';
    // vorgewählt: das Ziel mit den wenigsten Raumwechseln bis zum Wegweiser-Ziel (bei Gleichstand die Warpkammer, dann die eigene Region)
    const g = guideTarget(), dist = g ? hopsFrom(g.s + ':' + g.r, true) : null;
    const cost = (w) => { const d = dist ? dist[w.s + ':' + w.r] : undefined; return (d === undefined ? 60 : d) * 4 + (w.room ? 1 : 0) + (w.s === W.stage ? 0 : 0.5); };
    trip.sel = Math.max(0, trip.list.reduce((bi, w, i) => (cost(w) < cost(trip.list[bi]) ? i : bi), 0)); view.zoom = false;
  }
  const travelAny = () => !W.boss && !W.arenaOn && !inPrologue() && W.player && W.player.alive && tripList().length > 0;
  function tripMove(dx, dy) { // nächstes Ziel in Pfeilrichtung auf der Karte; gibt es dort keines, das fernste auf der Gegenseite (Umlauf)
    const a = tripPos(trip.list[trip.sel]); let best = -1, bd = 1e9, far = -1, fd = -1e9;
    trip.list.forEach((w, i) => {
      if (i === trip.sel) return;
      const b = tripPos(w), along = (b.x - a.x) * dx + (b.y - a.y) * dy, across = Math.abs((b.x - a.x) * dy) + Math.abs((b.y - a.y) * dx);
      if (along > 0.01) { const d = along + across * 2.4; if (d < bd) { bd = d; best = i; } }
      else if (along < -0.01) { const d = -along - across * 2.4; if (d > fd) { fd = d; far = i; } }
    });
    const to = best >= 0 ? best : far;
    if (to >= 0) { trip.sel = to; Audio8.sfx('select'); }
  }
  function warpInput(P) { // 'cancel', ein Ziel { s, r, place } oder null
    const n = trip.list.length;
    if (P.start || !n) return 'cancel';
    if (P.left) tripMove(-1, 0); else if (P.right) tripMove(1, 0); else if (P.up) tripMove(0, -1); else if (P.down) tripMove(0, 1);
    if (P.jump || P.attack) {
      const w = trip.list[trip.sel];
      if (w.key === trip.from) return 'cancel';
      return { s: w.s, r: w.r, place: w.place || { x: w.x, y: w.y, chamber: 'warp' } };
    }
    return null;
  }

  // Kammern auf der Karte: [Farbe, Farbe mit dem Helden darin]; Warpkammern grau, solange sie nicht aktiviert sind
  const chamberCol = (c) => (c.kind === 'save' ? ['#b01c38', '#f06880'] : warp[c.key] ? ['#1868c0', '#68c0fc'] : ['#44506c', '#7c8cac']);
  function chamberIcon(ctx, kind, cx, cy, cs, col) { if (typeof Kammertor !== 'undefined') Kammertor.icon(ctx, kind, Math.round(cx - 2.5), Math.round(cy - 2.5), col || (kind === 'save' ? '#ffd0d4' : '#d8f4ff')); }
  // Legende der Karte: Farbe und Nummer jedes Schlossteils (noch nie betreten: grau), der eigene umrahmt, über dem Teil mit dem Ziel eine goldene Marke
  function drawLegend(ctx, y, here, target, t) {
    const known = new Set(); for (const r of castle()) if (seen[r.key] && seen[r.key].size) known.add(wingOf(r.s, r.i));
    const items = [1, 2, 3, 4, 5, 6, WEST_W].filter(w => w !== WEST_W || known.has(w)).map(w => [w, w === WEST_W ? tr('wingWestShort') : ['I', 'II', 'III', 'IV', 'V', 'VI'][w - 1]]);
    const samples = View.w >= 400 ? [tr('mapMain'), tr('mapSide')] : [], wOf = (s) => 9 + Font.width(s) + 8, rooms = [['save', tr('mapSave'), '#ff5c6c'], ['warp', tr('mapWarp'), '#58c8ff']]; if (portals().length) rooms.push(['star', tr('mapPortal'), '#58c8ff']); if (flag.feuer && hasTraum()) rooms.push(['fire', tr('mapFire'), '#fcb040']);
    const len = () => items.reduce((n, i) => n + wOf(i[1]), 0) + samples.reduce((n, s) => n + wOf(s), samples.length ? 8 : 0) + rooms.reduce((n, s) => n + wOf(s[1]), 8);
    if (len() > View.w - 12) samples.length = 0; // zu schmal: lieber die Kammern als die Wegfarben
    if (len() > View.w - 12) for (const q of rooms) q[1] = ''; // noch schmaler: nur die Zeichen
    let x = Math.round(View.cx - len() / 2) + 4;
    for (const [w, label] of items) {
      const on = known.has(w);
      if (w === here) { ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x - 1, y - 1, 8, 8); }
      ctx.fillStyle = on ? WING[w][0] : '#2c2c3c'; ctx.fillRect(x, y, 6, 6);
      Font.draw(ctx, label, x + 9, y, w === here ? '#fcfcfc' : on ? '#c8c8d8' : '#5c5c70', { shadow: '#000' });
      if (w === target && (t >> 4) % 2 === 0) { ctx.fillStyle = '#f8b800'; ctx.fillRect(x + 1, y - 5, 4, 1); ctx.fillRect(x + 2, y - 4, 2, 1); }
      x += wOf(label);
    }
    x += 8;
    samples.forEach((s, i) => { ctx.fillStyle = WING[here === WEST_W ? 1 : here || 1][i]; ctx.fillRect(x, y, 6, 6); Font.draw(ctx, s, x + 9, y, '#9c9cb0', { shadow: '#000' }); x += wOf(s); });
    if (samples.length) x += 8;
    for (const [k, s, col] of rooms) { ctx.fillStyle = '#0a0a18'; ctx.fillRect(x - 2, y - 1, 9, 8); if (k === 'star') { ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, 4, 4); ctx.fillStyle = '#0a0a18'; for (const [a, b] of [[1, 1], [4, 1], [1, 4], [4, 4]]) ctx.fillRect(x + a, y + b, 1, 1); ctx.fillStyle = '#e8fcff'; ctx.fillRect(x + 2, y + 2, 2, 2); } else if (k === 'fire') fireIcon(ctx, x + 3, y + 3, t); else if (typeof Kammertor !== 'undefined') Kammertor.icon(ctx, k, x, y, col); Font.draw(ctx, s, x + 9, y, col, { shadow: '#000' }); x += wOf(s); }
  }
  // Overlay (Select/Tab im Spiel): dieselbe Karte durchscheinend über dem laufenden Spiel, um den Helden zentriert
  let overlayOn = false;
  function toggleOverlay() { overlayOn = !overlayOn; Audio8.sfx('select'); }
  function draw(ctx, t, warpMode = false, overlay = false) {
    const w = View.w, cx = View.cx, L = castle(), sw = warpMode && trip.list[trip.sel], st = S()[sw ? sw.s : W.stage];
    if (!overlay) {
      Zier.frame(ctx, warpMode ? '#2c6cb0' : '#c89020');
      Game.big(ctx, tr(warpMode ? 'warpTitle' : 'mapTitle'), cx, 12, 2, warpMode ? ['#fcfcfc', '#d8f0fc', '#a4e4fc', '#3cbcfc', '#0078f8', '#0040a8', '#001038'] : LOGO, null, '#000');
      const hw = wingOf(sw ? sw.s : W.stage, sw ? sw.r : W.roomIdx);
      Font.draw(ctx, actName(hw) + ' · ' + wingName(hw), cx, 32, hw === 1 ? '#8cacfc' : WING[hw][2], { align: 'center', shadow: '#000' });
      const sec = Game.sectionList().find(e => !e.head && e.s === (sw ? sw.s : W.stage) && e.r === (sw ? sw.r : W.roomIdx));
      if (sec) Font.draw(ctx, sec.label, cx, 42, '#8c9cc8', { align: 'center', shadow: '#000' });
    }

    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const r of L) { x0 = Math.min(x0, r.ax); y0 = Math.min(y0, r.ay); x1 = Math.max(x1, r.ax + r.cw); y1 = Math.max(y1, r.ay + r.ch); }
    const top = overlay ? 36 : 54, H = overlay ? 190 : warpMode ? 126 : 116, left = overlay ? 4 : 12, Wd = w - left * 2, gw = x1 - x0, gh = y1 - y0;
    const fit = clamp(Math.floor(Math.min(Wd / gw, H / gh)), 2, 12), cs = overlay ? 7 : view.zoom ? Math.max(8, fit * 2) : fit;
    let ox, oy;
    const hc = overlay && heroCell(), hr = overlay && roomAt(W.stage, W.roomIdx);
    if (hc && hr) { ox = Math.round(cx - (hr.ax + hc.x + 0.5) * cs); oy = Math.round(top + H / 2 - (hr.ay + hc.y + 0.5) * cs); } // Overlay: Held in der Mitte
    else if (view.zoom) { ox = Math.round(cx - (view.x + 0.5) * cs); oy = Math.round(top + H / 2 - (view.y + 0.5) * cs); }
    else { ox = Math.round(cx - (gw * cs) / 2) - x0 * cs; oy = Math.round(top + (H - gh * cs) / 2) - y0 * cs; }
    ctx.save(); ctx.beginPath(); ctx.rect(left, top - 2, Wd, H + 4); ctx.clip();
    if (overlay) { ctx.fillStyle = 'rgba(2,4,18,0.35)'; ctx.fillRect(left, top - 2, Wd, H + 4); ctx.globalAlpha = 0.78; } // Spiel scheint durch
    else {
      ctx.fillStyle = 'rgba(70,90,170,0.35)';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ctx.fillRect(ox + x * cs, oy + y * cs, 1, 1);
    }

    const vis = (key, i) => !!(seen[key] && seen[key].has(i));
    for (const r of L) if (inv.map || flag['plan_' + wingOf(r.s, r.i)]) for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) { // Plan (Schlosskarte oder Warpkammer dieses Teils): unbetretene Räume dunkel
      if (vis(r.key, y * r.cw + x)) continue;
      const px = ox + (r.ax + x) * cs, py = oy + (r.ay + y) * cs;
      ctx.fillStyle = WING[wingOf(r.s, r.i)][3]; ctx.fillRect(px, py, cs, cs);
      if (cs < 4) continue;
      ctx.fillStyle = '#4c5070';
      if (x === 0) ctx.fillRect(px, py, 1, cs);
      if (x === r.cw - 1) ctx.fillRect(px + cs - 1, py, 1, cs);
      if (y === 0) ctx.fillRect(px, py, cs, 1);
      if (y === r.ch - 1) ctx.fillRect(px, py + cs - 1, cs, 1);
    }
    const byKey = {}; for (const r of L) byKey[r.key] = r;
    // Verbindungen: innerhalb der Regionen die Ausgänge, dazu die Türen zwischen den Regionen
    const links = [];
    for (const r of L) if (r.link) { const f = byKey[r.link.from]; links.push({ a: f, ac: { x: f.exit.x, y: f.exit.y }, b: r, bc: r.start }); }
    for (const [A, pa, B, pb, lg] of LINKS) {
      const a = ref(A), b = ref(B);
      if (!a || !b || (lg && lg.bolt && !flag['bolt_' + lg.bolt])) continue; // Abkürzung: der Gang erscheint erst, wenn sie offen ist
      const ra = L.find(x => x.s === a.s && x.i === a.r), rb = L.find(x => x.s === b.s && x.i === b.r);
      if (ra && rb) links.push({ a: ra, ac: placeCell(ra, pa), b: rb, bc: placeCell(rb, pb) });
    }
    const known = links.filter(k => vis(k.a.key, k.ac.y * k.a.cw + k.ac.x) && vis(k.b.key, k.bc.y * k.b.cw + k.bc.x));
    ctx.strokeStyle = '#c89020'; ctx.lineWidth = 1;
    for (const k of known) { // Gänge zwischen nicht benachbarten Zellen (die Zellen decken sie danach zu)
      const ax = ox + (k.a.ax + k.ac.x) * cs + cs / 2, ay = oy + (k.a.ay + k.ac.y) * cs + cs / 2, bx = ox + (k.b.ax + k.bc.x) * cs + cs / 2, by = oy + (k.b.ay + k.bc.y) * cs + cs / 2;
      ctx.beginPath(); ctx.moveTo(Math.floor(ax) + 0.5, Math.floor(ay) + 0.5); ctx.lineTo(Math.floor(bx) + 0.5, Math.floor(ay) + 0.5); ctx.lineTo(Math.floor(bx) + 0.5, Math.floor(by) + 0.5); ctx.stroke();
    }
    let any = false;
    for (const r of L) {
      const set = seen[r.key];
      if (!set || !set.size) continue;
      any = true;
      const cur = r.s === W.stage && r.i === W.roomIdx, wc = WING[wingOf(r.s, r.i)], ci = chamberIn(r.s, r.i), cc3 = ci && chamberCol(ci); // Kammern: ganz rot (Speichern) oder blau (Warp)
      for (const i of set) {
        const x = i % r.cw, y = Math.floor(i / r.cw), px = ox + (r.ax + x) * cs, py = oy + (r.ay + y) * cs;
        if (y >= r.ch) continue;
        ctx.fillStyle = cc3 ? cc3[cur ? 1 : 0] : wc[cur ? 2 : r.def.side ? 1 : 0]; ctx.fillRect(px, py, cs, cs);
        if (cs < 4) continue;
        ctx.fillStyle = '#d8dcf4'; // Raumgrenzen (zwischen Zellen desselben Raums keine Linie)
        if (x === 0) ctx.fillRect(px, py, 1, cs);
        if (x === r.cw - 1) ctx.fillRect(px + cs - 1, py, 1, cs);
        if (y === 0) ctx.fillRect(px, py, cs, 1);
        if (y === r.ch - 1) ctx.fillRect(px, py + cs - 1, cs, 1);
      }
      const m = Math.max(1, Math.round(cs / 3));
      for (const k of r.marks) {
        if (!set.has(k.y * r.cw + k.x)) continue;
        const px = ox + (r.ax + k.x) * cs + Math.floor((cs - m) / 2), py = oy + (r.ay + k.y) * cs + Math.floor((cs - m) / 2);
        if (k.boss) { const done = boss[r.key] || mini[r.key]; ctx.fillStyle = '#fcfcfc'; ctx.fillRect(px - 1, py - 1, m + 2, m + 2); ctx.fillStyle = done ? '#585868' : '#a80020'; ctx.fillRect(px, py, m, m); }
        else { ctx.fillStyle = k.c; ctx.fillRect(px, py, m, m); }
      }
      for (const d of doorsOf(r.s, r.i)) { // ↑-Türen als goldene (Siegeltor: violette) Marke
        const hatch = isHatch(d);
        if (!hatch && (kindOf(r.def, d.place) !== 'up' || d.place === 'start')) continue;
        const c = placeCell(r, d.place);
        if (!set.has(c.y * r.cw + c.x)) continue;
        ctx.fillStyle = d.place.door === 'seal' ? '#b070fc' : d.place.door !== 'bolt' ? '#f8b800' : flag['bolt_' + d.gate.bolt] ? '#58f898' : d.gate.far ? '#fc5c5c' : '#fce0a8'; // Abkürzung: grün offen, hell mit Riegel, rot von der Gegenseite
        if (hatch) ctx.fillRect(ox + (r.ax + c.x) * cs + Math.floor(cs / 2) - 2, oy + (r.ay + c.y) * cs + (d.place.e === 'T' ? 0 : cs - 2), 4, 2); // Klappe: Strich an der Ober- oder Unterkante
        else ctx.fillRect(ox + (r.ax + c.x) * cs + Math.floor(cs / 2) - 1, oy + (r.ay + c.y) * cs + cs - Math.max(2, m) - 1, 2, Math.max(2, m));
      }
      const pq = !ci && (r.def.arena || r.def.mini) && portalAt(r.s, r.i), pc3 = pq && placeCell(r, { x: Math.floor(pq[0] / T), y: Math.floor(pq[1] / T) - 1 });
      if (pc3 && cs >= 4) { const px = ox + (r.ax + pc3.x) * cs + Math.floor(cs / 2), py = oy + (r.ay + pc3.y) * cs + Math.floor(cs / 2); ctx.fillStyle = '#06142c'; ctx.fillRect(px - 2, py - 2, 4, 4); ctx.fillStyle = '#58c8ff'; ctx.fillRect(px - 1, py - 2, 2, 4); ctx.fillRect(px - 2, py - 1, 4, 2); if ((t >> 4) & 1) { ctx.fillStyle = '#e8fcff'; ctx.fillRect(px - 1, py - 1, 2, 2); } } // Warptor eines besiegten Bosses: blauer Stern
      if (hasTraum() && flag.feuer && S()[r.s].id === 0 && r.i === 1 && cs >= 4) { const fc = placeCell(r, { x: Math.floor(Traum.FIRE.x / T), y: Math.floor(Traum.FIRE.y / T) - 1 }); fireIcon(ctx, ox + (r.ax + fc.x) * cs + Math.floor(cs / 2), oy + (r.ay + fc.y) * cs + Math.floor(cs / 2), t); } // Traumfeuer: kleine Flamme
      const half = Math.max(1, Math.floor(cs / 2));
      if (ci) { if (cs >= 4) chamberIcon(ctx, ci.kind, ox + (r.ax + r.cw / 2) * cs, oy + (r.ay + r.ch / 2) * cs, cs); }
      else for (const c of chambersOf(r.s, r.i)) { // Kammern mitten in anderen Räumen: Speichern rot (linke Hälfte), Warp hellblau (rechte Hälfte, grau vor dem Betreten)
        const cc = placeCell(r, c);
        if (!set.has(cc.y * r.cw + cc.x)) continue;
        const mx = ox + (r.ax + cc.x) * cs + (c.kind === 'warp' ? cs - half : 0), my = oy + (r.ay + cc.y) * cs + Math.floor((cs - half) / 2);
        ctx.fillStyle = '#080410'; ctx.fillRect(mx - 1, my - 1, half + 2, half + 2);
        ctx.fillStyle = c.kind === 'save' ? '#fc5c6c' : warp[c.key] ? '#8ce4fc' : '#7c8cac';
        ctx.fillRect(mx, my, half, half);
      }
      for (const who of WHO) { // Figuren: gelb, wenn sie etwas Neues zu erzählen haben
        const b = who !== 'gramo' && beatNow(who), a = b && ref(b.at[0]);
        if (!a || a.s !== r.s || a.r !== r.i || (b.leave && beatDone(b))) continue;
        const nc = placeCell(r, { x: b.at[1], y: b.at[2] });
        if (!set.has(nc.y * r.cw + nc.x)) continue;
        const fresh = !beatDone(b) && ((t >> 4) & 1);
        ctx.fillStyle = fresh ? '#f8b800' : '#e8e0c8'; ctx.fillRect(ox + (r.ax + nc.x) * cs + Math.floor(cs / 2) - 1, oy + (r.ay + nc.y) * cs + 1, 2, Math.max(2, cs - 3));
      }
    }
    for (const r of L) { // Ausgänge, hinter denen man noch nie war: Lücke in der Wand, weiß blinkend (rot: noch versperrt)
      const set = seen[r.key]; if (!set || !set.size) continue;
      const fw = r.def.exit && forwardOf(r.s, r.i), outs = fw ? [{ c: r.exit, dir: r.exit.dir === 'up' ? [0, -1] : [1, 0], to: fw }] : [];
      for (const d of doorsOf(r.s, r.i)) if (!isHatch(d) && !(d.gate && d.gate.crack && !crack[d.gate.crack])) { const dir = edgeDir(r.def, d.place); if (dir) outs.push({ c: placeCell(r, d.place), dir, to: d.to, gate: d.gate }); }
      for (const o of outs) {
        const tr2 = roomAt(o.to.s, o.to.r); if (!tr2 || !set.has(o.c.y * r.cw + o.c.x) || (seen[tr2.key] && seen[tr2.key].size)) continue;
        const ok = !o.gate || gateOk(o.gate, r.s, r.i), d = Math.max(2, Math.round(cs / 2)), px = ox + (r.ax + o.c.x) * cs, py = oy + (r.ay + o.c.y) * cs;
        if (ok && (t >> 4) % 3 === 2) continue;
        ctx.fillStyle = ok ? '#ffffff' : '#fc5c5c';
        if (o.dir[0]) ctx.fillRect(px + (o.dir[0] > 0 ? cs - 1 : -1), py + Math.floor((cs - d) / 2), 2, d);
        else ctx.fillRect(px + Math.floor((cs - d) / 2), py + (o.dir[1] > 0 ? cs - 1 : -1), d, 2);
      }
    }
    if ((t >> 4) % 3 !== 2) for (const r of L) { // noch nie betretene Kammern hinter einer schon gesehenen Tür: Umriss in ihrer Farbe mit Zeichen
      const set = seen[r.key]; if (!set || !set.size) continue;
      for (const gt of gatesOf(r.s, r.i)) {
        const rm2 = roomAt(gt.c.s, gt.c.r), dc = placeCell(r, gt.d.place);
        if (!rm2 || (seen[rm2.key] && seen[rm2.key].size) || !set.has(dc.y * r.cw + dc.x)) continue;
        const px = ox + rm2.ax * cs, py = oy + rm2.ay * cs, col = gt.kind === 'save' ? '#ff5c6c' : '#58c8ff';
        ctx.globalAlpha = overlay ? 0.5 : 0.8; ctx.fillStyle = '#0a0a18'; ctx.fillRect(px, py, rm2.cw * cs, rm2.ch * cs);
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, rm2.cw * cs - 1, rm2.ch * cs - 1); ctx.globalAlpha = overlay ? 0.78 : 1;
        if (cs >= 4) chamberIcon(ctx, gt.kind, px + rm2.cw * cs / 2, py + rm2.ch * cs / 2, cs, col);
      }
    }
    ctx.fillStyle = '#ffd858'; // Türen zwischen benachbarten Zellen: goldene Lücke in der Wand
    for (const k of known) {
      const ax = k.a.ax + k.ac.x, ay = k.a.ay + k.ac.y, bx = k.b.ax + k.bc.x, by = k.b.ay + k.bc.y, dx = bx - ax, dy = by - ay, d = Math.max(2, Math.round(cs / 2));
      if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
      if (dx) ctx.fillRect(ox + Math.max(ax, bx) * cs - 1, oy + ay * cs + Math.floor((cs - d) / 2), 2, d);
      else ctx.fillRect(ox + ax * cs + Math.floor((cs - d) / 2), oy + Math.max(ay, by) * cs - 1, d, 2);
    }
    for (const who of WHO) { // Figuren mit neuer Szene: grüne Marke (sobald ihre Zelle aufgedeckt ist)
      const b = beatNow(who), a = b && !beatDone(b) && ref(b.at[0]), rr = a && roomAt(a.s, a.r);
      if (!rr) continue;
      const cc = placeCell(rr, { x: b.at[1], y: b.at[2] }), m = Math.max(2, Math.round(cs / 3));
      if (!vis(rr.key, cc.y * rr.cw + cc.x)) continue;
      ctx.fillStyle = '#58f898'; ctx.fillRect(ox + (rr.ax + cc.x) * cs + Math.floor((cs - m) / 2), oy + (rr.ay + cc.y) * cs + Math.floor((cs - m) / 2), m, m);
    }
    const c = heroCell(), rm = roomAt(W.stage, W.roomIdx);
    if (c && rm && (t >> 3) % 2 === 0) { // Held blinkt in seiner Zelle
      const i = cs >= 4 ? Math.max(1, Math.floor(cs / 4)) : 0;
      ctx.fillStyle = '#fcfcfc'; ctx.fillRect(ox + (rm.ax + c.x) * cs + i - (cs < 4 ? 1 : 0), oy + (rm.ay + c.y) * cs + i - (cs < 4 ? 1 : 0), cs - i * 2 + (cs < 4 ? 2 : 0), cs - i * 2 + (cs < 4 ? 2 : 0));
    }
    if (warpMode) trip.list.forEach((wc, i) => { // Schnellreise: Ziele gerahmt, das gewählte blinkt
      const rr = roomAt(wc.s, wc.r), cc = rr && placeCell(rr, wc);
      if (!cc) return;
      const px = ox + (rr.ax + cc.x) * cs, py = oy + (rr.ay + cc.y) * cs, on = i === trip.sel, g = on ? 3 : 1;
      if (on && (t >> 3) % 2) return;
      if (wc.room && !on) { ctx.fillStyle = '#7cdcfc'; ctx.fillRect(px + Math.floor(cs / 2) - 1, py + Math.floor(cs / 2) - 1, 2, 2); return; } // Raumeingang: heller Punkt
      ctx.strokeStyle = on ? '#ffffff' : '#3cbcfc'; ctx.lineWidth = 1;
      ctx.strokeRect(px - g + 0.5, py - g + 0.5, cs + g * 2 - 1, cs + g * 2 - 1);
      if (on) ctx.strokeRect(px - g - 0.5, py - g - 0.5, cs + g * 2 + 1, cs + g * 2 + 1);
    });
    const om = !warpMode && orakelMark(), orm = om && roomAt(om.s, om.r);
    if (orm && (t >> 3) % 3 !== 0) { // Weissagung von Madame Mystika: Zielzelle violett umrahmt, mit Funkeln
      const oc = placeCell(orm, { x: om.x, y: om.y }), px = ox + (orm.ax + oc.x) * cs, py = oy + (orm.ay + oc.y) * cs, m = 2 + ((t >> 3) & 1);
      ctx.strokeStyle = '#c070ff'; ctx.lineWidth = 1; ctx.strokeRect(px - m + 0.5, py - m + 0.5, cs + m * 2 - 1, cs + m * 2 - 1);
      ctx.fillStyle = '#f0d8ff'; ctx.fillRect(px + Math.floor(cs / 2) - 1, py + Math.floor(cs / 2) - 1, 2, 2);
    }
    const g = !warpMode && goal(), gc = g && goalCell(g);
    if (gc && (t >> 4) % 2 === 0) { // Wegweiser: Zielraum golden umrahmt (auch wenn er noch nicht betreten ist)
      const px = ox + gc.x * cs, py = oy + gc.y * cs, m = 2;
      ctx.strokeStyle = '#f8b800'; ctx.lineWidth = 1; ctx.strokeRect(px - m + 0.5, py - m + 0.5, cs + m * 2 - 1, cs + m * 2 - 1);
      ctx.strokeStyle = '#fce0a8'; ctx.strokeRect(px - m - 0.5, py - m - 0.5, cs + m * 2 + 1, cs + m * 2 + 1);
    }
    ctx.restore();
    if (overlay) { // Overlay: nur Erkundungsgrad und Hinweis am unteren Rand
      ctx.globalAlpha = 0.85;
      Font.draw(ctx, tr('mapExplored', wingPercent(wingOf(W.stage, W.roomIdx))) + '   ' + tr('mapCastle', percent()) + '   ' + tr(Input.device === 'touch' ? 'mapOverlayHelpT' : 'mapOverlayHelp'), cx, top + H - 6, '#d8dcf4', { align: 'center', shadow: '#000' });
      ctx.globalAlpha = 1;
      return;
    }
    if (!any) Font.draw(ctx, tr('mapNone'), cx, top + H / 2 - 4, '#7c84a8', { align: 'center' });
    const hw2 = wingOf(sw ? sw.s : W.stage, sw ? sw.r : W.roomIdx);

    drawLegend(ctx, top + H + 5, hw2, gc ? wingOf(ref(g.at[0]).s, ref(g.at[0]).r) : -1, t);
    let ly = top + H + 16;
    if (g) { // nächstes Ziel und wo es liegt
      Font.draw(ctx, tr('castleGoalLabel') + ': ' + goalText(g), cx, ly, '#f8b800', { align: 'center', shadow: '#000' });
      Font.draw(ctx, whereText(g), cx, ly + 10, '#d0c0a0', { align: 'center', shadow: '#000' });
      ly += 21;
    }
    Font.draw(ctx, tr('mapExplored', wingPercent(hw2)) + '    ' + tr('mapCastle', percent()), cx, ly, '#fcfcfc', { align: 'center', shadow: '#000' });
    if (!g) { Font.draw(ctx, warpMode ? (sw && sw.title ? tr('castleGoalBoss', sw.title) : tr(sw && sw.room ? 'travelRoom' : 'warpCount', trip.sel + 1, trip.list.length)) : tr('castleSealsShort', seals(), sealRooms().length), cx, ly + 10, warpMode ? (sw && sw.title ? '#fc9c6c' : '#7cdcfc') : '#c8a0fc', { align: 'center', shadow: '#000' }); ly += 10; }
    Font.draw(ctx, tr(warpMode ? 'mapHelpWarp' : view.zoom ? 'mapHelpZoom' : 'mapHelp'), cx, ly + 11, '#7c7c8c', { align: 'center' });
  }

  // ---------------- Testmodus: direkt zu Meilensteinen springen (Titel → TESTMODUS) ----------------
  // Jeder Meilenstein setzt Relikte, besiegte Bosse, Stufe, Gold und Ausrüstung so, wie man sie dort ungefähr hätte, und startet
  // im passenden Raum. Ältere Szenen gelten als gesehen (die aktuelle Szene je Figur spielt noch), Einzelstücke als gefunden,
  // Warpkammern der erreichten Regionen sind frei. Gespeichert wird in eigene Plätze (nachtmahr.test.*, die Adresse bekommt ?test,
  // damit auch ein wieder geöffneter Browser im Test weiterspielt); TESTMODUS BEENDEN lädt ohne ?test mit dem echten Spielstand.
  const MS_ITEMS = [[], ['tentling', 'potion'], ['batcard', 'leather', 'potion', 'potion'], ['silver', 'potion'],
    ['chain', 'heartamulet', 'book_spirit', 'map'], ['bloodrune', 'book_hellfire', 'elixir'], ['mirror', 'fairy', 'book_soulsteal', 'elixir', 'elixir'], ['dragonfang']];
  const MILESTONES = [ // at: Zielraum, lv, gold, relics, bosses (Regions-ids), name: [i18n-Schlüssel, Argument]
    { at: [0, 0], lv: 1, gold: 0, relics: [], bosses: [], name: ['msGate'] },
    { at: [0, 1], lv: 4, gold: 3000, relics: ['jump2'], bosses: [], name: ['msRelic', () => tr('relic_jump2')] },
    { at: [0, -1], lv: 7, gold: 6000, relics: ['jump2', 'dash'], bosses: [0], name: ['msBeaten', () => bossName(0)] },
    { at: [1, -1], lv: 11, gold: 9000, relics: ['jump2', 'dash', 'ring', 'wolf', 'wall'], bosses: [0, 1], name: ['msBeaten', () => bossName(1)] },
    { at: [2, -1], lv: 15, gold: 15000, relics: ['jump2', 'dash', 'ring', 'wolf', 'wall', 'breaker'], bosses: [0, 1, 2], name: ['msBeaten', () => bossName(2)] },
    { at: ['sun', -1], lv: 19, gold: 20000, relics: ['jump2', 'dash', 'ring', 'wolf', 'wall', 'breaker', 'bat'], bosses: [0, 1, 2, 'sun'], name: ['msBeaten', () => bossName('sun')] },
    { at: [0, 1], lv: 23, gold: 25000, relics: RELICS, bosses: [0, 1, 2, 'sun', 'expo'], name: ['msSeals'] },
    { at: [3, -1], lv: 28, gold: 30000, relics: RELICS, bosses: [0, 1, 2, 'sun', 'expo'], name: ['msBefore', () => bossName(3)] },
  ];
  const msName = (m) => tr(m.name[0], m.name[1] ? m.name[1]() : '');
  const msItems = (n) => MS_ITEMS.slice(0, n + 1).flat();
  function enterTest() { // in die Test-Spielstände wechseln, ?test in die Adresse (der echte Spielstand bleibt, wie er war)
    if (testing) return;
    testing = true; setKeys();
    try { const u = new URL(location.href); u.searchParams.set('test', ''); history.replaceState(null, '', u.toString().replace(/=(?=&|$)/g, '')); } catch (e) { /* ohne History */ }
  }
  function startTest(n) { // Zustand im Speicher setzen; Rückgabe: Zielraum für Game.newGame
    enterTest();
    return fillMilestone(n);
  }
  // Minispiele aus dem Titel: eigener Spielstand, beim allerersten Mal auf dem letzten Meilenstein angelegt (alle Relikte, fünf Siegel,
  // also auch alle fünf Schläfer wach) – danach bleibt, was man dort geschafft hat (Ebenen, Strecken, Truhen)
  function startFree() {
    free = true; setKeys(); loadState();
    const n = MILESTONES.length - 1;
    if (!flag.mini_init) { fillMilestone(n); flag.mini_init = 1; save(); }
    return n;
  }
  function leaveFree() { if (!free) return; free = false; setKeys(); loadState(); } // zurück zum echten (oder Test-)Spielstand
  function fillMilestone(n) {
    const m = MILESTONES[n];
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(RESUME_KEY); } catch (e) { /* privat */ }
    seen = {}; boss = {}; mini = {}; warp = {}; vessel = {}; relic = {}; crack = {}; flag = { curse: 1 }; inv = {}; eq = {}; famx = {}; best = {};
    for (const k of m.relics) relic[k] = 1;
    const reached = new Set(['arrival', 0, ...m.bosses, ref(m.at) && S()[ref(m.at).s].id]);
    for (const id of m.bosses) { const s = sIdx(id); if (s >= 0) boss[roomKey(s, mainCount(s) - 1)] = 1; }
    if (m.relics.includes('breaker')) for (const k of ['kanal', 'schatz', 'verlies']) crack[k] = 1;
    for (const id of msItems(n)) {
      inv[id] = (inv[id] || 0) + 1;
      const g = GEAR[id];
      if (g.slot) eq[g.slot] = id; // jeweils das zuletzt erreichte Teil anlegen
      if (FINDS.some(f => f[1] === id) || BOSS_LOOT.some(f => f[1] === id)) flag['find_' + id] = 1;
    }
    for (const c of allChambers()) if (c.kind === 'warp' && reached.has(S()[c.s].id)) warp[c.key] = 1;
    for (const who of WHO) { // ältere Szenen gesehen, die aktuelle bleibt
      const list = BEATS.filter(b => b.who === who && b.when());
      list.slice(0, -1).forEach(b => { flag['story_' + b.id] = 1; });
    }
    if (inv.tentling) flag.story_tent3 = 1; // der Neffe ist schon dabei
    save();
    const a = ref(m.at);
    return { s: a.s, r: a.r };
  }
  function finishTest(n) { // nach Game.newGame: Stufe, Gold, volle Energie
    const m = MILESTONES[n], p = W.player;
    Object.assign(rpg, { lv: m.lv, exp: expFor(m.lv), kills: 0, frames: 0 });
    W.score = m.gold; W.nextLife = (Math.floor(m.gold / 20000) + 1) * 20000;
    applyHp(p); p.hp = p.maxHp; mp = mpMax(); p.hearts = Math.max(p.hearts, 20);
    if (!free) selfCheckLog(); // Testmodus: Selbsttest in die Konsole
  }
  function drawMilestones(ctx, t, sel) {
    const cx = View.cx, lx = cx - Math.min(140, View.w / 2 - 12), rx = cx + Math.min(140, View.w / 2 - 12);
    panel(ctx, tr('testMode'), '#58f898');
    MILESTONES.forEach((m, i) => {
      const y = 36 + i * 17, on = i === sel;
      if (on) { ctx.fillStyle = 'rgba(88,248,152,0.14)'; ctx.fillRect(lx - 4, y - 3, rx - lx + 8, 15); if ((t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx - 2, y); }
      Font.draw(ctx, msName(m), lx + 10, y, on ? '#fcfcfc' : '#a8a8b8', { shadow: '#000' });
      Font.draw(ctx, 'LV ' + m.lv, rx, y, on ? '#58f898' : '#5c7c6c', { align: 'right', shadow: '#000' });
      RELICS.forEach((k, j) => { ctx.fillStyle = m.relics.includes(k) ? RELIC_COL[k] : '#2c2838'; ctx.fillRect(lx + 10 + j * 7, y + 9, 5, 3); }); // Relikte
      ctx.fillStyle = '#c89020'; for (let j = 0; j < m.bosses.length; j++) ctx.fillRect(lx + 50 + j * 6, y + 9, 4, 3); // Siegel
    });
    const m = MILESTONES[sel], items = [...new Set(msItems(sel))].map(itemName).join(', ');
    wrap(items || '-', rx - lx).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, cx, 176 + i * 10, '#fce0a8', { align: 'center', shadow: '#000' }));
    Font.draw(ctx, m.gold + ' G', cx, 198, '#f8b800', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('testNoSave'), cx, 210, '#fc7460', { align: 'center' });
    Font.draw(ctx, tr('testHelp'), cx, 222, '#7c7c8c', { align: 'center' });
  }

  // Test-Werkzeugkasten (Pause → TEST-WERKZEUGE, nur im Testmodus): ↑↓ wählt, Sprung führt aus, Start zurück
  const TOOLS = ['god', 'relics', 'gear', 'lv', 'gold', 'warps', 'reveal', 'boss', 'milestones', 'ending', 'check'];
  const tools = { sel: 0, msg: '' };
  let god = false;
  if (on) { const hurt = Player.prototype.hurt; Player.prototype.hurt = function (...a) { return god ? false : hurt.apply(this, a); }; } // unverwundbar (Stürze zählen weiter)
  function toolsInput(P) { // 'back', 'milestones' oder null
    if (P.start) return 'back';
    const n = TOOLS.length;
    if (P.up || P.down) { tools.sel = (tools.sel + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
    if (!(P.jump || P.attack)) return null;
    const id = TOOLS[tools.sel], p = W.player;
    Audio8.sfx('item');
    if (id === 'god') god = !god;
    else if (id === 'relics') { for (const k of RELICS) relic[k] = 1; save(); }
    else if (id === 'gear') { // alles Anlegbare ins Inventar, je Platz das Stärkste anlegen (Vertraute nur ins Inventar), dazu Tränke
      const power = (g) => (g.atk || 0) * 2 + (g.def || 0) * 2 + (g.hp || 0) / 2 + (g.mp || 0) / 4 + (g.regen || 0) + (g.luck || 0) + (g.greed || 0);
      for (const k in GEAR) {
        const g = GEAR[k]; if (!g.slot) continue;
        inv[k] = Math.max(inv[k] || 0, 1);
        if (g.slot !== 'fam' && (!eq[g.slot] || power(g) > power(GEAR[eq[g.slot]]))) eq[g.slot] = k;
      }
      for (const k of DRINKS) inv[k] = Math.max(inv[k] || 0, 9);
      applyHp(p); p.hp = p.maxHp; save();
    }
    else if (id === 'lv') { rpg.lv = Math.min(MAXLV, rpg.lv + 5); rpg.exp = expFor(rpg.lv); applyHp(p); p.hp = p.maxHp; mp = mpMax(); }
    else if (id === 'gold') W.score += 10000;
    else if (id === 'warps') { for (const c of allChambers()) if (c.kind === 'warp') warp[c.key] = 1; save(); }
    else if (id === 'reveal') { for (const r of castle()) { const set = seen[r.key] || (seen[r.key] = new Set()); for (let i = 0; i < r.cw * r.ch; i++) set.add(i); } save(); }
    else if (id === 'boss') {
      const b = W.ents.find(e => e.kind === 'boss');
      if (!b && !W.room.arena) { tools.msg = tr('toolNoBoss'); Audio8.sfx('wall'); return null; }
      W.ents = W.ents.filter(e => e.kind !== 'boss'); W.boss = null;
      if (!bossBeaten()) { tools.msg = tr('toolNoBoss'); return null; }
    }
    else if (id === 'milestones') return 'milestones';
    else if (id === 'ending') return 'ending'; // Ende im Schloss-Modus ansehen (Epilog, Ergebnis, Neues Spiel+)
    else if (id === 'check') { const r = selfCheckLog(); tools.msg = r.length ? tr('checkBad', r.length) : tr('checkOk'); return null; }
    tools.msg = tr('toolDone', tr('tool_' + id));
    return null;
  }
  function drawTools(ctx, t) {
    const cx = View.cx, lx = cx - Math.min(120, View.w / 2 - 16), rx = cx + Math.min(120, View.w / 2 - 16);
    panel(ctx, tr('testTools'), '#58f898');
    TOOLS.forEach((id, i) => {
      const y = 36 + i * 13, on = i === tools.sel;
      if (on) { ctx.fillStyle = 'rgba(88,248,152,0.14)'; ctx.fillRect(lx - 4, y - 3, rx - lx + 8, 12); if ((t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx - 2, y - 1); }
      Font.draw(ctx, tr('tool_' + id), lx + 10, y, on ? '#fcfcfc' : '#a8a8b8', { shadow: '#000' });
      if (id === 'god') Font.draw(ctx, tr(god ? 'on' : 'off'), rx, y, god ? '#58f898' : '#7c7c8c', { align: 'right', shadow: '#000' });
    });
    Font.draw(ctx, 'LV ' + rpg.lv + '   GOLD ' + W.score + '   ' + tr('castleRelicCount', RELICS.filter(k => rel(k)).length, RELICS.length), cx, 180, '#c8c8d8', { align: 'center', shadow: '#000' });
    if (tools.msg) Font.draw(ctx, tools.msg, cx, 196, '#58f898', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('testHelp'), cx, 222, '#7c7c8c', { align: 'center' });
  }
  // Selbsttest: Karte ohne Überlappung, Türen und Figuren auf Boden mit Platz darüber, Funde nicht in der Wand, alle Verbindungen
  // finden ihre Räume, alle Texte vorhanden. Im Testmodus beim Start eines Meilensteins und im Werkzeugkasten (Ergebnis in der Konsole)
  function selfCheck() {
    const out = [], used = new Map();
    for (const r of castle()) for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) {
      const k = (r.ax + x) + ',' + (r.ay + y);
      if (used.has(k) && used.get(k) !== r.key) out.push('Karte: ' + r.key + ' überlappt ' + used.get(k));
      used.set(k, r.key);
    }
    const ground = (def, x, y) => x >= 0 && x < def.w && y >= 1 && y + 1 < def.h && SOLID.includes(def.grid[y + 1][x]) && !SOLID.includes(def.grid[y][x]) && !SOLID.includes(def.grid[y - 1][x]);
    S().forEach((st, s) => st.rooms.forEach((def, r) => {
      for (const d of doorsOf(s, r)) if (d.place && typeof d.place === 'object' && !isEdge(d.place) && d.place.px === undefined && !(ground(def, d.place.x, d.place.y) && ground(def, d.place.x + 1, d.place.y))) out.push('Tür ohne Boden/Platz: ' + roomKey(s, r) + ' ' + d.place.x + ',' + d.place.y);
      for (const d of doorsOf(s, r)) { // Randausgänge: am Rand Boden und Kopffreiheit, Schächte offen
        const pl = d.place; if (kindOf(def, pl) === 'up') out.push('↑-Tür (soll es nicht mehr geben): ' + roomKey(s, r) + ' ' + JSON.stringify(pl));
        if (!isEdge(pl)) continue;
        const open = (x, y) => x >= 0 && x < def.w && y >= 0 && y < def.h && !SOLID.includes(def.grid[y][x]);
        const where = roomKey(s, r) + ' ' + JSON.stringify(pl);
        if (pl.e === 'L' || pl.e === 'R') { const x = pl.e === 'L' ? 0 : def.w - 1; if (!(ground(def, x, pl.y) && open(x, pl.y - 1))) out.push('Seitenausgang ohne Boden/Platz: ' + where); }
        else if (isHatch(d)) { // Klappe: darunter bzw. darüber frei, Hebel auf Boden
          const [y0, y1] = hatchRows(def, pl), T0 = pl.e === 'T';
          if (![0, 1].every(k => T0 ? open(pl.x + k, y1 + 1) && open(pl.x + k, y1 + 2) : !open(pl.x + k, y0) && open(pl.x + k, y0 - 1) && open(pl.x + k, y0 - 2))) out.push('Klappe ohne Platz: ' + where);
          if (!d.gate.far) { const lx = Math.floor(pl.lever), ly = T0 ? pl.lrow : y0 - 1; if (!ground(def, lx, ly)) out.push('Hebel ohne Boden: ' + where); }
          continue;
        }
        else if (pl.e === 'T') { if (![0, 1].every(k => open(pl.x + k, 0) && open(pl.x + k, 1))) out.push('Schacht oben zu: ' + where); }
        else if (![0, 1].every(k => open(pl.x + k, def.h - 1) && open(pl.x + k, def.h - 2))) out.push('Schacht unten zu: ' + where);
        if (pl.e === 'B' && d.gate && Object.keys(d.gate).some(k => k !== 'oneway' && k !== 'back')) out.push('Schacht unten mit Sperre (man fiele ins Leere): ' + where); // Einbahn sperrt nichts
      }
      for (const a of r === 0 && s === 0 ? shaftAudit() : []) if (!a.ok) out.push('Schacht nach oben ohne Aufstieg (oneway fehlt?): ' + a.room + ' x' + a.x);
    }));
    for (const [A, , B] of LINKS) if (!ref(A) || !ref(B)) out.push('Verbindung ohne Raum: ' + JSON.stringify([A, B]));
    for (const b of BEATS) { const a = ref(b.at[0]); if (!a) out.push('Szene ohne Raum: ' + b.id); else if (!ground(S()[a.s].rooms[a.r], b.at[1], b.at[2])) out.push('Figur ohne Boden: ' + b.id); }
    for (const [R, id, x, y] of FINDS) { const a = ref(R); if (!a) out.push('Fund ohne Raum: ' + id); else if (SOLID.includes(S()[a.s].rooms[a.r].grid[y][x])) out.push('Fund in der Wand: ' + id); }
    const need = ['actNo', 'actPrologue', 'actWest', 'wingWest', 'wingWestShort', 'mapMain', 'mapSide', 'castlePlan', 'castleVines', 'castleVinesGo', 'patF0', 'patF1', 'patF2', 'patF3', 'patSignT', 'patSign', 'patFlip', 'patCellar', 'npcCook', 'cookTitle', 'cookHi', 'cookHiWE', 'cookSold', 'cookOwned', 'cookPoor', 'cookThanks1', 'cookThanks2', 'cookThanks3', 'cookEat1', 'cookEat2', 'cookEat3',
      'mondIn', 'mondClosed', 'mondBack', 'mondLand', 'mondSignT', 'mondSign', 'bossMond', 'bossMondHalf', 'bossMondNew', 'bossMondNote', 'banter_bossMond', 'beast_Mondkalb', 'beastD_Mondkalb', 'beastD_MannImMond', 'item_mondstein', 'itemD_mondstein', 'ach_landung', 'achD_landung', 'ach_mond', 'achD_mond', 'sternSignT', 'sternSign', 'bossStern', 'bossSternBear', 'bossSternScorp', 'bossSternStamp', 'bossSternOk', 'bossSternNote', 'banter_bossStern', 'beast_Sternschnuppe', 'beastD_Sternschnuppe', 'beast_Astrolab', 'beastD_Astrolab', 'beastD_Sternbild', 'item_orrery', 'itemD_orrery', 'ach_stern', 'achD_stern', 'ach_orrery', 'achD_orrery', 'optSpeed', 'optSpeedH', 'taktTitle', 'taktHi', 'taktHelp', 'taktPerfect', 'taktGood', 'taktMiss', 'taktScore', 'taktCombo', 'taktBest', 'taktAcc', 'taktMax', 'taktNewBest', 'taktS', 'taktA', 'taktB', 'taktC', 'ach_takt', 'achD_takt', 'optBloom', 'optBloomH', 'chgFeel', 'chgExpress2', 'dodgePerfect', 'ach_konter', 'achD_konter', 'ach_dodge', 'achD_dodge', 'laufStamp', 'laufLocked', 'laufDone', 'chefSignT', 'chefSign', 'bossChef', 'bossChefCall', 'bossChefWait', 'bossChefHold', 'bossChefPatience', 'bossChefBack', 'bossChefStand', 'bossChefChair', 'bossChefCrit', 'bossChefNote', 'banter_bossChef', 'beastD_Schreibtisch', 'item_goldstempel', 'itemD_goldstempel', 'ach_chef', 'achD_chef', 'ach_lauf', 'achD_lauf', 'kantMenuT', 'kantMenuWE', 'eatPop', 'buffEnd', 'regSignT', 'regSign', 'ablageP', 'ablageLab', 'outboxLab', 'ordnerDead', 'chgTrakt', 'chgSchimmel', 'chgKeller', 'chgExpress', 'chgPost', 'postSignT', 'postSign', 'paketSignT', 'paketSign', 'paketBack', 'briefDead', 'nachDead', 'portoHit', 'bossFrank', 'bossFrankRoll', 'bossFrankStamp', 'bossFrankRage', 'bossFrankCrit', 'bossFrankNote', 'banter_bossFrank', 'beast_Brief', 'beastD_Brief', 'beast_Nachnahme', 'beastD_Nachnahme', 'beastD_Frankiermaschine', 'item_posthorn', 'itemD_posthorn', 'ach_post', 'achD_post', 'expIn', 'expClosed', 'expSign', 'expStamps', 'expBoost', 'expWait', 'expArrive', 'expDone', 'expPerfect', 'expFlap', 'expGrate', 'expFolder', 'ach_express', 'achD_express', 'rrStuck', 'kellerSignT', 'kellerSign', 'bossReiss', 'bossReissShout', 'bossReissJam', 'bossReissRage', 'bossReissBonk', 'bossReissCrit', 'bossReissNote', 'banter_bossReiss', 'beastD_Reisswolf', 'ach_reiss', 'achD_reiss', 'item_reisszahn', 'itemD_reisszahn', 'banter_bossAmt', 'amtPile0', 'amtPile1', 'amtPile2', 'amtPile3', 'bossAmt', 'bossAmtNote', 'bossAmtShout', 'bossAmtRage', 'amtMark', 'npcClerk', 'amtSignT', 'amtSign', 'chgAmt', 'portrait0', 'portrait1', 'portrait2', 'banter_boss1', 'banter_boss2', 'banter_boss3', 'banter_boss4', 'banter_bossKraken', 'banter_bossTentacle', 'banter_bossKnight', 'banter_bossTrap', 'banter_bossWitch', 'banter_bossConductor', 'banter_bossDoppel', 'banter_bossAwakened', 'banter_bossGolem', 'secNew', 'secNewHelp', ...RECENT.map(([, k]) => k), 'chgBanter', 'famSay_bat', 'famSay_fairy', 'famSay_tent', 'npcLib', 'npcSpeed', 'npcBones', 'npcChicken', 'npcBarber', 'npcCarto', 'equipTitle', 'shopTitle', 'spellTitle', 'testMode', 'mapOverlayHelp', 'mapOverlayHelpT', 'optGuide', 'optGuideH'];
    for (const id in GEAR) need.push('item_' + id, 'itemD_' + id);
    for (const b of BEATS) { if (b.lines !== false) need.push('story_' + b.id); need.push('story_' + (b.again || b.id) + 'Again'); }
    for (const id of SPELL_IDS) need.push('spell_' + id);
    for (const id of TOOLS) need.push('tool_' + id);
    for (const k of RELICS) need.push('relic_' + k, 'relicD_' + k);
    need.push('story_epilogue', 'endTitle', 'endNgPlus', 'endCredits', ...RANKS.map(([, r]) => 'endRank' + r));
    need.push('beastTitle', 'beastCount', 'beastUnknown', 'beastNew', 'shopBuy', 'shopSell', 'shopSold', 'shopNothing');
    for (const k of BEASTS) { need.push('beastD_' + k); if (!BEAST_BOSS[k]) need.push('beast_' + k); }
    need.push('npcPrisoner', 'npcConcierge', 'concTitle', 'concHi', 'concSold', 'concOwned', 'concPoor', 'concThanks1', 'concThanks2', 'concThanks3', 'gramoTitle', 'gramoHi',
      'gramoPlay', 'gramoMissing', 'gramoNow', 'gramoHelp', 'hotelSign', 'boardTitle', 'formBack', 'whereWitch',
      'bossConductor', 'bossConductorNote', 'bossConductorShout', 'bossConductorRage', 'castleLocked13', 'dashKey',
      'liftLocked', 'liftOpen', 'needRelic', 'subNone', 'subNoHearts', 'bossDoppel', 'bossDoppelNote', 'bossDoppelShout', 'bossDoppelRage', 'famSay_shadow', 'questTitle', 'questDone', 'questNone', 'questFrom', 'kaleidoForm', 'bossAwakened', 'bossAwakenedNote', 'bossAwakenedShout', 'bossAwakenedRage', 'labCut', 'bossGolem', 'bossGolemNote', 'bossGolemShout', 'bossGolemRage', 'castleDrown', 'castleDrownTest');
    for (const q of QUESTS) need.push('quest_' + q.id, 'questHint_' + q.id);
    for (const a of ACH) need.push('ach_' + a.id, 'achD_' + a.id);
    if (typeof Mahr !== 'undefined') for (const d of Mahr.LIST) { need.push('mahr_' + d.id, 'mahrD_' + d.id); if (!BEAST_SET.has(d.from)) out.push('Mahr ohne Bestiarium-Eintrag: ' + d.id); }
    need.push('arenaTitle', 'arenaLine', 'arenaT1', 'arenaT2', 'arenaT3', 'arenaLockLv', 'arenaLockPrev', 'arenaBest', 'arenaWaves', 'arenaWave', 'arenaGold', 'arenaWin', 'arenaThumb', 'arenaQuip0', 'arenaQuip1', 'arenaQuip2', 'arenaQuip3', 'ach_arena', 'achD_arena', 'champ_flamme', 'champ_eile', 'champ_panzer', 'champ_spalt', 'champHunt', 'gwAngel', 'gwTitle', 'gwLabel', 'gwTier_good', 'gwTier_mid', 'gwTier_bad', 'gwUp', 'gwDown', 'gwNoGold', 'gwPerk_good', 'gwPerk_bad', 'opferTitle', 'opferLine', 'opfer_atk', 'opfer_hp', 'opfer_mp', 'opferMax', 'opferBack', 'ach_saint', 'achD_saint', 'ach_fiend', 'achD_fiend', 'optGore', 'optGoreH', 'gw_pruefer_q', 'gw_pruefer_a', 'gw_pruefer_b', 'gw_pruefer_ra', 'gw_pruefer_rb', 'gw_bein_q', 'gw_bein_a', 'gw_bein_b', 'gw_bein_ra', 'gw_bein_rb', 'gw_gast_q', 'gw_gast_a', 'gw_gast_b', 'gw_gast_ra', 'gw_gast_rb', 'gw_waisen_q', 'gw_waisen_a', 'gw_waisen_b', 'gw_waisen_ra', 'gw_waisen_rb', 'gw_antrag_q', 'gw_antrag_a', 'gw_antrag_b', 'gw_antrag_ra', 'gw_antrag_rb', 'gw_kalb_q', 'gw_kalb_a', 'gw_kalb_b', 'gw_kalb_ra', 'gw_kalb_rb', 'champWin', 'champTip', 'ach_champs', 'achD_champs', 'chgKanal', 'chgStollen', 'chgKuppel', 'chgKammer', 'hintRopeUp', 'hintRopeHold', 'hintRopeDown', 'hintTrolley', 'hintTrolley2', 'hintHand', 'npcBell', 'npcGuide', 'npcClock', 'newHere', 'chgZeiger', 'chgDoorZeiger', 'chgKlamm', 'chgDoorKlamm', 'chgGlocken', 'chgDoorGlocken', 'hintKuckuck', 'bossKuckuck', 'bossKuckuckShout', 'bossKuckuckBonk', 'bossKuckuckRage', 'bossKuckuckDie', 'bossKuckuckNote', 'banter_bossKuckuck', 'beastD_Kuckucksuhr', 'ach_kuckuck', 'achD_kuckuck', 'item_kuckucksfeder', 'itemD_kuckucksfeder', 'chgKuckuck', 'chgDoorKuckuck'); // Glockenstuhl, Tropfsteinklamm, Zeigerkammer, NEU-Markierung, Kuckucksuhr
    need.push('vb_look', 'vb_take', 'vb_use', 'vb_talk', 'vbS_look', 'vbS_take', 'vbS_use', 'vbS_useWith', 'vbS_talk', 'vbBack', 'vbEmpty', 'dg_gardine', 'dg_angel', 'dg_katze', 'dg_unke', 'dg_brett', 'dg_turm', 'dl_gardine', 'dl_angel', 'dl_katze', 'dl_katze2', 'dl_unke', 'dl_unke2', 'dl_brett', 'dl_brett2', 'dl_turm', 'dt_gardine', 'dTakeAngel', 'dt_katze', 'dt_unke', 'dTakeKlammer', 'dt_brett2', 'dt_turm', 'dr_gardine', 'dr_gardineA', 'dr_katze', 'dMiau', 'dr_brett', 'dr_turm', 'dr_turmA', 'dr_angel', 'dUnkeSchlaf', 'dUnkeHallo', 'dQ1', 'dA1', 'dQ2', 'dA2', 'dA2b', 'dQ3', 'dA3', 'dA3b', 'dQ4', 'dA4', 'dCombine', 'dNoHook', 'dFishBoot', 'dUnkeStiefel', 'dFishBall', 'dUnkeBall', 'dFishNone', 'dClipUnke', 'dCatBoot', 'dCatGold', 'dBallKatze', 'dPrinz1', 'dPrinz2', 'dPrinzH', 'dPrinz3', 'dNoKram', 'dNo1', 'dNo2', 'dNo3', 'dNo4', 'item_angel', 'itemD_angel', 'item_klammer', 'itemD_klammer', 'item_angelhaken', 'itemD_angelhaken', 'item_stiefel', 'itemD_stiefel', 'item_goldkugel', 'itemD_goldkugel', 'item_froschring', 'itemD_froschring', 'ach_froschkoenig', 'achD_froschkoenig');
    need.push('bossGaukler', 'epi_bossGaukler', 'bossGauklerNote', 'beastD_Lunatus', 'gauklerHallo', 'gauklerWut', 'gauklerTipp', 'gauklerKappe', 'item_schellenkappe', 'itemD_schellenkappe', 'ach_gaukler', 'achD_gaukler', 'banter_bossGaukler');
    need.push('umlandBurg', 'burgR0', 'burgR1', 'burgR2', 'burgR3', 'burgR4', 'burgR5', 'burgR6', 'npcKnacks', 'burgHilfe', 'burgKey', 'burgBigKey', 'burgKreisel', 'burgFund', 'burgLocked', 'burgBigLocked', 'burgShutNote', 'burgShutOpen', 'burgSolved', 'burgUnlock', 'burgOhnmacht', 'burgBall', 'burgNeu', 'sub_kreisel', 'ach_burg', 'achD_burg', 'burgKnacks1', 'burgKnacks2', 'burgKnacks3');
    need.push('bossBurg', 'burgBossTipp', 'burgBossRuf', 'burgBossSieg', 'ach_burgboss', 'achD_burgboss', 'burgBossHallo', 'burgBossWieder');
    need.push('castleSideSafe', 'umlandDorf', 'npcWirtin', 'npcBuerger', 'npcEulalia', 'story_wirtin', 'story_wirtinAgain', 'story_buerger', 'story_buergerAgain', 'story_buergerq2', 'story_buergerq2Again', 'story_eulalia', 'story_eulaliaAgain', 'story_eulalia2', 'story_eulalia2Again', 'item_unkenkrone', 'itemD_unkenkrone', 'item_book_donner', 'itemD_book_donner');
    need.push('kunst_eis', 'kunst_blitz', 'kunst_sterne', 'gargNote', 'wacheNote', 'spinneNote', 'frostNote', 'froschNote', 'wetterNote', 'wetterCrow', 'sargNote', 'sargGrumble', 'pfadTitel', 'pfadGleis', 'pfadEinsteigen', 'pfadHilfe', 'pfadNeu', 'pfadA', 'pfadL1', 'pfadL2', 'pfadL3', 'pfadL4', 'pfadS', 'pfadG', 'pfadF', 'pfadZug', 'pfadBetreten', 'pfadTaler', 'pfadTalerAlle', 'pfadKurs', 'pfadMitte', 'pfadZiel', 'pfadBonus', 'pfadSchluessel', 'pfadGeheim', 'pfadGlocke', 'ach_insel', 'achD_insel', 'ach_taler', 'achD_taler', 'umlandPalast', 'bossWaechter', 'epi_bossWaechter', 'bossWaechterNote', 'beastD_Granitus', 'waechterOhne', 'waechterWut', 'waechterTipp', 'waechterTipp2', 'item_hellebarde', 'itemD_hellebarde', 'ach_palast', 'achD_palast', 'banter_bossWaechter', 'umlandTitel', 'umlandBahnhof', 'umlandHuette', 'umlandHoehle', 'umlandGrab', 'umlandBetreten', 'umlandZug', 'umlandGraben', 'umlandEinsteigen', 'umlandGleis', 'umlandHilfe', 'umlandKampf', 'umlandLeer', 'umlandDu', 'grabFund', 'npcWalburga', 'walburgaAgain', 'story_walburga', 'kapelleHoer', 'kapelleOle', 'kapelleBuff', 'kapelleEnd', 'bossTheo', 'epi_bossTheo', 'bossTheoNote', 'bossTheoTip', 'beastD_Theobald', 'item_schaufel', 'itemD_schaufel', 'theoFeierabend', 'theoWut', 'theoFest', 'bossWalross', 'epi_bossWalross', 'bossWalrossNote', 'bossWalrossTip', 'beastD_Waldemar', 'item_strickschal', 'itemD_strickschal', 'walrossWach', 'walrossWut', 'walrossSpeck', 'walrossHatschi', 'orakelIn', 'orakelArm', 'orakelTitel', 'orakelSieht', 'orakel_vessel', 'orakel_mini', 'orakel_room', 'orakelWo', 'orakelKarte', 'orakelLeer', 'orakelJ1', 'orakelJ2', 'orakelJ3', 'orakelJ4', 'orakelJ5', 'orakelJ6', 'budeTitel', 'budeSchild', 'budeIn', 'budeArm', 'budeLos', 'budePunkte', 'budeZeit', 'budeEnde', 'budeBest', 'budeRekord', 'budeWeiter', 'budeNix', 'budeTrost', 'budeHerz', 'budeGold', 'budeKoenig', 'budeOma', 'budeAlle', 'npcKuester', 'story_kuester', 'story_kuesterAgain', 'story_kuester2', 'story_kuester2Again', 'kollekteN', 'beutelBitte', 'beutelDanke', 'beutelZurueck', 'sub_quietsch', 'sub_flasche', 'bossOlm', 'epi_bossOlm', 'bossOlmNote', 'bossOlmTip', 'beastD_Gustav', 'banter_bossOlm', 'olmBack', 'olmWut', 'bossHahn', 'epi_bossHahn', 'bossHahnNote', 'bossHahnTip', 'beastD_Kasimir', 'banter_bossHahn', 'hahnCrow', 'hahnSturm', 'bossSchrank', 'epi_bossSchrank', 'bossSchrankNote', 'bossSchrankTip', 'beastD_Kunibert', 'banter_bossSchrank', 'schrankSpit', 'schrankMotten', 'bossVitrina', 'epi_bossVitrina', 'bossVitrinaNote', 'bossVitrinaTip', 'beastD_Vitrina', 'banter_bossVitrina', 'vitrinaCaught', 'vitrinaStare', 'vitrinaRage', 'bossDiva', 'epi_bossDiva', 'bossDivaNote', 'bossDivaTip', 'beastD_Primadonna', 'banter_bossDiva', 'divaApplaus', 'divaBravo', 'divaZugabe', 'bossAngler', 'epi_bossAngler', 'bossAnglerNote', 'bossAnglerTip', 'beastD_AnglerFisch', 'banter_bossAngler', 'bossHund', 'epi_bossHund', 'bossHundNote', 'bossHundTip', 'banter_bossHund', 'hundWau', 'updateReady', 'famSay_dog', 'walzerNote', 'walzerOuch', 'kuecheNote', 'kuecheHi', 'kuecheTab', 'kuecheHelp', 'kuecheMissing', 'kuecheAgain', 'kuecheReady', 'kuecheEaten', 'kuecheFirst', 'kuecheLoot', 'kuecheLck', 'bossHauptmann', 'epi_bossHauptmann', 'bossHauptmannNote', 'bossHauptmannTip', 'banter_bossHauptmann');
    need.push('castleRoomSave', 'castleRoomWarp', 'nearSave', 'nearWarp', 'warpShort', 'warpShortP', 'warpShort2', 'travelSaves', 'mapPortal', 'gateNext', 'mapSave', 'mapWarp');
    if (hasTraum()) { // Geschichte: Feuer, Schläfer, Aufgabenseite
      need.push(...Traum.keys(), 'feuerUp', 'mapFire', 'npcTurm', 'npcBrunnen', 'npcBild', 'npcBau', 'npcGarten', 'npcWach', 'taskTitle', 'taskMain', 'taskSide', 'taskTrack', 'taskToast', 'taskBack', 'taskHelp', 'taskTip', 'castleGoalQuest', 'taskReturn', 'story_epilogueDream', ...Object.keys(DREAM_AT).map(k => 'story_' + k + 'Dream'));
      out.push(...Traum.check(R => { const a = ref(R); return a && S()[a.s].rooms[a.r]; }));
      for (const q of QUESTS) if (!questGoal(q)) out.push('Auftrag ohne Ziel: ' + q.id);
    }
    need.push('kegelTip', 'kegelN', 'kegelRow', 'kegelAll', 'leuchterNote', 'leuchterPop', 'lightNote', 'lightPop', 'lightRest', 'statueNote', 'statueKollege', 'statuePit', 'statueCrash', 'reliefPop', 'mirrorNote', 'mirrorPop', 'mirrorStone', 'bellNote', 'steamNote', 'dawnShout', 'dawnNote', 'dawnPop', 'kegelNote', 'kegelRinne', 'kegelFoul', 'kegelVon', 'kegelMurr0', 'kegelMurr1', 'kegelMurr2', 'kegelMurr3', 'kegelSchild0', 'kegelSchild1', 'leiseNote', 'leiseWin', 'pst'); // Würze
    need.push('kunst_wucht', 'kunst_kreuz', 'kunst_blut', 'kunst_feuer', 'kunst_reissen', 'kunstFirst', 'mimicNote', 'mimicWin');
    need.push('arenaDaily', 'arenaDailyDone', 'arenaDailyWin', ...Arena.MODS.map(m => 'mod_' + m));
    need.push('rauschTitle', 'rauschLine', 'rauschGo', 'rauschWait', 'rauschLock', 'rauschBest', 'rauschMost', 'rauschHud', 'rauschOut', 'rauschHeal', 'rauschWin');
    need.push('huhnTitle', 'huhnLine', 'huhnCount', 'huhnGot', 'huhnTip', 'huhnNext', 'huhnPay', 'huhnBaron', 'huhnDone', 'huhnHome', ...Huhn.PAY.map((n, i) => 'huhnRew' + i), ...Huhn.SPOTS.map((h, i) => 'huhnR' + i));
    for (const h of Huhn.SPOTS) if (!Castle.side[h[0]]) out.push('Goldhuhn ohne Raum: ' + h[0]);
    need.push('boltHint', 'boltOpen', 'boltFar0', 'boltFar1', 'boltFar2', ...BOLTS.map(b => 'boltSay_' + b[0]));
    need.push('castleBossCount', 'castleGoalBoss', 'pauseTravel', 'bounty', 'duelStun', 'duelTip', 'duelLast', 'duelLine0', 'duelLine1', 'duelLine2', 'duelLine3', 'duelTitle', 'duelTime', 'duelHits', 'duelStuns', 'duelBonus', 'duelVS', 'duelVA', 'duelVB', 'duelVC', 'runTip', 'travelTip', 'bountyTitle', 'travelRoom', 'mahrTitle', 'mahrCount', 'mahrRuf', 'mahrBann', 'mahrHelp', 'mahrSwap', 'mahrOn', 'mahrFrom', 'mahrUnknown', 'mahrGot', 'mahrFirst', 'mahrDodge', 'crit', 'chgMahr');
    { // Erreichbarkeit: vom Wald aus über Türen und Ausgänge (alles geöffnet) – kein Raum darf abgeschnitten sein
      const key = (s, r) => s + ':' + r, seenR = new Set(), queue = [], s0 = sIdx('arrival');
      const push = (s, r) => { if (s >= 0 && !seenR.has(key(s, r))) { seenR.add(key(s, r)); queue.push([s, r]); } };
      push(s0 >= 0 ? s0 : 0, 0);
      while (queue.length) {
        const [s, r] = queue.shift(), rooms = S()[s].rooms;
        if (r + 1 < rooms.length && !rooms[r + 1].side) push(s, r + 1); // Ausgang in den nächsten Raum
        for (const d of doorsOf(s, r)) push(d.to.s, d.to.r);
        for (const [A, pa, B] of LINKS) { const a = ref(A), b = ref(B); if (a && b && same(a, s, r) && pa === 'exit') push(b.s, b.r); }
        for (const e of rooms[r].ents || []) if ((e.type === 'mond' || e.type === 'express') && e.dest && SIDE[e.dest]) push(SIDE[e.dest].s, SIDE[e.dest].r); // Reisen per Mondkanone / Rohrpost-Express
        for (const e of rooms[r].ents || []) if (e.type === 'zugtor' || e.type === 'pfadtor') for (const k of Object.keys(SIDE)) if (k.startsWith(e.type === 'zugtor' ? 'umland_' : 'pfad_')) push(SIDE[k].s, SIDE[k].r); // Zug ins Umland: Kampfplätze und Höhle
      }
      S().forEach((st, s) => st.rooms.forEach((def, r) => { if (!seenR.has(key(s, r))) out.push('Raum unerreichbar: ' + roomKey(s, r) + (def.label ? ' (' + def.label + ')' : '')); }));
    }
    if (!Array.isArray(tr('boardRows'))) out.push('Text fehlt: boardRows');
    for (const k of RECORDS) if (!GEAR['rec_' + k]) out.push('Schallplatte ohne Gegenstand: ' + k);
    S().forEach((st, s) => st.rooms.forEach((def, r) => {
      for (const d of def.decor || []) if (d[0] !== 'board' && !K3[d[0]]) out.push('Modell fehlt: ' + d[0] + ' in ' + roomKey(s, r));
      for (const [x, y] of def.puppets || []) if (!ground(def, x, y)) out.push('Puppe ohne Boden: ' + roomKey(s, r) + ' ' + x + ',' + y);
    }));
    for (const [R, k, x, y, F] of MINI_RELIC) for (const [A, X, Y] of [[R, x, y], F].filter(Boolean)) { const a = ref(A); if (!a || !ground(S()[a.s].rooms[a.r], X, Y)) out.push('Relikt ohne Boden: ' + k + ' ' + JSON.stringify(A)); }
    S().forEach((st, s) => st.rooms.forEach((def, r) => (def.grates || []).forEach(g => { // Gitter: Durchgang frei, Boden darunter, Wand darüber
      for (let y = g.y0; y <= g.y1; y++) if (SOLID.includes(def.grid[y][g.x])) out.push('Gitter steht in der Wand: ' + roomKey(s, r));
      if (!SOLID.includes(def.grid[g.y1 + 1][g.x]) || (g.y0 > 0 && !SOLID.includes(def.grid[g.y0 - 1][g.x]))) out.push('Gitter nicht dicht: ' + roomKey(s, r));
    })));
    for (const k of need) if (tr(k) === k) out.push('Text fehlt: ' + k);
    return out;
  }
  // Karte prüfen: jede Verbindung Rand an Rand (Zellen grenzen in Ausgangsrichtung aneinander, Gegenrichtung passt);
  // ↑-Türen (in die Wand hinein) zählen als noch nicht umgebaut
  function mapReport() {
    const L = castle(), find = (a) => a && L.find(x => x.s === a.s && x.i === a.r), bad = [], doors = [];
    for (const [A, pa, B, pb] of LINKS) {
      const ra = find(ref(A)), rb = find(ref(B)); if (!ra || !rb) continue;
      const name = ra.key + (ra.def.label ? ' ' + ra.def.label : '') + ' → ' + rb.key + (rb.def.label ? ' ' + rb.def.label : '');
      if (pa === 'exit') continue;
      const da = edgeDir(ra.def, pa), db = edgeDir(rb.def, pb);
      if (!da || !db) { doors.push(name); continue; }
      const ca = placeCell(ra, pa), cb = placeCell(rb, pb);
      if (da[0] !== -db[0] || da[1] !== -db[1]) { bad.push('Gegenrichtung passt nicht: ' + name); continue; }
      if (ra.ax + ca.x + da[0] !== rb.ax + cb.x || ra.ay + ca.y + da[1] !== rb.ay + cb.y) bad.push('Räume grenzen nicht aneinander: ' + name);
    }
    return { bad, doors };
  }
  function selfCheckLog() {
    const r = selfCheck();
    if (r.length) console.warn('[NACHTMAHR] Selbsttest: ' + r.length + ' Probleme', r); else console.info('[NACHTMAHR] Selbsttest OK');
    return r;
  }

  // Fortsetzen: Held, Herzen, Spezialwaffe und Peitsche aus dem Spielstand übernehmen
  function applySave(p, sv) {
    if (typeof sv.hearts === 'number' && !Options.infHearts) p.hearts = sv.hearts;
    if (sv.sub) p.sub = sv.sub;
    if (typeof sv.whip === 'number' && !Options.maxWhip) p.whip = clamp(sv.whip, 1, 3);
    newRun();
    if (sv.lv >= 1) Object.assign(rpg, { lv: Math.min(MAXLV, sv.lv | 0), exp: sv.exp | 0, kills: sv.kills | 0, frames: sv.frames | 0 });
    applyHp(p); p.hp = sv.hp > 0 ? Math.min(p.maxHp, sv.hp) : p.maxHp; mp = typeof sv.mp === 'number' ? Math.min(mpMax(), sv.mp) : mpMax(); // Fortsetzungspunkt: Energie wie beim Verlassen
  }

  return {
    hush: () => { toast = null; toastQ.length = 0; goalWait = 0; nearT = 0; }, // Ziel-Tafel ausblenden (Trailer-Aufnahmen)
    on, update, settle, forward, bossBeaten, draw, openMap, mapInput, openWarp, warpInput, layout, castle, percent, roomPercent, recentNote, firstVisit, seals,
    wingOf, wingName, actName, wingColor: (w) => WING[w][2], wingPercent,
    bossDone: (s, r) => !!boss[roomKey(s, r)],
    beaten: (s, r) => !!(boss[roomKey(s, r)] || mini[roomKey(s, r)]),
    hasSave: () => !!readSave(), loadSave: readSave, applySave, chambers: allChambers, writeResume, dropResume,
    newRun, applyHp, drawStatus, expProgress, gainExp, get rpg() { return rpg; }, talkInput, drawTalk, get talk() { return talk; }, get flags() { return flag; },
    openEquip, equipInput, drawEquip, openShop, shopInput, drawShop, get inv() { return inv; }, get eq() { return eq; }, giveItem,
    itemIcon, kram: () => Object.keys(GEAR).filter(id => GEAR[id].kram && inv[id]), drop: (id) => { delete inv[id]; save(); }, // Dorf-Abenteuer: Kram in der Tasche
    preUpdate, statusInput, mpMax, get mp() { return mp; }, set mp(v) { mp = v; }, get floaty() { return gear('float') > 0; },
    mahrStrike: famStrike, mahrTarget: famTarget, mahrRank, mahrEq, mahrGive: (id, e) => mahrGive(Mahr.BY[id], e), get statusAttack() { return statusPage === 5; }, critChance, get mpWarn() { return mpWarnT; }, mahrCycle,
    toolCount: TOOLS.length, get toolSel() { return tools.sel; }, set toolSel(v) { tools.sel = v; },
    startTest, enterTest, finishTest, startFree, leaveFree, get free() { return free; }, drawMilestones, milestones: MILESTONES.length, msLabel: (n) => msName(MILESTONES[n]), msTarget: (n) => { const a = ref(MILESTONES[n].at); return { s: a.s, r: a.r }; }, get testing() { return testing; },
    setBossRank: (k, n) => { if (n > (flag['rank_' + k] | 0)) { flag['rank_' + k] = n; save(); } }, // Kampfakte: bester Rang je Boss (1 = C … 4 = S)
    prophecy, orakelSet, orakelMark,
    serenade: () => { sere = { st: { atk: 2, luck: 2 }, t: BUFF_T }; flag.kapelle_n = (flag.kapelle_n || 0) + 1; save(); }, sereInfo: () => sere && { k: sere.t / BUFF_T }, // Knochenkapelle
    setFlag: (k) => { flag[k] = 1; save(); }, // z. B. Aufzug als Abkürzung freigeschaltet (lift.js)
    actDone, actOf, sleeperHere, fireSave, dreamName, get statusJump() { return statusPage === 3 && sideTasks().length > 0; }, sideTasks, trackGoal: () => { const g = trackGoal(); return g && { id: g.id, text: goalText(g), where: whereText(g) }; }, // Geschichte (js/traum.js), Aufgabenseite
    k3at, art, whenArt, dishToday, buffInfo: () => buff && { id: buff.id, k: buff.t / BUFF_T }, // Behördentrakt (js/trakt.js), HUD: Mahlzeit
    bolts: () => BOLTS.map(b => ({ id: b[0], open: !!flag['bolt_' + b[0]], a: ref(b[1]), pa: b[2], b: ref(b[3]), pb: b[4] })), hatchRows, gateOk, // Tests
    toolsInput, drawTools, selfCheck, mapReport, mapLayout: () => castle(), doorsOf, forwardOf, get god() { return god; }, get best() { return best; },
    gatesOf, chamberIn, portals, portalAt, portalSpot, portalRoom, stations, nextStop, warpWay, placeName, get toastNow() { return toast; }, ReturnGate, spawnReturnGate, // Kammertore (Tests)
    toggleOverlay, get overlay() { return overlayOn; }, travelOk, openTravel, bossTally, shaftAudit, tripInfo: () => ({ n: trip.list.length, sel: trip.sel, cur: trip.list[trip.sel] ? { s: trip.list[trip.sel].s, r: trip.list[trip.sel].r, room: !!trip.list[trip.sel].room, key: trip.list[trip.sel].key } : null, rooms: trip.list.filter(w => w.room).length }), bountyList, get statusPageNo() { return statusPage; }, hasReturnGate: () => W.ents.some(e => e instanceof ReturnGate && !e.dead), sideBosses: () => sideBosses().map(b => ({ id: b.id, s: b.s, r: b.r, done: sideDone(b), label: b.d.label })), goalInfo: () => { const g = goal(); return g ? { text: goalText(g), where: whereText(g), id: g.id || GOALS.indexOf(g) } : null; },
    tier: (s) => (TIER[S()[s].id] || 1) + 2 * (flag.ngp || 0), side: SIDE, startEpilogue, resultsInput, drawResults, ngPlus, ngRestore, drawGoalBanner, drawGoalToast, announceGoal, drawGuide, guidePlan, inPrologue, goal: () => { const g = goal(); return g && { text: goalText(g), where: tr(g.where) }; }, get vessels() { return vessel; }, get relics() { return relic; }, get cracks() { return crack; }, has,
    get seen() { return seen; }, get warps() { return warp; },
    reset() { seen = {}; boss = {}; mini = {}; warp = {}; vessel = {}; relic = {}; crack = {}; flag = {}; inv = {}; eq = {}; famx = {}; best = {}; try { localStorage.removeItem(KEY); localStorage.removeItem(SAVE_KEY); localStorage.removeItem(RESUME_KEY); } catch (e) { /* privat */ } },
  };
})();
