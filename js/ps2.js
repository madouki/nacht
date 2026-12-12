// PS2-Look: kleiner Software-3D-Renderer für Hintergründe. Low-Poly-Körper mit Sonnen- und Himmelslicht,
// Luftperspektive (Dunst), gerendert in halber Auflösung und weich hochskaliert – wie die Bilinear-Filterung der PS2.
// Dazu die Sonnenkathedrale (Stadt aus Kathedrale, Strebebögen und Türmen im ewigen Sonnenuntergang) und der
// Sonnenturm: ein Zylinder, um den man herum nach oben klettert – der Turm dreht sich, die Stadt kreist dahinter.
'use strict';

const PS2 = (() => {
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------------- Meshbau ----------------
  const mesh = () => ({ v: [], f: [] });
  const vtx = (m, x, y, z) => { m.v.push(x, y, z); return m.v.length / 3 - 1; };
  function face(m, idx, col, center, o = {}) {
    const V = m.v, a = idx[0] * 3, b = idx[1] * 3, c = idx[idx.length - 1] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (center) { // Normale nach außen (weg vom Körpermittelpunkt) – so ist die Eckreihenfolge egal
      let fx = 0, fy = 0, fz = 0;
      for (const i of idx) { fx += V[i * 3]; fy += V[i * 3 + 1]; fz += V[i * 3 + 2]; }
      fx /= idx.length; fy /= idx.length; fz /= idx.length;
      if (nx * (fx - center[0]) + ny * (fy - center[1]) + nz * (fz - center[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    }
    m.f.push({ i: idx, c: col, n: [nx, ny, nz], e: o.e || 0, two: !!o.two, a: o.a || 1 }); // a < 1: Glas (durchscheinend)
  }
  function box(m, cx, y0, cz, w, h, d, col, o = {}) {
    const hw = w / 2, hd = d / 2, rot = o.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot);
    const P = (x, y, z) => vtx(m, cx + x * cs - z * sn, y, cz + x * sn + z * cs);
    const a = P(-hw, y0, -hd), b = P(hw, y0, -hd), c = P(hw, y0, hd), d2 = P(-hw, y0, hd);
    const e = P(-hw, y0 + h, -hd), f = P(hw, y0 + h, -hd), g = P(hw, y0 + h, hd), k = P(-hw, y0 + h, hd);
    const C = [cx, y0 + h / 2, cz];
    face(m, [a, b, f, e], col, C, o); face(m, [b, c, g, f], col, C, o); face(m, [c, d2, k, g], col, C, o); face(m, [d2, a, e, k], col, C, o);
    face(m, [e, f, g, k], o.top || col, C, o);
    if (o.bottom) face(m, [a, d2, c, b], col, C, o);
  }
  function prism(m, cx, y0, cz, r, h, n, col, o = {}) { // senkrechte n-Eck-Säule (rTop: verjüngt)
    const rt = o.rTop ?? r, rot = o.rot || 0, bot = [], top = [], C = [cx, y0 + h / 2, cz];
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * Math.PI * 2;
      bot.push(vtx(m, cx + Math.cos(a) * r, y0, cz + Math.sin(a) * r)); top.push(vtx(m, cx + Math.cos(a) * rt, y0 + h, cz + Math.sin(a) * rt));
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(m, [bot[i], bot[j], top[j], top[i]], col, C, o); }
    if (o.cap !== false) face(m, top.slice().reverse(), o.top || col, C, o);
  }
  function cone(m, cx, y0, cz, r, h, n, col, o = {}) { // Turmhelm / Fiale
    const rot = o.rot || 0, base = [], apex = vtx(m, cx, y0 + h, cz), C = [cx, y0 + h / 3, cz];
    for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; base.push(vtx(m, cx + Math.cos(a) * r, y0, cz + Math.sin(a) * r)); }
    for (let i = 0; i < n; i++) face(m, [base[i], base[(i + 1) % n], apex], col, C, o);
  }
  function gable(m, cx, y0, cz, len, wid, h, col, o = {}) { // Satteldach, First entlang der lokalen z-Achse
    const rot = o.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot), P = (x, y, z) => vtx(m, cx + x * cs - z * sn, y, cz + x * sn + z * cs);
    const hw = wid / 2, hl = len / 2, C = [cx, y0 + h * 0.3, cz];
    const a = P(-hw, y0, -hl), b = P(hw, y0, -hl), c = P(hw, y0, hl), d = P(-hw, y0, hl), r0 = P(0, y0 + h, -hl), r1 = P(0, y0 + h, hl);
    face(m, [a, d, r1, r0], col, C, o); face(m, [b, r0, r1, c], col, C, o);
    face(m, [a, r0, b], o.end || col, C, o); face(m, [c, r1, d], o.end || col, C, o);
  }
  function beam(m, x0, y0, z0, x1, y1, z1, w, h, col, o = {}) { // Balken zwischen zwei Punkten (Strebebogen, Brücke)
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let sx = dz, sz = -dx; const sl = Math.hypot(sx, sz); if (sl < 1e-6) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; } // seitlich (waagerecht); senkrechte Balken: Seite entlang x
    const ux = -sz * dy, uy = sz * dx - sx * dz, uz = sx * dy; // oben
    const C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], hw = w / 2, hh = h / 2, P = [];
    for (const [px, py, pz] of [[x0, y0, z0], [x1, y1, z1]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(vtx(m, px + sx * a * hw + ux * b * hh, py + uy * b * hh, pz + sz * a * hw + uz * b * hh));
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; face(m, [P[k], P[j], P[4 + j], P[4 + k]], col, C, o); }
    if (!o.open) { face(m, [P[0], P[1], P[2], P[3]], col, C, o); face(m, [P[4], P[5], P[6], P[7]], col, C, o); } // open: ohne Stirnflächen (Rippen, lange Riegel)
  }

  // ---------------- Rendern ----------------
  // cam: { x, y, z, yaw, pitch, f, near, hy }  env: { sun:[x,y,z], sunC, amb, sky, fog, fogD }
  const CSSQ = new Map(); // Farben auf 4er-Stufen gerundet und zwischengespeichert: keine neuen Farb-Strings pro Fläche und Bild
  const css = (r, g, b) => {
    r = (r > 255 ? 255 : r) >> 2; g = (g > 255 ? 255 : g) >> 2; b = (b > 255 ? 255 : b) >> 2;
    const k = (r << 12) | (g << 6) | b; let s = CSSQ.get(k);
    if (!s) { s = `rgb(${r << 2},${g << 2},${b << 2})`; CSSQ.set(k, s); }
    return s;
  };
  // Puffer für die 3D-Bilder auf der CPU rastern: Tausende kleine Polygone pro Bild sind dort schnell, auf einer GPU-Canvas
  // kostet jeder einzelne Zeichenaufruf viel Verwaltung (die Karte brauchte so >100 ms pro Bild). Hochgeladen wird nur das fertige Bild.
  const CPU2D = { willReadFrequently: true };
  const POOL = []; // wiederverwendete Polygon-Datensätze (sonst Tausende neue Objekte pro Bild → Müllabfuhr-Ruckler)
  function render(x, W, H, list, cam, env) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const f = cam.f, hx = cam.cx ?? W / 2, hy = cam.cy ?? H * (cam.hy ?? 0.5), near = cam.near || 4; // cx/cy: Bildmitte verschoben (Ausschnitt eines größeren Bildes)
    const L = env.sun, S = env.sunC, A = env.amb, K = env.sky, F = env.fog, fd = env.fogD, R2 = env.rim, RC = env.rimC; // rim: optionales zweites Licht (Gegenlicht)
    let np = 0;
    for (const m of list) {
      const V = m.v, n = V.length / 3, P = m._p && m._p.length === V.length ? m._p : (m._p = new Float32Array(V.length));
      for (let i = 0; i < n; i++) {
        const X = V[i * 3] - cam.x, Y = V[i * 3 + 1] - cam.y, Z = V[i * 3 + 2] - cam.z;
        const x1 = X * cy - Z * sy, z1 = X * sy + Z * cy;
        P[i * 3] = x1; P[i * 3 + 1] = Y * cp - z1 * sp; P[i * 3 + 2] = Y * sp + z1 * cp;
      }
      for (const fc of m.f) {
        const i0 = fc.i[0] * 3;
        if (!fc.two && fc.n[0] * (cam.x - V[i0]) + fc.n[1] * (cam.y - V[i0 + 1]) + fc.n[2] * (cam.z - V[i0 + 2]) <= 0) continue; // Rückseite
        const ids = fc.i, nv = ids.length;
        let p = POOL[np]; if (!p) p = POOL[np] = { z: 0, n: 0, pts: new Float32Array(16), col: '' };
        if (p.pts.length < nv * 2) p.pts = new Float32Array(nv * 2);
        const pts = p.pts; let zs = 0, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, bad = false;
        for (let j = 0; j < nv; j++) {
          const i = ids[j] * 3, z = P[i + 2]; if (z < near) { bad = true; break; }
          const X = hx + P[i] * f / z, Y = hy - P[i + 1] * f / z;
          pts[j * 2] = X; pts[j * 2 + 1] = Y; zs += z;
          if (X < minX) minX = X; if (X > maxX) maxX = X; if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
        }
        if (bad || maxX < 0 || minX > W || maxY < 0 || minY > H) continue;
        const zm = zs / nv;
        let lc = env.static && fc._env === env ? fc._l : null; // Licht je Fläche: bei fester Umgebung nur einmal rechnen
        if (!lc) {
          const nn = fc.n, d = Math.max(0, nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]), up = 0.5 + 0.5 * nn[1];
          lc = [fc.c[0] * (A[0] + d * S[0] + up * K[0]), fc.c[1] * (A[1] + d * S[1] + up * K[1]), fc.c[2] * (A[2] + d * S[2] + up * K[2])];
          if (R2) { const d2 = Math.max(0, nn[0] * R2[0] + nn[1] * R2[1] + nn[2] * R2[2]); lc[0] += fc.c[0] * d2 * RC[0]; lc[1] += fc.c[1] * d2 * RC[1]; lc[2] += fc.c[2] * d2 * RC[2]; }
          if (fc.e) { lc[0] += 255 * fc.e; lc[1] += 200 * fc.e; lc[2] += 120 * fc.e; }
          if (env.static) { fc._l = lc; fc._env = env; }
        }
        const k = 1 - Math.exp(-zm * fd);
        p.z = zm; p.n = nv; p.a = fc.a; p.col = css(lc[0] * (1 - k) + F[0] * k, lc[1] * (1 - k) + F[1] * k, lc[2] * (1 - k) + F[2] * k);
        np++;
      }
    }
    const polys = POOL.slice(0, np).sort((a, b) => b.z - a.z);
    x.lineWidth = 0.7; x.lineJoin = 'round';
    for (const p of polys) {
      const q = p.pts, n2 = p.n * 2; x.fillStyle = p.col; x.strokeStyle = p.col;
      x.beginPath(); x.moveTo(q[0], q[1]); for (let k = 2; k < n2; k += 2) x.lineTo(q[k], q[k + 1]); x.closePath();
      if (p.a < 1) { x.globalAlpha = p.a; x.fill(); x.globalAlpha = 1; } else { x.fill(); x.stroke(); } // Kontur schließt Fugen (nicht bei Glas)
    }
    return np;
  }
  function project(cam, W, H, X, Y, Z) { // einzelner Punkt → [sx, sy, z]
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    X -= cam.x; Y -= cam.y; Z -= cam.z;
    const x1 = X * cy - Z * sy, z1 = X * sy + Z * cy, y2 = Y * cp - z1 * sp, z2 = Y * sp + z1 * cp;
    return [(cam.cx ?? W / 2) + x1 * cam.f / z2, (cam.cy ?? H * (cam.hy ?? 0.5)) - y2 * cam.f / z2, z2];
  }

  // ---------------- Sonnenkathedrale: die Stadt ----------------
  const STONE = [236, 214, 172], STONE2 = [214, 188, 146], ROOF = [92, 98, 120], GOLD = [246, 204, 96], DARK = [60, 46, 44];
  let city = null;
  function buildCity() {
    let s = 2024; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const m = mesh(), win = (x0, y0, z0, w, h, axis, side) => { // dunkle Spitzbogenfenster leicht vor der Wand
      if (axis === 'x') box(m, x0, y0, z0 + side * 1.5, w, h, 1, DARK);
      else box(m, x0 + side * 1.5, y0, z0, 1, h, w, DARK);
    };
    // Langhaus mit Satteldach, zwei Westtürme mit Helmen, Querhaus, Vierungsturm, Chor
    box(m, 0, 0, 0, 72, 92, 260, STONE); gable(m, 0, 92, 0, 262, 76, 44, ROOF, { end: STONE2 });
    for (let z = -100; z <= 100; z += 40) { win(37, 34, z, 12, 40, 'z', 1); win(-37, 34, z, 12, 40, 'z', -1); }
    for (const sx of [-48, 48]) {
      box(m, sx, 0, -150, 38, 196, 38, STONE2, { top: STONE }); cone(m, sx, 196, -150, 24, 118, 8, ROOF, { rot: Math.PI / 8 });
      cone(m, sx, 312, -150, 3, 16, 4, GOLD);
      for (const sy2 of [60, 120]) win(sx, sy2, -169, 12, 34, 'x', -1);
      for (const [px, pz] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) cone(m, sx + px, 196, -150 + pz, 5, 26, 4, STONE2);
    }
    box(m, 0, 40, -132, 54, 70, 4, STONE2); // Westfassade zwischen den Türmen
    prism(m, 0, 70, -135, 16, 2, 16, GOLD, { cap: true }); prism(m, 0, 72, -137, 12, 1, 16, DARK, { cap: true }); // Fensterrose
    box(m, 0, 0, 40, 200, 86, 62, STONE); gable(m, 0, 86, 40, 204, 66, 38, ROOF, { rot: Math.PI / 2, end: STONE2 });
    prism(m, 0, 92, 40, 24, 82, 8, STONE2, { rot: Math.PI / 8, top: STONE }); cone(m, 0, 174, 40, 26, 132, 8, ROOF, { rot: Math.PI / 8 }); cone(m, 0, 304, 40, 3, 18, 4, GOLD);
    prism(m, 0, 0, 132, 40, 86, 10, STONE, { rot: 0.31 }); cone(m, 0, 86, 132, 42, 50, 10, ROOF, { rot: 0.31 });
    // Strebebögen: Pfeiler mit Fialen, Bögen zur Hochwand
    for (const z of [-96, -50, -4, 84]) for (const sd of [-1, 1]) {
      box(m, sd * 98, 0, z, 16, 74, 16, STONE2, { top: STONE }); cone(m, sd * 98, 74, z, 8, 34, 4, STONE2, { rot: Math.PI / 4 });
      beam(m, sd * 92, 70, z, sd * 38, 88, z, 7, 6, STONE2); beam(m, sd * 92, 46, z, sd * 38, 62, z, 6, 5, STONE2);
    }
    // Stadt im Ring: schlanke Türme mit Goldspitzen, Brücken zwischen Nachbartürmen, Terrassen
    const towers = [];
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * Math.PI * 2 + rnd() * 0.3, R = 330 + rnd() * 230, h = 130 + rnd() * 210, r = 16 + rnd() * 12;
      const x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, n = rnd() < 0.5 ? 6 : 8;
      prism(m, x0, 0, z0, r, h, n, rnd() < 0.5 ? STONE : STONE2, { rTop: r * 0.86, top: STONE });
      cone(m, x0, h, z0, r * 1.05, h * 0.42, n, ROOF); cone(m, x0, h + h * 0.42, z0, 2, 12, 4, GOLD);
      box(m, x0, h * 0.62, z0, r * 2.3, 8, r * 2.3, STONE2); // Umgang
      towers.push([x0, z0, h]);
    }
    for (let i = 0; i < towers.length; i++) if (i % 2 === 0) {
      const [ax, az, ah] = towers[i], [bx, bz, bh] = towers[(i + 1) % towers.length], y = Math.min(ah, bh) * 0.55;
      beam(m, ax, y, az, bx, y, bz, 12, 8, STONE2);
    }
    for (let i = 0; i < 18; i++) { // Häuserblöcke und Terrassen
      const a = rnd() * Math.PI * 2, R = 180 + rnd() * 380;
      const x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, w = 40 + rnd() * 60, d = 40 + rnd() * 60, h = 30 + rnd() * 70;
      box(m, x0, 0, z0, w, h, d, STONE2, { rot: a, top: STONE }); gable(m, x0, h, z0, d, w, 18 + rnd() * 14, ROOF, { rot: a, end: STONE2 });
    }
    prism(m, 0, -40, 0, 700, 40, 12, [170, 140, 96], { top: [196, 166, 116] }); // Felsplateau der Stadt
    for (let i = 0; i < 16; i++) { // ferne Felsnadeln im Dunst
      const a = i / 16 * Math.PI * 2 + rnd() * 0.2, R = 1150 + rnd() * 300;
      prism(m, Math.cos(a) * R, -60, Math.sin(a) * R, 60 + rnd() * 70, 260 + rnd() * 360, 5, [150, 110, 90], { rTop: 14 + rnd() * 20 });
    }
    return [m];
  }
  const ENV = { sun: null, sunC: [1.12, 0.84, 0.52], amb: [0.5, 0.42, 0.4], sky: [0.2, 0.2, 0.27], fog: [252, 196, 132], fogD: 0.0006 };
  { const v = [-0.55, 0.32, 0.77], l = Math.hypot(...v); ENV.sun = v.map(c => c / l); }
  let buf = null;
  function getBuf(w, h) {
    if (!buf || buf.c.width !== w || buf.c.height !== h) { buf = { c: Sprites.canvas(w, h), key: null }; buf.x = buf.c.getContext('2d', CPU2D); }
    return buf;
  }
  // Zeitraffer: Tag und Nacht wechseln ständig (ein Tag = DAY Bilder). Je Tageszeit: Zenit, Mitte, Horizont, Dunst,
  // Sonnenlicht, Umgebungslicht, Wolkenfarbe. Die Sonne zieht über den Himmel, nachts scheint der Mond mit Sternen.
  const DAY = 1500;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const PH = [
    [0.00, '#060818', '#141838', '#2c2850', [34, 32, 70], [0.42, 0.48, 0.8], [0.2, 0.2, 0.32], '#3c4068'],   // Mitternacht
    [0.17, '#141838', '#4c3c70', '#b0687c', [120, 80, 110], [0.7, 0.45, 0.5], [0.26, 0.22, 0.3], '#8c6880'], // Morgengrauen
    [0.25, '#3c5ca8', '#c08aa0', '#fcb478', [236, 170, 140], [1.1, 0.72, 0.5], [0.4, 0.32, 0.34], '#fcc8b0'], // Morgenrot
    [0.40, '#3c78d8', '#8cbcf0', '#e8eef4', [196, 214, 236], [1.12, 1.08, 1.0], [0.56, 0.56, 0.62], '#fcfcfc'], // Mittag
    [0.58, '#5c80c0', '#c8b4b0', '#fcd28c', [252, 196, 132], [1.12, 0.84, 0.52], [0.5, 0.42, 0.4], '#fce8d0'], // goldener Nachmittag
    [0.72, '#3c2c68', '#c85c5c', '#fc8c3c', [236, 120, 80], [1.08, 0.5, 0.3], [0.36, 0.24, 0.28], '#fca070'], // Sonnenuntergang
    [0.83, '#0c0c2c', '#2c1c4c', '#6c2c4c', [70, 40, 80], [0.5, 0.42, 0.7], [0.22, 0.18, 0.3], '#5c4060'],   // Dämmerung
    [1.00, '#060818', '#141838', '#2c2850', [34, 32, 70], [0.42, 0.48, 0.8], [0.2, 0.2, 0.32], '#3c4068'],
  ];
  let TOD = null;
  function dayNight(frame) {
    const t = (frame % DAY) / DAY;
    let i = 0; while (i < PH.length - 2 && PH[i + 1][0] <= t) i++;
    const a = PH[i], b = PH[i + 1], k = (t - a[0]) / (b[0] - a[0]), mix = (u, v) => u.map((c, j) => c + (v[j] - c) * k);
    const col = (j) => mix(hex(a[j]), hex(b[j])).map(Math.round);
    const sunAng = (t - 0.22) / 0.56 * Math.PI, sunUp = t > 0.22 && t < 0.78, el = sunUp ? Math.sin(sunAng) : -0.2;
    const dir = sunUp ? [-0.9 + (t - 0.22) / 0.56 * 1.8, 0.12 + Math.max(0, el) * 0.9, 0.75] : [0.6 - ((t + 0.22) % 1) * 1.2, 0.5, 0.7]; // Mond nachts
    const l = Math.hypot(...dir);
    return TOD = { t, zen: col(1), mid: col(2), hor: col(3), fog: mix(a[4], b[4]), sunC: mix(a[5], b[5]), amb: mix(a[6], b[6]), cloud: col(7), dir: dir.map(c => c / l), sunUp,
      night: Math.max(0, Math.min(1, t < 0.25 ? 1 - Math.max(0, (t - 0.12) / 0.13) : t > 0.75 ? (t - 0.75) / 0.1 : 0)) };
  }
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  // Himmel mit Sonne bzw. Mond und Sternen, im Zeitraffer jagende Wolken (oben Bänke, unten ein Wolkenmeer)
  function sky(x, W, H, cam, t) {
    const D = TOD || dayNight(t);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgb(D.zen)); g.addColorStop(0.45, rgb(D.mid)); g.addColorStop(0.62, rgb(D.hor)); g.addColorStop(1, rgb(D.hor));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (D.night > 0.05) { // Sterne drehen sich langsam
      x.fillStyle = `rgba(255,255,255,${(D.night * 0.9).toFixed(2)})`;
      for (let i = 0; i < 70; i++) { const sx = ((i * 97.3 + t * 0.05 - cam.yaw * 60) % W + W) % W, sy = (i * 53.7) % (H * 0.55); x.fillRect(sx, sy, i % 7 ? 1 : 2, 1); }
    }
    const [sx, sy, sz] = project(cam, W, H, cam.x + ENV.sun[0] * 9000, cam.y + ENV.sun[1] * 9000, cam.z + ENV.sun[2] * 9000);
    if (sz > 0) {
      const R = W * (D.sunUp ? 0.6 : 0.3), rg = x.createRadialGradient(sx, sy, 0, sx, sy, R);
      if (D.sunUp) { rg.addColorStop(0, 'rgba(255,250,220,0.95)'); rg.addColorStop(0.05, 'rgba(255,236,170,0.8)'); rg.addColorStop(0.25, rgb(D.hor, 0.35)); rg.addColorStop(1, rgb(D.hor, 0)); }
      else { rg.addColorStop(0, 'rgba(240,244,255,1)'); rg.addColorStop(0.06, 'rgba(220,228,255,0.9)'); rg.addColorStop(0.1, 'rgba(160,170,230,0.25)'); rg.addColorStop(1, 'rgba(120,130,200,0)'); }
      x.fillStyle = rg; x.fillRect(0, 0, W, H);
    }
    const cl = D.cloud; // Wolkenbänke oben: weiche Ellipsen, rasen im Zeitraffer vorbei
    for (let i = 0; i < 9; i++) {
      const sp = 0.9 + (i % 3) * 0.5, y = H * (0.08 + (i * 37 % 40) / 100), rw = W * (0.18 + (i % 4) * 0.06), rh = H * (0.03 + (i % 3) * 0.012);
      const cx = ((i * 131 + t * sp - cam.yaw * 90 * (1 + i % 3)) % (W + rw * 2) + W + rw * 2) % (W + rw * 2) - rw;
      const gg = x.createRadialGradient(cx, y, 0, cx, y, rw); gg.addColorStop(0, rgb(cl, 0.55)); gg.addColorStop(0.6, rgb(cl, 0.25)); gg.addColorStop(1, rgb(cl, 0));
      x.save(); x.translate(cx, y); x.scale(1, rh / rw); x.translate(-cx, -y); x.fillStyle = gg; x.fillRect(cx - rw, y - rw, rw * 2, rw * 2); x.restore();
    }
    return [sx, sy, sz];
  }
  function cloudSea(x, W, H, t) { // Wolkenmeer unter der Stadt, strömt im Zeitraffer auf den Betrachter zu
    const D = TOD, cl = D.cloud, y0 = H * 0.7;
    for (let r = 0; r < 7; r++) {
      const k = ((r + (t * 0.012) % 1) / 7), y = y0 + k * k * H * 0.34, sc = 0.4 + k * 1.6, a = 0.18 + k * 0.4;
      for (let i = 0; i < 6; i++) {
        const rw = W * 0.12 * sc, cx = ((i * 97 + r * 53 + t * 0.4 * sc) % (W + rw * 2)) - rw;
        const gg = x.createRadialGradient(cx, y, 0, cx, y, rw); gg.addColorStop(0, rgb(cl, a)); gg.addColorStop(1, rgb(cl, 0));
        x.save(); x.translate(cx, y); x.scale(1, 0.32); x.translate(-cx, -y); x.fillStyle = gg; x.fillRect(cx - rw, y - rw, rw * 2, rw * 2); x.restore();
      }
    }
  }
  function rays(x, W, H, sun, t) { // Lichtstrahlen und Glanz über der Stadt (additiv)
    const [sx, sy, sz] = sun;
    if (sz <= 0) return;
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + t * 0.0012, b = a + 0.07 + 0.03 * Math.sin(t * 0.01 + i), L = W * 1.4;
      x.fillStyle = `rgba(255,214,150,${(0.05 + 0.03 * Math.sin(t * 0.013 + i * 1.7)).toFixed(3)})`;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L); x.lineTo(sx + Math.cos(b) * L, sy + Math.sin(b) * L); x.closePath(); x.fill();
    }
    x.restore();
  }
  // Kamera kreist um die Kathedrale (Laufen dreht die Architektur weg); hoch = Höhe im Raum
  function drawCathedral(ctx, cam, frame, opts = {}) {
    if (!city) city = buildCity();
    const w = View.w, lite = View.lite, W = Math.ceil(w / (lite ? 3 : 2)), H = Math.ceil(208 / (lite ? 3 : 2)), B = getBuf(W, H);
    const room = W_room(), maxY = Math.max(1, room.h * T - 208), climb = 1 - cam.y / maxY;
    const theta = opts.theta ?? (0.55 + cam.x * 0.0011), R = opts.R ?? 780, hgt = opts.hgt ?? (140 + climb * (opts.rise ?? 140));
    const c3 = { x: Math.sin(theta) * R + (opts.cx || 0), y: hgt, z: -Math.cos(theta) * R + (opts.cz || 0), yaw: -theta, pitch: opts.pitch ?? 0.1, f: W * 0.92, near: 6, hy: 0.56 };
    const key = (theta * 600 | 0) + '|' + (hgt | 0) + '|' + (frame >> 2) + '|' + W;
    if (B.key !== key) {
      B.key = key;
      const D = dayNight(frame); // Licht der Tageszeit auf die Stadt
      ENV.sun = D.dir; ENV.sunC = D.sunC; ENV.amb = D.amb; ENV.fog = D.fog; ENV.sky = [0.12 + D.amb[0] * 0.2, 0.12 + D.amb[1] * 0.2, 0.18 + D.amb[2] * 0.2];
      const x = B.x, sun = sky(x, W, H, c3, frame);
      render(x, W, H, city, c3, ENV);
      if (D.sunUp) rays(x, W, H, sun, frame);
      cloudSea(x, W, H, frame);
      const g = x.createLinearGradient(0, H * 0.62, 0, H); g.addColorStop(0, rgb(D.fog, 0)); g.addColorStop(1, rgb(D.fog, 0.55)); // Dunst über dem Abgrund
      x.fillStyle = g; x.fillRect(0, H * 0.62, W, H * 0.38);
    }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(B.c, 0, 0, W, H, 0, 0, w, 208); ctx.restore();
  }
  const W_room = () => (typeof W !== 'undefined' && W.room) ? W.room : { h: 13 };

  // ---------------- Sonnenturm: Aufstieg rund um einen Zylinder ----------------
  // Der Raum ist der abgewickelte Turmmantel (Breite = Umfang). Die Kamera folgt dem Helden, der Turm dreht sich darunter:
  // jede Bildspalte zeigt die Wand unter dem Winkel asin(dx/R); Vorsprünge sind kleine Kästen mit Seitenflächen,
  // Gegner hinter dem Turm verschwinden. Dahinter kreist die Stadt (eine volle Turmrunde = ein voller Kreis).
  const Tower = (() => {
    let tex = null, shade = null, shadeW = 0, shadeKey = '';
    const R = (room) => room.w * T / (Math.PI * 2);
    // Eisturm (Kapitel 3, abwärts): Mantel aus blauem Gletschereis – unregelmäßige Eisquader mit Lichtkante und Schattenfuge,
    // Risse, Reif, leuchtende Adern wie in der Eishöhle, alle 192 px ein vereister Ring mit Eiszapfen; die Textur schließt
    // nahtlos rundherum (jedes Element wird bei Bedarf ein zweites Mal um den Umfang versetzt gemalt)
    function buildIceTex(room) {
      const Wd = room.w * T, Hd = room.h * T, c = Sprites.canvas(Wd, Hd), x = c.getContext('2d');
      let s = 4111; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      const twice = (X, w, f) => { f(X); if (X + w > Wd) f(X - Wd); if (X < 0) f(X + Wd); };
      const g0 = x.createLinearGradient(0, 0, 0, Hd); g0.addColorStop(0, '#2c5c9c'); g0.addColorStop(0.5, '#244c8c'); g0.addColorStop(1, '#1a3a74');
      x.fillStyle = g0; x.fillRect(0, 0, Wd, Hd);
      for (let y = 0; y < Hd;) { // Eisquader in unregelmäßigen Lagen
        const lh = 14 + Math.floor(rnd() * 10);
        for (let X = -Math.floor(rnd() * 30); X < Wd;) {
          const bw = 18 + Math.floor(rnd() * 26), v = rnd(), col = [56 + v * 40, 112 + v * 50, 176 + v * 50];
          twice(X, bw, (bx) => {
            const g = x.createLinearGradient(bx, y, bx + bw, y + lh); g.addColorStop(0, `rgb(${col.map((n, i) => Math.min(255, n + 40 - i * 4) | 0)})`); g.addColorStop(1, `rgb(${col.map(n => n * 0.8 | 0)})`);
            x.fillStyle = g; x.fillRect(bx + 1, y + 1, bw - 2, lh - 2);
            x.fillStyle = 'rgba(214,240,255,0.55)'; x.fillRect(bx + 1, y + 1, bw - 2, 1); x.fillRect(bx + 1, y + 1, 1, lh - 2); // Lichtkante
            x.fillStyle = 'rgba(8,24,60,0.55)'; x.fillRect(bx + 1, y + lh - 2, bw - 2, 1); x.fillRect(bx + bw - 2, y + 1, 1, lh - 2); // Schattenfuge
            if (rnd() < 0.35) { x.strokeStyle = 'rgba(200,236,255,0.45)'; x.lineWidth = 0.7; x.beginPath(); const cx0 = bx + 3 + rnd() * (bw - 6); x.moveTo(cx0, y + 2); x.lineTo(cx0 + (rnd() - 0.5) * 8, y + lh * 0.5); x.lineTo(cx0 + (rnd() - 0.5) * 10, y + lh - 2); x.stroke(); } // Riss
            for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(240,252,255,0.5)'; x.fillRect(bx + 2 + rnd() * (bw - 4), y + 1 + rnd() * 3, 1, 1); } // Reif
          });
          X += bw;
        }
        y += lh;
      }
      for (let i = 0; i < 26; i++) { // leuchtende Adern im Eis
        const x0 = rnd() * Wd, y0 = rnd() * Hd, len = 60 + rnd() * 140, a = Math.PI / 2 + (rnd() - 0.5) * 1.2;
        twice(x0 - 80, 160, (ox) => {
          const bx = ox + 80;
          for (const [lw, col] of [[4, 'rgba(90,200,255,0.18)'], [1.4, 'rgba(160,236,255,0.8)']]) {
            x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(bx, y0);
            let px = bx, py = y0; for (let k = 1; k <= 8; k++) { px += Math.cos(a + Math.sin(k * 1.7 + i) * 0.6) * len / 8; py += Math.sin(a + Math.sin(k * 1.7 + i) * 0.6) * len / 8; x.lineTo(px, py); }
            x.stroke();
          }
        });
      }
      if (room.towerTex === 'cave') caveTex(x, Wd, Hd, rnd, twice); // Eisrutsche: Turm aus Höhlenfels im Eis
      for (let y = 0; y < Hd; y += 192) { // vereiste Ringe mit Eiszapfen
        const gy = y + 180, gr = x.createLinearGradient(0, gy, 0, gy + 10); gr.addColorStop(0, '#e8f8ff'); gr.addColorStop(0.4, '#9cd0f4'); gr.addColorStop(1, '#3c74b4');
        x.fillStyle = gr; x.fillRect(0, gy, Wd, 10);
        for (let X = 0; X < Wd; X += 7 + Math.floor(rnd() * 9)) {
          const len = 6 + rnd() * 18, w2 = 2 + rnd() * 3;
          x.fillStyle = 'rgba(200,236,255,0.9)'; x.beginPath(); x.moveTo(X, gy + 10); x.lineTo(X + w2, gy + 10); x.lineTo(X + w2 / 2, gy + 10 + len); x.closePath(); x.fill();
        }
      }
      return c;
    }
    // Eishöhlen-Turm (Eisrutsche): dunkler Höhlenfels, vom Eis umschlossen; gefrorene Wasserfälle laufen den Mantel hinab,
    // Büschel sechskantiger Kristalle (Türkis und Violett) wachsen heraus und glimmen
    function caveTex(x, Wd, Hd, rnd, twice) {
      x.fillStyle = 'rgba(6,10,28,0.38)'; x.fillRect(0, 0, Wd, Hd);
      for (let i = 0; i < Math.round(Wd * Hd / 26000); i++) { // Felsbrocken im Eis
        const cx = rnd() * Wd, cy = rnd() * Hd, r = 18 + rnd() * 34, n = 7, pts = [];
        for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, rr = r * (0.6 + rnd() * 0.5); pts.push([Math.cos(a) * rr * 1.3, Math.sin(a) * rr]); }
        twice(cx - r * 1.4, r * 2.8, (ox) => {
          const bx = ox + r * 1.4;
          x.fillStyle = rnd() < 0.5 ? '#1c2438' : '#26304a'; x.beginPath(); pts.forEach(([px, py], k) => k ? x.lineTo(bx + px, cy + py) : x.moveTo(bx + px, cy + py)); x.closePath(); x.fill();
          x.strokeStyle = 'rgba(190,232,255,0.55)'; x.lineWidth = 1; x.beginPath(); pts.slice(4).concat([pts[0]]).forEach(([px, py], k) => k ? x.lineTo(bx + px, cy + py) : x.moveTo(bx + px, cy + py)); x.stroke(); // Reifkante oben
          x.fillStyle = 'rgba(120,180,230,0.22)'; x.beginPath(); x.ellipse(bx, cy, r * 1.2, r * 0.9, 0, 0, Math.PI * 2); x.fill(); // Eisschicht darüber
        });
      }
      for (let i = 0; i < Math.round(Wd / 120); i++) { // gefrorene Wasserfälle
        const fx = rnd() * Wd, fy = rnd() * Hd * 0.8, fw = 18 + rnd() * 18, fh = 140 + rnd() * 220;
        twice(fx, fw, (bx) => {
          const g = x.createLinearGradient(bx, 0, bx + fw, 0); g.addColorStop(0, 'rgba(200,240,255,0)'); g.addColorStop(0.3, 'rgba(210,244,255,0.34)'); g.addColorStop(0.7, 'rgba(160,220,255,0.26)'); g.addColorStop(1, 'rgba(200,240,255,0)');
          x.fillStyle = g; x.fillRect(bx, fy, fw, fh);
          for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(240,252,255,0.5)'; x.fillRect(bx + 3 + rnd() * (fw - 6), fy + rnd() * fh * 0.3, 1, fh * (0.4 + rnd() * 0.5)); }
          for (let k = 0; k < fw; k += 4) { const l = 6 + rnd() * 14; x.fillStyle = 'rgba(214,244,255,0.8)'; x.beginPath(); x.moveTo(bx + k, fy + fh); x.lineTo(bx + k + 3, fy + fh); x.lineTo(bx + k + 1.5, fy + fh + l); x.closePath(); x.fill(); }
        });
      }
      for (let i = 0; i < Math.round(Wd * Hd / 9000); i++) { // Kristallbüschel
        const cx = rnd() * Wd, cy = rnd() * Hd, vio = rnd() < 0.3, cnt = 3 + Math.floor(rnd() * 3);
        twice(cx - 40, 80, (ox) => {
          const bx = ox + 40;
          const halo = x.createRadialGradient(bx, cy, 0, bx, cy, 34); halo.addColorStop(0, vio ? 'rgba(190,150,255,0.35)' : 'rgba(120,230,255,0.35)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = halo; x.fillRect(bx - 34, cy - 34, 68, 68);
          for (let k = 0; k < cnt; k++) {
            const a = -Math.PI / 2 + (k - (cnt - 1) / 2) * 0.42 + (rnd() - 0.5) * 0.3, len = 14 + rnd() * 22, wd = 4 + rnd() * 4, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
            const P = (t, s) => [bx + ux * t + nx * s, cy + uy * t + ny * s];
            const poly = [P(0, -wd / 2), P(len * 0.75, -wd / 2), P(len, 0), P(len * 0.75, wd / 2), P(0, wd / 2)];
            x.fillStyle = vio ? '#8c6cdc' : '#58b8e8'; x.beginPath(); poly.forEach(([px, py], j) => j ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.fill();
            x.fillStyle = vio ? '#d8c8ff' : '#c8f4ff'; x.beginPath(); [P(0, -wd / 2), P(len * 0.75, -wd / 2), P(len, 0), P(len * 0.7, 0), P(0, 0)].forEach(([px, py], j) => j ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.fill(); // Lichtseite
            const [tx, ty] = P(len, 0); x.fillStyle = '#ffffff'; x.fillRect(tx - 1, ty - 1, 2, 2);
          }
        });
      }
    }
    function buildTex(room) {
      if (room.theme === 'ice') return buildIceTex(room);
      const Wd = room.w * T, Hd = room.h * T, c = Sprites.canvas(Wd, Hd), x = c.getContext('2d');
      let s = 77; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      x.fillStyle = '#c8a874'; x.fillRect(0, 0, Wd, Hd);
      for (let y = 0; y < Hd; y += 12) for (let X = -((y / 12) % 2) * 12; X < Wd; X += 24) { // Quader in warmem Sandstein
        const v = rnd(), base = [214 + v * 20, 186 + v * 18, 138 + v * 16];
        x.fillStyle = `rgb(${base.map(n => n | 0)})`; x.fillRect(X + 1, y + 1, 22, 10);
        x.fillStyle = 'rgba(255,246,220,0.55)'; x.fillRect(X + 1, y + 1, 22, 1);
        x.fillStyle = 'rgba(90,60,30,0.35)'; x.fillRect(X + 1, y + 10, 22, 1);
      }
      for (let X = 0; X < Wd; X += 112) { // Lisenen mit Goldkapitell und hohe Spitzbogenfenster
        const g = x.createLinearGradient(X, 0, X + 14, 0); g.addColorStop(0, '#f0dcb0'); g.addColorStop(0.5, '#d8bc88'); g.addColorStop(1, '#9c7c50');
        x.fillStyle = g; x.fillRect(X, 0, 14, Hd);
        for (let y = 40; y < Hd; y += 192) { x.fillStyle = '#e8b848'; x.fillRect(X - 2, y, 18, 4); x.fillStyle = '#fce890'; x.fillRect(X - 2, y, 18, 1); }
        for (let y = 70; y < Hd - 60; y += 192) {
          const wx = X + 46;
          x.fillStyle = '#2c1c18'; x.fillRect(wx, y + 10, 18, 44); x.beginPath(); x.arc(wx + 9, y + 10, 9, Math.PI, 0); x.fill();
          x.fillStyle = '#fcc86c'; x.fillRect(wx + 8, y + 6, 2, 48); x.fillRect(wx, y + 30, 18, 2); // Maßwerk glüht im Gegenlicht
          x.fillStyle = 'rgba(252,200,108,0.35)'; x.fillRect(wx + 2, y + 12, 5, 16);
        }
      }
      for (let y = 0; y < Hd; y += 192) { x.fillStyle = '#a88858'; x.fillRect(0, y + 186, Wd, 6); x.fillStyle = '#f4e0b0'; x.fillRect(0, y + 186, Wd, 1); } // Gesimse
      return c;
    }
    function shadeFor(w, r, ice) { // Rundung: Ränder dunkel, Glanzlicht links (Sonne), warmes Streiflicht an der Kante
      shadeW = w; shade = Sprites.canvas(w, 1);
      const x = shade.getContext('2d'), cx = w / 2;
      if (ice) { // Kavernenlicht: kaltes Licht von links vorn, schmaler weißer Glanz, rechts violetter Kristallschein
        for (let X = 0; X < w; X++) {
          const s = (X + 0.5 - cx) / r; if (Math.abs(s) >= 1) continue;
          const c = Math.sqrt(1 - s * s), lit = Math.max(0, -s * 0.55 + c * 0.83);
          x.fillStyle = `rgba(4,10,34,${Math.min(0.85, 0.1 + 0.8 * (1 - lit) ** 1.5).toFixed(3)})`; x.fillRect(X, 0, 1, 1);
          const spec = Math.max(0, lit - 0.88) * 8.5;
          if (spec > 0) { x.fillStyle = `rgba(230,250,255,${(spec * 0.42).toFixed(3)})`; x.fillRect(X, 0, 1, 1); }
          if (s > 0.86) { x.fillStyle = `rgba(170,120,255,${((s - 0.86) * 2.6).toFixed(3)})`; x.fillRect(X, 0, 1, 1); }
          if (s < -0.9) { x.fillStyle = `rgba(110,220,255,${((-s - 0.9) * 3).toFixed(3)})`; x.fillRect(X, 0, 1, 1); }
        }
        return;
      }
      for (let X = 0; X < w; X++) {
        const s = (X + 0.5 - cx) / r; if (Math.abs(s) >= 1) continue;
        const c = Math.sqrt(1 - s * s), lit = Math.max(0, -s * 0.62 + c * 0.78); // Lambert zur Sonne links vorn
        x.fillStyle = `rgba(36,14,30,${Math.min(0.82, 0.12 + 0.78 * (1 - lit) ** 1.6).toFixed(3)})`; x.fillRect(X, 0, 1, 1);
        const spec = Math.max(0, lit - 0.9) * 10; // schmaler Glanzstreifen
        if (spec > 0) { x.fillStyle = `rgba(255,236,190,${(spec * 0.3).toFixed(3)})`; x.fillRect(X, 0, 1, 1); }
        if (s > 0.9) { x.fillStyle = `rgba(255,170,90,${((s - 0.9) * 2.2).toFixed(3)})`; x.fillRect(X, 0, 1, 1); } // Gegenlicht-Saum rechts
      }
    }
    const H0 = 104; // Augenhöhe (Bildmitte): weiter hinten liegende Teile des Mantels rücken perspektivisch zur Mitte
    const persp = (r, c) => { const D = r * 3.2; return D / (D + r * (1 - c)); };
    const wrap = (v, n) => ((v % n) + n) % n;
    // Welt-x → Winkel relativ zur Bildmitte
    function angleOf(room, cam, wx) { const C = room.w * T, rel = wrap(wx - (cam.x + View.w / 2) + C / 2, C) - C / 2; return rel / C * Math.PI * 2; }
    // Mantel-Texturen je Raum merken (bis zu vier): Eisturm, Eisrutsche & Co. wechseln sonst bei jedem Betreten den Mantel und
    // rechnen ihn im ersten Bild neu (~0,15–0,3 s Hänger); prewarm baut sie schon während der Regionskarte
    const texC = Speicher.vorrat(1), keyOf = (room) => room.w + 'x' + room.h + room.theme + (room.towerTex || '');
    function texFor(room, key = keyOf(room)) {
      let c = texC.get(key);
      if (!c) { c = texC.set(key, buildTex(room)); if (texC.size > 4) texC.delete(texC.keys()[0]); }
      return c;
    }
    function prewarm(room) { texFor(room); }

    // Wegbeschläge einer markierten Eis-Spalte: auf der Anfahrt ein Keil, am Absprung zwei,
    // an der Landung eine Raute. Die Lage folgt den Kacheln auch über die Turmnaht.
    const jumpMarks = new WeakMap(), jumpPlates = {};
    function jumpMarksFor(room) {
      if (jumpMarks.has(room)) return jumpMarks.get(room);
      const marks = new Map();
      for (const prop of room.ents) {
        if (prop.type !== 'flames' || !prop.gap) continue;
        const [gx, gy] = prop.gap, row = room.grid[gy];
        if (!row || row[gx] !== '.') continue;
        const bank = (dir) => {
          for (let d = 1; d < room.w; d++) {
            const x = wrap(gx + dir * d, room.w);
            if (row[x] !== '.') return row[x] === '=' ? x : -1;
          }
          return -1;
        };
        const lip = bank(-1), landing = bank(1);
        if (lip < 0 || landing < 0 || lip === landing) continue;
        const approach = wrap(lip - 1, room.w), base = gy * room.w;
        if (row[approach] === '=') marks.set(base + approach, 'approach');
        marks.set(base + lip, 'lip'); marks.set(base + landing, 'landing');
      }
      jumpMarks.set(room, marks);
      return marks;
    }
    function jumpPlate(mark) {
      if (jumpPlates[mark]) return jumpPlates[mark];
      const plate = Sprites.canvas(T, T), p = plate.getContext('2d'), landing = mark === 'landing';
      const enamel = landing ? '#85e3d3' : '#ffc16e', glint = landing ? '#eafff6' : '#fff1c8';
      p.fillStyle = '#172d46'; p.fillRect(1, 4, 14, 8); p.fillRect(3, 12, 10, 1);
      p.fillStyle = '#365773'; p.fillRect(2, 4, 12, 1); p.fillRect(2, 11, 12, 1);
      p.fillStyle = enamel;
      if (landing) {
        p.fillRect(6, 5, 4, 1); p.fillRect(5, 6, 2, 1); p.fillRect(9, 6, 2, 1);
        p.fillRect(4, 7, 2, 2); p.fillRect(10, 7, 2, 2);
        p.fillRect(5, 9, 2, 1); p.fillRect(9, 9, 2, 1); p.fillRect(6, 10, 4, 1);
      } else {
        const chevron = (x) => {
          p.fillRect(x, 5, 2, 1); p.fillRect(x + 2, 6, 2, 1); p.fillRect(x + 4, 7, 2, 2);
          p.fillRect(x + 2, 9, 2, 1); p.fillRect(x, 10, 2, 1);
        };
        if (mark === 'lip') { chevron(2); chevron(8); } else chevron(5);
      }
      if (mark !== 'approach') {
        const edge = landing ? 0 : T - 3;
        p.fillStyle = '#172d46'; p.fillRect(edge, 0, 3, 6);
        p.fillStyle = enamel; p.fillRect(edge, 1, 3, 2); p.fillRect(edge + 1, 3, 1, 2);
        p.fillStyle = glint; p.fillRect(edge, 0, 3, 1);
      }
      jumpPlates[mark] = plate;
      return plate;
    }
    function draw(ctx, room, cam, frame, t) {
      const key = keyOf(room), ice = room.theme === 'ice';
      tex = texFor(room, key); // jedes Bild holen: hält den Mantel im Vorrat, solange man im Turm ist
      const w = View.w, r = R(room), cx = w / 2, C = room.w * T, camC = cam.x + w / 2;
      if (!shade || shadeW !== w || shadeKey !== key) { shadeFor(w, r, ice); shadeKey = key; }
      // Turmmantel: jede Spalte aus der abgewickelten Wand, zum Rand hin perspektivisch gestaucht (Ober- und Unterkante wölben sich)
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w, Math.ceil(cx + r)), Hd = room.h * T;
      ctx.save(); ctx.beginPath();
      for (let X = x0; X < x1; X++) {
        const s = (X + 0.5 - cx) / r; if (Math.abs(s) >= 1) continue;
        const u = wrap(camC + Math.asin(s) / (Math.PI * 2) * C, C), k = persp(r, Math.sqrt(1 - s * s));
        const s0 = Math.max(0, cam.y + H0 - H0 / k), s1 = Math.min(Hd, cam.y + H0 + (208 - H0) / k);
        if (s1 <= s0) continue;
        const d0 = H0 + (s0 - cam.y - H0) * k, dh = (s1 - s0) * k;
        ctx.drawImage(tex, u | 0, s0, 1, s1 - s0, X, d0, 1, dh);
        ctx.rect(X, d0, 1, dh);
      }
      ctx.clip(); ctx.drawImage(shade, 0, 0, w, 1, 0, 0, w, 208); ctx.restore(); // Schattierung nur auf dem Mantel
      // Vorsprünge: Kästen, die aus dem Mantel ragen (Vorderfläche, Seitenfläche zur Mitte, angedeutete Oberseite)
      const g = room.grid, y0 = Math.max(0, Math.floor(cam.y / T) - 2), y1 = Math.min(room.h - 1, Math.floor(cam.y / T) + 16), D = 14, items = [];
      const marks = room.iceRamps ? jumpMarksFor(room) : null;
      for (let cy = y0; cy <= y1; cy++) for (let cxT = 0; cxT < room.w; cxT++) {
        const ch = g[cy][cxT]; if (ch === '.' || ch === 'G') continue; // G: unsichtbar fest (Torhaus)
        const a0 = angleOf(room, cam, cxT * T), a1 = a0 + T / C * Math.PI * 2, am = (a0 + a1) / 2;
        if (Math.cos(am) < 0.08) continue;
        items.push([Math.cos(am), ch, cxT, cy, a0, a1]);
      }
      items.sort((a, b) => a[0] - b[0]); // hintere (seitliche) zuerst
      for (const [cm, ch, cxT, cy, a0, a1] of items) {
        if (ice && (ch === '/' || ch === '\\')) { iceRamp(ctx, cx, r, D, persp(r, cm), cy, cam, ch, a0, a1); continue; }
        const k = persp(r, cm), Y = H0 + (cy * T - cam.y - H0) * k, TH = T * k, img = ch === '/' ? t.up : ch === '\\' ? t.down : ch === '^' ? t.spikes : ch === '=' ? t.alt[(cxT + cy) % 3] : (g[cy - 1] && g[cy - 1][cxT] === ch ? t.ground : t.groundTop)[(cxT * 7 + cy * 3) % 4];
        const fx0 = cx + (r + D) * Math.sin(a0), fx1 = cx + (r + D) * Math.sin(a1);
        const sideA = a0 > 0 ? a0 : a1, sx0 = cx + r * Math.sin(sideA), sx1 = cx + (r + D) * Math.sin(sideA);
        if (Math.abs(sx1 - sx0) > 0.6 && ch !== '/' && ch !== '\\') { // Seitenfläche (zur Bildmitte hin sichtbar)
          ctx.drawImage(img, 0, 0, 2, 16, Math.min(sx0, sx1), Y, Math.abs(sx1 - sx0) + 0.6, TH);
          ctx.fillStyle = ice ? 'rgba(6,18,50,0.45)' : 'rgba(40,16,24,0.45)'; ctx.fillRect(Math.min(sx0, sx1), Y, Math.abs(sx1 - sx0) + 0.6, TH);
        }
        const top = Y > H0 ? Math.min(6, (Y - H0) * 0.06) : 0, above = g[cy - 1] && g[cy - 1][cxT];
        if (top > 0.5 && (!above || above === '.')) { ctx.drawImage(img, 0, 0, 16, 2, Math.min(fx0, fx1), Y - top, Math.abs(fx1 - fx0) + 0.6, top); ctx.fillStyle = ice ? 'rgba(225,248,255,0.4)' : 'rgba(255,236,190,0.22)'; ctx.fillRect(Math.min(fx0, fx1), Y - top, Math.abs(fx1 - fx0) + 0.6, top); }
        ctx.drawImage(img, Math.min(fx0, fx1), Y, Math.abs(fx1 - fx0) + 0.6, TH);
        const c = Math.cos((a0 + a1) / 2), am = (a0 + a1) / 2, lit = Math.max(0, -Math.sin(am) * 0.62 + c * 0.78); // wie der Mantel beleuchten
        if (lit < 0.95) { ctx.fillStyle = ice ? `rgba(4,12,40,${Math.min(0.7, (1 - lit) * 0.75).toFixed(3)})` : `rgba(30,14,24,${Math.min(0.7, (1 - lit) * 0.75).toFixed(3)})`; ctx.fillRect(Math.min(fx0, fx1), Y, Math.abs(fx1 - fx0) + 0.6, TH); }
        const mark = marks && ch === '=' && marks.get(cy * room.w + cxT);
        if (mark) ctx.drawImage(jumpPlate(mark), fx0, Y, fx1 - fx0 + 0.6, TH);
      }
      if (ice) drawGlitter(ctx, room, cam, frame, r, cx);
    }
    // Eisrampe: schräge Eisplatte statt Stufe – Oberkante von Ecke zu Ecke der Kachel, darunter eine Plattendicke,
    // weißer Glanz auf der Kante; benachbarte Kacheln fügen sich zur durchgehenden Rampe
    function iceRamp(ctx, cx, r, D, k, cy, cam, ch, a0, a1) {
      const fx0 = cx + (r + D) * Math.sin(a0), fx1 = cx + (r + D) * Math.sin(a1), Y = H0 + (cy * T - cam.y - H0) * k, TH = T * k, th = 6 * k;
      const yl = ch === '/' ? Y + TH : Y, yr = ch === '/' ? Y : Y + TH; // '/' steigt nach rechts, '\\' nach links
      const g = ctx.createLinearGradient(0, Math.min(yl, yr), 0, Math.max(yl, yr) + th);
      g.addColorStop(0, '#d8f4ff'); g.addColorStop(0.25, '#8cc8f0'); g.addColorStop(1, '#2c5c9c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx0, yl); ctx.lineTo(fx1 + 0.6, yr); ctx.lineTo(fx1 + 0.6, yr + th); ctx.lineTo(fx0, yl + th); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx0, yl + 0.5); ctx.lineTo(fx1 + 0.6, yr + 0.5); ctx.stroke();
      ctx.fillStyle = 'rgba(6,18,50,0.5)'; ctx.fillRect(Math.min(fx0, fx1), Math.max(yl, yr) + th - 1, Math.abs(fx1 - fx0) + 0.6, 1);
    }
    // Glitzern auf dem Eismantel: feste Punkte auf der Oberfläche, die im Kavernenlicht aufblitzen – auf der beleuchteten
    // Seite öfter und heller; sie drehen sich mit dem Turm
    let glit = null;
    function drawGlitter(ctx, room, cam, frame, r, cx) {
      const C = room.w * T, Hd = room.h * T;
      if (!glit || glit.key !== C + 'x' + Hd) { glit = { key: C + 'x' + Hd, p: [] }; let s = 99; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; for (let i = 0; i < Hd / 6; i++) glit.p.push([rnd() * C, rnd() * Hd, rnd() * 6.283, 0.5 + rnd() * 0.9]); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [u, v, ph, sp] of glit.p) {
        if (v < cam.y - 60 || v > cam.y + 270) continue;
        const a = angleOf(room, cam, u), c = Math.cos(a); if (c < 0.2) continue;
        const k = persp(r, c), Y = H0 + (v - cam.y - H0) * k; if (Y < -4 || Y > 212) continue;
        const lit = Math.max(0, -Math.sin(a) * 0.55 + c * 0.83), tw = Math.max(0, Math.sin(frame * 0.05 * sp + ph) - (0.9 - lit * 0.25)) / (0.1 + lit * 0.25);
        if (tw <= 0) continue;
        const X = Math.round(cx + r * Math.sin(a)), y = Math.round(Y), rr = Math.round(1 + tw * 2.5 * lit);
        ctx.fillStyle = `rgba(200,240,255,${(0.85 * tw).toFixed(2)})`; ctx.fillRect(X - rr, y, rr * 2 + 1, 1); ctx.fillRect(X, y - rr, 1, rr * 2 + 1);
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, tw).toFixed(2)})`; ctx.fillRect(X, y, 1, 1);
      }
      ctx.restore();
    }
    // Figuren auf dem Zylinder: Bildposition berechnen, verdeckt hinter dem Turm → nicht zeichnen
    function place(room, cam, e) {
      const a = angleOf(room, cam, e.cx), c = Math.cos(a);
      if (c < 0.18) return null;
      Tower.k = persp(R(room), c); // vertikale Stauchung an dieser Stelle (für die Figur)
      return View.w / 2 + (R(room) + 12) * Math.sin(a);
    }
    const Tower = { draw, place, angleOf, radius: R, k: 1, H0, prewarm };
    return Tower;
  })();

  function drawSpireBg(ctx, cam, frame) { // Stadt kreist um den Turm: Winkel = Position am Umfang
    const room = W_room(), C = room.w * T, a = ((cam.x + View.w / 2) / C) * Math.PI * 2;
    drawCathedral(ctx, cam, frame, { theta: a + 2.2, R: 300, cx: 520, cz: 120, rise: 300, pitch: 0.16 });
  }

  // Verschiebe-Puffer für teure Hintergrund-Ebenen: mit Rand M gerastert und beim Laufen nur verschoben (mittlere Parallaxe
  // par: Bildpunkte je Kamerapixel). Neu gerastert wird, wenn die Kamera weiter als tol gezogen ist (sonst wäre der
  // Tiefenfehler innerhalb der Ebene über ~1 Pixel) oder ein Animationsschritt (soft) fällig ist – beides darf ein Bild
  // warten, wenn in diesem Bild schon eine andere Ebene neu gerastert hat – und sofort, wenn der Rand aufgebraucht ist oder
  // sich Größe bzw. Zustand (key, z. B. Blitz) ändern.
  let scStamp = -1, scBusy = false;
  function shiftCache(ctx, B, o) { // o: { w, h, dv, M, par, tol, camX, key, soft, draw(x, Wb, Hb) }
    const dv = o.dv, M = o.M, Wb = Math.ceil((o.w + 2 * M) / dv), Hb = Math.ceil(o.h / dv);
    const stamp = document.timeline ? document.timeline.currentTime : 0;
    if (stamp !== scStamp) { scStamp = stamp; scBusy = false; }
    if (!B.c || B.c.width !== Wb || B.c.height !== Hb) { B.c = document.createElement('canvas'); B.c.width = Wb; B.c.height = Hb; B.x = B.c.getContext('2d'); B.key = null; }
    let dx = B.key === null ? 0 : (o.camX - B.camX) * o.par;
    const hard = B.key !== o.key || Math.abs(dx) > M - 2, soft = Math.abs(o.camX - B.camX) > o.tol || B.soft !== o.soft;
    if (hard || (soft && !scBusy)) {
      scBusy = true; B.key = o.key; B.soft = o.soft; B.camX = o.camX; dx = 0;
      B.x.setTransform(1, 0, 0, 1, 0, 0); B.x.clearRect(0, 0, Wb, Hb);
      o.draw(B.x, Wb, Hb);
    }
    ctx.save(); ctx.imageSmoothingEnabled = dv > 1;
    ctx.drawImage(B.c, 0, 0, Wb, Hb, dv > 1 ? -M - dx : Math.round(-M - dx), 0, Wb * dv, Hb * dv);
    ctx.restore();
  }

  // ---------------- Burghof: Low-Poly-Wald im Mondlicht ----------------
  // Tannen (Stamm + gestufte Kegel) und knorrige tote Bäume (verzweigte Balken) auf einer Ebene, echte Perspektive:
  // ferne Tannen hinter der Burg (band 0), nahe Bäume davor (band 1). Mondlicht von rechts hinten zeichnet die Kanten
  // rötlich-violett nach, dazwischen violetter Dunst. Gerendert in halber Auflösung, weich hochskaliert; drei Tiefen-
  // schichten (ferne Tannen, nahe Tannen, tote Bäume) mit eigenem Verschiebe-Puffer – beim Laufen wird nur geschoben.
  const FENV = { sun: null, sunC: [0.95, 0.55, 0.95], amb: [0.24, 0.17, 0.32], sky: [0.12, 0.08, 0.2], fog: [58, 28, 88], fogD: 0.0009 };
  { const v = [0.8, 0.5, -0.35], l = Math.hypot(...v); FENV.sun = v.map(c => c / l); }
  let forest = null;
  const fbuf = [null, null, null], FBAND = [{ par: 0.19, tol: 20 }, { par: 0.37, tol: 10 }, { par: 0.575, tol: 26 }]; // Parallaxe je Schicht (200/z)
  function buildForest() {
    let s = 913; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const far = mesh(), near = mesh(), deadM = mesh(), PINE = [50, 84, 86], PINE2 = [66, 100, 96], BARK = [80, 54, 62], DEAD = [64, 42, 68];
    const pine = (m, x, z, k, tiers) => {
      prism(m, x, 0, z, 2.6 * k, 16 * k, 4, BARK, { cap: false });
      for (let t = 0; t < tiers; t++) cone(m, x, (10 + t * 13) * k, z, (17 - t * 4.5) * k, (24 - t * 3) * k, 6, t % 2 ? PINE2 : PINE, { rot: rnd() * 3 });
    };
    const dead = (m, x, z, k) => { // Stamm mit Ästen, die nach oben greifen
      const limb = (x0, y0, z0, a, b, len, w, d) => {
        const x1 = x0 + Math.cos(a) * Math.sin(b) * len, y1 = y0 + Math.cos(b) * len, z1 = z0 + Math.sin(a) * Math.sin(b) * len;
        beam(m, x0, y0, z0, x1, y1, z1, w, w, DEAD);
        if (d > 0) for (let i = 0, n = 2 + (d > 2 && rnd() < 0.4 ? 1 : 0); i < n; i++) limb(x1, y1, z1, a + (i - (n - 1) / 2) * 2.4 + (rnd() - 0.5) * 0.8, Math.min(1.05, b * 0.6 + 0.3 + rnd() * 0.3), len * (0.68 + rnd() * 0.12), w * 0.62, d - 1);
      };
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + rnd(); beam(m, x, 3 * k, z, x + Math.cos(a) * 14 * k, 0, z + Math.sin(a) * 14 * k, 3.4 * k, 3 * k, BARK); } // Wurzeln
      limb(x, 0, z, rnd() * 6, 0.08 + rnd() * 0.1, 42 * k, 10 * k, 4);
    };
    for (let i = 0; i < 70; i++) pine(far, -900 + rnd() * 4200, 820 + rnd() * 520, 2.1 + rnd() * 1.4, 3);
    for (let i = 0; i < 26; i++) pine(near, -700 + rnd() * 3800, 430 + rnd() * 260, 1.4 + rnd() * 0.8, 3);
    for (let i = 0; i < 9; i++) dead(deadM, -400 + i * 400 + rnd() * 160, 330 + rnd() * 40, 1.15 + rnd() * 0.35);
    return [[far], [near], [deadM]];
  }
  function drawForest(ctx, cam, frame, band) {
    if (!forest) forest = buildForest();
    const w = View.w, lite = View.lite, dv = lite ? 3 : 2;
    for (const i of band === 0 ? [0] : [1, 2]) { // nahe Ebene: erst die Tannen, davor die toten Bäume
      const B = fbuf[i] || (fbuf[i] = {}), S = FBAND[i];
      shiftCache(ctx, B, { w, h: 208, dv, M: 48, par: S.par, tol: S.tol * (lite ? 1.5 : 1), camX: cam.x, key: w, soft: 0,
        draw: (x, Wb, Hb) => render(x, Wb, Hb, forest[i], { x: cam.x + w / 2, y: 118, z: 0, yaw: 0, pitch: 0, f: 200 / dv, near: 20, hy: 0.62 }, FENV) });
    }
  }

  // ---------------- Schiff: Polygon-Meer und Krakenarme im PS2-Look ----------------
  // Statt Voxel-Spalten ein facettiertes Dreiecksnetz, das an der Kamera hängt (Zeilen in die Tiefe, Spalten bis über
  // den Bildrand): flach schattierte Dreiecke, Himmelslicht von oben, Glanzlichter vom Mond (Blinn), türkis durch-
  // scheinende Kämme, Schaumkronen, Tiefendunst. Die Fangarme sind echte Röhren aus Polygonringen (Saugnäpfe unten),
  // nach Tiefe mit den Wellen verschränkt gezeichnet. Halbe Auflösung, weich hochskaliert.
  const SEA = { H: 84, HOR: 41, F: 60, CAM: 30, Z0: 22, Z1: 420 };
  const SC = { deep: [8, 16, 48], mid: [26, 44, 104], hi: [80, 104, 186], foam: [208, 222, 252], fog: [42, 40, 88], moon: [255, 232, 238], teal: [40, 124, 152] };
  const TCL = { d: [40, 10, 56], m: [104, 40, 128], l: [168, 92, 196], k: [240, 190, 226], kc: [120, 36, 86] };
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const LM = nrm([0.32, 0.4, 0.86]), LT = nrm([0.6, 0.8, -0.3]), HT = nrm([LT[0], LT[1] + 0.3, LT[2] - 1]);
  let seaBuf = null, seaPerf = 0, seaSlow = 0, seaLo = false;
  function seaH(u, z, t, A, rv, AR) {
    const s = (Math.sin(z * 0.045 + t * 0.035 + Math.sin(u * 0.012 + z * 0.004) * 1.2) + 1) * 0.5, s3 = s * s * s;
    let h = s3 * A + Math.sin(u * 0.06 + z * 0.03 - t * 0.05) * 3 + Math.sin(u * 0.11 - z * 0.07 + t * 0.08) * 1.5;
    if (AR) { const d = z - rv, q = d / (d < 0 ? 8 : 22); h += Math.exp(-q * q) * (0.8 + 0.2 * Math.cos(u * 0.02 + t * 0.01)) * AR; }
    return h;
  }
  const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const depthFog = (z) => Math.min(1, (z - SEA.Z0) / (SEA.Z1 - SEA.Z0) * 1.25);
  // Fangarme: dieselbe Bahn wie bisher (auftauchen, schwanken, zuschlagen, versinken), aber als Röhre aus M-Ecken-Ringen
  function tentaclePolys(k, t, fx, F, Wb, HOR, CAM, out) {
    const r = Math.min(1, k.t / 90), rise = r * r * (3 - 2 * r), ts = k.sw !== undefined ? k.sw : k.t;
    const a = k.t > 330 ? Math.min(1, (k.t - 330) / 34) : 0, ang = a * a * 1.45, sink = k.t > 370 ? (k.t - 370) / 50 : 0;
    const N = View.lite ? 12 : 16, M = 6, q = F / fx; // x in isotropen Einheiten (Bildschirmmaß wie die Höhe)
    const proj = (X, Y, Z) => [Wb / 2 + X * F / Z, HOR + (CAM - Y) * F / Z];
    for (const arm of k.arms) {
      const P = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N, h = s * arm.len * rise;
        const du = Math.sin(s * 3.2 + ts * 0.045 + arm.ph) * 10 * s + (s > 0.65 ? Math.sin(ts * 0.07 + arm.ph) * (s - 0.65) * 36 : 0);
        const dz = Math.cos(s * 2 + ts * 0.03 + arm.ph) * 6 * s;
        P.push([(arm.u + du) / q, h * Math.cos(ang) - sink * arm.len, Math.max(SEA.Z0, arm.z + dz - h * Math.sin(ang)), (1 - s * 0.85) * 6 + 1]);
      }
      const rings = [];
      for (let i = 0; i <= N; i++) {
        const p = P[i], A2 = P[Math.max(0, i - 1)], B2 = P[Math.min(N, i + 1)];
        const T2 = nrm([B2[0] - A2[0], B2[1] - A2[1], B2[2] - A2[2]]);
        let S = nrm([T2[1], -T2[0], 0]); if (!isFinite(S[0]) || (S[0] === 0 && S[1] === 0)) S = [1, 0, 0];
        const D = nrm([S[1] * T2[2] - S[2] * T2[1], S[2] * T2[0] - S[0] * T2[2], S[0] * T2[1] - S[1] * T2[0]]);
        const ring = [];
        for (let m = 0; m < M; m++) {
          const th = m / M * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
          const n = [S[0] * c + D[0] * sn, S[1] * c + D[1] * sn, S[2] * c + D[2] * sn];
          ring.push({ x: p[0] + n[0] * p[3], y: p[1] + n[1] * p[3], z: p[2] + n[2] * p[3], n });
        }
        rings.push(ring);
      }
      for (let i = 0; i < N; i++) for (let m = 0; m < M; m++) {
        const v = [rings[i][m], rings[i][(m + 1) % M], rings[i + 1][(m + 1) % M], rings[i + 1][m]];
        const n = nrm([v[0].n[0] + v[1].n[0] + v[2].n[0] + v[3].n[0], v[0].n[1] + v[1].n[1] + v[2].n[1] + v[3].n[1], v[0].n[2] + v[1].n[2] + v[2].n[2] + v[3].n[2]]);
        const cx = (v[0].x + v[2].x) / 2, cy = (v[0].y + v[2].y) / 2, cz = (v[0].z + v[2].z) / 2;
        if (n[0] * -cx + n[1] * (CAM - cy) + n[2] * -cz <= 0) continue; // Rückseite
        if (v.some(w2 => w2.z < 4)) continue;
        const pts = []; for (const w2 of v) pts.push(...proj(w2.x, w2.y, w2.z));
        const dl = n[0] * LT[0] + n[1] * LT[1] + n[2] * LT[2];
        let col = dl > 0.55 ? mixc(TCL.m, TCL.l, (dl - 0.55) / 0.45) : dl > -0.2 ? mixc(TCL.d, TCL.m, (dl + 0.2) / 0.75) : TCL.d;
        if (i % 3 === 0 && i < N * 0.72 && (m === 3 || m === 4)) col = m === 3 ? TCL.k : TCL.kc; // Saugnäpfe an der Unterseite
        const sp = Math.max(0, n[0] * HT[0] + n[1] * HT[1] + n[2] * HT[2]) ** 18;                    // nasser Glanz
        out.push({ z: cz, pts, col: [col[0] + 220 * sp, col[1] + 200 * sp, col[2] + 230 * sp], fog: depthFog(cz) });
      }
      if (rise > 0.3 && sink < 0.6) { // Schaumkranz, wo der Arm aus dem Wasser bricht
        const b = P[0], R = b[3] * 2.4;
        for (let m = 0; m < 7; m++) {
          const a0 = m / 7 * Math.PI * 2 + t * 0.05, a1 = a0 + 0.75, hh = 2 + ((m + (t >> 3)) % 3);
          const z0 = Math.max(SEA.Z0, b[2] + Math.sin(a0) * R * 0.5), z1 = Math.max(SEA.Z0, b[2] + Math.sin(a1) * R * 0.5), zz = (z0 + z1) / 2 - 1;
          out.push({ z: zz, pts: [...proj(b[0] + Math.cos(a0) * R, 0.5, z0), ...proj(b[0] + Math.cos(a1) * R, 0.5, z1), ...proj(b[0] + (Math.cos(a0) + Math.cos(a1)) * R / 2, hh, zz)], col: SC.foam, fog: depthFog(zz) });
        }
      }
    }
  }
  const cssCache = new Map();
  const cssQ = (r, g, b) => { // Farbe quantisiert (PS2-Flächen, weniger Füllwechsel), Zeichenkette zwischengespeichert
    r = Math.min(255, Math.max(0, r)) & 0xf8; g = Math.min(255, Math.max(0, g)) & 0xf8; b = Math.min(255, Math.max(0, b)) & 0xf8;
    const k = (r << 16) | (g << 8) | b;
    let c = cssCache.get(k); if (!c) { c = `rgb(${r},${g},${b})`; cssCache.set(k, c); }
    return c;
  };
  function drawSea(ctx, w, t, o = {}) {
    const TOP = 48, t0 = performance.now(), lo = View.lite || seaLo, Wb = Math.ceil(w / 2), Hb = SEA.H + TOP, HY = o.horizon || 122; // TOP: Luft über dem Meer für hohe Fangarme
    if (!seaBuf || seaBuf.c.width !== Wb) { seaBuf = { c: Sprites.canvas(Wb, Hb) }; seaBuf.x = seaBuf.c.getContext('2d', CPU2D); }
    const x = seaBuf.x; x.clearRect(0, 0, Wb, Hb);
    const calm = o.calm === undefined ? 1 : o.calm, A = 30 * (0.3 + 0.7 * calm), light = o.flash ? 1.6 : 1;
    const CAM = SEA.CAM + (o.lift || 0), F = SEA.F, HOR = SEA.HOR + TOP, fx = Wb / (2 * 0.95), q = F / fx;
    const rv = o.rogue || 0, AR = rv ? 80 * Math.sqrt(Math.max(0, 1 - rv / 430)) : 0, u0 = (o.camX || 0) * 0.06 + (o.sail || 0) * 0.8;
    const NC = lo ? 18 : 30, zs = [];
    for (let z = SEA.Z0; z < SEA.Z1; z = z * (lo ? 1.22 : 1.14) + 0.5) zs.push(z);
    zs.push(SEA.Z1);
    const NR = zs.length, NV = NC + 1, n = NR * NV;
    if (!seaBuf.VX || seaBuf.VX.length !== n) { seaBuf.VX = new Float32Array(n); seaBuf.VY = new Float32Array(n); seaBuf.SX = new Float32Array(n); seaBuf.SY = new Float32Array(n); }
    const VX = seaBuf.VX, VY = seaBuf.VY, SX = seaBuf.SX, SY = seaBuf.SY;
    for (let r = 0; r < NR; r++) {
      const z = zs[r];
      for (let c = 0; c <= NC; c++) { const xr = (c / NC * 2 - 1) * 1.1 * z, i = r * NV + c; VX[i] = xr; VY[i] = seaH(u0 + xr, z, t, A, rv, AR); SX[i] = Wb / 2 + xr * fx / z; SY[i] = HOR + (CAM - VY[i]) * F / z; }
    }
    x.fillStyle = cssQ(SC.fog[0] * light, SC.fog[1] * light, SC.fog[2] * light); x.fillRect(0, HOR, Wb, Hb - HOR); // Dunst bis zum Horizont
    x.fillStyle = `rgba(226,200,222,${(0.35 * light).toFixed(2)})`; x.fillRect(0, HOR, Wb, 1);
    const tp = [];
    if (o.kraken && o.kraken.t >= 0) tentaclePolys(o.kraken, t, fx, F, Wb, HOR, CAM, tp);
    tp.sort((a, b) => b.z - a.z);
    let ti = 0;
    x.lineWidth = 0.7; x.lineJoin = 'round';
    const fillOne = (pts, col, fog) => {
      const css = cssQ((col[0] + (SC.fog[0] - col[0]) * fog) * light, (col[1] + (SC.fog[1] - col[1]) * fog) * light, (col[2] + (SC.fog[2] - col[2]) * fog) * light);
      x.fillStyle = css; x.strokeStyle = css; x.beginPath(); x.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]);
      x.closePath(); x.fill(); x.stroke();
    };
    const [D0, D1, D2] = SC.deep, [M0, M1, M2] = SC.mid, [H0c, H1c, H2c] = SC.hi, [T0, T1, T2] = SC.teal, [F0, F1, F2] = SC.foam, [G0, G1, G2] = SC.fog, [O0, O1, O2] = SC.moon;
    const rowPaths = new Map();
    for (let r = NR - 2; r >= 0; r--) { // von hinten nach vorn; Krakenarme nach Tiefe dazwischen
      const za = zs[r], zb = zs[r + 1], zm = (za + zb) / 2, fog = depthFog(zm), dz = zb - za;
      while (ti < tp.length && tp[ti].z >= zm) { const p = tp[ti++]; fillOne(p.pts, p.col, p.fog); }
      rowPaths.clear();
      for (let c = 0; c < NC; c++) {
        const a = r * NV + c, b = a + 1, d = (r + 1) * NV + c, e = d + 1;
        if (Math.max(SY[a], SY[b], SY[d], SY[e]) < 0 || Math.min(SX[a], SX[d]) > Wb || Math.max(SX[b], SX[e]) < 0) continue;
        // Viereck-Normale aus den Diagonalen (x isotrop), nach oben gerichtet
        const ux = (VX[e] - VX[a]) / q, uy = VY[e] - VY[a], uz = dz, vx = (VX[d] - VX[b]) / q, vy = VY[d] - VY[b], vz = dz;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const px = VX[a] / q, py = VY[a], pz = za;
        let vX = -px, vY = CAM - py, vZ = -pz; const vl = Math.hypot(vX, vY, vZ) || 1; vX /= vl; vY /= vl; vZ /= vl;
        let hx = LM[0] + vX, hy = LM[1] + vY, hz = LM[2] + vZ; const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
        const ndl = nx * LM[0] + ny * LM[1] + nz * LM[2], nv = Math.max(0, nx * vX + ny * vY + nz * vZ), fres = (1 - nv) * (1 - nv) * (1 - nv);
        const hAvg = (VY[a] + VY[b] + VY[d] + VY[e]) / 4, crest = Math.max(0, Math.min(1, (hAvg - A * 0.4) / (A * 0.6 + AR * 0.5 + 1)));
        let k = Math.max(0, Math.min(1, 0.05 + ny * 0.3 + fres * 0.45 + crest * 0.35));
        let R = D0 + (M0 - D0) * k, G = D1 + (M1 - D1) * k, B = D2 + (M2 - D2) * k;
        k = Math.max(0, ndl) * crest * 0.5; R += (H0c - R) * k; G += (H1c - G) * k; B += (H2c - B) * k;
        if (crest > 0.62 && ndl < 0.25) { k = Math.min(0.45, (crest - 0.62) * 1.2); R += (T0 - R) * k; G += (T1 - G) * k; B += (T2 - B) * k; } // Licht scheint durch dünne Kämme
        if (crest > 0.93 && fog < 0.6) { k = Math.min(0.85, (crest - 0.93) / 0.07); R += (F0 - R) * k; G += (F1 - G) * k; B += (F2 - B) * k; }              // Schaumkronen
        const sd = Math.max(0, nx * hx + ny * hy + nz * hz), sp = sd > 0.9 ? Math.pow(sd, 60) * 1.5 : 0;                                  // Mondglanz
        R += O0 * sp; G += O1 * sp; B += O2 * sp;
        R += (G0 - R) * fog; G += (G1 - G) * fog; B += (G2 - B) * fog;
        const css = cssQ(R * light, G * light, B * light);
        let pth = rowPaths.get(css); if (!pth) { pth = new Path2D(); rowPaths.set(css, pth); }
        pth.moveTo(SX[a], SY[a]); pth.lineTo(SX[b], SY[b]); pth.lineTo(SX[e], SY[e]); pth.lineTo(SX[d], SY[d]); pth.closePath();
      }
      for (const [css, pth] of rowPaths) { x.fillStyle = css; x.strokeStyle = css; x.fill(pth); x.stroke(pth); }
    }
    while (ti < tp.length) { const p = tp[ti++]; fillOne(p.pts, p.col, p.fog); }
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(seaBuf.c, 0, 0, Wb, Hb, 0, HY - HOR * 2, Wb * 2, Hb * 2); // HOR enthält TOP: Oberkante liegt TOP höher
    ctx.restore();
    if (!seaLo && !View.lite) { // dauerhaft zu teuer: gröberes Netz
      seaPerf = seaPerf * 0.95 + (performance.now() - t0) * 0.05;
      if (seaPerf > 6) { if (++seaSlow > 120) { seaLo = true; console.info('[NACHTMAHR] Meer: gröberes Netz'); } } else seaSlow = 0;
    }
  }

  // ---------------- Kapitelkarte: die Weltkarte als 3D-Landschaft ----------------
  // Gelände aus der Höhenkarte der Mode-7-Karte (Farben übernommen), in Stücken gebaut, nachts im Mondlicht; an den Kapitel-
  // plätzen stehen Burgen als Low-Poly-Modelle (Burghof, Gruft, Bergfried, Sonnenkathedrale, Schloss des Grafen), dazwischen
  // der Weg über das Land und Tannen. Die Kamera kreist um das aktuelle Kapitel, die Burg dort leuchtet.
  let world = null, wmBuf = null;
  const WENV = { static: true, sun: null, sunC: [0.6, 0.62, 0.95], amb: [0.7, 0.66, 0.8], sky: [0.12, 0.12, 0.2], fog: [52, 30, 80], fogD: 0.0042 };
  { const v = [-0.5, 0.75, 0.45], l = Math.hypot(...v); WENV.sun = v.map(c => c / l); }
  function buildWorld() {
    const D = Mode7.mapData(), MS = D.MS, HS = 70, N = 48, cs = MS / N, chunks = [];
    const H = (x, y) => { const h = D.mapH[((Math.round(y) % MS + MS) % MS) * MS + ((Math.round(x) % MS + MS) % MS)]; return Math.max(0.285, h) * HS; };
    const colAt = (x, y) => { const c = D.map[((y | 0) & 255) * MS + ((x | 0) & 255)]; return [c & 255, (c >> 8) & 255, (c >> 16) & 255]; };
    for (let cj = 0; cj < N / 8; cj++) for (let ci = 0; ci < N / 8; ci++) { // Geländestücke 8 x 8 Zellen
      const m = mesh(), idx = [];
      for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const x = (ci * 8 + i) * cs, y = (cj * 8 + j) * cs; idx.push(vtx(m, x, H(x, y), y)); }
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
        const a = idx[j * 9 + i], b = a + 1, c = idx[(j + 1) * 9 + i + 1], d = idx[(j + 1) * 9 + i];
        const col = colAt((ci * 8 + i + 0.5) * cs, (cj * 8 + j + 0.5) * cs).map(v => Math.min(255, v * 1.15));
        face(m, [a, d, c], col, null, { two: true }); face(m, [a, c, b], col, null, { two: true });
      }
      for (const f of m.f) if (f.n[1] < 0) f.n = f.n.map(v => -v); // Normalen nach oben
      const lo = mesh(), li = []; // in der Ferne: dasselbe Stück mit halber Auflösung (4 x 4 Zellen)
      for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const x = (ci * 8 + i * 2) * cs, y = (cj * 8 + j * 2) * cs; li.push(vtx(lo, x, H(x, y), y)); }
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const a = li[j * 5 + i], b = a + 1, c = li[(j + 1) * 5 + i + 1], d = li[(j + 1) * 5 + i];
        const col = colAt((ci * 8 + i * 2 + 1) * cs, (cj * 8 + j * 2 + 1) * cs).map(v => Math.min(255, v * 1.15));
        face(lo, [a, d, c], col, null, { two: true }); face(lo, [a, c, b], col, null, { two: true });
      }
      for (const f of lo.f) if (f.n[1] < 0) f.n = f.n.map(v => -v);
      m.lo = lo; m.cx = (ci * 8 + 4) * cs; m.cz = (cj * 8 + 4) * cs; chunks.push(m);
    }
    const props = mesh(), glow = [];
    const STONE = [150, 144, 170], STONE2 = [110, 104, 132], ROOF = [150, 30, 44], DARKR = [60, 40, 70], GOLDM = [250, 210, 110], WHITE = [236, 230, 220];
    D.POINTS.forEach(([px, py], k0) => {
      const y0 = H(px, py) - 0.5, B = (dx, dz, w, h, d, col, o) => box(props, px + dx, y0, py + dz, w, h, d, col, o), k = k0 - 1;
      if (k < 0) { // Kapitel 1, die Ankunft: Mole mit angelegter Galeone, Laterne am Ende
        const WOOD = [110, 70, 40], HULL = [74, 44, 28], SAIL = [226, 214, 190];
        B(0, 0, 4, 1.2, 16, WOOD); B(-6, -2, 13, 3, 4.6, HULL, { top: WOOD }); beam(props, px - 12.5, y0 + 2.5, py - 2, px - 17, y0 + 4, py - 2, 0.5, 0.5, WOOD);
        box(props, px - 1, y0 + 3, py - 2, 4, 2, 4, HULL, { top: WOOD }); prism(props, px - 6, y0 + 3, py - 2, 0.45, 13, 5, WOOD); box(props, px - 6, y0 + 5, py - 2, 0.4, 7, 7.5, SAIL); box(props, px - 6, y0 + 12, py - 2, 0.3, 0.6, 9, WOOD);
        prism(props, px, y0, py + 7, 0.4, 4, 4, WOOD); cone(props, px, y0 + 4, py + 7, 0.9, 1.4, 4, [255, 200, 110], { e: 0.8 });
      } else if (k === 0) { B(0, 0, 16, 5, 16, STONE2, { top: STONE }); for (const [a, b] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { prism(props, px + a, y0, py + b, 2.4, 10, 6, STONE, { top: STONE2 }); cone(props, px + a, y0 + 10, py + b, 3, 5, 6, ROOF); } prism(props, px, y0, py, 3.6, 15, 8, STONE); cone(props, px, y0 + 15, py, 4.4, 7, 8, ROOF); }
      else if (k === 1) { B(0, 0, 10, 6, 7, STONE2, { top: STONE }); gable(props, px, y0 + 6, py, 7.4, 10.6, 3.5, DARKR); for (let g = 0; g < 6; g++) B(-12 + (g % 3) * 3.5, (g < 3 ? -6 : 6), 1.6, 2.4, 0.8, STONE); }
      else if (k === 2) { prism(props, px, y0, py, 4.2, 26, 8, STONE, { rTop: 3.8 }); cone(props, px, y0 + 26, py, 5, 9, 8, ROOF); for (const a of [-7, 7]) { prism(props, px + a, y0, py, 2.2, 11, 6, STONE2); cone(props, px + a, y0 + 11, py, 2.6, 4, 6, ROOF); } }
      else if (k === 3) { B(0, 0, 7, 9, 18, WHITE); gable(props, px, y0 + 9, py, 18, 7.4, 4, [120, 130, 170]); for (const a of [-4.5, 4.5]) { prism(props, px + a, y0, py - 9, 2, 16, 8, WHITE); cone(props, px + a, y0 + 16, py - 9, 2.3, 9, 8, [120, 130, 170]); cone(props, px + a, y0 + 25, py - 9, 0.5, 2, 4, GOLDM); } prism(props, px, y0 + 9, py + 2, 2.4, 8, 8, WHITE); cone(props, px, y0 + 17, py + 2, 2.8, 11, 8, GOLDM); }
      else if (k === 4) { // Wintergarten: Glaspalast mit grünen Rippen und Mittelkuppel
        const GL = [170, 226, 230], IR = [50, 130, 84];
        B(0, 0, 26, 7, 9, GL, { top: GL }); gable(props, px, y0 + 7, py, 9, 26, 4, GL, { rot: Math.PI / 2 });
        for (let r = -12; r <= 12; r += 4) box(props, px + r, y0, py - 4.6, 0.6, 9.5, 0.6, IR);
        prism(props, px, y0 + 7, py, 5.5, 3, 8, IR); cone(props, px, y0 + 10, py, 5.8, 6, 8, GL); cone(props, px, y0 + 16, py, 0.8, 2.5, 4, GOLDM);
      }
      else { B(0, 0, 14, 9, 12, DARKR, { top: [80, 60, 90] }); for (const [a, b, h] of [[-7, -6, 16], [7, -6, 14], [0, 5, 22]]) { prism(props, px + a, y0, py + b, 2.6, h, 6, [70, 54, 84]); cone(props, px + a, y0 + h, py + b, 3.1, 6, 6, [110, 20, 30]); } for (let w = 0; w < 4; w++) box(props, px - 1 + (w % 2) * 2, y0 + 10 + w * 3, py + 2.2, 0.8, 1.4, 0.4, [255, 60, 40], { e: 0.6 }); }
      glow.push([px, y0, py]);
    });
    D.trees.slice(0, 70).forEach(([x, y, s]) => { const y0 = H(x, y); prism(props, x, y0, y, 0.5 * s, 2 * s, 4, [60, 40, 30], { cap: false }); cone(props, x, y0 + 1.6 * s, y, 2.2 * s, 6 * s, 5, [24, 64, 40]); });
    for (let k = 1; k < D.POINTS.length; k++) { // Weg: Balken über das Gelände
      const [ax, ay] = D.POINTS[k - 1], [bx, by] = D.POINTS[k];
      for (let i = 0; i < 12; i++) { const t0 = i / 12, t1 = (i + 1) / 12, x0 = ax + (bx - ax) * t0, z0 = ay + (by - ay) * t0 + Math.sin(t0 * 9) * 6, x1 = ax + (bx - ax) * t1, z1 = ay + (by - ay) * t1 + Math.sin(t1 * 9) * 6; beam(props, x0, H(x0, z0) + 0.3, z0, x1, H(x1, z1) + 0.3, z1, 1.6, 0.4, [170, 140, 96]); }
    }
    return { chunks, props, glow, H };
  }
  function drawWorldMap(ctx, w, t, stage) {
    if (!world) world = buildWorld();
    const D = Mode7.mapData(), P = D.POINTS[Math.max(0, Math.min(D.POINTS.length - 1, stage))], ang = t * 0.006 + stage * 1.3;
    const lite = View.lite, Wb = Math.ceil(w / 2), Hb = 104;
    if (!wmBuf || wmBuf.c.width !== Wb) { wmBuf = { c: Sprites.canvas(Wb, Hb) }; wmBuf.x = wmBuf.c.getContext('2d', CPU2D); }
    const x = wmBuf.x, fx = Math.sin(ang), fz = -Math.cos(ang), R = 150, cx = P[0] - fx * R, cz = P[1] - fz * R, cy = world.H(P[0], P[1]) + 78;
    const cam = { x: cx, y: cy, z: cz, yaw: Math.atan2(fx, fz), pitch: -0.36, f: Wb * 1.1, near: 3, hy: 0.3 };
    if (!(wmBuf.done && (lite ? t % 3 : t & 1))) { // die Karte dreht sich langsam: jedes zweite (Sparmodus: dritte) Bild genügt
      const g = x.createLinearGradient(0, 0, 0, Hb); g.addColorStop(0, '#0a0418'); g.addColorStop(0.3, '#2a1446'); g.addColorStop(0.42, '#46245c'); g.addColorStop(1, '#28143c');
      x.fillStyle = g; x.fillRect(0, 0, Wb, Hb);
      for (let i = 0; i < 50; i++) { const sx = ((i * 89 - ang * 120) % Wb + Wb) % Wb, sy = (i * 37) % (Hb * 0.3); x.fillStyle = i % 5 ? 'rgba(200,200,240,0.7)' : '#fff'; x.fillRect(sx, sy, 1, 1); }
      const mx = (((Wb * 0.7 - ang * 60) % (Wb * 1.6)) + Wb * 1.6) % (Wb * 1.6) - Wb * 0.3; // Blutmond wie im Titelbild
      drawMoon(x, mx, 13, 8, t);
      const vis = world.chunks.filter(m => { const a = (m.cx - cx) * fx + (m.cz - cz) * fz, b = Math.abs((m.cx - cx) * -fz + (m.cz - cz) * fx); return a > -20 && a < 330 && b < a * 0.75 + 40; }) // nur Stücke im Blickfeld
        .map(m => ((m.cx - cx) ** 2 + (m.cz - cz) ** 2 > 215 * 215 ? m.lo : m)); // ferne Stücke gröber
      render(x, Wb, Hb, vis.concat([world.props]), cam, WENV);
      x.save(); x.globalCompositeOperation = 'lighter'; // Fackelschein an den Burgen, das aktuelle Kapitel leuchtet
      world.glow.forEach(([gx, gy, gz], i) => { const [sx, sy, sz] = project(cam, Wb, Hb, gx, gy + 6, gz); if (sz < 4) return; const r = (i === stage ? 26 : 10) * 30 / sz * (i === stage ? 1 + 0.15 * Math.sin(t * 0.15) : 1), gg = x.createRadialGradient(sx, sy, 0, sx, sy, r); gg.addColorStop(0, i === stage ? 'rgba(255,200,90,0.55)' : 'rgba(255,140,60,0.3)'); gg.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = gg; x.fillRect(sx - r, sy - r, r * 2, r * 2); });
      x.restore();
      wmBuf.done = true;
    }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(wmBuf.c, 0, 0, Wb, Hb, 0, 32, w, 208); ctx.restore();
  }

  // ---------------- Wald zwischen Mole und Burg (PS2) ----------------
  // Drei Tiefen in echter Perspektive (Spielebene liegt bei z = 200): hinten eine dichte Tannenwand im Mondnebel, in der
  // Mitte Tannen und Laubbäume (Kronen aus groben Doppelkegeln), vorn mächtige Stämme mit Wurzeltellern und Moospolstern,
  // deren Kronen über dem Bildrand verschwinden. Kaltes Mondlicht von rechts oben, grünlicher Dunst. Halbe Auflösung,
  // neu gerendert nur, wenn die Kamera weiterzieht.
  const WDENV = { static: true, sun: null, sunC: [0.72, 0.94, 1.02], amb: [0.3, 0.36, 0.36], sky: [0.14, 0.2, 0.2], fog: [46, 86, 90], fogD: 0.0021 }; // heller Dunst: die Baumreihen staffeln sich als Silhouetten
  { const v = [0.55, 0.72, -0.42], l = Math.hypot(...v); WDENV.sun = v.map(c => c / l); }
  let woods = null; const wdBuf = [null, null, null];
  function buildWoods() {
    let s = 4711; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const B = [mesh(), mesh(), mesh()], PINE = [30, 66, 56], PINE2 = [42, 82, 64], BARK = [66, 50, 44], BARK2 = [86, 66, 54], LEAF = [46, 80, 40], LEAF2 = [64, 98, 44], MOSS = [56, 104, 56];
    const pine = (m, x, z, k) => { prism(m, x, 0, z, 2.4 * k, 18 * k, 4, BARK, { cap: false }); for (let t = 0; t < 4; t++) cone(m, x, (10 + t * 12) * k, z, (16 - t * 3.4) * k, (22 - t * 2.5) * k, 6, t % 2 ? PINE2 : PINE, { rot: rnd() * 3 }); };
    const oak = (m, x, z, k) => { // Laubbaum: Stamm, Krone aus Doppelkegeln
      prism(m, x, 0, z, 3.4 * k, 36 * k, 6, BARK, { cap: false, rTop: 2.4 * k });
      for (let i = 0; i < 6; i++) {
        const a = rnd() * 6.28, r = (4 + rnd() * 11) * k, y = (32 + rnd() * 20) * k, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r * 0.6, R = (10 + rnd() * 7) * k;
        cone(m, cx, y, cz, R, R * 0.85, 6, i % 2 ? LEAF : LEAF2, { rot: rnd() * 3 }); cone(m, cx, y, cz, R, -R * 0.65, 6, LEAF, { rot: rnd() * 3 });
      }
    };
    const giant = (m, x, z, k) => { // Riesenstamm mit Wurzeltellern und Moos, ein Ast ragt ins Bild
      prism(m, x, -4, z, 13 * k, 280, 8, BARK2, { cap: false, rTop: 9 * k, rot: rnd() });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + rnd() * 0.5, L = (26 + rnd() * 14) * k; beam(m, x + Math.cos(a) * 8 * k, 12 * k, z + Math.sin(a) * 8 * k, x + Math.cos(a) * L, -2, z + Math.sin(a) * L, 5 * k, 4 * k, i % 2 ? BARK : BARK2); }
      for (let i = 0; i < 3; i++) box(m, x + (rnd() - 0.5) * 8 * k, (30 + i * 46 + rnd() * 20) * k, z - 11.5 * k, 9 * k, 4 * k, 3 * k, MOSS);
      const a = (rnd() - 0.5) * 2.4; beam(m, x, 150 * k, z, x + Math.cos(a) * 70 * k, 178 * k, z - 12 * k, 4.5 * k, 4.5 * k, BARK);
    };
    for (let i = 0; i < 90; i++) pine(B[0], -900 + rnd() * 4600, 820 + rnd() * 620, 2.1 + rnd() * 1.4);
    for (let i = 0; i < 44; i++) (rnd() < 0.55 ? pine : oak)(B[1], -700 + rnd() * 4300, 380 + rnd() * 320, 1.4 + rnd() * 0.7);
    for (let i = 0; i < 18; i++) giant(B[2], -500 + i * 250 + rnd() * 120, 240 + rnd() * 60, 1 + rnd() * 0.4);
    return B;
  }
  function drawWoods(ctx, cam, frame, band) {
    if (!woods) woods = buildWoods();
    const w = View.w, lite = View.lite, dv = lite ? 3 : 2, Wb = Math.ceil(w / dv), Hb = Math.ceil(208 / dv);
    let B = wdBuf[band];
    if (!B || B.c.width !== Wb) { B = wdBuf[band] = { c: Sprites.canvas(Wb, Hb), key: null }; B.x = B.c.getContext('2d', CPU2D); }
    const key = Math.round(cam.x / dv) + '|' + Math.round(cam.y / dv) + '|' + Wb;
    if (B.key !== key) { // Boden der Spielebene (z = 200) liegt auf Bildzeile 176 wie die Kacheln
      B.key = key; B.x.clearRect(0, 0, Wb, Hb);
      render(B.x, Wb, Hb, [woods[band]], { x: cam.x + w / 2, y: 93 - cam.y, z: 0, yaw: 0, pitch: 0, f: 200 / dv, near: 20, hy: 0.4 }, WDENV);
    }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(B.c, 0, 0, Wb, Hb, 0, 0, w, 208); ctx.restore();
  }
  const prewarmWoods = () => { if (!woods) woods = buildWoods(); };

  // ---------------- Blutmond wie im Titelbild (boot.js mkMoon) ----------------
  // Kugelschattierung, Meere und Krater aus Wertrauschen, Bayer-Raster zwischen sechs Rottönen, dazu derselbe pulsierende
  // Schein wie auf dem Titel. Das Rauschen wächst mit dem Radius mit (gedämpft), so bleiben Meere und Krater auch auf dem
  // kleinen Mond lesbar. Je Radius einmal gemalt.
  const MOON = new Map();
  const mHash = (i, j) => { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const mNoise = (px, py) => { // Wertrauschen (wie boot.js)
    const i = Math.floor(px), j = Math.floor(py); let fx = px - i, fy = py - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = mHash(i, j), b = mHash(i + 1, j), c = mHash(i, j + 1), d = mHash(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  function moonTex(R) {
    let c = MOON.get(R); if (c) return c;
    c = Sprites.canvas(R * 2 + 2, R * 2 + 2);
    const q = c.getContext('2d'), BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], P = ['#2c040c', '#5c0a16', '#94141e', '#d02c20', '#f45c3c', '#fca070'];
    const k = Math.sqrt(56 / R); // der Titelmond hat etwa Radius 56
    for (let y = 0; y < R * 2; y++) for (let X = 0; X < R * 2; X++) {
      const dx = (X + 0.5 - R) / R, dy = (y + 0.5 - R) / R, d = Math.hypot(dx, dy); if (d > 1) continue;
      let l = 0.18 + Math.sqrt(1 - d * d) * 0.55 + (-dx * 0.35 - dy * 0.45) * 0.5;
      if (mNoise(X * k * 0.06 + 3, y * k * 0.06) > 0.6) l *= 0.8; // Meere
      const cr = mNoise(X * k * 0.22, y * k * 0.22); if (cr > 0.7) l *= 0.7; else if (cr > 0.64) l *= 1.12; // Krater mit hellem Rand
      if (d > 0.93) l *= 0.75;
      const v = Math.max(0, Math.min(1, l)) * (P.length - 1), i0 = Math.floor(v), th = (BAY[(y & 3) * 4 + (X & 3)] + 0.5) / 16;
      q.fillStyle = P[Math.min(P.length - 1, i0 + (v - i0 > th ? 1 : 0))]; q.fillRect(X + 1, y + 1, 1, 1);
    }
    MOON.set(R, c); return c;
  }
  function drawMoon(ctx, cx, cy, r, frame) {
    const R = Math.round(r), pulse = 0.85 + 0.15 * Math.sin(frame * 0.03), hr = R * 2.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; // Schein
    const g = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, hr);
    g.addColorStop(0, `rgba(220,40,50,${(0.42 * pulse).toFixed(3)})`); g.addColorStop(0.4, `rgba(150,20,50,${(0.16 * pulse).toFixed(3)})`); g.addColorStop(1, 'rgba(90,10,40,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - hr, cy - hr, hr * 2, hr * 2); ctx.restore();
    ctx.drawImage(moonTex(R), Math.round(cx - R - 1), Math.round(cy - R - 1));
  }

  // ---------------- Kronleuchter als Low-Poly-Modell (PS2) ----------------
  // Messingreif (ein oder zwei Etagen) mit Armen, Nabe und Zapfen, Ketten nach oben, Kerzen mit leuchtenden Flammen,
  // Kristalltropfen darunter. Von leicht oben gesehen (der Reif wird zur Ellipse), dreht sich langsam um die eigene Achse.
  const CHENV = { sun: null, sunC: [0.95, 0.82, 0.6], amb: [0.46, 0.38, 0.34], sky: [0.24, 0.2, 0.18], fog: [0, 0, 0], fogD: 0 };
  { const v = [-0.35, 0.85, -0.4], l = Math.hypot(...v); CHENV.sun = v.map(c => c / l); }
  function chandMesh(R, yaw, tiers, lit) {
    const m = mesh(), BR = [208, 156, 64], BR2 = [150, 104, 38], WAX = [238, 230, 210], CRY = [200, 224, 255], FL = [255, 196, 90], IRON = [70, 66, 80];
    const cy = Math.cos(yaw), sy = Math.sin(yaw), P = (x, y, z) => [x * cy - z * sy, y, x * sy + z * cy];
    const ring = (r, y, n, w) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, [x0, , z0] = P(Math.cos(a0) * r, y, Math.sin(a0) * r), [x1, , z1] = P(Math.cos(a1) * r, y, Math.sin(a1) * r); beam(m, x0, y, z0, x1, y, z1, w, w * 1.3, BR); } };
    const w = Math.max(1.4, R * 0.075);
    const big = R > 30; // groß: 10 Arme, 5 Ketten, Reifen aus 20/10 Gliedern → nach einer Fünfteldrehung gleich; klein: nach einer Dritteldrehung
    ring(R, 0, big ? 20 : 18, w); if (tiers > 1) ring(R * 0.58, -R * 0.34, big ? 10 : 12, w * 0.8);
    prism(m, 0, -R * 0.5, 0, R * 0.09, R * 0.78, 6, BR2, { rTop: R * 0.05 }); cone(m, 0, -R * 0.5, 0, R * 0.1, -R * 0.2, 6, BR); // Nabe und Zapfen
    const n = R > 30 ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, [ax, , az] = P(Math.cos(a) * R, 0, Math.sin(a) * R), [mx, , mz] = P(Math.cos(a) * R * 0.55, 0, Math.sin(a) * R * 0.55);
      beam(m, 0, R * 0.12, 0, mx, R * 0.2, mz, w * 0.7, w * 0.7, BR2); beam(m, mx, R * 0.2, mz, ax, 0, az, w * 0.7, w * 0.7, BR2); // Arm mit Schwung
      prism(m, ax, 0, az, R * 0.06, R * 0.05, 6, BR); prism(m, ax, R * 0.05, az, R * 0.035, R * 0.22, 5, WAX);       // Tülle, Kerze
      if (lit) cone(m, ax, R * 0.27, az, R * 0.04, R * 0.13, 4, FL, { e: 1 });
    }
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, [x, , z] = P(Math.cos(a) * R, 0, Math.sin(a) * R); cone(m, x, -w * 0.6, z, R * 0.035, -R * (i % 2 ? 0.12 : 0.18), 4, CRY); } // Kristalle
    const nt = big ? 10 : 12;
    if (tiers > 1) for (let i = 0; i < nt; i++) { const a = i / nt * Math.PI * 2, [x, , z] = P(Math.cos(a) * R * 0.58, 0, Math.sin(a) * R * 0.58); cone(m, x, -R * 0.36, z, R * 0.03, -R * 0.12, 4, CRY); }
    const nc = big ? 5 : 3;
    for (let i = 0; i < nc; i++) { const a = i / nc * Math.PI * 2 + 0.3, [x, , z] = P(Math.cos(a) * R, 0, Math.sin(a) * R); beam(m, x, 0, z, 0, R * 0.85, 0, w * 0.4, w * 0.4, IRON); } // Ketten zur Aufhängung
    return m;
  }
  const chandView = (R) => { const S = 2, D = R * 9; return { S, Wc: Math.ceil((R * 2.3 + 16) * S), Hc: Math.ceil((R * 2.1 + 16) * S), cam: { x: 0, y: D * Math.tan(0.5), z: -D, yaw: 0, pitch: -0.5, f: D * 1.13 * S, near: 4, hy: 0.42 } }; };
  // Kleine Kronleuchter (6 Arme, 3 Ketten, Reif aus 18 Gliedern) sehen nach einer Dritteldrehung wieder gleich aus: jede der
  // CH_N Drehstellungen wird nur einmal gerastert – geteilt von allen Kronleuchtern gleicher Bauart – und danach nur kopiert
  const CHC = Speicher.vorrat(2, (set) => set.f.forEach(c => Speicher.shrink(c))), chN = (R) => (R > 30 ? 24 : 60), chPer = (R) => Math.PI * 2 / (R > 30 ? 5 : 3);
  function chandFrame(R, tiers, lit, i) {
    const k = R + '|' + tiers + '|' + (lit ? 1 : 0);
    let set = CHC.get(k);
    if (!set) { const v = chandView(R); set = { v, f: [], p: project(v.cam, v.Wc, v.Hc, 0, 0, 0) }; CHC.set(k, set); }
    let c = set.f[i];
    if (!c) { c = set.f[i] = Sprites.canvas(set.v.Wc, set.v.Hc); render(c.getContext('2d', CPU2D), set.v.Wc, set.v.Hc, [chandMesh(R, i / chN(R) * chPer(R), tiers, lit)], set.v.cam, CHENV); }
    return { c, set };
  }
  // (x, y) = Bildposition der Reifmitte; o: { yaw, tiers, lit, holder } – holder behält den eigenen Puffer des Objekts (große Leuchter)
  function drawChandelier(ctx, x, y, R, o = {}) {
    if (R <= 60) {
      const N = chN(R), i = ((Math.round((o.yaw || 0) / chPer(R) * N) % N) + N) % N, { c, set } = chandFrame(R, o.tiers || 1, !!o.lit, i), v = set.v;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(c, 0, 0, v.Wc, v.Hc, x - set.p[0] / v.S, y - set.p[1] / v.S, v.Wc / v.S, v.Hc / v.S); ctx.restore();
      return;
    }
    const { S, Wc, Hc, cam } = chandView(R), h = o.holder || o;
    let B = h._chb;
    if (!B || B.c.width !== Wc) { B = h._chb = { c: Sprites.canvas(Wc, Hc), k: null }; B.x = B.c.getContext('2d', CPU2D); }
    const key = Math.round((o.yaw || 0) * 30) + '|' + (o.lit ? 1 : 0) + '|' + R;
    if (B.k !== key) { B.k = key; B.x.clearRect(0, 0, Wc, Hc); render(B.x, Wc, Hc, [chandMesh(R, o.yaw || 0, o.tiers || 1, o.lit)], cam, CHENV); B.p = project(cam, Wc, Hc, 0, 0, 0); }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(B.c, 0, 0, Wc, Hc, x - B.p[0] / S, y - B.p[1] / S, Wc / S, Hc / S); ctx.restore();
  }

  // Vorbau für den Bildvorrat eines Kronleuchters: Aufgaben zu je vier Drehstellungen (Kapitelkarte, Hintergrund)
  const chandJobs = (R, tiers = 1, lit = true) => Array.from({ length: Math.ceil(chN(R) / 4) }, (_, j) => () => { for (let i = j * 4; i < Math.min(chN(R), j * 4 + 4); i++) chandFrame(R, tiers, lit, i); });
  const prewarm = () => { if (!city) city = buildCity(); };
  const prewarmMap = () => { if (!world) world = buildWorld(); }; // Ladebildschirm: Kartenlandschaft vorab bauen
  // ---------------- Kleine Objekte in Kachel-Perspektive ----------------
  // Auge 200 vor der Spielebene, Fluchtpunkt (Bildmitte, 60) – wie die 3D-Kacheln (Rückseiten bei 22 Tiefe auf 0,9 verkleinert).
  // Mesh relativ zum Anker (sx, sy auf dem Bild): x rechts, y hoch, z in die Tiefe (0 = Spielebene). Gerastert wird nur der
  // Bildausschnitt box ([links, oben, Breite, Höhe] um den Anker) in einen eigenen Puffer o – und nur, wenn sich das Objekt
  // im Bild verschoben oder sein Zustand (key) geändert hat.
  const LENV = { static: true, sun: null, sunC: [0.8, 0.74, 0.66], amb: [0.44, 0.42, 0.5], sky: [0.16, 0.15, 0.2], fog: [0, 0, 0], fogD: 0 };
  { const v = [-0.35, 0.8, -0.5], l = Math.hypot(...v); LENV.sun = v.map(c => c / l); }
  function drawLocal(ctx, o, meshes, sx, sy, box, key = '', env = LENV) {
    const dv = 1, [bl, bt, BW, BH] = box, bx = Math.round(sx) + bl, by = Math.round(sy) + bt; // winzige Puffer: immer volle Auflösung (scharf)
    if (bx > View.w || bx + BW < 0 || by > 216 || by + BH < -8) return;
    const w = Math.ceil(BW / dv), h = Math.ceil(BH / dv);
    if (!o.c || o.c.width !== w || o.c.height !== h) { o.c = document.createElement('canvas'); o.c.width = w; o.c.height = h; o.x = o.c.getContext('2d', CPU2D); o.key = null; }
    const VX = View.w / 2, k = bx + '|' + by + '|' + View.w + '|' + key;
    if (o.key !== k) {
      o.key = k; o.x.clearRect(0, 0, w, h);
      render(o.x, w, h, typeof meshes === 'function' ? meshes() : meshes, { x: VX - sx, y: sy - 60, z: -200, yaw: 0, pitch: 0, f: 200 / dv, near: 30, cx: (VX - bx) / dv, cy: (60 - by) / dv }, env);
    }
    ctx.save(); ctx.imageSmoothingEnabled = dv !== 1; ctx.drawImage(o.c, 0, 0, w, h, bx, by, BW, BH); ctx.restore();
  }
  const projLocal = (sx, sy, x, y, z) => { const VX = View.w / 2, k = 200 / (200 + z); return [VX + (sx + x - VX) * k, 60 + (sy - y - 60) * k]; }; // Punkt des Meshes → Bild

  return { shiftCache, mesh, vtx, face, box, prism, cone, gable, beam, render, project, drawLocal, projLocal, LENV, drawMoon, drawCathedral, drawSpireBg, drawForest, drawSea, drawWorldMap, drawChandelier, chandJobs, drawWoods, prewarmWoods, Tower, ENV, prewarm, prewarmMap, dayNight };
})();
