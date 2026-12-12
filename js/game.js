// Spielzustände, HUD, Bildschirme, Hauptschleife. Alle Layouts richten sich nach View.w.
'use strict';

const LOGO = ['#fcbca0', '#fc7460', '#e83c20', '#d82800', '#a80020', '#880c00', '#580008'];
const OPTION_ITEMS = [ // label/hint sind Schlüssel für tr()
  { key: 'easy', label: 'optEasy', hint: 'optEasyH' },
  { key: 'maxWhip', label: 'optWhip', hint: 'optWhipH' },
  { key: 'infHearts', label: 'optHearts', hint: 'optHeartsH' },
  { key: 'god', label: 'optGod', hint: 'optGodH' },                     // Testhilfen
  { key: 'allRelics', label: 'optRelics', hint: 'optRelicsH' },        // (nur im Schloss-Modus)
  { key: 'maxLevel', label: 'optMaxLv', hint: 'optMaxLvH' },
  { key: 'guide', label: 'optGuide', hint: 'optGuideH' }, // Wegweiser-Pfeil (nur im Schloss-Modus)
  { key: 'music', label: 'optMusic', hint: 'optMusicH' },
  { key: 'sfx', label: 'optSfx', hint: 'optMusicH' },        // Lautstärke der Geräusche
  { key: 'hdsfx', label: 'optHdSfx', hint: 'optHdSfxH' },    // gerechnete HD-Geräusche oder die alten 8-Bit-Töne (js/klang.js)
  { key: 'hdmusic', label: 'optHdMusic', hint: 'optHdMusicH' }, // Musik: gerechnetes Orchester (js/orchester.js) oder die alten 8-Bit-Stimmen
  { key: 'voice', label: 'optVoice', hint: 'optVoiceH' },
  { key: 'lang', label: 'optLang', hint: 'optLangH' },
  { key: 'bild', label: 'optBild', hint: 'optBildH' }, // HD (js/hdbild.js), Pixel oder Röhre
  { key: 'bloom', label: 'optBloom', hint: 'optBloomH' }, // Glühen (Bloom) um helle Stellen
  { key: 'gore', label: 'optGore', hint: 'optGoreH' }, // Gegner zerplatzen in Pixelbrocken (js/drastik.js)
  { key: 'speed', label: 'optSpeed', hint: 'optSpeedH' }, // Spieltempo 100 / 85 / 70 %
  { key: 'fullscreen', label: 'optFull', hint: 'optFullH' },
  { key: 'changelog', label: 'optChangelog', hint: 'optChangelogH' }, // was ist neu, was testen (aus CHANGELOG.md, js/changelog.js)
  { key: 'diag', label: 'optDiag', hint: 'optDiagH' }, // Speicher und letzte Vorfälle (js/flug.js, js/speicher.js)
  { key: 'back', label: 'optBack', hint: '' },
].filter(it => !['guide', 'allRelics', 'maxLevel'].includes(it.key) || Castle.on);
const BAY4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const HERO_CARD = { w: 146, step: 154, y: 51, h: 150 };

// Minispiele im Titelmenü (MINISPIELE): jedes startet im eigenen Minispiel-Spielstand (Castle.startFree) an seinem Ort im Schloss
// und öffnet sich sofort. Wer es verlässt und wieder im Ausgangsraum steht, landet zurück in der Liste. at(): Raum und Platz,
// open(): öffnet das Spiel (false = ging nicht). Vorschaubild: img/minis.png, je Spiel 160×90 untereinander (tools/minis_thumbs.py).
const MINIS = [
  { id: 'kart', name: 'kartTitle', at: () => ({ s: Castle.side.versuchsstrecke.s, r: Castle.side.versuchsstrecke.r, place: { px: 172 * 16 + 20, feet: 11 * 16, face: -1 } }), open: () => Kart.open() },
  { id: 'laby', name: 'labyTitle', at: () => ({ s: Levels.STAGES.findIndex(st => st.id === 0), r: 1, place: { px: 67 * 16 - 22, feet: 18 * 16, face: 1 } }), open: () => Laby.open() },
  { id: 'pfad', name: 'pfadTitel', at: () => ({ s: Castle.side.bahnhof.s, r: Castle.side.bahnhof.r, place: 'start' }), open: () => { Pfad.start(); return true; } },
  { id: 'burg', name: 'umlandBurg', at: () => ({ s: Castle.side.bahnhof.s, r: Castle.side.bahnhof.r, place: 'start' }), open: () => { Umland.start(); Burg.start(); return true; } },
  { id: 'land', name: 'umlandTitel', at: () => ({ s: Castle.side.bahnhof.s, r: Castle.side.bahnhof.r, place: 'start' }), open: () => { Umland.start(); return true; } },
  { id: 'bude', name: 'budeSchild', at: () => ({ s: Castle.side.passage.s, r: Castle.side.passage.r, place: 'start' }), open: () => { Bude.start(); return true; } },
];
const MINI_IMG = new Image(); // Vorschaubilder, erst beim Öffnen der Liste geladen

