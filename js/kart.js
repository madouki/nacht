// Kesselrennen (Spielzustand 'kart'): Dampfkart-Rennen, der Boden als Mode-7-Ebene schräg von hinten. Zugang: die Kesselgarage am
// Start der Versuchsstrecke (castle.js, Prop 'kart') und das Menü MINISPIELE. Sechs Fahrer mit eigenen Werten (Held, Blechritter,
// Wirtin, Amtmann, Knochenkarl, Gaukler), vier Strecken (Friedhofsallee, Mondstrand mit Steg übers Wasser, Kesselhaus mit
// Glutgruben, Tannenhöhe auf Eis), Großer Preis über alle vier (Punkte 9-6-4-3-2-1) in drei Dampfdruckklassen und Zeitfahren.
// Fahren: Gas gibt der Kessel von selbst, ↓ bremst (und fährt rückwärts), ←→ lenken, SPRUNG hüpft – gehalten in der Kurve wird
// daraus ein Drift, dessen Funken einen Dampfstoß laden (blau, dann orange). ANGRIFF/NEBENWAFFE: Gegenstand aus der Wunderlaterne
// (Dampfstoß, Kanonenkugel, Ölfass, Fledermaus). Kohle auf der Strecke hebt den Kesseldruck (bis 10, schneller), Treffer kosten Kohle.
// Kurz vor LOS gehüpft = Raketenstart. Wer ins Wasser oder in die Glut fährt, wird von einer Fledermaus zurückgetragen.
// Bild: Boden aus einer gemalten Streckenkarte (1024×1024 Texel, eine Einheit = ein Texel) in einen ImageData-Puffer, Himmel als
// Panorama, Karts (16 Blickwinkel) und Dinge als Billboards aus img/kart3d.png (tools/blender/kart_bl.py → pack_kart.py, MAP unten).
// Fortschritt in Castle.flags: kart_cup_<k> (beste Pokalplatzierung je Klasse, 1 = Gold), kart_t_<n>/kart_l_<n> (Bestzeit, beste
// Runde in Bildern), kart_gold (ein Goldpokal, Erfolg 'kart'), kart_played.
'use strict';
const Kart = (() => {
  const MAP = {"anchor":[42,56,0,0,2],"kart_amt_0":[0,0,84,69,2],"kart_amt_1":[85,0,84,69,2],"kart_amt_2":[170,0,84,69,2],"kart_amt_3":[255,0,84,69,2],"kart_amt_4":[340,0,84,69,2],"kart_amt_5":[425,0,84,69,2],"kart_amt_6":[510,0,84,69,2],"kart_amt_7":[595,0,84,69,2],"kart_amt_8":[680,0,84,69,2],"kart_amt_9":[765,0,84,69,2],"kart_amt_10":[850,0,84,69,2],"kart_amt_11":[935,0,84,69,2],"kart_amt_12":[0,70,84,69,2],"kart_amt_13":[85,70,84,69,2],"kart_amt_14":[170,70,84,69,2],"kart_amt_15":[255,70,84,69,2],"kart_gaukler_0":[340,70,84,69,2],"kart_gaukler_1":[425,70,84,69,2],"kart_gaukler_2":[510,70,84,69,2],"kart_gaukler_3":[595,70,84,69,2],"kart_gaukler_4":[680,70,84,69,2],"kart_gaukler_5":[765,70,84,69,2],"kart_gaukler_6":[850,70,84,69,2],"kart_gaukler_7":[935,70,84,69,2],"kart_gaukler_8":[0,140,84,69,2],"kart_gaukler_9":[85,140,84,69,2],"kart_gaukler_10":[170,140,84,69,2],"kart_gaukler_11":[255,140,84,69,2],"kart_gaukler_12":[340,140,84,69,2],"kart_gaukler_13":[425,140,84,69,2],"kart_gaukler_14":[510,140,84,69,2],"kart_gaukler_15":[595,140,84,69,2],"kart_held_0":[680,140,84,69,2],"kart_held_1":[765,140,84,69,2],"kart_held_2":[850,140,84,69,2],"kart_held_3":[935,140,84,69,2],"kart_held_4":[0,210,84,69,2],"kart_held_5":[85,210,84,69,2],"kart_held_6":[170,210,84,69,2],"kart_held_7":[255,210,84,69,2],"kart_held_8":[340,210,84,69,2],"kart_held_9":[425,210,84,69,2],"kart_held_10":[510,210,84,69,2],"kart_held_11":[595,210,84,69,2],"kart_held_12":[680,210,84,69,2],"kart_held_13":[765,210,84,69,2],"kart_held_14":[850,210,84,69,2],"kart_held_15":[935,210,84,69,2],"kart_knochen_0":[0,280,84,69,2],"kart_knochen_1":[85,280,84,69,2],"kart_knochen_2":[170,280,84,69,2],"kart_knochen_3":[255,280,84,69,2],"kart_knochen_4":[340,280,84,69,2],"kart_knochen_5":[425,280,84,69,2],"kart_knochen_6":[510,280,84,69,2],"kart_knochen_7":[595,280,84,69,2],"kart_knochen_8":[680,280,84,69,2],"kart_knochen_9":[765,280,84,69,2],"kart_knochen_10":[850,280,84,69,2],"kart_knochen_11":[935,280,84,69,2],"kart_knochen_12":[0,350,84,69,2],"kart_knochen_13":[85,350,84,69,2],"kart_knochen_14":[170,350,84,69,2],"kart_knochen_15":[255,350,84,69,2],"kart_ritter_0":[340,350,84,69,2],"kart_ritter_1":[425,350,84,69,2],"kart_ritter_2":[510,350,84,69,2],"kart_ritter_3":[595,350,84,69,2],"kart_ritter_4":[680,350,84,69,2],"kart_ritter_5":[765,350,84,69,2],"kart_ritter_6":[850,350,84,69,2],"kart_ritter_7":[935,350,84,69,2],"kart_ritter_8":[0,420,84,69,2],"kart_ritter_9":[85,420,84,69,2],"kart_ritter_10":[170,420,84,69,2],"kart_ritter_11":[255,420,84,69,2],"kart_ritter_12":[340,420,84,69,2],"kart_ritter_13":[425,420,84,69,2],"kart_ritter_14":[510,420,84,69,2],"kart_ritter_15":[595,420,84,69,2],"kart_wirtin_0":[680,420,84,69,2],"kart_wirtin_1":[765,420,84,69,2],"kart_wirtin_2":[850,420,84,69,2],"kart_wirtin_3":[935,420,84,69,2],"kart_wirtin_4":[0,490,84,69,2],"kart_wirtin_5":[85,490,84,69,2],"kart_wirtin_6":[170,490,84,69,2],"kart_wirtin_7":[255,490,84,69,2],"kart_wirtin_8":[340,490,84,69,2],"kart_wirtin_9":[425,490,84,69,2],"kart_wirtin_10":[510,490,84,69,2],"kart_wirtin_11":[595,490,84,69,2],"kart_wirtin_12":[680,490,84,69,2],"kart_wirtin_13":[765,490,84,69,2],"kart_wirtin_14":[850,490,84,69,2],"kart_wirtin_15":[935,490,84,69,2],"tanne":[0,560,76,135,2],"laterne":[77,560,20,123,2],"palme":[98,560,97,122,2],"fahne":[196,560,184,109,2],"baum":[381,560,51,108,2],"grab":[433,560,48,60,2],"wunder":[482,560,34,53,2],"fels":[517,560,72,46,2],"fass":[590,560,32,42,2],"kuerbis":[623,560,32,31,2],"kugel":[656,560,26,27,2],"fleder1":[683,560,56,23,2],"fleder0":[740,560,56,21,2],"kohle":[797,560,24,14,2]}; // Bildkarte von img/kart3d.png, geschrieben von tools/blender/pack_kart.py
  const H = 240, HZ = 84, FOC = 150, CAM_H = 34, CAM_D = 48, MS = 1024, STEP = 4, PXU = 3.125, LAPS = 3;
  const SKYW = Math.round(Math.PI * 2 * FOC);
  const clampN = (v, a, b) => (v < a ? a : v > b ? b : v);
  const adiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };
  const F = () => (typeof Castle !== 'undefined' && Castle.on && Castle.flags) || {};
  const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  const px32 = (c) => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 251;
  const fmt = (f) => { const cs = Math.floor(f * 100 / 60); return (cs / 6000 | 0) + ':' + String((cs / 100 | 0) % 60).padStart(2, '0') + '.' + String(cs % 100).padStart(2, '0'); };
  const sfx = (n, k) => { if (!k || !k.cpu || (G && G.me && Math.hypot(k.x - G.me.x, k.y - G.me.y) < 120)) Audio8.sfx(n); };

  // ---------------- Fahrer, Klassen, Strecken ----------------
  const DRV = [
    { id: 'held', col: '#f04c3c', spd: 1.0, acc: 1.0, han: 1.0, wt: 1.0 },
    { id: 'ritter', col: '#c8ccd8', spd: 1.045, acc: 0.86, han: 0.92, wt: 1.45 },
    { id: 'wirtin', col: '#58d068', spd: 0.985, acc: 1.14, han: 1.0, wt: 1.1 },
    { id: 'amt', col: '#5c8cf0', spd: 0.99, acc: 0.96, han: 1.15, wt: 0.95 },
    { id: 'knochen', col: '#f4ecd4', spd: 0.965, acc: 1.2, han: 1.1, wt: 0.7 },
    { id: 'gaukler', col: '#c070f8', spd: 1.02, acc: 1.04, han: 0.96, wt: 0.85 },
  ];
  const CLS = [{ v: 1.75, ai: 0.9 }, { v: 2.05, ai: 0.955 }, { v: 2.35, ai: 0.985 }];
  const PTS = [9, 6, 4, 3, 2, 1];
  const TRACKS = [
    { id: 'friedhof', seed: 11, w: 58,
      pts: [[200, 800], [190, 300], [300, 175], [480, 200], [560, 330], [700, 300], [820, 195], [905, 330], [860, 520], [700, 565], [640, 700], [770, 820], [620, 905], [350, 900]],
      th: { g: [46, 64, 38], g2: [32, 46, 28], road: [112, 108, 120], curb: ['#e0d8d0', '#a02c2c'], out: [22, 30, 20], fog: [34, 26, 58], pat: 'cobble',
        sky: ['#05031a', '#241a48', '#5c3c6c'], moon: true, stars: true, sil: 'grave' },
      deco: [['grab', 4, 3], ['baum', 4, 2], ['kuerbis', 3, 2], ['tanne', 5, 1], ['fels', 7, 1]], lamp: 'laterne',
      boost: [[0.40, 0], [0.80, -12]], boxes: [0.2, 0.6], coal: [0.08, 0.31, 0.47, 0.7, 0.9] },
    { id: 'strand', seed: 23, w: 58, coast: 1450,
      pts: [[150, 500], [180, 250], [350, 130], [600, 160], [700, 300], [620, 450], [700, 560], [880, 560], [905, 780], [700, 885], [450, 850], [350, 700], [200, 760]],
      th: { g: [222, 198, 142], g2: [204, 178, 122], road: [150, 104, 66], curb: ['#f4ece0', '#2c8cc8'], out: [30, 62, 132], water: [30, 62, 132], fog: [52, 64, 120], pat: 'planks',
        sky: ['#070c2c', '#203a78', '#6c7cb8'], moon: true, stars: true, sil: 'isle' },
      deco: [['palme', 3, 4], ['fels', 7, 2], ['fass', 3, 1], ['kuerbis', 3, 1]], lamp: 'laterne',
      boost: [[0.35, 0], [0.62, 0]], boxes: [0.15, 0.5, 0.82], coal: [0.06, 0.26, 0.42, 0.58, 0.75, 0.92] },
    { id: 'kessel', seed: 37, w: 58,
      pts: [[150, 150], [870, 150], [870, 400], [500, 400], [500, 600], [870, 600], [870, 870], [150, 870], [150, 500], [300, 500], [300, 300], [150, 300]],
      pits: [[580, 462, 260, 76], [40, 358, 200, 84]],
      th: { g: [44, 38, 42], g2: [30, 26, 30], road: [100, 96, 106], curb: ['#e8c030', '#1c1c20'], out: [24, 20, 22], fog: [64, 30, 22], pat: 'plates',
        sky: ['#120606', '#4c1c10', '#c8602c'], stars: false, sil: 'works' },
      deco: [['fass', 3, 3], ['fels', 7, 2], ['laterne', 1.5, 1]], lamp: 'laterne',
      boost: [[0.07, 0], [0.55, 0]], boxes: [0.18, 0.47, 0.78], coal: [0.1, 0.28, 0.4, 0.62, 0.7, 0.88] },
    { id: 'tannen', seed: 53, w: 60, ice: true,
      pts: [[160, 860], [140, 600], [260, 420], [180, 250], [330, 120], [520, 200], [470, 380], [600, 470], [760, 330], [900, 420], [860, 640], [700, 700], [760, 880], [480, 920], [380, 760]],
      th: { g: [230, 236, 246], g2: [206, 216, 234], road: [150, 162, 184], curb: ['#f4f4fc', '#3c6cc8'], out: [210, 220, 236], fog: [184, 196, 222], pat: 'ice',
        sky: ['#2c4c8c', '#6c94d4', '#c4d8f0'], stars: false, sil: 'peaks' },
      deco: [['tanne', 5, 6], ['fels', 7, 1], ['baum', 4, 1]], lamp: 'laterne',
      boost: [[0.3, 0], [0.71, 10]], boxes: [0.22, 0.55, 0.85], coal: [0.1, 0.33, 0.45, 0.64, 0.92] },
  ];
  const DECO_MULT = { fahne: 2.3, kohle: 1, kugel: 1, fass: 1, wunder: 1 };

  // ---------------- Bilder ----------------
  const IMG = new Image(); let imgTry = 0;
  function loadImg() { IMG.src = 'img/kart3d.png?v=' + (window.BUILD || '') + (imgTry ? '&r=' + imgTry : ''); }
  IMG.onerror = () => { if (++imgTry < 4) setTimeout(loadImg, 800 * imgTry); };
  const ready = () => { if (!IMG.src) loadImg(); return IMG.complete && IMG.naturalWidth > 0; };
  function spr(ctx, n, cx, by, sc) { // unten mittig bei (cx, by), sc = Maßstab (1 = Spielgröße)
    const m = MAP[n]; if (!m) return;
    const w = m[2] / m[4] * sc, h = m[3] / m[4] * sc; if (w < 0.8) return;
    ctx.drawImage(IMG, m[0], m[1], m[2], m[3], Math.round(cx - w / 2), Math.round(by - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  function kartSpr(ctx, d, k, sx, sy, sc) { // Ankerpunkt = Kartmitte am Boden
    const m = MAP['kart_' + DRV[d].id + '_' + k], A = MAP.anchor; if (!m || !A) return;
    ctx.drawImage(IMG, m[0], m[1], m[2], m[3], Math.round(sx - A[0] / A[4] * sc), Math.round(sy - A[1] / A[4] * sc), Math.max(1, Math.round(m[2] / m[4] * sc)), Math.max(1, Math.round(m[3] / m[4] * sc)));
  }

  // ---------------- Strecke: Pfad, Karte, Dinge ----------------
  function buildPath(T) {
    if (T.X) return T;
    const P = T.pts, n = P.length, fine = [];
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t, cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        fine.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    const X = [fine[0][0]], Y = [fine[0][1]]; let px = X[0], py = Y[0], left = STEP;
    for (let i = 1; i <= fine.length; i++) {
      const [bx, by] = fine[i % fine.length]; let d = Math.hypot(bx - px, by - py);
      while (d >= left) { const f = left / d; px += (bx - px) * f; py += (by - py) * f; X.push(px); Y.push(py); d -= left; left = STEP; }
      left -= d; px = bx; py = by;
    }
    if (Math.hypot(X[X.length - 1] - X[0], Y[Y.length - 1] - Y[0]) < STEP * 0.6) { X.pop(); Y.pop(); }
    const N = X.length, A = new Float32Array(N);
    for (let i = 0; i < N; i++) A[i] = Math.atan2(Y[(i + 1) % N] - Y[(i - 1 + N) % N], X[(i + 1) % N] - X[(i - 1 + N) % N]);
    Object.assign(T, { X: Float32Array.from(X), Y: Float32Array.from(Y), A, N, len: N * STEP });
    return T;
  }
  const nrm = (T, i) => [-Math.sin(T.A[i]), Math.cos(T.A[i])]; // rechts der Fahrtrichtung
  const at = (T, f, lat = 0) => { const i = ((Math.round(f * T.N) % T.N) + T.N) % T.N, n = nrm(T, i); return [T.X[i] + n[0] * lat, T.Y[i] + n[1] * lat, i]; };
  function nearIdx(T, x, y, g, r) {
    let best = g, bd = 1e12;
    for (let k = -r; k <= r; k++) { const i = (g + k + T.N) % T.N, dx = T.X[i] - x, dy = T.Y[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  const nearAll = (T, x, y) => nearIdx(T, x, y, 0, T.N >> 1);
  const pathDist = (T, x, y) => { const i = nearAll(T, x, y); return Math.hypot(T.X[i] - x, T.Y[i] - y); };

  let CACHE = null; // nur die gerade gebrauchte Streckenkarte im Speicher (4 MB Bild + 1 MB Oberfläche)
  function paint(ti) {
    if (CACHE && CACHE.ti === ti) return CACHE;
    CACHE = null;
    const T = buildPath(TRACKS[ti]), th = T.th, rnd = seeded(T.seed);
    const c = document.createElement('canvas'); c.width = c.height = MS; const g = c.getContext('2d');
    const s = document.createElement('canvas'); s.width = s.height = MS; const q = s.getContext('2d');
    g.fillStyle = rgb(th.g); g.fillRect(0, 0, MS, MS); q.fillStyle = '#646464'; q.fillRect(0, 0, MS, MS);
    for (let i = 0; i < 9000; i++) { const k = rnd(), cc = th.g.map((v, j) => Math.round(v + (th.g2[j] - v) * k)); g.fillStyle = rgb(cc); const r = 1 + rnd() * 5; g.fillRect(rnd() * MS, rnd() * MS, r, r * (0.5 + rnd())); }
    if (T.id === 'tannen') for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(rnd() * MS, rnd() * MS, 6 + rnd() * 20, 3 + rnd() * 8, rnd() * 3, 0, Math.PI * 2); g.fill(); }
    if (T.id === 'kessel') for (let i = 0; i < 600; i++) { g.fillStyle = rnd() < 0.5 ? '#18161a' : '#3c3438'; g.fillRect(rnd() * MS, rnd() * MS, 2 + rnd() * 6, 2 + rnd() * 3); }
    if (T.coast) { // Wasser hinter dem Strand (unten rechts), davor ein Saum aus nassem Sand
      const poly = (o, col, ctx2) => { ctx2.fillStyle = col; ctx2.beginPath(); ctx2.moveTo(MS + 40, T.coast - MS - 40 - o); ctx2.lineTo(MS + 40, MS + 40); ctx2.lineTo(T.coast - MS - 40 - o, MS + 40); ctx2.closePath(); ctx2.fill(); };
      poly(60, '#c8b088', g); poly(0, rgb(th.water), g); poly(0, '#000000', q);
      g.strokeStyle = 'rgba(160,200,252,0.35)'; g.lineWidth = 1.5;
      for (let k = 8; k < 640; k += 13) { g.setLineDash([6 + (k % 7) * 3, 9 + (k % 5) * 4]); g.beginPath(); g.moveTo(T.coast - MS + k + 40, MS + 40); g.lineTo(MS + 40, T.coast - MS + k + 40); g.stroke(); }
      g.setLineDash([]); g.strokeStyle = '#f0f4fc'; g.lineWidth = 3; g.beginPath(); g.moveTo(T.coast - MS - 40, MS + 40); g.lineTo(MS + 40, T.coast - MS - 40); g.stroke();
    }
    for (const [x, y, w, h] of T.pits || []) { // Glutgruben
      g.fillStyle = '#1c0804'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#5c1408'; g.fillRect(x, y, w, h);
      for (let i = 0; i < w * h / 14; i++) { g.fillStyle = ['#ff8c28', '#e84c14', '#ffd060', '#a82408'][(rnd() * 4) | 0]; g.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
      q.fillStyle = '#000000'; q.fillRect(x, y, w, h);
    }
    const trace = (ctx2) => { ctx2.beginPath(); ctx2.moveTo(T.X[0], T.Y[0]); for (let i = 1; i < T.N; i++) ctx2.lineTo(T.X[i], T.Y[i]); ctx2.closePath(); };
    g.lineJoin = q.lineJoin = 'round'; g.lineCap = q.lineCap = 'round';
    trace(g); g.lineWidth = T.w + 10; g.strokeStyle = th.curb[0]; g.stroke(); g.setLineDash([10, 10]); g.strokeStyle = th.curb[1]; g.stroke(); g.setLineDash([]);
    g.lineWidth = T.w; g.strokeStyle = rgb(th.road); g.stroke();
    trace(q); q.lineWidth = T.w + 10; q.strokeStyle = '#c8c8c8'; q.stroke();
    // Startlinie (Schachbrett) und Startplätze
    { const [x, y, i] = at(T, 0); g.save(); g.translate(x, y); g.rotate(T.A[i]);
      for (let a = -1; a <= 0; a++) for (let b = -T.w / 2; b < T.w / 2; b += 4) { g.fillStyle = ((a + b / 4) & 1) ? '#f4f0e8' : '#18141c'; g.fillRect(a * 4, b, 4, 4); }
      g.fillStyle = 'rgba(244,240,232,0.8)'; for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 2; c2++) g.fillRect(-14 - r * 16 - c2 * 8 - 1, (c2 ? 12 : -12) - 5, 2, 10);
      g.restore(); }
    for (const [f, lat] of T.boost) { // Dampfdüsen: Pfeile auf der Fahrbahn
      const [x, y, i] = at(T, f, lat); for (const [ctx2, col] of [[g, null], [q, '#ffffff']]) {
        ctx2.save(); ctx2.translate(x, y); ctx2.rotate(T.A[i]); ctx2.fillStyle = col || '#5c2c0c'; ctx2.fillRect(-10, -9, 20, 18);
        if (!col) for (let k = 0; k < 3; k++) { ctx2.fillStyle = k === 1 ? '#ffd040' : '#ff8c20'; ctx2.beginPath(); ctx2.moveTo(-8 + k * 6, -7); ctx2.lineTo(-3 + k * 6, 0); ctx2.lineTo(-8 + k * 6, 7); ctx2.lineTo(-5 + k * 6, 7); ctx2.lineTo(0 + k * 6, 0); ctx2.lineTo(-5 + k * 6, -7); ctx2.fill(); }
        ctx2.restore(); }
    }
    const td = g.getImageData(0, 0, MS, MS), sd = q.getImageData(0, 0, MS, MS).data, TEX = new Uint32Array(td.data.buffer), SURF = new Uint8Array(MS * MS);
    const rr = th.road[0], rg = th.road[1], rb = th.road[2];
    for (let y = 0, i = 0; y < MS; y++) for (let x = 0; x < MS; x++, i++) {
      const v = sd[i * 4]; SURF[i] = v < 50 ? 0 : v < 150 ? 1 : v < 230 ? 2 : 3;
      if (SURF[i] !== 2) continue;
      const p = TEX[i], r0 = p & 255, g0 = (p >> 8) & 255, b0 = (p >> 16) & 255;
      if (Math.abs(r0 - rr) + Math.abs(g0 - rg) + Math.abs(b0 - rb) > 18) continue; // nur die Fahrbahn selbst, nicht der Randstein
      let d = (hash(x, y) % 9) - 4;
      if (th.pat === 'cobble') { const ox = x + ((y >> 3) & 1) * 4; d += ((ox & 7) === 0 || (y & 7) === 0) ? -26 : (hash(ox >> 3, y >> 3) % 21) - 10; }
      else if (th.pat === 'planks') { const pl = y >> 3; d += (y & 7) === 0 ? -34 : ((x + hash(pl, 7) * 3) % 52) === 0 ? -28 : (hash(pl, 1) % 17) - 8 + ((hash(x >> 2, y) % 5) - 2); }
      else if (th.pat === 'plates') { const ix = x & 31, iy = y & 31; d += (ix === 0 || iy === 0) ? -30 : ((ix === 4 || ix === 27) && (iy === 4 || iy === 27)) ? 44 : (hash(x >> 5, y >> 5) % 13) - 6; }
      else if (th.pat === 'ice') { d += ((x + y * 2) % 29 === 0 || (x * 2 - y + 900) % 37 === 0) ? 26 : (hash(x >> 3, y >> 3) % 11) - 5; }
      TEX[i] = px32([clampN(r0 + d, 0, 255), clampN(g0 + d, 0, 255), clampN(b0 + d + (th.pat === 'ice' ? 3 : 0), 0, 255)]);
    }
    CACHE = { ti, T, TEX, SURF, OUT: px32(th.out) };
    return CACHE;
  }
  const surf = (x, y) => { const ix = x | 0, iy = y | 0; return (ix < 0 || iy < 0 || ix >= MS || iy >= MS) ? (CACHE.T.coast ? 0 : 1) : CACHE.SURF[iy * MS + ix]; };

  function placeThings(T) { // Randdeko (fest, man prallt ab), Laternen, Wunderlaternen, Kohle, Starttor
    const rnd = seeded(T.seed + 5), half = T.w / 2, deco = [], solid = [];
    const bag = []; for (const [k, r, n] of T.deco) for (let i = 0; i < n; i++) bag.push([k, r]);
    const free = (x, y, m) => x > 16 && y > 16 && x < MS - 16 && y < MS - 16 && surf(x, y) === 1 && pathDist(T, x, y) > half + m && !deco.some(o => Math.hypot(o.x - x, o.y - y) < 16);
    for (let i = 0; i < T.N; i += 7) for (const sd of [-1, 1]) {
      if (rnd() < 0.3) continue;
      const [k, r] = bag[(rnd() * bag.length) | 0], off = half + 10 + r + rnd() * 80, n = nrm(T, i), x = T.X[i] + n[0] * off * sd, y = T.Y[i] + n[1] * off * sd;
      if (free(x, y, 6 + r)) { deco.push({ k, x, y, r }); solid.push({ x, y, r }); }
    }
    if (T.lamp) for (let i = 13, sd = 1; i < T.N; i += 23, sd = -sd) { const n = nrm(T, i), x = T.X[i] + n[0] * (half + 9) * sd, y = T.Y[i] + n[1] * (half + 9) * sd; if (free(x, y, 3)) { deco.push({ k: T.lamp, x, y, r: 1.6 }); solid.push({ x, y, r: 1.6 }); } }
    { const [x, y, i] = at(T, 0), n = nrm(T, i); deco.push({ k: 'fahne', x, y, r: 0, gate: true });
      for (const sd of [-1, 1]) solid.push({ x: x + n[0] * (half + 9) * sd, y: y + n[1] * (half + 9) * sd, r: 2 }); }
    const boxes = [], coal = [];
    for (const f of T.boxes) for (const lat of [-18, -6, 6, 18]) { const [x, y] = at(T, f, lat); boxes.push({ x, y, t: 0 }); }
    for (const f of T.coal) { const lat = (rnd() - 0.5) * T.w * 0.55; for (let k = 0; k < 4; k++) { const [x, y] = at(T, f + k * 6 / T.N, lat); coal.push({ x, y, t: 0 }); } }
    return { deco, solid, boxes, coal };
  }

  // ---------------- Himmel je Strecke (einmal gemalt) ----------------
  const SKIES = {};
  function sky(T) {
    if (SKIES[T.id]) return SKIES[T.id];
    const c = document.createElement('canvas'); c.width = SKYW; c.height = HZ + 2; const g = c.getContext('2d'), th = T.th, rnd = seeded(T.seed + 9);
    const gr = g.createLinearGradient(0, 0, 0, HZ); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.6, th.sky[1]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, SKYW, HZ + 2);
    if (th.stars) for (let i = 0; i < 140; i++) { g.fillStyle = rnd() < 0.2 ? '#fce8b8' : '#c8d0f8'; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(rnd() * SKYW, rnd() * HZ * 0.7, 1, 1); }
    g.globalAlpha = 1;
    if (th.moon) { const mx = SKYW * 0.3, my = 22; const mg = g.createRadialGradient(mx, my, 4, mx, my, 34); mg.addColorStop(0, 'rgba(252,240,200,0.5)'); mg.addColorStop(1, 'rgba(252,240,200,0)'); g.fillStyle = mg; g.fillRect(mx - 40, my - 40, 80, 80); g.fillStyle = '#fcf0c8'; g.beginPath(); g.arc(mx, my, 10, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(200,184,150,0.6)'; g.beginPath(); g.arc(mx - 3, my - 2, 2.5, 0, 7); g.arc(mx + 4, my + 3, 1.8, 0, 7); g.fill(); }
    const ridge = (base, amp, col, k1, k2, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, HZ + 2); for (let x = 0; x <= SKYW; x += 3) { const a = x / SKYW * Math.PI * 2; g.lineTo(x, HZ - base - amp * (0.5 + 0.3 * Math.sin(a * k1 + ph) + 0.2 * Math.sin(a * k2 + ph * 2))); } g.lineTo(SKYW, HZ + 2); g.fill(); };
    if (th.sil === 'grave') {
      ridge(6, 14, '#1c1430', 3, 7, 1); ridge(2, 6, '#100c1c', 5, 11, 2);
      for (let k = 0; k < 3; k++) { const x = SKYW * (0.15 + k * 0.33); g.fillStyle = '#0c0818'; g.fillRect(x, HZ - 34, 10, 34); g.fillRect(x + 14, HZ - 24, 22, 24); g.beginPath(); g.moveTo(x - 2, HZ - 34); g.lineTo(x + 5, HZ - 48); g.lineTo(x + 12, HZ - 34); g.fill(); g.fillStyle = '#fcd070'; g.fillRect(x + 4, HZ - 26, 2, 3); g.fillRect(x + 22, HZ - 16, 3, 3); }
      for (let k = 0; k < 14; k++) { const x = rnd() * SKYW, h = 10 + rnd() * 14; g.strokeStyle = '#0c0818'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, HZ); g.lineTo(x, HZ - h); g.moveTo(x, HZ - h * 0.6); g.lineTo(x - 5, HZ - h); g.moveTo(x, HZ - h * 0.7); g.lineTo(x + 6, HZ - h - 3); g.stroke(); }
    } else if (th.sil === 'isle') {
      g.fillStyle = 'rgba(160,190,252,0.25)'; for (let y = HZ - 8; y < HZ; y += 2) g.fillRect(0, y, SKYW, 1);
      for (let k = 0; k < 4; k++) { const x = SKYW * (0.1 + k * 0.24), w = 50 + k * 13; g.fillStyle = '#0a1226'; g.beginPath(); g.ellipse(x, HZ, w, 10 + k * 3, 0, Math.PI, 0); g.fill(); }
      const lx = SKYW * 0.62; g.fillStyle = '#0a1226'; g.fillRect(lx, HZ - 40, 7, 40); g.fillStyle = '#fce890'; g.fillRect(lx + 1, HZ - 44, 5, 4); g.fillStyle = 'rgba(252,232,144,0.18)'; g.beginPath(); g.moveTo(lx + 3, HZ - 42); g.lineTo(lx + 80, HZ - 52); g.lineTo(lx + 80, HZ - 34); g.fill();
    } else if (th.sil === 'works') {
      ridge(4, 10, '#3c140c', 2, 5, 0.5);
      for (let k = 0; k < 9; k++) { const x = (k + rnd() * 0.5) * SKYW / 9, h = 22 + rnd() * 30, w = 5 + rnd() * 5; g.fillStyle = '#1c0a08'; g.fillRect(x, HZ - h, w, h); g.fillRect(x - 12, HZ - 12 - rnd() * 8, 30, 20);
        for (let j = 0; j < 5; j++) { g.fillStyle = 'rgba(80,60,60,' + (0.5 - j * 0.08) + ')'; g.beginPath(); g.arc(x + w / 2 + j * 5, HZ - h - 4 - j * 6, 4 + j * 2, 0, 7); g.fill(); } }
      g.fillStyle = '#100604'; g.fillRect(0, HZ - 8, SKYW, 10);
    } else if (th.sil === 'peaks') {
      g.fillStyle = '#e8f0fc'; g.beginPath(); g.moveTo(0, HZ + 2);
      for (let x = 0; x <= SKYW; x += 24) { const a = x / SKYW * Math.PI * 2; g.lineTo(x, HZ - 18 - 22 * Math.abs(Math.sin(a * 4 + 0.3)) - 8 * Math.sin(a * 9)); } g.lineTo(SKYW, HZ + 2); g.fill();
      g.fillStyle = '#9cb0d4'; g.beginPath(); g.moveTo(0, HZ + 2); for (let x = 0; x <= SKYW; x += 18) { const a = x / SKYW * Math.PI * 2; g.lineTo(x, HZ - 8 - 12 * Math.abs(Math.sin(a * 6 + 1))); } g.lineTo(SKYW, HZ + 2); g.fill();
      for (let k = 0; k < 40; k++) { const x = rnd() * SKYW, h = 8 + rnd() * 10; g.fillStyle = '#2c4c4c'; g.beginPath(); g.moveTo(x, HZ - h); g.lineTo(x - h * 0.35, HZ); g.lineTo(x + h * 0.35, HZ); g.fill(); }
    }
    SKIES[T.id] = c; return c;
  }
  const MINIS = {}; // kleine Streckenumrisse (Anzeige, Menü)
  function minimap(ti, size) {
    const key = ti + ':' + size; if (MINIS[key]) return MINIS[key];
    const T = buildPath(TRACKS[ti]), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / MS;
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(T.X[0] * k, T.Y[0] * k); for (let i = 1; i < T.N; i += 2) g.lineTo(T.X[i] * k, T.Y[i] * k); g.closePath();
    g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = Math.max(3, size / 22); g.stroke(); g.strokeStyle = '#e8e0d0'; g.lineWidth = Math.max(1.5, size / 48); g.stroke();
    const [x, y] = at(T, 0); g.fillStyle = '#fcd040'; g.fillRect(x * k - 1.5, y * k - 1.5, 3, 3);
    MINIS[key] = c; return c;
  }

  // ---------------- Zustand ----------------
  let G = null;
  const sel = { mode: 0, cls: 0, drv: 0, trk: 0 };
  function open() {
    ready(); const P0 = paint(0);
    G = { mode: 'menu', page: 'mode', sel: 0, t: 0, T: P0.T, ti: 0, karts: [], shots: [], parts: [], deco: [], solid: [], boxes: [], coal: [], cx: 512, cy: 512, ca: 0, msg: null };
    Object.assign(G, placeThings(P0.T));
    Audio8.play('kessel'); Audio8.sfx('select'); Game.go('kart'); return true;
  }
  function leave() {
    G = null; CACHE = null; Audio8.play(W.songName(), null, 0.12); Audio8.sfx('select');
    const p = W.player; if (p) { p.vx = 0; p.vy = 0; p.inv = Math.max(p.inv || 0, 40); }
  }
  function mkKart(d, cpu) {
    return { d, drv: DRV[d], cpu, x: 0, y: 0, a: 0, va: 0, v: 0, z: 0, vz: 0, steer: 0, brake: false, hop: false, hold: false, use: false,
      drift: 0, charge: 0, boost: 0, spin: 0, spinA: 0, inv: 0, coal: 0, item: null, itemN: 0, roll: 0, useT: 0, idx: 0, lap: 0, cp: false,
      prog: 0, place: 0, done: false, fin: 0, time: 0, laps: [], lapT0: 0, fall: 0, stuck: 0, wrong: 0, padT: 0, lane: 0, aiF: 1, aiDrift: 0, rocket: 0, puff: 0 };
  }
  function setupRace(ti) {
    const P = paint(ti), T = P.T, rnd = seeded(ti * 7 + G.t + 3);
    Object.assign(G, { ti, T, shots: [], parts: [], t: 0, clock: 0, finN: 0, mode: 'intro', msg: null, ft: 0, me: null }, placeThings(T));
    const tt = G.kind === 'tt'; let order;
    if (tt) order = [sel.drv];
    else if (G.gp.race === 0) { const cpu = DRV.map((_, i) => i).filter(i => i !== sel.drv); for (let i = cpu.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [cpu[i], cpu[j]] = [cpu[j], cpu[i]]; } order = [...cpu, sel.drv]; }
    else order = DRV.map((_, i) => i).sort((a, b) => G.gp.pts[b] - G.gp.pts[a] || a - b);
    G.karts = order.map((d, slot) => {
      const k = mkKart(d, d !== sel.drv), r = slot >> 1, c = slot & 1, back = (14 + r * 16 + c * 8) / STEP, i = (T.N - Math.round(back)) % T.N, n = nrm(T, i), lat = tt ? 0 : c ? 12 : -12;
      Object.assign(k, { x: T.X[i] + n[0] * lat, y: T.Y[i] + n[1] * lat, a: T.A[i], va: T.A[i], idx: i, lane: (rnd() - 0.5) * T.w * 0.4 });
      if (tt && !k.cpu) { k.item = 'dampf'; k.itemN = 3; }
      return k;
    });
    G.me = G.karts.find(k => !k.cpu); G.ca = G.me.a; camFollow(true);
    Audio8.play('kessel', null, 0.3);
  }
  function camFollow(snap) {
    const k = G.me; if (!k) return;
    if (snap) G.ca = k.a; else G.ca += adiff(k.a, G.ca) * (k.fall ? 0.03 : 0.12);
    G.cx = k.x - Math.cos(G.ca) * CAM_D; G.cy = k.y - Math.sin(G.ca) * CAM_D;
  }

  // ---------------- Fahren ----------------
  function ctrlAI(k) {
    const T = G.T, N = T.N, la = 9 + Math.round(Math.abs(k.v) * 7), i = (k.idx + la) % N, ta = T.A[i];
    const lane = clampN(k.lane + Math.sin(G.clock * 0.011 + k.d * 1.7) * T.w * 0.1, -T.w * 0.32, T.w * 0.32);
    const tx = T.X[i] - Math.sin(ta) * lane, ty = T.Y[i] + Math.cos(ta) * lane, da = adiff(Math.atan2(ty - k.y, tx - k.x), k.a);
    k.steer = clampN(da * 2.8, -1, 1); k.brake = false;
    const curve = Math.abs(adiff(T.A[(k.idx + 32) % N], T.A[k.idx]));
    k.aiSlow = curve > 1.0 ? 0.86 : curve > 0.65 ? 0.93 : 1;
    // Drift in langen Kurven (ab 2 BAR)
    if (k.aiDrift > 0) { k.aiDrift--; k.hold = k.aiDrift > 0; }
    else if (G.cls > 0 && !k.drift && k.z <= 0 && curve > 0.75 && k.v > 1.2 && Math.random() < 0.03) { k.hop = true; k.hold = true; k.aiDrift = 60 + ((Math.random() * 50) | 0); }
    // Gegenstände
    if (k.item && --k.useT <= 0) {
      const ahead = G.karts.find(o => o !== k && !o.done && o.prog > k.prog && o.prog - k.prog < 45 && Math.abs(adiff(Math.atan2(o.y - k.y, o.x - k.x), k.a)) < 0.22);
      const behind = G.karts.some(o => o !== k && o.prog < k.prog && k.prog - o.prog < 18);
      if (k.item === 'dampf' ? curve < 0.4 : k.item === 'kugel' ? (ahead || k.useT < -240) : k.item === 'fass' ? (behind || k.useT < -300) : true) k.use = true;
    }
  }
  function startFall(k) {
    k.fall = 70; k.drift = 0; k.boost = 0; k.charge = 0; k.v = 0;
    const deep = G.T.coast ? 'splash' : 'fire'; sfx(deep, k);
    for (let i = 0; i < 14; i++) G.parts.push({ x: k.x, y: k.y, h: 2, vx: (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.5) * 1.4, vh: 1 + Math.random() * 1.6, l: 30 + Math.random() * 20, c: G.T.coast ? '#c8e4fc' : ['#ff8c28', '#ffd060'][i & 1], s: 1.5 });
    if (!k.cpu) { k.coal = Math.max(0, k.coal - 2); if (Input.rumble) Input.rumble(0.4, 0.3, 200); }
  }
  function hit(k, kind) {
    if (k.inv > 0 || k.fall) return false;
    k.spin = 55; k.inv = 90; k.drift = 0; k.charge = 0; k.boost = 0; k.v *= 0.25; k.z = Math.max(k.z, 0.01); k.vz = 2.2;
    const n = Math.min(k.coal, 3); k.coal -= n;
    for (let i = 0; i < n; i++) G.coal.push({ x: k.x + (Math.random() - 0.5) * 22, y: k.y + (Math.random() - 0.5) * 22, t: 0, loose: true });
    for (let i = 0; i < 12; i++) G.parts.push({ x: k.x, y: k.y, h: 6, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vh: Math.random() * 2, l: 26, c: kind === 'fass' ? '#2c2430' : ['#fcfcfc', '#ffc040', '#ff6c28'][i % 3], s: 2 });
    sfx(kind === 'kugel' ? 'boom' : kind === 'fass' ? 'slime' : 'bat', k); sfx('hurt', k);
    if (!k.cpu && Input.rumble) Input.rumble(0.6, 0.5, 260);
    if (!k.cpu) G.shake = 6;
    return true;
  }
  function giveItem(k) {
    const n = G.karts.length, pl = k.place;
    const pool = n === 1 ? ['dampf'] : pl === 0 ? ['fass', 'fass', 'kugel', 'kugel', 'dampf'] : pl >= n - 2 ? ['dampf', 'dampf', 'fleder', 'fleder', 'kugel', 'fleder'] : ['kugel', 'kugel', 'fass', 'dampf', 'fleder'];
    k.item = pool[(Math.random() * pool.length) | 0]; k.itemN = 1; k.useT = 40 + ((Math.random() * 140) | 0);
    if (!k.cpu) Audio8.sfx('item');
  }
  function useItem(k) {
    const it = k.item; if (!it) return;
    const cs = Math.cos(k.a), sn = Math.sin(k.a);
    if (it === 'dampf') { k.boost = Math.max(k.boost, 90); k.v = Math.max(k.v, CLS[G.cls].v * 0.8); sfx('steam', k); }
    else if (it === 'kugel') { G.shots.push({ k: 'kugel', x: k.x + cs * 9, y: k.y + sn * 9, a: k.a, v: Math.max(1.5, k.v) + 2.4, l: 210, own: k, h: 3, age: 0 }); sfx('throw', k); sfx('boom', k); }
    else if (it === 'fass') { G.shots.push({ k: 'fass', x: k.x - cs * 11, y: k.y - sn * 11, a: 0, v: 0, l: 3600, own: k, h: 0, age: 0 }); sfx('rollen', k); }
    else if (it === 'fleder') {
      const tgt = G.karts.find(o => o.place === k.place - 1) || null;
      G.shots.push({ k: 'fleder', x: k.x, y: k.y, a: k.a, v: 3.6, l: 420, own: k, h: 10, age: 0, tgt }); sfx('bat', k);
    }
    if (--k.itemN <= 0) { k.item = null; k.itemN = 0; }
  }
  function phys(k) {
    const T = G.T, st = k.drv, cls = CLS[G.cls], racing = G.mode === 'race' || G.mode === 'finish' || G.mode === 'res';
    if (k.inv > 0) k.inv--;
    if (k.padT > 0) k.padT--;
    if (k.fall) { // ins Wasser / in die Glut: versinken, dann trägt die Fledermaus das Kart zurück
      k.fall--;
      if (k.fall === 30) { const i = k.idx, n = nrm(T, i); k.x = T.X[i] + n[0] * clampN(k.lane, -10, 10); k.y = T.Y[i] + n[1] * clampN(k.lane, -10, 10); k.a = k.va = T.A[i]; k.z = 26; k.vz = 0; k.v = 0; if (!k.cpu) G.ca = k.a; }
      if (k.fall === 0) { k.inv = 70; }
      return;
    }
    const sf = k.z > 0.5 ? 2 : surf(k.x, k.y);
    if (sf === 0) { startFall(k); return; }
    let vmax = cls.v * st.spd * (1 + 0.012 * k.coal) * (k.cpu ? k.aiF * (k.aiSlow || 1) : k.bot ? k.aiSlow || 1 : 1);
    if (sf === 1) vmax *= k.boost ? 0.82 : 0.52;
    if (sf === 3 && k.padT <= 0) { k.boost = Math.max(k.boost, 55); k.padT = 30; sfx('whoosh', k); }
    if (k.boost > 0) { k.boost--; vmax *= 1.32; if (k.v < vmax) k.v += 0.09; if ((G.t & 1) === 0) G.parts.push({ x: k.x - Math.cos(k.a) * 7, y: k.y - Math.sin(k.a) * 7, h: 6, vx: 0, vy: 0, vh: 0.4, l: 16, c: k.boost > 40 && k.charge2 ? '#ff9c30' : '#e8f4fc', s: 2.5 }); }
    if (k.spin > 0) { k.spin--; k.spinA += 0.42; if (k.spin === 0) k.spinA = 0; k.v *= 0.94; }
    else if (k.brake && !k.cpu) k.v = k.v > 0 ? Math.max(-0.001, k.v - 0.075) : Math.max(-0.7, k.v - 0.03);
    else if (racing) k.v += k.v < vmax ? (vmax - k.v) * 0.021 * st.acc + 0.004 : (vmax - k.v) * 0.05;
    // Hüpfen, Driften, Dampfstoß
    if (k.hop && k.z <= 0 && k.v > 0.4 && !k.spin) { k.z = 0.01; k.vz = 1.5; sfx('djump', k); }
    k.hop = false;
    if (k.z > 0) {
      k.z += k.vz; k.vz -= 0.22;
      if (k.z <= 0) { k.z = 0; k.vz = 0; if (k.hold && k.steer && k.v > 0.9 && sf !== 1 && !k.spin) { k.drift = k.steer; k.charge = 0; } }
    }
    if (k.drift) {
      if (!k.hold || k.v < 0.75 || k.spin) {
        if (k.charge >= 150) { k.boost = Math.max(k.boost, 80); k.charge2 = 1; sfx('steam', k); } else if (k.charge >= 70) { k.boost = Math.max(k.boost, 42); k.charge2 = 0; sfx('whoosh', k); }
        k.drift = 0; k.charge = 0;
      } else k.charge += k.steer === k.drift ? 2 : 1;
    }
    // Lenken: die Fahrtrichtung (va) folgt der Nase (a) je nach Griff – im Drift und auf Eis langsamer
    const sp = clampN(Math.abs(k.v) / 0.9, 0, 1) * (k.v < 0 ? -1 : 1);
    if (!k.spin) {
      if (k.drift) k.a += k.drift * (0.025 + (k.steer === k.drift ? 0.019 : k.steer === -k.drift ? -0.011 : 0.004)) * st.han;
      else k.a += k.steer * 0.04 * st.han * sp;
    }
    const grip = k.drift ? 0.07 : T.ice ? (sf === 2 ? 0.075 : 0.14) : 0.2;
    k.va += adiff(k.a, k.va) * grip; if (Math.abs(k.v) < 0.25) k.va = k.a;
    const dir = k.v >= 0 ? k.va : k.a;
    k.x += Math.cos(dir) * k.v; k.y += Math.sin(dir) * k.v;
    if (k.x < 8 || k.y < 8 || k.x > MS - 8 || k.y > MS - 8) { k.x = clampN(k.x, 8, MS - 8); k.y = clampN(k.y, 8, MS - 8); k.v *= -0.3; }
    for (const o of G.solid) {
      const dx = k.x - o.x, dy = k.y - o.y, r = o.r + 3.6;
      if (dx * dx + dy * dy < r * r) { const d = Math.hypot(dx, dy) || 1; k.x = o.x + dx / d * r; k.y = o.y + dy / d * r; if (Math.abs(k.v) > 0.6) { sfx('klack', k); if (!k.cpu && Input.rumble) Input.rumble(0.3, 0.2, 90); } k.v *= -0.25; k.drift = 0; }
    }
    // Rauch aus dem Schornstein
    if (--k.puff <= 0) { k.puff = View.lite ? 14 : 7; G.parts.push({ x: k.x - Math.cos(k.a) * 4, y: k.y - Math.sin(k.a) * 4, h: 11, vx: 0, vy: 0, vh: 0.35, l: 30, c: k.drv.id === 'knochen' ? '#a0e8a0' : '#c8c0d0', s: 1.6, grow: 0.06 }); }
    if (k.drift && (G.t & 1)) { const col = k.charge >= 150 ? '#ff9c30' : k.charge >= 70 ? '#7cc8fc' : '#e8e0d0', s = k.charge >= 70 ? 1.6 : 1;
      for (const sd of [-1, 1]) G.parts.push({ x: k.x - Math.cos(k.a) * 5 + Math.cos(k.a + Math.PI / 2) * 3 * sd, y: k.y - Math.sin(k.a) * 5 + Math.sin(k.a + Math.PI / 2) * 3 * sd, h: 0.5, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6, vh: 0.5 + Math.random() * 0.8, l: 10, c: col, s }); }
  }
  function bumpKarts() {
    const K = G.karts;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j]; if (a.fall || b.fall || Math.abs(a.z - b.z) > 5) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 > 64 || d2 < 0.0001) continue;
      const d = Math.sqrt(d2), o = 8 - d, wa = a.drv.wt, wb = b.drv.wt, ka = wb / (wa + wb), kb = wa / (wa + wb);
      a.x -= dx / d * o * ka; a.y -= dy / d * o * ka; b.x += dx / d * o * kb; b.y += dy / d * o * kb;
      a.v *= 1 - 0.06 * ka; b.v *= 1 - 0.06 * kb;
      if (!a.cpu || !b.cpu) { if (o > 1.5) sfx('klack2'); if (Input.rumble && o > 1.5) Input.rumble(0.25, 0.2, 80); }
    }
  }
  function progress(k) {
    const T = G.T, N = T.N, old = k.idx;
    if (!k.fall) k.idx = nearIdx(T, k.x, k.y, k.idx, 12);
    if (Math.abs(k.idx - (N >> 1)) < 24) k.cp = true;
    if (old > N - 40 && k.idx < 40) { if (k.cp || k.lap === 0) { k.lap++; k.cp = false; lapDone(k); } }
    else if (old < 40 && k.idx > N - 40 && k.lap > 0) { k.lap--; k.cp = true; }
    k.prog = k.lap * N + k.idx;
    if (!k.cpu && !k.done && G.mode === 'race') { k.wrong = Math.cos(adiff(k.a, T.A[k.idx])) < -0.2 && Math.abs(k.v) > 0.3 ? k.wrong + 1 : 0; }
  }
  function lapDone(k) {
    if (k.done) return;
    if (k.lap <= 1) { k.lapT0 = G.clock; return; }
    k.laps.push(G.clock - k.lapT0); k.lapT0 = G.clock;
    if (k.lap > LAPS) finish(k);
    else if (!k.cpu && k.lap === LAPS) { G.msg = { k: 'kartFinal', t: 110 }; Audio8.sfx('announce'); Audio8.tempo && Audio8.tempo(1.08); }
    else if (!k.cpu) Audio8.sfx('checkpoint');
  }
  function finish(k) {
    k.done = true; k.fin = ++G.finN; k.time = G.clock;
    if (k.cpu) return;
    k.cpu = true; k.aiF = 0.9; G.mode = 'finish'; G.ft = 0; Audio8.tempo && Audio8.tempo(1);
    Audio8.play('fanfare'); Audio8.sfx('go');
    if (G.kind === 'tt') { const f = F(), n = 'kart_t_' + G.ti, l = 'kart_l_' + G.ti, best = Math.min(...k.laps);
      G.rec = { time: k.time, best, newT: !f[n] || k.time < f[n], newL: !f[l] || best < f[l] };
      if (G.rec.newT) f[n] = k.time; if (G.rec.newL) f[l] = best; if (typeof Castle !== 'undefined' && Castle.setFlag) Castle.setFlag('kart_played'); }
  }
  function rank() {
    const r = G.karts.slice().sort((a, b) => (b.done - a.done) || (a.done ? a.fin - b.fin : b.prog - a.prog));
    r.forEach((k, i) => { k.place = i; });
    return r;
  }
  function shots() {
    for (const s of G.shots) {
      s.l--; s.age++;
      if (s.k === 'kugel') { s.x += Math.cos(s.a) * s.v; s.y += Math.sin(s.a) * s.v; if (surf(s.x, s.y) === 0) { s.l = 0; G.parts.push({ x: s.x, y: s.y, h: 1, vx: 0, vy: 0, vh: 1.5, l: 20, c: '#c8e4fc', s: 3 }); } }
      else if (s.k === 'fleder') {
        const t = s.tgt && !s.tgt.done && !s.tgt.fall ? s.tgt : null;
        if (t) s.a += clampN(adiff(Math.atan2(t.y - s.y, t.x - s.x), s.a), -0.12, 0.12);
        s.x += Math.cos(s.a) * s.v; s.y += Math.sin(s.a) * s.v;
      }
      if (s.k === 'kugel') for (const o of G.solid) if (Math.hypot(s.x - o.x, s.y - o.y) < o.r + 3) { s.l = 0; boom(s.x, s.y); break; }
      if (s.x < 0 || s.y < 0 || s.x > MS || s.y > MS) s.l = 0;
      if (s.l <= 0) continue;
      for (const k of G.karts) {
        if (k === s.own && s.age < 40) continue;
        if (s.k === 'fleder' && s.tgt && k !== s.tgt) continue;
        if (Math.hypot(k.x - s.x, k.y - s.y) < (s.k === 'fass' ? 7 : 7.5) && k.z < 7 && !k.fall) {
          if (hit(k, s.k)) { s.l = 0; if (s.k === 'kugel') boom(s.x, s.y); break; }
          else if (s.k !== 'fass') { s.l = 0; break; }
        }
      }
    }
    G.shots = G.shots.filter(s => s.l > 0);
  }
  function boom(x, y) { for (let i = 0; i < 16; i++) G.parts.push({ x, y, h: 4, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4, vh: Math.random() * 2.2, l: 22 + Math.random() * 10, c: ['#fcfcfc', '#ffd040', '#ff6c28', '#5c5460'][i % 4], s: 2.2 }); }
  function pickups(k) {
    if (k.fall || k.z > 8) return;
    for (const b of G.boxes) if (!b.t && Math.abs(b.x - k.x) < 8 && Math.abs(b.y - k.y) < 8) {
      b.t = 240; for (let i = 0; i < 8; i++) G.parts.push({ x: b.x, y: b.y, h: 5, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, vh: Math.random() * 1.5, l: 18, c: ['#c8a0ff', '#ffe060'][i & 1], s: 1.6 });
      if (!k.item && !k.roll) k.roll = k.cpu ? 1 : 60;
      if (!k.cpu) Audio8.sfx('tink');
    }
    for (const c of G.coal) if (!c.t && Math.abs(c.x - k.x) < 6 && Math.abs(c.y - k.y) < 6) {
      c.t = c.loose ? -1 : 600; if (k.coal < 10) k.coal++; if (!k.cpu) Audio8.sfx('ding');
    }
    if (k.roll && --k.roll === 0) giveItem(k);
  }
  function step(P, I) {
    G.t++; if (G.shake > 0) G.shake *= 0.85;
    if (G.msg && --G.msg.t <= 0) G.msg = null;
    for (const b of G.boxes) if (b.t > 0) b.t--;
    for (const c of G.coal) if (c.t > 0) c.t--;
    G.coal = G.coal.filter(c => c.t >= 0);
    if (G.mode === 'intro') { // Kameraflug um die Startlinie
      const [x, y, i] = at(G.T, 0), a = G.T.A[i] + Math.PI * 0.85 - G.t * 0.018, r = 170 - G.t * 0.6;
      G.cx = x + Math.cos(a) * r; G.cy = y + Math.sin(a) * r; G.ca = a + Math.PI;
      if (G.t > 170 || (G.t > 20 && (P.jump || P.attack || P.start))) { G.mode = 'count'; G.t = 0; camFollow(true); }
      return;
    }
    if (G.mode === 'count') {
      camFollow();
      if (G.t === 1 || G.t === 61 || G.t === 121) Audio8.sfx('tick');
      const me = G.me; if (P.jump) me.rocket = G.t >= 150 ? 1 : -1;
      for (const k of G.karts) if (k.cpu && G.t === 160 && Math.random() < 0.45 + G.cls * 0.15) k.rocket = 1;
      if (G.t >= 180) {
        G.mode = 'race'; G.t = 0; Audio8.sfx('horn'); Audio8.sfx('steam');
        for (const k of G.karts) { if (k.rocket > 0) { k.boost = 50; k.v = 1; } else if (k.rocket < 0) { k.spin = 24; for (let i = 0; i < 6; i++) G.parts.push({ x: k.x, y: k.y, h: 9, vx: 0, vy: 0, vh: 0.5, l: 30, c: '#3c3440', s: 3, grow: 0.1 }); } k.rocket = 0; }
        G.msg = { k: 'kartGo', t: 60 };
      }
      return;
    }
    if (G.mode === 'race' || G.mode === 'finish' || G.mode === 'res') {
      G.clock++;
      const me = G.me;
      if (G.mode === 'race') {
        me.steer = (I.left ? -1 : 0) + (I.right ? 1 : 0); me.brake = !!I.down; if (P.jump) me.hop = true; me.hold = !!I.jump;
        if ((P.attack || P.sub) && me.item && !me.roll) me.use = true;
      }
      const ranked = rank(), lead = ranked[0];
      for (const k of G.karts) {
        if (k.cpu || k.bot) { // k.bot: der Held fährt selbst (nur für Tests und Vorschaubilder)
          ctrlAI(k);
          if (k.cpu) { const d = k.prog - me.prog; k.aiF = CLS[G.cls].ai * (k.done ? 0.85 : d > 70 ? 0.93 : d < -90 ? 1.06 : d < -30 ? 1.025 : 1); }
          if (Math.abs(k.v) < 0.3 && !k.spin && !k.fall && G.mode !== 'count') { if (++k.stuck > 90) { k.stuck = 0; k.fall = 31; } } else k.stuck = 0;
        }
        if (k.use) { k.use = false; useItem(k); }
        phys(k); pickups(k); progress(k);
      }
      bumpKarts(); shots();
      if (lead && G.mode === 'race' && me.wrong > 70 && !G.msg) G.msg = { k: 'kartWrong', t: 40 };
      if (G.mode === 'finish' && ++G.ft > 230) toResults();
    }
    camFollow();
    for (const p of G.parts) { p.x += p.vx; p.y += p.vy; p.h += p.vh; p.vh -= p.grow ? 0 : 0.08; if (p.grow) p.s += p.grow; p.l--; }
    G.parts = G.parts.filter(p => p.l > 0 && p.h > -1);
    if (G.parts.length > 260) G.parts.splice(0, G.parts.length - 260);
  }
  function toResults() {
    // wer noch fährt, wird nach dem Abstand eingeschätzt
    const avg = CLS[G.cls].v * 0.95;
    const left = G.karts.filter(k => !k.done).sort((a, b) => b.prog - a.prog);
    for (const k of left) { k.done = true; k.fin = ++G.finN; k.time = G.clock + Math.round((G.T.N * (LAPS + 1) - k.prog) * STEP / avg); }
    const r = rank(); G.mode = 'res'; G.rsel = 0; G.rpage = 'race'; G.t = 0;
    if (G.kind === 'gp') { r.forEach((k, i) => { G.gp.pts[k.d] += PTS[i] || 0; k.got = PTS[i] || 0; }); G.gp.last = r.map(k => k.d); }
  }
  function cupEnd() {
    const order = DRV.map((_, i) => i).sort((a, b) => G.gp.pts[b] - G.gp.pts[a] || G.gp.last.indexOf(a) - G.gp.last.indexOf(b));
    const p = order.indexOf(sel.drv), f = F(), key = 'kart_cup_' + G.cls;
    let gold = 0; if (p < 3) gold = [500, 300, 150][p] * (G.cls + 1);
    const first = p < 3 && (!f[key] || p + 1 < f[key]);
    if (!first) gold = Math.round(gold / 5);
    if (p < 3) { if (!f[key] || p + 1 < f[key]) f[key] = p + 1; if (p === 0) f.kart_gold = 1; }
    if (gold && typeof W !== 'undefined') W.score += gold;
    if (typeof Castle !== 'undefined' && Castle.setFlag) Castle.setFlag('kart_played');
    G.cup = { order, p, gold, first }; G.mode = 'cup'; G.t = 0;
    Audio8.play(p === 0 ? 'fanfare' : 'clear'); if (p < 3) Audio8.sfx('clap');
  }

  // ---------------- Eingabe ----------------
  const PAGES = { mode: ['gp', 'tt', 'quit'], cls: [0, 1, 2], drv: [0, 1, 2, 3, 4, 5], trk: [0, 1, 2, 3] };
  function input(P, I) {
    if (!G) return true;
    const ok = P.jump || P.attack, back = P.sub || P.start;
    if (G.mode === 'menu') {
      G.t++; G.ca += 0.004; G.cx = 512 - Math.cos(G.ca) * 300; G.cy = 512 - Math.sin(G.ca) * 300;
      const items = PAGES[G.page], n = items.length;
      if (G.page === 'drv') { if (P.left) G.sel = (G.sel + n - 1) % n; if (P.right) G.sel = (G.sel + 1) % n; if (P.up || P.down) G.sel = (G.sel + 3) % n; if (P.left || P.right || P.up || P.down) Audio8.sfx('select'); }
      else { if (P.up) { G.sel = (G.sel + n - 1) % n; Audio8.sfx('select'); } if (P.down) { G.sel = (G.sel + 1) % n; Audio8.sfx('select'); } }
      if (back) {
        Audio8.sfx('select');
        if (G.page === 'mode') { leave(); return true; }
        if (G.page === 'cls') { G.page = 'mode'; G.sel = sel.mode; }
        else if (G.page === 'drv') { if (G.kind === 'gp') { G.page = 'cls'; G.sel = sel.cls; } else { G.page = 'mode'; G.sel = sel.mode; } }
        else if (G.page === 'trk') { G.page = 'drv'; G.sel = sel.drv; }
        return false;
      }
      if (ok) {
        Audio8.sfx('select');
        const it = items[G.sel];
        if (G.page === 'mode') { if (it === 'quit') { leave(); return true; } sel.mode = G.sel; G.kind = it; G.page = it === 'gp' ? 'cls' : 'drv'; G.sel = it === 'gp' ? sel.cls : sel.drv; }
        else if (G.page === 'cls') { sel.cls = it; G.page = 'drv'; G.sel = sel.drv; }
        else if (G.page === 'drv') { sel.drv = it; if (G.kind === 'gp') { G.cls = sel.cls; G.gp = { race: 0, pts: DRV.map(() => 0), last: [] }; setupRace(0); } else { G.page = 'trk'; G.sel = sel.trk; } }
        else if (G.page === 'trk') { sel.trk = it; G.cls = 2; setupRace(it); }
      }
      return false;
    }
    if (G.mode === 'pause') {
      if (P.up) { G.psel = (G.psel + 2) % 3; Audio8.sfx('select'); }
      if (P.down) { G.psel = (G.psel + 1) % 3; Audio8.sfx('select'); }
      if (P.start || (ok && G.psel === 0)) { G.mode = G.pmode; Audio8.sfx('pause'); }
      else if (ok && G.psel === 1) { Audio8.sfx('select'); if (G.kind === 'gp' && G.gp.race === 0) G.gp.pts = DRV.map(() => 0); setupRace(G.ti); }
      else if (ok && G.psel === 2) { Audio8.sfx('select'); toMenu(); }
      return false;
    }
    if (G.mode === 'res') {
      step(P, { });
      if (G.t < 30) return false;
      if (G.kind === 'tt') {
        if (P.up) { G.rsel = (G.rsel + 2) % 3; Audio8.sfx('select'); }
        if (P.down) { G.rsel = (G.rsel + 1) % 3; Audio8.sfx('select'); }
        if (ok) { Audio8.sfx('select'); if (G.rsel === 0) setupRace(G.ti); else if (G.rsel === 1) { toMenu(); G.page = 'trk'; G.sel = sel.trk; G.kind = 'tt'; } else toMenu(); }
        else if (back) toMenu();
        return false;
      }
      if (ok || back) {
        Audio8.sfx('select');
        if (G.rpage === 'race') { G.rpage = 'stand'; G.t = 0; }
        else if (G.gp.race < TRACKS.length - 1) { G.gp.race++; setupRace(G.gp.race); }
        else cupEnd();
      }
      return false;
    }
    if (G.mode === 'cup') {
      G.t++; G.ca += 0.006; G.cx = 512 - Math.cos(G.ca) * 260; G.cy = 512 - Math.sin(G.ca) * 260;
      if (G.t > 60 && (ok || back)) { Audio8.sfx('select'); toMenu(); }
      return false;
    }
    if (P.start && (G.mode === 'race' || G.mode === 'count' || G.mode === 'intro' || G.mode === 'finish')) { G.pmode = G.mode; G.mode = 'pause'; G.psel = 0; Audio8.sfx('pause'); return false; }
    step(P, I);
    return false;
  }
  function toMenu() {
    const P0 = paint(G.ti); Object.assign(G, placeThings(P0.T));
    Object.assign(G, { mode: 'menu', page: 'mode', sel: sel.mode, karts: [], shots: [], parts: [], me: null, msg: null, t: 0, cup: null, rec: null });
    Audio8.tempo && Audio8.tempo(1); Audio8.play('kessel');
  }

  // ---------------- Zeichnen ----------------
  let cv = null, cx2 = null, img = null, buf = null, bw = 0;
  const FOGT = new Uint16Array(H);
  function ensureBuf(w) {
    if (bw === w && cv) return;
    bw = w; cv = document.createElement('canvas'); cv.width = w; cv.height = H - HZ; cx2 = cv.getContext('2d');
    img = cx2.createImageData(w, H - HZ); buf = new Uint32Array(img.data.buffer);
    for (let j = 0; j < H - HZ; j++) { const z = CAM_H * FOC / (j + 0.5); FOGT[j] = Math.round(clampN((z - 170) / 300, 0, 0.82) * 256); }
  }
  function floor(w) {
    const C = CACHE, TEX = C.TEX, OUT = C.OUT, fog = G.T.th.fog, fr = fog[0], fg = fog[1], fb = fog[2];
    const fx = Math.cos(G.ca), fy = Math.sin(G.ca), rx = -fy, ry = fx, cx = G.cx, cy = G.cy, step = View.lite ? 2 : 1, half = w / 2;
    for (let j = 0, rows = H - HZ; j < rows; j++) {
      const z = CAM_H * FOC / (j + 0.5), s = z / FOC, du = rx * s * step, dv = ry * s * step, f = FOGT[j], nf = 256 - f;
      let u = cx + fx * z - rx * s * half, v = cy + fy * z - ry * s * half, o = j * w;
      for (let x = 0; x < w; x += step, u += du, v += dv) {
        const iu = Math.floor(u), iv = Math.floor(v);
        let c = (iu | iv) & ~1023 ? OUT : TEX[(iv << 10) | iu];
        if (f) c = (255 << 24 | (((c >> 16 & 255) * nf + fb * f) >> 8) << 16 | (((c >> 8 & 255) * nf + fg * f) >> 8) << 8 | (((c & 255) * nf + fr * f) >> 8)) >>> 0;
        buf[o + x] = c; if (step === 2 && x + 1 < w) buf[o + x + 1] = c;
      }
    }
    cx2.putImageData(img, 0, 0);
  }
  function drawWorld(ctx, w) {
    const T = G.T, ca = G.ca, fx = Math.cos(ca), fy = Math.sin(ca), rx = -fy, ry = fx, sh = G.shake > 0.5 ? Math.round((Math.random() - 0.5) * G.shake) : 0;
    const sk = sky(T); let x0 = ((w / 2 - ca * FOC) % SKYW + SKYW) % SKYW; x0 = Math.round(x0);
    ctx.drawImage(sk, x0 - SKYW, sh); ctx.drawImage(sk, x0, sh); if (x0 + SKYW < w) ctx.drawImage(sk, x0 + SKYW, sh);
    floor(w); ctx.drawImage(cv, 0, HZ + sh);
    const cx = G.cx, cy = G.cy, L = [];
    const proj = (x, y) => { const dx = x - cx, dy = y - cy, z = dx * fx + dy * fy; if (z < 6 || z > 720) return null; const sx = w / 2 + (dx * rx + dy * ry) * FOC / z; if (sx < -80 || sx > w + 80) return null; return { z, sx, sy: HZ + sh + CAM_H * FOC / z, sc: FOC / (z * PXU) }; };
    for (const o of G.deco) { const p = proj(o.x, o.y); if (p && !(o.gate && p.z < 14)) { p.o = o; p.t = 0; L.push(p); } }
    for (const b of G.boxes) if (!b.t) { const p = proj(b.x, b.y); if (p) { p.o = b; p.t = 1; L.push(p); } }
    for (const c of G.coal) if (!c.t) { const p = proj(c.x, c.y); if (p && p.z < 420) { p.o = c; p.t = 2; L.push(p); } }
    for (const s of G.shots) { const p = proj(s.x, s.y); if (p) { p.o = s; p.t = 3; L.push(p); } }
    for (const k of G.karts) { const p = proj(k.x, k.y); if (p) { p.o = k; p.t = 4; L.push(p); } }
    for (const q of G.parts) { const p = proj(q.x, q.y); if (p && p.z < 500) { p.o = q; p.t = 5; L.push(p); } }
    L.sort((a, b) => b.z - a.z);
    ctx.imageSmoothingEnabled = false;
    for (const p of L) {
      const o = p.o, sc = p.sc;
      if (p.t === 0) spr(ctx, o.k, p.sx, p.sy + 1, sc * (DECO_MULT[o.k] || 1));
      else if (p.t === 1) { const bob = Math.sin(G.t * 0.08 + o.x) * 1.5 + 4; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(p.sx - 4 * sc * 3, p.sy - sc * 2, 8 * sc * 3, sc * 3); spr(ctx, 'wunder', p.sx, p.sy - bob * sc * PXU, sc); }
      else if (p.t === 2) spr(ctx, 'kohle', p.sx, p.sy, sc);
      else if (p.t === 3) { const n = o.k === 'fleder' ? 'fleder' + ((G.t >> 3) & 1) : o.k; if (o.h) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.sx, p.sy, 4 * sc * PXU / 3, 1.5 * sc * PXU / 3, 0, 0, 7); ctx.fill(); } spr(ctx, n, p.sx, p.sy - o.h * sc * PXU, sc); }
      else if (p.t === 4) drawKart(ctx, o, p);
      else if (p.t === 5) { // Funken als kleine Quadrate; Rauch als weiche Wolke, die dicht vor der Kamera ausblendet
        const near = o.grow ? clampN((p.z - 14) / 24, 0, 1) : clampN((p.z - 6) / 10, 0, 1); if (near <= 0) continue;
        const s = Math.min(o.grow ? 16 : 5, Math.max(1, o.s * sc * 1.6)), y = p.sy - o.h * sc * PXU;
        ctx.globalAlpha = Math.min(1, o.l / 12) * (o.grow ? 0.45 : 1) * near; ctx.fillStyle = o.c;
        if (o.grow && s > 2.5) { ctx.beginPath(); ctx.arc(p.sx, y, s / 2, 0, 7); ctx.fill(); } else ctx.fillRect(Math.round(p.sx - s / 2), Math.round(y - s / 2), Math.ceil(s), Math.ceil(s));
        ctx.globalAlpha = 1; }
    }
  }
  function drawKart(ctx, k, p) {
    const sc = p.sc, va = Math.atan2(k.y - G.cy, k.x - G.cx), fr = ((Math.round(adiff(k.a + k.spinA, va) / (Math.PI / 8)) % 16) + 16) % 16;
    const lift = k.z * sc * PXU;
    if (k.fall > 30) { // versinkt
      const sink = (70 - k.fall) * 0.5 * sc;
      ctx.save(); ctx.beginPath(); ctx.rect(p.sx - 60 * sc, p.sy - 60 * sc, 120 * sc, 60 * sc + 1); ctx.clip(); kartSpr(ctx, k.d, fr, p.sx, p.sy + sink, sc); ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(p.sx, p.sy, 13 * sc, 4 * sc, 0, 0, 7); ctx.fill();
    if (k.inv > 0 && !k.spin && (G.t & 3) < 1 && !k.fall) return;
    kartSpr(ctx, k.d, fr, p.sx, p.sy - lift, sc);
    if (k.fall > 0) { spr(ctx, 'fleder' + ((G.t >> 2) & 1), p.sx, p.sy - lift - 22 * sc, sc * 1.4); ctx.strokeStyle = '#3c3440'; ctx.lineWidth = Math.max(1, sc); ctx.beginPath(); ctx.moveTo(p.sx, p.sy - lift - 24 * sc); ctx.lineTo(p.sx, p.sy - lift - 14 * sc); ctx.stroke(); }
    if (k.drift && k.charge >= 70) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = k.charge >= 150 ? 'rgba(255,140,40,0.55)' : 'rgba(100,180,252,0.5)'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(p.sx + sd * 14 * sc, p.sy - 3 * sc, (3 + (G.t & 3)) * sc, 0, 7); ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; }
  }
  const ICON = { dampf: 'wunder', kugel: 'kugel', fass: 'fass', fleder: 'fleder0' };
  function itemIcon(ctx, it, x, y) {
    if (it === 'dampf') { ctx.fillStyle = '#e8f4fc'; for (const [dx, dy, r] of [[-5, 2, 5], [3, 0, 6], [0, -5, 5], [7, 4, 4]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); } ctx.fillStyle = '#ff9c30'; ctx.beginPath(); ctx.moveTo(x - 6, y + 9); ctx.lineTo(x + 2, y + 9); ctx.lineTo(x - 2, y + 3); ctx.fill(); return; }
    const m = MAP[ICON[it]]; if (!m) return; const s = Math.min(22 / (m[2] / m[4]), 22 / (m[3] / m[4]), 1.4);
    spr(ctx, ICON[it], x, y + m[3] / m[4] * s / 2, s);
  }
  function panel(ctx, x, y, w, h, a = 0.82) { ctx.fillStyle = 'rgba(8,6,18,' + a + ')'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#c89c3c'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); }
  function hud(ctx, w) {
    const k = G.me, n = G.karts.length;
    Font.draw(ctx, tr('kartLap') + ' ' + clampN(k.lap, 1, LAPS) + '/' + LAPS, 8, 8, '#fce8a0', { shadow: '#000' });
    Font.draw(ctx, fmt(G.clock), w - 8, 8, '#fcfcfc', { align: 'right', shadow: '#000' });
    if (k.laps.length) Font.draw(ctx, fmt(k.laps[k.laps.length - 1]), w - 8, 18, '#a8b8d8', { align: 'right', shadow: '#000' });
    ctx.globalAlpha = 0.85; ctx.drawImage(minimap(G.ti, 56), w - 62, 30); ctx.globalAlpha = 1;
    for (const o of G.karts) { ctx.fillStyle = o === k ? '#fcfcfc' : '#000'; ctx.fillRect(w - 62 + o.x * 56 / MS - 2, 30 + o.y * 56 / MS - 2, 4, 4); ctx.fillStyle = o.drv.col; ctx.fillRect(w - 62 + o.x * 56 / MS - 1, 30 + o.y * 56 / MS - 1, 2, 2); }
    if (n > 1) { // Platz und Rangliste
      const col = k.place === 0 ? '#fcd040' : k.place === 1 ? '#d8dce8' : k.place === 2 ? '#e8945c' : '#fcfcfc';
      Game.big(ctx, String(k.place + 1), 22, 202, 2, col, null, '#000'); Font.draw(ctx, '/' + n, 36, 214, '#d8d0c8', { shadow: '#000' });
      const r = G.karts.slice().sort((a, b) => a.place - b.place);
      r.forEach((o, i) => { const y = 36 + i * 13; ctx.fillStyle = o === k ? 'rgba(252,208,64,0.35)' : 'rgba(0,0,0,0.35)'; ctx.fillRect(4, y - 1, 30, 12); Font.draw(ctx, String(i + 1), 7, y + 2, o === k ? '#fce070' : '#c8c0b8'); kartSpr(ctx, o.d, 8, 24, y + 11, 0.32); });
    }
    // Gegenstand und Kesseldruck
    const bx = w - 34, by = 186; panel(ctx, bx - 16, by - 16, 32, 32, 0.6);
    if (k.roll) itemIcon(ctx, ['dampf', 'kugel', 'fass', 'fleder'][(G.t >> 2) & 3], bx, by);
    else if (k.item) { itemIcon(ctx, k.item, bx, by); if (k.itemN > 1) Font.draw(ctx, String(k.itemN), bx + 12, by + 8, '#fcfcfc', { shadow: '#000', align: 'right' }); }
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i < k.coal ? (k.coal >= 10 ? '#ff9c30' : '#e8c070') : 'rgba(40,36,44,0.8)'; ctx.fillRect(bx - 15 + i * 3, by + 20, 2, 4); }
    if (k.drift) { const c = Math.min(1, k.charge / 150); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(w / 2 - 20, 226, 40, 4); ctx.fillStyle = k.charge >= 150 ? '#ff9c30' : k.charge >= 70 ? '#7cc8fc' : '#c8c0b8'; ctx.fillRect(w / 2 - 20, 226, 40 * c, 4); }
    if (G.msg) { const s = tr(G.msg.k), sc = Font.width(s) * 2 > w - 30 ? 1 : 2; if ((G.msg.k !== 'kartWrong') || (G.t & 16)) Game.big(ctx, s, w / 2, 64, sc, G.msg.k === 'kartWrong' ? '#ff6c50' : '#fce070', null, '#000'); }
  }
  function draw(ctx, t) {
    if (!G) return;
    const w = View.w; ensureBuf(w);
    if (!ready() || !CACHE || !G.T || CACHE.ti !== G.ti) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, H); Font.draw(ctx, '…', w / 2, 116, '#fce070', { align: 'center' }); return; }
    drawWorld(ctx, w);
    if (G.mode === 'menu') { drawMenu(ctx, w); return; }
    if (G.mode === 'intro') { const nm = tr('kartT_' + G.T.id); panel(ctx, 0, 30, w, 54, 0.55); Game.big(ctx, nm, w / 2, 40, Font.width(nm) * 2 > w - 20 ? 1 : 2, '#fce070', null, '#000');
      Font.draw(ctx, (G.kind === 'gp' ? tr('kartGP') + ' – ' + (G.gp.race + 1) + '/' + TRACKS.length + ' – ' + (G.cls + 1) + ' BAR' : tr('kartTT')), w / 2, 66, '#d8d0c8', { align: 'center', shadow: '#000' });
      const tip = Game.wrapLine(tr('kartTip'), w - 40); panel(ctx, 10, 214 - tip.length * 10, w - 20, tip.length * 10 + 8, 0.6); tip.forEach((l, i) => Font.draw(ctx, l, w / 2, 218 - tip.length * 10 + i * 10, '#e8e0d0', { align: 'center', shadow: '#000' })); return; }
    if (G.mode !== 'res' && G.mode !== 'cup') hud(ctx, w); // Ergebnis und Siegerehrung ohne Rennanzeige
    if (G.mode === 'count') { const n = 3 - Math.floor(G.t / 60); Game.big(ctx, String(n), w / 2, 70, 3, ['#ff5040', '#fcb040', '#fce070'][3 - n], null, '#000');
      for (let i = 0; i < 3; i++) { ctx.fillStyle = '#18141c'; ctx.fillRect(w / 2 - 30 + i * 22, 40, 16, 16); ctx.fillStyle = i < 3 - n + 1 ? '#ff4030' : '#3c2c2c'; ctx.beginPath(); ctx.arc(w / 2 - 22 + i * 22, 48, 6, 0, 7); ctx.fill(); }
      if (G.t < 150) { const hl = Game.wrapLine(tr('kartHelp'), w - 120); hl.forEach((l, i) => Font.draw(ctx, l, w / 2, 230 - hl.length * 10 + i * 10, '#e8e0d0', { align: 'center', shadow: '#000' })); } }
    if (G.mode === 'finish') { const s = tr('kartFin'); Game.big(ctx, s, w / 2, 70, 2, '#fce070', null, '#000');
      if (G.kind === 'gp') Font.draw(ctx, tr('kartPlace', G.me.fin), w / 2, 100, '#fcfcfc', { align: 'center', shadow: '#000' });
      else if (G.rec) { Font.draw(ctx, fmt(G.rec.time), w / 2, 100, '#fcfcfc', { align: 'center', shadow: '#000' }); if (G.rec.newT) Font.draw(ctx, tr('kartNewBest'), w / 2, 112, '#7cf0a0', { align: 'center', shadow: '#000' }); } }
    if (G.mode === 'pause') { ctx.fillStyle = 'rgba(0,0,8,0.6)'; ctx.fillRect(0, 0, w, H); Game.big(ctx, tr('kartTitle'), w / 2, 60, 1, '#fce070', null, '#000');
      ['kartResume', 'kartRestart', 'kartQuit'].forEach((key, i) => Font.draw(ctx, (G.psel === i ? '> ' : '  ') + tr(key), w / 2, 104 + i * 16, G.psel === i ? '#fce070' : '#c8c0b8', { align: 'center', shadow: '#000' })); }
    if (G.mode === 'res') drawRes(ctx, w);
    if (G.mode === 'cup') drawCup(ctx, w);
  }
  function drawMenu(ctx, w) {
    ctx.fillStyle = 'rgba(4,2,12,0.45)'; ctx.fillRect(0, 0, w, H);
    const ttl = tr('kartTitle'); Game.big(ctx, ttl, w / 2, 14, Font.width(ttl) * 2 > w - 20 ? 1 : 2, ['#ffd060', '#ff8c30'], null, '#000');
    const pg = G.page;
    if (pg === 'mode' || pg === 'cls') {
      const items = pg === 'mode' ? [tr('kartGP'), tr('kartTT'), tr('kartQuit')] : ['1 BAR', '2 BAR', '3 BAR'];
      const pw = Math.min(w - 40, 220), px = (w - pw) / 2; panel(ctx, px, 64, pw, 22 + items.length * 18);
      Font.draw(ctx, pg === 'mode' ? tr('kartPickMode') : tr('kartPickCls'), w / 2, 70, '#a8b8d8', { align: 'center' });
      items.forEach((s, i) => {
        const y = 86 + i * 18, on = G.sel === i; Font.draw(ctx, (on ? '> ' : '') + s, w / 2, y, on ? '#fce070' : '#d8d0c8', { align: 'center', shadow: '#000' });
        if (pg === 'cls') { const c = F()['kart_cup_' + i]; if (c) cup(ctx, w / 2 + 50, y + 3, ['#fcd040', '#d8dce8', '#e8945c'][c - 1]); }
      });
      const note = pg === 'mode' ? tr(G.sel === 0 ? 'kartGPNote' : G.sel === 1 ? 'kartTTNote' : 'kartQuitNote') : tr('kartClsNote' + G.sel);
      Game.wrapLine(note, w - 40).forEach((l, i) => Font.draw(ctx, l, w / 2, 160 + i * 10, '#c8c0b8', { align: 'center', shadow: '#000' }));
      Font.draw(ctx, tr('kartMenuHelp'), w / 2, 224, '#8c84a0', { align: 'center' });
      return;
    }
    if (pg === 'drv') {
      Font.draw(ctx, tr('kartPickDrv'), w / 2, 40, '#a8b8d8', { align: 'center', shadow: '#000' });
      const cw = Math.min(96, (w - 16) / 3);
      DRV.forEach((d, i) => {
        const cx = w / 2 + ((i % 3) - 1) * cw, cy = 56 + (i / 3 | 0) * 62, on = G.sel === i;
        ctx.fillStyle = on ? 'rgba(252,208,64,0.22)' : 'rgba(8,6,18,0.6)'; ctx.fillRect(cx - cw / 2 + 2, cy, cw - 4, 58);
        if (on) { ctx.fillStyle = '#fcd040'; ctx.fillRect(cx - cw / 2 + 2, cy, cw - 4, 1); ctx.fillRect(cx - cw / 2 + 2, cy + 57, cw - 4, 1); }
        kartSpr(ctx, i, on ? (G.t >> 3) & 15 : 2, cx, cy + 42, on ? 1 : 0.85);
        const nm = tr('kartD_' + d.id); Font.draw(ctx, nm, cx, cy + 48, on ? '#fce070' : '#d8d0c8', { align: 'center' });
      });
      const d = DRV[G.sel], stats = [['kartS_spd', d.spd, 0.95, 1.05], ['kartS_acc', d.acc, 0.85, 1.2], ['kartS_han', d.han, 0.9, 1.15], ['kartS_wt', d.wt, 0.7, 1.45]];
      const sx = w / 2 - 110;
      stats.forEach(([key, v, lo, hi], i) => { const x = sx + (i % 2) * 120, y = 186 + (i >> 1) * 12; Font.draw(ctx, tr(key), x, y, '#a8b8d8'); const f = clampN((v - lo) / (hi - lo), 0.08, 1); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 56, y + 1, 50, 5); ctx.fillStyle = d.col; ctx.fillRect(x + 56, y + 1, Math.round(50 * f), 5); });
      Font.draw(ctx, tr('kartMenuHelp'), w / 2, 224, '#8c84a0', { align: 'center' });
      return;
    }
    if (pg === 'trk') {
      Font.draw(ctx, tr('kartPickTrk'), w / 2, 40, '#a8b8d8', { align: 'center', shadow: '#000' });
      const pw = Math.min(w - 20, 300), px = (w - pw) / 2; panel(ctx, px, 54, pw, 150);
      TRACKS.forEach((T, i) => {
        const y = 64 + i * 34, on = G.sel === i, f = F();
        Font.draw(ctx, (on ? '> ' : '') + tr('kartT_' + T.id), px + 10, y, on ? '#fce070' : '#d8d0c8', { shadow: '#000' });
        Font.draw(ctx, tr('kartBest') + ' ' + (f['kart_t_' + i] ? fmt(f['kart_t_' + i]) : '-:--.--'), px + 18, y + 11, '#a8b8d8');
        Font.draw(ctx, tr('kartBestLap') + ' ' + (f['kart_l_' + i] ? fmt(f['kart_l_' + i]) : '-:--.--'), px + 18, y + 20, '#8c94b8');
      });
      ctx.drawImage(minimap(G.sel, 72), px + pw - 80, 92);
      Font.draw(ctx, tr('kartMenuHelp'), w / 2, 224, '#8c84a0', { align: 'center' });
    }
  }
  function cup(ctx, x, y, col) { ctx.fillStyle = col; ctx.fillRect(x - 4, y - 4, 8, 5); ctx.fillRect(x - 1, y + 1, 2, 3); ctx.fillRect(x - 3, y + 4, 6, 2); ctx.fillRect(x - 6, y - 3, 2, 3); ctx.fillRect(x + 4, y - 3, 2, 3); }
  function drawRes(ctx, w) {
    ctx.fillStyle = 'rgba(4,2,12,0.62)'; ctx.fillRect(0, 0, w, H);
    const pw = Math.min(w - 20, 300), px = (w - pw) / 2;
    if (G.kind === 'tt') {
      const k = G.me; Game.big(ctx, tr('kartT_' + G.T.id), w / 2, 24, 1, '#fce070', null, '#000'); panel(ctx, px, 50, pw, 110);
      k.laps.forEach((l, i) => Font.draw(ctx, tr('kartLap') + ' ' + (i + 1) + '   ' + fmt(l) + (G.rec && l === G.rec.best && G.rec.newL ? '  ' + tr('kartLapRec') : ''), px + 16, 60 + i * 12, '#d8d0c8'));
      Font.draw(ctx, tr('kartTotal') + '   ' + fmt(k.time), px + 16, 104, '#fcfcfc');
      if (G.rec && G.rec.newT) Font.draw(ctx, tr('kartNewBest'), px + 16, 118, '#7cf0a0');
      const f = F(); Font.draw(ctx, tr('kartBest') + ' ' + fmt(f['kart_t_' + G.ti] || k.time), px + 16, 140, '#a8b8d8');
      ['kartRetry', 'kartOther', 'kartQuit'].forEach((key, i) => Font.draw(ctx, (G.rsel === i ? '> ' : '  ') + tr(key), w / 2, 176 + i * 14, G.rsel === i ? '#fce070' : '#c8c0b8', { align: 'center', shadow: '#000' }));
      return;
    }
    const race = G.rpage === 'race';
    Game.big(ctx, race ? tr('kartT_' + G.T.id) : tr('kartStand'), w / 2, 16, 1, '#fce070', null, '#000');
    panel(ctx, px, 40, pw, 6 * 22 + 10);
    const rows = race ? G.karts.slice().sort((a, b) => a.fin - b.fin).map(k => ({ d: k.d, a: fmt(k.time), b: '+' + k.got }))
      : DRV.map((_, i) => i).sort((a, b) => G.gp.pts[b] - G.gp.pts[a] || G.gp.last.indexOf(a) - G.gp.last.indexOf(b)).map(d => ({ d, a: '', b: String(G.gp.pts[d]) }));
    rows.forEach((r, i) => {
      const y = 48 + i * 22, me = r.d === sel.drv, show = G.t > i * 6;
      if (!show) return;
      if (me) { ctx.fillStyle = 'rgba(252,208,64,0.2)'; ctx.fillRect(px + 2, y - 2, pw - 4, 20); }
      Font.draw(ctx, (i + 1) + '.', px + 10, y + 5, i === 0 ? '#fcd040' : '#d8d0c8');
      kartSpr(ctx, r.d, 8, px + 38, y + 18, 0.5);
      Font.draw(ctx, tr('kartD_' + DRV[r.d].id), px + 54, y + 5, me ? '#fce070' : '#e8e0d8');
      Font.draw(ctx, r.a, px + pw - 60, y + 5, '#a8b8d8', { align: 'right' });
      Font.draw(ctx, r.b, px + pw - 12, y + 5, '#fcfcfc', { align: 'right' });
    });
    Font.draw(ctx, race ? tr('kartPts') : (G.gp.race < TRACKS.length - 1 ? tr('kartNextRace', G.gp.race + 2, TRACKS.length) : tr('kartToCup')), w / 2, 190, '#a8b8d8', { align: 'center', shadow: '#000' });
    if (G.t > 30 && (G.t & 32)) Font.draw(ctx, tr('kartOn'), w / 2, 222, '#fce070', { align: 'center', shadow: '#000' });
  }
  function drawCup(ctx, w) {
    ctx.fillStyle = 'rgba(4,2,12,0.5)'; ctx.fillRect(0, 0, w, H);
    const C = G.cup; Game.big(ctx, tr('kartCupEnd'), w / 2, 14, 1, '#fce070', null, '#000');
    // Siegertreppchen
    const pod = [[1, 0, 150], [0, -1, 136], [2, 1, 160]];
    for (const [rk, col, top] of pod) {
      const d = C.order[rk], x = w / 2 + col * 72; ctx.fillStyle = ['#c8a030', '#a8acb8', '#b8784c'][rk]; ctx.fillRect(x - 30, top, 60, 200 - top); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 30, top, 60, 3);
      Game.big(ctx, String(rk + 1), x, top + 8, 1, '#fcfcfc', null, '#000');
      const bob = rk === 0 ? Math.abs(Math.sin(G.t * 0.08)) * 4 : 0; kartSpr(ctx, d, 8, x, top - 2 - bob, 1.1);
      Font.draw(ctx, tr('kartD_' + DRV[d].id), x, top - 46, d === sel.drv ? '#fce070' : '#e8e0d8', { align: 'center', shadow: '#000' });
    }
    const q = tr('kartQ_' + DRV[C.order[0]].id); Game.wrapLine(q, w - 40).forEach((l, i) => Font.draw(ctx, l, w / 2, 34 + i * 10, '#e8e0d0', { align: 'center', shadow: '#000' }));
    const msg = C.p < 3 ? tr('kartCupWin', C.p + 1) : tr('kartCupLose', C.p + 1);
    Font.draw(ctx, msg, w / 2, 206, C.p === 0 ? '#fcd040' : '#d8d0c8', { align: 'center', shadow: '#000' });
    if (C.gold) Font.draw(ctx, '+' + C.gold + ' ' + tr('kartGold'), w / 2, 217, '#fce070', { align: 'center', shadow: '#000' });
    if (G.t > 60 && (G.t & 32)) Font.draw(ctx, tr('kartOn'), w / 2, 229, '#a8b8d8', { align: 'center', shadow: '#000' });
  }

  // ---------------- Kesselgarage an der Versuchsstrecke ----------------
  class Garage extends Ent {
    constructor(d) { super(d.x * T - 48, (d.y + 1) * T - 64, 96, 64); this.kind = 'prop'; this.k = 0; this.t = 0; }
    update() {
      this.t++; const p = W.player, near = p && p.alive && p.state === 'normal' && p.onGround && Math.abs(p.cx - this.cx) < 30 && Math.abs(p.feet - (this.y + this.h)) < 6 && Game.state === 'play';
      this.near = near; this.k = clampN(this.k + (near ? 0.12 : -0.08), 0, 1);
      if (near && Input.pressed.up && !Castle.talk) { p.vx = 0; open(); }
      if (this.t % 9 === 0) W.spawn(new Particle(this.x + 78 + rnd(-1, 1), this.y + 4, rnd(-0.1, 0.1), rnd(-0.6, -0.3), '#b8b0c0', 40, 2, 0));
    }
    draw(ctx) {
      const x = Math.round(this.x - W.cam.x), y = Math.round(this.y - W.cam.y);
      if (x < -110 || x > View.w + 10) return;
      ctx.fillStyle = '#3c2418'; ctx.fillRect(x + 4, y + 14, 88, 50);                                                  // Ziegelwand
      for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) { ctx.fillStyle = (r + c) % 3 ? '#5c3424' : '#6c3c28'; ctx.fillRect(x + 5 + c * 10 + (r & 1) * 5, y + 15 + r * 8, 9, 7); }
      ctx.fillStyle = '#18100c'; ctx.beginPath(); ctx.moveTo(x + 22, y + 64); ctx.lineTo(x + 22, y + 34); ctx.arc(x + 48, y + 34, 26, Math.PI, 0); ctx.lineTo(x + 74, y + 64); ctx.fill(); // Torbogen
      ctx.fillStyle = '#2c2c34'; ctx.fillRect(x + 76, y - 4, 6, 18);                                                    // Schornstein
      ctx.fillStyle = '#4c1c14'; ctx.fillRect(x, y + 8, 96, 8); ctx.fillStyle = '#c89c3c'; ctx.fillRect(x, y + 8, 96, 1);   // Dachkante
      const s = tr('kartTitle'), sw = Math.max(68, Font.width(s) + 8);
      ctx.fillStyle = '#1c1410'; ctx.fillRect(x + 48 - sw / 2, y - 2, sw, 12); ctx.fillStyle = '#c89c3c'; ctx.fillRect(x + 48 - sw / 2, y - 2, sw, 1); ctx.fillRect(x + 48 - sw / 2, y + 9, sw, 1);
      Font.draw(ctx, s, x + 48, y + 1, (this.t >> 4) & 1 ? '#fce070' : '#ff9c40', { align: 'center' });
      if (ready()) kartSpr(ctx, 0, ((this.t >> 4) % 16 + 16) % 16 === 0 ? 0 : 8, x + 48, y + 60, 0.9);                // Kart im Tor
      for (let i = 0; i < 6; i++) { ctx.fillStyle = ((this.t >> 3) + i) % 3 ? '#fcd070' : '#5c3c1c'; ctx.fillRect(x + 8 + i * 16, y + 18, 2, 2); }
    }
    drawHud(ctx) {
      if (this.k <= 0.02 || Castle.talk) return;
      const lines = Game.wrapLine('↑ ' + tr('kartGarage'), Math.min(View.w - 40, 280)), wd = Math.max(...lines.map(l => Font.width(l))) + 24, h = lines.length * 10 + 9, x = Math.round(View.cx - wd / 2), y = 192 - h;
      ctx.save(); ctx.globalAlpha = this.k; ctx.fillStyle = 'rgba(20,8,4,0.86)'; ctx.fillRect(x, y, wd, h); ctx.fillStyle = '#ff9c40'; ctx.fillRect(x, y, wd, 1); ctx.fillRect(x, y + h - 1, wd, 1);
      lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 5 + i * 10, '#fce8c8', { align: 'center', shadow: '#000' })); ctx.restore();
    }
  }

  // Testhilfen
  const test = {
    clearance(ti) { const T = buildPath(TRACKS[ti]); let min = 1e9, at2 = null; for (let i = 0; i < T.N; i += 2) for (let j = i + 60; j < T.N; j += 2) { if (T.N - j + i < 60) continue; const d = Math.hypot(T.X[i] - T.X[j], T.Y[i] - T.Y[j]); if (d < min) { min = d; at2 = [i, j]; } } return { min: Math.round(min), at: at2, N: T.N, len: T.N * STEP }; },
    race(o) { if (!G) open(); sel.drv = o.drv || 0; sel.cls = o.cls || 0; G.kind = o.kind || 'gp'; G.cls = o.kind === 'tt' ? 2 : sel.cls; if (G.kind === 'gp') G.gp = { race: o.race || 0, pts: DRV.map(() => 0), last: [] }; setupRace(o.track || 0); },
    auto(on) { if (G && G.me) G.me.bot = !!on; },
    tick(n, P = {}, I = {}) { for (let i = 0; i < n && G; i++) { if (G.mode === 'pause' || G.mode === 'menu' || G.mode === 'cup') break; if (G.mode === 'res') { input(P, I); continue; } step(P, I); } },
    surf: (x, y) => surf(x, y), paint, at: (ti, f, lat) => at(buildPath(TRACKS[ti]), f, lat), hit, startFall, rank, TRACKS, DRV,
  };
  return { open, input, draw, make: (d) => new Garage(d), Garage, MAP, test, get game() { return G; }, TRACKS, DRV };
})();
