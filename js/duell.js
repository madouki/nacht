// Bosskämpfe: gemeinsame Schicht für alle Bosse, ohne ihre eigenen Abläufe anzufassen.
// – Taumel: Treffer (und Perfekt-Ausweichen, Konter) füllen die gelbe Leiste unter der Bossleiste. Ist sie voll, steht der Boss zwei
//   Sekunden benommen da: sein Ablauf, seine Helfer und alle Geschosse halten an, Treffer kommen schneller und härter durch.
// – Letztes Aufgebot: unter einem Viertel der Energie wird der Boss sichtbar wütend und rund 12 % schneller.
// – Finisher: der letzte Treffer friert das Bild ein (Blutmond, Goldstrahlen, Silhouetten mit Randlicht, dann Tusche mit roter Sonne, glühender Schnitt), danach läuft der Tod des Bosses.
// – Kampfakte: nach dem Sieg ein kleiner Bericht mit Zeit, kassierten Treffern, Taumeln, Rang (S bis C) und Bonusgold.
// – Ansagen: vor jedem großen Angriff hält der Boss kurz inne und blitzt auf, ein Ring zieht sich um ihn zusammen; Sturzflüge zeigen
//   ihre Bahn, Sprünge und Stürze den Einschlag am Boden. Alle Bosse sprechen damit dieselbe Bildsprache.
'use strict';