const Game = {
  state: 'title', t: 0, hi: 0, sel: 0, tallyPhase: 0, bossName: 0, bild: 'hd', pendingView: null,
  canvas: null, ctx: null, bigCanvas: null,

  init() {
    this.canvas = document.getElementById('screen');
    this.ctx = this.canvas.getContext('2d');
    this.bigCanvas = Sprites.canvas(640, 14);
    try { this.hi = parseInt(localStorage.getItem('nachtmahr.hi') || '0', 10) || 0; } catch (e) { this.hi = 0; }
    this.setBild(Options.bild);
    this.menu = 0; this.optSel = 0; this.tStorm = { cd: 90, flash: 0, bolt: null };
    W.player = new Player();
    Input.onAny(() => { Audio8.init(); Audio8.setMusicLevel(Options.music / 8); Audio8.setSfxLevel(Options.sfx / 8); Voice.preload(); });
    this.applyLang();
    // Chrome meldet neue Maße teils erst nach Leisten-/Drehanimationen → mehrfach nachmessen
    const settle = () => { View.trim = 0; this.resize(); [80, 250, 600, 1200].forEach(ms => setTimeout(() => this.resize(), ms)); };
    window.addEventListener('resize', settle);
    window.addEventListener('orientationchange', settle);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', settle);
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && this.fsActive) this.fsDismissed = true; // selbst verlassen → nicht zurückzwingen
      this.fsActive = !!document.fullscreenElement;
      settle();
    });
    // Touch in der Pause: input.js wertet den Tipp aus (Menüpunkt wählen oder weiterspielen)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveResume(); // Schloss: Tab weg oder Browser zu → Fortsetzungspunkt
      if (document.hidden && this.state === 'play' && W.player.alive) { this.go('pause'); this.pauseSel = 0; Audio8.setMusicVolume(0.3); Audio8.muffle(true); }
    });
    window.addEventListener('pagehide', () => this.saveResume());
    this.resize();
    const q = new URLSearchParams(location.search);
    this.debugStage = q.has('stage') ? clamp(parseInt(q.get('stage'), 10) - 1, 0, Levels.STAGES.length - 1) : null;
    this.debugRoom = q.has('room') ? Math.max(0, parseInt(q.get('room'), 10) - 1) : 0;
    this.toTitle();
    let goOn = false; try { const t = +sessionStorage.getItem('nachtmahr.weiter') || 0; sessionStorage.removeItem('nachtmahr.weiter'); goOn = t > 0 && Date.now() - t < 90000 && Castle.on && !!Castle.loadSave(false); } catch (e) { /* privat */ }
    const resume = () => { if (!goOn) return false; goOn = false; this.castleContinue(); this.note('gpuBack'); return true; }; // Grafikkarte war weg: gleich an derselben Stelle weiter
    if (window.Boot) Boot.onExit = () => { if (resume()) return; if (this.state === 'title' && !this.revealed) this.t = Math.max(this.t, 60); }; // Ladebildschirm blitzt weiß aus: Titel schlägt sofort ein
    if (!window.Boot || !Boot.hold) resume();
    let acc = 0, last = performance.now(), grid = 0, tk = 0;
    const seen = new Set(), STEP = 1000 / 60, tiks = [];
    // Bildtakt des Schirms messen (Mittelwert von 31 Bildern). Läuft er mit 60, 120 oder 30 Bildern, zählt jedes Bild genau so lang, wie es
    // gezeigt wird. Sonst kamen durch winzige Schwankungen mal null, mal zwei Schritte auf ein Bild – bei schneller Fahrt ruckelte das
    const takt = (dt) => {
      tiks[tk++ % 31] = dt;
      if (tk % 16 === 0 && tiks.length === 31) { const m = [...tiks].sort((a, b) => a - b)[15]; grid = Math.abs(m - STEP) < STEP * 0.04 ? STEP : Math.abs(m - STEP / 2) < STEP * 0.02 ? STEP / 2 : Math.abs(m - STEP * 2) < STEP * 0.06 ? STEP * 2 : 0; }
      if (!grid) return dt;
      const q = Math.round(dt / grid); return q >= 1 && Math.abs(dt - q * grid) < grid * 0.36 ? q * grid : dt;
    };
    const loop = (now) => {
      requestAnimationFrame(loop); // zuerst neu anmelden: ein Fehler darf die Schleife nicht beenden
      acc += takt(Math.min(100, now - last)) * (Options.speed / 100); last = now; // Spieltempo (Optionen): langsamer = mehr Zeit zum Reagieren
      let n = 0;
      const t0 = performance.now();
      try {
        while (acc >= STEP - 0.05 && n < 4) { acc -= STEP; n++; this.step(); }
        this.runWarm(); Speicher.tick(this.state === 'play');
        if (!(window.Boot && Boot.cover)) { this.render(); HdBild.frame(this.canvas); HdBild.watch(now, performance.now() - t0, this.state === 'play' && !this.warming()); } // unter dem deckenden Ladebildschirm nicht zeichnen
      } catch (e) { // jeden Fehler nur einmal melden, Spiel läuft weiter statt einzufrieren
        const key = String(e && e.message);
        if (!seen.has(key)) { seen.add(key); console.error('[NACHTMAHR]', e); Flug.spur('F', key.slice(0, 48)); }
        try { this.canvas.width = this.canvas.width; this.ctx.imageSmoothingEnabled = false; } catch (e2) { /* weiter */ } // offene save()/clip() des abgebrochenen Bildes verwerfen
      }
      // Leistung beobachten: braucht ein Frame ~2 s lang im Schnitt über 11 ms → Spar-Modus (einmalig)
      if (!View.lite && n > 0) {
        this.perfAvg = (this.perfAvg || 0) * 0.97 + (performance.now() - t0) / n * 0.03;
        if (this.perfAvg > 11) { if (++this.slowT > 120) { View.lite = true; console.info('[NACHTMAHR] Spar-Modus aktiv'); } } else this.slowT = 0;
      }
    };
    requestAnimationFrame(loop);
  },

  resize() {
    const fit = View.fit();
    // Bildschirmgröße sofort übernehmen; nur die interne Breite wartet während eines Bosskampfs
    this.canvas.style.width = fit.cssW + 'px';
    this.canvas.style.height = fit.cssH + 'px'; HdBild.resize(fit.cssW, fit.cssH);
    if (W.camLock && fit.w !== View.w) this.pendingView = fit; else this.applyView(fit);
    requestAnimationFrame(() => { // Sicherheitsnetz: tatsächlich abgeschnitten? → um den Überhang verkleinern
      const over = View.overflow(this.canvas);
      if (over > 0 && View.trim < 400) { View.trim += over; this.resize(); }
    });
  },
  applyView(fit) {
    View.w = fit.w; View.scale = fit.scale;
    if (this.canvas.width !== View.w) this.canvas.width = View.w;
    this.ctx.imageSmoothingEnabled = false;
    this.canvas.style.width = fit.cssW + 'px';
    this.canvas.style.height = fit.cssH + 'px'; HdBild.resize(fit.cssW, fit.cssH);
    const crt = document.getElementById('crt');
    if (crt) { crt.style.setProperty('--s', fit.scale + 'px'); crt.style.setProperty('--a', (fit.scale * 0.55) + 'px'); }
    if (W.room && !W.camLock) W.snapCam(); // im Bosskampf bleibt die Kamera auf der Arena (Vollbild, Adressleiste: gleiche Breite, sonst sprang sie zum Helden)
    this.pendingView = null;
  },

  // Vollbild: Browser erlauben es nur nach einer Nutzeraktion → beim ersten Tastendruck/Klick/Touch
  autoFullscreen() {
    if (!Options.fullscreen || this.fsDismissed || document.fullscreenElement) return;
    this.enterFullscreen();
  },
  enterFullscreen() {
    const el = document.documentElement;
    if (!el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      this.fsActive = true;
      try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* nicht unterstützt */ }
    }).catch(() => {});
  },
  toggleFullscreen() {
    if (document.fullscreenElement) { this.fsDismissed = true; Options.set('fullscreen', false); document.exitFullscreen().catch(() => {}); }
    else { this.fsDismissed = false; Options.set('fullscreen', true); this.enterFullscreen(); }
  },

  applyLang() {
    Font.setCJK(Options.lang);
    document.documentElement.lang = Options.lang;
    const h = document.getElementById('stickHint');
    if (h) h.textContent = tr('stickHint');
    this.secList = null; // Abschnittsliste neu aufbauen (Stage-Namen in der neuen Sprache)
  },

  setBild(mode) { // HD | Pixel | Röhre (Scanlines, Vignette). Ohne WebGL 2 zeigt HD das Pixelbild mit denselben Farben
    this.bild = mode; Options.set('bild', mode);
    const hd = HdBild.set(mode === 'hd'), el = document.getElementById('crt');
    if (el) el.classList.toggle('off', mode !== 'crt');
    this.canvas.classList.toggle('crt', mode === 'crt' || (mode === 'hd' && !hd));
    View.soft = mode === 'hd' && !/[?&]nohd\b/.test(location.search); // Licht und Nebel sofort, gemalte Kulissen beim nächsten Vorbauen
  },
  cycleBild(d) { const L = ['hd', 'pixel', 'crt']; this.setBild(L[(L.indexOf(this.bild) + (d < 0 ? L.length - 1 : 1)) % L.length]); },

  saveHi() {
    if (W.score > this.hi) {
      this.hi = W.score;
      try { localStorage.setItem('nachtmahr.hi', String(this.hi)); } catch (e) { /* privat */ }
    }
  },

  go(state) { if (state === 'title') Rausch.reset(); this.state = state; this.t = 0; },
  toTitle() {
    const fromMini = !!this.mini || Castle.free; // aus einem Minispiel: dessen Gold zählt nicht, zurück in den echten Spielstand und in die Liste
    if (fromMini) { this.mini = null; W.score = 0; this.runBest = 0; Castle.leaveFree(); }
    this.titleSub = null; this.toTitle0();
    if (fromMini) { this.revealed = true; this.revealT = 99; this.go('minis'); }
  },
  toTitle0() { this.saveHi(); if (typeof Irrlicht !== 'undefined') Irrlicht.reset(); this.go('title'); Audio8.danger(false); Audio8.muffle(false); this.bars = null; Audio8.play('title'); Audio8.ambience(true); this.revealed = false; this.idleT = 0; Voice.stop(); },

  // Schloss: Fortsetzungspunkt schreiben, solange man in einem Raum ist (Pause, Menüs, Spiel – nicht auf Titel oder im Übergang)
  saveResume() {
    if (Castle.on && W.player && ['play', 'pause', 'pausesec', 'map', 'warp', 'status', 'talk', 'gewissen', 'arena', 'huhn', 'abenteuer', 'bude', 'orakel', 'fahrkarte', 'land', 'burg', 'laby', 'kart', 'pfad', 'rausch', 'shop', 'equip', 'tools'].includes(this.state)) Castle.writeResume();
  },
  startCastleEnding() { // Schloss: Graf besiegt – Epilog über der Morgendämmerung, dann Ergebnis
    this.saveHi(); Castle.dropResume(); this.rubble = [];
    this.go('epilogue'); Audio8.play('ending'); Castle.startEpilogue();
  },
  startNGPlus() { // Neues Spiel+: Held behalten, Schloss auf Anfang (eine Runde härter), Start am Burgtor
    const keep = Castle.ngPlus();
    this.newGame(Levels.STAGES.findIndex(st => st.id === 0), 0); Castle.ngRestore(keep);
  },
  // Abschnitt bzw. Meilenstein laden: Ladebild sofort, der Aufbau beginnt erst, wenn es einmal zu sehen war (auf langsamen Geräten laufen
  // sonst mehrere Spielschritte im selben Bild, und das Spiel stand ohne Anzeige sekundenlang still)
  loadSection(g) { // Schloss: Abschnittswahl ist Testspielen – eigene Test-Spielstände, im Pausenmenü dann die TEST-WERKZEUGE (unverwundbar, Ausrüstung, Stufe …)
    if (Castle.on) Castle.enterTest();
    this.secGo = g; this.secShown = false; this.go('secload');
  },
  openMinis() {
    if (!MINI_IMG.src) MINI_IMG.src = 'img/minis.png?v=' + (window.BUILD || '');
    if (this.miniSel === undefined) { let v = 0; try { v = parseInt(localStorage.getItem('nachtmahr.miniSel') || '0', 10) || 0; } catch (e) { /* privat */ } this.miniSel = clamp(v, 0, MINIS.length - 1); }
    this.go('minis'); Audio8.sfx('select');
  },
  startMini(id) { // nach der Ladeanzeige: eigener Spielstand, Held auf dem letzten Meilenstein, Leben satt (kein Game Over), dann das Spiel öffnen
    const m = MINIS.find(x => x.id === id), at = m.at();
    Audio8.setMusicVolume(0.5); Audio8.muffle(false);
    const n = Castle.startFree();
    this.arrival = { s: at.s, r: at.r, place: at.place || 'start' };
    this.newGame(at.s, at.r); this.arrival = null;
    Castle.finishTest(n); W.lives = 99;
    this.mini = { id, s: W.stage, r: W.roomIdx, opened: false };
  },
  updateMinis(P) {
    const n = MINIS.length;
    if (P.up || P.down) { this.miniSel = (this.miniSel + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
    if ((P.start || P.sub || P.left) && this.t > 8) { this.go('title'); this.menu = Math.max(0, this.titleItems().indexOf('minis')); Audio8.sfx('pause'); return; }
    if ((P.jump || P.attack || P.right) && this.t > 8) {
      const m = MINIS[this.miniSel], at = m.at();
      try { localStorage.setItem('nachtmahr.miniSel', String(this.miniSel)); } catch (e) { /* privat */ }
      Audio8.init(); Audio8.sfx('bigItem');
      this.secGo = { mini: m.id, s: at.s, r: at.r, e: { label: tr(m.name) } }; this.secShown = false; this.go('secload');
    }
  },
  miniWrap(s, maxW) { // Wortumbruch (ohne Leerzeichen, z. B. Japanisch: Zeichen für Zeichen)
    const out = []; let line = '';
    const parts = /\s/.test(s) ? s.split(/(\s+)/) : [...s];
    for (const w of parts) {
      const t = line + w;
      if (line && Font.width(t.trim()) > maxW) { out.push(line.trim()); line = w.trimStart(); } else line = t;
    }
    if (line.trim()) out.push(line.trim());
    return out;
  },
  miniRows() { // Zeilenmaß der Liste (Zeichnen und Antippen): CJK-Schrift ist höher
    const cjk = I18N.cjk, sp = cjk ? 25 : 22, rows = cjk ? 5 : 6, n = MINIS.length, sel = this.miniSel || 0;
    return { sp, rows, gy: cjk ? 11 : 9, lh: cjk ? 12 : 9, top: clamp(sel - rows + 2, 0, Math.max(0, n - rows)) };
  },
  drawMinis(ctx) {
    const cx = View.cx, n = MINIS.length, sel = this.miniSel || 0, m = MINIS[sel];
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.74)'; ctx.fillRect(0, 32, View.w, 186);
    this.big(ctx, tr('minisTitle'), cx, 38, 2, LOGO, null, '#000');
    const w = Math.min(View.w - 12, 392), lx = Math.round(cx - w / 2), tw = Math.min(152, w - 158), th = Math.round(tw * 9 / 16), tx = lx + w - tw, lw = tx - lx - 8;
    const { sp, rows, gy, lh, top } = this.miniRows();
    for (let k = 0; k < rows && top + k < n; k++) {
      const i = top + k, e = MINIS[i], y = 60 + k * sp, on = i === sel;
      if (on) { ctx.fillStyle = 'rgba(200,40,40,0.35)'; ctx.fillRect(lx, y - 3, lw, sp - 1); if ((this.t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx + 2, y - 1); }
      Font.draw(ctx, tr(e.name), lx + 14, y, on ? '#fcfcfc' : '#a8a0b8', { shadow: '#000', wave: on ? 1.2 : 0, t: this.t });
      Font.draw(ctx, tr('miniG_' + e.id), lx + 14, y + gy, on ? '#7ce0a0' : '#4c6c5c', { shadow: '#000' });
    }
    if (top > 0) Font.draw(ctx, '^', lx + lw - 6, 52, '#8c7a9c');
    if (top + rows < n) Font.draw(ctx, 'v', lx + lw - 6, 60 + rows * sp - 6, '#8c7a9c');
    // Vorschaubild mit Messingrahmen
    const ty = 58;
    ctx.fillStyle = '#100818'; ctx.fillRect(tx - 2, ty - 2, tw + 4, th + 4);
    if (MINI_IMG.complete && MINI_IMG.naturalWidth >= 160 && MINI_IMG.naturalHeight >= (sel + 1) * 90) ctx.drawImage(MINI_IMG, 0, sel * 90, 160, 90, tx, ty, tw, th);
    else { ctx.fillStyle = '#2c1c3c'; ctx.fillRect(tx, ty, tw, th); }
    ctx.strokeStyle = '#c89020'; ctx.lineWidth = 1; ctx.strokeRect(tx - 1.5, ty - 1.5, tw + 3, th + 3);
    this.miniWrap(tr('miniD_' + m.id), tw + 6).slice(0, I18N.cjk ? 4 : 5).forEach((l, i) => Font.draw(ctx, l, tx - 3, ty + th + 5 + i * lh, '#fce0a8', { shadow: '#000' }));
    this.miniWrap(tr('minisNote'), View.w - 16).slice(0, 1).forEach(l => Font.draw(ctx, l, cx, 205, '#5c8c6c', { align: 'center', shadow: '#000' }));
    Font.draw(ctx, tr('minisHelp'), cx, 222, '#7c7c8c', { align: 'center' });
  },
  startMilestone(i) { // Testmodus: Meilenstein laden und dort beginnen
    Audio8.setMusicVolume(0.5); Audio8.muffle(false);
    const tg = Castle.startTest(i);
    this.newGame(tg.s, tg.r); Castle.finishTest(i);
  },
  newGame(stage = 0, room = 0) {
    W.score = 0; W.lives = 3; W.nextLife = 20000; this.runBest = 0;
    if (Castle.on) { Castle.newRun(); Castle.dropResume(); } // Schloss: neues Spiel beginnt auf Stufe 1, alter Fortsetzungspunkt verfällt
    W.player = new Player();
    this.startStage(stage, room);
  },

  startStage(s, room = 0) {
    const say = !Castle.on || Castle.firstVisit(s); // Schloss: die Region nur beim ersten Betreten ansagen
    W.stage = s; W.time = Levels.STAGES[s].time; W.timeSub = 0; W.checkpoint = null; W.stageFrames = 0; W.miniDone = {};
    W.stats = { hits: 0, deaths: 0, combo: 0 };
    if (this.pendingView) this.applyView(this.pendingView);
    W.loadRoom(s, Math.min(room, Levels.STAGES[s].rooms.length - 1)); this.shoutT = 0; this.noteT = 0;
    if (Castle.on) Castle.settle(this.arrival);
    Audio8.stop();
    if (this.quickStart) { this.quickStart = false; this.warmJobs = [() => this.warmRoom()]; this.warmTotal = 1; this.warmDoneT = -1; this.warmFor = null; } // Abschnittswahl: Zielraum ist schon vorgebaut
    else if (Castle.on && Speicher.on()) this.prewarmNear(s, W.roomIdx); // Spar-Modus: nur der Zielraum und die Räume nebenan
    else if (Castle.on && this.warmedStages && this.warmedStages.has(s)) this.warmJobs = []; else this.prewarmStage(s); // Schloss: Region schon vorgebaut
    this.go('card');
    if (say) Voice.say(Levels.STAGES[s].voice || 'stage' + (s + 1));
  },

  nextRoom() {
    if (this.state !== 'play') return;
    Audio8.sfx('door');
    this.fadeTo = Castle.on ? Castle.forward() : null; // Schloss: wohin führt dieser Ausgang?
    this.fadeWarp = false; this.fadeWarm(); this.go('fade');
  },
  // Spar-Modus: was der Zielraum an Bildern braucht, entsteht während der Blende (sie hält so lange dunkel, s. 'fade')
  fadeWarm() { this.fadeHold = 0; const t = this.fadeTo; if (t && Speicher.on() && t.s === W.stage) this.prewarmNear(t.s, t.r, false); },
  // Schloss-Modus: durch eine Tür (Rand, ↑-Tür, Ausgang) – Mosaik-Überblendung, dann castleEnter
  castleGo(tg, warp = false) { Audio8.sfx(warp ? 'warp' : 'door'); Flug.spur('T', tg.s + ':' + tg.r); this.fadeWarp = warp; this.fadeTo = tg; this.fadeWarm(); this.go('fade'); },
  warpGo(tg) { this.castleGo(tg, true); }, // Reise über Warpkammer, Portal oder Schnellreise: ein blauer Wirbel statt der Tür
  castleEnter(tg) { // andere Region: Regionskarte wie ein Kapitelstart, sonst nur den Raum wechseln
    if (tg.s !== W.stage) { this.arrival = tg; this.startStage(tg.s, tg.r); this.arrival = null; return; }
    if (this.pendingView) this.applyView(this.pendingView);
    W.loadRoom(tg.s, tg.r); Castle.settle(tg); Audio8.play(W.songName(), null, 0.12);
    this.bossName = 0; this.banter = null; // Bossraum erneut betreten (ohne Regionskarte): Namensband und Geplänkel wieder von vorn
  },
  titleItems() { // Titelmenü; der Moduswechsel lädt die Seite mit bzw. ohne ?castle neu
    if (!Castle.on) return ['start', 'castle', 'options', 'lang', 'scores', 'sections'];
    if (this.titleSub === 'extras') return ['arcade', 'sections', 'test', 'back']; // EXTRAS: was nicht jeder braucht
    if (Castle.testing) return [...(Castle.hasSave() ? ['cont'] : []), 'test', 'minis', 'sections', 'testEnd', 'options', 'lang']; // Testmodus: eigene Spielstände
    return [...(Castle.hasSave() ? ['cont'] : []), 'start', 'minis', 'options', 'lang', 'scores', 'extras'];
  },
  endTest() { const u = new URL(location.href); u.searchParams.delete('test'); location.href = u.toString().replace(/=(?=&|$)/g, ''); },
  switchMode(castle) { // Schloss-Modus ist Standard, ?arcade lädt das lineare Arcade-Spiel
    const u = new URL(location.href);
    ['castle', 'arcade', 'stage', 'room'].forEach(k => u.searchParams.delete(k));
    if (!castle) u.searchParams.set('arcade', '');
    location.href = u.toString().replace(/=(?=&|$)/g, ''); // leere Schalter ohne „=“ (?arcade&noboot)
  },
  // Schloss-Modus: am Spielstand der letzten Speicherkammer weiterspielen (Titel: FORTSETZEN, und nach Game Over)
  castleContinue(chamberOnly = false) { // chamberOnly: nach Game Over nur die Speicherkammer (wie in SotN)
    const sv = Castle.loadSave(chamberOnly);
    if (!sv) { this.go('charsel'); return; }
    if (sv.hero && HEROES.list.some(d => d.id === sv.hero)) Options.set('character', sv.hero);
    W.score = sv.score || 0; W.lives = sv.lives >= 0 ? sv.lives : 3; W.nextLife = (Math.floor(W.score / 20000) + 1) * 20000; this.runBest = 0;
    W.player = new Player(); Castle.applySave(W.player, sv);
    this.arrival = { s: sv.s, r: sv.r, place: sv.place }; this.startStage(sv.s, sv.r); this.arrival = null;
  },
  openWarp(c) { this.go('warp'); Castle.openWarp(c); Audio8.sfx('select'); }, // Warpkammer: ↑ öffnet die Schnellreise-Karte

  onPlayerDeath() {
    W.lives--; W.stats.deaths++;
    if (W.lives < 0) { if (Castle.on) Castle.dropResume(); this.saveHi(); this.sel = 0; this.go('gameover'); Audio8.play('over'); Voice.say('gameover'); return; } // Schloss: nach Game Over zählt nur die Speicherkammer
    const p = W.player;
    p.hp = p.maxHp; p.hearts = Options.infHearts ? 99 : Math.max(5, p.hearts); p.whip = Options.maxWhip ? 3 : Math.max(1, p.whip - 1);
    this.go('respawn');
  },

  startClear() {
    if (Castle.on && Castle.bossBeaten()) return; // Schloss: Siegel statt Kapitelende, die Arena öffnet sich
    this.go('clear'); this.tallyPhase = 0; this.annT = 0; Audio8.play('clear'); Voice.say('clear'); this.recordTime(); this.rateStage(); },

  // Arcade-Wertung S–D aus Restzeit, kassierten Treffern, bester Combo und Toden (vor der Zeitbonus-Zählung)
  rateStage() {
    const left = W.time / Levels.STAGES[W.stage].time, s = W.stats;
    const pts = (left >= 0.6 ? 3 : left >= 0.45 ? 2 : left >= 0.3 ? 1 : 0)
      + (s.hits === 0 ? 3 : s.hits <= 3 ? 2 : s.hits <= 6 ? 1 : 0)
      + (s.combo >= 20 ? 3 : s.combo >= 12 ? 2 : s.combo >= 6 ? 1 : 0)
      - s.deaths * 2;
    this.rank = pts >= 8 ? 'S' : pts >= 6 ? 'A' : pts >= 4 ? 'B' : pts >= 2 ? 'C' : 'D';
    this.rankBonus = { S: 20000, A: 10000, B: 5000, C: 2000, D: 0 }[this.rank];
    this.rankT = 0;
  },

  // ---------------- Bestenliste, Namenseingabe, Attract-Modus ----------------
  // Lauf beendet: reicht der beste Score des Laufs (auch vor einem Continue) für die TOP 10 → Initialen eingeben
  finishRun(allClear) {
    if (this.mini || Castle.free) { this.toTitle(); return; } // Minispiele: keine Bestenliste
    const sc = Math.max(this.runBest || 0, W.score);
    this.runBest = 0; this.saveHi();
    const rank = Scores.place(sc);
    if (rank < 0) { this.toTitle(); return; }
    const init = Scores.lastInit();
    this.entry = { s: sc, st: allClear ? Levels.STAGES.length + 1 : W.stage + 1, c: Options.character, rank, chars: [...init].map(ch => Math.max(0, Scores.ALPHA.indexOf(ch))), pos: 0, rep: 0, done: false };
    W.score = 0; // nicht noch einmal über toTitle()/saveHi() werten
    this.go('entry'); Voice.stop(); Audio8.play('names'); Audio8.sfx('oneUp');
  },
  updateEntry(P) {
    const e = this.entry, A = Scores.ALPHA, I = Input.held;
    if (e.done) { if (this.t - e.doneT > 50) this.startScores(false, e.place); return; }
    const dir = I.up ? 1 : I.down ? -1 : 0; // gehalten: nach kurzer Pause automatisch weiterblättern
    if (dir) {
      e.rep++;
      if (e.rep === 1 || (e.rep > 18 && e.rep % 4 === 0)) { e.chars[e.pos] = (e.chars[e.pos] + dir + A.length) % A.length; Audio8.sfx('select'); }
    } else e.rep = 0;
    if (P.left && e.pos > 0) { e.pos--; Audio8.sfx('select'); }
    const ok = P.jump || P.attack || P.right;
    if (P.start || (ok && e.pos === 2) || this.t > 60 * 30) { this.commitEntry(); return; } // Start oder 30 s: sofort speichern
    if (ok) { e.pos++; Audio8.sfx('item'); }
  },
  commitEntry() {
    const e = this.entry, name = e.chars.map(i => Scores.ALPHA[i]).join('');
    e.place = Scores.add({ n: name, s: e.s, st: e.st, c: e.c });
    Scores.saveInit(name);
    if (e.s > this.hi) { this.hi = e.s; try { localStorage.setItem('nachtmahr.hi', String(this.hi)); } catch (err) { /* privat */ } }
    e.done = true; e.doneT = this.t; Audio8.sfx('bigItem'); Input.rumble(0.4, 0.4, 200);
  },
  startScores(attract, highlight = -1) {
    this.go('scores'); this.attract = attract; this.hiLight = highlight;
    if (!attract && Audio8.current !== 'names' && Audio8.current !== 'title') Audio8.play('title');
  },
  updateScores() {
    if (Input.realHit && this.t > 20) { this.toTitle(); return; }
    if (this.t > 60 * (this.attract ? 8 : 10)) { if (this.attract) this.startDemo(); else this.toTitle(); }
  },
  // Demo: die KI spielt den Burghof (abwechselnd mit beiden Helden), jede echte Taste beendet sie
  startDemo() {
    this.demoN = (this.demoN || 0) + 1;
    const ids = HEROES.list.map(d => d.id), hero = this.demoN % 2 ? Options.character : ids[(ids.indexOf(Options.character) + Math.ceil(this.demoN / 2)) % ids.length]; // abwechselnd die anderen Helden
    W.score = 0; W.lives = 3; W.nextLife = 20000;
    const p = W.player = new Player();
    if (hero !== Options.character) p.setHero(HEROES.get(hero)); // ohne die Einstellung zu speichern
    const ds = Math.max(0, Levels.STAGES.findIndex(s => s.rooms.some(r => r.theme === 'courtyard')));
    W.stage = ds; W.time = Levels.STAGES[ds].time; W.timeSub = 0; W.checkpoint = null; W.stageFrames = 0; W.miniDone = {};
    W.stats = { hits: 0, deaths: 0, combo: 0 };
    W.loadRoom(ds, Math.max(0, Levels.STAGES[ds].rooms.findIndex(r => r.theme === 'courtyard'))); // Demo spielt im Burghof
    this.demo = { t: 0, lastX: p.x, stuck: 0 };
    Input.setDemo(() => this.demoInput());
    this.go('demo'); this.readyT = 0; this.annT = 0; this.hurryT = 0; this.bossName = 0; this.bars = null;
    Audio8.play(W.songName()); Audio8.tempo(1); Audio8.setMusicVolume(0.25);
  },
  endDemo() {
    Input.setDemo(null); this.demo = null; W.score = 0;
    Audio8.setMusicVolume(0.5); this.toTitle();
  },
  updateDemo() {
    if (Input.realHit) { this.endDemo(); return; }
    this.demo.t++;
    if (this.annT > 0) this.annT--;
    if (W.slowmo > 0) { W.slowmo--; if (this.t % 3) return; }
    W.update(); this.updateBars();
    if (this.demo.t > 60 * 22 || W.exiting) this.endDemo();
  },
  // „KI": läuft nach rechts, peitscht Gegner und Kerzen vor sich, springt regelmäßig mit Salto und über Hindernisse
  demoInput() {
    const d = this.demo, p = W.player, t = d.t, out = { right: true };
    for (const e of W.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'candle')) continue;
      const dx = e.cx - p.cx, dy = e.cy - p.cy;
      if (dx > -8 && dx < 54 && Math.abs(dy) < 36) { out.attack = t % 26 < 10; if (dx < 26) out.right = false; break; }
    }
    const ph = t % 200;
    if (ph < 7 || (ph > 20 && ph < 27)) out.jump = true; // Doppelsprung mit Salto
    if (p.onGround && Math.abs(p.x - d.lastX) < 0.05 && out.right && t > 30) { if (++d.stuck > 12) out.jump = t % 16 < 8; } else d.stuck = 0;
    d.lastX = p.x;
    if (p.sub && p.hearts >= 1 && t % 300 === 150) out.sub = true;
    return out;
  },

  // Combo-Ansager (Index in tr('hype'))
  // HUD-Leisten: verlorene Segmente bleiben kurz weiß stehen und laufen dann nach;
  // ein neuer Boss füllt seine Leiste Segment für Segment (mit Ticken) wie am Automaten
  bossBarValue() {
    if (W.boss) return Math.ceil((W.boss.hp / W.boss.maxHp) * 16);
    return W.arenaOn ? 0 : 16;
  },
  updateBars() {
    const p = W.player;
    if (!this.bars) this.bars = { p: { v: 16, g: 16, d: 0 }, b: { v: 16, g: 16, d: 0 }, boss: W.boss, fill: 16 };
    const B = this.bars;
    if (W.boss !== B.boss) { B.boss = W.boss; B.fill = W.boss ? 0 : 16; B.b = { v: 0, g: 0, d: 0 }; }
    if (B.fill < 16 && W.frame % 3 === 0) { B.fill++; Audio8.sfx('tick'); }
    const trail = (v, s) => {
      if (v < s.v) s.d = 26; // frischer Treffer: Rest kurz stehen lassen
      s.v = v;
      if (s.g < v) s.g = v; // Heilung/Auffüllen: sofort mitziehen
      else if (s.g > v) { if (s.d > 0) s.d--; else s.g = Math.max(v, s.g - 0.34); }
    };
    trail(Math.ceil(Math.max(0, p.hp) / p.maxHp * 16), B.p);
    const bv = Math.min(this.bossBarValue(), B.fill);
    if (W.boss) trail(bv, B.b); else B.b = { v: bv, g: bv, d: 0 }; // ohne Boss kein Nachlauf (Arena-Start leert die Leiste)
    // Schloss-HUD: dieselben Leisten glatt (Anteil 0..1 statt 16 Segmenten), der verlorene Teil läuft weiß nach
    const smooth = (v, s) => { if (v < s.v - 0.001) s.d = 26; else if (v > s.v + 0.004) { if (!(s.hf > 0)) s.h0 = s.v; s.hf = 18; } if (s.hf > 0) s.hf--; s.v = v; if (s.g < v) s.g = v; else if (s.g > v) { if (s.d > 0) s.d--; else s.g = Math.max(v, s.g - 0.022); } };
    if (!B.hp) { B.hp = { v: 1, g: 1, d: 0 }; B.bo = { v: 0, g: 0, d: 0 }; }
    smooth(clamp(p.hp / p.maxHp, 0, 1), B.hp);
    if (W.boss) smooth(clamp(W.boss.hp / W.boss.maxHp, 0, 1) * B.fill / 16, B.bo); else B.bo = { v: 0, g: 0, d: 0 };
    // wenig HP: Herzschlag im Takt des roten Warnrands (world.js: sin(frame · 0,14))
    const lowHp = p.alive && p.hp > 0 && p.hp <= p.maxHp / 4; Audio8.danger(lowHp);
    if (lowHp && Math.sin(W.frame * 0.14) > 0.6 && Math.sin((W.frame - 1) * 0.14) <= 0.6) Audio8.sfx('heartbeat');
  },

  // Tutorial-Tafel (Achterschiff): Name des Moves, Gerät, Tasten – umbrochen, damit sie auch hochkant passt
  drawTut(ctx) {
    const s = W.tutSign; if (!s || s.a <= 0) return;
    const title = s.title(), dev = tr('tutDev.' + (Input.device || 'keys')), lh = I18N.cjk ? 13 : 10;
    const lines = [], words = s.text().split(' '), maxW = View.w - 24;
    for (const wd of words) { const cur = lines.length ? lines[lines.length - 1] + ' ' + wd : wd; if (lines.length && Font.width(cur) <= maxW) lines[lines.length - 1] = cur; else lines.push(wd); }
    const w = Math.min(View.w - 8, Math.max(Font.width(title) + Font.width(dev) + 26, ...lines.map(l => Font.width(l) + 14))), h = 16 + lines.length * lh;
    const x = Math.round(View.cx - w / 2), y = 36;
    ctx.globalAlpha = s.a;
    ctx.fillStyle = 'rgba(10,6,20,0.84)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y + 12, w, 1);
    Font.draw(ctx, title, x + 6, y + 3, '#f8d878', { shadow: '#000' });
    Font.draw(ctx, dev, x + w - 6, y + 3, '#8cc8fc', { align: 'right' });
    lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 16 + i * lh, '#fcfcfc', { align: 'center', shadow: '#000' }));
    ctx.globalAlpha = 1;
  },
  // kleine Nachricht oben im Bild (z. B. Gruß an Infernax)
  note(key, ...args) { this.noteT = 240; this.noteKey = key; this.noteArgs = args; this.noteAt = typeof W !== 'undefined' ? W.stage + ':' + W.roomIdx : null; }, // noteAt: der Hinweis gehört zu diesem Raum
  noteBox() { // Lage des Hinweisbands (auch für den großen Ausruf, der darunter ausweicht)
    const band = W.boss && this.bossName > 0 && this.bossName < 150; // Namensband des Bosses (y 36–80) steht: Hinweis darunter
    const lines = this.wrapLine(tr(this.noteKey, ...(this.noteArgs || [])), View.w - 20), y = band ? 84 : 48;
    return { lines, y, bottom: y + lines.length * 10 + 3 };
  },
  wrapLine(s, max) { // zu breit (schmaler Bildschirm): am Gedankenstrich, wenn beide Teile passen, sonst wortweise umbrechen
    if (Font.width(s) <= max) return [s];
    const d = s.indexOf(' – '), two = d > 0 ? [s.slice(0, d), s.slice(d + 3)] : null;
    if (two && two.every(l => Font.width(l) <= max)) return two;
    const lines = []; let cur = '';
    for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && Font.width(t) > max) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines;
  },
  drawNote(ctx) {
    const { lines, y } = this.noteBox();
    const w = Math.max(...lines.map(l => Font.width(l))) + 12, h = lines.length * 10 + 3, x = Math.round(View.cx - w / 2);
    ctx.globalAlpha = this.noteT < 20 ? this.noteT / 20 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 3 + i * 10, '#fce0a8', { align: 'center', shadow: '#3c2008' }));
    ctx.globalAlpha = 1;
  },
  // großer Ausruf in der Bildmitte (z. B. „Land in Sicht!“)
  shout(key) { this.shoutT = 100; this.shoutKey = key; Audio8.sfx('announce'); },
  drawShout(ctx) {
    const k = 100 - this.shoutT, sc = k < 6 ? 5 - Math.floor(k / 2) : 2;
    const want = this.noteT > 0 ? Math.max(60, this.noteBox().bottom + 6) : 60; // Hinweisband steht (z. B. „Siegel 1/5“): darunter, nicht dahinter
    this.shoutY = k < 2 || this.shoutY == null ? want : this.shoutY + (want - this.shoutY) * 0.25;
    ctx.globalAlpha = this.shoutT < 15 ? this.shoutT / 15 : 1;
    this.big(ctx, tr(this.shoutKey), View.cx, Math.round(this.shoutY) - (sc - 2) * 3, sc, ['#fcfcfc', '#d8f0fc', '#a4e4fc', '#3cbcfc', '#0078f8', '#0040a8', '#001038'], null, '#000');
    ctx.globalAlpha = 1;
  },
  announce(i) { this.annT = 72; this.annIdx = i; Audio8.sfx('announce'); },
  rest() { this.restT = 170; }, // Rastfeuer entfacht: Schriftzug, das Bild hält kurz inne
  drawRest(ctx) { // dunkles Band quer durchs Bild, darin der Schriftzug in Glut – blendet weich ein und aus
    const k = this.restT, a = k > 140 ? (170 - k) / 30 : k < 40 ? k / 40 : 1;
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, 70, 0, 130); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,0.7)'); g.addColorStop(0.7, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 70, View.w, 60);
    const txt = tr('restLit');
    this.big(ctx, txt, View.cx, 92, Font.width(txt) * 2 > View.w - 24 ? 1 : 2, ['#fcfcfc', '#fce0a8', '#f8b800', '#fc7460', '#e83c20', '#a80020', '#580008'], null, '#000');
    ctx.restore();
  },

  // Bestzeit pro Stage (getrennt für den Leicht-Modus), dauerhaft im Browser gespeichert
  recordTime() {
    const key = 'nachtmahr.best' + (W.stageDef.id ?? W.stage) + (Options.easy ? 'e' : ''), t = W.stageFrames;
    let best = 0;
    try { best = parseInt(localStorage.getItem(key) || '0', 10) || 0; } catch (e) { best = 0; }
    this.clearTime = t; this.newBest = !best || t < best; this.bestTime = this.newBest ? t : best;
    if (this.newBest) try { localStorage.setItem(key, String(t)); } catch (e) { /* privater Modus */ }
  },
  fmtTime(f) { const s = f / 60, m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); },

  // ---------------- Update ----------------
  step() {
    if (window.Boot && Boot.hold) { Input.update(); return; } // Ladebildschirm liegt noch darüber: Titel wartet, Tasten verfallen
    Input.update();
    const P = Input.pressed;
    this.t++;
    this.idleT = Input.realHit ? 0 : (this.idleT || 0) + 1; // Leerlauf (für den Attract-Modus)
    // Arcade-Zählwerk: angezeigter Score rollt zum echten hoch
    if (this.dispScore === undefined || W.score < this.dispScore) this.dispScore = W.score;
    else if (this.dispScore < W.score) this.dispScore += Math.max(1, Math.ceil((W.score - this.dispScore) / 6));
    if (this.state === 'title' && !this.revealed && (this.t >= 60 || P.start || P.jump || P.attack)) { // Blitz + Logo-Einschlag
      this.revealed = true; this.revealT = 0; if (this.t < 60) Input.clear();
      this.tStorm.cd = 1; Audio8.sfx('boom'); Audio8.sfx('bell'); Input.rumble(0.9, 0.6, 700);
      setTimeout(() => { if (this.state === 'title') Voice.say('title'); }, 700);
      this.t = Math.max(this.t, 60);
      return;
    }
    if (this.revealed && this.revealT !== undefined) this.revealT++;
    if (this.state === 'title' && this.revealed && this.t % 520 === 0) Audio8.sfx('bell');
    const titleish = ['title', 'options', 'sections', 'minis', 'secload', 'charsel', 'intro', 'scores', 'entry'].includes(this.state);
    Audio8.ambience(titleish ? 'courtyard' : (this.state === 'play' || this.state === 'pause' || this.state === 'pausesec' || this.state === 'map' || this.state === 'warp' || this.state === 'status' || this.state === 'talk' || this.state === 'gewissen' || this.state === 'arena' || this.state === 'huhn' || this.state === 'abenteuer' || this.state === 'bude' || this.state === 'orakel' || this.state === 'fahrkarte' || this.state === 'land' || this.state === 'pfad' || this.state === 'rausch' || this.state === 'shop' || this.state === 'equip' || this.state === 'tools' || this.state === 'demo') && W.room ? W.room.theme : null);
    if (titleish && this.bootBg) this.bootBg.tick(); // Kulisse des Ladebildschirms unter den Menüs
    if (titleish) {
      FX.updateStorm(this.tStorm, View.w, () => { if (Audio8.ready()) setTimeout(() => Audio8.sfx('thunder'), 250 + Math.random() * 600); });
    }
    switch (this.state) {
      case 'title': { // Titelmenü (Schloss-Modus mit Spielstand: FORTSETZEN zuoberst)
        if (this.revealed && this.idleT > 60 * 20) { this.startScores(true); break; } // Attract-Modus
        const items = this.titleItems(), n = items.length;
        this.menu = Math.min(this.menu, n - 1);
        if (P.up || P.down) { this.menu = (this.menu + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
        if ((P.left || P.right) && items.includes('lang')) { Audio8.init(); this.menu = items.indexOf('lang'); this.cycleLang(P.left); Audio8.sfx('select'); break; } // Sprache: auf dem Titel jederzeit mit ◀ ▶
        if (P.start || P.jump || P.attack) {
          Audio8.init(); Audio8.sfx('select');
          const it = items[this.menu];
          if (it === 'cont') { this.castleContinue(); break; }
          if (it === 'minis') { this.openMinis(); break; }
          if (it === 'extras') { this.titleSub = 'extras'; this.menu = 0; break; }
          if (it === 'back') { this.titleSub = null; this.menu = Math.max(0, this.titleItems().indexOf('extras')); break; }
          if (it === 'castle' || it === 'arcade') { this.switchMode(it === 'castle'); break; } // Schloss-Modus (SotN) ⇄ Arcade
          if (it === 'options') { this.go('options'); this.optSel = 0; break; }
          if (it === 'lang') { this.cycleLang(false); break; }
          if (it === 'scores') { this.startScores(false); break; }
          if (it === 'sections') { this.go('sections'); break; } // Abschnittswahl fürs Testspielen
          if (it === 'test') { this.go('milestones'); this.msSel = 0; this.msFrom = 'title'; break; } // Testmodus: Meilensteine
          if (it === 'testEnd') { this.endTest(); break; }
          this.selX = undefined;
          this.go('charsel');
        }
        break;
      }
      case 'entry': this.updateEntry(P); break;
      case 'scores': this.updateScores(); break;
      case 'demo': this.updateDemo(); break;
      case 'options': this.updateOptions(P); break;
      case 'changelog': this.updateChangelog(P); break;
      case 'diag': if (this.t > 8 && (P.start || P.jump || P.attack || P.left)) { this.go('options'); Audio8.sfx('pause'); } else if (P.sub) { Flug.clear(); Audio8.sfx('item'); } break;
      case 'sections': this.updateSections(P); break;
      case 'minis': this.updateMinis(P); break;
      case 'pausesec': this.updateSections(P, true); break;
      case 'secload': { // Ladeanzeige ist schon gezeichnet (secShown): Hintergründe der Ziel-Region vorbauen (runWarm, Balken läuft), dann starten
        const g = this.secGo;
        if (!g || !this.secShown) break;
        if (!g.pre) { g.pre = true; this.prewarmStage(g.s, g.r); this.warmFor = null; this.warmJobs.pop(); this.warmTotal = this.warmJobs.length; break; } // ohne warmRoom: den Raum gibt es noch nicht
        if (this.warming()) break;
        this.secGo = null; this.quickStart = true; this.secArrive = true; // startStage: nur noch den Raum einmal vorzeichnen; secArrive: dort zeigen, was neu ist (Castle.markNew)
        if (g.mini) this.startMini(g.mini);
        else if (g.ms !== undefined) this.startMilestone(g.ms);
        else if (g.ingame) { Audio8.setMusicVolume(0.5); Audio8.muffle(false); W.player.hp = W.player.maxHp; this.startStage(g.s, g.r); }
        else this.newGame(g.s, g.r);
        break;
      }
      case 'charsel': {
        if ((P.up || P.down) && HEROES.hasSkin(Options.character)) { Options.set('skin', Options.skin === 'adv' ? '' : 'adv'); Audio8.sfx('item'); } // zweiter Look
        if (P.left || P.right) {
          const ids = HEROES.list.map(d => d.id), i = ids.indexOf(Options.character);
          Options.set('character', ids[(i + (P.right ? 1 : ids.length - 1)) % ids.length]); Audio8.sfx('select');
        }
        if ((P.start || P.jump || P.attack) && this.t > 10) {
          Audio8.sfx('bigItem');
          if (this.debugStage !== null) this.newGame(this.debugStage, this.debugRoom); else { this.go('intro'); Audio8.stop(); Voice.say(['intro', Options.character]); }
        }
        break;
      }
      case 'intro':
        if ((P.start || P.attack || P.jump) && this.t > 20) { Voice.stop(); this.newGame(0); }
        else if ((this.t > 60 * 9 && !Voice.busy()) || this.t > 60 * 24) this.newGame(0); // Erzähler ausreden lassen
        break;
      case 'card': // Schloss-Modus: Regionsname nur kurz (30–90 Bilder statt 75–140)
        if (this.warming()) break; // erst wenn die Stage fertig vorgebaut ist (Ladebalken auf der Karte)
        { const again = Castle.on && this.regionsSeen && this.regionsSeen.has(W.stage); // Schloss: bekannte Region nur als kurzes Aufblenden, ohne BEREIT?/LOS!
        if ((this.t > (again ? 8 : Castle.on ? 30 : 75) && (again || !Voice.busy())) || this.t > (Castle.on ? 90 : 140) || ((P.start || P.jump || P.attack) && this.t > 12)) { this.go('play'); Audio8.play(W.songName()); Audio8.tempo(1); this.bossName = 0; this.hurryT = 0; this.readyT = Castle.on ? 0 : 1; if (Castle.on && !again) { this.regionT = 1; this.regionW = Castle.wingOf(W.stage, W.roomIdx); this.areaT = 0; } if (Castle.on) (this.regionsSeen || (this.regionsSeen = new Set())).add(W.stage); } }
        break;
      case 'play': this.updatePlay(P); break;
      case 'pause': { // Pausenmenü: WEITER / (KARTE) / LEICHT-MODUS / ABSCHNITT WÄHLEN / ZUM TITEL
        const items = this.pauseItems(), n = items.length;
        if (P.up || P.down) { this.pauseSel = ((this.pauseSel || 0) + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
        const tap = this.pauseAct !== undefined; // Touch: Menüpunkt angetippt
        if (tap) { this.pauseSel = this.pauseAct; this.pauseAct = undefined; }
        const it = items[this.pauseSel || 0], ok = tap || P.jump || P.attack;
        if (Castle.on && P.map) { this.go('map'); Castle.openMap(); Audio8.sfx('select'); } // Select in der Pause: große Karte
        else if (ok && it === 'easy') this.toggleEasy();
        else if (ok && it === 'map') { this.go('map'); Castle.openMap(); Audio8.sfx('select'); } // Schloss-Modus: Karte
        else if (ok && it === 'travel') { Castle.openTravel(); this.go('warp'); Audio8.setMusicVolume(0.5); Audio8.muffle(false); Audio8.sfx('select'); } // Schloss-Modus: Schnellreise von überall (die Pause-Dämpfung der Musik gleich lösen)
        else if (ok && it === 'status') { this.go('status'); Audio8.sfx('select'); } // Schloss-Modus: Werte wie in SotN
        else if (ok && it === 'equip') { this.go('equip'); Castle.openEquip(); Audio8.sfx('select'); } // Schloss-Modus: Ausrüstung und Tränke
        else if (ok && it === 'tools') { this.go('tools'); Audio8.sfx('select'); } // Testmodus: Werkzeugkasten
        else if (ok && it === 'skip') { // Schloss-Modus: Prolog (Schiff, Wald) überspringen – direkt ans Burgtor
          this.unpause = false; this.go('play'); Audio8.setMusicVolume(0.5); Audio8.muffle(false);
          this.castleGo({ s: Levels.STAGES.findIndex(st => st.id === 0), r: 0, place: 'start' });
        }
        else if (ok && it === 'sec') { this.go('pausesec'); Audio8.sfx('select'); } // Abschnittswahl mitten im Spiel
        else if (ok && it === 'changelog') this.openChangelog('pause'); // was ist neu, was testen – ohne Umweg über den Titel
        else if (ok && it === 'title' && this.t > 10) {
          this.unpause = false; Audio8.setMusicVolume(0.5); Audio8.muffle(false); Audio8.sfx('select'); this.finishRun(false); // Score zählt trotzdem
        } else if (P.start || this.unpause || (ok && it === 'resume')) {
          this.unpause = false; this.go('play'); Audio8.setMusicVolume(0.5); Audio8.muffle(false); Audio8.sfx('pause'); }
        break;
      }
      case 'map': // Schlosskarte (nur ?castle): Angriff zoomt, Pfeile scrollen, Sprung/Start zurück zur Pause
        if ((P.start || P.jump || P.map) && this.t > 8) { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('map'); Audio8.sfx('pause'); break; }
        Castle.mapInput(P);
        break;
      case 'status': // Statusbildschirm (nur ?castle): ←→ Werte/Zauber, Sprung/Angriff/Start zurück zur Pause
        if ((P.start || (P.jump && !Castle.statusJump) || (P.attack && !Castle.statusAttack)) && this.t > 8) { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('status'); Audio8.sfx('pause'); } // Seite MAHRE: Angriff legt an
        else Castle.statusInput(P);
        break;
      case 'gewissen': if (Gewissen.input(P)) this.go('play'); break; // Gewissensfrage oder Opferschrein (js/gewissen.js)
      case 'arena': if (Arena.input(P)) this.go('play'); break; // Gladiatorenprüfung: Stufe wählen (js/arena.js)
      case 'huhn': if (Huhn.input(P)) this.go('play'); break; // Hühnerwart: Rätsel und Finderlohn (js/huhn.js)
      case 'abenteuer': if (Dorf.input(P)) this.go('play'); break; // Dorf Unkenbrunn: Verben, Kram, Gespräch mit Antwortwahl (js/dorf.js)
      case 'bude': if (Bude.input(P, Input.held)) this.go('play'); break;
      case 'orakel': if (Orakel.input(P)) this.go('play'); break;
      case 'fahrkarte': if (Bahnhof.input(P)) this.go('play'); break; // Bahnhof Gleis 2: Zielwahl (js/bahnhof.js)
      case 'pfad': if (Pfad.input(P, Input.held)) this.go('play'); break; // Mondinsel: Wegkarte (js/pfad.js)
      case 'burg': if (Burg.input(P, Input.held)) this.go('play'); break; // Klötzchenburg: Verlies in Draufsicht (js/burg.js)
      case 'kart': if (Kart.input(P, Input.held)) this.go('play'); break; // Kesselrennen: Dampfkarts in Mode 7 (js/kart.js)
      case 'laby': if (Laby.input(P, Input.held)) this.go('play'); break; // Traumlabyrinth hinter dem Schlafspiegel: Ich-Sicht (js/laby.js)
      case 'land': if (Umland.input(P, Input.held)) this.go('play'); break; // Umland in Draufsicht (js/umland.js) // Wahrsageautomat in der Hotel-Lobby (js/orakel.js) // Wurfbude „Dosenwerfen“ in der Lichterpassage (js/bude.js)
      case 'rausch': { const r = Rausch.input(P); if (r === true) this.go('play'); break; } // Gong im Kolosseum (js/rausch.js); beim Start blendet castleGo selbst über
      case 'talk': { // Gespräch mit einer Figur (nur Schloss): die Welt steht still, Sprung/Angriff/↑ blättert, Start überspringt
        const r = Castle.talkInput(P);
        if (r) this.go(r === true ? 'play' : r); // beim Bibliothekar geht es weiter in den Laden
        break;
      }
      case 'shop': // Laden des Bibliothekars: ↑↓ wählt, Sprung/Angriff kauft, Start geht
        if (this.t > 8 && Castle.shopInput(P)) { this.go('play'); Audio8.sfx('pause'); }
        break;
      case 'tools': { // Testmodus: Werkzeugkasten aus der Pause
        if (this.t < 8) break;
        const r = Castle.toolsInput(P);
        if (r === 'back') { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('tools'); Audio8.sfx('pause'); }
        else if (r === 'milestones') { this.go('milestones'); this.msSel = 0; this.msFrom = 'tools'; }
        else if (r === 'ending') { Audio8.setMusicVolume(0.5); Audio8.muffle(false); this.startCastleEnding(); }
        break;
      }
      case 'epilogue': { // Schloss-Ende: Abschied der Figuren, dann das Ergebnis
        const r = Castle.talkInput(P);
        if (r) { this.go('results'); Audio8.sfx('bigItem'); }
        break;
      }
      case 'results': { // Ergebnis: NEUES SPIEL+ oder Abspann
        if (this.t < 30) break;
        const r = Castle.resultsInput(P);
        if (r === 'ngplus') this.startNGPlus();
        else if (r === 'credits') { this.go('ending'); this.rubble = []; }
        break;
      }
      case 'milestones': { // Testmodus: Meilenstein wählen (vom Titel oder aus dem Werkzeugkasten)
        if (this.t < 8) break;
        const n = Castle.milestones;
        if (P.up || P.down) { this.msSel = (this.msSel + (P.down ? 1 : n - 1)) % n; Audio8.sfx('select'); }
        if (P.jump || P.attack) { Audio8.sfx('bigItem'); const tg = Castle.msTarget(this.msSel); this.loadSection({ ms: this.msSel, e: { label: Castle.msLabel(this.msSel) }, s: tg.s, r: tg.r }); }
        else if (P.start) { if (this.msFrom === 'tools') this.go('tools'); else this.go('title'); Audio8.sfx('pause'); }
        break;
      }
      case 'equip': // Ausrüstung (Pause): ↑↓ wählt, ←→ wechselt, Sprung trinkt, Start zurück zur Pause
        if (this.t > 8 && Castle.equipInput(P)) { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('equip'); Audio8.sfx('pause'); }
        break;
      case 'warp': { // Schnellreise (Warpkammer): Pfeile wählen das Ziel, Sprung/Angriff reist, Start zurück
        if (this.t < 8) break;
        const tg = Castle.warpInput(P);
        if (tg === 'cancel') { this.go('play'); Audio8.sfx('pause'); } else if (tg) { this.state = 'play'; this.warpGo(tg); }
        break;
      }
      case 'fade':
        if (this.t === 17 && this.fadeHold >= 0 && this.warming()) { this.t = 16; this.fadeHold++; break; } // dunkel bleiben, bis der Zielraum gebaut ist
        if (this.t === 18 && this.fadeTo) { // Schloss: Tür in einen anderen Raum (andere Region → Regionskarte)
          const tg = this.fadeTo; this.fadeTo = null; this.castleEnter(tg); break;
        }
        if (this.t === 18 && W.roomIdx + 1 >= W.stageDef.rooms.length) { // letzter Abschnitt ohne Bossarena (Ankunft am Burggraben): Kapitel geschafft –
          if (W.stage + 1 >= Levels.STAGES.length) { this.state = 'play'; W.stageClear(); break; } // ohne Abrechnungsbild (störte den Spielfluss), Bonus still gutgeschrieben
          this.recordTime(); this.rateStage(); W.addScore(W.time * 10 + W.player.hearts * 100 + (this.rankBonus || 0));
          W.player.hp = W.player.maxHp; this.startStage(W.stage + 1); break;
        }
        if (this.t === 18) { if (this.pendingView) this.applyView(this.pendingView); W.loadRoom(W.stage, W.roomIdx + 1); Audio8.play(W.songName(), null, 0.12); } // neuer Musikabschnitt: weich überblenden
        if (this.t > 30) this.state = 'play';
        break;
      case 'respawn':
        if (this.t === 30) {
          if (this.pendingView) this.applyView(this.pendingView);
          W.loadRoom(W.stage, W.roomIdx); W.applyCheckpoint(); W.time = W.stageDef.time;
          if (Castle.on) Castle.settle(null); // Türen und besiegte Bosse wiederherstellen
        }
        if (this.t > 44) { this.go('play'); Audio8.play(W.songName()); Audio8.tempo(1); this.hurryT = 0; this.readyT = Castle.on ? 0 : 1; }
        break;
      case 'clear': this.updateClear(); break;
      case 'gameover': { // Arcade: CONTINUE? 9 … 0 – Taste drücken = sofort weiter in derselben Stage
        const left = 9 - Math.floor(this.t / 60);
        if (left >= 0 && this.t % 60 === 0) Audio8.sfx('tick');
        if (left >= 0 && (P.start || P.jump || P.attack) && this.t > 30) {
          this.runBest = Math.max(this.runBest || 0, W.score); // Score vor dem Continue zählt für die Bestenliste
          Audio8.sfx('bigItem');
          if (Castle.on && Castle.loadSave(true)) { this.castleContinue(true); break; } // Schloss: zurück in die letzte Speicherkammer
          W.score = 0; W.lives = 3; W.nextLife = 20000; W.player = new Player(); this.startStage(W.stage);
        } else if (left < 0 && (this.t > 60 * 10 + 120 || ((P.start || P.jump) && this.t > 60 * 10 + 20))) this.finishRun(false);
        break;
      }
      case 'ending':
        if (this.t % 50 === 0 && this.t < 330) { Audio8.sfx('wall'); Input.rumble(0.3, 0.5, 200); }
        if (this.t === 380) Voice.say('ending');
        if (this.t > 60 * 30 && (P.start || P.jump || P.attack)) this.finishRun(true);
        break;
    }
  },

  cycleLang(back) { // nächste Sprache – mit Hörprobe der Titelansage
    const L = I18N.LANGS, i = L.indexOf(Options.lang);
    Options.set('lang', L[(i + (back ? L.length - 1 : 1)) % L.length]);
    this.applyLang(); Voice.stop(); Voice.preload(); Voice.say('title'); this.langFx = 30;
  },
  updateOptions(P) {
    const n = OPTION_ITEMS.length;
    if (P.up) { this.optSel = (this.optSel + n - 1) % n; Audio8.sfx('select'); }
    if (P.down) { this.optSel = (this.optSel + 1) % n; Audio8.sfx('select'); }
    const it = OPTION_ITEMS[this.optSel];
    const left = P.left, right = P.right || P.jump || P.attack;
    if (P.start || (it.key === 'back' && (P.jump || P.attack))) { this.go('title'); Audio8.sfx('pause'); return; }
    if (it.key === 'changelog') { if (right) this.openChangelog('options'); return; }
    if (it.key === 'diag') { if (right) { this.go('diag'); Audio8.sfx('select'); } return; }
    if (!(left || right)) return;
    if (it.key === 'music') {
      Options.set('music', clamp(Options.music + (left ? -1 : 1), 0, 10));
      Audio8.setMusicLevel(Options.music / 8);
    } else if (it.key === 'sfx') {
      Options.set('sfx', clamp(Options.sfx + (left ? -1 : 1), 0, 10));
      Audio8.setSfxLevel(Options.sfx / 8);
    } else if (it.key === 'hdmusic') { // wirkt sofort auf das laufende Stück
      Options.toggle('hdmusic'); Audio8.orchWant(); return;
    } else if (it.key === 'hdsfx') { // gleich zum Vergleich anhören: Peitschenknall, dann ein Treffer auf Knochen
      Options.toggle('hdsfx'); Audio8.sfx('crack'); setTimeout(() => Audio8.sfx('hit_knochen'), 260); setTimeout(() => Audio8.sfx('kill_knochen'), 620); return;
    } else if (it.key === 'speed') { const L = [100, 85, 70], i = L.indexOf(Options.speed); Options.set('speed', L[(i + (left ? L.length - 1 : 1)) % L.length]); } else if (it.key === 'lang') this.cycleLang(left); else if (it.key === 'voice') {
      Options.toggle('voice');
      if (Options.voice) Voice.say('title'); else Voice.stop();
    } else if (it.key === 'bild') this.cycleBild(left ? -1 : 1);
    else if (it.key === 'fullscreen') this.toggleFullscreen();
    else if (it.key !== 'back') Options.toggle(it.key);
    Audio8.sfx('item');
  },

  updatePlay(P) {
    if (this.mini && W.player && W.player.alive) { // Minispiel aus dem Titelmenü: gleich öffnen; zurück im Ausgangsraum = vorbei
      const m = this.mini;
      if (!m.opened) { m.opened = true; const M = MINIS.find(x => x.id === m.id); if (M && M.open() !== false) return; }
      else if (W.stage === m.s && W.roomIdx === m.r) { Audio8.sfx('select'); this.toTitle(); return; }
    }
    if (Castle.on && W.player && !W.player.alive && W.player.deadT > 36 && W.player.deadT < 83 && (P.jump || P.attack || P.start)) W.player.deadT = 83; // Taste: sofort weiter
    if (this.banter && this.banter.t >= 0) { this.holdBanter(P); return; } // Wortgeplänkel vor dem Kampf: die Welt steht still
    if (P.start && W.player.alive) { this.go('pause'); this.pauseSel = 0; Audio8.setMusicVolume(0.3); Audio8.muffle(true); Audio8.sfx('pause'); this.saveResume(); return; } // Schloss: Pause = Fortsetzungspunkt
    if (Castle.on && P.map) { // Karte: mit ↑ Ruf-Mahr wechseln, mit ↓ Schnellreise, sonst Karte über dem Spiel
      if (Input.held.up && Castle.mahrCycle()) { /* gewechselt */ }
      else if (Input.held.down && Castle.travelOk()) { Castle.openTravel(); this.go('warp'); Audio8.sfx('select'); return; }
      else Castle.toggleOverlay();
    } // Schloss: Select/Tab – Karte durchscheinend über dem Spiel
    if (this.readyT > 0) { // READY? … GO! (das Spiel läuft dabei schon)
      this.readyT++;
      if (this.readyT === 3) Audio8.sfx('ready');
      if (this.readyT === 42) Audio8.sfx('go');
      if (this.readyT > 80) this.readyT = 0;
    }
    if (this.annT > 0) this.annT--;
    if (this.restT > 0) this.restT--;
    if (this.shoutT > 0) this.shoutT--;
    if (this.noteT > 0) this.noteT--;
    if (this.noteT > 20 && this.noteAt && this.noteAt !== W.stage + ':' + W.roomIdx) this.noteT = 20; // Raum verlassen: sein Hinweis („Spring von Lüster zu Lüster!“) blendet aus, statt im nächsten Raum weiterzustehen
    if (W.slowmo > 0) { W.slowmo--; if (this.t % 3) return; } // Zeitlupe
    if (Castle.on && typeof Geist !== 'undefined') Geist.step(P); // Geisterkamera: ↓ + SUB hebt sie, dann gehört ihr die Eingabe (js/geist.js)
    if (Castle.on) Castle.preUpdate(P); // Schloss: Zauberbefehl erkannt → Angriff wird zum Zauber
    W.update(); this.updateBars();
    if (Castle.on && this.state === 'play') Castle.update(P); // Schloss: Kartenzellen aufdecken, Türen benutzen
    Rausch.tick(); // Bossrausch: von Kammer zu Kammer (js/rausch.js)
    if (typeof Irrlicht !== 'undefined') Irrlicht.tick(); // zweiter Controller: das Irrlicht fliegt mit (js/irrlicht.js)
    if (typeof Geist !== 'undefined') Geist.post(); // Geisterkamera: echte Tastenlage zurück, erst nach Türen und Aufzügen (js/geist.js)
    if (!W.cleared) W.stageFrames++;
    if (this.hurryT > 0) this.hurryT--;
    if (W.boss && this.bossName < 150 && !W.boss.holdIntro) { if (this.bossName === 0) { Voice.say(W.boss.voice || 'boss' + (W.stage + 1)); this.startBanter(); } this.bossName++; if (this.bossName === Auftritt.HIT) Auftritt.hit(); }
    if (this.banter) this.tickBanter();
    const p = W.player;
    if (p.alive && p.hp <= p.maxHp / 4 && this.t % 50 === 0) Audio8.sfx('beat');
    if (!Castle.on && p.alive && !W.cleared && W.freeze === 0 && ++W.timeSub >= 40) { // Schloss: kein Zeitlimit
      W.timeSub = 0; W.time--;
      if (W.time <= 30 && W.time > 0) Audio8.sfx('tick');
      if (W.time === 60) { this.hurryT = 150; Audio8.tempo(1.12); Audio8.sfx('bell'); } // Zeit wird knapp: Musik zieht an
      if (W.time <= 0) { W.time = 0; p.die(); }
    }
  },

  updateClear() {
    W.update();
    if (this.tallyPhase === 0 && this.t > 80) this.tallyPhase = 1;
    if (this.tallyPhase === 1) {
      if (W.time > 0) {
        const n = Math.min(9, W.time); W.time -= n; W.addScore(n * 10);
        if (this.t % 3 === 0) Audio8.sfx('tick');
      } else { this.tallyPhase = 2; this.t2 = this.t; W.addScore(W.player.hearts * 100 + this.rankBonus); Audio8.sfx('money'); }
    }
    if (this.tallyPhase === 2 && ++this.rankT === 25) { Audio8.sfx('stamp'); W.shake = 10; Input.rumble(0.5, 0.5, 250); } // Rang-Stempel
    if (this.tallyPhase === 2 && this.t - this.t2 > 150) {
      if (W.stage + 1 < Levels.STAGES.length) { W.player.hp = W.player.maxHp; this.startStage(W.stage + 1); }
      else if (Castle.on) this.startCastleEnding(); // Schloss: Epilog und Ergebnis vor dem Abspann
      else { this.saveHi(); this.go('ending'); Audio8.play('ending'); this.rubble = []; }
    }
  },

  // ---------------- Render ----------------
  render() {
    const ctx = this.ctx, w = View.w;
    const loading = this.state === 'secload' || (this.state === 'card' && this.warming()) || (this.state === 'fade' && this.fadeHold > 20); // Lade-Kranz (index.html) an/aus
    if (loading !== !!this.spinOn) { this.spinOn = loading; const el = document.getElementById('loadspin'); if (el) el.classList.toggle('on', loading); }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, 240);
    switch (this.state) {
      case 'title': this.drawTitle(ctx); break;
      case 'options': this.drawOptions(ctx); break;
      case 'changelog': this.drawChangelog(ctx); break;
      case 'diag': this.drawDiag(ctx); break;
      case 'sections': this.drawSections(ctx); break;
      case 'minis': this.drawMinis(ctx); break;
      case 'milestones': Castle.drawMilestones(ctx, this.t, this.msSel || 0); break;
      case 'epilogue': { // Schloss-Ende: Morgendämmerung über der Burg, darüber das Gesprächsfenster
        this.drawSkyScene(ctx, false, 150);
        ctx.fillStyle = 'rgba(252,160,68,0.4)'; ctx.fillRect(0, 140, View.w, 68); ctx.fillStyle = 'rgba(248,120,88,0.25)'; ctx.fillRect(0, 100, View.w, 40);
        Castle.drawTalk(ctx, this.t); break;
      }
      case 'results': Castle.drawResults(ctx, this.t); break;
      case 'secload': this.drawSecLoad(ctx); break;
      case 'charsel': this.drawCharSel(ctx); break;
      case 'intro': this.drawIntro(ctx); break;
      case 'card': this.drawHud(ctx); this.drawCard(ctx); break;
      case 'gameover': this.drawGameOver(ctx); break;
      case 'ending': this.drawEnding(ctx); break;
      case 'scores': this.drawScores(ctx); break;
      case 'entry': this.drawEntry(ctx); break;
      case 'kart': Kart.draw(ctx, this.t); break; // Kesselrennen: füllt das ganze Bild selbst
      case 'laby': Laby.draw(ctx, this.t); break; // Traumlabyrinth: füllt das ganze Bild selbst (ohne die Schlosswelt darunter)
      default:
        W.draw(ctx);
        Mode7.wave(ctx, 32, 208, View.w, W.waveAmp(), W.frame);
        if (W.cinema > 0) this.drawCinema(ctx);
        Duell.drawImpact(ctx); // Finisher: Scherenschnitt beim letzten Treffer
        const cameraUp = this.state === 'play' && Castle.on && typeof Geist !== 'undefined' && Geist.on;
        if (this.state === 'play' && Castle.on && !cameraUp) Castle.drawGuide(ctx);
        if (this.state === 'play' && Castle.on && typeof Geist !== 'undefined') Geist.draw(ctx); // Geisterkamera: Sucher, Foto, Hinweis (js/geist.js)
        this.drawCombo(ctx);
        if (Castle.on && typeof Moto !== 'undefined' && Moto.drawHud) Moto.drawHud(ctx); // Zeitfahren (Versuchsstrecke): Uhr, Bestzeit, Medaille
        this.drawHud(ctx);
        if (this.state === 'play' && Castle.on && Castle.overlay) Castle.draw(ctx, this.t, false, true); // Karten-Overlay (Select/Tab)
        if (this.state === 'pause') this.drawPause(ctx);
        if (this.state === 'pausesec') this.drawSections(ctx, true);
        if (this.state === 'map') Castle.draw(ctx, this.t);
        if (this.state === 'warp') Castle.draw(ctx, this.t, true);
        if (this.state === 'status') Castle.drawStatus(ctx, this.t);
        if (this.state === 'talk') Castle.drawTalk(ctx, this.t);
        if (this.state === 'gewissen') Gewissen.draw(ctx, this.t);
        if (this.state === 'arena') Arena.draw(ctx, this.t);
        if (this.state === 'huhn') Huhn.draw(ctx, this.t);
        if (this.state === 'abenteuer') Dorf.drawUI(ctx, this.t);
        if (this.state === 'bude') Bude.draw(ctx, this.t);
        if (this.state === 'orakel') Orakel.draw(ctx, this.t);
        if (this.state === 'fahrkarte') Bahnhof.draw(ctx, this.t);
        if (this.state === 'land') Umland.draw(ctx, this.t);
        if (this.state === 'burg') Burg.draw(ctx, this.t);
        if (this.state === 'pfad') Pfad.draw(ctx, this.t);
        if (this.state === 'rausch') Rausch.draw(ctx, this.t);
        if (this.state === 'play') { Arena.drawHud(ctx); Rausch.drawHud(ctx); this.drawRegionTitle(ctx); if (Castle.on && typeof Traum !== 'undefined') Traum.drawHud(ctx); } // Traum: „Die Türmerin erwacht“
        if (this.state === 'shop') Castle.drawShop(ctx, this.t);
        if (this.state === 'equip') Castle.drawEquip(ctx, this.t);
        if (this.state === 'tools') Castle.drawTools(ctx, this.t);
        if (this.state === 'fade') { const a = this.t < 18 ? this.t / 16 : 1 - (this.t - 18) / 12; this.mosaicFade(ctx, a); if (this.fadeWarp) this.warpSwirl(ctx, a); }
        if (this.state === 'respawn') this.mosaicFade(ctx, this.t < 30 ? this.t / 28 : 1 - (this.t - 30) / 14);
        if (this.hurryT > 0 && this.state === 'play') this.drawHurry(ctx);
        if (this.state === 'play' && W.boss && this.bossName > 0 && this.bossName < 150) this.drawBossBanner(ctx);
        if (this.state === 'play' && this.banter) this.drawBanter(ctx);
        if (this.state === 'play' && this.readyT > 0) this.drawReady(ctx);
        if (this.state === 'play' && this.annT > 0) this.drawAnnounce(ctx);
        if (this.state === 'play' && this.restT > 0) this.drawRest(ctx);
        if (this.state === 'play' && this.shoutT > 0) this.drawShout(ctx);
        if (this.state === 'play' && !cameraUp) this.drawTut(ctx);
        if (this.state === 'play' && this.noteT > 0) this.drawNote(ctx);
        if (this.state === 'play') Duell.drawReport(ctx); // Kampfakte nach dem Bosssieg
        if (this.state === 'play' && !cameraUp) for (const e of W.ents) if (e.drawHud && !e.dead) e.drawHud(ctx);
        if (this.state === 'play' && Castle.on && !Castle.overlay && !cameraUp && !(typeof Geist !== 'undefined' && Geist.showingPhoto)) Castle.drawGoalToast(ctx);
        if (this.state === 'clear') this.drawClear(ctx);
        if (this.state === 'demo') this.drawDemo(ctx);
    }
    this.drawToast(ctx);
  },

  // SNES-Mosaik + Abdunkeln für Raumwechsel
  mosaicFade(ctx, a) {
    a = clamp(a, 0, 1);
    if (a <= 0) return;
    Mode7.mosaic(ctx, 32, 208, View.w, 1 + Math.floor(a * 10));
    ctx.fillStyle = `rgba(0,0,0,${a * 0.85})`; ctx.fillRect(0, 32, View.w, 208);
  },

  // Reise durch eine Warpkammer: Lichtarme wirbeln um den Helden, ziehen sich zusammen (a → 1) und gehen am Ziel wieder auf
  warpSwirl(ctx, a) {
    const p = W.player; a = clamp(a, 0, 1); if (!p || a <= 0) return;
    const tower = W.room && W.room.wrap, cx = tower ? View.cx : clamp(p.cx - W.cam.x, 20, View.w - 20), cy = 32 + clamp(p.cy - W.cam.y, 20, View.fh - 20), t = this.t;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 32, View.w, 208); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < 4; arm++) for (let i = 0; i < 24; i++) {
      const u = i / 23, an = arm * 1.571 + u * 4.6 + t * 0.2, r = 6 + (14 + u * 150) * (1.12 - a), s = Math.max(1, Math.round(4 - u * 3)), x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r * 0.86;
      ctx.globalAlpha = Math.min(1, a * 1.6) * (1 - u * 0.75); ctx.fillStyle = u < 0.2 ? '#ffffff' : u < 0.55 ? '#a8ecff' : arm & 1 ? '#38a8ff' : '#7c70ff';
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    }
    const R = Math.round(10 + a * 30); // heller Kern
    for (let k = 3; k > 0; k--) { ctx.globalAlpha = a * 0.22; ctx.fillStyle = k === 1 ? '#ffffff' : '#58c8ff'; ctx.beginPath(); ctx.arc(cx, cy, R * k / 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  },

  // Kino-Balken beim Boss-Auftritt
  drawCinema(ctx) {
    const c = W.cinema, h = Math.round(Math.min(24, (110 - c) * 1.6, c * 1.6));
    ctx.fillStyle = '#000'; ctx.fillRect(0, 32, View.w, h); ctx.fillRect(0, 240 - h, View.w, h);
    ctx.fillStyle = '#a80020'; ctx.fillRect(0, 32 + h, View.w, 1); ctx.fillRect(0, 239 - h, View.w, 1);
  },

  drawCombo(ctx) {
    const c = W.combo;
    if (c.n < 3 || this.state === 'talk' || this.state === 'shop' || this.banter || this.shoutT > 0 || (W.boss && this.bossName > 0 && this.bossName < 150)) return; // Gesprächskasten, Wortgeplänkel oder Namensband des Bosses: der Zähler lag darunter bzw. darüber
    ctx.globalAlpha = c.t < 30 ? c.t / 30 : 1;
    const s = c.pop > 0 ? 3 : 2, mul = W.comboMul();
    this.big(ctx, c.n + ' COMBO', 8 + Font.width(c.n + ' COMBO') * s / 2, 38 - (s - 2) * 2, s, ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'], null, '#000');
    // Combo-Zeitbalken: läuft ab, wenn kein Treffer nachkommt
    ctx.fillStyle = '#000'; ctx.fillRect(9, 53, 44, 4);
    ctx.fillStyle = c.t < 45 && (W.frame & 4) ? '#fc7460' : '#f8b800'; ctx.fillRect(10, 54, Math.round(42 * c.t / 150), 2);
    if (mul > 1) Font.draw(ctx, tr('scoreX', mul), 10, 59, '#fce0a8', { shadow: '#000' });
    ctx.globalAlpha = 1;
  },

  drawScores(ctx) {
    const cx = View.cx;
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(cx - 120, 36, 240, 178);
    ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 120, 36, 240, 1); ctx.fillRect(cx - 120, 213, 240, 1); ctx.fillRect(cx - 114, 70, 228, 1);
    this.big(ctx, tr('hiTitle'), cx, 42, 2, LOGO, null, '#000');
    if (Options.easy) Font.draw(ctx, tr('tagEasy'), cx + 114, 40, '#58f898', { align: 'right' });
    Font.draw(ctx, tr('nameCol'), cx - 76, 61, '#7c7c7c'); Font.draw(ctx, tr('hudScore'), cx + 34, 61, '#7c7c7c', { align: 'right' });
    Font.draw(ctx, tr('hudStage'), cx + 66, 61, '#7c7c7c', { align: 'center' });
    const ROWC = ['#f8b800', '#e4e4e4', '#e09060'];
    Scores.list().forEach((e, i) => {
      if (this.t < i * 5) return; // Zeilen erscheinen nacheinander
      const y = 76 + i * 13, hl = i === this.hiLight;
      if (hl && (this.t >> 3) % 2) { ctx.fillStyle = 'rgba(200,144,32,0.28)'; ctx.fillRect(cx - 114, y - 3, 228, 12); }
      const c = hl ? '#fcfcfc' : ROWC[i] || '#a0a0a0';
      Font.draw(ctx, (i < 9 ? ' ' : '') + (i + 1) + '.', cx - 110, y, c);
      Font.draw(ctx, e.n, cx - 76, y, c);
      Font.draw(ctx, String(e.s).padStart(6, '0'), cx + 34, y, c, { align: 'right' });
      Font.draw(ctx, e.st > Levels.STAGES.length ? tr('allClear') : String(e.st), cx + 66, y, c, { align: 'center' });
      const hd = HEROES.def(e.c); // Kopf-Symbol des Helden
      hd.icon.forEach((row, yy) => [...row].forEach((ch, xx) => { if (hd.iconPal[ch]) { ctx.fillStyle = hd.iconPal[ch]; ctx.fillRect(cx + 94 + xx, y + yy, 1, 1); } }));
    });
    if ((this.t >> 5) % 2) Font.draw(ctx, tr('pressStart'), cx, 224, '#bcbcbc', { align: 'center', shadow: '#000' });
  },

  drawEntry(ctx) {
    const cx = View.cx, e = this.entry, A = Scores.ALPHA;
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(cx - 120, 40, 240, 156);
    ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 120, 40, 240, 1); ctx.fillRect(cx - 120, 195, 240, 1);
    const pop = this.t < 10 ? Math.round((10 - this.t) / 3) : 0;
    this.big(ctx, tr('newHi'), cx, 48 - pop * 3, 2 + (pop > 1 ? 1 : 0), ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'], '#200000', '#000');
    Font.draw(ctx, tr('placeN', e.rank + 1) + '   ' + String(e.s).padStart(6, '0'), cx, 72, '#fcfcfc', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('enterName'), cx, 88, '#a4e4fc', { align: 'center' });
    for (let i = 0; i < 3; i++) {
      const x = cx - 36 + i * 36, on = i === e.pos && !e.done;
      ctx.fillStyle = on ? '#c89020' : '#3c2008'; ctx.fillRect(x - 14, 103, 28, 36);
      ctx.fillStyle = on ? '#3c0810' : '#120610'; ctx.fillRect(x - 13, 104, 26, 34);
      if (!on || (this.t >> 3) % 4 !== 3) this.big(ctx, A[e.chars[i]], x, 110, 3, on ? ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'] : ['#fcfcfc', '#d8d8d8', '#bcbcbc', '#a0a0a0', '#8c8c8c', '#7c7c7c', '#5c5c5c'], null, '#000');
      if (on) { // Pfeile: Buchstabe wählen
        ctx.fillStyle = (this.t >> 4) % 2 ? '#fce0a8' : '#f8b800';
        ctx.fillRect(x, 96, 1, 1); ctx.fillRect(x - 1, 97, 3, 1); ctx.fillRect(x - 2, 98, 5, 1);
        ctx.fillRect(x - 2, 144, 5, 1); ctx.fillRect(x - 1, 145, 3, 1); ctx.fillRect(x, 146, 1, 1);
      }
    }
    if (e.done) { if ((this.t >> 2) % 2) Font.draw(ctx, 'OK!', cx, 160, '#58f898', { align: 'center' }); }
    else {
      Font.draw(ctx, tr('entryHelp'), cx, 160, '#7c7c7c', { align: 'center' });
      const left = Math.max(0, 30 - Math.floor(this.t / 60));
      Font.draw(ctx, String(left).padStart(2, '0'), cx, 176, left <= 5 && (this.t & 8) ? '#fc7460' : '#bcbcbc', { align: 'center' });
    }
  },

  drawDemo(ctx) {
    if ((this.t >> 5) % 2 === 0) this.big(ctx, tr('demo'), View.cx, 40, 2, ['#fcfcfc', '#e4e4fc', '#a4e4fc', '#3cbcfc', '#0078f8', '#0058f8', '#00288c'], null, '#000');
    if ((this.t >> 4) % 2) Font.draw(ctx, tr('pressStart'), View.cx, 196, '#fcfcfc', { align: 'center', shadow: '#000' });
  },

  // Regionstitel beim ersten Betreten: Goldlinien laufen von der Mitte auseinander, der Name blendet ein, das Spiel läuft dabei weiter
  // Schloss: anderer Schlossteil betreten – beim ersten Mal groß in der Bildmitte, sonst als kleine Zeile oben rechts
  areaTitle(w, big) {
    if (big) { this.regionT = 1; this.areaT = 0; } else { this.areaT = 1; this.regionT = 0; }
    this.regionW = w;
  },
  drawAreaLine(ctx) {
    if (!(this.areaT > 0)) return;
    const k = this.areaT++, END = 150; if (k > END) { this.areaT = 0; return; }
    const a = clamp(Math.min((k - 6) / 14, (END - k) / 24), 0, 1), s = Castle.actName(this.regionW) + ' · ' + Castle.wingName(this.regionW), w = Font.width(s), x = View.w - w - 16, y = 37;
    if (a <= 0) return;
    ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#04020a'; ctx.fillRect(x - 6, y - 4, w + 22, 14);
    ctx.globalAlpha = a; ctx.fillStyle = '#c89020'; ctx.fillRect(x - 6, y + 10, w + 22, 1); ctx.fillStyle = Castle.wingColor(this.regionW); ctx.fillRect(x - 3, y, 5, 5);
    Font.draw(ctx, s, x + 6, y - 1, '#fce8b0', { shadow: '#000' });
    ctx.globalAlpha = 1;
  },
  drawRegionTitle(ctx) {
    this.drawAreaLine(ctx);
    if (!(this.regionT > 0)) return;
    const k = this.regionT++, END = 190; if (k > END) { this.regionT = 0; return; }
    if (k === 2) Audio8.sfx('announce');
    const cx = View.cx, y = 94, a = clamp(Math.min(k / 16, (END - k) / 26), 0, 1), L = Math.round(Math.min(View.w / 2 - 14, 150) * clamp(k / 26, 0, 1)), nm = Castle.wingName(this.regionW ?? 0), sc = Font.width(nm) * 2 > View.w - 28 ? 1 : 2;
    ctx.save(); ctx.globalAlpha = a * 0.62; const g = ctx.createLinearGradient(0, y - 18, 0, y + 46); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(4,2,10,1)'); g.addColorStop(0.7, 'rgba(4,2,10,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - 18, View.w, 64); ctx.restore();
    ctx.globalAlpha = a; ctx.fillStyle = '#c89020'; ctx.fillRect(cx - L, y - 3, L * 2, 1); ctx.fillRect(cx - L, y + 33, L * 2, 1); ctx.fillStyle = '#fce8b0'; for (const s of [-1, 1]) { ctx.fillRect(cx + s * L - 1, y - 4, 3, 3); ctx.fillRect(cx + s * L - 1, y + 32, 3, 3); }
    ctx.fillStyle = '#fce8b0'; ctx.fillRect(cx - 1, y - 5, 3, 5); ctx.fillRect(cx - 3, y - 3, 7, 1);
    Font.draw(ctx, Castle.actName(this.regionW ?? 0), cx, y + 2, '#c8b890', { align: 'center', shadow: '#000' });
    const rise = Math.round(Math.max(0, 14 - k) * 0.6); ctx.globalAlpha = a * clamp((k - 8) / 14, 0, 1); this.big(ctx, nm, cx, y + 13 + rise, sc, LOGO, null, '#000');
    const dn = Castle.dreamName ? Castle.dreamName(this.regionW ?? 0) : ''; // wessen Traum ist das? (js/traum.js)
    if (dn) { ctx.globalAlpha = a * clamp((k - 30) / 20, 0, 1); Font.draw(ctx, dn, cx, y + 37, '#a8c0f0', { align: 'center', shadow: '#000' }); }
    ctx.globalAlpha = 1;
  },

  drawReady(ctx) {
    const k = this.readyT, cx = View.cx;
    if (k < 40) {
      if (k < 8 || (k >> 3) % 2 === 0) this.big(ctx, tr('ready'), cx, 92, 3, ['#fcfcfc', '#e4e4fc', '#a4e4fc', '#3cbcfc', '#0078f8', '#0058f8', '#00288c'], null, '#000');
      return;
    }
    const sc = k < 48 ? Math.round(4 + (48 - k) * 0.6) : 4; // GO! fliegt groß rein
    ctx.globalAlpha = k > 70 ? (80 - k) / 10 : 1;
    this.big(ctx, tr('go'), cx, 90 - (sc - 4) * 3, sc, ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'], '#200000', '#000');
    ctx.globalAlpha = 1;
  },

  drawAnnounce(ctx) {
    const k = 72 - this.annT, sc = k < 6 ? 6 - Math.floor(k / 2) : 3;
    ctx.globalAlpha = this.annT < 15 ? this.annT / 15 : 1;
    this.big(ctx, tr('hype')[this.annIdx], View.cx, 70 - (sc - 3) * 3, sc, ['#fcfcfc', '#fce0a8', '#f8b800', '#fc7460', '#e83c20', '#a80020', '#580008'], null, '#000');
    ctx.globalAlpha = 1;
  },

  // Pixel-Dissolve: 8x8-Blöcke in Bayer-Reihenfolge
  dissolve(ctx, a) {
    a = clamp(a, 0, 1);
    if (a <= 0) return;
    ctx.fillStyle = '#000';
    for (let by = 0; by < 26; by++) for (let bx = 0; bx < Math.ceil(View.w / 8); bx++) {
      if (a * 16 > BAY4[(by & 3) * 4 + (bx & 3)] + ((bx + by) % 3) * 0.3) ctx.fillRect(bx * 8, 32 + by * 8, 8, 8);
    }
  },

  // Leicht-Modus mitten im Spiel umschalten: doppelte Lebensleiste und doppelter Schaden, die Leiste wird mitskaliert
  toggleEasy() {
    const p = W.player, old = p.maxHp;
    Options.toggle('easy');
    p.maxHp = Options.maxHp; p.hp = Math.max(1, Math.min(p.maxHp, Math.round(p.hp * p.maxHp / old)));
    Audio8.sfx(Options.easy ? 'heart' : 'select');
  },
  // Optionsliste mit mehr als zehn Zeilen: oberste sichtbare Zeile; rollt nur, wenn die Auswahl das Fenster verlässt
  optFirst() {
    const n = OPTION_ITEMS.length, V = 10; if (n <= V) return 0;
    let f = this.optTop || 0; if (this.optSel < f) f = this.optSel; else if (this.optSel > f + V - 1) f = this.optSel - V + 1;
    return (this.optTop = clamp(f, 0, n - V));
  },
  // Touch in Titel-, Options-, Abschnitts- und Testmenü: Tipp auf einen Eintrag wählt ihn, ein zweiter Tipp auf den gewählten löst ihn aus
  // (Rückgabe: die Taste, die input.js dafür auslöst, sonst null)
  menuTap(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(), y = (clientY - r.top) / r.height * 240;
    let rows = null, sel = 0;
    if (this.state === 'charsel') {
      const x = (clientX - r.left) / r.width * View.w, dx = x - View.cx;
      if (x < 0 || x >= View.w) return null;
      if (y >= 202 && y <= 215 && Math.abs(dx) <= HERO_CARD.w / 2 && HEROES.hasSkin(Options.character)) return 'down';
      if (y < HERO_CARD.y || y >= HERO_CARD.y + HERO_CARD.h || this.selX === undefined) return null;
      const slot = Math.round(this.selX + dx / HERO_CARD.step);
      if (Math.abs(dx - (slot - this.selX) * HERO_CARD.step) >= HERO_CARD.w / 2 || Math.abs(dx) >= this.galleryWidth() / 2) return null;
      const id = this.heroAtSlot(slot).id;
      if (id === Options.character) return 'jump';
      Options.set('character', id); Audio8.sfx('select'); return null;
    }
    if (this.state === 'title' && this.revealed && this.titleRows) { rows = this.titleRows; sel = this.menu; }
    else if (this.state === 'options') {
      const n = OPTION_ITEMS.length, step = n > 9 ? 12 : 14, first = this.optFirst(); // wie drawOptions
      rows = { y0: 61 - first * step, sp: step, lo: first, hi: Math.min(n, first + 10) }; sel = this.optSel;
    }
    else if (this.state === 'milestones' && this.t >= 8) { rows = { y0: 33, sp: 17, lo: 0, hi: Castle.milestones }; sel = this.msSel || 0; } // wie Castle.drawMilestones
    else if (this.state === 'tools' && this.t > 8) { rows = { y0: 33, sp: 13, lo: 0, hi: Castle.toolCount }; sel = Castle.toolSel; } // wie Castle.drawTools
    else if ((this.state === 'sections' || this.state === 'pausesec') && this.t > 8) { // Abschnittswahl (wie drawSections): Überschriften zählen nicht
      const L = this.sectionList(), rooms = L.filter(e => !e.head), top = this.secTop(L);
      const k = Math.floor((y - 56) / 11), e = k >= 0 && k < 13 ? L[top + k] : null;
      if (!e || e.head) return null;
      const i = rooms.indexOf(e); if (i === this.secSel) return 'jump';
      this.secSel = i; Audio8.sfx('select'); return null;
    }
    else if (this.state === 'minis' && this.t > 8) { // Minispiele (wie drawMinis): zwei Zeilen je Eintrag
      const n = MINIS.length, sel0 = this.miniSel || 0, R = this.miniRows(), top = R.top, k = Math.floor((y - 57) / R.sp);
      if (k < 0 || k >= R.rows || top + k >= n) return null;
      if (top + k === sel0) return 'jump';
      this.miniSel = top + k; Audio8.sfx('select'); return null;
    }
    if (!rows) return null;
    const i = Math.floor((y - rows.y0) / rows.sp);
    if (i < rows.lo || i >= rows.hi) return null;
    if (i === sel) return 'jump';
    if (this.state === 'title') this.menu = i; else if (this.state === 'milestones') this.msSel = i; else if (this.state === 'tools') Castle.toolSel = i; else this.optSel = i;
    Audio8.sfx('select'); return null;
  },
  // Touch im Pausenmenü: Tipp auf einen Menüpunkt wählt ihn (true), sonst geht es weiter
  pauseItems() { return Castle.on ? ['resume', 'map', ...(Castle.travelOk() ? ['travel'] : []), 'status', 'equip', ...(Castle.inPrologue() ? ['skip'] : []), Castle.testing ? 'tools' : 'easy', 'sec', 'changelog', 'title'] : ['resume', 'easy', 'sec', 'changelog', 'title']; },
  pauseLift() { return Math.max(0, this.pauseItems().length - 8) * 12; }, // viele Einträge: das Feld rückt nach oben, damit es auf den Schirm passt
  pauseTouch(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(), y = (clientY - r.top) / r.height * 240;
    const n = this.pauseItems().length, y0 = 123 - this.pauseLift(), i = Math.round((y - y0) / 12); // nächster Menüpunkt, großzügig
    if (i >= 0 && i < n && Math.abs(y - (y0 + i * 12)) < 9) { this.pauseAct = i; return true; }
    return false;
  },
  drawPause(ctx) {
    const ids = this.pauseItems(), extra = (ids.length - 4) * 12;
    const LABEL = { resume: tr('resume'), map: tr('mapTitle') + (Input.device === 'pad' ? ' (SELECT)' : Input.device === 'touch' ? '' : ' (TAB/Q)'), travel: tr('pauseTravel') + (Input.device === 'pad' ? ' (↓ + SELECT)' : Input.device === 'touch' ? '' : ' (↓ + TAB/Q)'), status: tr('castleStatus'), equip: tr('equipTitle'), tools: tr('testTools'), skip: tr('castleSkipPrologue'), easy: tr('optEasy') + ': ' + tr(Options.easy ? 'on' : 'off'), sec: tr('secTitle'), changelog: tr('optChangelog') + (this.chgUnseen() ? ' (' + tr('chgNewN', this.chgUnseen()) + ')' : ''), title: tr('toTitle') };
    const cx = View.cx, items = ids.map(id => LABEL[id]), up = this.pauseLift();
    const hint = tr(Input.device === 'pad' ? 'pausePad' : Input.device === 'touch' ? 'pauseTouch' : 'pauseKey');
    const pw = Math.min(View.w - 8, Math.max(150, Font.width(hint) + 16, ...items.map(s => Font.width(s) + 96)));
    if (Castle.on) Castle.drawGoalBanner(ctx, 66 - up); // Schloss: nächstes Ziel
    ctx.fillStyle = '#000'; ctx.fillRect(cx - pw / 2, 96 - up, pw, 94 + extra);
    ctx.strokeStyle = '#c89020'; ctx.strokeRect(cx - pw / 2 + 0.5, 96.5 - up, pw - 1, 93 + extra);
    Font.draw(ctx, tr('pause'), cx, 104 - up, '#fcfcfc', { align: 'center' });
    items.forEach((s, i) => {
      const on = (this.pauseSel || 0) === i;
      Font.draw(ctx, s, cx - 46, 120 - up + i * 12, on ? (ids[i] === 'easy' && Options.easy ? '#58f898' : '#fcfcfc') : '#8c8c8c');
      if (on && (this.t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, cx - 60, 119 - up + i * 12);
    });
    const full = 196 - up + extra > 228; // volles Menü: der Tonhinweis ersetzt die Tastenzeile, statt sie zu überdecken
    if (!(full && !Audio8.ready())) Font.draw(ctx, hint, cx, 176 - up + extra, '#7c7c7c', { align: 'center' });
    if (!Audio8.ready()) Font.draw(ctx, tr('soundShort'), cx, full ? 176 - up + extra : 196 - up + extra, '#7c7c7c', { align: 'center' });
  },

  panel(ctx, title, sub) {
    const cx = View.cx;
    const pw = Math.max(128, Font.width(sub) + 16);
    ctx.fillStyle = '#000'; ctx.fillRect(cx - pw / 2, 110, pw, 40);
    ctx.strokeStyle = '#c89020'; ctx.strokeRect(cx - pw / 2 + 0.5, 110.5, pw - 1, 39);
    Font.draw(ctx, title, cx, 118, '#fcfcfc', { align: 'center' });
    if ((this.t >> 5) % 2 === 0) Font.draw(ctx, sub, cx, 134, '#bcbcbc', { align: 'center' });
    if (!Audio8.ready()) Font.draw(ctx, tr('soundShort'), cx, 156, '#7c7c7c', { align: 'center' });
  },

  drawToast(ctx) {
    const t = Input.toast;
    if (!t) return;
    const lines = this.wrapLine(t.text, View.w - 20); // lange Urkunden-Texte auf schmalen Schirmen umbrechen statt stauchen
    const w = Math.min(View.w - 4, Math.max(...lines.map(l => Font.width(l))) + 16), h = lines.length * 10 + 3, x = Math.round(View.cx - w / 2), y = 36;
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 3 + i * 10, '#a4e4fc', { align: 'center', fit: w - 8 }));
  },

  // Großschrift mit Zeilen-Farbverlauf, optionaler Kontur und Schatten
  // PS1-Schrift: der Schriftzug als Körper – nach hinten unten extrudiert (dunkle Flanken, je nach Winkel zur Seite) und
  // langsam um die Hochachse gedreht (seitlich gestaucht); zoom > 1 lässt ihn aus der Tiefe heranfliegen
  big3d(ctx, text, cx, y, scale, colors, ang, depth = 6, zoom = 1) {
    return this.text3d(ctx, text, cx, y, scale, colors, { ang, depth, zoom, wobble: 0.16, bob: 0.3, outline: true });
  },
  // PS2-Schrift: jeder Buchstabe ist ein eigener Körper – nach hinten unten extrudiert (Flanken aus der dunklen Farbe
  // des Verlaufs), wiegt sich phasenversetzt um die Hochachse (gestaucht, Flanken wandern zur Seite), schwingt sanft auf
  // und ab; ein Glanzstreifen läuft über die Vorderseiten. Erst alle Umrisse, dann alle Flanken, dann alle Fronten –
  // so verdeckt keine Flanke den Nachbarbuchstaben.
  text3d(ctx, text, cx, y, scale, colors, o = {}) {
    if (!o.fitted) { // breiter als der Schirm (Handy: 256–310 px): waagerecht stauchen statt abschneiden (Boss-Namen, Ausrufe, Regionsnamen)
      const tw = (Font.width(text) + 1) * scale * (o.zoom || 1), mw = View.w - 12;
      if (tw > mw) { ctx.save(); ctx.translate(cx, 0); ctx.scale(Math.max(0.55, mw / tw), 1); ctx.translate(-cx, 0); const r = this.text3d(ctx, text, cx, y, scale, colors, Object.assign({}, o, { fitted: true })); ctx.restore(); return r; }
    }
    const fbk = Font.hasFB(text), top = fbk ? 3 : 0, H = fbk ? 12 : 7, w = Math.min(this.bigCanvas.width, Font.width(text) + 1);
    const T = performance.now() / 16.667, ang = o.ang || 0, zoom = o.zoom || 1, lite = View.lite;
    const depth = Math.max(1, Math.round((o.depth ?? Math.max(2, scale + 1)) * (lite ? 0.6 : 1))), wob = o.wobble ?? 0.2, bob = o.bob ?? 0.4;
    const paint = (col) => this.textLayer(text, col, w, H, top);
    const dark = Array.isArray(colors) ? colors[6] : colors, side = this.sideRamp(dark);
    const L = Font.layout(text), cw = Math.cos(ang) * zoom, mid = y - top * scale + (H * scale) / 2, step = Math.max(1, scale / 2) * zoom, ga = ctx.globalAlpha;
    const totalW = w * scale * cw, x0 = cx - totalW / 2, glossX = ((T * 2.6) % (totalW + 160)) - 80;
    const geo = L.map((g, i) => {
      if (g.ch === ' ') return null;
      const la = ang + Math.sin(T * 0.045 + i * 0.55) * wob, ca = Math.abs(Math.cos(la)) * zoom, sa = Math.sin(la);
      const lcx = x0 + (g.x + g.w / 2) * scale * cw, sw = Math.max(1, g.w * scale * ca), sh = H * scale * zoom;
      return { g, sa, dx: lcx - sw / 2, dy: mid - sh / 2 + Math.sin(T * 0.07 + i * 0.8) * bob * scale, sw, sh, lcx };
    });
    const put = (img, q, ox, oy) => ctx.drawImage(img, q.g.x, 0, q.g.w, H, Math.round(q.dx + ox), Math.round(q.dy + oy), q.sw, q.sh);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (o.shadow) { const sd = paint(o.shadow); ctx.globalAlpha = ga * 0.7; for (const q of geo) if (q) put(sd, q, scale + depth * step * 0.4, scale + depth * step * 0.8); ctx.globalAlpha = ga; }
    if (o.outline) { const ol = paint('#000'); for (const q of geo) if (q) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(ol, q, ox, oy); }
    for (let k = depth; k >= 1; k--) { // Flanken von hinten nach vorn, vorne heller
      const img = paint(side[Math.min(3, Math.floor((depth - k) / depth * 4))]);
      for (const q of geo) if (q) put(img, q, k * step * (0.35 + q.sa * 1.4), k * step * 0.8);
    }
    const fr = paint(colors), wh = paint('#fcfcfc');
    for (const q of geo) {
      if (!q) continue;
      put(fr, q, 0, 0);
      const d = Math.abs(q.lcx - (x0 + glossX)); // Glanzstreifen
      if (d < 18 * scale) { ctx.globalAlpha = ga * (1 - d / (18 * scale)) * 0.55; put(wh, q, 0, 0); ctx.globalAlpha = ga; }
    }
    ctx.restore();
    return { x: Math.round(x0), w: totalW };
  },
  // Flankenfarben aus der dunkelsten Verlaufsfarbe: hinten fast schwarz, vorn etwas heller
  sideRamp(dark) {
    this.rampCache = this.rampCache || new Map();
    let r = this.rampCache.get(dark);
    if (r) return r;
    const m = /^#([0-9a-f]{6})$/i.exec(dark || ''), v = m ? parseInt(m[1], 16) : 0x2c0008, R = v >> 16, G = (v >> 8) & 255, B = v & 255;
    const f = (k) => `rgb(${Math.round(R * k)},${Math.round(G * k)},${Math.round(B * k)})`;
    r = [f(0.45), f(0.7), f(0.95), f(1.2)];
    this.rampCache.set(dark, r);
    return r;
  },
  // Schriftzug in einer Farbe (oder Zeilen-Verlauf) einmal malen und merken – das Malen über Clip-Zeilen ist teuer
  textLayer(text, cols, w, H, top) {
    const key = text + '|' + (Array.isArray(cols) ? cols.join(',') : cols);
    this.txtCache = this.txtCache || new Map();
    let c = this.txtCache.get(key);
    if (!c) {
      if (this.txtCache.size > 160) this.txtCache.clear();
      c = Sprites.canvas(w, H); const bx = c.getContext('2d');
      for (let r = 0; r < H; r++) { bx.save(); bx.beginPath(); bx.rect(0, r, w, 1); bx.clip(); Font.draw(bx, text, 0, top, Array.isArray(cols) ? cols[Math.min(6, Math.floor(r * 7 / H))] : cols); bx.restore(); }
      this.txtCache.set(key, c);
    }
    return c;
  },
  // Hintergründe aller Räume der Stage vorbauen (einer pro Frame, während der Kapitelkarte) – sonst stockt der Raumwechsel
  prewarmStage(s, only) { // only: nur dieser Raum (Abschnittswahl – die übrigen Räume der Region bauen sich beim Betreten)
    const rooms = only === undefined ? Levels.STAGES[s].rooms : [Levels.STAGES[s].rooms[only]], jobs = this.roomJobs(rooms);
    jobs.push(() => this.warmRoom());
    this.warmJobs = jobs; this.warmTotal = jobs.length; this.warmDoneT = -1; this.warmFor = s;
  },
  // Spar-Modus (Xbox, Handys): statt der ganzen Region (bis zu 45 Räume auf einmal – die Speicherspitze, an der Edge auf der Xbox
  // beim Verlassen der Eingangshalle ausstieg) nur der Zielraum und die Kulissen der Räume nebenan. around = false: nur der Zielraum
  prewarmNear(s, r, around = true) {
    const rooms = Levels.STAGES[s].rooms, def = rooms[r], jobs = this.roomJobs([def]);
    if (around && Castle.on && !Speicher.tight) {
      const next = Castle.doorsOf(s, r).map(d => d.to), f = Castle.forwardOf(s, r); if (f) next.push(f);
      const th = new Set(next.filter(t => t.s === s).map(t => rooms[t.r].theme)); th.delete(def.theme);
      [...th].slice(0, 1).forEach(t => jobs.push(() => Tiles.build(t))); // nur noch ein Nachbar (früher drei): weniger Arbeit auf einen Schlag, weniger Bilder auf Vorrat
      jobs.push(() => this.warmRoom());
    }
    this.warmJobs = jobs; this.warmTotal = jobs.length; this.warmDoneT = -1; this.warmFor = null;
  },
  roomJobs(rooms) {
    const jobs = [];
    [...new Set(rooms.map(r => r.theme))].forEach(th => jobs.push(() => Tiles.build(th)));
    rooms.forEach(r => r.ents.forEach(e => { if (e.type === 'gears') jobs.push(() => buildGearTrain(e.list)); }));
    if (rooms.some(r => r.arena && r.arena.boss === 'count')) jobs.push(() => COUNT_ART.get());
    if (rooms.some(r => r.theme === 'ice')) jobs.push(() => IceCave.prewarm && W.room && W.room.theme === 'ice' && IceCave.prewarm());
    if (rooms.some(r => r.arena && r.arena.boss === 'medusa')) jobs.push(() => MEDUSA_ART.get());
    if (rooms.some(r => r.theme === 'cathedral' || r.theme === 'spire')) jobs.push(() => PS2.prewarm());
    if (rooms.some(r => r.theme === 'forest')) jobs.push(() => PS2.prewarmWoods());
    if (rooms.some(r => r.theme === 'expo')) jobs.push(() => Expo.prewarm());
    if (rooms.some(r => r.theme === 'ballroom')) jobs.push(() => Ball.prewarm());
    if (rooms.some(r => r.ents.some(e => e.type === 'grand'))) jobs.push(...PS2.chandJobs(54, 2)); // XXL-Kronleuchter: alle Drehstellungen vorab
    rooms.forEach(r => { if (r.wrap && PS2.Tower.prewarm) jobs.push(() => PS2.Tower.prewarm(r)); }); // Turmmäntel (Eisturm, Eisrutsche, Sonnenturm …)
    if (rooms.some(r => r.ents.some(e => e.type === 'pendglass') || (Speicher.on() && r.theme === 'kaleido'))) for (let i = 0; i < 13; i++) jobs.push(() => Tiles.glassHiStep()); // Buntglas der Pendelhalle (doppelt aufgelöst, ~1,2 s): Fenster für Fenster vorbauen, sonst Hänger beim ersten Bild
    if (Speicher.on()) rooms.forEach(r => jobs.push(() => Tiles.warmRoom(r)));
    [...new Set(rooms.map(r => r.theme))].forEach(th => jobs.push(() => FX.drawFog(this.warmCtx(), th, { x: 0, y: 0 }, 0))); // Bodennebel je Thema
    return jobs;
  },
  warming() { return !!(this.warmJobs && this.warmJobs.length); },
  // Vorbau-Schritte: pro gezeichnetem Bild so viele, wie in ~8 ms passen (mindestens einer) – nie mehrere schwere am Stück
  runWarm() {
    if (this.state === 'play' && this.warming() && Speicher.on()) this.warmJobs = []; // Karte übersprungen: den Rest baut das Spiel bei Bedarf, sonst bliebe der Vorbau ewig liegen
    if (!this.warming() || this.state === 'play' || (this.state === 'card' && this.t < 2)) return; // die Karte mit dem Ladebalken erst zeigen
    const t0 = performance.now();
    do { try { this.warmJobs.shift()(); } catch (e) { console.warn(e); } } while (this.warmJobs.length && performance.now() - t0 < 8);
    if (!this.warmJobs.length) { Flug.spur('P'); this.warmDoneT = this.t; if (this.warmFor !== null) (this.warmedStages || (this.warmedStages = new Set())).add(this.warmFor ?? W.stage); }
  },
  // erster Raum einmal unsichtbar zeichnen: alles, was sonst beim ersten Bild gebaut würde (Wald, Torhaus, Lichter …), ist danach fertig
  warmCtx() { const c = this.warmC && this.warmC.width === View.w ? this.warmC : (this.warmC = Sprites.canvas(View.w, 240)); return c.getContext('2d'); },
  warmRoom() {
    if (!W.room) return;
    const x = this.warmCtx();
    x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
    const f = W.frame; W.draw(x); W.frame = f;
  },
  // Ladebildschirm (js/boot.js): nur, was Titel und Ton sofort brauchen. Alles Weitere (gewählter Held, Gegnerfiguren, Weltkarte,
  // erste Stage, Heldenwahl, Vorspann, Kapitelkarte) baut sich nebenher als Hintergrund-Vorbau, während Ladebild und Titel
  // laufen (runWarm, ~8 ms pro Bild); startet man sehr schnell, wartet die Kapitelkarte mit ihrem Ladebalken.
  bootJobs() {
    const c = Sprites.canvas(View.w, 240), x = c.getContext('2d'), s = W.stage;
    const quiet = (fn) => () => { const st = this.state, t = this.t; try { fn(); } finally { this.state = st; this.t = t; } }; // Zeichnen ohne Zustandswechsel
    if (Speicher.on()) this.prewarmStage(0, 0); else this.prewarmStage(0); // Spar-Modus: nur der allererste Raum
    const stageJobs = this.warmJobs.filter((j, i, a) => i < a.length - 1); // den Raum gibt es noch nicht
    this.warmJobs = [() => HEROES.get(Options.character), () => HEROES.ensureMonsters(), () => Mode7.mapData(), () => PS2.prewarmMap(), ...stageJobs,
      quiet(() => this.drawCharSel(x)), quiet(() => this.drawIntro(x)), quiet(() => { W.stage = 0; try { this.drawCard(x); } finally { W.stage = s; } })];
    this.warmTotal = this.warmJobs.length; this.warmDoneT = -1;
    const title = quiet(() => { // fertiger Titel (Logo-Einschlag und Ruhe) einmal unter dem Ladebild auf die echte Fläche: Schriftzüge, Feuer und Bilder liegen dann bereit
      const rv = this.revealed, rt = this.revealT;
      try { this.revealed = true; for (const t of [0, 40]) { this.revealT = t; this.drawTitle(this.ctx); } } finally { this.revealed = rv; this.revealT = rt; }
    });
    return [() => Audio8.prepare(), () => Tiles.build('courtyard'), () => FX.drawFog(x, 'courtyard', { x: 0, y: 0 }, 0), quiet(() => this.drawSkyScene(x)), title]; // in kleinen Stücken: das Ladebild wartet auf jedes
  },
  big(ctx, text, cx, y, scale, colors, shadow, outline) { // alle Großschriften (Ausrufe, Combo, Titel der Menüs, Boss-Namen): PS2-3D
    return this.text3d(ctx, text, cx, y, scale, colors, { shadow, outline: !!outline, depth: Math.max(2, scale + 1), wobble: 0.2, bob: 0.4 });
  },
  bigFlat(ctx, text, cx, y, scale, colors, shadow, outline) {
    const b = this.bigCanvas, bx = b.getContext('2d');
    const fbk = Font.hasFB(text), top = fbk ? 3 : 0, H = fbk ? 12 : 7; // CJK-Glyphen sind höher
    const w = Math.min(b.width, Font.width(text) + 1), dx = Math.round(cx - (w * scale) / 2), dy = y - top * scale;
    const paintRows = (cols) => {
      bx.clearRect(0, 0, b.width, b.height);
      for (let r = 0; r < H; r++) {
        bx.save(); bx.beginPath(); bx.rect(0, r, b.width, 1); bx.clip();
        Font.draw(bx, text, 0, top, Array.isArray(cols) ? cols[Math.min(6, Math.floor(r * 7 / H))] : cols);
        bx.restore();
      }
    };
    ctx.imageSmoothingEnabled = false;
    if (outline) {
      paintRows(outline);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([ox, oy]) => ctx.drawImage(b, 0, 0, w, H, dx + ox, dy + oy, w * scale, H * scale));
    }
    if (shadow) { paintRows(shadow); ctx.drawImage(b, 0, 0, w, H, dx + scale, dy + scale, w * scale, H * scale); }
    paintRows(colors);
    ctx.drawImage(b, 0, 0, w, H, dx, dy, w * scale, H * scale);
    return { x: dx, w: w * scale };
  },

  // Schloss-HUD links: Medaillon mit der Stufe (EXP läuft als grüner Ring um), dahinter HP- und MP-Leiste mit Zahl – ihre Länge
  // wächst mit dem Höchstwert –, darunter die Bossleiste mit Schädel, aber nur solange ein Boss da ist
  medallion(lv, k) {
    const key = lv + ':' + Math.round(k * 48);
    if (this._medKey === key) return this._med;
    const c = this._med || (this._med = document.createElement('canvas')); c.width = c.height = 27; this._medKey = key;
    const g = c.getContext('2d'); g.clearRect(0, 0, 27, 27);
    for (let y = 0; y < 27; y++) for (let x = 0; x < 27; x++) {
      const dx = x - 13, dy = y - 13, d = Math.sqrt(dx * dx + dy * dy), lit = dx + dy; let col = null;
      if (d > 13.3) continue;
      if (d > 12.3) col = '#1c0c04';
      else if (d > 10.8) col = lit < -5 ? '#fce0a8' : lit > 7 ? '#8c5810' : '#c89020';   // Goldreif
      else if (d > 10.1) col = '#1c0c04';
      else if (d > 7.9) { const a = ((Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2); col = a < k ? (d > 9 ? '#58f898' : '#b8fcd0') : '#122418'; } // EXP-Ring, im Uhrzeigersinn ab 12 Uhr
      else if (d > 7.2) col = '#1c0c04';
      else col = dy < -3 ? '#4c1438' : dy < 2 ? '#34102c' : '#200a1c';                     // Grund
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    }
    for (const [x, y] of [[13, 0], [26, 13], [13, 26], [0, 13]]) { g.fillStyle = '#fce0a8'; g.fillRect(x, y, 1, 1); } // vier Zierpunkte
    return c;
  },
  drawCastleHud(ctx, R, bx) {
    const p = W.player, B = this.bars && this.bars.hp ? this.bars : null, f = W.frame, x0 = 25, maxLen = Math.max(44, bx - 52); // die HP-Zahl endet vor dem Waffenfach
    const bar = (x, y, h, len, k, g, cols, heal) => {
      const w = Math.round(len * clamp(k, 0, 1)), gw = Math.round(len * clamp(g, 0, 1));
      R('#07030c', x - 1, y - 1, len + 6, h + 4);
      R('#c89020', x, y, len + 2, h + 2); R('#f0c060', x, y, len + 2, 1); R('#7c5010', x, y + h + 1, len + 2, 1);
      R('#c89020', x + len + 2, y + 1, 1, h); R('#fce0a8', x + len + 3, y + (h >> 1), 1, 2);                              // Spitze
      R('#1c0a0c', x + 1, y + 1, len, h); R('#0c0406', x + 1, y + 1, len, 1);
      if (gw > w) R('#f0d8c8', x + 1 + w, y + 1, gw - w, h);
      if (w > 0) {
        R(cols[1], x + 1, y + 1, w, h); R(cols[0], x + 1, y + 1, w, 1); R(cols[2], x + 1, y + h, w, 1); R(cols[0], x + w, y + 1, 1, h);
        if (heal) { const a0 = Math.round(len * clamp(heal.from, 0, 1)); if (w > a0) { ctx.globalAlpha = heal.a; R('#b8fcd0', x + 1 + a0, y + 1, w - a0, h); ctx.globalAlpha = 1; } } // Heilung: der neue Teil blitzt grün auf
        const sx = (f * 2) % (len + 160) - 12; // Glanz wandert alle paar Sekunden über die Füllung
        if (sx < w) { const a = Math.max(0, sx), b = Math.min(w, sx + 8); if (b > a) { ctx.globalAlpha = 0.28; R('#ffffff', x + 1 + a, y + 1, b - a, h); ctx.globalAlpha = 1; } }
      }
      for (let i = 1; i < 4; i++) R('#7c5010', x + 1 + Math.round(len * i / 4), y + h + 1, 1, 1);                         // Viertelmarken
    };
    const low = p.hp <= p.maxHp / 4, hpLen = clamp(Math.round(36 + p.maxHp * 0.5), 44, Math.min(maxLen, 150));
    bar(x0, 3, 6, hpLen, B ? B.hp.v : 1, B ? B.hp.g : 1, low && (f & 16) ? ['#fcfcfc', '#fc7460', '#a80020'] : ['#fcbca0', '#e83c20', '#880c00'], B && B.hp.hf > 0 ? { from: B.hp.h0, a: B.hp.hf / 18 * 0.85 } : null);
    Font.draw(ctx, String(Math.ceil(Math.max(0, p.hp))), x0 + hpLen + 6, 4, low ? '#fc7460' : '#fcfcfc', { shadow: '#000' });
    const mm = Castle.mpMax(); // MP, sobald ein Zauber gelernt oder ein Ruf-Mahr gefangen ist
    if (mm) {
      const mpLen = clamp(Math.round(24 + mm * 0.4), 30, hpLen - 8), k = clamp(Castle.mp / mm, 0, 1);
      bar(x0, 12, 4, mpLen, k, k, ['#a4e4fc', '#3c8cfc', '#1c3ca8']);
      Font.draw(ctx, String(Math.floor(Castle.mp)), x0 + mpLen + 6, 12, Castle.mpWarn > 0 && (f & 4) ? '#fc7460' : '#a4e4fc', { shadow: '#000' }); // zu wenig MP für den Ruf: Zahl blinkt rot
    }
    if (!W.boss) { // Gold mit Münze unter den Leisten (im Bosskampf steht dort die Bossleiste) – über dem Waffenfach stieß die Zahl an dessen Rahmen
      const gx = 31, gy = 20;
      R('#9c6400', gx + 1, gy, 5, 7); R('#f8b800', gx, gy + 1, 7, 5); R('#fce0a8', gx + 2, gy + 1, 2, 1); R('#9c6400', gx + 3, gy + 2, 1, 3);
      Font.draw(ctx, String(Math.max(0, this.dispScore || 0)), gx + 10, gy, this.dispScore < W.score ? '#fce0a8' : '#f8b800', { shadow: '#000' });
    }
    if (W.boss && B) { // Bossleiste: Schädel davor, füllt sich beim Auftritt mit Ticken
      const sx = 30, sy = 21;
      R('#e8e4d8', sx + 1, sy, 5, 1); R('#e8e4d8', sx, sy + 1, 7, 4); R('#e8e4d8', sx + 1, sy + 5, 5, 2);
      R('#1c0a0c', sx + 1, sy + 2, 2, 2); R('#1c0a0c', sx + 4, sy + 2, 2, 2); R('#1c0a0c', sx + 3, sy + 4, 1, 1); R('#1c0a0c', sx + 2, sy + 6, 1, 1); R('#1c0a0c', sx + 4, sy + 6, 1, 1);
      const gl = clamp(bx - 47, 40, 150), G = Duell.gauge(); // letztes Aufgebot: die Leiste glüht rot, die Marke zeigt, wo es beginnt
      bar(sx + 9, 21, 4, gl, B.bo.v, B.bo.g, G.last ? (f & 16 ? ['#fcfcfc', '#fc7460', '#a80020'] : ['#fcbca0', '#e83c20', '#880c00']) : ['#fce0a8', '#f8b800', '#9c6400']);
      R('#fc7460', sx + 10 + Math.round(gl * Duell.LAST_AT), 22, 1, 4);
      R('#1c0a0c', sx + 9, 27, gl + 2, 2); const gw = Math.round(gl * G.k); // Taumel-Leiste: füllt sich mit Treffern, läuft im Taumel leer
      if (gw > 0) { R(G.stun ? (f & 4 ? '#fcfcfc' : '#fce070') : '#f8c840', sx + 10, 27, gw, 1); R(G.stun ? '#f8b800' : '#b87810', sx + 10, 28, gw, 1); }
    }
    ctx.drawImage(this.medallion(Castle.rpg.lv, clamp(Castle.expProgress(), 0, 1)), 1, 1);
    Font.draw(ctx, String(Castle.rpg.lv), 15, 11, '#fcfcfc', { align: 'center', shadow: '#000' });
    const lv = Castle.rpg.lv; if (this._hudLv !== undefined && lv > this._hudLv) this._lvFx = 60; this._hudLv = lv; // Stufenaufstieg: das Medaillon blitzt, ein Ring läuft hinaus
    if (this._lvFx > 0) {
      const k = this._lvFx-- / 60;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * k * 0.9; ctx.fillStyle = '#fce0a8'; ctx.beginPath(); ctx.arc(14.5, 14.5, 13, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = '#58f898'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(14.5, 14.5, 13 + (1 - k) * 26, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  },

  drawHud(ctx) {
    const Wd = View.w;
    const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    ['#120a1c', '#0e0716', '#0a0512', '#07030c'].forEach((c, i) => R(c, 0, i * 8, Wd, 8));
    R('#2c1808', 0, 29, Wd, 1); R('#c89020', 0, 30, Wd, 1); R('#3c2008', 0, 31, Wd, 1);
    for (let i = 4; i < Wd; i += 32) { R('#c89020', i, 28, 3, 1); R('#fce0a8', i + 1, 28, 1, 1); }
    const p = W.player, pad = (n, l) => String(Math.max(0, n)).padStart(l, '0');
    const label = '#b0a080', val = '#fcfcfc';
    const right = Wd - 98, boxCx = Math.round((116 + right) / 2);
    if (Castle.on) { // Schloss: Stufe mit EXP-Leiste statt Punkten, Gold in der Mitte statt der (stehenden) Zeit
      if (Castle.testing) Font.draw(ctx, Castle.god ? 'TEST *' : 'TEST', 4, 34, '#58f898', { shadow: '#000' }); // Testmodus sichtbar (* = unverwundbar)
      const bf = Castle.buffInfo && Castle.buffInfo(); // Mahlzeit aus der Kantine: Teller und Restzeit
      if (bf && !(bf.k < 0.06 && (W.frame & 8))) { const by = Castle.testing ? 44 : 35; R('#000', 3, by, 44, 9); R('#e8e4d8', 4, by + 5, 10, 2); R('#a8a49c', 5, by + 7, 8, 1); R('#d8a040', 6, by + 2, 6, 3); R('#fce0a8', 7, by + 2, 2, 1); R('#2c1c08', 16, by + 3, 29, 3); R('#f8d878', 16, by + 3, Math.round(29 * bf.k), 3); }
      const sv = Castle.sereInfo && Castle.sereInfo(); // Ständchen der Knochenkapelle: Note und Restzeit (neben der Mahlzeit)
      if (sv && !(sv.k < 0.06 && (W.frame & 8))) { const by = Castle.testing ? 44 : 35, bx = bf ? 50 : 3; R('#000', bx, by, 34, 9); R('#f8d048', bx + 2, by + 5, 3, 3); R('#f8d048', bx + 4, by + 1, 1, 5); R('#f8d048', bx + 5, by + 1, 3, 1); R('#f050a0', bx + 7, by + 2, 1, 2); R('#2c1c08', bx + 11, by + 3, 21, 3); R('#20c8c0', bx + 11, by + 3, Math.round(21 * sv.k), 3); }
      this.drawCastleHud(ctx, R, boxCx - 16);
    } else {
      Font.draw(ctx, tr('hudScore'), 36, 3, label, { align: 'right' }); Font.draw(ctx, pad(this.dispScore || 0, 6), 40, 3, this.dispScore < W.score ? '#fce0a8' : val, { shadow: '#000' });
      if (Options.easy) Font.draw(ctx, tr('tagEasy'), 82, 3, '#58f898');
      Font.draw(ctx, tr('hudTime'), boxCx - 13, 3, label, { align: 'right' });
      Font.draw(ctx, pad(W.time, 4), boxCx - 9, 3, W.time <= 30 && (W.frame & 16) ? '#fc7460' : val, { shadow: '#000' });
    }
    if (Castle.on) { // Schloss: wie viel vom Schloss erkundet ist, statt der Stage-Nummer (die gilt nur in der Arcade); wächst der Wert, blinkt die Zahl kurz
      if (!(this._mapCk-- > 0)) { // unter 10 % mit einer Nachkommastelle, sonst wäre am Anfang lange nur 0 % zu sehen
        this._mapCk = 30; const v = +Castle.percent(), m = v < 10 ? Math.floor(v * 10) / 10 : Math.floor(v);
        if (this._mapPct !== undefined && m > this._mapPct) this._mapFx = 50; this._mapPct = m;
      }
      if (this._mapFx > 0) this._mapFx--;
      Font.draw(ctx, tr('hudMap'), Wd - 35, 3, label, { align: 'right' });
      Font.draw(ctx, (this._mapPct < 10 ? this._mapPct.toFixed(1) : this._mapPct) + '%', Wd - 30, 3, this._mapFx > 0 && (W.frame & 4) ? '#fce0a8' : val, { shadow: '#000' });
    } else {
      Font.draw(ctx, tr('hudStage'), Wd - 35, 3, label, { align: 'right' });
      Font.draw(ctx, pad(W.stage + 1, 1) + '-' + (W.roomIdx + 1), Wd - 30, 3, val, { shadow: '#000' });
    }
    const B = this.bars, ghostCols = ['#fcfcfc', '#f0d8c8', '#a88c80'];
    const bar = (y, v, cols, ghost = 0) => {
      R('#000', 51, y - 1, 65, 8);
      for (let i = 0; i < 16; i++) {
        const c = i < v ? cols : i < ghost ? ghostCols : ['#2c1010', '#1c0808', '#120404'];
        R(c[1], 52 + i * 4, y, 3, 6); R(c[0], 52 + i * 4, y, 3, 1); R(c[2], 52 + i * 4, y + 5, 3, 1);
      }
    };
    if (!Castle.on) { // Arcade: Segmentleisten wie am Automaten (das Schloss zeichnet seine eigenen, siehe drawCastleHud)
      Font.draw(ctx, tr('hudPlayer'), 6, 13, label);
      Font.draw(ctx, tr('hudEnemy'), 6, 22, label);
      bar(13, Math.ceil(Math.max(0, p.hp) / p.maxHp * 16), p.hp <= p.maxHp / 4 && (W.frame & 16) ? ['#fcfcfc', '#fc7460', '#a80020'] : ['#fcbca0', '#e83c20', '#880c00'], B ? Math.ceil(B.p.g) : 0);
      let bv = this.bossBarValue();
      if (B && B.boss === W.boss) bv = Math.min(bv, B.fill);
      bar(22, bv, ['#fce0a8', '#f8b800', '#9c6400'], B ? Math.ceil(B.b.g) : 0);
      if (W.boss) { const G = Duell.gauge(); R('#000', 51, 28, 65, 2); R(G.stun && (W.frame & 4) ? '#fcfcfc' : '#f8c840', 52, 28, Math.round(63 * G.k), 1); } // Taumel-Leiste
    }
    const bx = boxCx - 16;
    R('#c89020', bx, 10, 33, 21); R('#3c0810', bx + 1, 11, 31, 19); R('#120610', bx + 2, 12, 29, 17);
    if (p.chargeT > 0) { R(p.chargeT >= 50 && (W.frame & 4) ? '#fcfcfc' : '#f8b800', bx + 2, 28, Math.min(29, Math.round(p.chargeT / 50 * 29)), 2); }
    const ruf = Castle.on && typeof Mahr !== 'undefined' && Castle.mahrEq('ruf'); // Ruf-Mahr teilt sich das Fach mit der Spezialwaffe (↑ + SUB)
    if (ruf) { R('#3c0810', bx + 19, 12, 1, 16); Mahr.icon(ctx, ruf, bx + 20, 13, Castle.mp < ruf.mp); const ac = Castle.mp < ruf.mp ? '#5c5c6c' : '#fce0a8'; R(ac, bx + 25, 25, 1, 1); R(ac, bx + 24, 26, 3, 1); }
    if (p.sub) {
      const s = ITEM_SPR[p.sub](), sc = ruf ? bx + 10 : boxCx;
      Sprites.draw(ctx, s, sc - Math.floor(s.w / 2), 21 - Math.floor(s.h / 2));
    }
    Sprites.draw(ctx, Sprites.S.heartS, right + 1, 12);
    Font.draw(ctx, pad(p.hearts, 2), right + 11, 13, p.hearts >= 10 && p.sub ? '#f8b800' : val, { shadow: '#000' });
    const hd = p.def;
    hd.icon.forEach((row, y) => [...row].forEach((ch, x) => { if (hd.iconPal[ch]) R(hd.iconPal[ch], right + 1 + x, 22 + y, 1, 1); }));
    Font.draw(ctx, pad(W.lives, 2), right + 11, 22, W.lifeT > 0 && (W.frame & 8) ? '#58f898' : val, { shadow: '#000' });
    Font.draw(ctx, tr(p.pole ? 'hudPole' : p.sword ? 'hudSword' : 'hudWhip'), Wd - 60, 13, label);
    for (let i = 0; i < 3; i++) {
      const on = i < p.whip, x = Wd - 54 + i * 12, y = 22;
      R(on ? '#9c6400' : '#2c2c2c', x + 1, y, 5, 7); R(on ? '#f8b800' : '#4c4c4c', x, y + 1, 7, 5);
      R(on ? '#fce0a8' : '#5c5c5c', x + 2, y + 2, 2, 2);
    }
  },

  // Schloss: kurzes Wortgeplänkel vor einem Bosskampf (einmal je Boss und Spielstand): erscheint der Boss, läuft kurz sein Auftritt
  // (Namensband, Kamerafahrt), dann hält die Welt an, bis das Gespräch vorbei ist – Sprung/Angriff zeigt die Zeile ganz bzw. blättert
  // weiter, Start überspringt alles; erst danach beginnt der Kampf. B = Boss, H = Held, Text banter_<Bossname> in i18n.js
  startBanter() {
    this.banter = null;
    if (!Castle.on || !W.boss) return;
    const id = W.boss.nameKey || W.stageDef.bossKey, k = 'banter_' + id, raw = tr(k);
    if (!Array.isArray(raw) || Castle.flags[k]) return;
    Castle.setFlag(k);
    this.banter = { id, lines: raw.map(s => ({ who: s[0], text: s.slice(2) })), i: 0, t: -24 }; // erst kurz der Auftritt des Bosses
  },
  tickBanter() { // Auftritt: die Welt läuft noch (holdBanter übernimmt ab t = 0)
    if (!W.boss) { this.banter = null; return; }
    if (this.banter.t < 0) this.banter.t++;
  },
  holdBanter(P) {
    const b = this.banter, n = [...b.lines[b.i].text].length, next = () => { b.i++; b.t = 0; if (b.i >= b.lines.length) this.banter = null; };
    if (!W.boss) { this.banter = null; return; }
    W.frame++; if (W.zoomFx && ++W.zoomFx.t > W.zoomFx.len) W.zoomFx = null; // nur die Auftrittseffekte laufen aus, Figuren stehen
    if (W.cinema > 0) W.cinema--; if (W.shake > 0) W.shake--; if (W.flash > 0) W.flash--;
    if (this.bossName < 150) this.bossName++;
    b.t++;
    if (P.start) { this.banter = null; Audio8.sfx('select'); return; } // überspringen
    if (P.jump || P.attack) { if (b.t * 1.3 < n) b.t = Math.ceil(n / 1.3); else next(); Audio8.sfx('tick'); }
    else if (b.t > 100 + n * 3) next(); // ohne Taste blättert es nach einer Weile selbst weiter
  },
  drawBanter(ctx) {
    const b = this.banter; if (b.t < 0) return;
    const L = b.lines[b.i], hero = L.who === 'H', w = Math.min(View.w - 16, 330), x = Math.round(View.cx - w / 2), rows = [];
    let cur = '';
    const put = (tok, sep) => { const tt = cur ? cur + sep + tok : tok; if (!cur || Font.width(tt) <= w - 14) cur = tt; else { rows.push(cur); cur = tok; } };
    for (const wd of L.text.split(' ')) { if (Font.width(wd) <= w - 14) put(wd, ' '); else { let first = true; for (const ch of wd) { put(ch, first ? ' ' : ''); first = false; } } } // Japanisch/Chinesisch: Zeichen für Zeichen
    if (cur) rows.push(cur);
    const lh = I18N.cjk ? 12 : 10, h = 16 + rows.length * lh, y = 236 - h, name = hero ? HEROES.def(Options.character).name : tr(b.id);
    ctx.fillStyle = 'rgba(4,2,16,0.9)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hero ? '#3c7cbc' : '#a83c2c'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(hero ? x + w - 1 : x, y, 1, h);
    Font.draw(ctx, name, hero ? x + w - 6 : x + 6, y + 3, hero ? '#7cdcfc' : '#fc7460', { align: hero ? 'right' : 'left', shadow: '#000' });
    let left = Math.floor(b.t * 1.3);
    rows.forEach((r, i) => { const ch = [...r], s = ch.slice(0, Math.max(0, left)).join(''); left -= ch.length; if (s) Font.draw(ctx, s, x + 6, y + 13 + i * lh, '#fcfcfc', { shadow: '#000' }); });
  },
  drawBossBanner(ctx) { Auftritt.draw(ctx); }, // großer Auftritt (js/auftritt.js)

  drawCard(ctx) {
    const cx = View.cx;
    (PS2.drawWorldMap || Mode7.drawMap)(ctx, View.w, this.t, W.stage); // Weltkarte im Hintergrund: PS2-3D-Landschaft
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(0, 78, View.w, 124); // leichter, damit Karte und Burgen durchscheinen
    ctx.fillStyle = '#c89020'; ctx.fillRect(0, 78, View.w, 1); ctx.fillRect(0, 201, View.w, 1);
    const st = W.stageDef;
    const wing = Castle.on ? Castle.wingOf(W.stage, W.roomIdx) : -1;
    Font.draw(ctx, Castle.on ? Castle.actName(wing) : tr('stageNo', W.stage + 1), cx, 86, '#d0c0a0', { align: 'center', shadow: '#000' });
    const nm = Castle.on ? Castle.wingName(wing) : tr(st.nameKey);
    const z = Math.max(1, 3 - this.t / 8); // fliegt aus der Tiefe heran, dreht sich dann langsam
    this.big3d(ctx, nm, cx, 100, Font.width(nm) * 3 > View.w - 16 ? 2 : 3, LOGO, Math.sin(this.t * 0.035) * 0.28 + (z > 1 ? (z - 1) * 0.6 : 0), 5, 1 / z);
    const n = Levels.STAGES.length;
    const gap = n > 4 ? 38 : 48;
    for (let i = 0; i < n; i++) {
      const x = cx - Math.round((n - 1) * gap / 2) - 4 + i * gap;
      ctx.fillStyle = i < W.stage ? '#7c7c7c' : i === W.stage ? ((this.t >> 3) & 1 ? '#d82800' : '#f8b800') : '#3c3c3c';
      ctx.fillRect(x, 150, 8, 8);
      if (i < n - 1) { ctx.fillStyle = '#3c3c3c'; ctx.fillRect(x + 12, 153, gap - 16, 2); }
    }
    if (Castle.on) { // Schloss: Gefahrenstufe der Region statt Leben (Sterne leuchten rot)
      const k = Castle.tier(W.stage);
      Font.draw(ctx, tr('castleDanger') + ' ' + '*'.repeat(k) + '   LV ' + Castle.rpg.lv, cx, 176, k >= 4 ? '#fc7460' : '#e0e0e0', { align: 'center', shadow: '#000' });
    } else Font.draw(ctx, tr('lives', Math.max(0, W.lives)), cx, 176, '#e0e0e0', { align: 'center', shadow: '#000' });
    Font.draw(ctx, tr('bossIs', tr(st.bossKey)), cx, 190, '#b0b0b0', { align: 'center', shadow: '#000' });
    this.drawWarmBar(ctx, cx, 165);
  },
  drawSecLoad(ctx) { // Abschnitt gewählt: Kulisse des Ladebildschirms, Name des Abschnitts, Ladebalken bei 0 – sofort, bevor der Aufbau beginnt
    const cx = View.cx, g = this.secGo, e = g && g.e;
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 90, View.w, 56);
    if (e) this.bootText(ctx, e.label, cx, 100, '#fce0a8', '#400008');
    const k = g && g.pre && this.warmTotal ? 0.04 + 0.9 * (1 - (this.warmJobs ? this.warmJobs.length : 0) / this.warmTotal) : 0.03 + 0.02 * Math.sin(this.t * 0.3);
    this.drawLoadBar(ctx, cx, 130, k);
    this.secShown = true;
  },
  drawLoadBar(ctx, cx, y, k, flash = false, side = false) { // Ladebalken wie im Ladebildschirm: dunkles Bett, glühende Füllung, goldene Zier, Prozent darüber (side: rechts daneben)
    const bw = Math.min(side ? 130 : 170, View.w - 80), bx = Math.round(cx - bw / 2), fw = Math.round(bw * Math.max(0, Math.min(1, k)));
    if (side) this.bootText(ctx, Math.floor(k * 100) + '%', bx + bw + 10, y - 2, '#d0b8e0', '#000', 'left'); else this.bootText(ctx, Math.floor(k * 100) + '%', cx, y - 11, '#d0b8e0', '#000');
    ctx.fillStyle = '#1a0c20'; ctx.fillRect(bx - 1, y - 1, bw + 2, 6); ctx.fillStyle = '#3c2848'; ctx.fillRect(bx - 1, y - 1, bw + 2, 1);
    if (fw > 0) {
      const g = ctx.createLinearGradient(bx, 0, bx + fw, 0); g.addColorStop(0, '#580008'); g.addColorStop(0.7, '#d82800'); g.addColorStop(1, '#fcbca0');
      ctx.fillStyle = flash ? '#fcfcfc' : g; ctx.fillRect(bx, y, fw, 4);
      const eg = ctx.createRadialGradient(bx + fw, y + 2, 0, bx + fw, y + 2, 8); eg.addColorStop(0, 'rgba(255,170,90,0.8)'); eg.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = eg; ctx.fillRect(bx + fw - 8, y - 6, 16, 16); ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#c89020'; for (const ex of [bx - 5, bx + bw + 4]) { ctx.fillRect(ex, y + 1, 1, 1); ctx.fillRect(ex - 1, y + 2, 3, 1); ctx.fillRect(ex, y + 3, 1, 1); ctx.fillRect(ex - 1, y, 3, 1); }
  },
  drawWarmBar(ctx, cx, y) { // Ladebalken, solange die Stage vorgebaut wird; danach blitzt er auf und verschwindet
    if (!this.warmTotal) return;
    const left = this.warmJobs ? this.warmJobs.length : 0, k = 1 - left / this.warmTotal, since = this.warmDoneT >= 0 ? this.t - this.warmDoneT : -1;
    if (since > 24) return;
    ctx.save(); ctx.globalAlpha = since < 0 ? 1 : 1 - since / 24;
    this.drawLoadBar(ctx, cx, y, k, since >= 0 && since < 6, true); // auf der Kapitelkarte: Prozent rechts, darüber stehen die Stationen
    ctx.restore();
  },

  drawClear(ctx) {
    if (this.tallyPhase === 0) return;
    const cx = View.cx, R = (a, b) => Font.draw(ctx, b, cx + 68, a, '#fcfcfc', { align: 'right' });
    ctx.fillStyle = '#000'; ctx.fillRect(cx - 80, 66, 160, 112);
    ctx.strokeStyle = '#f8b800'; ctx.strokeRect(cx - 79.5, 66.5, 159, 111);
    Font.draw(ctx, tr('clear'), cx, 74, '#f8b800', { align: 'center' });
    Font.draw(ctx, tr('timeBonus'), cx - 68, 90); R(90, String(W.time * 10));
    if (this.tallyPhase === 2) {
      Font.draw(ctx, tr('heartBonus'), cx - 68, 102); R(102, String(W.player.hearts * 100));
      Font.draw(ctx, tr('rankBonus'), cx - 68, 114, '#fce0a8'); R(114, String(this.rankBonus));
    }
    if (this.clearTime) { // Stage-Zeit + Bestzeit (links), Rang (rechts)
      Font.draw(ctx, tr('stageTime'), cx - 68, 134, '#a4e4fc'); Font.draw(ctx, this.fmtTime(this.clearTime), cx + 22, 134, '#fcfcfc', { align: 'right' });
      if (this.newBest) { if (this.t & 16) Font.draw(ctx, tr('newBest'), cx - 68, 150, '#f8b800'); }
      else { Font.draw(ctx, tr('bestTime'), cx - 68, 150, '#7c7c7c'); Font.draw(ctx, this.fmtTime(this.bestTime), cx + 22, 150, '#bcbcbc', { align: 'right' }); }
    }
    if (this.tallyPhase === 2 && this.rankT >= 17) { // Rang-Buchstabe wird aufgestempelt
      const sc = Math.max(4, 12 - (this.rankT - 17));
      const PAL_R = {
        S: ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'],
        A: ['#fcfcfc', '#fcbca0', '#fc7460', '#e83c20', '#d82800', '#a80020', '#580008'],
        B: ['#fcfcfc', '#a4e4fc', '#3cbcfc', '#0078f8', '#0058f8', '#0000bc', '#000080'],
        C: ['#fcfcfc', '#b8f8b8', '#58d854', '#00a800', '#008800', '#005800', '#003000'],
        D: ['#fcfcfc', '#bcbcbc', '#a0a0a0', '#7c7c7c', '#585858', '#383838', '#202020'],
      };
      Font.draw(ctx, tr('rank'), cx + 50, 126, '#7c7c7c', { align: 'center' });
      this.big(ctx, this.rank, cx + 50, 138 - (sc - 4) * 3, sc, PAL_R[this.rank], '#200000', '#000');
    }
  },

  drawSkyScene(ctx, shake = 0, sink = 0) {
    const L = (n) => Tiles.layer('courtyard', n), cam0 = { x: 0, y: 0 };
    ctx.save(); ctx.translate(0, 32);
    Tiles.drawLayer(ctx, L('sky'), cam0, this.t);
    Tiles.drawLayer(ctx, L('moon'), cam0, this.t);
    Tiles.drawCloud7(ctx, this.t); // Mode-7-Wolkendecke, halb durchsichtig
    Tiles.drawLayer(ctx, L('storm'), cam0, this.t);
    Tiles.drawLayer(ctx, L('clouds'), cam0, this.t);
    FX.drawStormSky(ctx, this.tStorm, View.w);
    Tiles.drawLayer(ctx, L('peaks'), { x: 1500, y: 0 }, this.t);
    Tiles.drawLayer(ctx, L('mountains'), { x: 1500, y: 0 }, this.t);
    ctx.save(); ctx.translate(shake ? Math.round(rnd(-2, 2)) : 0, sink); Tiles.drawLayer(ctx, L('castle'), { x: (659 - View.w / 2) / 0.6, y: 0 }, this.t); ctx.restore(); // Low-Poly-Burg, mittig über dem Titel
    FX.drawFog(ctx, 'courtyard', cam0, this.t);
    ctx.fillStyle = 'rgba(180,180,240,0.5)'; // Regen
    for (let i = 0; i < Math.round(40 * View.w / 256); i++) {
      const x = ((i * 97 + this.t * 4) % (View.w + 80)) - 40, y = ((i * 53 + this.t * 10) % 230) - 20;
      for (let k = 0; k < 6; k++) ctx.fillRect(Math.round(x - k * 0.5), y + k, 1, 1);
    }
    if (FX.stormOn(this.tStorm)) { ctx.fillStyle = 'rgba(220,214,255,0.12)'; ctx.fillRect(0, 0, View.w, 176); }
    ctx.restore();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, View.w, 32); ctx.fillRect(0, 208, View.w, 32);
  },

  controlLines() { return tr(Input.device === 'pad' || Input.padName ? 'pad' : 'keys'); },

  // Titelmenü im Look des Ladebildschirms: dieselbe Kulisse (Blutmond, Burg, Wolken, Blitze, Regen) und dieselben glühenden
  // NACHTMAHR-Lettern an derselben Stelle – der Ladebildschirm blitzt weiß aus und blendet in genau dieses Bild über –, darunter
  // Menü, Steuerung und Bestwert in seiner 5x7-Schrift, der Kasten mit violettem Rand und goldener Zier wie der Ladebalken.
  drawTitle(ctx) {
    const cx = View.cx, bg = this.menuBg(ctx, true), t = this.t;
    if (!this.revealed) { ctx.fillStyle = `rgba(0,0,0,${Math.max(0, 0.85 - t / 200)})`; ctx.fillRect(0, 0, View.w, 240); return; } // Dunkelheit vor dem ersten Blitz
    const rv = this.revealT || 0, L = bg ? bg.layout() : { sub: 66 };
    this.bootText(ctx, tr('subtitle'), cx, L.sub, '#e8d4f0', '#14000c');
    // Menü
    const langTxt = tr('optLang') + '  < ' + I18N.NAMES[Options.lang] + ' >';
    const tags = [Options.easy && tr('tagEasy'), Options.maxWhip && tr('tagWhip'), Options.infHearts && tr('tagHearts'), Options.god && tr('tagGod'), Castle.on && Options.allRelics && tr('tagRelics'), Castle.on && Options.maxLevel && 'LV 99'].filter(Boolean);
    const lh = I18N.cjk ? 11 : 9, bw = Math.min(View.w - 8, 240), ids = this.titleItems(), ni = ids.length, gap = tags.length ? 11 : 3;
    // Platz zwischen Untertitel und Steuerungskasten: erst fällt im Kasten die Ringe-Zeile weg (das Spiel erklärt die Ringe vor Ort),
    // dann rücken die Menüzeilen auf 9 px (enger berühren sich die Umrisse der Schrift), dann gehen weitere Kastenzeilen –
    // so überlappt nichts, auch nicht bei großen Lettern, Spielstand, Schwierigkeits-Hinweis oder CJK
    let lines = this.controlLines(), msp = I18N.cjk ? 11 : 10;
    const top = L.sub + 10, room = () => 228 - (lines.length * lh + 7) - gap - top, drop = () => { lines = lines.filter((_, i) => i !== Math.min(4, lines.length - 1)); };
    if (ni * msp > room() && lines.length > 5) drop();
    while (ni * msp > room() && msp > (I18N.cjk ? 10 : 9)) msp--;
    while (ni * msp > room() && lines.length > 3) drop();
    const bh = lines.length * lh + 7, by = 228 - bh, my0 = Math.max(top, Math.min(L.sub + 13, by - ni * msp - gap));
    this.titleRows = { y0: my0 - 2, sp: msp, lo: 0, hi: ni }; // für Tipps auf die Einträge (menuTap)
    const fx = (this.langFx = Math.max(0, (this.langFx || 0) - 1)) > 0;
    const LABEL = { cont: tr('castleCont'), start: tr('start'), castle: tr('castleMode'), arcade: tr('arcadeMode'), options: tr('options'), lang: langTxt, scores: tr('hiTitle'), sections: tr('sections'), test: tr('testMode'), testEnd: tr('testEnd'), minis: tr('minisTitle'), extras: tr('extras') + '  >', back: '< ' + tr('optBack') };
    ids.map(id => LABEL[id]).forEach((m, i) => {
      const on = this.menu === i, y = my0 + i * msp, lang = ids[i] === 'lang';
      const col = on ? (lang && fx ? '#ffffff' : '#fce0a8') : lang ? '#d0b8e0' : ids[i] === 'sections' ? '#5c4a6c' : ids[i] === 'test' || ids[i] === 'testEnd' ? '#4c8c6c' : ids[i] === 'cont' ? '#fca070' : ids[i] === 'minis' ? '#7ce0a0' : ids[i] === 'castle' || ids[i] === 'arcade' ? '#a4b4fc' : '#8c7a9c';
      if (on) { // Glut hinter dem gewählten Punkt
        const w = (I18N.cjk ? Font.width(m) : m.length * 6) + 24, gr = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
        gr.addColorStop(0, 'rgba(120,10,30,0)'); gr.addColorStop(0.5, `rgba(150,20,40,${0.42 + 0.12 * Math.sin(t * 0.1)})`); gr.addColorStop(1, 'rgba(120,10,30,0)');
        ctx.fillStyle = gr; ctx.fillRect(cx - w / 2, y - 2, w, msp);
      }
      this.bootText(ctx, m, cx, y, col, on ? '#400008' : '#000');
      if (on && (t >> 4) % 2 === 0) { const w = I18N.cjk ? Font.width(m) : m.length * 6 - 1; Sprites.draw(ctx, Sprites.S.heartS, Math.round(cx - w / 2 - 12), y - 1); }
    });
    if (tags.length) this.bootText(ctx, tags.join(' + '), cx, my0 + ni * msp + 1, '#58f898', '#000');
    // Steuerung im Kasten wie der Ladebalken
    const bx = Math.round(cx - bw / 2);
    ctx.fillStyle = 'rgba(6,2,10,0.74)'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#3c2848'; ctx.fillRect(bx, by, bw, 1); ctx.fillRect(bx, by + bh - 1, bw, 1); ctx.fillRect(bx, by, 1, bh); ctx.fillRect(bx + bw - 1, by, 1, bh);
    ctx.fillStyle = '#c89020'; for (const [ex, ey] of [[bx, by], [bx + bw - 1, by], [bx, by + bh - 1], [bx + bw - 1, by + bh - 1]]) { ctx.fillRect(ex - 1, ey, 3, 1); ctx.fillRect(ex, ey - 1, 1, 3); }
    lines.forEach(([l, c], i) => this.bootText(ctx, l, bx + 6, by + 4 + i * lh, i === 0 ? '#fce0a8' : /^#(a4e4fc|3cbcfc|58f898|00e8d8)$/i.test(c) ? '#fca070' : '#d0b8e0', '#000', 'left'));
    this.bootText(ctx, 'HI-SCORE ' + String(Math.max(this.hi, Scores.top())).padStart(6, '0'), 4, 3, '#8c7a9c', '#000', 'left'); // oben links, die Version oben rechts
    const pad = Input.padName;
    const foot = Flug.crashed && t < 900 ? (Flug.stufe && (t % 480) > 240 ? tr('flugSchon', Flug.stufe) : tr('flugNote')) : !Audio8.ready() && t > 90 ? tr('soundOn') : pad ? tr('padReady', pad) : '© 1691  NACHTMAHR';
    this.bootText(ctx, foot.replace('©', '(C)'), cx, 231, Flug.crashed && t < 900 ? '#fce0a8' : pad && Audio8.ready() ? '#fca070' : '#5c4a6c', '#000', 'center', View.w - 8);
    if (window.BUILD && View.w >= 320) this.bootText(ctx, 'V' + window.BUILD, View.w - 3, 3, '#3c3050', null, 'right'); // wie im Ladebildschirm oben rechts
    if (rv < 14) { ctx.fillStyle = `rgba(255,248,240,${Math.max(0, 0.9 - rv * 0.065)})`; ctx.fillRect(0, 0, View.w, 240); } // das Weiß des Ladebildschirms blendet aus
  },

  // ---------------- Abschnittswahl (Testspielen): jeder Raum jeder Stage direkt anwählbar ----------------
  sectionList() {
    if (this.secList) return this.secList;
    const NAMES = { ship: 'SCHIFF', forest: 'WALD', courtyard: 'BURGHOF', foyer: 'EINGANGSHALLE', hall: 'HALLE', crypt: 'GRUFT', cave: 'HÖHLE', tower: 'UHRTURM', library: 'BIBLIOTHEK',
      glass: 'GLASTURM', gallery: 'GALERIE', bridge: 'BRÜCKE', vortex: 'STRUDEL', throne: 'THRONSAAL', ballroom: 'BALLSAAL', ice: 'EISHÖHLE', cathedral: 'SONNENKATHEDRALE', spire: 'SONNENTURM', expo: 'WINTERGARTEN' };
    const L = [];
    Levels.STAGES.forEach((st, s) => {
      L.push({ head: true, s, label: (s + 1) + '  ' + tr(st.nameKey) });
      st.rooms.forEach((r, i) => {
        let n = r.label || NAMES[r.theme] || r.theme.toUpperCase();
        if (r.bell) n = 'GLOCKENTURM'; else if (r.ents.some(e => e.type === 'tut')) n += ' (TUTORIAL)'; else if (r.ents.some(e => e.type === 'gate')) n += ' MIT TOR';
        if (r.arena) n += '  - BOSS'; else if (r.mini) n += '  - ZWISCHENGEGNER';
        L.push({ s, r: i, label: (s + 1) + '-' + (i + 1) + '  ' + n });
      });
    });
    return (this.secList = L);
  },
  // erste sichtbare Zeile der Abschnittsliste: rollt nur, wenn die Auswahl an den Rand kommt – so bleibt die Liste beim Antippen stehen
  secTop(L) {
    const idx = L.indexOf(L.filter(e => !e.head)[this.secSel || 0]), max = Math.max(0, L.length - 13);
    let t = this.secTopV === undefined ? idx - 6 : this.secTopV;
    if (idx < t + 1) t = idx - 1; else if (idx > t + 11) t = idx - 11;
    return (this.secTopV = clamp(t, 0, max));
  },
  updateSections(P, ingame = false) { // ingame: aus dem Pausenmenü – Held, Punkte und Leben bleiben, Enter führt zurück zur Pause
    const L = this.sectionList(), rooms = L.filter(e => !e.head);
    if (this.secSel === undefined) { let v = 0; try { v = parseInt(localStorage.getItem('nachtmahr.sec') || '0', 10) || 0; } catch (e) { /* privat */ } this.secSel = clamp(v, 0, rooms.length - 1); }
    if (P.up || P.down) { this.secSel = (this.secSel + (P.down ? 1 : rooms.length - 1)) % rooms.length; Audio8.sfx('select'); }
    if (P.sub && Castle.on) { // Testen: zum nächsten Abschnitt mit neuen Änderungen
      for (let k = 1; k <= rooms.length; k++) { const j = (this.secSel + k) % rooms.length; if (Castle.recentNote(rooms[j].s, rooms[j].r)) { this.secSel = j; Audio8.sfx('select'); break; } }
    }
    if (P.left || P.right) { // ganze Stage weiter
      const s = rooms[this.secSel].s, ns = (s + (P.right ? 1 : Levels.STAGES.length - 1)) % Levels.STAGES.length;
      this.secSel = rooms.findIndex(e => e.s === ns); Audio8.sfx('select');
    }
    if (P.start && this.t > 8) { if (ingame) { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('sec'); } else this.go('title'); Audio8.sfx('pause'); return; }
    if ((P.jump || P.attack) && this.t > 8) {
      const e = rooms[this.secSel];
      try { localStorage.setItem('nachtmahr.sec', String(this.secSel)); } catch (err) { /* privat */ }
      Audio8.init(); Audio8.sfx('bigItem');
      this.loadSection({ e, ingame, s: e.s, r: e.r }); // erst die Ladeanzeige zeigen – der Aufbau des Abschnitts dauert spürbar
    }
  },
  drawSections(ctx, overlay = false) { // overlay: über dem eingefrorenen Spielbild (aus dem Pausenmenü)
    const cx = View.cx, L = this.sectionList(), rooms = L.filter(e => !e.head), sel = rooms[this.secSel || 0];
    if (!overlay) this.menuBg(ctx);
    ctx.fillStyle = overlay ? 'rgba(0,0,0,0.82)' : 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 32, View.w, overlay ? 208 : 176);
    this.big(ctx, tr('secTitle'), cx, 38, 2, LOGO, null, '#000');
    const rows = 13, top = this.secTop(L), lx = Math.max(12, cx - 120);
    for (let k = 0; k < rows && top + k < L.length; k++) {
      const e = L[top + k], y = 58 + k * 11, on = e === sel;
      if (e.head) {
        Font.draw(ctx, e.label, lx, y, '#f8b800', { shadow: '#000' }); ctx.fillStyle = 'rgba(200,144,32,0.4)'; ctx.fillRect(lx, y + 8, 240, 1);
        if (Castle.on) { // Schloss: Erkundungsgrad der Region, rotes Siegel, wenn ihr Boss besiegt ist
          Font.draw(ctx, Math.floor(Castle.percent(e.s)) + '%', lx + 240, y, '#c8a0fc', { align: 'right', shadow: '#000' });
          const ar = Levels.STAGES[e.s].rooms.findIndex(d => d.arena);
          if (ar >= 0 && Castle.bossDone(e.s, ar)) { ctx.fillStyle = '#fc3c3c'; ctx.fillRect(lx + 200, y + 1, 5, 5); ctx.fillStyle = '#fce0a8'; ctx.fillRect(lx + 202, y + 3, 1, 1); }
        }
        continue;
      }
      if (on) { ctx.fillStyle = 'rgba(200,40,40,0.35)'; ctx.fillRect(lx + 4, y - 2, 244, 11); if ((this.t >> 4) % 2 === 0) Sprites.draw(ctx, Sprites.S.heartS, lx + 6, y - 1); }
      const nk = Castle.on && Castle.recentNote(e.s, e.r);
      if (nk) { // neu geändert: grünes Schild links neben der Zeile (zu schmal: grüner Punkt)
        const nt = tr('secNew'), bw = Font.width(nt) + 6, g = (this.t >> 4) % 2 ? '#3cb860' : '#2c9c4c';
        if (lx >= bw + 4) { ctx.fillStyle = g; ctx.fillRect(lx - bw - 2, y - 2, bw, 11); Font.draw(ctx, nt, lx - bw + 1, y, '#fcfcfc', { shadow: '#000' }); }
        else { ctx.fillStyle = g; ctx.fillRect(lx + 1, y + 1, 4, 4); }
      }
      Font.draw(ctx, e.label, lx + 18, y, on ? '#fcfcfc' : nk ? '#a8e8b8' : '#a0a0b0', { shadow: '#000', wave: on ? 1.2 : 0, t: this.t });
      if (Castle.on) { const p = Castle.roomPercent(e.s, e.r); Font.draw(ctx, p + '%', lx + 240, y, p >= 100 ? '#f8b800' : p ? '#8c9cc8' : '#4c4c5c', { align: 'right', shadow: '#000' }); }
    }
    if (Castle.on) { const sk = sel && Castle.recentNote(sel.s, sel.r); Font.draw(ctx, sk ? tr(sk) : tr('secNewHelp'), cx, 201, sk ? '#7cf0a0' : '#5c8c6c', { align: 'center', shadow: '#000' }); } // was ist neu (oder: SUB springt hin)
    Font.draw(ctx, tr('secHelp'), cx, 212, '#7c7c8c', { align: 'center' });
  },

  // Changelog im Spiel (Optionen oder Pause → CHANGELOG). Zuerst die Übersicht aller Versionen (Datum, Titel, farbige Marken für
  // Grafik/Musik/Gameplay/Behoben, NEU seit dem letzten Öffnen): ↑↓ wählt, Sprung öffnet die Version, Angriff springt gleich zu
  // „Beim Testen ansehen“. In der Version: ↑↓ rollt, ←→ wechselt die Version, Angriff springt zum nächsten Abschnitt, Sprung/Start
  // führt zurück zur Übersicht. Umbruch nach Schirmbreite, je Version und Breite einmal gesetzt.
  chgList() { return typeof CHANGELOG !== 'undefined' ? CHANGELOG : []; },
  chgWhen(b, year) { const m = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)$/.exec(b); return m ? `${m[3]}.${m[2]}.${year ? m[1] : ''} ${m[4]}:${m[5]}` : b; },
  chgUnseen() { // wie viele Versionen sind neuer als beim letzten Öffnen? (noch nie geöffnet: nur die neueste)
    let s = null; try { s = localStorage.getItem('nachtmahr.chgSeen'); } catch (e) { /* privat */ }
    const L = this.chgList(); if (!L.length) return 0; if (!s) return 1;
    const i = L.findIndex(v => v.build <= s); return i < 0 ? L.length : i;
  },
  openChangelog(from) {
    const L = this.chgList();
    this.chg = { mode: 'list', sel: 0, top: 0, news: this.chgUnseen(), from, i: 0, y: 0, jump: null, focus: false, hold: 0, pages: {} };
    try { if (L[0]) localStorage.setItem('nachtmahr.chgSeen', L[0].build); } catch (e) { /* privat */ }
    this.go('changelog'); Audio8.sfx('select');
  },
  chgKind(h) { // Art eines Abschnitts: Farbe der Marke und kurzer Name für die Reiter
    const t = h.toLowerCase(), short = h.replace(/^neu\s*[–-]\s*/i, '').toUpperCase();
    if (/test/.test(t)) return { k: 'test', col: '#fce0a8', tab: 'TESTEN' };
    if (/behoben|fix/.test(t)) return { k: 'fix', col: '#fc6c5c', tab: short };
    if (/musik|sound|sfx|audio/.test(t)) return { k: 'mus', col: '#c080fc', tab: short };
    if (/grafik|figur|hintergr|optik/.test(t)) return { k: 'gfx', col: '#f8b800', tab: short };
    if (/gameplay|lauferei|warten|spiel|fluss|kampf|boss|r[aä]um/.test(t)) return { k: 'play', col: '#58f898', tab: short };
    return { k: 'etc', col: '#7cdcfc', tab: short };
  },
  chgMarks(v) { const out = {}; for (const [k, txt] of v.rows) if (k === 'h') { const d = this.chgKind(txt); if (d.k !== 'test') out[d.k] = d.col; } return Object.values(out); },
  chgPage(i) {
    const c = this.chg, W2 = Math.min(View.w - 28, 380), key = i + ':' + W2;
    if (c.pages[key]) return c.pages[key];
    const v = this.chgList()[i], rows = [], secs = [];
    const wrapTo = (txt, max) => { const out = []; let line = ''; for (const wd of String(txt).split(' ')) { const t = line ? line + ' ' + wd : wd; if (!line || Font.width(t) <= max) line = t; else { out.push(line); line = wd; } } if (line) out.push(line); return out; };
    let y = 0;
    wrapTo(v.title, W2).forEach(l => { rows.push({ y, s: l, col: '#fce0a8', x: 0 }); y += 10; });
    y += 3;
    for (const [k, txt] of v.rows) {
      if (k === 'h') { y += 3; const d = this.chgKind(txt); secs.push({ y: y - 2, ...d }); rows.push({ y, s: txt, col: d.col, x: 0 }); y += 11; continue; }
      const ind = k === 'b' ? 9 : 0;
      wrapTo(txt, W2 - ind).forEach((l, j) => { rows.push({ y, s: l, col: '#e8e4d8', x: ind, dot: k === 'b' && j === 0 }); y += 9; });
      y += 2;
    }
    return (c.pages[key] = { w: W2, rows, secs, h: y });
  },
  chgOpen(i, focus) { // Version i zeigen; focus: gleich zum Abschnitt „Beim Testen ansehen“
    const c = this.chg, n = this.chgList().length; c.i = clamp(i, 0, n - 1); c.mode = 'page'; c.y = 0; c.jump = null; c.focus = !!focus;
    if (focus) { const P = this.chgPage(c.i), k = P.secs.findIndex(d => d.k === 'test'); if (k >= 0) this.chgJump(k); }
  },
  chgJump(k) { const c = this.chg, P = this.chgPage(c.i); c.jump = k; c.y = clamp(P.secs[k].y, 0, Math.max(0, P.h - 161)); },
  chgCur(P) { const c = this.chg; if (c.jump !== null) return c.jump; let k = -1; P.secs.forEach((d, j) => { if (d.y <= c.y + 2) k = j; }); return k; },
  updateChangelog(P) {
    const c = this.chg, L = this.chgList(), n = L.length, I = Input.held;
    if (!c || !n) { this.go('options'); return; }
    const leave = () => { if (c.from === 'pause') { this.go('pause'); this.pauseSel = this.pauseItems().indexOf('changelog'); } else this.go('options'); Audio8.sfx('pause'); };
    if (this.t <= 8) return;
    if (c.mode === 'list') {
      c.hold = I.up || I.down ? c.hold + 1 : 0;
      const rep = c.hold > 20 && c.hold % 4 === 0, d = (P.down || (rep && I.down) ? 1 : 0) - (P.up || (rep && I.up) ? 1 : 0), page = (P.right ? 8 : 0) - (P.left ? 8 : 0);
      if (d || page) { const to = d ? (c.sel + d + n) % n : clamp(c.sel + page, 0, n - 1); if (to !== c.sel) { c.sel = to; Audio8.sfx('select'); } }
      if (P.start) { leave(); return; }
      if (P.jump || P.attack) { this.chgOpen(c.sel, P.attack); Audio8.sfx('select'); }
      return;
    }
    const pg = this.chgPage(c.i), max = Math.max(0, pg.h - 161);
    if (P.start || P.jump) { c.mode = 'list'; c.sel = c.i; Audio8.sfx('pause'); return; }
    if (I.down || I.up) { c.y += I.down ? 3 : -3; c.jump = null; }
    if ((P.right && c.i < n - 1) || (P.left && c.i > 0)) { this.chgOpen(c.i + (P.right ? 1 : -1), c.focus); Audio8.sfx('select'); return; }
    if (P.attack && pg.secs.length) { this.chgJump((this.chgCur(pg) + 1) % pg.secs.length); Audio8.sfx('select'); return; }
    c.y = clamp(c.y, 0, max);
  },
  drawChangelog(ctx) {
    const c = this.chg, L = this.chgList(), cx = View.cx, w = Math.min(View.w - 28, 380), x0 = Math.round(cx - w / 2);
    if (!c) return;
    if (c.from === 'pause') { ctx.fillStyle = '#020412'; ctx.fillRect(0, 0, View.w, 240); } else this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(x0 - 8, 14, w + 16, 212);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x0 - 8, 14, w + 16, 1); ctx.fillRect(x0 - 8, 225, w + 16, 1); ctx.fillRect(x0 - 2, 206, w + 4, 1);
    const bar = (top, view, k, frac) => { const bh = Math.max(10, Math.round(view * frac)); ctx.fillStyle = '#2c1c10'; ctx.fillRect(x0 + w + 3, top, 2, view); ctx.fillStyle = '#c89020'; ctx.fillRect(x0 + w + 3, top + Math.round((view - bh) * k), 2, bh); };
    const nav = (a, b) => { Font.draw(ctx, tr(a), cx, 209, '#8c8c8c', { align: 'center', fit: w }); Font.draw(ctx, tr(b), cx, 217, '#8c8c8c', { align: 'center', fit: w }); };
    if (c.mode === 'list') {
      this.big(ctx, tr('optChangelog'), cx, 18, 2, LOGO, null, '#000');
      ctx.fillStyle = '#c89020'; ctx.fillRect(x0 - 2, 36, w + 4, 1);
      if (c.news) Font.draw(ctx, tr('chgNewN', c.news), x0 + w, 24, '#58f898', { align: 'right', shadow: '#000' });
      const top = 39, rowH = 12, rows = 11;
      c.top = clamp(c.top, Math.max(0, c.sel - rows + 1), Math.min(c.sel, Math.max(0, L.length - rows)));
      const cut = (t, max) => { if (Font.width(t) <= max) return t; let s = t; while (s.length > 1 && Font.width(s + '..') > max) s = s.slice(0, -1); return s.trimEnd() + '..'; };
      for (let i = c.top; i < Math.min(L.length, c.top + rows); i++) {
        const v = L[i], y = top + (i - c.top) * rowH, on = i === c.sel, fresh = i < c.news, marks = this.chgMarks(v), when = this.chgWhen(v.build), wW = 79;
        if (on) { ctx.fillStyle = 'rgba(200,144,32,0.26)'; ctx.fillRect(x0 - 3, y - 1, w + 5, rowH - 1); ctx.fillStyle = '#f8b800'; ctx.fillRect(x0 - 3, y - 1, 1, rowH - 1); }
        Font.draw(ctx, when, x0, y + 1, fresh ? '#58f898' : on ? '#fcfcfc' : '#8c9cc8', { shadow: '#000', noFit: true });
        let rx = x0 + w - 2;
        for (let m = marks.length - 1; m >= 0; m--) { rx -= 5; ctx.fillStyle = marks[m]; ctx.fillRect(rx, y + 3, 4, 4); }
        if (fresh) { const t = tr('chgNew'), tw = Font.width(t); rx -= tw + 4; Font.draw(ctx, t, rx, y + 1, '#58f898', { shadow: '#000', noFit: true }); }
        Font.draw(ctx, cut(v.title, rx - (x0 + wW) - 5), x0 + wW, y + 1, on ? '#fcfcfc' : '#c8c4b8', { shadow: '#000', noFit: true });
      }
      bar(top, rows * rowH - 2, L.length > rows ? c.top / (L.length - rows) : 0, Math.min(1, rows / L.length));
      ctx.fillStyle = 'rgba(200,144,32,0.45)'; ctx.fillRect(x0 - 2, top + rows * rowH, w + 4, 1);
      // ausgewählte Version: voller Titel und was drinsteckt
      const v = L[c.sel], words = v.title.split(' '), lines = ['']; for (const wd of words) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd; if (Font.width(t) <= w) lines[lines.length - 1] = t; else lines.push(wd); }
      lines.slice(0, 2).forEach((l, i) => Font.draw(ctx, l, x0, top + rows * rowH + 3 + i * 9, '#fce0a8', { shadow: '#000', noFit: true }));
      let hx = x0; for (const [k, txt] of v.rows) if (k === 'h') { const d = this.chgKind(txt), tw = Font.width(d.tab); if (hx + tw > x0 + w) break; Font.draw(ctx, d.tab, hx, top + rows * rowH + 22, d.col, { shadow: '#000', noFit: true }); hx += tw + 10; } // was in dieser Version steckt
      nav('chgNavL1', 'chgNavL2');
      return;
    }
    const v = L[c.i], P = this.chgPage(c.i), top = 42, view = 162, cur = this.chgCur(P);
    Font.draw(ctx, this.chgWhen(v.build, true), x0, 18, '#f8b800', { shadow: '#000', noFit: true });
    Font.draw(ctx, (c.i + 1) + '/' + L.length, x0 + w, 18, '#8c9cc8', { align: 'right', shadow: '#000', noFit: true });
    let tx = x0; // Reiter: ein Abschnitt je Reiter, der aktuelle hell hinterlegt
    const full = P.secs.reduce((a, d) => a + Font.width(d.tab) + 9, 0), short = full > w;
    P.secs.forEach((d, j) => {
      const t = short && d.tab.length > 7 ? d.tab.slice(0, 6) + '.' : d.tab, tw = Font.width(t), on = j === cur;
      if (on) { ctx.fillStyle = d.col; ctx.fillRect(tx - 2, 28, tw + 4, 10); }
      Font.draw(ctx, t, tx, 29, on ? '#000' : d.col, { noFit: true }); tx += tw + 9;
    });
    ctx.fillStyle = '#c89020'; ctx.fillRect(x0 - 2, 39, w + 4, 1);
    ctx.save(); ctx.beginPath(); ctx.rect(x0 - 4, top, w + 8, view); ctx.clip();
    for (const r of P.rows) {
      const y = top + 2 + r.y - Math.round(c.y);
      if (y < top - 10 || y > top + view) continue;
      if (r.dot) { ctx.fillStyle = '#c89020'; ctx.fillRect(x0 + 2, y + 2, 3, 3); }
      Font.draw(ctx, r.s, x0 + r.x, y, r.col, { shadow: '#000', noFit: true });
    }
    ctx.restore();
    const max = Math.max(1, P.h - 161); bar(top, view, clamp(c.y / max, 0, 1), Math.min(1, view / Math.max(view, P.h)));
    nav('chgNav', 'chgNav2');
  },

  drawOptions(ctx) {
    const cx = View.cx;
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(cx - 124, 38, 248, 168);
    ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 124, 38, 248, 1); ctx.fillRect(cx - 124, 205, 248, 1); ctx.fillRect(cx - 118, 188, 236, 1);
    this.big(ctx, tr('options'), cx, 44, 2, LOGO, null, '#000');
    // mehr als zehn Zeilen: die Liste rollt mit der Auswahl (Pfeile zeigen, dass es weitergeht)
    const n = OPTION_ITEMS.length, step = n > 9 ? 12 : 14, V = 10, first = this.optFirst();
    if (first > 0) Font.draw(ctx, '▲', cx + 114, 54 + ((this.t >> 4) & 1), '#c89020', { align: 'center' });
    if (first + V < n) Font.draw(ctx, '▼', cx + 114, 180 + ((this.t >> 4) & 1), '#c89020', { align: 'center' });
    OPTION_ITEMS.forEach((it, i) => {
      if (i < first || i >= first + V) return;
      const y = 64 + (i - first) * step, on = this.optSel === i;
      if (on) { // Auswahl: deckender dunkler Balken mit Goldkante und Pfeil, Schrift ruhig (ohne Welle) – auf dem Fernseher gut lesbar (Xbox)
        ctx.fillStyle = '#2c1c06'; ctx.fillRect(cx - 118, y - 3, 236, step);
        ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 118, y - 3, 236, 1); ctx.fillRect(cx - 118, y + step - 4, 236, 1); // Unterkante unter Schrift und Schatten
        Font.draw(ctx, '▶', cx - 116 + ((this.t >> 3) & 1), y, '#f8d878', { noFit: true });
      }
      Font.draw(ctx, tr(it.label), cx - 108, y, on ? '#fce070' : '#9c9c9c', { shadow: '#000' });
      let val = '', good = false;
      if (it.key === 'music') {
        for (let k = 0; k < 10; k++) { ctx.fillStyle = k < Options.music ? '#f8b800' : '#3c3c3c'; ctx.fillRect(cx + 54 + k * 6, y, 4, 7); }
      } else if (it.key === 'sfx') {
        for (let k = 0; k < 10; k++) { ctx.fillStyle = k < Options.sfx ? '#f8b800' : '#3c3c3c'; ctx.fillRect(cx + 54 + k * 6, y, 4, 7); }
      } else if (it.key === 'hdsfx') { val = Options.hdsfx ? '< HD >' : '< 8-BIT >'; good = Options.hdsfx; }
      else if (it.key === 'hdmusic') { val = Options.hdmusic ? '< ' + tr('optOrch') + ' >' : '< 8-BIT >'; good = Options.hdmusic; }
      else if (it.key === 'lang') { val = '< ' + I18N.NAMES[Options.lang] + ' >'; good = true; }
      else if (it.key === 'bild') { val = '< ' + tr(this.bild === 'hd' ? 'bildHd' : this.bild === 'crt' ? 'bildCrt' : 'bildPixel') + ' >'; good = true; }
      else if (it.key === 'speed') { val = '< ' + Options.speed + ' % >'; good = Options.speed === 100; }
      else if (it.key === 'diag') { val = (Flug.list.length || tr('diagNone')) + ' >'; good = !Flug.list.length; }
      else if (it.key === 'changelog') { const nw = this.chgUnseen(); val = nw ? tr('chgNewN', nw) + ' >' : this.chgList()[0] ? this.chgList()[0].build + ' >' : '>'; good = true; }
      else if (it.key !== 'back') {
        good = !!Options[it.key];
        val = tr(good ? 'on' : 'off');
      }
      if (val) Font.draw(ctx, val, cx + 110, y, good ? '#58f898' : '#d82800', { align: 'right' });
    });
    const sel = OPTION_ITEMS[this.optSel];
    if (sel.hint) Font.draw(ctx, tr(sel.hint), cx, 194, '#a4e4fc', { align: 'center' });
    Font.draw(ctx, tr(Input.device === 'pad' ? 'optNavPad' : 'optNavKey'), cx, 214, '#7c7c7c', { align: 'center' });
  },

  // Diagnose: Build, Spar-Modus, Speicherpflege und die letzten Vorfälle – zum Abfotografieren, falls es doch einmal klemmt
  drawDiag(ctx) {
    const cx = View.cx, x = cx - 116; this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.84)'; ctx.fillRect(cx - 124, 38, 248, 168);
    ctx.fillStyle = '#c89020'; ctx.fillRect(cx - 124, 38, 248, 1); ctx.fillRect(cx - 124, 205, 248, 1); ctx.fillRect(cx - 118, 116, 236, 1);
    this.big(ctx, tr('optDiag'), cx, 43, 2, LOGO, null, '#000');
    const S = Speicher.stat, row = (y, a, b, c = '#a4e4fc') => { Font.draw(ctx, a, x, y, '#9c9c9c', { shadow: '#000' }); Font.draw(ctx, b, cx + 116, y, c, { align: 'right', shadow: '#000' }); };
    row(62, 'BUILD', String(window.BUILD || '-'));
    row(73, tr('optBild'), tr(this.bild === 'hd' ? 'bildHd' : this.bild === 'crt' ? 'bildCrt' : 'bildPixel') + (this.bild === 'hd' ? ' ' + HdBild.stat.toUpperCase() : ''), this.bild !== 'hd' || HdBild.on ? '#a4e4fc' : '#fca070');
    row(84, tr('diagMode'), Speicher.on() ? (Flug.stufe ? tr('diagSchon', Flug.stufe) : Speicher.tight ? tr('diagTight') : tr('on')) : tr('off'), Speicher.tight ? '#fca070' : '#58f898');
    row(95, tr('diagCare'), S.n + ' / ' + S.drops + ' / ' + Math.round(S.max * 10) / 10 + ' MS');
    row(106, tr('diagTime'), Math.floor(Flug.up / 60) + ':' + String(Flug.up % 60).padStart(2, '0') + ' / ' + Flug.rooms);
    const L = Flug.list;
    if (!L.length) Font.draw(ctx, tr('diagNone'), cx, 146, '#58f898', { align: 'center', shadow: '#000' });
    const COL = { x: '#fca070', g: '#f8d878' }, dot = (px, py, k) => { ctx.fillStyle = '#000'; ctx.fillRect(px - 1, py, 6, 6); ctx.fillStyle = COL[k] || COL.x; ctx.fillRect(px, py + 1, 4, 4); };
    const q = L[0] && L[0].q, NAME = { R: tr('spurR'), T: tr('spurT'), B: tr('spurB'), V: tr('spurV'), P: tr('spurP'), W: tr('spurW'), F: tr('spurF'), G: tr('spurG'), H: 'HD' }, up = L[0] ? (L[0].u || 0) : 0;
    if (q && q.length) { // was direkt vor dem letzten Vorfall geschah (jüngstes zuerst, Sekunden davor)
      const tx = q.slice(-6).reverse().map(e => NAME[e[0]] + (e[3] > 1 ? ' X' + e[3] : '') + (e[2] && e[0] !== 'W' ? ' ' + String(e[2]).toUpperCase() : '') + ' -' + Math.max(0, Math.round((up - e[1]) * 10) / 10)).join(' · ');
      const ls = []; let ln = ''; for (const w of tx.split(' · ')) { const t2 = ln ? ln + ' · ' + w : w; if (ln && Font.width(t2) > 232) { ls.push(ln); ln = w; } else ln = t2; } ls.push(ln);
      ls.slice(0, 2).forEach((l, i) => Font.draw(ctx, l, x, 172 + i * 9, '#fce0a8', { shadow: '#000', fit: 232 }));
    }
    L.slice(0, q && q.length ? 4 : 6).forEach((e, i) => { // Punkt in der Farbe der Art, Zeit, Raum, Spielzeit bis dahin
      const t = new Date(e.t), two = (n) => String(n).padStart(2, '0'), y = 120 + i * 12;
      dot(x, y + 1, e.k);
      Font.draw(ctx, two(t.getDate()) + '.' + two(t.getMonth() + 1) + '. ' + two(t.getHours()) + ':' + two(t.getMinutes()), x + 10, y, '#d0b8e0', { shadow: '#000' });
      Font.draw(ctx, (e.l || e.th || '-').toUpperCase(), cx + 64, y, '#fcfcfc', { align: 'right', shadow: '#000', fit: 82 });
      Font.draw(ctx, Math.round((e.u || 0) / 60) + ' MIN', cx + 116, y, '#9c9c9c', { align: 'right', shadow: '#000' });
    });
    if (L.length) { // Legende
      const a = tr('diagCrash'), b = tr('diagGpu'), wa = Font.width(a), wb = Font.width(b), x0 = Math.round(cx - (wa + wb + 36) / 2);
      dot(x0, 195, 'x'); Font.draw(ctx, a, x0 + 10, 194, '#9c9c9c', { shadow: '#000' });
      dot(x0 + wa + 26, 195, 'g'); Font.draw(ctx, b, x0 + wa + 36, 194, '#9c9c9c', { shadow: '#000' });
    }
    Font.draw(ctx, tr(Input.device === 'pad' ? 'diagNavPad' : 'diagNavKey'), cx, 214, '#7c7c7c', { align: 'center' });
  },

  cap: (id) => id[0].toUpperCase() + id.slice(1),
  // Kulisse und Schrift des Ladebildschirms (boot.js) – Blutmond, Burg, Wolken, Blitze, Regen; einmal gebaut, je Bildbreite neu
  bootScene() {
    if (typeof bootEngine === 'undefined') return null;
    if (!this.bootBg) {
      const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
      const cv = document.createElement('canvas'); cv.width = View.w; cv.height = 240; // die Kulisse selbst: GPU-Leinwand, nur die Bauteile lesbar
      this.bootBg = bootEngine({ canvas: cv, mk, backdrop: true, lang: 'en', touch: false, build: '', progress: () => 1, jobsDone: () => true, emit: () => {}, raf: () => {} });
      this.bootBgW = 0;
    }
    if (this.bootBgW !== View.w) { this.bootBg.resize(View.w, 240); this.bootBgW = View.w; this.bootHead = null; }
    return this.bootBg;
  },
  menuBg(ctx, title = false) { // Kulisse des Ladebildschirms (mit den Titel-Lettern nur im Titelmenü)
    const bg = this.bootScene();
    if (!bg) { this.drawSkyScene(ctx); return null; }
    bg.title(title); bg.paint(); ctx.drawImage(bg.canvas, 0, 0); return bg;
  },
  bootText(ctx, s, x, y, col, sh = '#000', align = 'center', maxW = 0) { // 5x7-Schrift des Ladebildschirms; CJK über die Spielschrift
    const B = this.bootBg; // maxW: breitere Zeilen werden waagerecht gestaucht (höchstens auf 75 %), statt über einen Rahmen zu laufen
    if (!B || I18N.cjk) { Font.draw(ctx, s, x, y, col, maxW ? { align, shadow: sh, fit: maxW } : { align, shadow: sh }); return; }
    const n = B.norm(s), c = B.label(n, col, sh), w = n.length * 6 - 1, k = maxW && w > maxW ? Math.max(0.75, maxW / w) : 1, dw = Math.round(c.width * k);
    const x0 = Math.round(align === 'center' ? x - (w * k) / 2 : align === 'right' ? x - w * k : x);
    if (k === 1) ctx.drawImage(c, x0, Math.round(y)); else ctx.drawImage(c, x0, Math.round(y), dw, c.height);
  },
  drawBootHeading(ctx, s, cx, y) { // glühende Lettern wie NACHTMAHR, wippend, mit Glut dahinter und Blut, das herabläuft
    const B = this.bootBg;
    if (!B || I18N.cjk) { this.big(ctx, s, cx, y, 2, LOGO, null, '#000'); return; }
    if (!this.bootHead || this.bootHead.s !== s) { // passt die Zeile nur mit Winzlettern, bricht sie am mittleren Leerzeichen um
      const n = B.norm(s), fit = (len) => Math.max(1, Math.min(3, Math.floor((View.w - 12) / (len * 7))));
      let parts = [n], bs = fit(n.length);
      if (bs < 2 && n.includes(' ')) {
        let best = -1; for (let i = 0; i < n.length; i++) if (n[i] === ' ' && (best < 0 || Math.abs(i - n.length / 2) < Math.abs(best - n.length / 2))) best = i;
        parts = [n.slice(0, best), n.slice(best + 1)]; bs = fit(Math.max(parts[0].length, parts[1].length));
      }
      this.bootHead = { s, B: bs, lines: parts.map(ln => B.heavy(ln, bs)) };
    }
    const H = this.bootHead, t = this.t, lh = 7 * H.B + H.B + 4, y0 = y - (H.lines.length - 1) * Math.round(lh * 0.4);
    let k0 = 0;
    H.lines.forEach((ln, li) => {
      const x0 = Math.round(cx - ln.w / 2), ly = y0 + li * lh;
      ln.letters.forEach((L, j) => {
        const i = k0 + j; if (!L) return;
        const X = x0 + L.x, Y = ly + Math.round(Math.sin(t * 0.06 + i * 0.75) * Math.max(1, H.B * 0.3)), mx = X + 3 * H.B, my = Y + 3.5 * H.B, r = 6 * H.B * (1 + 0.08 * Math.sin(t * 0.1 + i));
        const gl = ctx.createRadialGradient(mx, my, 0, mx, my, r); gl.addColorStop(0, `rgba(255,60,30,${0.22 + 0.3 * Math.max(0, 1 - t / 40)})`); gl.addColorStop(1, 'rgba(255,40,20,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gl; ctx.fillRect(mx - r, my - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(L.c, X, Y);
        if (L.drip >= 0 && i % 3 === 1) { // Blut läuft von einem Fuß herab
          const len = Math.round(Math.min(H.B * 3, t * 0.04 * H.B)), dw = Math.max(1, Math.round(H.B / 2)), dx = X + L.drip + Math.round((H.B - dw) / 2), dy = Y + 7 * H.B + L.depth - 1;
          ctx.fillStyle = '#8c0c14'; ctx.fillRect(dx, dy, dw, len); ctx.fillStyle = '#d82820'; ctx.fillRect(dx, dy + len - 1, dw, 1);
          const k = (t + i * 37) % 120; if (len >= H.B * 3 && k < 40) { ctx.fillStyle = '#c41420'; ctx.fillRect(dx, dy + len + Math.round(k * k * 0.03), dw, dw); }
        }
      });
      k0 += ln.letters.length + 1;
    });
  },
  cap: (id) => id[0].toUpperCase() + id.slice(1),
  heroAtSlot(slot) {
    const heroes = HEROES.list, i = ((slot % heroes.length) + heroes.length) % heroes.length;
    return heroes[i];
  },
  galleryWidth() { return Math.min(View.w, (HEROES.list.length - 1) * HERO_CARD.step + HERO_CARD.w); },
  drawCharSel(ctx) {
    const cx = View.cx;
    this.menuBg(ctx);
    this.drawBootHeading(ctx, tr('choose'), cx, 18);
    if (!this.weaponAltars) {
      this.weaponAltars = {};
      for (const hero of HEROES.list) {
        const plate = new Image();
        plate.src = 'img/waffenaltar/' + hero.id + '.png?v=' + window.BUILD;
        this.weaponAltars[hero.id] = plate;
      }
    }
    // Zum nächsten Exemplar derselben Karte gleiten, auch beim Wechsel zwischen der ersten und letzten.
    const sel = Math.max(0, HEROES.list.findIndex(d => d.id === Options.character));
    if (this.selX === undefined) this.selX = sel;
    const n = HEROES.list.length, nearest = sel + n * Math.round((this.selX - sel) / n);
    this.selX += (nearest - this.selX) * 0.25;
    const width = this.galleryWidth(), half = width / 2, first = Math.round(this.selX - half / HERO_CARD.step);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - half, HERO_CARD.y - 1, width, HERO_CARD.h + 2); ctx.clip();
    for (let slot = first; slot <= Math.round(this.selX + half / HERO_CARD.step); slot++) {
      const mid = Math.round(cx + (slot - this.selX) * HERO_CARD.step);
      this.drawHeroCard(ctx, this.heroAtSlot(slot), mid, slot === nearest);
    }
    ctx.restore();
    if (HEROES.hasSkin(Options.character)) { // Look wählen (▲▼ oder Tipp auf die Zeile)
      const adv = Options.skin === 'adv';
      Font.draw(ctx, '▲▼ ' + tr('skinLbl') + ': ' + tr(adv ? 'skinAdv' : 'skinClassic'), cx, 205, adv ? '#fca070' : '#d0b8e0', { align: 'center', shadow: '#000' });
    }
    const hint = Input.device === 'pad' ? 'selPad' : Input.device === 'touch' ? 'selTouch' : 'selKey';
    this.bootText(ctx, tr(hint), cx, 220, '#e0d2e4', '#000', 'center', View.w - 12);
  },
  drawHeroCard(ctx, d, mid, on) {
    const {w, y, h} = HERO_CARD, x = mid - w / 2;
    ctx.fillStyle = on ? '#c29854' : '#59465b'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#160f1b'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const image = this.weaponAltars[d.id];
    const ready = image.complete && image.naturalWidth > 0;
    if (ready) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, x + 1, y + 1, w - 2, 86);
    }
    const H = HEROES.get(d.id), spr = H.idle[Math.floor(this.t / 38) % 2];
    const foot = ready ? mid + 24 : mid, base = y + 77;
    ctx.fillStyle = 'rgba(12,6,18,.60)';
    ctx.beginPath(); ctx.ellipse(foot, base - 1, 13, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.c, foot - 34, base - 72, 68, 72);
    if (!on) { ctx.fillStyle = 'rgba(11,5,18,.38)'; ctx.fillRect(x + 1, y + 1, w - 2, 86); }
    ctx.fillStyle = on ? '#b08a54' : '#554456'; ctx.fillRect(x + 1, y + 87, w - 2, 1);
    this.bootText(ctx, d.name, mid, y + 93, on ? '#ffe2a8' : '#d0bdba', '#2c100e', 'center', w - 8);
    this.bootText(ctx, tr(d.id + 'Title'), mid, y + 105, on ? '#fc947e' : '#baa3b5', '#14000c', 'center', w - 8);
    tr(d.id + 'Desc').forEach((line, k) => this.bootText(ctx, line, mid, y + 122 + k * 11, on ? '#e8ddec' : '#b5a9bc', '#100c14', 'center', w - 8));
  },

  drawIntro(ctx) {
    const cx = View.cx;
    this.menuBg(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 32, View.w, 176);
    const text = [...tr('intro'), '', ...tr('intro' + Game.cap(HEROES.def(Options.character).id))];
    const slow = I18N.cjk ? 6 : 3; // CJK: weniger Zeichen, gleiches Erzähltempo
    let budget = Math.floor(this.t / slow);
    text.forEach((l, i) => {
      const s = [...l].slice(0, Math.max(0, budget)).join(''); budget -= [...l].length + 6;
      Font.draw(ctx, s, cx, 70 + i * 13, i < 3 ? '#fcfcfc' : '#f8b800', { align: 'center' });
    });
    const H = HEROES.get(Options.character);
    const hx = Math.min(cx - 8, -20 + this.t * 0.5);
    const hs = hx < cx - 8 ? H.walk[Math.floor(this.t / 5) % 8] : H.stand;
    Sprites.draw(ctx, hs, hx - hs.mx, 204 - hs.h);
    ctx.fillStyle = '#202020'; ctx.fillRect(0, 204, View.w, 4);
    if (this.t > 60 && (this.t >> 5) % 2) Font.draw(ctx, tr('next'), View.w - 6, 228, '#7c7c7c', { align: 'right' });
  },

  drawGameOver(ctx) {
    const cx = View.cx;
    this.big(ctx, 'GAME OVER', cx, 80, 3, LOGO, '#200000', '#000');
    Font.draw(ctx, 'SCORE ' + String(W.score).padStart(6, '0'), cx, 120, '#bcbcbc', { align: 'center' });
    const left = 9 - Math.floor(this.t / 60);
    if (left >= 0) {
      Font.draw(ctx, tr('continueQ'), cx, 140, '#fcfcfc', { align: 'center', shadow: '#000' });
      const pop = (this.t % 60) < 8 ? 1 : 0;
      this.big(ctx, String(left), cx, 154 - pop * 3, 4 + pop, ['#fcfcfc', '#fce0a8', '#f8b800', '#f8b800', '#f87800', '#d82800', '#881400'], '#200000', '#000');
      if ((this.t >> 4) % 2) Font.draw(ctx, tr('pressStart'), cx, 200, '#bcbcbc', { align: 'center' });
    }
  },
  drawHurry(ctx) { // blinkendes HURRY UP!
    if ((this.hurryT >> 3) % 2) return;
    this.big(ctx, tr('hurry'), View.cx, 96, 3, ['#fcfcfc', '#fcbca0', '#fc7460', '#e83c20', '#d82800', '#a80020', '#580008'], null, '#000');
  },

  drawEnding(ctx) {
    const t = this.t, cx = View.cx, w = View.w;
    const sink = Math.min(150, Math.max(0, t - 60) * 0.5);
    this.drawSkyScene(ctx, t < 360, sink);
    if (t < 360 && t % 4 === 0) this.rubble.push({ x: rnd(20, w - 6), y: 60 + sink * 0.5, vy: 0, c: Math.random() < 0.5 ? '#3c3c3c' : '#140818' });
    this.rubble.forEach(r => { r.vy += 0.12; r.y += r.vy; ctx.fillStyle = r.c; ctx.fillRect(r.x, r.y, 3, 3); });
    this.rubble = this.rubble.filter(r => r.y < 210);
    if (t > 300) { // Morgendämmerung
      const a = Math.min(0.55, (t - 300) / 600);
      ctx.fillStyle = `rgba(252,160,68,${a})`; ctx.fillRect(0, 140, w, 68);
      ctx.fillStyle = `rgba(248,120,88,${a * 0.6})`; ctx.fillRect(0, 100, w, 40);
    }
    const lines = [
      ...tr('ending').map(l => [l, '#fcfcfc']),
      ['', ''], [tr('end' + Game.cap(HEROES.def(Options.character).id)), '#f8b800'], [tr('endUntil'), '#f8b800'],
      ['', ''], ['', ''], ['NACHTMAHR', '#d82800'], [tr('subtitle'), '#bcbcbc'], ['', ''],
      [tr('credits'), '#7c7c7c'], [tr('madeWith'), '#bcbcbc'], [tr('voiceBy'), '#7c7c7c'], ['', ''],
      [tr('inspired'), '#7c7c7c'], ['CASTLEVANIA - BLOODSTAINED - INFERNAX', '#bcbcbc'], ['MONKEY ISLAND', '#bcbcbc'], ['', ''],
      [tr('finalScore', String(W.score).padStart(6, '0')), '#f8b800'], ['', ''], [tr('thanks'), '#fcfcfc'],
    ];
    if (t > 380) {
      // weiterscrollen, bis die letzte Zeile ganz im Bild steht (vorher blieb der Abspann bei y=70 stehen
      // und alles ab „ERSTELLT MIT CLAUDE CODE" lag unter dem sichtbaren Bereich)
      const yEnd = 194 - (lines.length - 1) * 12;
      const y0 = Math.max(yEnd, 240 - (t - 380) * 0.4);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 32, w, 176); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(cx - 112, 32, 224, 176);
      lines.forEach(([s, c], i) => { if (s) Font.draw(ctx, s, cx, y0 + i * 12, c, { align: 'center', shadow: '#000' }); });
      ctx.restore();
    }
    if (t > 60 * 30 && (t >> 5) % 2) Font.draw(ctx, tr('pressStart'), cx, 222, '#7c7c7c', { align: 'center' });
  },
};

window.addEventListener('load', () => Game.init());
