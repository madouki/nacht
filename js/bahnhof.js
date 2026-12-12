// Bahnhof Krat, übersichtlicher: an Gleis 2 eine Fahrkarte mit Zielwahl (Grafschaft Krat zu Fuß erkunden, Direktzug zur
// Klötzchenburg, Direktzug nach Unkenbrunn; Spielzustand 'fahrkarte' in game.js), eine Abfahrtstafel auf Augenhöhe mit den
// echten Zielen und eine Litfaßsäule, die reihum für die Attraktionen des Schlosses wirbt – mit dem Vorschaubild aus
// img/minis.png und dem Ort, wo man sie findet. Räume: .prop('abfahrt', { x, y }), .prop('saeule', { x, y }).
'use strict';
const Bahnhof = (() => {
  const DEST = [
    { k: 'umlandTitel', sub: 'fahrtKratD', c: 'S', go: () => Umland.start() },
    { k: 'umlandBurg', sub: 'fahrtBurgD', c: 'Z', go: () => Umland.startAt('Z') },
    { k: 'umlandDorf', sub: 'fahrtDorfD', c: 'D', go: () => Umland.startAt('D') },
  ];
  let G = null;
  function open() { G = { t: 0, sel: (Castle.flags && Castle.flags.fahrt_last) || 0 }; Audio8.sfx('select'); Game.go('fahrkarte'); return true; }
  function input(P) {
    if (!G) return true;
    G.t++;
    if (P.up) { G.sel = (G.sel + DEST.length - 1) % DEST.length; Audio8.sfx('select'); }
    if (P.down) { G.sel = (G.sel + 1) % DEST.length; Audio8.sfx('select'); }
    if (G.t > 8 && (P.jump || P.attack)) {
      const d = DEST[G.sel]; if (Castle.flags) Castle.flags.fahrt_last = G.sel;
      G = null; Audio8.sfx('bell'); d.go(); return false;
    }
    if (G.t > 4 && (P.start || P.sub)) { G = null; Audio8.sfx('select'); return true; }
    return false;
  }
  // Vorschau eines Ziels: Ausschnitt aus dem Diorama der Oberwelt rund um den Ort
  function thumb(ctx, c, x, y, w, h) {
    let pre = null, s = null;
    try { pre = Umland.canvas; s = Umland.spot(c); } catch (e) { pre = null; }
    ctx.fillStyle = '#1c2c1c'; ctx.fillRect(x, y, w, h);
    if (pre && s && pre.width) {
      const sc = pre.width / (Umland.map[0].length * Umland.TS), sw = w * 1.6, sh = h * 1.6;
      const sx = Math.max(0, Math.min(pre.width - sw, s.x * sc - sw / 2)), sy = Math.max(0, Math.min(pre.height - sh, s.y * sc - sh / 2));
      ctx.imageSmoothingEnabled = true; ctx.drawImage(pre, sx, sy, sw, sh, x, y, w, h); ctx.imageSmoothingEnabled = false;
    }
    ctx.strokeStyle = '#3c2c1c'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function draw(ctx, t) {
    if (!G) return;
    const vw = View.w, pw = Math.min(vw - 16, 300), cjk = I18N.cjk, rowH = 44, ph = 46 + DEST.length * rowH + 16, px = Math.round((vw - pw) / 2), py = Math.round((240 - ph) / 2) - 4;
    ctx.fillStyle = 'rgba(0,0,8,0.55)'; ctx.fillRect(0, 0, vw, 240);
    // Fahrkarte: Pappe, gelochter Rand, Stempel
    ctx.fillStyle = '#2c1c10'; ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    ctx.fillStyle = '#e8dcb8'; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#d4c49c'; for (let i = 0; i < ph; i += 6) { ctx.fillRect(px + 3, py + i + 2, 2, 2); ctx.fillRect(px + pw - 5, py + i + 2, 2, 2); }
    ctx.fillStyle = '#8c2c1c'; ctx.fillRect(px + 8, py + 6, pw - 16, 14);
    Font.draw(ctx, tr('fahrtTitle'), px + pw / 2, py + 9, '#fcf0d0', { align: 'center' });
    Font.draw(ctx, tr('fahrtFrage'), px + pw / 2, py + 26, '#3c2814', { align: 'center' });
    DEST.forEach((d, i) => {
      const y = py + 40 + i * rowH, on = G.sel === i, tw = 64, th = 36;
      if (on) { ctx.fillStyle = 'rgba(200,140,40,0.28)'; ctx.fillRect(px + 8, y - 2, pw - 16, rowH - 2); ctx.fillStyle = '#8c2c1c'; ctx.fillRect(px + 8, y - 2, 2, rowH - 2); }
      thumb(ctx, d.c, px + 14, y + 1, tw, th);
      const tx = px + 14 + tw + 8, maxW = pw - (tw + 36);
      Font.draw(ctx, tr(d.k), tx, y + 3, on ? '#8c2c1c' : '#3c2814'); // gewählt: Leiste links und roter Name
      Game.wrapLine(tr(d.sub), maxW).slice(0, cjk ? 2 : 3).forEach((l, j) => Font.draw(ctx, l, tx, y + 15 + j * (cjk ? 12 : 9), '#5c4c34'));
    });
    // Stempel „GLEIS 2“
    ctx.save(); ctx.translate(px + pw - 34, py + ph - 20); ctx.rotate(-0.18); ctx.strokeStyle = 'rgba(140,44,28,0.75)'; ctx.lineWidth = 2; ctx.strokeRect(-26, -8, 52, 16);
    Font.draw(ctx, tr('fahrtGleis'), 0, -3, 'rgba(140,44,28,0.85)', { align: 'center' }); ctx.restore();
    Font.draw(ctx, tr('fahrtHilfe'), vw / 2, Math.min(230, py + ph + 6), '#e8e0d0', { align: 'center', shadow: '#000' });
  }

  // ---------------- Abfahrtstafel auf Augenhöhe ----------------
  class Tafel extends Ent {
    constructor(d) { super(d.x * T - 80, (d.y + 1) * T - 84, 160, 84); this.kind = 'prop'; }
    update() { this.t++; }
    draw(ctx) {
      const rows = tr('tafelRows'), w = Math.max(150, ...rows.map(r => Font.width(r) + 14)), x = Math.round(this.cx - W.cam.x - w / 2), y = Math.round(this.y - W.cam.y), h = 18 + rows.length * 11;
      if (x > View.w + 10 || x + w < -10) return;
      ctx.fillStyle = '#2c2c34'; ctx.fillRect(x + 20, y + h, 4, 84 - h); ctx.fillRect(x + w - 24, y + h, 4, 84 - h);   // Beine
      ctx.fillStyle = '#4c5c54'; ctx.fillRect(x + 16, y + 82, 12, 2); ctx.fillRect(x + w - 28, y + 82, 12, 2);
      ctx.fillStyle = '#2c3c36'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.fillStyle = '#7c9488'; ctx.fillRect(x - 3, y - 3, w + 6, 1);
      ctx.fillStyle = '#08080c'; ctx.fillRect(x, y, w, h);
      Font.draw(ctx, tr('boardTitle'), x + w / 2, y + 3, '#f8b800', { align: 'center' });
      const flip = Math.floor(this.t / 180) % rows.length, ph = this.t % 180;
      rows.forEach((r, i) => {
        const ry = y + 15 + i * 11;
        ctx.fillStyle = '#16161c'; ctx.fillRect(x + 4, ry - 1, w - 8, 10); ctx.fillStyle = '#000'; ctx.fillRect(x + 4, ry + 4, w - 8, 1);
        let s = r;
        if (i === flip && ph < 24 && !I18N.cjk) s = [...r].map((ch, k) => ch === ' ' || k < ph / 2 ? ch : 'ABCDEFGHKLMNRSTUZ0123456789'[(this.t * 7 + k * 13) % 27]).join('');
        Font.draw(ctx, s, x + 7, ry, i === rows.length - 1 ? '#a89c88' : '#e8dcc0');
      });
    }
    lightUp(L, cx, cy) { L.push({ x: this.cx - cx, y: this.y + 20 - cy, r: 50, c: [252, 220, 160], a: 0.22 }); }
  }

  // ---------------- Litfaßsäule mit Werbung für die Attraktionen ----------------
  const ADS = ['burg', 'kart', 'pfad', 'laby', 'bude', 'express', 'land'];
  const THUMB = new Image(); let thumbTry = 0;
  function thumbOk() { if (!THUMB.src) THUMB.src = 'img/minis.png?v=' + (window.BUILD || ''); return THUMB.complete && THUMB.naturalWidth >= 160; }
  THUMB.onerror = () => { if (++thumbTry < 3) setTimeout(() => { THUMB.src = 'img/minis.png?v=' + (window.BUILD || '') + '&r=' + thumbTry; }, 800); };
  const adName = (id) => { const m = typeof MINIS !== 'undefined' && MINIS.find(q => q.id === id); return m ? tr(m.name) : tr(id === 'express' ? 'expTitle' : 'umlandBurg'); };
  class Saeule extends Ent {
    constructor(d) { super(d.x * T - 18, (d.y + 1) * T - 92, 36, 92); this.kind = 'prop'; this.k = 0; }
    get ad() { return ADS[Math.floor(this.t / 240) % ADS.length]; }
    update() {
      this.t++; const p = W.player, near = p && p.alive && p.state === 'normal' && Math.abs(p.cx - this.cx) < 26 && Math.abs(p.feet - (this.y + this.h)) < 8 && Game.state === 'play';
      this.near = near; this.k = Math.max(0, Math.min(1, this.k + (near ? 0.1 : -0.08)));
    }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y);
      if (x > View.w + 10 || x + 36 < -10) return;
      // Säule: grüner Gusseisen-Sockel, Zylinder mit Schattierung, Kuppeldach mit Knauf
      const sh = ctx.createLinearGradient(x + 2, 0, x + 34, 0); sh.addColorStop(0, '#5c5040'); sh.addColorStop(0.35, '#d8ccb0'); sh.addColorStop(1, '#4c4034');
      ctx.fillStyle = sh; ctx.fillRect(x + 2, y + 14, 32, 68);
      ctx.fillStyle = '#2c4c3c'; ctx.fillRect(x, y + 80, 36, 12); ctx.fillStyle = '#4c7c64'; ctx.fillRect(x, y + 80, 36, 2);
      ctx.fillStyle = '#2c4c3c'; ctx.fillRect(x - 1, y + 10, 38, 5); ctx.beginPath(); ctx.ellipse(x + 18, y + 10, 19, 8, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#4c7c64'; ctx.fillRect(x - 1, y + 10, 38, 1); ctx.fillStyle = '#c89c3c'; ctx.fillRect(x + 16, y - 2, 4, 5);
      // Plakat: Vorschaubild und Name, wechselt reihum
      const id = this.ad, i = typeof MINIS !== 'undefined' ? MINIS.findIndex(m => m.id === id) : -1, ph = this.t % 240, fade = ph < 10 ? ph / 10 : 1;
      ctx.save(); ctx.globalAlpha = fade;
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x + 5, y + 20, 26, 48);
      if (i >= 0 && thumbOk() && THUMB.naturalHeight >= (i + 1) * 90) { ctx.imageSmoothingEnabled = true; ctx.drawImage(THUMB, 40, i * 90, 80, 90, x + 6, y + 22, 24, 27); ctx.imageSmoothingEnabled = false; }
      else { ctx.fillStyle = '#c89c3c'; ctx.fillRect(x + 6, y + 22, 24, 27); ctx.fillStyle = '#5c3c10'; ctx.fillRect(x + 15, y + 24, 6, 23); }
      ctx.fillStyle = '#c82c2c'; ctx.fillRect(x + 6, y + 51, 24, 3); ctx.fillStyle = '#3c2814'; for (let r = 0; r < 3; r++) ctx.fillRect(x + 8, y + 57 + r * 3, 20 - r * 5, 1);
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 26, y + 14, 8, 68);
    }
    drawHud(ctx) {
      if (this.k <= 0.02 || Castle.talk) return;
      const id = this.ad, t1 = tr('adJetzt') + ' ' + adName(id), t2 = tr('adWo_' + id);
      const lines = [t1, ...Game.wrapLine(t2, Math.min(View.w - 40, 300))], wd = Math.max(...lines.map(l => Font.width(l))) + 24, h = lines.length * 10 + 9, x = Math.round(View.cx - wd / 2), y = Math.max(62, Math.round(this.y - W.cam.y) - h - 8); // über der Säule, damit das Plakat sichtbar bleibt
      ctx.save(); ctx.globalAlpha = this.k; ctx.fillStyle = 'rgba(20,14,6,0.88)'; ctx.fillRect(x, y, wd, h); ctx.fillStyle = '#c89c3c'; ctx.fillRect(x, y, wd, 1); ctx.fillRect(x, y + h - 1, wd, 1);
      lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 5 + i * 10, i ? '#e8dcc0' : '#fce070', { align: 'center', shadow: '#000' })); ctx.restore();
    }
  }
  return { open, input, draw, Tafel, Saeule, abfahrt: (d) => new Tafel(d), saeule: (d) => new Saeule(d), get game() { return G; }, DEST, ADS };
})();
