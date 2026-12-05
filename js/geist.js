// Geisterkamera (nur Schloss-Modus): Zehn Traumreste spuken unsichtbar in Räumen des Schlosses. Ritter Wachholder gibt die Kamera
// beim ersten Rasten am Traumfeuer. ↓ + SUB hebt sie ans Auge: Der Held steht still, die Richtung bewegt den Sucher, nur darin
// sind Geister zu sehen. ANGRIFF löst aus, SPRUNG oder SUB senkt die Kamera wieder. Je mittiger der Geist im Bild, desto mehr
// Sterne (1–3) und Gold; mit drei Sternen verbeugt er sich und geht. Geister sind kamerascheu: im Sucher weichen sie langsam aus.
// Fotoalbum: Status, letzte Seite (↑↓ wählt). Gespeichert in den Schloss-Flags: kamera, foto_<id> = Sterne.
// Im Schein des Irrlichts (zweiter Spieler, js/irrlicht.js) schimmern Geister auch ohne Kamera schwach durch.
'use strict';
const Geist = (() => {
  // Raum (wie Kulisse: Name des Zusatzraums oder 'Region:Raum'), Mitte in Kacheln, Farbe des Lakens
  const LIST = [
    { id: 'butler', room: '0:1', x: 46, y: 14.5, col: '#e8f0ff' }, // Eingangshalle, rechts vom Traumfeuer
    { id: 'koch', room: 'kantine', x: 28, y: 14.5, col: '#f4f0ff' },
    { id: 'dichter', room: 'lesezimmer', x: 22, y: 7.5, col: '#e8fff0' },
    { id: 'haeftling', room: 'kerker', x: 42, y: 8, col: '#f0f0f8' },
    { id: 'page', room: 'hotel', x: 48, y: 14.5, col: '#fff0ec' },
    { id: 'diva', room: 'theater', x: 62, y: 17, col: '#fff0fc' }, // über dem Balkon
    { id: 'uhrmacher', room: 'pendelhalle', x: 100, y: 14.5, col: '#fff8e8' },
    { id: 'astronom', room: 'planetarium', x: 58, y: 26.5, col: '#e8f0ff' },
    { id: 'gaertnerin', room: 'orangerie', x: 16, y: 7.5, col: '#f0ffe8' },
    { id: 'frieda', room: 'eiskeller', x: 40, y: 7.5, col: '#e8fcff' },
  ];
  const FW = 72, FH = 54, GOLD = [0, 100, 200, 400]; // Sucher (Bildpunkte), Gold je Sterne-Stufe (ein besseres Foto zahlt die Differenz)
  const OY = 32; // die Spielwelt liegt unter der 32 Bildpunkte hohen Anzeige (world.js: translate(0, 32)): Bild-y = Welt-y − cam.y + OY
  let on = false, fx = 0, fy = 0, cool = 0, flash = 0, shot = null, giveT = 0, sel = 0, air = 0;
  const F = () => (typeof Castle !== 'undefined' && Castle.on && Castle.flags) || {};
  const has = () => !!F().kamera;
  const stars = (id) => F()['foto_' + id] || 0;
  const count = () => LIST.filter(d => stars(d.id) > 0).length;
  const vh = () => View.h || 240;

  // ---------------- Der Geist: unsichtbar, schwebt in einer ruhigen Acht um seinen Platz ----------------
  class Spuk extends Ent {
    constructor(d, x, y) { super(x - 9, y - 12, 18, 24); this.kind = 'fx'; this.noShadow = true; this.noWrap = true; this.d = d; this.ax = x; this.ay = y; this.ph = Math.random() * 6; this.ox = 0; this.oy = 0; this.pose = 0; this.leave = 0; }
    update() {
      this.t++;
      if (this.leave > 0 && ++this.leave > 70) { this.dead = true; return; }
      if (this.pose > 0) { this.pose--; return; } // posiert fürs Foto
      const k = this.t * 0.012 + this.ph;
      if (on) { // kamerascheu: im Sucher weicht er langsam vom Mittelpunkt weg
        const dx = this.cx - W.cam.x - fx, dy = this.cy - W.cam.y + OY - fy;
        if (Math.abs(dx) < FW / 2 + 8 && Math.abs(dy) < FH / 2 + 8) { const n = Math.hypot(dx, dy) || 1; this.ox += dx / n * 0.3; this.oy += dy / n * 0.08; }
      }
      this.ox = clamp(this.ox * 0.995, -64, 64); this.oy = clamp(this.oy * 0.995, -14, 14); // kaum nach oben/unten: sonst flieht er aus dem Bereich, den der Sucher erreicht
      this.x = this.ax + Math.sin(k) * 22 + this.ox - 9; this.y = this.ay + Math.sin(k * 2) * 7 + this.oy - this.leave * 0.6 - 12;
    }
    draw() { } // sichtbar nur im Sucher (Geist.draw)
  }

  // ---------------- Zeichnen: Laken mit Wellensaum, Gesicht, dazu das Erkennungszeichen ----------------
  function drawSpuk(ctx, d, x, y, t, a, pose) {
    x = Math.round(x + (d.id === 'frieda' && (t >> 1) % 2 ? 1 : 0)); y = Math.round(y);
    const R = (c, px, py, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); }, bob = Math.round(Math.sin(t * 0.08) * 1.5);
    ctx.save(); ctx.globalAlpha = a;
    ctx.globalAlpha = a * 0.25; ctx.fillStyle = '#a8d0ff'; ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = a; // Schimmer
    ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(x, y - 4, 9, Math.PI, 0); ctx.lineTo(x + 9, y + 8);
    for (let i = 1; i <= 6; i++) ctx.lineTo(x + 9 - i * 3, y + 8 + ((i + (t >> 3)) % 2 ? 3 : 0));
    ctx.closePath(); ctx.fill();
    R('rgba(255,255,255,0.55)', -6, -10, 2, 5); R('rgba(120,140,190,0.35)', 4, -2, 4, 9); // Glanz links, Schatten rechts
    const E = '#18203a';
    if (pose) { R(E, -5, -7, 3, 1); R(E, 2, -7, 3, 1); R(E, -4, -6, 1, 2); R(E, 3, -6, 1, 2); R(E, -2, -2, 4, 3); } // erschrocken: Brauen hoch, Mund auf
    else { R(E, -4, -6, 2, 3); R(E, 2, -6, 2, 3); R(E, -1, -1, 2, 2); }
    switch (d.id) {
      case 'butler': R('#101018', -4, 2, 3, 3); R('#101018', 1, 2, 3, 3); R('#3a3a4c', -1, 3, 2, 1); R('#d8dce8', 8, 1 + bob, 11, 1); R('#fcfcfc', 11, -2 + bob, 4, 3); R('#fcfcfc', 15, -1 + bob, 1, 1); if ((t >> 4) % 2) R('rgba(255,255,255,0.6)', 12, -5 + bob - ((t >> 3) % 2), 1, 2); break;
      case 'koch': R('#fcfcfc', -6, -17, 12, 5); R('#fcfcfc', -6, -21, 5, 5); R('#fcfcfc', 1, -21, 5, 5); R('#fcfcfc', -2, -23, 4, 4); R('#a8a8b8', 10, -7 + bob, 1, 11); R('#a8a8b8', 8, 3 + bob, 5, 2); break;
      case 'dichter': for (const [px, py] of [[-9, -8], [-8, -11], [-5, -13], [-1, -14], [3, -13], [6, -11], [8, -8]]) R('#58b858', px, py, 2, 2); R('#fcfcfc', 10, -12 + bob, 2, 9); R('#e8d8b0', 11, -3 + bob, 1, 4); break;
      case 'haeftling': R('rgba(40,40,70,0.55)', -8, 1, 17, 1); R('rgba(40,40,70,0.55)', -8, 4, 17, 1); R('rgba(40,40,70,0.55)', -8, 7, 17, 1); for (let i = 0; i < 4; i++) R('#6c6c7c', 6 + i * 2, 10 + i, 1, 1); R('#2c2c38', 13, 13, 6, 5); R('#5c5c6c', 14, 13, 2, 1); break;
      case 'page': R('#c83c28', -4, -16, 8, 4); R('#f8b800', -4, -13, 8, 1); R('#f8b800', -1, -17, 2, 1); R('#8c5a2c', 9, 2 + bob, 10, 7); R('#c8a060', 12, 0 + bob, 4, 2); R('#5c3818', 9, 5 + bob, 10, 1); break;
      case 'diva': R('#c8c8d8', -7, -15, 14, 4); R('#f0e8d0', -10, -20, 2, 7); R('#f0e8d0', 8, -20, 2, 7); R('#f8d048', -10, -9, 2, 13); R('#f8d048', 8, -9, 2, 13); if (!pose) R(E, -2, -2, 4, 4);
        { const n = (t >> 2) % 24; ctx.globalAlpha = a * (1 - n / 24); R('#fce0a8', 12 + (n >> 2), -12 - n, 1, 5); R('#fce0a8', 10 + (n >> 2), -8 - n, 3, 2); ctx.globalAlpha = a; } break;
      case 'uhrmacher': R('#f8d048', 1, -8, 4, 1); R('#f8d048', 1, -3, 4, 1); R('#f8d048', 0, -7, 1, 4); R('#f8d048', 5, -7, 1, 4); R('#f8d048', 5, -3, 1, 7);
        { const wx = 5 + Math.round(Math.sin(t * 0.09) * 4); R('#f8d048', wx - 2, 4, 5, 5); R('#fcfcfc', wx - 1, 5, 3, 3); R(E, wx, 5, 1, 2); } break;
      case 'astronom': ctx.fillStyle = '#3c4cc8'; ctx.beginPath(); ctx.moveTo(x - 9, y - 11); ctx.lineTo(x + 9, y - 11); ctx.lineTo(x + 3, y - 27); ctx.closePath(); ctx.fill();
        R('#f8d048', -2, -17, 1, 1); R('#f8d048', 2, -21, 1, 1); R('#f8d048', 0, -14, 1, 1); R('#b08238', 8, -10 + bob, 10, 3); R('#e4b866', 17, -11 + bob, 2, 5); R('#5c3818', 7, -10 + bob, 2, 3); break;
      case 'gaertnerin': R('#e8c060', -12, -13, 24, 2); R('#e8c060', -6, -18, 12, 6); R('#c83c28', -6, -14, 12, 1); R('#58a868', 9, 1 + bob, 8, 6); R('#58a868', 16, -1 + bob, 5, 1); R('#58a868', 10, -1 + bob, 1, 2);
        for (let i = 0; i < 2; i++) R('#8cd0fc', 21, ((t >> 1) + i * 4) % 8 + bob, 1, 2); break;
      case 'frieda': R('#d83c3c', -8, 1, 17, 3); R('#d83c3c', 4, 3, 3, 8); R('#f8f8f8', -11, -9, 3, 5); R('#f8f8f8', 8, -9, 3, 5); R('#a8a8b8', -9, -12, 18, 1); R('#c8f0fc', -12, 8, 1, 1); R('#c8f0fc', 12, 9, 1, 1); break;
    }
    ctx.restore();
  }
  function star(ctx, x, y, full) { // kleiner Stern 5×5
    const c = full ? '#f8d048' : '#3c3448'; ctx.fillStyle = c; ctx.fillRect(x + 2, y, 1, 5); ctx.fillRect(x, y + 2, 5, 1); ctx.fillRect(x + 1, y + 1, 3, 3);
  }

  // ---------------- Kamera: heben, zielen, auslösen ----------------
  function open() {
    const p = W.player; on = true; cool = 10;
    fx = clamp(p.cx - W.cam.x + p.face * 70, FW / 2 + 4, View.w - FW / 2 - 4); fy = clamp(p.cy - W.cam.y + OY - 24, 34 + FH / 2, vh() - FH / 2 - 4);
    Audio8.sfx('latch');
  }
  function close() { on = false; Audio8.sfx('klack'); }
  function focus(entities) {
    let best = null, bd = 1e9;
    for (const g of entities) {
      if (!(g instanceof Spuk) || g.dead || g.leave) continue;
      const dx = Math.abs(g.cx - W.cam.x - fx), dy = Math.abs(g.cy - W.cam.y + OY - fy);
      if (dx < FW / 2 && dy < FH / 2) { const n = Math.hypot(dx, dy); if (n < bd) { bd = n; best = g; } }
    }
    return best && { ghost: best, grade: bd < 9 ? 3 : bd < 20 ? 2 : 1 };
  }
  function snap() {
    cool = 40; flash = 8; Audio8.sfx('shutter'); Input.rumble(0.15, 0.3, 90);
    const target = focus(W.ents);
    if (!target) { shot = { miss: true, t: 100 }; return; }
    const best = target.ghost, st = target.grade, id = best.d.id, old = stars(id), first = !old;
    const portrait = { d: best.d, frame: best.t, posed: best.pose > 0 };
    best.pose = 50;
    if (st <= old) { shot = { id, st, portrait, t: 150, gold: 0 }; Audio8.sfx('tink'); return; }
    const gold = GOLD[st] - GOLD[old] + (first ? 100 : 0), f = F(); f['foto_' + id] = st; Castle.setFlag('kamera'); // speichert mit
    W.score += gold; W.popup(W.player.cx, W.player.y - 10, '+' + gold + ' G', '#f8b800');
    shot = { id, st, portrait, t: 170, gold }; Audio8.sfx(st === 3 ? 'bigItem' : 'chime'); Audio8.sfx('money');
    if (st === 3) best.leave = 1; // zufrieden: verbeugt sich und geht
  }
  // Der Held soll stillstehen, solange die Kamera oben ist: Vor dem Weltschritt bekommt er keine Tasten (eat), danach kommt die
  // echte Tastenlage zurück (post, game.js nach Welt, Türen und Aufzügen). Sonst hielte input.js eine gehaltene Taste im nächsten Bild für frisch gedrückt.
  const KEYS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'sub', 'dash'];
  let saved = null;
  function eat() { saved = {}; for (const k of KEYS) { saved[k] = Input.held[k]; Input.held[k] = false; Input.pressed[k] = false; } }
  function post() { if (!saved) return; for (const k of KEYS) Input.held[k] = saved[k]; saved = null; }
  function step(P) { // jedes Spielbild (Zustand play, Schloss), vor der Welt: gehört die Eingabe gerade der Kamera?
    if (flash > 0) flash--;
    if (shot && --shot.t <= 0) shot = null;
    if (giveT > 0 && --giveT === 0 && typeof Traum !== 'undefined') { Traum.banner(tr('camGot'), tr('camGotSub'), true); Audio8.sfx('bigItem'); }
    const p = W.player;
    if (!on) {
      if (P.sub && Input.held.down && has() && p.alive && p.onGround && p.state === 'normal' && !(p.batForm || p.mistForm || p.wolfForm) && !Castle.talk) { open(); eat(); }
      return;
    }
    air = p.onGround ? 0 : air + 1; // auf einem Aufzug kurz ohne Boden: Kamera bleibt oben
    if (!p.alive || p.state !== 'normal' || air > 6 || Castle.talk) { on = false; return; }
    const H = Input.held, sp = H.left !== H.right && H.up !== H.down ? 2.6 * Math.SQRT1_2 : 2.6;
    fx = clamp(fx + ((H.right ? 1 : 0) - (H.left ? 1 : 0)) * sp, FW / 2 + 4, View.w - FW / 2 - 4);
    fy = clamp(fy + ((H.down ? 1 : 0) - (H.up ? 1 : 0)) * sp, 34 + FH / 2, vh() - FH / 2 - 4);
    p.face = fx >= p.cx - W.cam.x ? 1 : -1;
    if (cool > 0) cool--;
    if (P.attack && cool <= 0) snap();
    else if (P.jump || P.sub) close();
    eat(); // der Held steht still (auch im Bild, in dem die Kamera sinkt: der Sprung zum Schließen soll nicht springen)
  }
  function give() { if (typeof Castle === 'undefined' || !Castle.on || has() || giveT) return; Castle.setFlag('kamera'); giveT = 220; } // Banner und Fanfare erst nach dem Banner des Traumfeuers

  // ---------------- Bild: Sucher, Ergebnis, Hinweis auf Geister im Raum ----------------
  function drawShot(ctx) {
    const cx = View.cx, y = vh() - 50, a = clamp(shot.t / 20, 0, 1); // unten, über der Hilfezeile: oben stehen schon Hinweise und Banner
    ctx.save(); ctx.globalAlpha = a;
    if (shot.miss) Font.draw(ctx, tr('camMiss'), cx, y, '#a8b8d8', { align: 'center', shadow: '#000' });
    else {
      const nm = tr('geist_' + shot.id), w1 = Font.width(nm) + 22; // Name, dahinter die Sterne
      const l2 = shot.gold ? (shot.st === 3 ? tr('camBest') : '+' + shot.gold + ' G') : tr('camSame'), c2 = shot.gold ? (shot.st === 3 ? '#58f898' : '#f8b800') : '#8c9cc8';
      const w = Math.min(View.w - 46, Math.max(w1, Font.width(l2))), tx = cx + 15;
      const left = Math.round(tx - w / 2 - 33);
      ctx.fillStyle = 'rgba(4,6,14,0.87)'; ctx.fillRect(left, y - 6, w + 38, 31);
      ctx.fillStyle = '#e9dfc7'; ctx.fillRect(left + 2, y - 5, 27, 29);
      ctx.fillStyle = '#26354c'; ctx.fillRect(left + 4, y - 3, 23, 22);
      ctx.save(); ctx.beginPath(); ctx.rect(left + 4, y - 3, 23, 22); ctx.clip();
      ctx.translate(left + 14, y + 9); ctx.scale(0.58, 0.58);
      drawSpuk(ctx, shot.portrait.d, 0, 0, shot.portrait.frame, a, shot.portrait.posed); ctx.restore();
      Font.draw(ctx, nm, tx - 11, y, '#e8f0ff', { align: 'center', shadow: '#000' });
      for (let i = 0; i < 3; i++) star(ctx, Math.round(tx + w1 / 2 - 18 + i * 6), y + 1, i < shot.st);
      Font.draw(ctx, l2, tx, y + 11, c2, { align: 'center', shadow: '#000', fit: w });
    }
    ctx.restore();
  }
  function draw(ctx) {
    if (!Castle.on || !W.player) return;
    const vw = View.w, H = vh(), cam = W.cam, ghosts = [];
    for (const e of W.ents) if (e instanceof Spuk && !e.dead) ghosts.push(e);
    const fade = (g) => g.leave ? 0.85 * (1 - g.leave / 70) : 0.85;
    if (!on) {
      const wisp = typeof Irrlicht !== 'undefined' && Irrlicht.at ? Irrlicht.at() : null;
      if (wisp && ghosts.length) { // im Schein des Irrlichts schimmern Geister schwach
        ctx.save(); ctx.beginPath(); ctx.arc(Math.round(wisp.x - cam.x), Math.round(wisp.y - cam.y + OY), 56, 0, Math.PI * 2); ctx.clip();
        for (const g of ghosts) drawSpuk(ctx, g.d, g.cx - cam.x, g.cy - cam.y + OY, g.t, fade(g) * 0.4, false);
        ctx.restore();
      }
      if (has() && ghosts.length) { // Kamera-Zeichen in der Symbolreihe unter der Anzeige (hinter Mahlzeit und Ständchen, game.js drawHud):
        // glimmt, wenn ein Geist im Raum ist, heller und schneller, je näher er ist
        const p = W.player; let d = 1e9; for (const g of ghosts) d = Math.min(d, Math.hypot(g.cx - p.cx, g.cy - p.cy));
        const k = clamp(1 - d / 240, 0, 1), pulse = 0.5 + 0.5 * Math.sin(W.frame * (0.06 + k * 0.16));
        const bf = Castle.buffInfo && Castle.buffInfo(), sv = Castle.sereInfo && Castle.sereInfo(), x = 3 + (bf ? 47 : 0) + (sv ? 37 : 0), y = Castle.testing ? 44 : 35;
        ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(x, y, 17, 9);
        ctx.globalAlpha = 0.45 + 0.3 * k + 0.25 * pulse * k;
        ctx.fillStyle = '#5c5c6c'; ctx.fillRect(x + 3, y + 1, 4, 1); // Blitzschuh
        ctx.fillStyle = '#3c3c4c'; ctx.fillRect(x + 2, y + 2, 13, 6); ctx.fillStyle = '#1c1c28'; ctx.fillRect(x + 3, y + 3, 11, 4);
        ctx.fillStyle = k > 0.2 ? '#8cf0fc' : '#4c7c9c'; ctx.fillRect(x + 7, y + 3, 4, 4); ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x + 8, y + 4, 1, 1);
        ctx.restore();
      }
      if (shot) drawShot(ctx);
      return;
    }
    const x0 = Math.round(fx - FW / 2), y0 = Math.round(fy - FH / 2), top = 32;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,14,0.5)'; // außerhalb des Suchers dunkler
    ctx.fillRect(0, top, vw, y0 - top); ctx.fillRect(0, y0 + FH, vw, H - y0 - FH); ctx.fillRect(0, y0, x0, FH); ctx.fillRect(x0 + FW, y0, vw - x0 - FW, FH);
    ctx.beginPath(); ctx.rect(x0, y0, FW, FH); ctx.clip();
    ctx.fillStyle = 'rgba(120,180,255,0.12)'; ctx.fillRect(x0, y0, FW, FH); // Geistersicht
    for (const g of ghosts) drawSpuk(ctx, g.d, g.cx - cam.x, g.cy - cam.y + OY, g.t, fade(g), g.pose > 0);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${(flash / 8 * 0.7).toFixed(2)})`; ctx.fillRect(x0, y0, FW, FH); }
    ctx.restore();
    const C = '#e8f0ff', L = 9; ctx.fillStyle = C; // Ecken, Mittelkreuz
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x0 + FW - 1, y0, -1, 1], [x0, y0 + FH - 1, 1, -1], [x0 + FW - 1, y0 + FH - 1, -1, -1]]) { ctx.fillRect(sx > 0 ? cx : cx - L + 1, cy, L, 1); ctx.fillRect(cx, sy > 0 ? cy : cy - L + 1, 1, L); }
    ctx.fillRect(Math.round(fx) - 3, Math.round(fy), 7, 1); ctx.fillRect(Math.round(fx), Math.round(fy) - 3, 1, 7);
    const target = focus(ghosts);
    if (target) {
      ctx.fillStyle = '#162036'; ctx.fillRect(x0 + FW - 24, y0 + 2, 22, 9);
      for (let i = 0; i < 3; i++) star(ctx, x0 + FW - 22 + i * 7, y0 + 4, i < target.grade);
    }
    ctx.fillStyle = '#1c1c28'; ctx.fillRect(x0, y0 + FH + 3, FW, 3); ctx.fillStyle = cool > 0 ? '#7c5c2c' : '#f8d048'; ctx.fillRect(x0 + 1, y0 + FH + 4, Math.round((FW - 2) * (1 - cool / 40)), 1); // Blitz lädt
    if ((W.frame >> 5) % 2) { ctx.fillStyle = '#fc3c3c'; ctx.fillRect(x0 + 4, y0 + 4, 3, 3); }
    const p = W.player, hx = Math.round(p.cx - cam.x + p.face * 5), hy = Math.round(p.y - cam.y + OY + 9); // die Kamera vor dem Gesicht
    ctx.fillStyle = '#2c2c38'; ctx.fillRect(hx - 4, hy, 8, 5); ctx.fillStyle = '#8cd0fc'; ctx.fillRect(hx + (p.face > 0 ? 2 : -3), hy + 1, 2, 3);
    Font.draw(ctx, tr('camHelp'), View.cx, H - 12, '#c8d8f0', { align: 'center', shadow: '#000', fit: vw - 16 });
    if (shot) drawShot(ctx);
  }

  // ---------------- Fotoalbum (Status, letzte Seite) ----------------
  function wrap(text, maxW) { const out = []; let line = ''; for (const w of String(text).split(' ')) { const t = line ? line + ' ' + w : w; if (Font.width(t) > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
  function albumInput(P) { if (P.up || P.down) { sel = clamp(sel + (P.down ? 1 : -1), 0, LIST.length - 1); Audio8.sfx('select'); } }
  function drawAlbum(ctx, t) {
    const cx = View.cx, w = View.w, lx = Math.max(12, cx - 160), rx = Math.min(w - 12, cx + 160);
    if (!has()) { wrap(tr('fotoNoCam'), rx - lx).forEach((l, i) => Font.draw(ctx, l, cx, 96 + i * 11, '#a8b8d8', { align: 'center', shadow: '#000' })); return; }
    Font.draw(ctx, tr('fotoCount', count(), LIST.length), cx, 34, '#a8d8fc', { align: 'center', shadow: '#000' });
    LIST.forEach((d, i) => {
      const y = 47 + i * 12.6, st = stars(d.id), cur = i === sel;
      if (cur && (t >> 4) & 1) { ctx.fillStyle = 'rgba(140,200,252,0.16)'; ctx.fillRect(lx - 3, y - 2, rx - lx + 6, 11); }
      if (st) { ctx.save(); ctx.translate(lx + 6, y + 4); ctx.scale(0.42, 0.42); drawSpuk(ctx, d, 0, 0, t, 1, false); ctx.restore(); }
      else Font.draw(ctx, '?', lx + 4, y, '#5c6c8c');
      Font.draw(ctx, st ? tr('geist_' + d.id) : '???', lx + 16, y, st ? (cur ? '#fcfcfc' : '#e8f0ff') : '#6c7c9c', { shadow: '#000', fit: rx - lx - 40 });
      for (let k = 0; k < 3; k++) star(ctx, rx - 18 + k * 6, y + 1, k < st);
    });
    const d = LIST[sel], st = stars(d.id), text = st ? tr('geistD_' + d.id) : tr('fotoWhere', tr('geistO_' + d.id));
    wrap(text, rx - lx).slice(0, 2).forEach((l, i) => Font.draw(ctx, l, cx, 178 + i * 11, st ? '#fce0a8' : '#8c9cc8', { align: 'center', shadow: '#000' }));
  }

  function populate(w) {
    on = false; shot = null; // neuer Raum: Kamera unten, altes Ergebnis weg
    if (typeof Castle === 'undefined' || !Castle.on) return;
    const st = Levels.STAGES[w.stage], key = w.room.side || (st.id + ':' + w.roomIdx);
    for (const d of LIST) if (d.room === key && stars(d.id) < 3) w.spawn(new Spuk(d, d.x * T, d.y * T));
  }
  return { LIST, populate, step, post, draw, give, has, count, total: LIST.length, albumInput, drawAlbum, get on() { return on; }, get showingPhoto() { return !!shot; }, get finder() { return on ? { x: fx, y: fy } : null; }, drawSpuk };
})();
