// Würze: das Schloss kämpft mit. Bekannte Räume bekommen Dinge, die man gegen Gegner und Bosse einsetzen kann (Bilder aus Blender,
// tools/blender/wuerze_bl.py → pack_wuerze.py → img/wuerze3d.png). Gesetzt mit .prop('wz', { k: … }) in levels.js und castle.js.
// – Kegeln: der letzte Peitschenhieb schleudert Gegner davon; sie reißen andere um, zerschlagen brüchige Mauern und treffen Bosse (Flug).
// – leuchter: Kronleuchter an der Kette. Kappen → er stürzt ab. Die Riesenfledermaus hängt sich daran – dann stürzt sie mit.
// – laterne: Grablaterne. Ein Hieb entzündet sie; in ihrem Licht zerfallen Untote, der Knochenriese wird brüchig.
// – lauer: Statue, die sich nur bewegt, wenn der Held wegsieht. Zwei, die zusammenstoßen, zerbrechen.
// – relief / spiegel: das Gorgonenhaupt schickt versteinernde Blicke, ein enthüllter Spiegel wirft sie zurück (auch die der Medusa).
// – glocke: Turmglocke. Ein Hieb läutet sie: Fledermäuse fallen von der Decke, alles andere hält kurz inne.
// – ventil: Dampfsäulen, die den Helden hochtragen und Gegner fortschleudern.
// – vorhang: Fenster im Thronsaal. Graut der Morgen, reißt ein Hieb den Vorhang herunter – Sonnenlicht trifft den Grafen.
// – bahn: Kegelbahn im Kolosseum mit neun mürrischen Kegelknochen.
// – leise: Bibliothek. Wer lärmt, hört „PSSST!“ und bekommt Bücher an den Kopf.
'use strict';
const Wuerze = (() => {
  const WMAP = {"fe_0":[0,0,64,124],"vo_0":[65,0,64,124],"vo_1":[130,0,64,124],"gl_0":[195,0,60,60],"gr_0":[256,0,28,10],"kk_0":[285,0,22,36],"kk_1":[308,0,22,36],"kk_2":[331,0,22,36],"kk_3":[354,0,22,36],"ku_0":[377,0,18,18],"ku_1":[396,0,18,18],"ku_2":[415,0,18,18],"ku_3":[434,0,18,18],"lat_0":[453,0,28,56],"lat_1":[482,0,28,56],"rl_0":[0,125,30,34],"rl_1":[31,125,30,34],"rl_2":[62,125,30,34],"sp_0":[93,125,36,58],"sp_1":[130,125,36,58],"st_a":[167,125,48,64],"st_b":[216,125,48,64],"st_c":[265,125,48,64],"ve_0":[314,125,30,34],"ve_1":[345,125,30,34],"ve_2":[376,125,30,34],"ve_3":[407,125,30,34]};
  const C = {}, img = new Image();
  img.onload = () => { for (const n in WMAP) { const r = WMAP[n], c = Sprites.canvas(r[2], r[3]); c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); C[n] = c; } };
  img.src = 'img/wuerze3d.png?v=' + (window.BUILD || '');
  function pic(ctx, name, x, y, flip) {
    const c = C[name]; if (!c) return false;
    x = Math.round(x); y = Math.round(y);
    if (flip) { ctx.save(); ctx.translate(x + c.width, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore(); } else ctx.drawImage(c, x, y);
    return true;
  }
  // Merkzettel: im Schloss der Spielstand, sonst nur für diese Sitzung
  const mem = {}, inCastle = () => typeof Castle !== 'undefined' && Castle.on && Castle.flags;
  const flag = (k) => (inCastle() ? Castle.flags : mem)[k];
  const setFlag = (k) => { if (inCastle()) Castle.setFlag(k); else mem[k] = true; };
  const count = (k, n = 1) => { const f = inCastle() ? Castle.flags : mem; return (f[k] = (f[k] || 0) + n); };
  const tip = (key) => { if (flag('tip_' + key) || Game.state !== 'play' || Game.noteT > 0) return; setFlag('tip_' + key); Game.note(key); };
  const near = (e, dx, dy = 90) => W.player.alive && Math.abs(W.player.cx - e.cx) < dx && Math.abs(W.player.cy - e.cy) < dy;

  // Treffer der Umgebung am Boss: Anteil seiner Energie, danach Taumel (mul: wie hart Treffer im Taumel durchkommen)
  function strike(b, frac, stun, mul) {
    if (!b || b.dead || b.dying) return false;
    b.invT = 0; b.lastHit = 0; b.vulnerable = () => true;
    const ok = b.hit(Math.max(1, b.maxHp * frac)); delete b.vulnerable;
    if (!b.dying && stun) Duell.daze(b, stun, mul);
    return ok;
  }

  // ---------------- A: Kegeln ----------------
  const FLY = new Set([...Object.keys(WUCHT), 'MedusaHead', 'Snake', 'LivingArmor']);
  const HEAVY = new Set(['Knight', 'LivingArmor', 'Panther', 'Mondkalb', 'Automat']);
  let cur = null; // laufender Hieb: wer jetzt stirbt, fliegt { face, a: Winkel, dmg, g: gemeinsamer Zähler }
  const begin = (face, a, dmg) => { cur = { face, a, dmg, g: { n: 0 } }; };
  const end = () => { cur = null; };
  function launch(e) { // aus Enemy.kill: true = der Gegner fliegt, sein Zerfall kommt am Ende des Flugs
    const d = e.lastDraw;
    if (!cur || !FLY.has(e.constructor.name) || !d || !d.s || !d.s.c || W.frame - (d.f || 0) > 3 || W.room.wrap) return false;
    let n = 0; for (const o of W.ents) if (o instanceof Flug && !o.dead) n++;
    if (n >= 6) return false;
    W.spawn(new Flug(e, cur));
    return true;
  }
  class Flug extends Ent {
    constructor(e, o) {
      const s = e.lastDraw.s;
      super(e.cx - 5, e.cy - 5, 10, 10);
      this.e = e; this.s = s; this.flip = e.lastDraw.flip; this.g = o.g; this.dmg = o.dmg; this.face = o.face || 1; this.seen = new Set([e]);
      this.r = clamp(Math.max(e.w, e.h) / 2, 9, 17); this.rot = 0; this.b = 0; this.trail = [];
      const v = HEAVY.has(e.constructor.name) ? 4.6 : 5.5, up = Math.abs(o.a) > 1.5;
      this.vx = up ? this.face * 0.8 : Math.cos(o.a) * v * this.face;
      this.vy = Math.sin(o.a) * v - (Math.abs(o.a) < 0.4 ? 1.3 : 0);
      if (this.vy > 3) this.vy = 3;
      Audio8.sfx('whoosh', this.cx);
    }
    update() {
      this.t++; this.vy += 0.16; this.rot += 0.36 * (Math.sign(this.vx) || 1);
      if (!View.lite) { this.trail.unshift([this.cx, this.cy, this.rot]); if (this.trail.length > 4) this.trail.pop(); }
      if (Phys.moveX(this, this.vx)) {
        const c = Math.floor((this.vx > 0 ? this.x + this.w + 2 : this.x - 2) / T); let broke = false;
        for (let r = Math.floor((this.cy - 10) / T); r <= Math.floor((this.cy + 10) / T); r++) { const ch = Phys.tile(c, r); if (ch === 'X' || ch === 'Y') { W.breakTile(c, r, ch); broke = true; } }
        if (!broke) return this.burst();
      }
      const r = Phys.moveY(this, this.vy);
      if (r === 1) { if (this.b++) return this.burst(); this.vy = -Math.abs(this.vy) * 0.5 - 0.7; this.vx *= 0.92; W.dust(this.cx, this.y + this.h, 4); Audio8.sfx('step', this.cx); }
      else if (r === -1) this.vy = 0.6;
      if (this.t > 46 || !this.onScreen(30)) return this.burst();
      this.hitAll();
    }
    hitAll() {
      const q = { x: this.cx - this.r, y: this.cy - this.r, w: this.r * 2, h: this.r * 2 };
      for (const e of W.ents) {
        if (e.dead || this.seen.has(e)) continue;
        if (e.kind === 'enemy') {
          if ((e.rise !== undefined && e.rise < 12) || !Phys.hitsEnt(q, e)) continue;
          this.seen.add(e);
          cur = { face: Math.sign(this.vx) || this.face, a: Math.atan2(clamp(this.vy, -2, 1), Math.max(1.5, Math.abs(this.vx))), dmg: this.dmg, g: this.g };
          let ok; try { ok = e.hit(this.dmg * 2); } finally { cur = null; }
          if (ok) bowled(this.g, e);
          this.vx *= 0.88;
        } else if (e.kind === 'boss') {
          if (!Phys.hitsEnt(q, e)) continue;
          this.seen.add(e);
          if (e.hit(this.dmg * 1.5)) { Duell.bonus(1.5); bowled(this.g, e); }
          return this.burst();
        } else if (e.kind === 'candle' && Phys.overlap(q, e)) { this.seen.add(e); if (e.knock) e.knock(this.vx); else e.hit(); }
      }
    }
    burst() {
      this.dead = true; const e = this.e, s = this.s;
      e.x = this.cx - e.w / 2; e.y = this.cy - e.h / 2; e.lastDraw = { s, x: this.cx - s.w / 2, y: this.cy - s.h / 2, flip: this.flip, f: W.frame };
      e.gore(); Audio8.sfx('kegel', this.cx);
    }
    draw(ctx) {
      const s = this.s, im = this.flip ? s.f : s.c, p = s.pad || 0;
      const at = (x, y, rot, a) => { ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(x - W.cam.x), Math.round(y - W.cam.y)); ctx.rotate(rot); ctx.drawImage(im, -Math.round(s.w / 2) - p, -Math.round(s.h / 2) - p); ctx.restore(); };
      for (let i = this.trail.length - 1; i > 0; i--) at(this.trail[i][0], this.trail[i][1], this.trail[i][2], 0.28 - i * 0.06);
      at(this.cx, this.cy, this.rot, 1);
    }
  }
  function bowled(g, e) { // ein fliegender Gegner hat getroffen
    const n = ++g.n, txt = n >= 5 ? tr('kegelAll') : n >= 3 ? tr('kegelRow') : n > 1 ? tr('kegelN') + ' ×' + n : tr('kegelN');
    Audio8.sfx('kegel', e.cx); W.hitstop = Math.max(W.hitstop, 4); W.shake = Math.max(W.shake, 4); Input.rumble(0.35, 0.55, 110); tip('kegelTip');
    W.spawn(new Shock(e.cx, e.cy, 24, '#fce0a8', 3)); W.popup(e.cx, e.y - 12 - Math.min(24, n * 4), txt, n >= 3 ? '#f8d848' : '#fce0a8'); W.addScore(100 * n);
    if (n === 3) W.spawn(new Item('heartB', e.cx, e.cy)); if (n === 5) { W.spawn(new Item('bagBig', e.cx, e.cy)); Audio8.sfx('announce'); }
    count('kegel_n');
  }

  // ---------------- B: Kronleuchter an der Kette ----------------
  class Kette extends Ent { // Trefferzone auf der ganzen Kette
    constructor(L) { super(L.ax - 7, L.ay, 14, Math.max(8, L.home - L.ay)); this.kind = 'candle'; this.L = L; }
    hit() { this.L.hit(); }
    update() { if (this.L.dead) this.dead = true; }
  }
  class Leuchter extends FallingChandelier {
    constructor(d) { super({ x: d.x, y: d.y || 0, len: d.len || 74 }); this.home = this.y; this.lesson = !!d.tip; W.spawn(new Kette(this)); }
    hit() { if (this.state !== 'hang') return; this.state = 'warn'; this.wt = 25; Audio8.sfx('crack', this.cx); W.sparks(this.ax, this.home - 12, 9); Input.rumble(0.2, 0.4, 80); }
    update() {
      const b = W.boss;
      if (this.state === 'hang') { this.t++; if (this.lesson && near(this, 92, 130)) tip('leuchterNote'); return; }
      if (this.state === 'lower') { // ein neuer Leuchter kommt an der Kette herunter
        this.t++; this.y += 1.2; if (this.t % 18 === 0) Audio8.sfx('chain', this.cx);
        if (this.y >= this.home) { this.y = this.home; this.state = 'hang'; W.dust(this.ax, this.ay + 4, 4); }
        return;
      }
      if (this.state === 'wreck' && this.wt > 360) { this.t++; this.lit = false; this.fade -= 0.025; if (this.fade <= 0) { this.state = 'lower'; this.y = this.ay - 24; this.vy = 0; this.wt = 0; this.lit = true; this.fade = 1; this.guest = null; } return; }
      const was = this.state;
      super.update();
      if (was === 'warn' && this.state === 'fall' && this.guest && !this.guest.dying && this.guest.lamp === this) this.load = this.guest;
      if (this.state === 'fall') {
        if (!this.load && b instanceof GiantBat && !b.dying && b.state !== 'sleep' && Phys.overlap(this, b)) { this.load = b; W.hitstop = Math.max(W.hitstop, 6); Audio8.sfx('bossHit', b.cx); }
        const l = this.load;
        if (l) { if (l.dying || l.dead) this.load = null; else { l.state = 'drop'; l.timer = 0; l.x = this.cx - l.w / 2; l.y = this.y + this.h - 6; } }
      }
    }
    crash(floorY) {
      super.crash(floorY);
      W.spawn(new Shock(this.cx, floorY - 8, 76, '#fcd070', 5)); W.hitstop = Math.max(W.hitstop, 5);
      const g = { n: 0 };
      for (const e of W.ents) if (e.kind === 'enemy' && !e.dead && Math.abs(e.cx - this.cx) < 48 && Math.abs(e.y + e.h - floorY) < 26 && !(e.rise !== undefined && e.rise < 12)) {
        cur = { face: Math.sign(e.cx - this.cx) || 1, a: -0.7, dmg: 2, g }; try { e.hit(8); } finally { cur = null; }
      }
      const b = this.load; this.load = null; this.guest = null;
      if (b && !b.dying) {
        b.lamp = null; b.hung = false; b.state = 'drop'; b.timer = 0; b.y = floorY - b.h; b.x = clamp(b.x, b.ax + 8, b.ax + b.aw - 8 - b.w);
        W.popup(b.cx, floorY - 44, tr('leuchterPop'), '#fcd070');
        strike(b, 0.2, 140); count('leuchter_n'); if (!flag('wz_leuchter')) setFlag('wz_leuchter');
      }
    }
    draw(ctx) {
      if (this.state !== 'lower') return super.draw(ctx);
      this.state = 'hang'; super.draw(ctx); this.state = 'lower';
    }
  }
  // Riesenfledermaus (bosses.js): sucht sich einen Leuchter, hängt daran, flattert wieder los; nach dem Absturz liegt sie am Boden
  function perch(b) {
    const list = W.ents.filter(e => e instanceof Leuchter && !e.dead && e.state === 'hang' && e.cx > b.ax + 24 && e.cx < b.ax + b.aw - 24);
    if (!list.length) return false;
    b.lamp = list[Math.floor(Math.random() * list.length)]; b.hung = false; b.state = 'perch'; b.timer = 0;
    return true;
  }
  function away(b) { if (b.lamp && b.lamp.guest === b) b.lamp.guest = null; b.lamp = null; b.hung = false; b.state = 'hover'; b.timer = 0; b.pickHover(); }
  function hang(b) {
    const L = b.lamp;
    if (!L || L.dead || L.state === 'wreck' || L.state === 'lower') return away(b);
    if (L.state === 'fall') return; // der Leuchter trägt sie mit hinab
    const tx = L.cx, ty = L.y + L.h + 13;
    if (!b.hung) { if (b.moveToward(tx, ty, 2.2)) { b.hung = true; b.timer = 0; L.guest = b; Audio8.sfx('chain', b.cx); W.dust(L.ax, L.ay + 2, 3); } else if (b.timer > 150) away(b); return; }
    b.x = tx - b.w / 2 + Math.sin(b.t * 0.06) * 2; b.y = ty - b.h / 2;
    if (b.timer === 46 || b.timer === 98) b.aimFire(b.hp <= b.maxHp / 2 ? 2 : 1, 0.24, 1.45);
    if (b.timer > 150 && L.state === 'hang') away(b);
  }
  function fallen(b) { if (b.timer > 4) { b.state = 'rise'; b.timer = 0; b.tx = clamp(b.cx + (W.player.cx < b.cx ? 60 : -60), b.ax + 30, b.ax + b.aw - 30); b.ty = 44; } }

  // ---------------- C: Grablaterne ----------------
  const UNDEAD = new Set(['Ghoul', 'Skeleton', 'IceSkeleton', 'Ghost', 'Skull']);
  const LAT_ON = 480, LAT_REST = 280, LAT_R = 84;
  function ash(e) { // zerfällt im Licht zu Asche
    const s = e.lastDraw && e.lastDraw.s, w = s ? s.w : e.w, h = s ? s.h : e.h;
    e.hp = 0; e.kill(true); Audio8.sfx('hiss', e.cx); Klang.kill(e);
    for (let i = 0; i < (View.lite ? 14 : 30); i++) W.spawn(new Particle(e.cx + rnd(-w / 2, w / 2), e.y + e.h - rnd(0, h), rnd(-0.35, 0.35), -rnd(0.2, 1.1), i % 4 ? (i % 2 ? '#8c8894' : '#5c5864') : '#fce0a8', 40 + rnd(0, 30), i % 3 ? 1 : 2, -0.012));
    W.spawn(new Shock(e.cx, e.cy, 20, '#a4e4fc', 2)); W.addScore((e.score || 100) * W.comboMul(), e.cx, e.y);
  }
  class Laterne extends Ent {
    constructor(d) { super(d.x * T - 2, ((d.y === undefined ? 10 : d.y) + 1) * T - 50, 20, 50); this.kind = 'candle'; this.on = 0; this.cool = 0; this.hitF = -99; this.zone = d.zone; this.lesson = !!d.tip; }
    get lx() { return this.cx; } get ly() { return this.y + 10; }
    hit() {
      if (W.frame - this.hitF < 12) return; this.hitF = W.frame;
      if (this.on > 0 || this.cool > 0) { Audio8.sfx('tink', this.cx); W.sparks(this.cx, this.ly, 3); return; }
      this.on = LAT_ON; Audio8.sfx('fire', this.cx); Audio8.sfx('holy', this.cx); Input.rumble(0.2, 0.3, 120);
      W.spawn(new Shock(this.cx, this.ly, LAT_R, '#a4e4fc', 4)); W.flash = Math.max(W.flash, 3);
    }
    out() { if (this.on <= 0) return; this.on = 0; this.cool = LAT_REST; Audio8.sfx('hiss', this.cx); for (let i = 0; i < 8; i++) W.spawn(new Particle(this.cx + rnd(-3, 3), this.ly, rnd(-0.2, 0.2), -rnd(0.3, 0.9), '#6c6878', 44, 2, -0.01)); }
    reaches(x, y) { return Math.hypot(x - this.lx, (y - this.ly) * 0.9) < LAT_R; }
    update() {
      this.t++;
      if (this.lesson && near(this, 110)) tip('lightNote');
      if (this.cool > 0) this.cool--;
      if (this.on <= 0) return;
      if (--this.on === 0) { this.on = 1; this.out(); return; }
      if (this.t % 6 === 0 && !View.lite) W.spawn(new Particle(this.lx + rnd(-30, 30), this.ly + rnd(-10, 40), rnd(-0.15, 0.15), -rnd(0.1, 0.4), '#c8ecfc', 40, 1, -0.004));
      for (const e of W.ents) {
        if (e.dead) continue;
        if (e.kind === 'enemy' && UNDEAD.has(e.constructor.name) && !(e.rise !== undefined && e.rise < 20) && this.reaches(e.cx, e.cy)) { ash(e); this.burnt(); }
        else if (e.kind === 'eproj' && e.type === 'bone' && this.reaches(e.cx, e.cy)) { e.dead = true; for (let i = 0; i < 6; i++) W.spawn(new Particle(e.cx, e.cy, rnd(-0.6, 0.6), -rnd(0.2, 1), i % 2 ? '#fce0a8' : '#8c8894', 26, 1, -0.01)); Audio8.sfx('flameTick', e.cx); }
        else if (e instanceof GiantSkeleton && !e.dying && e.state !== 'rise' && Math.abs(e.cx - this.lx) < LAT_R * 0.85) {
          if (!(e.lightF > W.frame)) { W.popup(e.cx, e.y - 8, tr('lightPop'), '#a4e4fc'); Audio8.sfx('crack', e.cx); }
          e.lightF = W.frame + 8; if (this.t % 5 === 0) W.spawn(new Particle(e.cx + rnd(-12, 12), e.y + rnd(0, 60), rnd(-0.3, 0.3), -rnd(0.3, 0.9), this.t % 2 ? '#fce0a8' : '#b8b4c4', 34, 1, -0.01));
        }
      }
    }
    burnt() { // acht in einem Durchgang: für heute ist hier Ruhe
      const n = (W.room.ashN = (W.room.ashN || 0) + 1);
      count('ash_n');
      if (n !== 8 || !this.zone) return;
      for (const s of W.spawners) if (s.z.type === 'ghoul' && s.z.grab) s.z = { ...s.z, max: 0 };
      W.popup(this.cx, this.y - 14, tr('lightRest'), '#f8d848'); W.addScore(300, this.cx, this.y - 26); W.spawn(new Item('heartB', this.cx, this.cy)); Audio8.sfx('rosary');
      if (!flag('wz_licht')) setFlag('wz_licht');
    }
    lightUp(L, cx, cy, flick) {
      if (this.on > 0) L.push({ x: this.lx - cx, y: this.ly + 8 - cy, r: LAT_R + 8 + flick(this.x) - (this.on < 60 && (this.on & 8) ? 22 : 0), c: [120, 176, 232], a: 0.3 });
      else L.push({ x: this.lx - cx, y: this.ly - cy, r: 16, c: [110, 130, 190], a: 0.28 });
    }
    draw(ctx) {
      const x = Math.round(this.lx - W.cam.x), y = Math.round(this.y + this.h - W.cam.y);
      if (this.on > 0) { // Lichtkreis, in dem Untote zerfallen
        const k = Math.min(1, (LAT_ON - this.on) / 12, this.on / 30) * (this.on < 60 && (this.on & 8) ? 0.5 : 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (0.1 + 0.015 * Math.sin(this.t * 0.2)) * k;
        ctx.drawImage(FX.disc(LAT_R, [130, 190, 255], [0.5, 0.36, 0.22, 0.1]), x - LAT_R, Math.round(this.ly - W.cam.y) - LAT_R);
        ctx.globalAlpha = 0.5 * k; ctx.strokeStyle = '#a4d8fc'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.lineDashOffset = -this.t * 0.3; ctx.beginPath(); ctx.arc(x, Math.round(this.ly - W.cam.y), LAT_R - 1, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
      if (!pic(ctx, this.on > 0 ? 'lat_1' : 'lat_0', x - 14, y - 55)) { ctx.fillStyle = '#3c3848'; ctx.fillRect(x - 2, y - 40, 4, 40); ctx.fillStyle = this.on > 0 ? '#c8ecfc' : '#5c5868'; ctx.fillRect(x - 6, y - 52, 12, 14); }
      if (!this.on && !this.cool && near(this, 70) && this.t % 90 < 14) { const r = this.t % 90 < 7 ? this.t % 90 : 14 - this.t % 90; ctx.fillStyle = '#d8f0fc'; ctx.fillRect(x - (r >> 1), y - 46, r | 1, 1); ctx.fillRect(x, y - 46 - (r >> 1), 1, r | 1); } // Funkeln: „schlag mich an“
    }
  }
  const smashLamps = (x, r) => { for (const e of W.ents) if (e instanceof Laterne && Math.abs(e.cx - x) < r) e.out(); }; // der Knochenriese landet daneben

  // ---------------- D: Lauerstatue ----------------
  class Lauer extends Ent {
    constructor(d) { super(d.x * T - 9, ((d.y === undefined ? 10 : d.y) + 1) * T - 52, 18, 52); this.kind = 'candle'; this.v = d.v || 1.3; this.x0 = (d.x0 || 2) * T; this.x1 = (d.x1 || W.room.w - 2) * T; this.face = d.flip ? -1 : 1; this.mv = 0; this.hitF = -99; this.fall = 0; this.spd = 0; this.woke = false; this.lesson = !!d.tip; this.said = 0; }
    hit() {
      if (W.frame - this.hitF < 14) return; this.hitF = W.frame;
      Audio8.sfx('tink', this.cx); W.sparks(this.cx, this.y + 18, 4);
      if (!this.fall) this.shove = 5 * (Math.sign(this.cx - W.player.cx) || 1); // ein Hieb rückt sie ein Stück weg
    }
    watched() { const p = W.player; return Math.sign(this.cx - p.cx) === p.face; }
    free(x) { const c0 = Math.floor(x / T), c1 = Math.floor((x + this.w - 0.01) / T), r1 = Math.floor((this.y + this.h - 1) / T); for (let r = r1 - 1; r <= r1; r++) if (Phys.solidTile(c0, r) || Phys.solidTile(c1, r)) return false; return true; }
    step(dx) { const nx = clamp(this.x + dx, this.x0, this.x1 - this.w); if (Math.abs(nx - this.x) < 0.01 || !this.free(nx)) return false; this.x = nx; return true; }
    update() {
      this.t++;
      const p = W.player;
      if (this.fall) { // in den Schacht gestürzt
        this.fall += 0.3; this.y += this.fall;
        if (this.y > W.room.h * T + 10) { this.dead = true; Audio8.sfx('boom', this.cx); W.shake = Math.max(W.shake, 6); W.popup(this.cx, W.room.h * T - 40, tr('statuePit'), '#c8c0dc'); W.addScore(500, this.cx, W.room.h * T - 54); won(); }
        return;
      }
      this.mv = Math.max(0, this.mv - 1);
      if (this.shove) { this.step(Math.sign(this.shove) * 1.2); this.shove = Math.abs(this.shove) < 1.2 ? 0 : this.shove - Math.sign(this.shove) * 1.2; }
      const dx = p.cx - this.cx, adx = Math.abs(dx);
      if (this.lesson && near(this, 120)) tip('statueNote');
      if (p.alive && p.stoneT > 0 && adx < 60 && this.said !== 1) { this.said = 1; W.popup(this.cx, this.y - 8, tr('statueKollege'), '#c8c0dc'); } else if (!(p.stoneT > 0)) this.said = 0;
      const still = !p.alive || p.stoneT > 0 || W.stopT > 0 || W.arenaOn || W.cinema > 0 || Game.state !== 'play' || !this.onScreen(24) || adx > 230 || Math.abs(p.feet - (this.y + this.h)) > 70 || p.cx < this.x0 - 24 || p.cx > this.x1 + 24 || this.watched();
      if (still) this.spd = 0;
      else if (adx > 8) {
        if (!this.woke) { this.woke = true; Audio8.sfx('creak', this.cx); }
        this.spd = Math.min(this.v, this.spd + 0.12); this.face = Math.sign(dx);
        if (this.step(this.face * this.spd)) { this.mv = 3; if (this.t % 12 === 0) { W.dust(this.cx - this.face * 8, this.y + this.h, 2); Audio8.sfx('step', this.cx); } }
      }
      if (this.mv > 0 && Phys.overlap({ x: this.x + 2, y: this.y + 8, w: this.w - 4, h: this.h - 8 }, p)) p.hurt(3, this.cx);
      const c = Math.floor(this.cx / T), r = Math.floor((this.y + this.h + 2) / T);
      if (!Phys.solidTile(c, r)) { this.fall = 0.6; Audio8.sfx('crumble', this.cx); return; }
      for (const o of W.ents) if (o !== this && o instanceof Lauer && !o.dead && !o.fall && Math.abs(o.cx - this.cx) < 20 && Math.abs(o.y - this.y) < 8 && (this.mv || o.mv || this.shove || o.shove)) { this.shatter(); o.shatter(); W.popup((this.cx + o.cx) / 2, this.y - 8, tr('statueCrash'), '#c8c0dc'); W.spawn(new Item('bagBig', this.cx, this.cy)); W.addScore(1000, this.cx, this.y - 20); won(); break; }
    }
    shatter() {
      this.dead = true; W.debris(this.cx, this.y + 20, '#b8b0d0', 16); W.debris(this.cx, this.y + 40, '#8c84a8', 12); W.dust(this.cx, this.y + this.h, 8);
      W.spawn(new Shock(this.cx, this.cy, 60, '#d8d0f0', 4)); W.shake = Math.max(W.shake, 10); W.hitstop = Math.max(W.hitstop, 5); Audio8.sfx('shatter', this.cx); Audio8.sfx('crumble', this.cx); Input.rumble(0.6, 0.5, 240);
    }
    draw(ctx) {
      const adx = Math.abs(W.player.cx - this.cx), pose = !this.woke ? 'a' : adx < 46 ? 'c' : adx < 120 ? 'b' : 'a', x = Math.round(this.cx - W.cam.x), y = Math.round(this.y + this.h - W.cam.y);
      if (this.fall) { ctx.save(); ctx.translate(x, y - 30); ctx.rotate(this.fall * 0.12 * this.face); pic(ctx, 'st_a', -24, -34, this.face < 0); ctx.restore(); return; }
      if (!pic(ctx, 'st_' + pose, x - 24, y - 64, this.face < 0)) { ctx.fillStyle = '#b8b0d0'; ctx.fillRect(x - 8, y - 52, 16, 52); }
      if (this.woke && pose !== 'a' && !this.watched()) { // die Augen glimmen nur, wenn keiner hinsieht
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(FX.disc(6, [255, 40, 30], [0.9, 0.4, 0.1]), x + this.face * (pose === 'c' ? 9 : 2) - 6, y - (pose === 'c' ? 52 : 59) - 6); ctx.restore();
      }
    }
  }
  function won() { if (!flag('wz_blinzel')) setFlag('wz_blinzel'); }

  // ---------------- E: Gorgonenrelief und Tuchspiegel ----------------
  class Relief extends Ent {
    constructor(d) { super(d.x * T - 14, d.y * T - 16, 28, 32); this.kind = 'prop'; this.gy = d.gy || 161; this.tm = 120; this.n = 0; this.broken = !!flag('wz_relief'); this.x0 = (d.x0 || 0) * T; this.x1 = this.x; this.dir = d.dir || -1; }
    update() {
      this.t++;
      if (this.broken) return;
      const p = W.player;
      if (!p.alive || W.arenaOn || p.cx < this.x0 || p.cx > this.x1 || !this.onScreen(10)) { if (this.tm > 60) this.tm = 60; return; }
      if (W.stopT > 0) return;
      this.tm--;
      if (this.tm === 40) Audio8.sfx('ready', this.cx);
      if (this.tm > 0) return;
      this.tm = 210; const high = this.n++ % 2 === 1;
      W.spawn(new GazeWave(this.cx + this.dir * 18, high ? this.gy - 21 : this.gy, this.dir, high)); Audio8.sfx('holy', this.cx);
    }
    crack() {
      if (this.broken) return; this.broken = true; if (!flag('wz_relief')) setFlag('wz_relief');
      W.debris(this.cx, this.cy, '#8c84a8', 18); W.spawn(new Shock(this.cx, this.cy, 64, '#d8f0a8', 4)); W.shake = Math.max(W.shake, 10); W.hitstop = Math.max(W.hitstop, 6);
      Audio8.sfx('shatter', this.cx); Audio8.sfx('crumble', this.cx); W.popup(this.cx, this.y - 10, tr('reliefPop'), '#d8f0a8'); W.addScore(800, this.cx, this.y - 24); W.spawn(new Item('heartB', this.cx - 24, this.cy));
    }
    lightUp(L, cx, cy) { if (!this.broken && this.tm < 40) L.push({ x: this.cx - cx, y: this.cy - cy, r: 10 + (40 - this.tm) * 0.3, c: [200, 230, 110], a: 0.1 }); }
    draw(ctx) {
      const x = this.x - 1 - W.cam.x, y = this.y - 1 - W.cam.y, hot = !this.broken && this.tm < 40;
      pic(ctx, this.broken ? 'rl_2' : hot ? 'rl_1' : 'rl_0', x, y);
      if (hot) { const k = (40 - this.tm) / 40, r = 2 + k * 2.2; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.3 * k; for (const s of [-5, 5]) ctx.drawImage(FX.disc(12, [240, 250, 110], [0.9, 0.45, 0.12]), Math.round(x + 15 + s - r), Math.round(y + 15 - r), r * 2, r * 2); ctx.restore(); }
    }
  }
  const SP_OPEN = 320;
  class Spiegel extends Ent {
    constructor(d) { super(d.x * T - 13, ((d.y === undefined ? 10 : d.y) + 1) * T - 58, 26, 58); this.kind = 'candle'; this.open = 0; this.hitF = -99; this.lesson = !!d.tip; this.cloth = 0; this.gl = 0; }
    hit() {
      if (W.frame - this.hitF < 14) return; this.hitF = W.frame;
      if (this.open > 0) { Audio8.sfx('tink', this.cx); this.open = Math.max(this.open, 120); return; }
      this.open = SP_OPEN; this.cloth = 30; Audio8.sfx('whoosh', this.cx); Audio8.sfx('glass', this.cx);
      for (let i = 0; i < 12; i++) W.spawn(new Particle(this.cx + rnd(-12, 12), this.y + rnd(0, 30), rnd(-0.8, 0.8), rnd(-1, 0.4), i % 2 ? '#a01c30' : '#d8a848', 34, 2, 0.1));
    }
    update() {
      this.t++; if (this.cloth > 0) this.cloth--; if (this.gl > 0) this.gl--;
      if (this.lesson && near(this, 130)) tip('mirrorNote');
      if (this.open > 0 && --this.open === 0) Audio8.sfx('whoosh', this.cx); // das Tuch fällt wieder darüber
    }
    lightUp(L, cx, cy) { if (this.open > 0) L.push({ x: this.cx - cx, y: this.y + 22 - cy, r: 26 + this.gl, c: [170, 210, 255], a: 0.34 }); }
    draw(ctx) {
      const x = this.cx - 18 - W.cam.x, y = this.y - W.cam.y;
      pic(ctx, this.open > 0 ? 'sp_1' : 'sp_0', x, y);
      if (this.cloth > 0 && C.sp_0) { const k = this.cloth / 30; ctx.save(); ctx.globalAlpha = k; ctx.translate(Math.round(x + 18), Math.round(y + 58)); ctx.scale(1 + (1 - k) * 0.25, k); ctx.drawImage(C.sp_0, 0, 0, 36, 50, -18, -58, 36, 58); ctx.restore(); } // das Tuch rutscht herab
      if (this.gl > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.gl / 24; ctx.drawImage(FX.disc(26, [220, 255, 160], [0.9, 0.5, 0.2, 0.05]), Math.round(x + 18 - 26), Math.round(y + 24 - 26)); ctx.restore(); }
      else if (this.open > 0 && this.open < 70 && (this.open & 8)) { ctx.globalAlpha = 0.4; pic(ctx, 'sp_0', x, y); ctx.globalAlpha = 1; } // gleich fällt das Tuch
    }
  }
  // Aus GazeWave.update: Spiegel werfen den Blick zurück; ein zurückgeworfener trifft Relief, Medusa und Gegner. true: der Blick ist verbraucht
  function gaze(g) {
    for (const e of W.ents) {
      if (e.dead) continue;
      if (e instanceof Spiegel && e.open > 0 && g.lastM !== e && Math.abs(g.cx - e.cx) < 6 && Phys.overlap(g, e)) {
        g.lastM = e; g.dir *= -1; g.vx *= -1.25; g.mirrored = true; e.gl = 24; e.open = Math.max(e.open, 90);
        W.spawn(new Shock(e.cx, g.cy, 34, '#d8fca8', 3)); W.popup(e.cx, e.y - 8, tr('mirrorPop'), '#d8f0a8'); Audio8.sfx('glass', e.cx); Audio8.sfx('tink', e.cx); W.hitstop = Math.max(W.hitstop, 4);
      }
    }
    if (!g.mirrored) return false;
    for (const e of W.ents) {
      if (e.dead) continue;
      if (e instanceof Relief && !e.broken && Phys.overlap(g, e)) { e.crack(); g.dead = true; return true; }
      if (e.kind === 'boss' && e instanceof Medusa && !e.dying && e.state !== 'rise' && Phys.overlap(g, e.hurtBox())) {
        g.dead = true; e.stoneC = null; e.petrified = true;
        strike(e, 0.06, 170, 1.8); if (!e.dying) { W.popup(e.cx, e.y - 22, tr('mirrorStone'), '#d8f0a8'); Audio8.sfx('stone', e.cx); W.flash = Math.max(W.flash, 6); }
        count('spiegel_n'); if (!flag('wz_spiegel')) setFlag('wz_spiegel');
        return true;
      }
      if (e.kind === 'enemy' && !(e.rise !== undefined && e.rise < 12) && !(g.did || (g.did = new Set())).has(e) && Phys.hitsEnt(g, e)) { g.did.add(e); Audio8.sfx('stone', e.cx); if (e.hp > 2) { e.stunT = 150; e.flashT = 8; } else { e.hit(3); } }
    }
    return false;
  }
  // Versteinerte Medusa: ein Standbild von ihr, einmal entsättigt (danach nur noch ein Bild je Durchgang)
  function drawStone(ctx, b) {
    const Wc = 240, Hc = 160;
    if (!b.stoneC) {
      const c = Sprites.canvas(Wc, Hc), o = c.getContext('2d', { willReadFrequently: true }), cx0 = W.cam.x, cy0 = W.cam.y, fl = b.flashT;
      W.cam.x = Math.round(b.cx) - Wc / 2; W.cam.y = Math.round(b.y) - 48; b.petrified = false; b.flashT = 0;
      try { b.draw(o); } finally { W.cam.x = cx0; W.cam.y = cy0; b.petrified = true; b.flashT = fl; }
      const im = o.getImageData(0, 0, Wc, Hc), d = im.data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const v = Math.min(255, (d[i] * 0.34 + d[i + 1] * 0.46 + d[i + 2] * 0.2) * 1.1 + 14); d[i] = v * 0.96; d[i + 1] = v * 0.96; d[i + 2] = Math.min(255, v * 1.06); }
      o.putImageData(im, 0, 0); b.stoneC = c;
      b.lastDraw = { s: { c, f: c, w: Wc, h: Hc, pad: 0 }, x: Math.round(b.cx) - Wc / 2, y: Math.round(b.y) - 48, flip: false, f: W.frame };
    }
    const j = b.flashT > 0 ? (W.frame & 2 ? 1 : -1) : 0;
    ctx.drawImage(b.stoneC, Math.round(b.cx) - Wc / 2 - Math.round(W.cam.x) + j, Math.round(b.y) - 48 - Math.round(W.cam.y));
  }

  // ---------------- F: Turmglocke ----------------
  class Glocke extends Ent {
    constructor(d) { super(d.x * T - 22, d.y + 16, 44, 46); this.kind = 'candle'; this.ty = d.y; this.cool = 0; this.a = 0; this.sw = 0; this.hitF = -99; this.bc = W.bellCd; this.lesson = !!d.tip; }
    hit() {
      if (W.frame - this.hitF < 14) return; this.hitF = W.frame; this.sw = 0.5; this.st = this.t; this.dir = Math.sign(this.cx - W.player.cx) || 1;
      if (this.cool > 0) { Audio8.sfx('tink', this.cx); return; }
      this.cool = 560; W.tollBell(); this.bc = W.bellCd;
      W.stopT = Math.max(W.stopT, 160); W.flash = Math.max(W.flash, 4); W.hitstop = Math.max(W.hitstop, 5);
      for (const r of [70, 140, 220]) W.spawn(new Shock(this.cx, this.cy, r, '#fce0a8', 5));
      const g = { n: 0 };
      for (const e of W.ents) if (e.kind === 'enemy' && !e.dead && (e instanceof Bat || e.constructor.name === 'Skull' || e.constructor.name === 'Raven')) { cur = { face: Math.sign(e.cx - this.cx) || 1, a: 0.6, dmg: 1, g }; e.hp = 0; try { e.kill(); } finally { cur = null; } }
    }
    update() {
      this.t++;
      if (this.cool > 0) this.cool--;
      if (this.lesson && near(this, 100, 120)) tip('bellNote');
      if (W.bellCd > (this.bc || 0) + 60) { this.sw = Math.max(this.sw, 0.34); this.st = this.t; } // der Turm läutet von selbst
      this.bc = W.bellCd;
      if (this.sw > 0.004) { this.a = Math.sin((this.t - (this.st || 0)) * 0.1) * this.sw * (this.dir || 1); this.sw *= 0.992; } else this.a *= 0.9;
    }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.ty - W.cam.y);
      ctx.fillStyle = '#2c2430'; ctx.fillRect(x - 34, y - 3, 68, 8); ctx.fillStyle = '#5c4838'; ctx.fillRect(x - 34, y - 3, 68, 2); ctx.fillStyle = '#1a141c'; ctx.fillRect(x - 34, y + 4, 68, 1); // Balken
      for (let yy = y - 4; yy > -4; yy -= 4) { ctx.fillStyle = (yy >> 2) % 2 ? '#3c3c48' : '#8c8898'; ctx.fillRect(x - 28, yy, 2, 3); ctx.fillRect(x + 26, yy, 2, 3); } // Ketten zur Decke
      ctx.save(); ctx.translate(x, y + 4); ctx.rotate(this.a); if (!pic(ctx, 'gl_0', -30, -2)) { ctx.fillStyle = '#c89020'; ctx.fillRect(-16, 10, 32, 40); } ctx.restore();
      if (!this.cool && near(this, 90, 140) && this.t % 100 < 14) { const r = this.t % 100 < 7 ? this.t % 100 : 14 - this.t % 100; ctx.fillStyle = '#fff4d0'; ctx.fillRect(x - 8 - (r >> 1), y + 28, r | 1, 1); ctx.fillRect(x - 8, y + 28 - (r >> 1), 1, r | 1); }
    }
  }

  // ---------------- G: Dampfventil ----------------
  const ST_ON = 280;
  class Ventil extends Ent { // d.jets: [[x-Mitte in Kacheln, Bodenreihe, Höhe in Pixeln], …]
    constructor(d) { super(d.x * T - 13, d.y * T - 13, 26, 26); this.kind = 'candle'; this.on = 0; this.rot = 0; this.hitF = -99; this.lesson = !!d.tip; this.jets = d.jets.map(j => ({ x: j[0] * T, fy: j[1] * T, h: j[2] })); this.hot = new Map(); }
    hit() {
      if (W.frame - this.hitF < 14) return; this.hitF = W.frame;
      Audio8.sfx('clank', this.cx); W.sparks(this.cx, this.cy, 5); this.spin = 24;
      if (this.on > 40) return;
      this.on = ST_ON; this.hot.clear(); Audio8.sfx('steam', this.cx); Audio8.sfx('hiss', this.cx); Input.rumble(0.3, 0.2, 200);
    }
    update() {
      this.t++; if (this.spin > 0) { this.spin--; this.rot += 0.5; } else if (this.on > 0) this.rot += 0.04;
      if (this.lesson && near(this, 90)) tip('steamNote');
      if (this.on <= 0) return;
      this.on--; if (this.on % 40 === 20) Audio8.sfx('hiss', this.jets[0].x);
      const k = Math.min(1, (ST_ON - this.on) / 16, this.on / 24), p = W.player;
      for (const j of this.jets) {
        const h = j.h * k, box = { x: j.x - 13, y: j.fy - h, w: 26, h };
        if (p.alive && p.state === 'normal' && Phys.overlap(box, p)) { // trägt hoch und hält oben
          const top = j.fy - j.h + 10, want = p.feet > top + 30 ? -4.4 : p.feet > top + 8 ? -1.6 : -0.2 + Math.sin(this.t * 0.2) * 0.5;
          if (p.vy > want) p.vy = Math.max(want, p.vy - 1.1);
          p.onGround = false; p.canDouble = true; p.canAirDash = true; p.jumping = false; p.coyote = 0;
        }
        for (const e of W.ents) {
          if (e.dead || (e.kind !== 'enemy' && e.kind !== 'item') || !Phys.overlap(box, e)) continue;
          if (e.kind === 'item') { if (e.y > j.fy - j.h + 12) { e.vy = -2; e.landed = false; e.y -= 1.6; } continue; }
          const last = this.hot.get(e) || -99; if (this.t - last < 28) continue; this.hot.set(e, this.t);
          cur = { face: Math.sign(e.cx - p.cx) || 1, a: -1.2, dmg: 2, g: { n: 0 } }; try { e.hit(3); } finally { cur = null; }
        }
        for (let i = 0; i < (View.lite ? 1 : 3); i++) W.spawn(new Particle(j.x + rnd(-9, 9), j.fy - rnd(0, h * 0.5), rnd(-0.4, 0.4), -rnd(2.5, 5) * Math.min(1, j.h / 120), i % 2 ? '#e8ecf4' : '#b8c4d8', 26, i % 2 ? 2 : 3, -0.01));
      }
    }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.cy - W.cam.y);
      for (const j of this.jets) { // Gitter im Boden, darüber die Säule
        const gx = Math.round(j.x - W.cam.x), gy = Math.round(j.fy - W.cam.y);
        if (gx < -60 || gx > View.w + 60) continue;
        if (!pic(ctx, 'gr_0', gx - 14, gy - 3)) { ctx.fillStyle = '#3c3448'; ctx.fillRect(gx - 13, gy - 1, 26, 3); }
        if (this.on > 0) {
          const k = Math.min(1, (ST_ON - this.on) / 16, this.on / 24), h = j.h * k, g = ctx.createLinearGradient(0, gy - h, 0, gy);
          g.addColorStop(0, 'rgba(220,230,245,0)'); g.addColorStop(0.35, 'rgba(220,230,245,0.2)'); g.addColorStop(1, 'rgba(232,240,252,0.3)');
          ctx.fillStyle = g;
          for (let i = 0; i < 3; i++) { const w = 11 + i * 5, o = Math.round(Math.sin(this.t * 0.17 + i * 2.1) * 2); ctx.globalAlpha = 0.55 - i * 0.13; ctx.fillRect(gx - w + o, gy - h, w * 2, h); }
          ctx.globalAlpha = 1;
        } else if (this.t % 70 < 22) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#d8e0ec'; ctx.fillRect(gx - 4 + (this.t % 5), gy - 6 - (this.t % 70) * 0.4, 5, 5); ctx.globalAlpha = 1; } // ein Wölkchen verrät das Gitter
      }
      if (!pic(ctx, 've_' + (Math.floor(this.rot * 2) % 4), x - 15, y - 13)) { ctx.fillStyle = '#c82020'; ctx.fillRect(x - 10, y - 10, 20, 20); }
    }
  }

  // ---------------- H: Vorhänge im Thronsaal ----------------
  class Vorhang extends Ent {
    constructor(d) { super(d.x * T - 25, d.y * T, 50, 112); this.kind = 'candle'; this.torn = false; this.dawn = 0; this.lean = d.lean || -1; this.hitF = -99; this.fallT = 0; this.burnF = -999; this.len = 0; }
    get px() { return this.cx + this.lean * 44; } // Mitte des Lichtflecks am Boden
    hit() {
      if (this.torn || W.frame - this.hitF < 14) return; this.hitF = W.frame;
      if (this.dawn < 30) { Audio8.sfx('step_soft', this.cx); this.shake = 14; return; } // noch Nacht: der Stoff wogt nur
      this.torn = true; this.fallT = 40; this.kind = 'prop'; Audio8.sfx('rip', this.cx); Audio8.sfx('holy', this.cx); W.flash = Math.max(W.flash, 8); W.shake = Math.max(W.shake, 6); Input.rumble(0.4, 0.5, 240);
      for (let i = 0; i < 26; i++) W.spawn(new Particle(this.cx + rnd(-26, 26), this.y + rnd(0, 100), rnd(-1.2, 1.2), rnd(-0.8, 0.8), i % 3 ? '#a01c30' : '#f8d060', 50, i % 2 ? 2 : 3, 0.07));
    }
    update() {
      this.t++; if (this.shake > 0) this.shake--; if (this.fallT > 0) this.fallT--;
      const b = W.boss, count_ = b instanceof Count ? b : null;
      if (count_ && !count_.dying && count_.hp <= count_.maxHp / 2) {
        if (!this.dawn && !W.room.dawn) { W.room.dawn = true; Game.shout('dawnShout'); Audio8.sfx('bell'); tip('dawnNote'); }
        this.dawn++;
      }
      if (!this.torn) return;
      this.len = Math.min(1, this.len + 0.06);
      if (this.t % 4 === 0 && !View.lite) { const q = Math.random(); W.spawn(new Particle(this.cx + this.lean * 44 * q + rnd(-20, 20), this.y + 20 + q * 120, rnd(-0.1, 0.1), rnd(-0.15, 0.1), '#fff0b8', 50, 1, 0)); }
      for (const e of W.ents) if (e.kind === 'enemy' && !e.dead && (e instanceof Bat || UNDEAD.has(e.constructor.name)) && this.lit(e.cx, e.cy)) { ash(e); } else if (e.kind === 'eproj' && !e.dead && e.type === 'fire' && this.lit(e.cx, e.cy)) { e.dead = true; W.spawn(new Spark(e.cx, e.cy)); }
      if (count_ && !count_.dying && (count_.state === 'closed' || count_.state === 'open') && W.frame - this.burnF > 420 && this.len >= 1 && this.lit(count_.cx, count_.y + 30)) {
        this.burnF = W.frame; count_.state = 'open'; count_.timer = 0; W.popup(count_.cx, count_.y - 14, tr('dawnPop'), '#fce070');
        for (let i = 0; i < 24; i++) W.spawn(new Particle(count_.cx + rnd(-16, 16), count_.y + rnd(0, 70), rnd(-0.6, 0.6), -rnd(0.4, 1.8), i % 2 ? '#f8d060' : '#fc7c20', 44, 2, -0.01));
        Audio8.sfx('roar', count_.cx); Audio8.sfx('hiss', count_.cx); strike(count_, 0.1, 120, 1.4);
        count('morgen_n'); if (!flag('wz_morgen')) setFlag('wz_morgen');
      }
    }
    lit(x, y) { const q = clamp((y - this.y - 20) / (176 - this.y - 20), 0, 1); return this.torn && this.len >= 0.6 && Math.abs(x - (this.cx + this.lean * 44 * q)) < 26; }
    lightUp(L, cx, cy) {
      if (this.torn) { L.push({ x: this.cx - cx, y: this.y + 50 - cy, r: 84, c: [255, 210, 130], a: 0.4 * this.len }); L.push({ x: this.px - cx, y: 160 - cy, r: 64, c: [255, 200, 110], a: 0.36 * this.len }); }
      else if (this.dawn > 0) L.push({ x: this.cx - cx, y: this.y + 60 - cy, r: 56, c: [255, 190, 90], a: 0.3 * Math.min(1, this.dawn / 60) });
    }
    drawBack(ctx) { // Fenster mit Himmel dahinter, davor der Vorhang (hinter allen Figuren)
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y - 8 - W.cam.y);
      if (x < -50 || x > View.w + 50) return;
      const k = Math.min(1, this.dawn / 240), g = ctx.createLinearGradient(0, y, 0, y + 120), mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',');
      g.addColorStop(0, `rgb(${mix([14, 12, 40], [58, 70, 132])})`); g.addColorStop(0.55, `rgb(${mix([30, 24, 66], [196, 104, 76])})`); g.addColorStop(1, `rgb(${mix([46, 30, 80], [226, 168, 88])})`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 22, y + 122); ctx.lineTo(x - 22, y + 34); ctx.quadraticCurveTo(x - 20, y + 12, x, y + 4); ctx.quadraticCurveTo(x + 20, y + 12, x + 22, y + 34); ctx.lineTo(x + 22, y + 122); ctx.fill();
      pic(ctx, 'fe_0', x - 32, y);
      if (this.torn) pic(ctx, 'vo_1', x - 32, y);
      const c = C.vo_0; if (!c) return;
      if (!this.torn) {
        for (let i = 0; i < 31; i++) { const o = Math.round(Math.sin(this.t * 0.04 + i * 0.35) * 0.7 + (this.shake > 0 ? Math.sin(this.shake * 1.1 + i * 0.5) * 2 : 0)); ctx.drawImage(c, 0, i * 4, 64, 4, x - 32 + o, y + i * 4, 64, 4); } // der Stoff wogt
        if (this.dawn > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.75, this.dawn / 90) * (0.75 + 0.25 * Math.sin(this.t * 0.12)); ctx.fillStyle = '#ffd070'; ctx.fillRect(x - 28, y + 10, 2, 108); ctx.fillRect(x + 26, y + 10, 2, 108); ctx.fillRect(x - 1, y + 14, 2, 102); ctx.fillStyle = '#ffe8a8'; ctx.fillRect(x - 24, y + 117, 48, 2); ctx.restore(); } // goldener Saum
      } else if (this.fallT > 0) { const q = 1 - this.fallT / 40; ctx.save(); ctx.globalAlpha = 1 - q * q; ctx.translate(x, y + q * q * 70); ctx.rotate(q * 0.3 * this.lean); ctx.scale(1, 1 - q * 0.45); ctx.drawImage(c, -32, 0); ctx.restore(); }
    }
    drawLit(ctx) { // Sonnenbahn: nach dem Licht, damit sie wirklich strahlt
      if (!this.torn && this.dawn > 30) { // durch den Stoff schimmert es schon: hierhin wird die Sonne scheinen
        const gx = Math.round(this.px - W.cam.x), gy = Math.round(176 - W.cam.y);
        if (gx > -60 && gx < View.w + 60) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.34, this.dawn / 300) * (0.8 + 0.2 * Math.sin(this.t * 0.1)); ctx.drawImage(FX.disc(32, [255, 206, 110], [0.7, 0.4, 0.18, 0.04]), gx - 30, gy - 6, 60, 11); ctx.restore(); }
      }
      if (!this.torn || this.len <= 0) return;
      const x = Math.round(this.cx - W.cam.x), y0 = Math.round(this.y + 6 - W.cam.y), y1 = Math.round(176 - W.cam.y), yb = y0 + (y1 - y0) * this.len, dx = this.lean * 44 * this.len;
      if (x < -120 || x > View.w + 120) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(255,206,110,0.2)'); g.addColorStop(0.5, 'rgba(255,196,96,0.2)'); g.addColorStop(1, 'rgba(255,176,80,0.1)');
      ctx.fillStyle = g; ctx.globalAlpha = 0.8 + 0.08 * Math.sin(this.t * 0.05);
      for (const [o, w] of [[-16, 13], [0, 13], [16, 13]]) { ctx.beginPath(); ctx.moveTo(x + o - w / 2, y0); ctx.lineTo(x + o + w / 2, y0); ctx.lineTo(x + o * 1.25 + w * 0.7 + dx, yb); ctx.lineTo(x + o * 1.25 - w * 0.7 + dx, yb); ctx.fill(); }
      if (this.len >= 1) { ctx.globalAlpha = 0.5; ctx.drawImage(FX.disc(32, [255, 214, 130], [0.7, 0.4, 0.18, 0.04]), x + dx - 34, y1 - 8, 68, 14); }
      ctx.restore();
    }
    draw() {}
  }
  const sunAt = (x) => W.ents.some(e => e instanceof Vorhang && e.torn && Math.abs(x - e.px) < 40); // der Graf meidet die Sonnenflecken

  // ---------------- I: Kegelbahn ----------------
  class KugelZone extends Ent { // Trefferzone der Kugel: reicht bis auf Peitschenhöhe
    constructor(k) { super(k.x - 3, k.y - 18, 24, 36); this.kind = 'candle'; this.k = k; }
    hit() { this.k.hit(); } knock(v) { this.k.knock(v); }
    update() { const k = this.k; this.x = k.x - 3; this.y = k.y - 18; }
    draw() {}
  }
  class Kugel extends Ent {
    constructor(lane) { super(lane.bx - 9, lane.fy - 18, 18, 18); this.kind = 'prop'; W.spawn(new KugelZone(this)); this.lane = lane; this.hitF = -99; this.roll = 0; this.gone = 0; this.did = new Set(); }
    hit() {
      if (this.gone || W.frame - this.hitF < 12) return; this.hitF = W.frame;
      const pl = W.player, run = pl.runK > 0.6 || pl.dashT > 0; // mit Anlauf rollt sie schneller
      this.vx = clamp(this.vx + (pl.face || 1) * (run ? 3.1 : 2.1), -5.2, 5.2); this.vy = -0.8; this.did.clear();
      Audio8.sfx('kegel', this.cx); W.dust(this.cx, this.y + this.h, 3); Input.rumble(0.25, 0.35, 90);
    }
    knock(v) { this.hitF = W.frame; this.vx = clamp(this.vx + v * 0.6, -5.2, 5.2); Audio8.sfx('kegel', this.cx); }
    home() { const l = this.lane; this.x = l.bx - 9; this.y = l.fy - 46; this.vx = 0; this.vy = 0; this.gone = 0; this.did.clear(); }
    update() {
      this.t++;
      if (this.gone) { if (--this.gone === 0) this.home(); return; }
      this.vy = Math.min(this.vy + GRAV, MAXFALL);
      if (Phys.moveX(this, this.vx)) { this.vx *= -0.45; if (Math.abs(this.vx) > 0.4) Audio8.sfx('wall', this.cx); }
      const r = Phys.moveY(this, this.vy); if (r === 1) { if (this.vy > 2) { Audio8.sfx('kegel', this.cx); W.dust(this.cx, this.y + this.h, 4); } this.vy = 0; this.vx *= 0.988; if (Math.abs(this.vx) < 0.06) this.vx = 0; }
      this.roll += this.vx / 9;
      if (Math.abs(this.vx) > 1 && this.t % 14 === 0) Audio8.sfx('rollen', this.cx);
      if (this.y > W.room.h * T + 20) { this.gone = 90; this.vx = 0; W.popup(this.cx, W.room.h * T - 46, tr('kegelRinne'), '#a4a4c8'); Audio8.sfx('splash', this.cx); this.lane.settle(); return; }
      if (Math.abs(this.vx) > 0.6) for (const e of W.ents) {
        if (e.dead || this.did.has(e)) continue;
        if (e instanceof Kegel) { if (e.st === 'up' && Phys.overlap(this, e)) { this.did.add(e); e.knock(this.vx); this.vx *= 0.82; } }
        else if (e.kind === 'enemy' && Math.abs(this.vx) > 1.6 && !(e.rise !== undefined && e.rise < 12) && Phys.hitsEnt(this, e)) { this.did.add(e); cur = { face: Math.sign(this.vx), a: -0.3, dmg: 2, g: { n: 0 } }; try { e.hit(3); } finally { cur = null; } Audio8.sfx('kegel', e.cx); this.vx *= 0.9; }
      }
      if (!this.vx && Math.abs(this.cx - this.lane.bx) > 40 && !this.onScreen(40)) this.home(); // liegt irgendwo herum: kommt zurück, wenn keiner hinsieht
    }
    draw(ctx) {
      if (this.gone) return;
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), n = ((Math.floor(this.roll / (Math.PI / 2) * 1) % 4) + 4) % 4;
      ctx.save(); ctx.translate(x + 9, y + 9); ctx.rotate(this.roll % (Math.PI / 2)); if (!pic(ctx, 'ku_' + n, -9, -9)) { ctx.fillStyle = '#5c5864'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); } ctx.restore();
      if (!this.vx && near(this, 60) && this.t % 80 < 14) { const r = this.t % 80 < 7 ? this.t % 80 : 14 - this.t % 80; ctx.fillStyle = '#fff4d0'; ctx.fillRect(x + 5 - (r >> 1), y + 5, r | 1, 1); ctx.fillRect(x + 5, y + 5 - (r >> 1), 1, r | 1); }
    }
  }
  class Kegel extends Ent {
    constructor(lane, i) {
      const back = i % 2; super(lane.px + i * 13 - 6, lane.fy - 34, 12, 34); this.kind = 'candle'; this.lane = lane; this.i = i; this.back = back; this.hx = this.x; this.hy = this.y; this.st = 'up'; this.hitF = -99; this.rot = 0;
    }
    hit() { // mit der Peitsche? Foul!
      if (this.st !== 'up' || W.frame - this.hitF < 40) return; this.hitF = W.frame; this.wob = 24; Audio8.sfx('tink', this.cx);
      if (W.frame - (this.lane.foulF || -999) > 50) { this.lane.foulF = W.frame; W.popup(this.cx, this.y - 6, tr('kegelFoul'), '#fc9c7c'); }
    }
    knock(v) {
      if (this.st !== 'up') return;
      this.st = 'fly'; this.vx = v * rnd(0.55, 1.05); this.vy = -rnd(1.6, 3.4); this.rv = rnd(0.1, 0.3) * Math.sign(v || 1); this.ft = 0;
      Audio8.sfx('kegel', this.cx); W.spawn(new Spark(this.cx, this.cy)); this.lane.down();
    }
    update() {
      this.t++; if (this.wob > 0) this.wob--;
      if (this.st === 'fly') {
        this.ft++; this.vy += 0.16; this.x += this.vx; this.y += this.vy; this.rot += this.rv;
        if (this.y > this.hy + 14) { this.y = this.hy + 14; this.vy *= -0.4; this.vx *= 0.6; this.rv *= 0.5; if (Math.abs(this.vy) < 0.6) { this.st = 'lie'; this.rot = Math.PI / 2 * (this.vx < 0 ? -1 : 1); } }
        if (this.ft < 26) for (const o of W.ents) if (o instanceof Kegel && o.st === 'up' && Math.abs(o.cx - this.cx) < 13 && Math.abs(o.cy - this.cy) < 20 && Math.abs(this.vx) > 0.8 && Math.random() < 0.02) o.knock(this.vx * 0.7);
      } else if (this.st === 'rise') { this.ft--; this.x += (this.hx - this.x) * 0.14; this.y += (this.hy - this.y) * 0.14; this.rot *= 0.86; if (this.ft <= 0) { this.st = 'up'; this.x = this.hx; this.y = this.hy; this.rot = 0; } }
    }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(this.y + 34 - W.cam.y) - (this.back ? 3 : 0);
      if (x < -40 || x > View.w + 40) return;
      const ball = this.lane.ball, scare = this.st === 'up' && ball && !ball.gone && Math.abs(ball.vx) > 0.6 && Math.abs(ball.cx - this.cx) < 120 && Math.sign(this.cx - ball.cx) === Math.sign(ball.vx);
      const n = this.st === 'fly' ? 'kk_3' : scare || this.wob > 0 ? 'kk_2' : 'kk_' + ((this.t + this.i * 31) % 190 < 8 ? 1 : 0);
      ctx.save(); ctx.translate(x, y - 17); ctx.rotate(this.rot + (this.wob > 0 ? Math.sin(this.wob * 0.9) * 0.16 : scare ? Math.sin(this.t * 0.8 + this.i) * 0.04 : 0));
      if (this.back && this.st === 'up') ctx.globalAlpha = 0.82;
      if (!pic(ctx, n, -11, -19)) { ctx.fillStyle = '#e8e0c8'; ctx.fillRect(-5, -17, 10, 34); }
      ctx.restore();
    }
  }
  class Bahn extends Ent { // Schild und Spielleitung
    constructor(d) {
      super(d.x * T, (d.y || 4) * T, 96, 30); this.kind = 'prop'; this.fy = (d.row || 11) * T; this.bx = d.ball * T; this.px = d.pins * T; this.n = 0; this.wait = 0; this.said = 0;
      this.ball = W.spawn(new Kugel(this)); this.pins = []; for (let i = 0; i < 9; i++) this.pins.push(W.spawn(new Kegel(this, i)));
    }
    down() { this.n++; this.wait = 100; }
    lightUp(L, cx, cy, flick) {
      L.push({ x: this.x + 52 - cx, y: this.y + 8 - cy, r: 60 + flick(this.x), c: [255, 206, 130], a: 0.3 });
      L.push({ x: this.px + 52 - cx, y: this.fy - 44 - cy, r: 70, c: [210, 176, 130], a: 0.12 });
      if (this.ball && !this.ball.gone) L.push({ x: this.ball.cx - cx, y: this.ball.cy - cy, r: 24, c: [190, 184, 230], a: 0.14 });
    }
    settle() { if (this.n && this.wait > 20) this.wait = 20; }
    update() {
      this.t++;
      if (Math.abs(W.player.cx - this.bx) < 90 && Math.abs(W.player.feet - this.fy) < 40) tip('kegelNote');
      if (this.back > 0 && --this.back === 0) { this.pins.forEach((k, i) => { if (k.st !== 'up') { k.st = 'rise'; k.ft = 26 + i * 2; } }); const k = this.pins[Math.floor(Math.random() * 9)]; W.popup(k.cx, this.fy - 46, tr('kegelMurr' + (this.said++ % 4)), '#e8e0c8'); Audio8.sfx('creak', k.cx); this.n = 0; }
      if (this.wait > 0 && --this.wait === 0) {
        const n = this.n, cx = this.px + 52, cy = this.fy - 64;
        if (n >= 9) { // alle neune
          const first = !flag('wz_neune'); if (first) setFlag('wz_neune');
          Game.shout('kegelAll'); W.addScore(first ? 2000 : 200, cx, cy - 12); W.shake = Math.max(W.shake, 10); W.flash = Math.max(W.flash, 6); Audio8.sfx('cert'); Input.rumble(0.7, 0.6, 400);
          for (let i = 0; i < 40; i++) W.spawn(new Particle(cx + rnd(-60, 60), cy - rnd(0, 40), rnd(-1.5, 1.5), rnd(-3, -0.5), ['#f8d848', '#fc5c5c', '#58c8fc', '#78e878'][i % 4], 80, 2, 0.06));
          if (!first) W.spawn(new Item('heartB', cx, cy));
        } else { W.popup(cx, cy, tr('kegelVon', n), n >= 7 ? '#f8d848' : '#e8e0c8'); W.addScore(n * 10); Audio8.sfx(n >= 7 ? 'money' : 'select'); }
        this.back = 200;
      }
    }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y);
      if (x < -130 || x > View.w + 30) return;
      const a = tr('kegelSchild0'), b = tr('kegelSchild1'), w = Math.max(Font.width(a), Font.width(b)) + 18;
      ctx.fillStyle = '#1c1018'; for (const o of [10, w - 12]) for (let yy = y - 2; yy > y - 40 && yy > 0; yy -= 4) { ctx.fillStyle = (yy >> 2) % 2 ? '#3c3c48' : '#8c8898'; ctx.fillRect(x + o, yy, 2, 3); }
      ctx.fillStyle = '#1c0e08'; ctx.fillRect(x - 1, y - 1, w + 2, 28); ctx.fillStyle = '#6c4020'; ctx.fillRect(x, y, w, 26); ctx.fillStyle = '#8c5830'; ctx.fillRect(x, y, w, 2); ctx.fillStyle = '#4c2c14'; ctx.fillRect(x, y + 24, w, 2); ctx.fillRect(x, y + 12, w, 1);
      for (const [ox, oy] of [[3, 4], [w - 5, 4], [3, 20], [w - 5, 20]]) { ctx.fillStyle = '#c8a050'; ctx.fillRect(x + ox, y + oy, 2, 2); }
      Font.draw(ctx, a, x + Math.round(w / 2), y + 3, '#f8d878', { align: 'center', shadow: '#1c0e08' }); Font.draw(ctx, b, x + Math.round(w / 2), y + 15, '#f0e0b8', { align: 'center', shadow: '#1c0e08' });
      for (let i = 0; i < 7; i++) { const on = (Math.floor(this.t / 22) + i) % 3 !== 0, lx = x + 6 + Math.round(i * (w - 14) / 6); ctx.fillStyle = '#2c1c10'; ctx.fillRect(lx - 1, y - 4, 4, 4); ctx.fillStyle = on ? '#fff0b0' : '#a86c28'; ctx.fillRect(lx, y - 4, 2, 3); } // Lämpchen laufen um
      const gx = Math.round(this.px - 8 - W.cam.x), gy = Math.round(this.fy - W.cam.y); ctx.fillStyle = 'rgba(90,56,28,0.55)'; ctx.fillRect(gx, gy, 124, 3); ctx.fillStyle = 'rgba(216,168,96,0.4)'; ctx.fillRect(gx, gy, 124, 1); // Standbrett der Kegel
    }
  }

  // ---------------- J: Ruhe in der Bibliothek ----------------
  class Leise extends Ent {
    constructor() { super(0, 0, 0, 0); this.kind = 'fx'; this.noise = 0; this.hush = 0; this.low = false; this.loud = 0; this.won = !!flag('wz_leise'); this.pa = 0; this.pv = 0; this.show = 0; }
    update() {
      this.t++; const p = W.player;
      if (!p.alive || Game.state !== 'play') return;
      let n = 0;
      if (p.atkT > 0 && (!this.pa || p.atkT < this.pa)) n += p.atkSub ? 9 : 8;                          // Hieb, Wurf
      if (p.onGround && this.pv > 2.6) n += Math.min(9, this.pv * 2);       // hartes Aufkommen
      if (p.dashT > 0 && p.dashT >= (this.pd || 0)) n += 5;                 // Dash
      if (p.runK > 0.6 && p.onGround) n += 0.22;                            // Laufschritt
      this.pa = p.atkT; this.pv = p.onGround ? 0 : p.vy; this.pd = p.dashT > 0 ? p.dashT + 1 : 0;
      this.noise = Math.max(0, this.noise + n - 0.075); if (n) this.show = 120; else if (this.show > 0) this.show--;
      if (this.hush > 0) { this.hush--; this.noise = Math.min(this.noise, 40); }
      else if (this.noise >= 100) this.pst(p);
      if (p.feet > 40 * T) this.low = true;
      if (this.t === 100) tip('leiseNote');
      if (!this.won && this.low && !this.loud && p.feet < 5 * T && p.cx > 24 * T) { this.won = true; setFlag('wz_leise'); W.popup(p.cx, p.y - 14, tr('leiseWin'), '#f8d848'); W.addScore(500, p.cx, p.y - 28); Audio8.sfx('cert'); }
    }
    pst(p) {
      this.hush = 240; this.loud++; this.noise = 30;
      Game.shout('pst'); Audio8.sfx('psst'); W.shake = Math.max(W.shake, 3); Input.rumble(0.2, 0.5, 260);
      for (let i = 0; i < 3; i++) { // drei Bücher stürzen sich auf den Störenfried
        const side = i % 2 ? 1 : -1, b = W.spawn(new FlyBook(clamp(p.cx + side * (90 + i * 24), 24, W.room.w * T - 24), clamp(p.cy - 70 - i * 16, W.cam.y + 12, W.cam.y + 170), { dir: -side }));
        W.puff(b.cx, b.cy);
      }
    }
    drawHud(ctx) { // Ohr und Lautstärke, nur wenn es laut wird
      const a = Math.min(1, this.show / 40, 1) * (this.noise > 18 || this.hush > 0 ? 1 : 0); if (a <= 0.02) return;
      const x = View.w - 78, y = 40, k = clamp(this.noise / 100, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(8,4,14,0.72)'; ctx.fillRect(x - 4, y - 3, 76, 13);
      ctx.fillStyle = '#f0c8a0'; ctx.fillRect(x, y - 1, 5, 8); ctx.fillRect(x + 1, y - 2, 4, 1); ctx.fillRect(x + 1, y + 7, 3, 2); ctx.fillStyle = '#8c5c3c'; ctx.fillRect(x + 2, y + 1, 2, 4); // Ohr
      for (let i = 0; i < 12; i++) { const on = k * 12 > i; ctx.fillStyle = !on ? '#2c2430' : i > 9 ? '#fc4c3c' : i > 6 ? '#f8b800' : '#78c878'; ctx.fillRect(x + 10 + i * 5, y, 4, 7); }
      ctx.restore();
    }
    draw() {}
  }

  const KIND = { leuchter: Leuchter, laterne: Laterne, lauer: Lauer, relief: Relief, spiegel: Spiegel, glocke: Glocke, ventil: Ventil, vorhang: Vorhang, bahn: Bahn, leise: Leise };
  function make(d) { return new KIND[d.k](d); }

  return { make, begin, end, launch, perch, hang, fallen, gaze, drawStone, smashLamps, sunAt, strike, ash, flag, C, Flug, Leuchter, Laterne, Lauer, Relief, Spiegel, Glocke, Ventil, Vorhang, Kugel, Kegel, Bahn, Leise, FLY };
})();