const Duell = (() => {
  const STUN = 120, NEED0 = 10, NEED_UP = 5, NEED_MAX = 20, LAST_AT = 0.25, IMP = 24, REP = 480, PANEL = 172;
  const RANKS = ['C', 'B', 'A', 'S'], BONUS = [0, 0.1, 0.25, 0.5];
  const INK = { S: '#f8d848', A: '#7cdcfc', B: '#c8c8d8', C: '#c89878' };
  const FACE = {
    S: ['#fcfcfc', '#fcf4b8', '#fce070', '#f8d848', '#f8b800', '#c88000', '#7c4c00'], A: ['#fcfcfc', '#d8f4fc', '#a4e4fc', '#7cdcfc', '#3cbcfc', '#0078c8', '#004478'],
    B: ['#fcfcfc', '#ececf4', '#d8d8e4', '#c8c8d8', '#a0a0b4', '#74748c', '#484860'], C: ['#fcecd8', '#f0d8bc', '#e0c0a0', '#c89878', '#a87858', '#7c5438', '#503420'],
  };
  let imp = null, rep = null;
  // Ansagen je Boss und Zustand: [Bilder Innehalten, Markierung]. 0 Bilder: der Boss holt ohnehin sichtbar aus, es kommt nur das Zeichen dazu
  const TELL = {
    GiantBat: { swoop: [24, 'line'], shoot: [16] },
    GiantSkeleton: { throw: [14], jump: [16] },
    Count: { open: [10] },
    Medusa: { aim: [0], coil: [0], warn: [0], spit: [12], gaze: [12], heads: [12] },
    SunWarden: { charge: [0], leap: [14], bolts: [12] },
    Amtsschimmel: { raise: [0], snort: [0], rear: [0] },
    Schreibtisch: { jump: [14], chair: [12], drawers: [12], stamps: [12] },
    ManTrap: { attack: [14], roots: [14] },
    Kuckucksuhr: { out: [0] },
    GolemBoss: { charge: [0], crouch: [0], raise: [0], roar: [0] },
    IceWitch: { shards: [14], rain: [14], swoop: [18, 'line'], summon: [10] },
    Reisswolf: { howl: [0], wind: [0], suck: [10], spit: [12] },
    Awakened: { charge: [14], slamUp: [0] },
    MannImMond: { quake: [14], rain: [12], sickle: [14], blowWind: [0], cheese: [12] },
    Frankiermaschine: { roll: [16], salvo: [14], jump: [14] },
    Sternbild: { swipeWind: [0], chargeWind: [0], stingWind: [0], volley: [12], slamUp: [0], rain: [12] },
    Conductor: { raise: [0], swing: [12], whistle: [12] },
    Doppel: { atk: [0] },
    Hauptmann: { wind: [14], bashWind: [14, 'line'], leapWind: [14] },
    Kettenhund: { crouch: [14], barkWind: [10] },
    AnglerFisch: { tell: [14], puff: [10] },
    Primadonna: { spotWind: [12], aria: [10] },
    Vitrina: { slap: [8] },
    Kunibert: { gulpWind: [10], hangers: [10] },
    Kasimir: { aim: [14], crow: [10] },
    Gustav: { alert: [10], tail: [10] },
    Waldemar: { windup: [14, 'line'], rear: [12], throw: [10], clap: [0] },
    Theobald: { throw: [12], swing: [10], hands: [12] },
    Granitus: { aimL: [14, 'line'], aimH: [14, 'line'], leap: [12] },
    Lunatus: { roll: [20], hop: [12], juggle: [10] },
    TentacleBoss: { aim: [0], coil: [0], warn: [0], spit: [0] },
  };
  // Sprünge mit eigener Bahn: der Boden zeigt, wo der Boss wirklich aufkommt (g: Schwerkraft, m: Abstand zur Arenawand, k: Tempo im Endspurt)
  const LEAP = { GiantSkeleton: { st: 'jump' }, SunWarden: { st: 'leap', vy: -6.4, reach: 52, max: 2.6 }, Frankiermaschine: { st: 'jump', g: 0.24, m: 56, k: (b) => (b.ph2 ? 1.3 : 1) }, Schreibtisch: { st: 'jump', g: 0.26, m: 64, k: (b) => (b.phase >= 3 ? 1.3 : 1), base: (b) => (b.phase >= 3 ? b.leg * 0.95 : 0) } };
  const TELL_SHOW = 24;
  const tellKey = (b) => b.arms ? ([...b.arms, b.burst].map(a => a && a.state).find(s => s === 'aim' || s === 'coil' || s === 'warn' || s === 'spit') || '') : b.atkT ? 'atk' : b.state; // Krake: seine Arme, Doppelgänger: sein Hieb

  const rec = (b) => b.du || (b.du = { t: 0, g: 0, need: NEED0, idle: 0, stun: 0, n: 0, last: false, hits0: (W.stats && W.stats.hits) || 0 });
  const stunned = (b) => !!(b && b.du && b.du.stun > 0 && !b.dying);
  const holding = () => stunned(W.boss);

  // Wo der Kopf des Bosses im Bild steht (Sterne, Sprüche): aus der zuletzt gezeichneten Figur, immer innerhalb des Bildes
  function head(b) {
    const r = b.lastDraw; let x = b.cx, y = b.y;
    if (r && r.s && r.s.w && Number.isFinite(r.x) && Number.isFinite(r.y) && Math.abs(r.x + r.s.w / 2 - b.cx) < 200) { x = r.x + r.s.w / 2; y = Math.min(y, r.y); }
    return { x: clamp(x, W.cam.x + 30, W.cam.x + View.w - 30), y: clamp(y, W.cam.y + 26, W.cam.y + 176) };
  }

  function stagger(b, d) {
    d.stun = d.len = STUN; d.n++; d.g = 0; d.idle = 0; d.free = false; d.mul = 0;
    const h = head(b);
    W.hitstop = Math.max(W.hitstop, 9); W.shake = Math.max(W.shake, 14); W.flash = Math.max(W.flash, 4);
    W.spawn(new Shock(h.x, h.y + 14, 70, '#fcd070', 4));
    W.popup(h.x, h.y - 8, tr('duelLine' + ((d.n - 1) % 4)), '#fce0a8');
    Game.shout('duelStun');
    Audio8.sfx('crumble', b.cx); Audio8.sfx('charge'); Input.rumble(0.8, 0.6, 320);
    if (typeof Castle !== 'undefined' && Castle.on && Castle.flags && !Castle.flags.duel_tip) { Castle.setFlag('duel_tip'); Game.note('duelTip'); }
  }
  // Taumel, den die Umgebung auslöst (js/wuerze.js: Kronleuchter, Spiegel, Sonnenlicht): die Leiste behält ihren Stand und wird nicht schwerer.
  // mul: so hart kommen Treffer dabei durch (sonst wie üblich)
  function daze(b, n, mul) {
    if (!b || b.dead || b.dying) return;
    const d = rec(b);
    if (d.stun > 0) { if (n > d.stun) d.stun = d.len = n; if (mul) d.mul = mul; return; }
    d.stun = d.len = n; d.n++; d.idle = 0; d.free = true; d.mul = mul || 0;
    const h = head(b);
    W.hitstop = Math.max(W.hitstop, 7); W.shake = Math.max(W.shake, 10);
    W.spawn(new Shock(h.x, h.y + 14, 60, '#fcd070', 4)); Audio8.sfx('crumble', b.cx); Input.rumble(0.6, 0.5, 260);
  }
  function wake(b, d) { // kurz unverwundbar: was während des Taumels neben dem Helden in der Luft stand, trifft nicht aus dem Nichts
    if (!d.free) d.need = Math.min(NEED_MAX, d.need + NEED_UP);
    d.free = false; d.mul = 0;
    const p = W.player; if (p) p.inv = Math.max(p.inv, 40);
    W.spawn(new Shock(b.cx, b.cy, 46, '#fce0a8', 3)); Audio8.sfx('whoosh', b.cx);
  }
  function struck(b, n = 1) {
    if (!b || b.dying) return;
    const d = rec(b); d.idle = 0;
    if (d.stun > 0) return;
    d.g += n * (b.stunGain || 1); if (d.g >= d.need) stagger(b, d);
  }
  const bonus = (n) => { if (W.boss && !W.boss.holdIntro) struck(W.boss, n); };

  // Von der Spielschleife je Boss und Schritt gefragt: true = dieser Boss steht gerade und bekommt keinen eigenen Schritt
  function hold(b) {
    const d = b.du; if (!d) return false;
    if (d.stun <= 0) return announce(b, d);
    if (b.dying) { d.stun = 0; return false; }
    d.stun--;
    if (b.flashT > 0) b.flashT--; if (b.invT > 0) b.invT--;
    if (d.stun % 30 === 29) b.flashT = Math.max(b.flashT, 4);
    if (d.stun === 0) wake(b, d);
    return true;
  }
  // Ansage: neuer Zustand aus der Tabelle → kurz innehalten (der Boss blitzt), das Zeichen bleibt, bis der Angriff läuft
  function announce(b, d) {
    if (b.dying || b.holdIntro) { d.tell = null; return false; }
    const key = tellKey(b);
    if (key !== d.ts) {
      d.ts = key;
      const e = (TELL[b.constructor.name] || {})[key];
      if (e) { d.tell = { t: 0, n: Math.round(e[0] * (d.last ? 0.7 : 1)), show: Math.max(TELL_SHOW, e[0]), mark: e[1] }; Audio8.sfx('tell', b.cx); }
      else d.tell = null;
    }
    const A = d.tell; if (!A) return false;
    if (++A.t > A.show) { d.tell = null; return false; }
    if (A.t > A.n) return false;
    if (A.t === 1 || A.t === 13) b.flashT = Math.max(b.flashT || 0, 3);
    return true;
  }

  function tick() {
    if (rep) { rep.t++; if (rep.t === 70) { Audio8.sfx('stamp'); W.shake = Math.max(W.shake, 6); Input.rumble(0.5, 0.5, 220); if (rep.bonus) Audio8.sfx('money'); } if (rep.t > REP) rep = null; }
    const b = W.boss; if (!b || b.dead || b.dying || b.holdIntro) return;
    const d = rec(b); d.t++;
    if (d.stun <= 0 && d.g > 0 && b.vulnerable() && ++d.idle > 200 && d.idle % 30 === 0) d.g = Math.max(0, d.g - 1); // wer ablässt, verliert den Druck langsam wieder (solange der Boss gar nicht treffbar ist, bleibt er)
    if (!d.last && b.hp <= b.maxHp * LAST_AT) {
      d.last = true; const h = head(b);
      W.flash = Math.max(W.flash, 6); W.shake = Math.max(W.shake, 16); W.spawn(new Shock(h.x, h.y + 16, 100, '#e83c20', 5));
      W.popup(h.x, h.y - 8, tr('duelLast'), '#fc7460'); Audio8.sfx('roar'); Input.rumble(0.7, 0.4, 400);
    }
    if (d.last && d.stun <= 0) {
      if (W.frame % 5 === 0 && !View.lite) { const h = head(b); W.spawn(new Particle(h.x + rnd(-22, 22), h.y + rnd(0, 46), rnd(-0.3, 0.3), rnd(-1.5, -0.5), W.frame % 2 ? '#fc7460' : '#f8b800', 30, 1, -0.01)); }
      if (W.frame % 8 === 0 && !(W.slowT > 0)) b.update(); // jeder achte Schritt doppelt
    }
  }

  // ---------------- Finisher ----------------
  function finish(b) {
    const p = W.player, r = b.lastDraw;
    imp = { f: W.frame, x: b.cx, y: b.cy, boss: r && r.s && r.s.c ? { ...r } : null, hero: p && p.rimDraw && p.rimDraw.s && p.rimDraw.s.c ? { ...p.rimDraw } : null };
    W.hitstop = Math.max(W.hitstop, IMP); W.cinema = Math.max(W.cinema, 100);
    Audio8.sfx('crack'); Audio8.sfx('boom'); Input.rumble(1, 1, 420);
  }
  const sils = new WeakMap();
  function silhouette(img, col) {
    let m = sils.get(img); if (!m) sils.set(img, m = {});
    if (m[col]) return m[col];
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return (m[col] = c);
  }
  function drawImpact(ctx) { // Finisher-Standbild: erst Nacht mit Blutmond und Goldstrahlen, dann Tusche auf Papier mit roter Sonne
    if (!imp) return;
    const k = W.frame - imp.f; if (k >= IMP || k < 0) { imp = null; return; }
    const light = k >= 10, cx = Math.round(imp.x - W.cam.x), cy = Math.round(imp.y - W.cam.y) + 32, TAU = Math.PI * 2;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 32, View.w, 208); ctx.clip();
    ctx.globalAlpha = k < 17 ? 1 : 1 - (k - 16) / (IMP - 16);
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 360);
    if (light) { bg.addColorStop(0, '#fff6e0'); bg.addColorStop(0.6, '#f0e0c0'); bg.addColorStop(1, '#d8c098'); }
    else { bg.addColorStop(0, '#7c1028'); bg.addColorStop(0.4, '#300820'); bg.addColorStop(1, '#06030c'); }
    ctx.fillStyle = bg; ctx.fillRect(0, 32, View.w, 208);
    const R = 40 + k * 1.6; // Blutmond (Nacht) bzw. rote Sonne (Tusche) hinter dem Boss
    if (!light) {
      const gl = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.4); gl.addColorStop(0, 'rgba(255,120,80,0.55)'); gl.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, R * 2.4, 0, TAU); ctx.fill();
      const md = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R); md.addColorStop(0, '#ffc890'); md.addColorStop(0.5, '#e04038'); md.addColorStop(1, '#8c1024');
      ctx.fillStyle = md; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    } else { ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.arc(cx, cy, R * 1.15, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(cx - R * 0.35, cy - R * 0.35, R * 0.5, 0, TAU); ctx.fill(); }
    if (!light) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = light ? 'rgba(124,12,28,0.82)' : 'rgba(255,196,120,0.42)';
    for (let i = 0; i < 26; i++) { // Strahlen, die vom Boss wegschießen (drehen sich ganz leicht)
      const a = i / 26 * TAU + (i * 37 % 11) * 0.03 + k * 0.004, sp = 0.012 + (i * 13 % 7) * 0.004, r0 = R + 6 + (i * 29 % 5) * 7 + k * 2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a - sp) * 520, cy + Math.sin(a - sp) * 520); ctx.lineTo(cx + Math.cos(a + sp) * 520, cy + Math.sin(a + sp) * 520); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    const put = (d, body, rim) => { if (!d) return; const img = d.flip ? d.s.f : d.s.c; if (!img) return; const pad = d.s.pad || 0, x = Math.round(d.x - W.cam.x) - pad, y = Math.round(d.y - W.cam.y) + 32 - pad;
      if (rim) { const r = silhouette(img, rim); for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(r, x + ox, y + oy); }
      ctx.drawImage(silhouette(img, body), x, y); };
    if (imp.boss) put(imp.boss, light ? '#160608' : '#06030c', light ? null : '#ff4060'); else { ctx.fillStyle = light ? '#160608' : '#06030c'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill(); }
    put(imp.hero, light ? '#160608' : '#06030c', light ? null : '#ffd070');
    if (light) { ctx.fillStyle = '#7c0c1c'; for (let i = 0; i < 14; i++) { const a = i * 2.39, d = R + 18 + (i * 47 % 60), r = 1 + (i % 3); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r, 0, TAU); ctx.fill(); } } // Tuschespritzer
    if (k >= 3) { // der Schnitt quer durch den Boss: goldener Schein, weißer Kern, Funken
      const th = Math.min(7, (k - 2) * 1.6), L = 210, sl = (w, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - L, cy + L * 0.46); ctx.lineTo(cx, cy - w); ctx.lineTo(cx + L, cy - L * 0.46); ctx.lineTo(cx, cy + w); ctx.fill(); };
      sl(th * 2.6, light ? 'rgba(200,16,46,0.5)' : 'rgba(255,190,90,0.45)'); sl(th, light ? '#a80020' : '#fff4dc'); sl(Math.max(1, th * 0.35), '#ffffff');
      ctx.fillStyle = light ? '#a80020' : '#ffd070';
      for (let i = 0; i < 16; i++) { const t = (i / 15) * 2 - 1, sx = cx + t * L * 0.9, sy = cy - t * L * 0.46 * 0.9, o = ((i * 31) % 9 - 4) * (1 + k * 0.4); ctx.fillRect(Math.round(sx + o * 0.5), Math.round(sy + o), 2, 2); }
    }
    ctx.restore();
  }

  // ---------------- Kampfakte ----------------
  function report(b) {
    const d = rec(b), hits = Math.max(0, ((W.stats && W.stats.hits) || 0) - d.hits0), par = (b.score >= 12000 ? 150 : 90) * 60;
    const pts = (hits === 0 ? 3 : hits <= 2 ? 2 : hits <= 5 ? 1 : 0) + (d.t <= par ? 1 : 0), i = clamp(pts - 1, 0, 3), rank = RANKS[i];
    const gold = Math.round((b.score || 3000) * BONUS[i] / 10) * 10;
    if (gold) W.addScore(gold);
    const id = b.nameKey || (W.stageDef && W.stageDef.bossKey);
    if (typeof Castle !== 'undefined' && Castle.on && Castle.setBossRank && id) Castle.setBossRank(id, i + 1);
    rep = { t: 0, rank, hits, time: d.t, n: d.n, bonus: gold, lines: wrap(tr('duelV' + rank), PANEL - 12) };
  }
  function wrap(s, max) { // Japanisch/Chinesisch haben keine Leerzeichen: dort Zeichen für Zeichen umbrechen
    const out = [];
    for (const l of Game.wrapLine(s, max)) { if (Font.width(l) <= max) { out.push(l); continue; } let cur = ''; for (const ch of l) { if (cur && Font.width(cur + ch) > max) { out.push(cur); cur = ch; } else cur += ch; } if (cur) out.push(cur); }
    return out;
  }
  function clock(f) { const s = Math.floor(f / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function drawReport(ctx) {
    if (!rep) return;
    const t = rep.t, lh = I18N.cjk ? 12 : 10, rows = [[tr('duelTime'), clock(rep.time)], [tr('duelHits'), String(rep.hits)], [tr('duelStuns'), String(rep.n)]];
    const h = 17 + rows.length * lh + (rep.bonus ? lh : 0) + 3 + rep.lines.length * lh + 3;
    const inK = clamp(t / 14, 0, 1), slide = Math.round((1 - inK) * (1 - inK) * (PANEL + 10));
    const x = View.w - PANEL - 6 + slide, y = 70, ink = INK[rep.rank];
    ctx.save(); ctx.globalAlpha = clamp((REP - t) / 20, 0, 1);
    ctx.fillStyle = 'rgba(8,4,14,0.9)'; ctx.fillRect(x, y, PANEL, h);
    ctx.fillStyle = '#c89020'; ctx.fillRect(x, y, PANEL, 1); ctx.fillRect(x, y + h - 1, PANEL, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + PANEL - 1, y, 1, h);
    Font.draw(ctx, tr('duelTitle'), x + 6, y + 4, '#f8b800', { shadow: '#000' });
    ctx.fillStyle = '#5c4010'; ctx.fillRect(x + 6, y + 14, PANEL - 12, 1);
    rows.forEach(([a, v], i) => { if (t < 16 + i * 10) return; const ry = y + 17 + i * lh; Font.draw(ctx, a, x + 6, ry, '#b0a080', { shadow: '#000' }); Font.draw(ctx, v, x + PANEL - 54, ry, '#fcfcfc', { align: 'right', shadow: '#000' }); });
    let ry = y + 17 + rows.length * lh;
    if (rep.bonus) { if (t >= 70) Font.draw(ctx, tr('duelBonus', rep.bonus), x + 6, ry, '#f8b800', { shadow: '#000' }); ry += lh; }
    if (t >= 82) rep.lines.forEach((l, i) => Font.draw(ctx, l, x + 6, ry + 3 + i * lh, ink, { shadow: '#000' }));
    if (t >= 70) { // Rang: wird aufgestempelt
      const sc = Math.max(3, 9 - (t - 70)), R = 8 + sc * 4;
      ctx.save(); ctx.translate(x + PANEL - 27, y + 33); ctx.rotate(-0.24);
      ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, R - 3, 0, Math.PI * 2); ctx.stroke();
      Game.bigFlat(ctx, rep.rank, 0, -Math.round(sc * 3.5), sc, FACE[rep.rank], null, '#000');
      ctx.restore();
    }
    ctx.restore();
  }

  // Sterne über dem benommenen Boss
  // Boden unter einem Punkt (Weltkoordinaten): erste feste Kachel darunter
  function floorBelow(x, y) {
    const col = Math.floor(x / T), last = W.room.h - 1;
    for (let r = Math.max(0, Math.floor(y / T)); r <= last; r++) if (Phys.solidTile(col, r)) return r * T;
    return (W.room.h - 2) * T;
  }
  function floorMark(ctx, wx, fy, w, k) { // Warnstreifen am Boden: zieht sich mit nahendem Einschlag zusammen und wird heller
    const x = Math.round(wx - W.cam.x), y = Math.round(fy - W.cam.y), hw = Math.round(w / 2 * (1.5 - 0.5 * k)), p = 0.55 + 0.45 * Math.sin(W.frame * 0.55);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 + 0.3 * k * p; ctx.fillStyle = '#e83018'; ctx.fillRect(x - hw, y - 3, hw * 2, 3);
    ctx.globalAlpha = 0.5 + 0.4 * p; ctx.fillStyle = '#fc6840'; ctx.fillRect(x - hw, y - 1, hw * 2, 1);
    ctx.fillStyle = '#fce070'; ctx.fillRect(x - hw - 1, y - 5, 2, 5); ctx.fillRect(x + hw - 1, y - 5, 2, 5);
    ctx.restore();
  }
  // Wo der Sprung endet: die Bahn wird mit den Regeln des Bosses bis zum Boden vorausgerechnet
  function landing(b) {
    const A = LEAP[b.constructor.name]; if (!A || b.state !== A.st) return null;
    if (A.g) {
      let by = b.by, vy = b.vy, x = b.bx, n = 0; const k = A.k(b), base = A.base ? A.base(b) : 0;
      while (n++ < 160) { vy += A.g; by -= vy; x = clamp(x + b.jx * k, b.ax + A.m, b.ax + b.aw - A.m); if (by <= base && vy > 0) break; }
      return { x, y: b.gy, n };
    }
    const wait = A.vy !== undefined && b.timer < 1, p = W.player; // der Sonnenwächter springt erst nach dem Innehalten ab und zielt dann auf den Helden
    const vx = wait ? clamp((p.cx - b.cx) / A.reach, -A.max, A.max) : b.vx || 0, e = { x: b.x, y: b.y, w: b.w, h: b.h }; let vy = wait ? A.vy : b.vy || 0, n = 0; // dieselben Stoßregeln wie im Sprung selbst
    while (n++ < 160) { vy = Math.min(vy + 0.21, 4.2); Phys.moveX(e, vx); const hit = Phys.moveY(e, vy); if (hit) vy = 0; e.x = clamp(e.x, b.ax + 4, b.ax + b.aw - 4 - e.w); if (hit === 1) break; }
    return { x: e.x + e.w / 2, y: e.y + e.h, n };
  }
  const TELL_A = [236, 52, 28], TELL_B = [252, 226, 112]; // Glut → Gold
  function drawTell(ctx) {
    const b = W.boss, d = b && b.du; if (!d || b.dying || b.holdIntro || d.stun > 0) return;
    const L = landing(b);
    if (L) floorMark(ctx, L.x, L.y, clamp(b.w + 14, 30, 96), clamp(1 - L.n / 50, 0, 1));
    const A = d.tell; if (!A) return;
    const k = clamp(A.t / A.show, 0, 1), h = head(b), hx = Math.round(h.x - W.cam.x), hy = Math.round(h.y + 14 - W.cam.y), sx = Math.round(clamp(b.cx, W.cam.x + 24, W.cam.x + View.w - 24) - W.cam.x), sy = Math.round(clamp(b.cy, W.cam.y + 30, W.cam.y + 180) - W.cam.y), r0 = clamp(Math.max(b.w, b.h) * 0.62, 16, 92), r = r0 + 46 * (1 - k) * (1 - k); // der Ring umschließt den ganzen Boss, auch die riesigen
    // Siegelring: Glut → Gold im weichen Verlauf, ein Schein darunter, gegenläufige Segmente, deren Lücken sich schließen,
    // Runenstriche zwischen den Ringen und vier Pfeilspitzen, die mit dem Ring hereinrücken; kurz vor dem Schlag glüht er weiß auf
    const TAU = Math.PI * 2, e = k * k * (3 - 2 * k), C = TELL_A.map((v, i) => Math.round(v + (TELL_B[i] - v) * e)), col = `rgb(${C[0]},${C[1]},${C[2]})`;
    const hot = k > 0.8 ? (k - 0.8) / 0.2 * (0.65 + 0.35 * Math.sin(W.frame * 0.9)) : 0, lite = View.lite, f = W.frame, R2 = r + 6;
    const arc = (rr) => { ctx.beginPath(); ctx.arc(sx, sy, rr, 0, TAU); ctx.stroke(); };
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.35 * k; ctx.lineWidth = 7; ctx.strokeStyle = '#140408'; arc(r); ctx.lineWidth = 3; arc(R2); // dunkler Grund: bleibt auch vor hellen Sälen sichtbar
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col;
    if (!lite) for (const [lw, al] of [[11, 0.06], [7, 0.1], [4, 0.16]]) { ctx.globalAlpha = al * (0.7 + 0.6 * k); ctx.lineWidth = lw; arc(r); } // Schein
    ctx.globalAlpha = 0.5 + 0.4 * k; ctx.lineWidth = 1; arc(R2);                                                   // Außenring
    const segs = 6, gap = (0.5 * (1 - e) + 0.08) * TAU / segs, rot = f * 0.04;
    ctx.globalAlpha = 0.8 + 0.2 * k; ctx.lineWidth = 3;
    for (let i = 0; i < segs; i++) { const a0 = rot + i * TAU / segs + gap / 2; ctx.beginPath(); ctx.arc(sx, sy, r, a0, a0 + TAU / segs - gap); ctx.stroke(); }
    ctx.globalAlpha = 0.35 + 0.45 * k + 0.2 * hot; ctx.lineWidth = 1; ctx.strokeStyle = '#fff4dc';                  // heller Kern der Segmente
    for (let i = 0; i < segs; i++) { const a0 = rot + i * TAU / segs + gap / 2 + 0.06; ctx.beginPath(); ctx.arc(sx, sy, r, a0, a0 + TAU / segs - gap - 0.12); ctx.stroke(); }
    ctx.globalAlpha = 0.55 + 0.35 * k; ctx.fillStyle = col; const rot2 = -f * 0.025;                                 // Runenstriche, gegenläufig
    for (let i = 0; i < 24; i++) { const an = rot2 + i * TAU / 24, c = Math.cos(an), sn = Math.sin(an), l = i % 3 ? 1 : 2; for (let j = 0; j < l; j++) ctx.fillRect(Math.round(sx + c * (r + 3 + j)), Math.round(sy + sn * (r + 3 + j)), 1, 1); }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 4; i++) { // Pfeilspitzen: zeigen nach innen, rücken mit dem Ring heran
      const an = i * TAU / 4 + Math.PI / 4 + rot * 0.5, d = R2 + 3 + 5 * (1 - e), c = Math.cos(an), sn = Math.sin(an), tx = sx + c * d, ty = sy + sn * d;
      const bx = sx + c * (d + 8), by = sy + sn * (d + 8), nx = sx + c * (d + 5.5), ny = sy + sn * (d + 5.5), px = -sn * 2.8, py = c * 2.8; // schlank, Rücken eingekerbt
      const head = (g) => { ctx.beginPath(); ctx.moveTo(tx - c * g, ty - sn * g); ctx.lineTo(bx + px * (1 + g / 3) + c * g, by + py * (1 + g / 3) + sn * g); ctx.lineTo(nx + c * g, ny + sn * g); ctx.lineTo(bx - px * (1 + g / 3) + c * g, by - py * (1 + g / 3) + sn * g); ctx.fill(); };
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#140408'; head(1);
      ctx.globalAlpha = 0.75 + 0.25 * k; ctx.fillStyle = col; head(0);
    }
    if (hot > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 * hot; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 2; arc(r); if (!lite) { ctx.globalAlpha = 0.18 * hot; ctx.lineWidth = 6; arc(r); } ctx.globalCompositeOperation = 'source-over'; }
    if (A.mark === 'line' && Number.isFinite(b.tx) && Number.isFinite(b.ty)) { // Sturzflug: die Bahn bis zum Ziel, dort ein Fadenkreuz
      const tx = Math.round(b.tx - W.cam.x), ty = Math.round(b.ty - W.cam.y);
      ctx.globalAlpha = 0.3 + 0.45 * k; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -f; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.8; ctx.save(); ctx.translate(tx + 0.5, ty + 0.5); ctx.rotate(f * 0.05); ctx.strokeStyle = col; ctx.strokeRect(-5, -5, 10, 10); ctx.restore();
      ctx.fillStyle = '#fce070'; for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillRect(tx + ax * 9 - (ax ? 2 : 0), ty + ay * 9 - (ay ? 2 : 0), ax ? 5 : 1, ay ? 5 : 1);
    }
    const sg = 3 + 6 * Math.sin(k * Math.PI); // Glanzstern am Kopf: das Zeichen „jetzt kommt was“
    ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.translate(hx + 0.5, hy - 14.5); ctx.rotate(f * 0.03);
    for (let i = 0; i < 2; i++) { if (i) ctx.rotate(Math.PI / 2); ctx.globalAlpha = 0.9; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-sg - 2, 0); ctx.lineTo(0, -1.6); ctx.lineTo(sg + 2, 0); ctx.lineTo(0, 1.6); ctx.fill(); ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.moveTo(-sg, 0); ctx.lineTo(0, -0.7); ctx.lineTo(sg, 0); ctx.lineTo(0, 0.7); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fffbe8'; ctx.fillRect(hx - 1, hy - 16, 3, 3);
    ctx.restore();
  }
  function drawWorld(ctx) {
    const b = W.boss; if (!stunned(b)) return;
    const h = head(b), sx = h.x - W.cam.x, sy = h.y - W.cam.y, f = W.frame;
    for (let i = 0; i < 5; i++) {
      const a = f * 0.12 + i * 1.2566, px = Math.round(sx + Math.cos(a) * 19), py = Math.round(sy - 7 + Math.sin(a) * 5), hi = Math.sin(a) > 0;
      ctx.fillStyle = hi ? '#fce070' : '#a87810'; ctx.fillRect(px - 2, py, 5, 1); ctx.fillRect(px, py - 2, 1, 5); ctx.fillRect(px - 1, py - 1, 3, 3);
      ctx.fillStyle = '#fcfcfc'; ctx.fillRect(px, py, 1, 1);
    }
  }
  // Füllstand für die Bossleiste: k 0…1; während des Taumels läuft sie sichtbar leer
  function gauge() {
    const b = W.boss, d = b && b.du; if (!d) return { k: 0, stun: false, last: false };
    return d.stun > 0 ? { k: Math.min(1, d.stun / (d.len || STUN)), stun: true, last: d.last } : { k: clamp(d.g / d.need, 0, 1), stun: false, last: d.last };
  }
  function clear() { imp = null; rep = null; }

  return { drawTell, landing, rec, stunned, holding, struck, bonus, daze, hold, tick, finish, report, drawImpact, drawReport, drawWorld, gauge, clear, wrap, STUN, LAST_AT, get rep() { return rep; }, get imp() { return imp; } };
})();
