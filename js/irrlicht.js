// Irrlicht – der zweite Spieler (nur im Schloss). Ein zweiter Controller steigt jederzeit ein: irgendeine Taste drücken.
// Linker Stick oder Steuerkreuz: fliegen (das Irrlicht bleibt im Bild). A: Lichtstoß – Gegner in der Nähe erstarren kurz (Treffer
// zählen dann anderthalbfach wie beim Steinblick, castle.js), danach lädt der Stoß knapp 3 Sekunden nach. X: Herzen, Gold, Braten,
// Peitschen-Stufen und Extraleben in der Nähe fliegen zum Helden (Nebenwaffen nicht: die wählt der Held selbst). Ansicht-Taste: aussteigen.
// Das Irrlicht ist unverwundbar und berührt nichts. Liegt sein Controller 5 Sekunden still, schwebt es zum Helden und bleibt bei ihm.
// In seinem Schein schimmern die Geister der Geisterkamera schwach durch (js/geist.js liest Irrlicht.at()).
// Der Held behält im Schloss immer seinen Controller: input.js übergeht den Controller des Irrlichts (padIdx).
'use strict';
const Irrlicht = (() => {
  const SPD = 2.6, REACH = 60, COOL = 160, STUN = 80, GRAB = 80, IDLE = 300;
  const FETCH = new Set(['heartS', 'heartB', 'bag', 'bagBig', 'roast', 'oneUp', 'whip']);
  let idx = -1, on = false, x = 0, y = 0, vx = 0, vy = 0, cool = 0, ring = 0, idle = 0, seen = -1, room = '', lcx = 0, t = 0, ent = null, prev = [];
  const p1Last = [], carry = [], dazed = [], trail = [];
  const pads = () => { try { return Array.from((navigator.getGamepads && navigator.getGamepads()) || []); } catch (e) { return []; } };
  const down = (gp, i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
  const here = () => W.stage + ':' + W.roomIdx;
  function snap(gp) { prev = []; for (let i = 0; i < gp.buttons.length; i++) prev[i] = down(gp, i); } // Tastenlage merken: nur frische Drücke zählen

  // ---------------- das Licht in der Welt: wird nach den Figuren gezeichnet (Art 'fx') und leuchtet mit ----------------
  class Wisp extends Ent {
    constructor() { super(x - 5, y - 5, 10, 10); this.noShadow = true; this.noWrap = true; }
    update() { this.t++; if (!on || ent !== this) { this.dead = true; return; } this.x = x - 5; this.y = y - 5; }
    draw(ctx) { if (room === here()) drawWorld(ctx); }
    lightUp(L, cx, cy) { if (room === here()) L.push({ x: x - cx, y: y - cy, r: 34 + (ring > 0 ? (18 - ring) * 1.6 : 0), c: [140, 230, 255], a: cool > 0 ? 0.18 : 0.3 }); } // schwach: in hellen Räumen überstrahlt es sonst den Helden
  }
  function drawWorld(ctx) {
    const cx = W.cam.x, cy = W.cam.y, sx = Math.round(x - cx), sy = Math.round(y - cy), ready = cool <= 0;
    ctx.save();
    if (!(W.room && W.room.wrap)) { // im Turm verschiebt jede Figur die Kamera für sich: dort nur das Licht selbst
      for (const e of carry) if (!e.dead) { ctx.globalAlpha = 0.7; ctx.fillStyle = '#a8f0fc'; ctx.fillRect(Math.round(e.cx - cx) - 1, Math.round(e.y - cy) - 4, 2, 2); } // getragene Funde: Funke darüber
      for (const e of dazed) if (!e.dead && e.stunT > 0) for (let k = 0; k < 3; k++) { // geblendete Gegner: drei Lichtsterne kreisen über dem Kopf
        const a = t * 0.15 + k * 2.1; ctx.globalAlpha = e.stunT < 20 && (t & 2) ? 0.3 : 0.9; ctx.fillStyle = k ? '#a8f0fc' : '#fcfcfc';
        const qx = Math.round(e.cx - cx + Math.cos(a) * 9), qy = Math.round(e.y - cy - 4 + Math.sin(a) * 2); ctx.fillRect(qx, qy - 1, 1, 3); ctx.fillRect(qx - 1, qy, 3, 1);
      }
      for (let i = 0; i < trail.length; i++) { const q = trail[i]; ctx.globalAlpha = 0.3 * (i + 1) / trail.length; ctx.fillStyle = '#8ce8fc'; ctx.fillRect(Math.round(q.x - cx) - 1, Math.round(q.y - cy), 2, 2); } // Schweif
    }
    if (ring > 0) { const r = (18 - ring) / 18 * REACH; ctx.globalAlpha = ring / 18 * 0.8; ctx.strokeStyle = '#a8f0fc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke(); }
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, 14);
    g.addColorStop(0, ready ? 'rgba(190,248,255,0.38)' : 'rgba(150,220,240,0.2)'); g.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(sx - 14, sy - 14, 28, 28);
    const R = (c, px, py, w, h) => { ctx.fillStyle = c; ctx.fillRect(sx + px, sy + py, w, h); }, tip = Math.round(Math.sin(t * 0.31) * 1.2), lo = (t >> 3) & 1;
    const flame = [[-4, -2, 9, 6], [-3, -4, 7, 2], [-2 + tip, -6, 5, 2], [-1 + tip, -8, 3, 2], [tip, -10, 1, 2], [-4 + lo, 4, 2, 1], [1 - lo, 4, 2, 1]]; // Flamme mit zwei Zipfeln unten
    ctx.globalAlpha = ready ? 1 : 0.75; // lädt der Stoß nach, ist das Licht blasser
    for (const [px, py, w, h] of flame) R('#0c2038', px - 1, py - 1, w + 2, h + 2); // dunkler Rand: auch vor hellen Fenstern lesbar
    for (const [px, py, w, h] of flame) R('#4cb8ec', px, py, w, h);
    R('#a8f0fc', -3, -1, 7, 4); R('#a8f0fc', -2, -3, 5, 2); R('#a8f0fc', -1 + tip, -5, 3, 2); // heller Kern
    R('#f0fcfc', -1, 1, 3, 2);
    if (t % 160 > 6) { R('#103048', -2, -1, 1, 2); R('#103048', 2, -1, 1, 2); } else { R('#103048', -2, 0, 1, 1); R('#103048', 2, 0, 1, 1); } // Augen, blinzeln ab und zu
    ctx.restore();
  }

  // ---------------- ein- und aussteigen ----------------
  function place(p) { // neben den Kopf des Helden, auf der Seite zur Bildmitte (am Rand läge es auf den Ausgangspfeilen)
    const side = p.cx - W.cam.x < View.w / 2 ? 1 : -1;
    x = clamp(p.cx + side * 18, W.cam.x + 8, W.cam.x + View.w - 8); y = clamp(p.y - 8, W.cam.y + 12, W.cam.y + View.fh - 8);
    vx = vy = 0; room = here(); lcx = W.cam.x; trail.length = carry.length = dazed.length = 0;
  }
  function join(i) {
    idx = i; on = true; cool = 30; ring = 0; idle = 0; t = 0; place(W.player); W.spawn(ent = new Wisp());
    Audio8.sfx('teleport', x); W.popup(x, y - 10, tr('wispOn'), '#a8f0fc'); Input.say(tr('wispHelp'), 330);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; W.spawn(new Particle(x, y, Math.cos(a) * 1.4, Math.sin(a) * 1.4, '#a8f0fc', 20, 1, 0)); }
  }
  function leave() {
    if (!on) return;
    for (const e of carry) if (!e.dead) e.landed = false; // was es gerade trug, fällt herunter
    on = false; idx = -1; ent = null; carry.length = dazed.length = trail.length = 0;
    Audio8.sfx('tink', x); W.popup(x, y - 10, tr('wispOff'), '#a8f0fc');
    for (let k = 0; k < 8; k++) W.spawn(new Particle(x, y, rnd(-1.2, 1.2), rnd(-1.6, 0.4), '#8ce8fc', 18, 1, 0.05));
  }
  function reset() { on = false; idx = -1; ent = null; seen = -1; carry.length = dazed.length = trail.length = 0; } // zurück zum Titel (game.js toTitle)

  // ---------------- Lichtstoß (A) und Holen (X) ----------------
  function pulse() {
    cool = COOL; ring = 18;
    for (const e of W.ents) { // Bosse sind Art 'boss' und bleiben unberührt
      if (e.dead || e.kind !== 'enemy' || Math.hypot(e.cx - x, e.cy - y) > REACH + Math.max(e.w, e.h) / 2) continue;
      e.stunT = Math.max(e.stunT || 0, STUN); if (!dazed.includes(e)) dazed.push(e);
    }
    Audio8.sfx('cast', x);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; W.spawn(new Particle(x, y, Math.cos(a) * 2.2, Math.sin(a) * 2.2, '#a8f0fc', 16, 1, 0)); }
  }
  function grab() {
    let n = 0;
    for (const e of W.ents) {
      if (e.dead || e.kind !== 'item' || !(e instanceof Item) || !FETCH.has(e.type) || carry.includes(e) || Math.hypot(e.cx - x, e.cy - y) > GRAB) continue;
      carry.push(e); n++;
    }
    if (n) Audio8.sfx('select', x);
  }

  // ---------------- jedes Spielbild im Schloss (game.js updatePlay, nach Welt und Türen) ----------------
  function tick() {
    if (typeof Castle === 'undefined' || !Castle.on || !W.player) return;
    const ps = pads(), p1 = Input.padIndex, P1 = p1 >= 0 ? ps[p1] : null;
    for (let i = 0; i < 16; i++) p1Last[i] = P1 && down(P1, i) ? 0 : (p1Last[i] || 0) + 1; // wann der Held-Controller denselben Knopf zuletzt drückte
    let gp = null;
    if (on) {
      gp = ps[idx];
      if (!gp || gp.connected === false || idx === p1) { leave(); return; } // Controller weg oder jetzt beim Helden
    } else {
      if (p1 < 0) { seen = -1; return; } // ohne Controller am Helden gehört der erste immer ihm
      for (const q of ps) if (q && q.connected !== false && q.index !== p1) { gp = q; break; }
      if (!gp) { seen = -1; return; }
      if (seen !== gp.index) { seen = gp.index; snap(gp); Input.say(tr('wispJoin'), 300); return; } // zweiter Controller erkannt: Hinweis oben
      // Einsteigen mit einem frischen Druck. Drückt der Held-Controller im selben Moment denselben Knopf, ist es derselbe Controller,
      // den der Browser doppelt meldet (z. B. über Steam): dann nicht einsteigen
      for (let i = 0; i < 16; i++) if (i !== 8 && i !== 9 && down(gp, i) && !prev[i] && p1Last[i] > 3) { snap(gp); join(gp.index); return; }
      snap(gp); return;
    }
    t++;
    const p = W.player;
    if (room !== here()) place(p); // neuer Raum: wieder beim Helden
    else if (Math.abs(W.cam.x - lcx) > View.w) { x += W.cam.x - lcx; trail.length = 0; } // Turm: beim Umrunden springt die Kamera um eine Turmbreite
    lcx = W.cam.x;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, dz = 0.22;
    let ix = Math.abs(ax) > dz ? ax : 0, iy = Math.abs(ay) > dz ? ay : 0;
    if (down(gp, 14)) ix = -1; else if (down(gp, 15)) ix = 1;
    if (down(gp, 12)) iy = -1; else if (down(gp, 13)) iy = 1;
    idle = ix || iy || gp.buttons.some(b => b.pressed) ? 0 : idle + 1;
    if (idle > IDLE) { const hx = p.cx - p.face * 14, hy = p.y + 2; vx += ((hx - x) * 0.05 - vx) * 0.1; vy += ((hy - y) * 0.05 - vy) * 0.1; } // Controller liegt weg: beim Helden bleiben
    else { vx += (ix * SPD - vx) * 0.2; vy += (iy * SPD - vy) * 0.2; }
    x += vx; y += vy;
    if (!ix && !iy) { x += Math.sin(t * 0.05) * 0.15; y += Math.sin(t * 0.07) * 0.12; } // schwebt sanft auf der Stelle
    x = clamp(x, W.cam.x + 8, W.cam.x + View.w - 8); y = clamp(y, W.cam.y + 12, W.cam.y + View.fh - 8);
    if (!(t & 1)) { trail.push({ x, y }); if (trail.length > 6) trail.shift(); }
    if (cool > 0) cool--;
    if (ring > 0) ring--;
    for (let i = dazed.length - 1; i >= 0; i--) if (dazed[i].dead || !(dazed[i].stunT > 0)) dazed.splice(i, 1);
    for (let i = carry.length - 1; i >= 0; i--) { // Funde fliegen zum Helden, auch durch Wände: das Irrlicht trägt sie
      const e = carry[i];
      if (e.dead || !p.alive) { if (!e.dead) e.landed = false; carry.splice(i, 1); continue; }
      const dx = p.cx - e.cx, dy = p.cy - e.cy, d = Math.hypot(dx, dy);
      if (d < 10) { e.collect(p); carry.splice(i, 1); continue; }
      const v = Math.min(d, 4.5); e.x += dx / d * v; e.y += dy / d * v; e.vx = e.vy = 0; e.landed = true; e.pulled = true; e.life = Math.max(e.life, 120);
    }
    if (down(gp, 0) && !prev[0] && cool <= 0) pulse();
    if (down(gp, 2) && !prev[2]) grab();
    if (down(gp, 8) && !prev[8]) { snap(gp); leave(); return; }
    snap(gp);
  }
  function populate(w) { // jeder neue Raum (world.js): das Licht kommt mit
    if (!on) return;
    if (typeof Castle === 'undefined' || !Castle.on) { reset(); return; }
    w.spawn(ent = new Wisp());
  }

  return { tick, populate, reset, at: () => (on ? { x, y } : null), get on() { return on; }, get padIdx() { return on ? idx : -1; } };
})();
