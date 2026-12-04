// Kammertore (nur Schloss-Modus): jeder Durchgang zu einer Speicher- oder Warpkammer ist von weitem zu erkennen.
// – Seitenausgang: ein kleiner Baldachin am Raumrand mit einem farbigen Lichtschleier, der sich vor dem Helden teilt (ein Gruß an
//   die Energietore anderer Labyrinthe, nur muss man hier nicht darauf schießen). Rot mit Herz = Speichern, blau mit Wirbel = Warp.
// – Schacht nach oben: dasselbe Zeichen schwebt daneben. Unter einem niedrigen Sims bleibt die Kuppel weg, das Zeichen hängt davor.
// – Bildrand: solange die Kammer noch neu ist, zeigt ein kleines Medaillon die Richtung; bei wenig Energie auch später zur Speicherkammer.
// Die Plätze setzt castle.js (settle). Bilder aus Blender: tools/blender/kammertor_bl.py → pack_kammertor.py → img/kammertor.png
'use strict';

const Kammertor = (() => {
  const TMAP = {"torS":[0,0,52,92],"torW":[53,0,52,92],"ringtor":[106,0,48,62],"medS":[0,93,22,22],"medW":[23,93,22,22]};
  const C = {}, img = new Image();
  img.onload = () => { for (const n in TMAP) { const r = TMAP[n], c = Sprites.canvas(r[2], r[3]); c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); C[n] = c; } };
  img.src = 'img/kammertor.png?v=' + (window.BUILD || '');
  const COL = { save: { l: [255, 120, 96], a: '#ff5a48', b: '#ffd0a0', k: 'S' }, warp: { l: [96, 190, 255], a: '#38b0ff', b: '#d0f4ff', k: 'W' } };
  const W0 = 52, H0 = 92, MX = 17, MY = 14; // Baldachin (rechter Rand), Mitte des Medaillons
  const VX = 20, VY = 30, VW = 30, VH = 56, VN = 16; // Lichtschleier im Bild, Zahl der Bilder

  // ---------------- einmal malen: Schleier, Schein, Bodenlicht ----------------
  const cache = {};
  function pic(key, w, h, paint) { let c = cache[key]; if (!c) { c = Sprites.canvas(w, h); paint(c.getContext('2d'), w, h); cache[key] = c; } return c; }
  const rgba = (l, a) => `rgba(${l[0]},${l[1]},${l[2]},${a})`;
  function veil(kind, n) { // Lichtschleier, n-tes von VN Bildern: senkrechte Bahnen wehen, zum Rand hin dichter
    return pic('v' + kind + n, VW, VH, (x, w, h) => {
      const l = COL[kind].l, ph = n / VN * Math.PI * 2;
      for (let X = 0; X < w; X++) for (let Y = 0; Y < h; Y++) {
        const u = X / (w - 1), v = Y / (h - 1), wav = Math.sin(X * 0.62 + Math.sin(Y * 0.14 + ph) * 1.6 + ph) * 0.5 + Math.sin(Y * 0.32 - ph * 2 + X * 0.2) * 0.3;
        const dom = Math.sqrt(Math.max(0, 1 - Math.pow(1 - u, 2.2) * 0.9 - Math.pow(Math.abs(v - 0.5) * 2, 6) * 0.6)); // Kuppel: wölbt sich in den Raum
        const a = clamp((0.1 + 0.3 * u * u + wav * 0.13) * dom, 0, 0.55), hot = u > 0.86 ? (u - 0.86) * 3 : 0;
        x.fillStyle = `rgba(${Math.min(255, l[0] + hot * 120 | 0)},${Math.min(255, l[1] + hot * 120 | 0)},${Math.min(255, l[2] + hot * 120 | 0)},${a.toFixed(3)})`; x.fillRect(X, Y, 1, 1);
      }
      x.fillStyle = `rgba(255,255,255,0.5)`; for (let i = 0; i < 5; i++) { const Y = Math.round((h + (i * 13 - n / VN * h)) % h), X = 6 + (i * 11) % (w - 10); x.fillRect(X, Y, 1, 2); } // Funken steigen
    });
  }
  const glow = (kind, r) => pic('g' + kind + r, r * 2, r * 2, (x) => { const g = x.createRadialGradient(r, r, 0, r, r, r), l = COL[kind].l; g.addColorStop(0, rgba(l, 0.6)); g.addColorStop(0.4, rgba(l, 0.2)); g.addColorStop(1, rgba(l, 0)); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); });
  const beam = (kind) => pic('b' + kind, 120, 92, (x, w, h) => { // Schein, der vom Rand in den Raum fällt (rechter Rand)
    const l = COL[kind].l, g = x.createLinearGradient(w, 0, 0, 0); g.addColorStop(0, rgba(l, 0.4)); g.addColorStop(0.45, rgba(l, 0.1)); g.addColorStop(1, rgba(l, 0));
    x.fillStyle = g; x.beginPath(); x.moveTo(w, 24); x.lineTo(0, h - 20); x.lineTo(0, h); x.lineTo(w, h); x.closePath(); x.fill();
  });
  const pool = (kind) => pic('p' + kind, 96, 8, (x) => { const g = x.createRadialGradient(48, 4, 0, 48, 4, 48), l = COL[kind].l; g.addColorStop(0, rgba(l, 0.65)); g.addColorStop(1, rgba(l, 0)); x.save(); x.translate(0, 4); x.scale(1, 4 / 48); x.translate(0, -48); x.fillStyle = g; x.translate(0, 44); x.fillRect(0, -44, 96, 96); x.restore(); });

  // ---------------- Das Tor im Raum ----------------
  // o: { kind: 'save' | 'warp', side: 'L' | 'R' | 'T', x, feet, fresh() } – x = Raumrand bzw. Schachtmitte (px), feet = Boden (bzw. Unterkante
  // der Decke), fresh(): Kammer noch nie benutzt
  class Tor extends Ent {
    constructor(o) {
      const sign = o.side === 'T';
      super(sign ? o.x - 14 : o.side === 'R' ? o.x - W0 : o.x, sign ? o.feet : o.feet - H0, sign ? 28 : W0, sign ? 38 : H0);
      this.kind = 'prop'; this.noWrap = true; this.o = o; this.sign = sign; this.open = 0; this.was = false; this.age = 0; this.isNew = o.fresh();
      this.head = H0; // freie Höhe über dem Boden: unter einem Sims bleibt die Kuppel weg, das Medaillon hängt dann davor
      if (!sign && W.room && W.room.grid) { const fy = Math.floor(o.feet / T), x0 = o.side === 'R' ? W.room.w - 3 : 0; for (let k = 1; k <= 6; k++) { let wall = 0; for (let x = x0; x < x0 + 3; x++) if (Phys.solidTile(x, fy - k)) wall++; if (wall >= 2) { this.head = (k - 1) * T; break; } } }
      this.low = this.head < H0 - 6;
    }
    get mx() { return this.sign ? this.x + 14 : this.o.side === 'R' ? this.x + MX : this.x + W0 - MX; } // Mitte des Medaillons
    get my() { return this.sign ? this.y + 16 + Math.sin(this.t * 0.05) * 2 : this.low ? this.o.feet - this.head + 12 : this.y + MY; }
    seen() { return this.x + this.w > W.cam.x - 8 && this.x < W.cam.x + View.w + 8 && this.y + this.h > W.cam.y - 8 && this.y < W.cam.y + View.fh + 8; }
    update() {
      this.t++; this.age++;
      if (this.t % 30 === 0) this.isNew = this.o.fresh();
      const p = W.player; if (!p) return;
      const near = !this.sign && Math.abs(p.cx - this.o.x) < 56 && Math.abs(p.feet - this.o.feet) < 40;
      if (near && !this.was && this.age > 20) Audio8.sfx('schleier', this.mx);
      this.was = near;
      this.open = clamp(this.open + (near ? 0.09 : -0.05), 0, 1);
      if (this.t % 16 === 0 && this.seen()) { const c = COL[this.o.kind]; W.spawn(new Particle(this.sign ? this.mx + rnd(-8, 8) : this.o.x + (this.o.side === 'R' ? -1 : 1) * rnd(4, 40), this.sign ? this.my + rnd(-6, 8) : this.o.feet - rnd(4, 60), rnd(-0.12, 0.12), rnd(-0.6, -0.25), this.t % 32 ? c.a : c.b, 54, 1, 0)); }
    }
    lightUp(L, cx, cy) {
      const l = COL[this.o.kind].l, s = Math.sin(this.t * 0.05) * 3;
      L.push({ x: this.mx - cx, y: this.my - cy, r: 26 + s, c: l, a: 0.2 });
      if (!this.sign) L.push({ x: this.o.x - cx, y: this.o.feet - 44 - cy, r: 58 + s, c: l, a: 0.34 });
    }
    draw(ctx) {
      const o = this.o, c = COL[o.kind], x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y), t = this.t, R = o.side === 'R';
      if (x > View.w + 80 || x < -140 || y > View.fh + 20 || y < -130) return;
      const spr = C['tor' + c.k], mx = Math.round(this.mx - W.cam.x), my = Math.round(this.my - W.cam.y), med = C['med' + c.k];
      if (this.sign) { // Schacht: das Medaillon schwebt daneben, zwei kleine Winkel zeigen nach oben
        this.halo(ctx, mx, my);
        ctx.fillStyle = c.b; for (let k = 0; k < 2; k++) { const yy = my - 15 - k * 4 - ((t >> 4) & 1); ctx.globalAlpha = 0.9 - k * 0.35; for (let i = 0; i < 4; i++) { ctx.fillRect(mx - 1 - i, yy + i, 1, 1); ctx.fillRect(mx + i, yy + i, 1, 1); } }
        ctx.globalAlpha = 1; return;
      }
      const cut = this.low ? H0 - this.head : 0; // niedrig: so viele Zeilen oben fehlen
      const ex = R ? x + W0 : x, bot = y + H0;
      ctx.save();
      if (!R) { ctx.translate(ex * 2, 0); ctx.scale(-1, 1); } // links: alles gespiegelt um den Rand
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.12 * Math.sin(t * 0.05);
      ctx.drawImage(beam(o.kind), 0, cut, 120, H0 - cut, ex - 120, y + cut, 120, H0 - cut); ctx.drawImage(pool(o.kind), ex - 78, bot - 3);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (spr) ctx.drawImage(spr, 0, cut, W0, H0 - cut, ex - W0, y + cut, W0, H0 - cut);
      const vh = this.low ? Math.min(VH, this.head - 6) : VH, gap = this.open * (2 - this.open), half = Math.round(vh / 2 * (1 - gap * 0.94)); // Schleier teilt sich nach oben und unten
      if (half > 0) {
        const v = veil(o.kind, Math.floor(t / 4) % VN), vx = ex - W0 + VX, vy = y + VY + VH - vh, sy = Math.floor((VH - vh) / 2);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
        ctx.drawImage(v, 0, sy + Math.floor(vh / 2) - half, VW, half, vx, vy, VW, half); ctx.drawImage(v, 0, sy + Math.floor(vh / 2), VW, half, vx, vy + vh - half, VW, half);
        if (gap > 0.05) { ctx.globalAlpha = Math.min(1, gap * 2); ctx.fillStyle = c.b; ctx.fillRect(vx + 4, vy + half - 1, VW - 4, 1); ctx.fillRect(vx + 4, vy + vh - half, VW - 4, 1); } // helle Kanten
      }
      ctx.restore();
      this.halo(ctx, mx, my);
    }
    halo(ctx, mx, my) { // Schein um das Medaillon; neue Kammern rufen mit Ringen
      const k = this.o.kind, t = this.t, g = glow(k, 26);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t * 0.08); ctx.drawImage(g, mx - 26, my - 26);
      if (this.isNew) for (let i = 0; i < 2; i++) { const ph = ((t / 70) + i / 2) % 1; ctx.globalAlpha = (1 - ph) * 0.8; ctx.strokeStyle = COL[k].b; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx, my, 10 + ph * 16, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    drawLit(ctx) { // das Medaillon nach dem Licht: Herz und Wirbel bleiben klar zu erkennen
      const m = C['med' + COL[this.o.kind].k], mx = Math.round(this.mx - W.cam.x), my = Math.round(this.my - W.cam.y);
      if (m && mx > -14 && mx < View.w + 14 && my > -14 && my < View.fh + 14) { ctx.globalAlpha = 0.92; ctx.drawImage(m, mx - 11, my - 11); ctx.globalAlpha = 1; }
    }
    drawHud(ctx) { // Wegzeichen am Bildrand (Bildkoordinaten, Spielfeld ab y = 32)
      const p = W.player; if (!p || !p.alive || W.arenaOn || W.boss || W.cinema > 0 || Castle.overlay || Game.noteT > 0 && Game.noteT > 200) return;
      const low = this.o.kind === 'save' && p.hp <= p.maxHp * 0.4; // wenig Energie: die Speicherkammer ruft
      if (!(this.isNew && this.age < 900 || low) || this.seen()) return; // neu: nur die ersten 15 Sekunden im Raum
      const dx = this.mx - W.cam.x, dy = this.my - W.cam.y, x = clamp(dx, 22, View.w - 22), y = clamp(dy, 26, View.fh - 40), t = this.t;
      const a = Math.min(1, this.age / 40) * (0.8 + 0.2 * Math.sin(t * 0.1)), X = Math.round(x), Y = Math.round(y) + 32, m = C['med' + COL[this.o.kind].k];
      const an = Math.atan2(dy - y, dx - x), c = COL[this.o.kind];
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4,4,12,0.55)'; ctx.beginPath(); ctx.arc(X, Y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow(this.o.kind, 26), X - 26, Y - 26); ctx.globalCompositeOperation = 'source-over';
      if (m) ctx.drawImage(m, X - 11, Y - 11); else { ctx.fillStyle = c.a; ctx.fillRect(X - 4, Y - 4, 8, 8); }
      const k = 15 + Math.sin(t * 0.12) * 1.5, px = X + Math.cos(an) * k, py = Y + Math.sin(an) * k; // kleine Spitze in die Richtung
      ctx.fillStyle = c.b; ctx.beginPath(); ctx.moveTo(px + Math.cos(an) * 5, py + Math.sin(an) * 5); ctx.lineTo(px + Math.cos(an + 2.2) * 4, py + Math.sin(an + 2.2) * 4); ctx.lineTo(px + Math.cos(an - 2.2) * 4, py + Math.sin(an - 2.2) * 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // ---------------- Warptor, das nach einem Bosssieg stehen bleibt (castle.js ReturnGate) ----------------
  const SW = 30, SH = 44, SN = 20;
  const swirl = (n) => pic('w' + n, SW, SH, (x, w, h) => { // Wirbel im Ring, n-tes von SN Bildern
    const ph = n / SN * Math.PI * 2;
    for (let X = 0; X < w; X++) for (let Y = 0; Y < h; Y++) {
      const dx = (X + 0.5 - w / 2) / (w / 2), dy = (Y + 0.5 - h / 2) / (h / 2), r = Math.hypot(dx, dy); if (r > 1) continue;
      const v = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 3 + Math.pow(r, 0.7) * 10 - ph), k = Math.max(0, 1 - r * 2.4), e = r > 0.86 ? (r - 0.86) * 5 : 0, m = clamp(v * (1 - r * 0.35) + k + e * 0.5, 0, 1);
      x.fillStyle = `rgba(${20 + m * 130 + k * 100 | 0},${60 + m * 160 + k * 35 | 0},${150 + m * 105 | 0},${(0.5 + 0.4 * m).toFixed(2)})`; x.fillRect(X, Y, 1, 1);
    }
  });
  function ring(ctx, x, feet, t, grow) { // Mitte x, Boden feet (Bildkoordinaten), grow 0 … 1: wächst aus dem Boden, dann öffnet sich der Wirbel
    const spr = C.ringtor; if (!spr) return false;
    const up = Math.round(62 * Math.min(1, grow * 1.6)), o = clamp(grow * 2.2 - 1.2, 0, 1), sh = Math.round(SH * o);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * o; ctx.drawImage(pool('warp'), x - 48, feet - 4); ctx.globalAlpha = (0.42 + 0.1 * Math.sin(t * 0.06)) * o; ctx.drawImage(glow('warp', 40), x - 40, feet - 72);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (sh > 2) ctx.drawImage(swirl(Math.floor(t / 3) % SN), x - SW / 2, feet - 32 - sh / 2, SW, sh);
    ctx.drawImage(spr, 0, 0, 48, up, x - 24, feet - up, 48, up);
    ctx.restore(); return true;
  }

  // ---------------- kleine Zeichen für die Karte (5×5 Punkte) ----------------
  const ICON = { save: ['.#.#.', '#####', '#####', '.###.', '..#..'], warp: ['.###.', '#...#', '#.#.#', '#..#.', '.#...'] };
  function icon(ctx, kind, x, y, col, s = 1) { ctx.fillStyle = col; ICON[kind].forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') ctx.fillRect(x + i * s, y + j * s, s, s); }); }

  return { Tor, ring, icon, COL, pic: (n) => C[n] };
})();
