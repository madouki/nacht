// Das Schloss aus gestohlenen Träumen – der rote Faden der Geschichte (nur Schloss-Modus). Graf Nachtmahr baut sein Schloss aus
// den Träumen von Schlafenden; fünf davon tragen es, ihre Albträume sind die fünf Wächter. Besiegt man einen, wacht sein Schläfer auf.
// – Traumfeuer (Eingangshalle): entfacht sich beim Herantreten, heilt, macht die Halle sicher und wächst mit jedem Erwachten.
// – Schläfer: erscheinen nach dem Boss in seiner Kammer (Gespräch), danach sitzen sie am Feuer. Dazu Ritter Wachholder, der nie schläft.
// – Nebelwand vor jedem unbesiegten Boss, Bodenbotschaften anderer Träumer (manche helfen, manche lügen).
// Bilder aus Blender: tools/blender/traum_bl.py → pack_traum.py → img/traum3d.png. Gespräche und Plätze: castle.js (BEATS).
'use strict';
const Traum = (() => {
  const TMAP = {"statue":[0,0,56,64],"kd0":[57,0,48,56],"kd1":[106,0,48,56],"ks0":[155,0,48,56],"ks1":[204,0,48,56],"bau0":[253,0,40,48],"bau1":[294,0,40,48],"bild0":[335,0,40,48],"bild1":[376,0,40,48],"brunnen0":[0,65,40,48],"brunnen1":[41,65,40,48],"garten0":[82,65,40,48],"garten1":[123,65,40,48],"turm0":[164,65,40,48],"turm1":[205,65,40,48],"wach0":[246,65,40,48],"wach1":[287,65,40,48],"fl0":[328,65,32,44],"fl1":[361,65,32,44],"fl2":[0,114,32,44],"fl3":[33,114,32,44],"fl4":[66,114,32,44],"fl5":[99,114,32,44],"feuer":[132,114,56,36]};
  const C = {}, img = new Image();
  img.onload = () => { for (const n in TMAP) { const r = TMAP[n], c = Sprites.canvas(r[2], r[3]); c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); C[n] = c; } };
  img.src = 'img/traum3d.png?v=' + (window.BUILD || '');
  function pic(ctx, name, x, y, flip) {
    const c = C[name]; if (!c) return false;
    x = Math.round(x); y = Math.round(y);
    if (flip) { ctx.save(); ctx.translate(x + c.width, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore(); } else ctx.drawImage(c, x, y);
    return true;
  }
  const flags = () => (typeof Castle !== 'undefined' && Castle.on && Castle.flags) || {};

  // ---------------- Die Schläfer: Akt 1–5, Figur, Farbe ihres Traums ----------------
  const SLEEP = ['turm', 'brunnen', 'bild', 'bau', 'garten'];
  const COL = { turm: '#8cb0fc', brunnen: '#50dcec', bild: '#c896fc', bau: '#fcd468', garten: '#78ec8c', wach: '#b8c4d8', graf: '#fc6c88' };
  const rgb = (h) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const isSleeper = (who) => SLEEP.includes(who);
  const awake = () => SLEEP.filter((k, i) => Castle.actDone(i + 1));
  function figure(name) { // Zeichner für die Figurenliste in castle.js (cx = Mitte, feet = Füße)
    return (ctx, cx, feet, t, flip) => { if (!pic(ctx, name + (t % 150 < 14 ? 1 : 0), cx - 20, feet - 47, flip)) { ctx.fillStyle = COL[name]; ctx.fillRect(cx - 5, feet - 28, 10, 28); } };
  }
  const FIG = {}; for (const k of [...SLEEP, 'wach']) FIG[k] = figure(k);

  // ---------------- Band quer durchs Bild: „Traumfeuer entfacht“, „Die Türmerin erwacht“ ----------------
  let ban = null;
  const FIRE = ['#fcfcfc', '#fce0a8', '#f8b800', '#fc7460', '#e83c20', '#a80020', '#580008'], DREAM = ['#fcfcfc', '#e8f0fc', '#b8d4fc', '#84acfc', '#5878e8', '#3848b0', '#141c50'];
  function banner(text, sub, dream) { // ein laufender Regionstitel (gleiche Stelle) blendet rasch aus
    ban = { text, sub: sub || '', col: dream ? DREAM : FIRE, dream, t: 0 };
    if (Game.regionT > 0 && Game.regionT < 164) Game.regionT = 164;
  }
  function drawHud(ctx) {
    if (!ban) return;
    const k = ban.t++, END = 210; if (k >= END) { ban = null; return; }
    const a = clamp(Math.min(k / 22, (END - k) / 40), 0, 1), y = 92, cx = View.cx;
    ctx.save();
    ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, y - 26, 0, y + 50);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(2,2,10,0.78)'); g.addColorStop(0.7, 'rgba(2,2,10,0.78)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - 26, View.w, 76);
    const L = Math.round(Math.min(View.w / 2 - 20, 130) * clamp(k / 30, 0, 1)); // dünne Linien laufen auseinander
    ctx.globalAlpha = a * 0.7; ctx.fillStyle = ban.dream ? '#84acfc' : '#f8b800'; ctx.fillRect(cx - L, y - 8, L * 2, 1); ctx.fillRect(cx - L, y + 33, L * 2, 1);
    ctx.globalAlpha = a * clamp((k - 6) / 16, 0, 1);
    const sc = Font.width(ban.text) * 2 > View.w - 24 ? 1 : 2;
    Game.big(ctx, ban.text, cx, y + (sc === 1 ? 4 : 0), sc, ban.col, null, '#000');
    if (ban.sub) { ctx.globalAlpha = a * clamp((k - 26) / 18, 0, 1); Font.draw(ctx, ban.sub, cx, y + 21, ban.dream ? '#c8dcfc' : '#fce0a8', { align: 'center', shadow: '#000' }); }
    ctx.restore();
  }

  // ---------------- Erwachen: nach dem Bosskampf steigt das Traumlicht auf, dann steht der Schläfer da ----------------
  let wakeIn = 0, wakeW = 0, wakeAt = '';
  function wake(w) { if (w >= 1 && w <= 5) { wakeIn = 190; wakeW = w; wakeAt = W.stage + ':' + W.roomIdx; } }
  function tick() { // jedes Spielbild (castle.js)
    if (wakeIn > 0 && --wakeIn === 0) {
      const id = SLEEP[wakeW - 1], n = awake().length;
      banner(tr('wake_' + id), tr('wakeSub', n, SLEEP.length), true); Audio8.sfx('announce'); Input.rumble(0.3, 0.4, 400);
      if (wakeAt === W.stage + ':' + W.roomIdx) { const npc = Castle.sleeperHere(id); if (npc) { npc.rise = 70; W.spawn(new Licht(npc.cx, npc.y + npc.h - 18, COL[id])); } }
    }
  }
  class Licht extends Ent { // Traumlicht: löst sich vom Schläfer und steigt auf
    constructor(x, y, col) { super(x - 4, y - 4, 8, 8); this.kind = 'fx'; this.x0 = x; this.col = col; this.c = rgb(col); }
    update() {
      this.t++; this.y -= 0.3 + this.t * 0.012; this.x = this.x0 - 4 + Math.sin(this.t * 0.07) * (6 + this.t * 0.06);
      if (this.t % (View.lite ? 4 : 2) === 0) W.spawn(new Particle(this.cx + rnd(-2, 2), this.cy + 3, rnd(-0.2, 0.2), rnd(0.1, 0.5), this.t % 4 ? this.col : '#fcfcfc', 44, 1, 0));
      if (this.t > 150 || this.y < W.cam.y - 20) this.dead = true;
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.cy - cy, r: 46, c: this.c, a: 0.6 * Math.min(1, (150 - this.t) / 30) }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.cy - W.cam.y), r = 9 + Math.sin(this.t * 0.2) * 2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(FX.disc(16, this.c, [0.9, 0.5, 0.2, 0.06]), x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.restore();
    }
  }

  // ---------------- Traumfeuer ----------------
  const FX0 = 36 * 16 + 8, FY0 = 18 * 16;
  class Feuer extends Ent {
    constructor() {
      super(FX0 - 20, FY0 - 30, 40, 30); this.kind = 'prop'; const f = flags();
      this.lit = !!f.feuer; this.k = this.lit ? 1 : 0; this.n = awake().length; this.show = f.feuerN || 0; this.touch = false; this.grow = 0;
      if (this.lit) calm(false);
    }
    update() {
      this.t++; const p = W.player, near = p.alive && Math.abs(p.cx - this.cx) < 30 && Math.abs(p.feet - FY0) < 8 && p.onGround, f = flags();
      this.n = awake().length;
      if (!this.lit) { if (near && Game.state === 'play') this.kindle(); }
      else {
        this.k += (1 - this.k) * 0.03;
        if (near && this.n > this.show && Game.state === 'play' && this.t > 20) { // neue Erwachte sitzen hier: das Feuer wächst
          this.show = this.n; f.feuerN = this.n; Castle.setFlag('feuer'); this.grow = 60;
          banner(tr('feuerGrow'), tr('wakeSub', this.n, SLEEP.length), false); this.burst(26); Audio8.sfx('whoosh', this.cx); Audio8.sfx('fire', this.cx);
        }
        if (this.grow > 0) this.grow--;
        if (near && !this.touch) this.rest(p);
        this.up = near && Math.abs(p.cx - this.cx) < 16 && Game.state === 'play' && Castle.travelOk(); // ↑ am Feuer: Schnellreise
        if (this.up && Input.pressed.up && !Castle.talk) { Castle.openTravel(); Game.go('warp'); Audio8.sfx('select'); }
        if (this.t % (View.lite ? 10 : 6) === 0) W.spawn(new Particle(this.cx + rnd(-7, 7), FY0 - 14, rnd(-0.25, 0.25), rnd(-1.5, -0.6), ['#f8b800', '#fc7460', '#fce0a8', '#b8d4fc'][Math.floor(rnd(0, 3.99))], 46, 1, 0));
      }
      this.touch = near;
    }
    kindle() {
      this.lit = true; this.show = this.n; flags().feuerN = this.n; Castle.setFlag('feuer');
      banner(tr('feuerLit'), tr('feuerNote'), false); this.burst(40);
      Audio8.sfx('checkpoint', this.cx); Audio8.sfx('whoosh', this.cx); Input.rumble(0.5, 0.4, 400); W.flash = Math.max(W.flash, 4);
      calm(true); this.rest(W.player);
    }
    rest(p) { // Rast: heilt ganz, hier geht es nach einem Tod weiter
      if (typeof Geist !== 'undefined') Geist.give(); // beim ersten Rasten schenkt Ritter Wachholder die Geisterkamera (js/geist.js)
      const need = p.hp < p.maxHp || Castle.mp < Castle.mpMax();
      p.hp = p.maxHp; Castle.mp = Castle.mpMax(); if (!Options.infHearts) p.hearts = Math.max(p.hearts, 10);
      W.checkpoint = { stage: W.stage, room: W.roomIdx, cx: FX0 - 24, feet: FY0 };
      if (Castle.fireSave) Castle.fireSave(); // wie eine Speicherkammer: hier geht es nach Fortsetzen und Game Over weiter
      if (!need) return;
      W.popup(p.cx, p.y - 8, 'HP MAX', '#58f898'); Audio8.sfx('heart');
      for (let i = 0; i < 12; i++) W.spawn(new Particle(p.cx + rnd(-8, 8), p.y + rnd(0, 28), rnd(-0.4, 0.4), rnd(-1.4, -0.3), i % 2 ? '#58f898' : '#fce0a8', 40, 1, 0));
    }
    burst(n) { for (let i = 0; i < n; i++) W.spawn(new Particle(this.cx + rnd(-8, 8), FY0 - rnd(6, 20), rnd(-1, 1), rnd(-3, -0.8), ['#f8b800', '#fc7460', '#fce0a8', '#84acfc'][i % 4], 54, 1, 0.02)); }
    get size() { return (0.5 + this.show * 0.13 + Math.sin(this.grow / 60 * Math.PI) * 0.25) * this.k; }
    lightUp(L, cx, cy, flick) {
      const x = this.cx - cx, y = FY0 - 18 - cy;
      if (!this.lit) { L.push({ x, y, r: 20 + flick(this.x), c: [120, 150, 252], a: 0.4 }); return; }
      const s = this.size, fl = flick(this.x) * 2;
      L.push({ x, y: y - 8 * s, r: 70 + 70 * s + fl, c: [252, 160, 70], a: 0.5 }, { x, y: y + 4, r: 34 + 18 * s + fl, c: [252, 200, 130], a: 0.3 });
    }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(FY0 - W.cam.y), t = this.t;
      if (this.lit) { // Flammen hinter und zwischen den Scheiten
        const s = this.size, fr = (o) => 'fl' + (Math.floor(t / 5 + o) % 6), flame = (dx, k, o) => { const c = C[fr(o)]; if (!c || k <= 0.04) return; const w = Math.round(32 * k), h = Math.round(44 * k); ctx.drawImage(c, x + dx - (w >> 1), y - 8 - h, w, h); };
        ctx.imageSmoothingEnabled = true;
        if (this.show >= 2) { flame(-9, s * 0.62, 2); flame(9, s * 0.62, 4); }
        flame(0, s, 0);
      }
      pic(ctx, 'feuer', x - 28, y - 35);
      if (this.up) Font.draw(ctx, tr('feuerUp'), x, y - 66 + Math.round(Math.sin(t * 0.12) * 2), '#fce0a8', { align: 'center', shadow: '#000' }); // ↑ REISEN
      if (!this.lit) { // Glut: bläuliches Glimmen lädt zum Herantreten ein
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 0.06); ctx.drawImage(FX.disc(16, [100, 130, 252], [0.7, 0.4, 0.18, 0.05]), x - 14, y - 18, 28, 18); ctx.restore();
      } else { // je Erwachtem ein Traumlicht, das um das Feuer kreist
        const who = awake().slice(0, this.show);
        who.forEach((k, i) => {
          const a = t * 0.018 + i * Math.PI * 2 / Math.max(1, who.length), lx = x + Math.cos(a) * 25, ly = y - 44 - Math.sin(a * 2) * 4 + Math.sin(a) * 5, b = 0.65 + 0.35 * Math.sin(a);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = b; ctx.drawImage(FX.disc(8, rgb(COL[k]), [0.9, 0.45, 0.16, 0.04]), lx - 6, ly - 6, 12, 12); ctx.fillStyle = '#fcfcfc'; ctx.fillRect(Math.round(lx), Math.round(ly), 1, 1); ctx.restore();
        });
      }
    }
  }
  function calm(fx) { // am Traumfeuer ist es sicher: keine Gegner, keine fallenden Leuchter, keine erwachenden Rüstungen
    W.spawners = [];
    for (const e of W.ents) {
      if (e.kind === 'enemy' && !e.dead) { e.dead = true; if (fx) W.puff(e.cx, e.cy); }
      else if (e instanceof FallingChandelier) e.calm = true;
      else if (e instanceof ArmorSuit) { if (e.state === 'still') e.live = false; }
    }
  }

  // ---------------- Nebelwand: hier wartet ein Boss ----------------
  class Nebel extends Ent {
    constructor(x, row) { super(x - 8, row * 16 - 112, 16, 112); this.kind = 'prop'; this.x0 = x; this.k = 1; this.over = false; this.p = []; for (let i = 0, n = View.lite ? 12 : 22; i < n; i++) this.p.push([rnd(0, 112), rnd(-9, 9), rnd(0.15, 0.5), rnd(15, 25), rnd(0, 6.3)]); }
    get wx() { return this.x0 === null ? W.room.w * 16 - View.w : this.x0; }
    update() {
      this.t++; const p = W.player, x = this.wx; this.x = x - 8;
      if (W.arenaOn || !p.alive) { this.k -= 0.025; if (this.k <= 0) this.dead = true; return; }
      const side = p.cx > x; // hindurchgehen: der Nebel reißt auf
      if (this.side !== undefined && side !== this.side && Math.abs(p.cx - x) < 20) { Audio8.sfx('whoosh', x); Input.rumble(0.25, 0.2, 160); for (let i = 0; i < 10; i++) W.spawn(new Particle(x + rnd(-4, 4), p.y + rnd(-6, 30), (side ? 1 : -1) * rnd(0.2, 1.2), rnd(-0.4, 0.3), '#dce4f4', 40, 2, 0)); }
      this.side = side;
    }
    lightUp(L, cx, cy) { L.push({ x: this.wx - cx, y: this.y + 62 - cy, r: 56, c: [190, 206, 240], a: 0.22 * this.k }); }
    puffs(ctx, from, to) {
      const X = this.wx - W.cam.x; if (X < -40 || X > View.w + 40) return;
      const p = W.player, d = FX.disc(24, [206, 216, 240], [0.5, 0.3, 0.14, 0.04]), top = this.y - W.cam.y;
      ctx.save();
      for (let i = from; i < to; i++) {
        const q = this.p[i], yy = 112 - ((q[0] + this.t * q[2]) % 124), f = Math.min(1, yy / 26, (118 - yy) / 12), py = top + yy, near = clamp(1 - Math.abs(p.cy - W.cam.y - py) / 34, 0, 1) * clamp(1 - Math.abs(p.cx - W.cam.x - X) / 26, 0, 1);
        ctx.globalAlpha = Math.max(0, 0.34 * f * this.k); ctx.drawImage(d, X + q[1] + Math.sin(this.t * 0.02 + q[4]) * 4 + near * (p.cx > this.wx ? -14 : 14) - q[3], py - q[3], q[3] * 2, q[3] * 2);
      }
      ctx.restore();
    }
    draw(ctx) { this.puffs(ctx, 0, this.p.length >> 1); }
    drawFront(ctx) { this.puffs(ctx, this.p.length >> 1, this.p.length); }
  }

  // ---------------- Bodenbotschaften: [Raum, Kachel x, Suchreihe nach unten, Text] ----------------
  const BOTS = [
    [[0, 0], 24, 9, 'hof'], [[0, 1], 28, 10, 'tor'], [[0, 2], 9, 7, 'glocke'], [[0, 3], 71, 9, 'halle'],
    [[1, 2], 24, 9, 'eis'], [[1, 2], 32, 9, 'eis2'], [[1, 4], 32, 9, 'gruft'],
    [[2, 1], 10, 46, 'leise'], [[2, 3], 10, 9, 'blick'], [['sun', 2], 8, 9, 'sonne'], [['expo', 1], 26, 14, 'dampf'], [['expo', 3], 8, 9, 'falle'],
    [[3, 4], 54, 9, 'thron'], [['side', 'hotel'], 19, 16, 'hotel'], [['side', 'kolosseum'], 46, 9, 'kegel'],
  ];
  const SOL = '#=XY^GB';
  const floorAt = (grid, x, y) => { while (y < grid.length && !SOL.includes(grid[y][x])) y++; return y; };
  class Botschaft extends Ent {
    constructor(x, row, key) { super(x * 16, row * 16 - 6, 20, 6); this.kind = 'prop'; this.key = key; this.k = 0; this.n = 37 + ((x * 53 + key.length * 91) % 260); }
    update() {
      this.t++; const p = W.player, on = p.alive && p.onGround && Math.abs(p.cx - this.cx) < 14 && Math.abs(p.feet - (this.y + 6)) < 8 && Game.state === 'play';
      this.k = clamp(this.k + (on ? 0.12 : -0.08), 0, 1);
      if (on && Input.pressed.up && !flags()['bot_' + this.key]) { // HILFREICH: jemand in einem anderen Traum lächelt
        Castle.setFlag('bot_' + this.key); Audio8.sfx('heart'); p.hp = Math.min(p.maxHp, p.hp + 2); W.popup(p.cx, p.y - 10, tr('botThanks'), '#fcd890');
        for (let i = 0; i < 14; i++) W.spawn(new Particle(this.cx + rnd(-8, 8), this.y, rnd(-0.4, 0.4), rnd(-1.6, -0.4), i % 2 ? '#fcb050' : '#fcfcfc', 40, 1, 0));
      }
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.y - cy, r: 24 + Math.sin(this.t * 0.05) * 3, c: [252, 150, 60], a: 0.34 }); }
    draw(ctx) { // glühende Schriftzeichen auf dem Boden
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y + 6 - W.cam.y), t = this.t;
      if (x < -30 || x > View.w + 30) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.05); ctx.drawImage(FX.disc(16, [252, 130, 40], [0.5, 0.26, 0.1, 0.03]), x - 6, y - 7, 32, 12);
      ctx.globalAlpha = 0.9; let sd = this.key.charCodeAt(0) * 7 + this.key.length;
      for (let i = 0; i < 7; i++) { sd = (sd * 73 + 41) % 997; const gx = x + 1 + i * 3, h = 1 + sd % 3; ctx.fillStyle = (t + i * 9 >> 3) % 9 ? '#fca040' : '#fff0c0'; ctx.fillRect(gx, y - 3, 2, 1); if (sd & 4) ctx.fillRect(gx, y - 3 - (h > 2 ? 1 : 0), 1, 3); if (sd & 8) ctx.fillRect(gx + 1, y - 2, 1, 2); }
      ctx.restore();
    }
    drawHud(ctx) {
      if (this.k <= 0.02 || (typeof Castle !== 'undefined' && Castle.talk)) return;
      const s = '„' + tr('bot_' + this.key) + '“', lines = Game.wrapLine(s, Math.min(View.w - 40, 280)), rated = !!flags()['bot_' + this.key], foot = (rated ? '♥ ' : '↑ ') + tr('botRate', this.n + (rated ? 1 : 0));
      const w = Math.max(Font.width(foot), ...lines.map(l => Font.width(l))) + 24, h = lines.length * 10 + 19, x = Math.round(View.cx - w / 2), y = 192 - h;
      ctx.save(); ctx.globalAlpha = this.k;
      ctx.fillStyle = 'rgba(14,6,2,0.86)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#a85820'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
      lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 5 + i * 10, '#fcc070', { align: 'center', shadow: '#2c1000' }));
      Font.draw(ctx, foot, View.cx, y + h - 11, rated ? '#f88898' : '#a89078', { align: 'center' });
      ctx.restore();
    }
  }

  // ---------------- Raum betreten (castle.js settle): here(R) = ist das dieser Raum? ----------------
  function enter(here, def) {
    if (here([0, 1])) W.spawn(new Feuer());
    if (typeof Laby !== 'undefined') Laby.enter(here); // Schlafspiegel ins Traumlabyrinth (js/laby.js)
    for (const [R, x, y, key] of BOTS) if (here(R)) W.spawn(new Botschaft(x, floorAt(def.grid, x, y), key));
    const M = W.room.mini, open = M && !W.miniDone[W.stage + ':' + W.roomIdx];
    if (Rausch.on || (def.side && def.offmap)) return;
    if (W.room.arena) W.spawn(new Nebel(null, floorAt(def.grid, Math.max(2, def.w - 28), def.start.y - 2)));
    else if (open && M.x > 2 && !W.room.wrap) W.spawn(new Nebel(M.x * 16, floorAt(def.grid, M.x, Math.max(0, M.minRow || 0))));
  }
  const check = (roomOf) => BOTS.filter(([R, x, y]) => { const d = roomOf(R); return !d || floorAt(d.grid, x, y) >= d.h || SOL.includes(d.grid[y][x]); }).map(b => 'Botschaft ohne Boden: ' + b[3]);
  const keys = () => [...BOTS.map(b => 'bot_' + b[3]), ...SLEEP.map(k => 'wake_' + k), 'wakeSub', 'feuerLit', 'feuerNote', 'feuerGrow', 'botRate', 'botThanks', ...[1, 2, 3, 4, 5, 6, 7].map(n => 'dream' + n)];

  return { FIRE: { x: FX0, y: FY0 }, SLEEP, COL, FIG, isSleeper, awake, wake, tick, enter, drawHud, banner, check, keys, pic, C, Feuer, Nebel, Botschaft };
})();
