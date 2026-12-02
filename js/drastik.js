// Drastische Pixel-Tode (Optionen → BLUT UND BROCKEN): Gegner zerplatzen je nach Material in Blut, Knochen, Blech, Öl, Papier, Schleim,
// Pflanzenfasern, Käse oder Eis. Brocken springen über den Boden und bleiben kurz liegen, Blut und Öl hinterlassen Flecken bis zum Raumwechsel.
'use strict';
const Drastik = (() => {
  const MAT = { Ghoul: 'blood', Bat: 'blood', Panther: 'blood', Fishman: 'blood', SeaEagle: 'blood', Raven: 'blood', Snake: 'blood', Skeleton: 'calaca', IceSkeleton: 'bone', Skull: 'bone', Pillar: 'bone',
    Knight: 'steel', Automat: 'oil', Mannequin: 'wood', Puppet: 'wood', Astrolab: 'oil', FlyBook: 'paper', Tome: 'paper', Ordner: 'paper', Brief: 'paper', Nachnahme: 'paper', Flieger: 'paper',
    Ghost: 'ecto', Jelly: 'ecto', Lunatus: 'cheese', Sternschnuppe: 'ecto', Snapper: 'plant', Pitcher: 'plant', Cocoon: 'plant', Mondkalb: 'cheese', AnglerFisch: 'ecto', Primadonna: 'ecto', Vitrina: 'wood', Kunibert: 'wood', Kasimir: 'steel', Gustav: 'ecto', Waldemar: 'blood', Theobald: 'calaca', Granitus: 'stone', Klingelbeutel: 'paper', IceBoulder: 'ice',
    GiantBat: 'blood', Count: 'blood', Medusa: 'blood', Awakened: 'blood', GiantSkeleton: 'bone', SunWarden: 'steel', Amtsschimmel: 'paper', Schreibtisch: 'paper', Frankiermaschine: 'oil', Reisswolf: 'oil', Kuckucksuhr: 'oil', Conductor: 'oil', GolemBoss: 'stone', MannImMond: 'cheese', Sternbild: 'ecto', Doppel: 'ecto', TentacleBoss: 'ecto', ManTrap: 'plant', IceWitch: 'ice' };
  const PAL = { blood: ['#a80820', '#d81830', '#700410', '#e84848'], bone: ['#e8e0c8', '#c8bca0', '#8c8068', '#f8f4e4'], steel: ['#8c8ca0', '#c8c8d8', '#54546c', '#a80820'], oil: ['#181420', '#3c3848', '#c89020', '#6c6878'],
    wood: ['#a07848', '#c8a070', '#6c4c2c', '#e8d0a8'], paper: ['#f0e8d0', '#c8bca0', '#8c3040', '#fcfcf0'], ecto: ['#8cf0d8', '#c8fcec', '#3c9c8c', '#b080fc'], plant: ['#3c8c44', '#74c464', '#a8d848', '#1c5c34'],
    cheese: ['#f8d048', '#fce890', '#a8801c', '#fcf4c0'], ice: ['#a8e8fc', '#e8fcff', '#4c9cd8', '#fcfcfc'], stone: ['#6c6258', '#8c8074', '#48403a', '#f8a838'],
    calaca: ['#e8e0c8', '#f89820', '#f050a0', '#20c8c0'] }; // Calaca-Skelette: Knochen und Ringelblumen-Blüten in Totenfest-Farben
  // Formen der Brocken als kleine Pixelbilder (1–4 = Farbe aus PAL, o = dunkel, Punkt = frei). Im Flug trudeln sie in acht Drehstellungen,
  // am Boden bleiben sie flach liegen. flat = flattert (Papier, Blätter, Blüten); hell = leuchtet schwach durchscheinend (Ektoplasma).
  const FORM = {
    bone: [['4.....4', '4111112', '2.....2'], ['.441.', '4...1', '....1', '...2.'], ['441', '4o1', '.22'], ['44', '12']],
    steel: [['.222.', '21112', '1333.', '.33..'], ['222211', '..3333'], ['21', '13'], ['2.2', '111', '.3.']],
    oil: [['.3.3.', '33333', '.3o3.', '33333', '.3.3.'], ['44442', '.2.2.'], ['442', '421', '.11'], ['33', '3o']],
    wood: [['..422211', '33311...'], ['4221', '2113', '.33.'], ['421113'], ['42', '21', '13', '.3']],
    paper: [['44441', '42241', '44441', '42421', '11112'], ['441', '421', '.12'], ['4441', '1122']],
    ecto: [['.4.', '424', '121', '.1.'], ['24', '12'], ['.2.', '241', '.1.']],
    plant: [['..3322', '.32214', '1114..'], ['.2', '31', '.4'], ['33', '24'], ['2.2', '.31', '1..']],
    cheese: [['1222', '1o21', '1112', '.33.'], ['221', '2o1', '.33'], ['22', '13']],
    ice: [['..2.', '.24.', '.212', '1213', '1113', '.33.'], ['.2.', '213', '.3.'], ['22', '13', '3.'], ['2', '1', '3']],
    stone: [['.222.', '21112', '11133', '.333.'], ['22', '13'], ['221', '133'], ['.22', '213', '33.']],
    calaca: [['1.....1', '1111111', '1.....1'], ['.2.', '212', '.2.'], ['.3.', '313', '.3.'], ['11', '1o'], ['.4.', '414', '.4.']],
  };
  const FLAT = { paper: 1, plant: 1 }, HELL = { ecto: 1 }, FUNKEN = { steel: 1, stone: 1, oil: 1 }, cache = {};
  function form(mat, k) { // Bildstreifen mit acht Drehstellungen einer Form, einmal gebaut
    const key = mat + k; if (cache[key]) return cache[key];
    const f = FORM[mat][k], w = Math.max(...f.map(r => r.length)), h = f.length, src = Sprites.canvas(w, h), x = src.getContext('2d'), S = 12, out = Sprites.canvas(S * 8, S), q = out.getContext('2d');
    f.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'o' ? '#140f1c' : PAL[mat][+ch - 1]; x.fillRect(i, j, 1, 1); }));
    q.imageSmoothingEnabled = false;
    for (let r = 0; r < 8; r++) { q.setTransform(1, 0, 0, 1, r * S + S / 2, S / 2); q.rotate(r * Math.PI / 4); q.drawImage(src, -Math.floor(w / 2), -Math.floor(h / 2)); }
    return (cache[key] = { c: out, h, flach: w >= h ? 0 : 2 });
  }
  const STAIN = { blood: '#6c0614', oil: '#14101c', ecto: '#2c7c70', plant: '#2c5c30', cheese: '#a8801c' };
  let stains = [];
  const matOf = (e) => MAT[e.constructor.name] || 'blood', pick = (a) => a[Math.floor(Math.random() * a.length)];
  function stain(x, y, col) { stains.push({ x: Math.round(x), y: Math.round(y), w: 3 + Math.floor(Math.random() * 8), c: col }); if (stains.length > 70) stains.shift(); }

  class Brocken extends Ent {
    constructor(x, y, vx, vy, col, size, mark, mat) {
      super(x, y, size, size); this.kind = 'fx'; this.vx = vx; this.vy = vy; this.col = col; this.mark = mark; this.rest = false; this.life = 170 + Math.random() * 90; this.bounce = size > 2 ? 2 : 0;
      const l = FORM[mat]; if (l && Math.random() < 0.78) { this.f = form(mat, size > 2 ? Math.floor(Math.random() * Math.min(2, l.length)) : Math.floor(Math.random() * l.length)); this.r = Math.random() * 8; this.vr = (Math.random() - 0.5) * 0.9; this.flat = FLAT[mat]; this.hell = HELL[mat]; }
    }
    update() {
      if (++this.t > this.life) { this.dead = true; return; }
      if (this.rest) return;
      if (this.f) this.r += this.vr;
      if (this.flat && this.vy > -0.4) { this.vy = Math.min(this.vy + 0.05, 0.75); this.vx = this.vx * 0.95 + Math.sin(this.t * 0.11 + this.life) * 0.07; this.vr *= 0.98; } // Papier und Blätter segeln
      else this.vy = Math.min(this.vy + 0.2, 5);
      const nx = this.x + this.vx, ny = this.y + this.vy;
      if (Phys.solidTile(Math.floor((nx + this.w / 2) / T), Math.floor((this.y + this.h / 2) / T))) this.vx *= -0.4; else this.x = nx;
      const row = Math.floor((ny + this.h) / T);
      if (this.vy > 0 && Phys.solidTile(Math.floor((this.x + this.w / 2) / T), row)) {
        this.y = row * T - this.h; if (this.mark) { stain(this.x, row * T, this.mark); this.mark = null; }
        if (this.bounce-- > 0 && this.vy > 1) { this.vy *= -0.42; this.vx *= 0.6; } else { this.rest = true; this.vx = this.vy = 0; if (this.f) this.r = this.f.flach; }
      } else this.y = ny;
      if (this.y > W.room.h * T + 8) this.dead = true;
    }
    draw(ctx) {
      if (this.life - this.t < 30 && (this.t & 2)) return;
      if (this.f) { // Form: im Flug gedreht, am Boden flach aufgelegt
        const k = ((Math.floor(this.r) % 8) + 8) % 8, X = Math.round(this.x + this.w / 2 - W.cam.x) - 6, Y = this.rest ? Math.round(this.y + this.h - W.cam.y) - 6 - Math.ceil(Math.min(this.f.h, 4) / 2) : Math.round(this.y + this.h / 2 - W.cam.y) - 6;
        if (X < -12 || X > View.w || Y < -12 || Y > 208) return;
        if (this.hell) ctx.globalAlpha = 0.75; ctx.drawImage(this.f.c, k * 12, 0, 12, 12, X, Y, 12, 12); if (this.hell) ctx.globalAlpha = 1; return;
      }
      ctx.fillStyle = this.col; ctx.fillRect(Math.round(this.x - W.cam.x), Math.round(this.y - W.cam.y), this.w, this.h);
    }
  }
  class Funke extends Ent { // Schlag auf Metall oder Stein: kurzer heller Strich, verglüht
    constructor(x, y, vx, vy) { super(x, y, 1, 1); this.kind = 'fx'; this.vx = vx; this.vy = vy; this.life = 8 + Math.random() * 7; }
    update() { if (++this.t > this.life) { this.dead = true; return; } this.x += this.vx; this.y += this.vy; this.vy += 0.16; this.vx *= 0.94; }
    draw(ctx) { const k = this.t / this.life, x = this.x - W.cam.x, y = this.y - W.cam.y; for (let i = 0; i < 4; i++) { ctx.fillStyle = k + i * 0.14 < 0.3 ? '#fffbe8' : k + i * 0.14 < 0.6 ? '#fcd860' : '#e8741c'; ctx.globalAlpha = 1 - i * 0.22; ctx.fillRect(Math.round(x - this.vx * i * 0.5), Math.round(y - this.vy * i * 0.5), 1, 1); } ctx.globalAlpha = 1; }
  }
  function funken(x, y, n, dir) { for (let i = 0; i < n; i++) W.spawn(new Funke(x + rnd(-3, 3), y + rnd(-4, 4), (dir || (i % 2 ? 1 : -1)) * rnd(0.8, 3.2), rnd(-2.8, 0.6))); }
  class Fontaene extends Ent { // der Rest spritzt noch ein paar Bilder lang nach oben
    constructor(x, y, cols, mark) { super(x, y, 1, 1); this.kind = 'fx'; this.cols = cols; this.mark = mark; }
    update() { if (++this.t > 22) { this.dead = true; return; } if (this.t % 2 === 0) W.spawn(new Brocken(this.x + rnd(-2, 2), this.y, rnd(-0.9, 0.9), rnd(-4.4, -2.4), pick(this.cols), 2, this.t % 6 === 0 ? this.mark : null)); }
    draw() { }
  }
  class Flecken extends Ent {
    constructor() { super(0, 0, 1, 1); this.kind = 'prop'; this.noWrap = true; }
    update() { }
    draw(ctx) { ctx.globalAlpha = 0.85; for (const s of stains) { const x = s.x - Math.round(W.cam.x); if (x < -12 || x > View.w + 12) continue; ctx.fillStyle = s.c; ctx.fillRect(x - (s.w >> 1), s.y - Math.round(W.cam.y) - 1, s.w, 2); ctx.fillRect(x - (s.w >> 2), s.y - Math.round(W.cam.y) - 2, s.w >> 1, 1); } ctx.globalAlpha = 1; }
  }
  const room = () => Options.gore && W.ents.length < 620;
  function spray(x, y, n, mat, pow, dir) {
    const c = PAL[mat] || PAL.blood, mark = STAIN[mat];
    for (let i = 0; i < n; i++) { const big = i % 3 === 0; W.spawn(new Brocken(x + rnd(-5, 5), y + rnd(-7, 7), rnd(-1.7, 1.7) * pow + (dir || 0) * rnd(0.3, 1.5), rnd(-4, -0.8) * pow, pick(c), big ? 3 + Math.floor(Math.random() * 2) : 2, i % 2 ? mark : null, mat)); }
    if (FUNKEN[mat]) funken(x, y, View.lite ? 2 : Math.min(9, 3 + (n >> 2)), dir);
  }
  function burst(e) { // Gegner stirbt
    if (!room()) return;
    const mat = matOf(e), n = Math.round(Math.min(24, 10 + e.h / 2) * (View.lite ? 0.5 : 1)), d = Math.sign(e.cx - W.player.cx) || 0;
    spray(e.cx, e.cy, n, mat, 1, d);
    if (mat === 'blood' || mat === 'oil' || mat === 'ecto') W.spawn(new Fontaene(e.cx, e.y + 4, PAL[mat], STAIN[mat]));
  }
  function hit(e) { if (room()) spray(e.cx, e.cy, View.lite ? 2 : 4, matOf(e), 0.6, Math.sign(e.cx - W.player.cx) || 0); } // Treffer, der noch nicht tötet
  function boss(b) { if (room()) spray(b.cx + rnd(-b.w / 2, b.w / 2), b.cy + rnd(-b.h / 2, b.h / 2), View.lite ? 6 : 12, matOf(b), 1.3, 0); }
  function hero(p) { if (room()) { spray(p.cx, p.cy, 22, 'blood', 1.2, 0); W.spawn(new Fontaene(p.cx, p.y + 6, PAL.blood, STAIN.blood)); } }
  function populate(w) { stains = []; w.spawn(new Flecken()); }
  return { burst, hit, boss, hero, populate, MAT, get stains() { return stains; } };
})();
