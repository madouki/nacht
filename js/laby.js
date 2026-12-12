// Das Traumlabyrinth (Spielzustand 'laby', nur Schloss-Modus): ein Irrgarten in der Ich-Sicht hinter dem Schlafspiegel in der
// Eingangshalle. Jeder erwachte Schläfer (js/traum.js) öffnet eine Ebene in seinem Traum: Türmerin, Brunnenbauer, Bildhauerin,
// Baumeister, Gärtnerin. Der Irrgarten wird bei jedem Besuch neu geträumt (Zufall mit Startwert), hat Hallen, Türen, eine
// verschlossene Tür mit Traumschlüssel, eine rissige Wand als Versteck (Peitsche), Schäfchen zum Zählen und am Ende ein Himmelbett:
// hinlegen = aufwachen, die Ebene ist geschafft und gibt einen Traumsplitter (+4 max. HP, Castle values()). Auf Ebene 5 wacht der
// Großvaterwecker über das Bett.
// Bild: eigene Strahlen-Engine (Wände mit Schiebetüren, Boden, Himmel je Traum, Figuren als Billboards mit Tiefenpuffer) in einen
// ImageData-Puffer in Spielauflösung, darüber Hand mit Peitsche, Automap und Anzeige. Bilder: tools/blender/laby_np.py (Wände,
// Böden) und laby_bl.py (Figuren) → pack_laby.py → img/laby3d.png, Karte MAP unten. Lied 'traumlab' (audio.js).
// Steuerung: ↑↓ gehen, ←→ drehen (mit DASH seitwärts), ANGRIFF Peitsche, SPRUNG Rücksprung, KARTE große Karte, START Pause.
// Fortschritt in Castle.flags: laby_<n> (Ebene geschafft), laby_sheep_<n> (alle Schäfchen gezählt), laby_seen, laby_all, laby_runs.
'use strict';
const Laby = (() => {
  const SLEEP = ['turm', 'brunnen', 'bild', 'bau', 'garten'];
  const MAP = {"bau_d":[0,0,64,64,1],"bau_f":[64,0,64,64,1],"bau_k":[128,0,64,64,1],"bau_w0":[192,0,64,64,1],"bau_w1":[256,0,64,64,1],"bau_w2":[320,0,64,64,1],"bild_d":[384,0,64,64,1],"bild_f":[448,0,64,64,1],"bild_k":[0,64,64,64,1],"bild_w0":[64,64,64,64,1],"bild_w1":[128,64,64,64,1],"bild_w2":[192,64,64,64,1],"brunnen_d":[256,64,64,64,1],"brunnen_f":[320,64,64,64,1],"brunnen_k":[384,64,64,64,1],"brunnen_w0":[448,64,64,64,1],"brunnen_w1":[0,128,64,64,1],"brunnen_w2":[64,128,64,64,1],"garten_d":[128,128,64,64,1],"garten_f":[192,128,64,64,1],"garten_k":[256,128,64,64,1],"garten_w0":[320,128,64,64,1],"garten_w1":[384,128,64,64,1],"garten_w2":[448,128,64,64,1],"turm_d":[0,192,64,64,1],"turm_f":[64,192,64,64,1],"turm_k":[128,192,64,64,1],"turm_w0":[192,192,64,64,1],"turm_w1":[256,192,64,64,1],"turm_w2":[320,192,64,64,1],"hand0":[0,256,192,144,2],"hand1":[193,256,192,144,2],"uhr":[386,256,56,120,2],"spiegel":[443,256,64,112,2],"wandler0":[0,401,80,112,2],"wandler1":[81,401,80,112,2],"wandler2":[162,401,80,112,2],"bett":[243,401,128,96,2],"wecker0":[372,401,72,88,2],"wecker1":[0,514,72,88,2],"kerze":[73,514,40,80,2],"kissen0":[114,514,80,64,2],"kissen1":[195,514,80,64,2],"schaf0":[276,514,72,64,2],"schaf1":[349,514,72,64,2],"key":[422,514,32,56,2],"splitter":[455,514,36,56,2],"milch":[0,603,48,48,2],"gold":[49,603,40,28,2]};
  const TH = { // Nebel (RGB), Himmel oben → Horizont, Leuchtfarbe des Traums
    turm: { fog: [10, 14, 34], sky: ['#03051a', '#16225a', '#4a5aa8'], glow: '#84acfc' },
    brunnen: { fog: [3, 20, 26], sky: ['#010a0e', '#08384a', '#3aa4b8'], glow: '#50dcec' },
    bild: { fog: [18, 9, 28], sky: ['#080312', '#2a1246', '#8a5ac6'], glow: '#c896fc' },
    bau: { fog: [26, 15, 5], sky: ['#0a0502', '#4a2a0a', '#d4883a'], glow: '#fcd468' },
    garten: { fog: [4, 17, 9], sky: ['#010703', '#0a2e1e', '#48c47a'], glow: '#78ec8c' },
  };
  const ENEMY = { // hp, Tempo, Schaden, Breite/Höhe in Wandhöhen, schwebt
    wandler: { hp: 3, sp: 0.017, dmg: 3, sc: 1.0, z: 0 },
    kissen: { hp: 2, sp: 0.03, dmg: 2, sc: 0.85, z: 0.34 },
    wecker: { hp: 2, sp: 0.012, dmg: 2, sc: 0.9, z: 0 },
    riese: { hp: 16, sp: 0.011, dmg: 4, sc: 2.0, z: 0 },
  };
  const H = 240, EYE = 0.5, RAD = 0.2, WHIP_R = 1.9;
  const clampN = (v, a, b) => (v < a ? a : v > b ? b : v);
  const flags = () => Castle.flags;
  const setF = (k) => Castle.setFlag(k);
  const unlocked = () => (typeof Traum !== 'undefined' ? Traum.awake().length : 0);
  const cleared = (n) => !!flags()['laby_' + n];
  const shards = () => [1, 2, 3, 4, 5].filter(cleared).length;
  const hpBonus = () => (Castle.on && Castle.flags ? 4 * shards() : 0);
  const trList = (k) => { const v = I18N.t(k); return Array.isArray(v) ? v : [v]; };

  // ---------------- Bilder: Atlas in Pixelfelder zerlegen ----------------
  const IMG = new Image(); let TX = null, imgTry = 0;
  function loadImg() { IMG.src = 'img/laby3d.png?v=' + (window.BUILD || '') + (imgTry ? '&r=' + imgTry : ''); }
  IMG.onerror = () => { if (++imgTry < 4) setTimeout(loadImg, 800 * imgTry); };
  function decode() {
    if (TX) return true;
    if (!IMG.src) loadImg();
    if (!IMG.complete || !IMG.naturalWidth) return false;
    const c = document.createElement('canvas'); c.width = IMG.naturalWidth; c.height = IMG.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(IMG, 0, 0);
    const d = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); TX = {};
    for (const n in MAP) {
      const [x, y, w, h, s] = MAP[n], px = new Uint32Array(w * h);
      for (let j = 0; j < h; j++) px.set(d.subarray((y + j) * c.width + x, (y + j) * c.width + x + w), j * w);
      TX[n] = { w, h, s, px };
    }
    return true;
  }
  const spr = (n) => TX && TX[n];

  // ---------------- Himmel je Traum (einmal gemalt, scrollt beim Drehen) ----------------
  const SKYW = 1024, SKYH = 140, SKY_PX = SKYW / (Math.PI * 2);
  const skies = {};
  function sky(theme) {
    if (skies[theme]) return skies[theme];
    const c = document.createElement('canvas'); c.width = SKYW; c.height = SKYH; const g = c.getContext('2d'), T = TH[theme];
    const gr = g.createLinearGradient(0, 0, 0, SKYH); gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.62, T.sky[1]); gr.addColorStop(1, T.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, SKYW, SKYH);
    let sd = SLEEP.indexOf(theme) * 977 + 13; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    if (theme === 'brunnen') { // Wasseroberfläche von unten: helle Wellenbänder, oben die runde Brunnenöffnung mit dem Mond
      for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(160,240,252,' + (0.05 + r() * 0.1) + ')'; g.lineWidth = 1 + r() * 2; g.beginPath(); const y0 = 10 + r() * 90; for (let x = 0; x <= SKYW; x += 16) g.lineTo(x, y0 + Math.sin(x / 1024 * Math.PI * 2 * (2 + (i % 4)) + i) * (4 + r() * 6)); g.stroke(); }
      const rg = g.createRadialGradient(300, 26, 2, 300, 26, 60); rg.addColorStop(0, 'rgba(240,252,252,0.9)'); rg.addColorStop(0.25, 'rgba(160,236,252,0.45)'); rg.addColorStop(1, 'rgba(60,160,200,0)'); g.fillStyle = rg; g.fillRect(220, 0, 160, 90);
    } else {
      for (let i = 0; i < 260; i++) { const y = r() * SKYH * 0.8, a = (1 - y / SKYH) * (0.35 + r() * 0.65); g.fillStyle = 'rgba(255,250,232,' + a.toFixed(2) + ')'; g.fillRect(Math.floor(r() * SKYW), Math.floor(y), r() < 0.12 ? 2 : 1, 1); }
    }
    if (theme === 'turm') { // großer Mond, Türme am Horizont
      const mx = 640, my = 34; const rg = g.createRadialGradient(mx, my, 4, mx, my, 60); rg.addColorStop(0, 'rgba(252,248,220,0.5)'); rg.addColorStop(1, 'rgba(120,150,252,0)'); g.fillStyle = rg; g.fillRect(mx - 60, my - 60, 120, 120);
      g.fillStyle = '#f4f0dc'; g.beginPath(); g.arc(mx, my, 15, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(200,196,170,0.6)'; g.beginPath(); g.arc(mx - 4, my - 3, 3, 0, 7); g.arc(mx + 6, my + 5, 2.5, 0, 7); g.fill();
      g.fillStyle = '#0c1236';
      for (let i = 0; i < 9; i++) { const x = (i * 131 + 40) % SKYW, w = 10 + (i % 3) * 6, h = 30 + (i * 37 % 40); g.fillRect(x, SKYH - h, w, h); g.beginPath(); g.moveTo(x - 3, SKYH - h); g.lineTo(x + w / 2, SKYH - h - 14 - (i % 2) * 8); g.lineTo(x + w + 3, SKYH - h); g.fill(); }
    } else if (theme === 'bild') { // Nebelwolken wie mit dem Pinsel getupft
      for (let i = 0; i < 18; i++) { const x = r() * SKYW, y = 20 + r() * 80, rr = 30 + r() * 60, rg = g.createRadialGradient(x, y, 2, x, y, rr); rg.addColorStop(0, ['rgba(232,150,252,0.22)', 'rgba(120,150,252,0.2)', 'rgba(252,170,200,0.18)'][i % 3]); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    } else if (theme === 'bau') { // Dämmerung, Baukräne am Horizont
      g.strokeStyle = '#1c1008'; g.fillStyle = '#1c1008'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const x = 80 + i * 205, h = 70 + (i % 2) * 20; g.fillRect(x, SKYH - h, 4, h); g.beginPath(); g.moveTo(x - 30, SKYH - h); g.lineTo(x + 70, SKYH - h); g.stroke(); g.beginPath(); g.moveTo(x + 60, SKYH - h); g.lineTo(x + 60, SKYH - h + 30); g.stroke(); g.fillRect(x - 32, SKYH - h, 10, 8); }
      for (let i = 0; i < 12; i++) { const x = (i * 97) % SKYW; g.fillRect(x, SKYH - 8 - (i % 4) * 5, 40 + (i % 3) * 20, 20); }
    } else if (theme === 'garten') { // Polarlicht in Bändern
      for (let b = 0; b < 3; b++) for (let x = 0; x < SKYW; x += 2) { const y = 30 + b * 16 + Math.sin(x / SKYW * Math.PI * 2 * (2 + b) + b) * 12; const gg = g.createLinearGradient(0, y - 24, 0, y + 6); gg.addColorStop(0, 'rgba(120,252,160,0)'); gg.addColorStop(0.8, 'rgba(120,252,170,' + (0.1 + 0.08 * Math.sin(x * 0.03 + b)) + ')'); gg.addColorStop(1, 'rgba(120,252,170,0)'); g.fillStyle = gg; g.fillRect(x, y - 24, 2, 30); }
      g.fillStyle = '#04140a'; for (let x = 0; x < SKYW; x += 6) { const h = 10 + Math.abs(Math.sin(x * 0.07) * 14) + Math.abs(Math.sin(x * 0.013)) * 16; g.fillRect(x, SKYH - h, 6, h); }
    }
    skies[theme] = c; return c;
  }

  // ---------------- Irrgarten träumen ----------------
  function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Zellen: 0 Boden · 1 Wand · 2 Wand mit Schmuck · 3 Tür · 4 verschlossene Tür · 5 rissige Wand (Versteck)
  const SOLID = (c) => c === 1 || c === 2 || c === 5;
  function gen(floor, seed) {
    const R = rngOf(seed), ri = (n) => Math.floor(R() * n);
    const k = 6 + floor, W = 2 * k + 1, Hh = W, g = new Uint8Array(W * Hh).fill(1);
    const id = (x, y) => y * W + x, inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < Hh - 1;
    const st = [[1, 1]]; g[id(1, 1)] = 0;
    while (st.length) { // Irrgarten graben (Rückverfolgung)
      const [x, y] = st[st.length - 1], dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => inside(x + dx, y + dy) && g[id(x + dx, y + dy)] === 1);
      if (!dirs.length) { st.pop(); continue; }
      const [dx, dy] = dirs[ri(dirs.length)]; g[id(x + dx / 2, y + dy / 2)] = 0; g[id(x + dx, y + dy)] = 0; st.push([x + dx, y + dy]);
    }
    const halls = [];
    for (let i = 0, tries = 0; i < 2 + (floor >> 1) && tries < 40; tries++) { // Hallen
      const hw = 3 + 2 * ri(2), hh = 3 + 2 * ri(2), x0 = 1 + 2 * ri((W - hw - 1) >> 1), y0 = 1 + 2 * ri((Hh - hh - 1) >> 1);
      if (x0 + hw > W - 1 || y0 + hh > Hh - 1 || (x0 < 5 && y0 < 5) || halls.some(h => x0 < h.x0 + h.w + 1 && h.x0 < x0 + hw + 1 && y0 < h.y0 + h.h + 1 && h.y0 < y0 + hh + 1)) continue;
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + hw; x++) g[id(x, y)] = 0;
      halls.push({ x0, y0, w: hw, h: hh }); i++;
    }
    const open = (i) => g[i] === 0;
    const nOpen = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(id(x + dx, y + dy))).length;
    for (let y = 1; y < Hh - 1; y += 2) for (let x = 1; x < W - 1; x += 2) { // Sackgassen teils aufbrechen: Schleifen statt Hin und Zurück
      if (!open(id(x, y)) || nOpen(x, y) !== 1 || R() > 0.42 || (x === 1 && y === 1)) continue;
      const c = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => inside(x + dx, y + dy) && open(id(x + dx, y + dy)) && !open(id(x + dx / 2, y + dy / 2)));
      if (c.length) { const [dx, dy] = c[ri(c.length)]; g[id(x + dx / 2, y + dy / 2)] = 0; }
    }
    const bfs = (sx, sy, block) => {
      const d = new Int16Array(W * Hh).fill(-1), q = [id(sx, sy)]; d[q[0]] = 0;
      for (let i = 0; i < q.length; i++) { const c = q[i]; for (const n of [c - 1, c + 1, c - W, c + W]) if (d[n] < 0 && g[n] === 0 && n !== block) { d[n] = d[c] + 1; q.push(n); } }
      return d;
    };
    { // das Bett braucht eine ferne Sackgasse (ihr Zugang wird die verschlossene Tür): fehlt eine, Gänge an einer fernen Zelle zumauern,
      // solange danach noch alles erreichbar bleibt
      const nOpenAll = () => { let n = 0; for (let i = 0; i < W * Hh; i++) if (g[i] === 0) n++; return n; };
      const reach = () => { const d = bfs(1, 1, -1); let n = 0; for (let i = 0; i < W * Hh; i++) if (d[i] >= 0) n++; return n; };
      const inHall0 = (i) => { const x = i % W, y = (i / W) | 0; return halls.some(h => x >= h.x0 && x < h.x0 + h.w && y >= h.y0 && y < h.y0 + h.h); };
      const nb = (i) => [i - 1, i + 1, i - W, i + W].filter(n => g[n] === 0);
      const dt = bfs(1, 1, -1); let mx = 0; for (let i = 0; i < W * Hh; i++) mx = Math.max(mx, dt[i]);
      const good = (i) => { const n = nb(i); return n.length === 1 && !inHall0(n[0]) && !inHall0(i) && dt[i] > mx * 0.5; };
      let has = false; for (let i = 0; i < W * Hh && !has; i++) if (g[i] === 0 && good(i)) has = true;
      if (!has) {
        const order = []; for (let i = 0; i < W * Hh; i++) if (g[i] === 0 && (i % W) % 2 === 1 && ((i / W) | 0) % 2 === 1 && !inHall0(i) && dt[i] > mx * 0.5) order.push(i);
        order.sort((a, b) => dt[b] - dt[a]);
        const total = nOpenAll();
        for (const E of order) {
          const ns = nb(E).filter(n => !inHall0(n)); let done = false;
          for (const keep of ns) {
            const shut = nb(E).filter(n => n !== keep); if (shut.some(inHall0)) continue;
            for (const n of shut) g[n] = 1;
            if (reach() === total - shut.length) { done = true; break; }
            for (const n of shut) g[n] = 0;
          }
          if (done) break;
        }
      }
    }
    const d0 = bfs(1, 1, -1), cells = []; for (let i = 0; i < W * Hh; i++) if (d0[i] >= 0) cells.push(i);
    const xy = (i) => [i % W, (i / W) | 0];
    const dead = (i) => { const [x, y] = xy(i); return nOpen(x, y) === 1; };
    const inHall = (i) => { const [x, y] = xy(i); return halls.some(h => x >= h.x0 && x < h.x0 + h.w && y >= h.y0 && y < h.y0 + h.h); };
    const used = new Set([id(1, 1), id(2, 1), id(1, 2)]);
    // Ausgang: das Bett im fernsten Winkel (Sackgasse bevorzugt)
    const far = cells.slice().sort((a, b) => d0[b] - d0[a]), maxD = d0[far[0]];
    const lockable = (i) => { const n = [i - 1, i + 1, i - W, i + W].filter(open); return n.length === 1 && !inHall(n[0]) && d0[n[0]] > 2; };
    const exitC = far.find(i => dead(i) && lockable(i) && d0[i] > maxD * 0.8) ?? far.find(i => dead(i) && lockable(i) && d0[i] > maxD * 0.5) ?? far.find(i => dead(i) && d0[i] > maxD * 0.5) ?? far[0]; used.add(exitC);
    // Verschlossene Tür: ein Engpass auf dem Weg zum Bett (gerader Gang), dahinter nur das Bett
    let lock = -1;
    { let c = exitC; const path = []; while (d0[c] > 0) { path.push(c); c = [c - 1, c + 1, c - W, c + W].find(n => d0[n] === d0[c] - 1); }
      for (const p of path) {
        if (p === exitC || d0[p] < 5) continue;
        const [x, y] = xy(p), ew = open(p - 1) && open(p + 1) && !open(p - W) && !open(p + W), ns = open(p - W) && open(p + W) && !open(p - 1) && !open(p + 1);
        if (!ew && !ns) continue;
        if (bfs(1, 1, p)[exitC] >= 0) continue; // kein Engpass
        lock = p; break;
      }
      if (lock < 0 && dead(exitC)) { const n = [exitC - 1, exitC + 1, exitC - W, exitC + W].find(open); if (n !== undefined && !inHall(n) && bfs(1, 1, n)[exitC] < 0) lock = n; } // Notfall: der Gang direkt vor dem Bett
    }
    if (lock >= 0) used.add(lock);
    const dL = lock >= 0 ? bfs(1, 1, lock) : d0;
    const before = cells.filter(i => dL[i] >= 0);
    const pick = (list, fn) => { const c = list.filter(i => !used.has(i) && (!fn || fn(i))); if (!c.length) return -1; const v = c[ri(c.length)]; used.add(v); return v; };
    // Schlüssel: weit weg, gern in einer Sackgasse vor der Tür
    let keyC = -1;
    if (lock >= 0) { const s = before.slice().sort((a, b) => dL[b] - dL[a]); keyC = pick(s.slice(0, Math.max(4, s.length * 0.35 | 0)), dead); if (keyC < 0) keyC = pick(s.slice(0, Math.max(4, s.length * 0.4 | 0))); }
    // Türen: Halleneingänge (gerade Gangzellen neben einer Halle)
    const doors = [];
    for (const i of cells) {
      if (doors.length >= 2 + (floor >> 1) || i === lock || used.has(i) || inHall(i)) continue;
      const [x, y] = xy(i), ew = open(i - 1) && open(i + 1) && !open(i - W) && !open(i + W), ns = open(i - W) && open(i + W) && !open(i - 1) && !open(i + 1);
      if (!(ew || ns) || !(inHall(i - 1) || inHall(i + 1) || inHall(i - W) || inHall(i + W)) || R() < 0.3) continue;
      doors.push({ i, ax: ew ? 0 : 1 }); used.add(i);
    }
    // Versteck: eine Sackgasse wird zur Kammer, ihr Zugang zur rissigen Wand (Peitsche öffnet sie)
    const secrets = [];
    for (const i of before.filter(dead).sort(() => R() - 0.5)) {
      if (secrets.length >= 1 + (floor >= 3 ? 1 : 0)) break;
      if (used.has(i) || d0[i] < 3) continue;
      const n = [i - 1, i + 1, i - W, i + W].find(open);
      if (n === undefined || used.has(n) || inHall(n)) continue;
      const [nx, ny] = xy(n), straight = (open(n - 1) && open(n + 1) && !open(n - W) && !open(n + W)) || (open(n - W) && open(n + W) && !open(n - 1) && !open(n + 1));
      if (!straight) continue;
      g[n] = 5; secrets.push(i); used.add(i); used.add(n);
    }
    if (!secrets.length) { // keine passende Sackgasse: eine schaffen (Gänge zumauern, solange alles andere erreichbar bleibt)
      const cnt = (blk) => { const d = bfs(1, 1, blk); let n = 0; for (let i = 0; i < W * Hh; i++) if (d[i] >= 0) n++; return n; };
      const all0 = cnt(-1), bef0 = cnt(lock);
      const cand = before.filter(i => { const [x, y] = xy(i); return x % 2 === 1 && y % 2 === 1 && !used.has(i) && !inHall(i) && d0[i] >= 3; }).sort(() => R() - 0.5);
      for (const D of cand) {
        const ns = [D - 1, D + 1, D - W, D + W].filter(open); if (ns.some(n => used.has(n) || inHall(n))) continue;
        let ok = false;
        for (const keep of ns) {
          const shut = ns.filter(n => n !== keep);
          for (const n of shut) g[n] = 1;
          if (cnt(-1) === all0 - shut.length && cnt(lock) === bef0 - shut.length) { g[keep] = 5; secrets.push(D); used.add(D); used.add(keep); for (const n of shut) used.add(n); ok = true; break; }
          for (const n of shut) g[n] = 0;
        }
        if (ok) break;
      }
    }
    // Schmuckwände: Fenster, Bilder, Steigeisen, Rosen
    for (let i = 0; i < W * Hh; i++) { if (g[i] !== 1) continue; const [x, y] = xy(i); if (x > 0 && y > 0 && x < W - 1 && y < Hh - 1 && (open(i - 1) || open(i + 1) || open(i - W) || open(i + W)) && R() < 0.11) g[i] = 2; }
    for (const d of doors) g[d.i] = 3;
    if (lock >= 0) { g[lock] = 4; doors.push({ i: lock, ax: open(lock - 1) || g[lock - 1] === 3 ? 0 : 1, lock: true }); }
    // Bewohner
    const ents = [], put = (i, k, o) => { if (i < 0) return null; const [x, y] = xy(i); const e = Object.assign({ k, x: x + 0.5, y: y + 0.5, z: 0, t: ri(200), dead: false }, o); ents.push(e); return e; };
    put(exitC, 'bett');
    if (keyC >= 0) put(keyC, 'key');
    for (const s of secrets) { put(s, 'gold', { n: 60 + floor * 20 }); }
    const nSheep = 3 + (floor >= 3 ? 1 : 0) + (floor >= 5 ? 1 : 0);
    for (let n = 0; n < nSheep; n++) { let c = pick(before, (i) => d0[i] > 3 && (dead(i) || inHall(i))); if (c < 0) c = pick(before, (i) => d0[i] > 2); if (c < 0) c = pick(cells, (i) => i !== exitC); put(c, 'schaf', { hop: 0 }); }
    for (let n = 0; n < 2; n++) put(pick(before, dead), 'milch');
    for (let n = 0; n < 3 + floor; n++) put(pick(cells, (i) => d0[i] > 2), 'gold', { n: 8 + floor * 3 + ri(10) });
    for (const h of halls) { // Kerzenleuchter in den Hallenecken, manchmal eine Standuhr
      for (const [cx, cy] of [[h.x0, h.y0], [h.x0 + h.w - 1, h.y0 + h.h - 1]]) { const i = id(cx, cy); if (!used.has(i)) { used.add(i); put(i, 'kerze'); } }
      if (R() < 0.6) { const i = id(h.x0 + h.w - 1, h.y0); if (!used.has(i)) { used.add(i); put(i, 'uhr', { solid: true }); } }
    }
    const pool = ['wandler', 'wandler', 'kissen'].concat(floor >= 2 ? ['wecker', 'kissen'] : []).concat(floor >= 4 ? ['wecker'] : []);
    for (let n = 0; n < 3 + floor * 2; n++) {
      const kind = pool[ri(pool.length)], i = pick(cells, (j) => d0[j] >= 5 && j !== exitC);
      if (i >= 0) put(i, 'foe', { kind, hp: ENEMY[kind].hp, st: 'idle', cd: 60 + ri(120), flash: 0, kx: 0, ky: 0, hurtT: 0, wob: R() * 6 });
    }
    if (floor === 5) { // der Großvaterwecker bewacht das Bett
      const nb = [exitC - 1, exitC + 1, exitC - W, exitC + W].find(n => g[n] === 0) ?? exitC;
      const [bx, by] = xy(nb); ents.push({ k: 'foe', kind: 'riese', x: bx + 0.5, y: by + 0.5, z: 0, t: 0, dead: false, hp: ENEMY.riese.hp, st: 'idle', cd: 90, flash: 0, kx: 0, ky: 0, hurtT: 0, wob: 0, boss: true });
    }
    // Blickrichtung am Start: in den offenen Gang
    const a0 = open(id(2, 1)) ? 0 : Math.PI / 2;
    return { W, H: Hh, g, doors, ents, start: { x: 1.5, y: 1.5, a: a0 }, exitC, lock, keyC, secrets, sheep: ents.filter(e => e.k === 'schaf').length };
  }

  // ---------------- Zustand ----------------
  let G = null;
  function begin(floor, seed) {
    const n = (flags().laby_runs || 0) + 1; flags().laby_runs = n;
    const L = gen(floor, seed === undefined ? (floor * 7919 + n * 104729) >>> 0 : seed), theme = SLEEP[floor - 1];
    const doorAt = new Map(); for (const d of L.doors) doorAt.set(d.i, { ax: d.ax, open: 0, lock: !!d.lock, note: 0 });
    G = Object.assign(L, { mode: 'intro', floor, theme, doorAt, x: L.start.x, y: L.start.y, a: L.start.a, turnV: 0, bob: 0, bobP: 0, moving: false,
      t: 0, inv: 60, hurtT: 0, whip: 0, keys: 0, counted: 0, msg: null, fx: [], shots: [], seen: new Uint8Array(L.W * L.H), flow: null, flowT: 0,
      dash: 0, sel: 0, shake: 0, stepT: 0, big: false, gold: 0, bossDown: false, fade: 40 });
    if (!flags().laby_seen) { flags().laby_seen = 1; G.msg = { k: 'labyHelp', t: 520 }; }
    Audio8.play('traumlab', null, 0.6); Audio8.sfx('warp');
  }
  function open() { // vom Schlafspiegel aus
    decode();
    const n = unlocked(); if (n < 1) return false;
    G = { mode: 'menu', sel: Math.max(0, Math.min(n, 5) - 1 - (cleared(Math.min(n, 5)) ? 0 : 0)), t: 0, fade: 0 };
    for (let i = 1; i <= Math.min(n, 5); i++) if (!cleared(i)) { G.sel = i - 1; break; }
    Audio8.sfx('select'); Game.go('laby'); return true;
  }
  function leave() { // zurück in die Eingangshalle vor den Spiegel
    G = null; Audio8.play(W.songName(), null, 0.12); Audio8.sfx('warp');
    const p = W.player; if (p) { p.vx = 0; p.vy = 0; p.inv = Math.max(p.inv || 0, 40); }
  }

  // ---------------- Welt abfragen ----------------
  const cellAt = (x, y) => { if (x < 0 || y < 0 || x >= G.W || y >= G.H) return 1; return G.g[(y | 0) * G.W + (x | 0)]; };
  function passable(x, y) {
    if (x < 0 || y < 0 || x >= G.W || y >= G.H) return false;
    const i = (y | 0) * G.W + (x | 0), c = G.g[i];
    if (c === 0) return true;
    if (c === 3 || c === 4) { const d = G.doorAt.get(i); return !!d && d.open > 0.85; }
    return false;
  }
  const free = (x, y, r) => passable(x - r, y - r) && passable(x + r, y - r) && passable(x - r, y + r) && passable(x + r, y + r) && !solidEnt(x, y, r);
  function solidEnt(x, y, r) { for (const e of G.ents) if (e.solid && !e.dead && Math.abs(e.x - x) < r + 0.28 && Math.abs(e.y - y) < r + 0.28) return true; return false; }
  function moveBy(o, dx, dy, r) { // gleitet an Wänden entlang
    if (free(o.x + dx, o.y, r)) o.x += dx;
    if (free(o.x, o.y + dy, r)) o.y += dy;
  }
  function los(x0, y0, x1, y1) { // Sichtlinie durch das Gitter (Türen erst offen durchsichtig)
    const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.hypot(dx, dy) * 4);
    for (let i = 1; i < n; i++) { const x = x0 + dx * i / n, y = y0 + dy * i / n, c = cellAt(x, y); if (SOLID(c)) return false; if ((c === 3 || c === 4) && !passable(x, y)) return false; }
    return true;
  }
  function flowField() { // Abstand jeder Zelle zum Helden (Gegner laufen bergab); geschlossene Türen öffnen Gegner selbst
    const W2 = G.W, d = new Int16Array(W2 * G.H).fill(-1), s = (G.y | 0) * W2 + (G.x | 0), q = [s]; d[s] = 0;
    for (let i = 0; i < q.length; i++) { const c = q[i]; for (const n of [c - 1, c + 1, c - W2, c + W2]) { const v = G.g[n]; if (d[n] < 0 && (v === 0 || v === 3)) { d[n] = d[c] + 1; q.push(n); } } }
    G.flow = d;
  }

  // ---------------- Schaden, Ohnmacht, Ziel ----------------
  function hurt(dmg, fx, fy) {
    if (G.inv > 0 || G.mode !== 'play') return;
    G.inv = 64; G.hurtT = 22; G.shake = 6; Audio8.sfx('hurt'); if (Input.rumble) Input.rumble(0.5, 0.5, 180);
    if (fx !== undefined) { const dx = G.x - fx, dy = G.y - fy, l = Math.hypot(dx, dy) || 1; G.kb = { x: dx / l * 0.05, y: dy / l * 0.05, t: 10 }; }
    const p = W.player; if (Options.god) return;
    p.hp -= dmg; if (p.hp <= 0) { p.hp = 0; G.mode = 'faint'; G.t = 0; Audio8.sfx('die'); Audio8.play('over'); }
  }
  function say(k, t, args) { G.msg = { k, t: t || 180, args }; }
  function pop(x, y, s, c) { G.fx.push({ x, y, z: 0.55, vx: 0, vy: 0, vz: 0.006, life: 70, t: 0, s, c }); }
  function burst(x, y, z, n, cols, sp = 0.03) {
    if (View.lite) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random()); G.fx.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0.01 + Math.random() * 0.025, life: 26 + (i % 3) * 8, t: 0, c: cols[i % cols.length] }); }
  }
  function finishFloor() {
    const n = G.floor, first = !cleared(n);
    G.mode = 'clear'; G.t = 0; G.first = first; Audio8.play('fanfare'); Audio8.sfx('chime');
    if (first) {
      setF('laby_' + n); W.score += 150 * n; G.gold += 150 * n; Castle.applyHp(W.player); W.player.hp = W.player.maxHp;
      if (shards() >= 5) setF('laby_all');
    }
    if (G.counted >= G.sheep && G.sheep > 0 && !flags()['laby_sheep_' + n]) { setF('laby_sheep_' + n); G.sheepPrize = true; W.player.hearts = Math.min(99, (W.player.hearts || 0) + 10); }
  }

  // ---------------- Eingabe und Spiel ----------------
  function input(P, I) {
    if (!G) return true;
    G.t++;
    if (G.mode === 'menu') return menuInput(P);
    decode();
    if (G.fade > 0) G.fade--;
    if (G.msg && --G.msg.t <= 0) G.msg = null;
    tickFx();
    if (G.mode === 'intro') { if (G.t > 30 || P.jump || P.attack) { G.mode = 'play'; G.t = 0; } return false; }
    if (G.mode === 'pause') {
      if (P.up || P.down) { G.sel = 1 - G.sel; Audio8.sfx('select'); }
      if (P.start) { G.mode = 'play'; Audio8.sfx('pause'); }
      else if (P.jump || P.attack) { if (G.sel === 1) { leave(); return true; } G.mode = 'play'; Audio8.sfx('select'); }
      return false;
    }
    if (G.mode === 'faint') { if (G.t > 150 && (P.jump || P.attack || P.start) || G.t > 420) { const p = W.player; p.hp = Math.max(1, Math.ceil(p.maxHp / 2)); leave(); W.popup && W.popup(p.cx, p.y - 10, tr('labyFaint'), '#c8dcfc'); return true; } return false; }
    if (G.mode === 'clear') { if (G.t > 120 && (P.jump || P.attack || P.start) || G.t > 600) { leave(); return true; } return false; }
    if (P.start) { G.mode = 'pause'; G.sel = 0; Audio8.sfx('pause'); return false; }
    if (P.map) { G.big = !G.big; Audio8.sfx('page'); }
    // Bewegung
    const strafe = I.dash, ca = Math.cos(G.a), sa = Math.sin(G.a);
    const tgt = strafe ? 0 : (I.left ? -1 : 0) + (I.right ? 1 : 0);
    G.turnV += (tgt * 0.052 - G.turnV) * (tgt ? 0.28 : 0.5); G.a += G.turnV;
    let mx = 0, my = 0, sp = 0;
    if (I.up) sp = 0.052; else if (I.down) sp = -0.036;
    mx += ca * sp; my += sa * sp;
    if (strafe && (I.left || I.right)) { const s = I.left ? -0.04 : 0.04; mx += -sa * s; my += ca * s; }
    if (G.dash > 0) { G.dash--; mx = -ca * 0.085; my = -sa * 0.085; }
    else if (P.jump) { G.dash = 11; G.inv = Math.max(G.inv, 14); Audio8.sfx('whoosh'); }
    if (G.kb && G.kb.t-- > 0) { mx += G.kb.x; my += G.kb.y; } else G.kb = null;
    if (mx || my) moveBy(G, mx, my, RAD);
    G.moving = !!(mx || my);
    if (G.moving && !G.dash) { G.bobP += 0.17; if (++G.stepT % 20 === 0) Audio8.sfx(G.theme === 'garten' ? 'step_soft' : G.theme === 'bau' ? 'step_wood' : G.theme === 'brunnen' ? 'stepWet' : 'step'); }
    G.bob = Math.sin(G.bobP) * (G.moving ? 2.2 : 0) * (View.lite ? 0.6 : 1);
    if (G.inv > 0) G.inv--; if (G.hurtT > 0) G.hurtT--; if (G.shake > 0) G.shake *= 0.85;
    // Türen
    for (const [i, d] of G.doorAt) {
      const cx = (i % G.W) + 0.5, cy = ((i / G.W) | 0) + 0.5, near = Math.hypot(G.x - cx, G.y - cy);
      if (d.lock && G.g[i] === 4) {
        if (near < 1.35) {
          if (G.keys > 0) { G.keys--; G.g[i] = 3; d.lock = false; Audio8.sfx('chain'); Audio8.sfx('latch'); say('labyUnlock', 120); burst(cx, cy, 0.5, 14, ['#f8d048', '#fffbe0', '#c0c0d0']); }
          else if (!d.note) { d.note = 1; say('labyLocked', 170); Audio8.sfx('klack2'); }
        } else if (near > 2.4) d.note = 0;
        continue;
      }
      const want = near < 1.7 || G.ents.some(e => e.k === 'foe' && !e.dead && Math.hypot(e.x - cx, e.y - cy) < 1.2) ? 1 : d.open;
      if (want > d.open) { if (d.open === 0) Audio8.sfx('door'); d.open = Math.min(1, d.open + 0.05); }
    }
    // Peitsche
    if (G.whip > 0) { G.whip++; if (G.whip === 7) whipHit(); if (G.whip > 20) G.whip = 0; }
    else if (P.attack) { G.whip = 1; Audio8.sfx('whip'); }
    // Gegner, Dinge, Geschosse
    if (--G.flowT <= 0) { flowField(); G.flowT = 10; }
    for (const e of G.ents) if (!e.dead) tickEnt(e);
    G.ents = G.ents.filter(e => !e.dead || e.k === 'bett');
    tickShots();
    const cx = G.x | 0, cy = G.y | 0; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (x >= 0 && y >= 0 && x < G.W && y < G.H) G.seen[y * G.W + x] = 1;
    return false;
  }
  function menuInput(P) {
    const n = Math.min(5, unlocked());
    if (P.up) { G.sel = (G.sel + n) % (n + 1); Audio8.sfx('select'); }
    if (P.down) { G.sel = (G.sel + 1) % (n + 1); Audio8.sfx('select'); }
    if (P.start || ((P.jump || P.attack) && G.sel === n)) { G = null; Audio8.sfx('select'); return true; }
    if ((P.jump || P.attack) && G.t > 8) { begin(G.sel + 1); }
    return false;
  }
  function whipHit() {
    const ca = Math.cos(G.a), sa = Math.sin(G.a); let any = false;
    for (const e of G.ents) {
      if (e.dead || (e.k !== 'foe' && e.k !== 'schaf')) continue;
      const dx = e.x - G.x, dy = e.y - G.y, d = Math.hypot(dx, dy); if (d > WHIP_R + (e.kind === 'riese' ? 0.4 : 0.15)) continue;
      const ang = Math.abs(Math.atan2(dx * sa - dy * ca, dx * ca + dy * sa)); if (ang > 0.42 + 0.25 / Math.max(0.6, d) || !los(G.x, G.y, e.x, e.y)) continue;
      any = true;
      if (e.k === 'schaf') { say('labySheepWhip', 150); Audio8.sfx('squeak'); e.hop = 24; e.flee = 60; continue; }
      if (e.hurtT > 0) continue;
      e.hp--; e.hurtT = e.kind === 'riese' ? 14 : 26; e.flash = 8; e.kx = dx / (d || 1) * 0.06; e.ky = dy / (d || 1) * 0.06; Audio8.sfx(e.kind === 'riese' ? 'bossHit' : 'hit');
      burst(e.x, e.y, 0.45, 6, ['#fcfcfc', TH[G.theme].glow]);
      if (e.hp <= 0) kill(e);
    }
    // rissige Wand vor dem Helden?
    for (let s = 0.3; s <= WHIP_R; s += 0.1) {
      const x = G.x + ca * s, y = G.y + sa * s, c = cellAt(x, y);
      if (c === 5) { const i = (y | 0) * G.W + (x | 0); G.g[i] = 0; Audio8.sfx('crumble'); Audio8.sfx('stone'); burst((x | 0) + 0.5, (y | 0) + 0.5, 0.5, 22, ['#8c8c9c', '#5c5c6c', '#c8c8d0'], 0.05); say('labySecret', 140); G.shake = 4; any = true; break; }
      if (SOLID(c) || ((c === 3 || c === 4) && !passable(x, y))) break;
    }
    if (any && Input.rumble) Input.rumble(0.25, 0.3, 90);
  }
  function kill(e) {
    e.dead = true; Audio8.sfx(e.kind === 'riese' ? 'explode' : 'kill'); burst(e.x, e.y, 0.4, e.kind === 'riese' ? 40 : 16, ['#fcfcfc', TH[G.theme].glow, '#fce0a8'], e.kind === 'riese' ? 0.06 : 0.035);
    if (Castle.gainExp) Castle.gainExp(e.kind === 'riese' ? 120 : 6 + G.floor * 2);
    if (e.kind === 'riese') { G.bossDown = true; say('labyBossDown', 220); Audio8.sfx('fanfare'); G.shake = 10; return; }
    const r = Math.random(); if (r < 0.25) G.ents.push({ k: 'gold', x: e.x, y: e.y, z: 0, t: 0, dead: false, n: 10 + G.floor * 4 }); else if (r < 0.34) G.ents.push({ k: 'milch', x: e.x, y: e.y, z: 0, t: 0, dead: false });
  }
  function tickEnt(e) {
    e.t++;
    const dx = G.x - e.x, dy = G.y - e.y, d = Math.hypot(dx, dy);
    if (e.k === 'foe') return tickFoe(e, dx, dy, d);
    if (e.k === 'schaf') {
      if (e.hop > 0) e.hop--; else if (Math.random() < 0.012) e.hop = 24;
      if (e.flee > 0) { e.flee--; moveBy(e, -dx / (d || 1) * 0.03, -dy / (d || 1) * 0.03, 0.2); }
      else if (e.t % 90 < 30) { const a = (e.t / 90 | 0) * 2.1 + e.x; moveBy(e, Math.cos(a) * 0.008, Math.sin(a) * 0.008, 0.2); }
      if (d < 0.75 && !e.flee) { // gezählt!
        e.dead = true; G.counted++; Audio8.sfx('ding'); Audio8.sfx('bell');
        pop(e.x, e.y, String(G.counted) + '!', '#fcfcfc'); burst(e.x, e.y, 0.35, 14, ['#fcfcfc', '#fce0f0', TH[G.theme].glow]);
        say(G.counted >= G.sheep ? 'labySheepAll' : 'labySheep', 160, [G.counted, G.sheep]);
        const p = W.player; p.hp = Math.min(p.maxHp, p.hp + 2);
      }
      return;
    }
    if (d > 0.62) return;
    const p = W.player;
    if (e.k === 'gold') { e.dead = true; W.score += e.n; G.gold += e.n; Audio8.sfx('money'); pop(e.x, e.y, '+' + e.n, '#fce070'); }
    else if (e.k === 'milch') { e.dead = true; p.hp = Math.min(p.maxHp, p.hp + 8); Audio8.sfx('glug'); say('labyMilk', 120); pop(e.x, e.y, '+8 HP', '#58f898'); }
    else if (e.k === 'key') { e.dead = true; G.keys++; Audio8.sfx('item'); say('labyKey', 170); burst(e.x, e.y, 0.5, 12, ['#d8dce8', '#84c8fc']); }
    else if (e.k === 'bett') {
      if (G.ents.some(f => f.kind === 'riese' && !f.dead)) { if (!e.note) { e.note = 1; say('labyBossBed', 200); Audio8.sfx('watch'); } return; }
      finishFloor();
    }
  }
  function tickFoe(e, dx, dy, d) {
    const E = ENEMY[e.kind];
    if (e.flash > 0) e.flash--;
    if (e.hurtT > 0) { e.hurtT--; moveBy(e, e.kx, e.ky, 0.22); e.kx *= 0.85; e.ky *= 0.85; return; }
    const sees = d < 8 && (e.st === 'chase' ? d < 11 : true) && los(e.x, e.y, G.x, G.y);
    if (e.st === 'idle') { if (sees) { e.st = 'chase'; if (e.kind === 'wecker' || e.kind === 'riese') Audio8.sfx('tick'); } else { const a = e.wob + e.t * 0.01; moveBy(e, Math.cos(a) * 0.004, Math.sin(a) * 0.004, 0.22); return; } }
    if (e.cd > 0) e.cd--;
    // Wecker: bleibt stehen und klingelt Schallringe
    if ((e.kind === 'wecker' || e.kind === 'riese') && sees && d < (e.kind === 'riese' ? 9 : 7) && e.cd <= 0 && !e.ring) { e.ring = 40; Audio8.sfx('bell'); }
    if (e.ring > 0) {
      if (--e.ring === 0) {
        const n = e.kind === 'riese' ? (e.hp < ENEMY.riese.hp / 2 ? 5 : 3) : 1, base = Math.atan2(dy, dx);
        for (let k = 0; k < n; k++) { const a = base + (k - (n - 1) / 2) * 0.32; G.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 0.055, vy: Math.sin(a) * 0.055, t: 0, big: e.kind === 'riese' }); }
        Audio8.sfx('zap'); e.cd = e.kind === 'riese' ? 100 : 150;
      }
      return;
    }
    // Kissen: stößt im Sturzflug vor
    let sp = E.sp;
    if (e.kind === 'kissen') { if (e.swoop > 0) { e.swoop--; sp = 0.075; } else if (sees && d < 3.2 && e.cd <= 0) { e.swoop = 22; e.cd = 70; Audio8.sfx('flap'); } }
    let tx = G.x, ty = G.y;
    if (!(sees && d < 2.2) && G.flow) { // dem Abstandsfeld folgen
      const i = (e.y | 0) * G.W + (e.x | 0), cur = G.flow[i];
      let best = i, bd = cur < 0 ? 9999 : cur;
      for (const n of [i - 1, i + 1, i - G.W, i + G.W]) { const v = G.flow[n]; if (v >= 0 && v < bd) { bd = v; best = n; } }
      if (best !== i) { tx = (best % G.W) + 0.5; ty = ((best / G.W) | 0) + 0.5; }
      else if (cur < 0) return;
    }
    const ex = tx - e.x, ey = ty - e.y, l = Math.hypot(ex, ey) || 1;
    if (d > 0.42) moveBy(e, ex / l * sp, ey / l * sp, e.kind === 'riese' ? 0.3 : 0.22);
    for (const f of G.ents) { if (f === e || f.k !== 'foe' || f.dead) continue; const qx = e.x - f.x, qy = e.y - f.y, q = Math.hypot(qx, qy); if (q < 0.45 && q > 0.001) moveBy(e, qx / q * 0.01, qy / q * 0.01, 0.22); }
    if (d < (e.kind === 'riese' ? 0.95 : 0.55)) hurt(E.dmg, e.x, e.y);
  }
  function tickShots() {
    for (const s of G.shots) {
      s.t++; s.x += s.vx; s.y += s.vy;
      if (SOLID(cellAt(s.x, s.y)) || !passable(s.x, s.y) || s.t > 200) { s.dead = true; continue; }
      if (Math.hypot(s.x - G.x, s.y - G.y) < (s.big ? 0.42 : 0.32)) { s.dead = true; hurt(s.big ? 3 : 2, s.x, s.y); }
    }
    G.shots = G.shots.filter(s => !s.dead);
  }
  function tickFx() { for (const f of G.fx) { f.t++; f.x += f.vx; f.y += f.vy; f.z += f.vz; if (!f.s) f.vz -= 0.0016; } G.fx = G.fx.filter(f => f.t < f.life && f.z > -0.05); }

  // ---------------- Zeichnen: Strahlen, Boden, Figuren ----------------
  let cv = null, cx2 = null, img = null, buf = null, zbuf = null, bw = 0;
  function ensureBuf(w) {
    if (bw === w && cv) return;
    bw = w; cv = document.createElement('canvas'); cv.width = w; cv.height = H; cx2 = cv.getContext('2d');
    img = cx2.createImageData(w, H); buf = new Uint32Array(img.data.buffer); zbuf = new Float32Array(w);
  }
  const lightAt = (d) => { const k = 1.18 - d * 0.112; return k < 0.07 ? 0.07 : k > 1 ? 1 : k; };
  function render(ctx) {
    const w = View.w; ensureBuf(w);
    const T = TH[G.theme], fogR = T.fog[0], fogG = T.fog[1], fogB = T.fog[2];
    const px = G.x, py = G.y, dx = Math.cos(G.a), dy = Math.sin(G.a);
    const proj = Math.max(H * 0.85, (w / 2) / 1.15), pl = (w / 2) / proj, plx = -dy * pl, ply = dx * pl;
    const shY = G.shake > 0.3 ? Math.round((Math.random() - 0.5) * G.shake) : 0, hz = Math.round(H / 2 + G.bob + shY);
    const step = View.lite ? 2 : 1;
    // Himmel (scrollt mit der Blickrichtung)
    const sk = sky(G.theme), off = Math.round(((G.a * SKY_PX) % SKYW + SKYW) % SKYW), sy = hz - SKYH + 6;
    ctx.drawImage(sk, -off, sy); ctx.drawImage(sk, SKYW - off, sy); if (SKYW * 2 - off < w) ctx.drawImage(sk, SKYW * 2 - off, sy);
    if (sy > 0) { ctx.fillStyle = T.sky[0]; ctx.fillRect(0, 0, w, sy); }
    buf.fill(0, 0, w * Math.max(0, Math.min(H, hz + 1)));
    // Boden
    const ft = spr(G.theme + '_f');
    const r0x = dx - plx, r0y = dy - ply, r1x = dx + plx, r1y = dy + ply;
    if (ft) {
      const fp = ft.px;
      for (let y = Math.max(hz + 1, 0); y < H; y++) {
        const rowD = (EYE * proj) / (y - hz), k = lightAt(rowD), kf = 1 - k, ar = fogR * kf, ag = fogG * kf, ab = fogB * kf;
        const sx = rowD * (r1x - r0x) / w * step, sy2 = rowD * (r1y - r0y) / w * step;
        let fx = px + rowD * r0x, fy = py + rowD * r0y, o = y * w;
        for (let x = 0; x < w; x += step) {
          const c = fp[(((fy * 64) | 0) & 63) * 64 + (((fx * 64) | 0) & 63)];
          const v = 0xff000000 | (((((c >> 16) & 255) * k + ab) | 0) << 16) | (((((c >> 8) & 255) * k + ag) | 0) << 8) | ((((c & 255) * k + ar) | 0));
          buf[o + x] = v; if (step === 2 && x + 1 < w) buf[o + x + 1] = v;
          fx += sx; fy += sy2;
        }
      }
    }
    // Wände
    const tw0 = spr(G.theme + '_w0'), tw1 = spr(G.theme + '_w1'), tw2 = spr(G.theme + '_w2'), td = spr(G.theme + '_d'), tk = spr(G.theme + '_k');
    const Wd = G.W, gr = G.g, seen = G.seen;
    for (let x = 0; x < w; x += step) {
      const cam = 2 * x / w - 1, rdx = dx + plx * cam, rdy = dy + ply * cam;
      let mx = px | 0, my = py | 0;
      const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx), ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy);
      const sx = rdx < 0 ? -1 : 1, sy3 = rdy < 0 ? -1 : 1;
      let sdx = rdx < 0 ? (px - mx) * ddx : (mx + 1 - px) * ddx, sdy = rdy < 0 ? (py - my) * ddy : (my + 1 - py) * ddy;
      let side = 0, dist = 30, u = 0, tex = null;
      for (let n = 0; n < 80; n++) {
        if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy3; side = 1; }
        if (mx < 0 || my < 0 || mx >= Wd || my >= G.H) break;
        const i = my * Wd + mx, c = gr[i]; seen[i] = 1;
        if (c === 0) continue;
        if (c === 3 || c === 4) {
          const dd = G.doorAt.get(i); if (!dd) continue;
          const tIn = side === 0 ? sdx - ddx : sdy - ddy, tOut = Math.min(sdx, sdy);
          let t, uu;
          if (dd.ax === 0) { if (rdx === 0) continue; t = (mx + 0.5 - px) / rdx; uu = py + t * rdy - my; }
          else { if (rdy === 0) continue; t = (my + 0.5 - py) / rdy; uu = px + t * rdx - mx; }
          if (t < tIn - 1e-6 || t > tOut + 1e-6 || uu < dd.open) continue;
          dist = t; u = uu - dd.open; side = dd.ax; tex = c === 4 ? tk : td; break;
        }
        dist = side === 0 ? sdx - ddx : sdy - ddy;
        let wx = side === 0 ? py + dist * rdy : px + dist * rdx; wx -= Math.floor(wx);
        if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) wx = 1 - wx;
        u = wx; tex = c === 2 ? tw1 : c === 5 ? tw2 : tw0; break;
      }
      zbuf[x] = dist; if (step === 2 && x + 1 < w) zbuf[x + 1] = dist;
      if (!tex) continue;
      const lh = proj / dist, top = hz - lh * (1 - EYE), y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(H, Math.ceil(top + lh));
      const k = lightAt(dist) * (side ? 0.8 : 1), kf = 1 - lightAt(dist), ar = fogR * kf, ag = fogG * kf, ab = fogB * kf;
      const tp = tex.px, tx = Math.min(63, (u * 64) | 0), stp = 64 / lh; let ty = (y0 - top) * stp;
      for (let y = y0, o = y0 * w + x; y < y1; y++, o += w) {
        const c = tp[((ty | 0) & 63) * 64 + tx]; ty += stp;
        const v = 0xff000000 | (((((c >> 16) & 255) * k + ab) | 0) << 16) | (((((c >> 8) & 255) * k + ag) | 0) << 8) | ((((c & 255) * k + ar) | 0));
        buf[o] = v; if (step === 2 && x + 1 < w) buf[o + 1] = v;
      }
    }
    // Figuren (fern → nah)
    const invDet = 1 / (plx * dy - dx * ply), list = [];
    for (const e of G.ents) {
      if (e.dead && e.k !== 'bett') continue;
      const rx = e.x - px, ry = e.y - py, tY = invDet * (-ply * rx + plx * ry);
      if (tY < 0.15 || tY > 16) continue;
      list.push({ e, tX: invDet * (dy * rx - dx * ry), tY });
    }
    list.sort((a, b) => b.tY - a.tY);
    for (const s of list) drawBill(s.e, s.tX, s.tY, w, hz, proj, step, fogR, fogG, fogB);
    cx2.putImageData(img, 0, 0); ctx.drawImage(cv, 0, 0);
    // Nebelband am Horizont, Funken und Schallringe (mit Tiefentest am Mittelpunkt)
    const fg = ctx.createLinearGradient(0, hz - 34, 0, hz + 22); const fc = 'rgba(' + fogR * 2 + ',' + fogG * 2 + ',' + fogB * 2 + ',';
    fg.addColorStop(0, fc + '0)'); fg.addColorStop(0.6, fc + '0.42)'); fg.addColorStop(1, fc + '0)'); ctx.fillStyle = fg; ctx.fillRect(0, hz - 34, w, 56);
    const proj3 = (x, y, z) => { const rx = x - px, ry = y - py, tY = invDet * (-ply * rx + plx * ry); if (tY < 0.12) return null; const sxp = (w / 2) * (1 + invDet * (dy * rx - dx * ry) / tY); return { x: sxp, y: hz + (EYE - z) * proj / tY, s: proj / tY, d: tY }; };
    for (const f of G.fx) {
      const q = proj3(f.x, f.y, f.z); if (!q || q.x < 0 || q.x >= w || q.d > zbuf[q.x | 0] + 0.05) continue;
      if (f.s) { ctx.globalAlpha = Math.min(1, (f.life - f.t) / 20); Font.draw(ctx, f.s, q.x, q.y - 4, f.c, { align: 'center', shadow: '#000' }); ctx.globalAlpha = 1; continue; }
      const sz = Math.max(1, Math.min(4, q.s * 0.02)); ctx.fillStyle = f.c; ctx.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz);
    }
    ctx.save(); ctx.lineWidth = 1.5;
    for (const s of G.shots) {
      const q = proj3(s.x, s.y, 0.42); if (!q || q.x < -40 || q.x >= w + 40 || (q.x >= 0 && q.x < w && q.d > zbuf[q.x | 0] + 0.05)) continue;
      for (let k = 0; k < 3; k++) { const r = q.s * (s.big ? 0.2 : 0.12) * (1 + k * 0.35 + (s.t % 8) * 0.03); ctx.strokeStyle = k ? 'rgba(252,232,144,' + (0.7 - k * 0.2) + ')' : '#fffbe0'; ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.restore();
    return hz;
  }
  function frameOf(e) {
    if (e.k === 'foe') {
      if (e.kind === 'wandler') return e.hurtT > 0 ? 'wandler2' : 'wandler' + ((e.t / 22 | 0) % 2);
      if (e.kind === 'kissen') return 'kissen' + ((e.t / 9 | 0) % 2);
      return 'wecker' + (e.ring > 0 || e.hurtT > 0 ? 1 : 0);
    }
    if (e.k === 'schaf') return e.hop > 0 ? 'schaf1' : 'schaf0';
    return e.k;
  }
  function drawBill(e, tX, tY, w, hz, proj, step, fogR, fogG, fogB) {
    const s = spr(frameOf(e)); if (!s) return;
    const sc = e.k === 'foe' ? ENEMY[e.kind].sc : e.k === 'bett' ? 1.15 : e.k === 'uhr' ? 1.25 : 1;
    let z = e.k === 'foe' ? ENEMY[e.kind].z : 0;
    if (e.k === 'foe' && e.kind === 'kissen') z += Math.sin(e.t * 0.09) * 0.05;
    if (e.k === 'key' || e.k === 'splitter') z = 0.12 + Math.sin(e.t * 0.07) * 0.04;
    if (e.k === 'schaf' && e.hop > 0) z = Math.sin(e.hop / 24 * Math.PI) * 0.22;
    const ww = s.w / s.s / 64 * sc, wh = s.h / s.s / 64 * sc;
    const sxc = (w / 2) * (1 + tX / tY), sw = ww * proj / tY, sh = wh * proj / tY;
    const bottom = hz + (EYE - z) * proj / tY, top = bottom - sh;
    const x0 = Math.max(0, Math.ceil(sxc - sw / 2)), x1 = Math.min(w, Math.ceil(sxc + sw / 2));
    if (x1 <= x0) return;
    const y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(H, Math.ceil(bottom));
    let k = lightAt(tY), kf = 1 - k, ar = fogR * kf, ag = fogG * kf, ab = fogB * kf;
    if (e.flash > 0 && e.flash % 4 < 2) { k = 0.5; ar = ag = ab = 127; }
    const tp = s.px, tw = s.w, th = s.h, ustep = tw / sw, vstep = th / sh, flip = e.k === 'foe' && e.kind === 'wandler' && (e.t / 44 | 0) % 2 === 1;
    for (let x = x0; x < x1; x += step) {
      if (tY >= zbuf[x]) continue;
      let u = ((x - (sxc - sw / 2)) * ustep) | 0; if (u < 0 || u >= tw) continue; if (flip) u = tw - 1 - u;
      let v = (y0 - top) * vstep;
      for (let y = y0, o = y0 * w + x; y < y1; y++, o += w, v += vstep) {
        const c = tp[(v | 0) * tw + u]; if ((c >>> 24) < 128) continue;
        const val = 0xff000000 | (((((c >> 16) & 255) * k + ab) | 0) << 16) | (((((c >> 8) & 255) * k + ag) | 0) << 8) | ((((c & 255) * k + ar) | 0));
        buf[o] = val; if (step === 2 && x + 1 < w) buf[o + 1] = val;
      }
    }
  }

  // ---------------- Hand, Peitsche, Anzeige ----------------
  function drawHand(ctx, w, hz) { // Hand mit Peitschengriff (Blender, doppelt fein gespeichert, hier 1:1 = 192×144 unten rechts)
    const hit = G.whip > 3 && G.whip < 14, M0 = MAP[hit ? 'hand1' : 'hand0']; if (!M0) return;
    const bx = Math.round(Math.cos(G.bobP * 0.5) * (G.moving ? 4 : 0)), by = Math.round(Math.abs(Math.sin(G.bobP * 0.5)) * (G.moving ? 4 : 0));
    const fw = M0[2], fh = M0[3], hx = w - fw + 4 + bx + (hit ? -10 : 0), hy = H - fh + 14 + by + (G.dash > 0 ? 10 : 0);
    // Peitschenhieb: Lederglieder vom Griffende zur Bildmitte, rollen aus und ziehen sich zurück
    if (G.whip > 3 && G.whip < 18) {
      const k = G.whip < 9 ? (G.whip - 3) / 6 : 1 - (G.whip - 9) / 9, tipX = w / 2 + 6, tipY = hz + 6, gx = hx + fw * 0.13, gy = hy + fh * 0.2;
      const n = 18, pts = [];
      for (let i = 0; i <= n; i++) { const t = (i / n) * k, x = gx + (tipX - gx) * t, y = gy + (tipY - gy) * t - Math.sin(t * Math.PI) * 30 * (1 - k * 0.6) + Math.sin(t * 9 + G.whip) * 2 * (1 - k); pts.push([x, y]); }
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) { const [x, y] = pts[i], [x2, y2] = pts[i + 1], th = Math.max(1, 5 - i * 0.24); ctx.strokeStyle = i % 2 ? '#5c3820' : '#8c5c34'; ctx.lineWidth = th; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke(); }
      if (G.whip >= 7 && G.whip <= 10) { const [x, y] = pts[n]; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(FX.disc(16, [252, 236, 180], [1, 0.6, 0.2, 0.04]), x - 12, y - 12, 24, 24); ctx.fillStyle = '#fffbe0'; ctx.fillRect(x - 1, y - 1, 3, 3); }
      ctx.restore();
    }
    if (IMG.complete && IMG.naturalWidth) ctx.drawImage(IMG, M0[0], M0[1], fw, fh, hx, hy, fw, fh);
  }
  function drawMap(ctx, w, big) {
    const cs = big ? Math.max(4, Math.min(9, Math.floor(180 / G.H))) : 3, mw = G.W * cs, mh = G.H * cs;
    const ox = big ? Math.round((w - mw) / 2) : w - mw - 6, oy = big ? Math.round((H - mh) / 2) : 6;
    ctx.fillStyle = big ? 'rgba(4,4,12,0.86)' : 'rgba(4,4,12,0.55)'; ctx.fillRect(ox - 3, oy - 3, mw + 6, mh + 6);
    const T = TH[G.theme];
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      const i = y * G.W + x; if (!G.seen[i]) continue; const c = G.g[i];
      ctx.fillStyle = c === 0 ? 'rgba(200,210,240,0.55)' : c === 3 ? '#c8a050' : c === 4 ? '#f8d048' : 'rgba(60,64,96,0.9)';
      if (c === 0 || c === 3 || c === 4) ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs); else { ctx.fillStyle = T.glow; ctx.globalAlpha = 0.35; ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs); ctx.globalAlpha = 1; }
    }
    for (const e of G.ents) {
      if (e.dead || !G.seen[(e.y | 0) * G.W + (e.x | 0)]) continue;
      const c = e.k === 'bett' ? '#f888c8' : e.k === 'key' ? '#fcfcfc' : e.k === 'schaf' ? '#e8f0fc' : e.k === 'foe' && big ? '#f85858' : null;
      if (c) { ctx.fillStyle = c; const r = Math.max(1, cs - 1); ctx.fillRect(Math.round(ox + e.x * cs - r / 2), Math.round(oy + e.y * cs - r / 2), r, r); }
    }
    const hx = ox + G.x * cs, hy = oy + G.y * cs, a = G.a, r = Math.max(3, cs * 0.9);
    ctx.fillStyle = '#fce070'; ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); ctx.lineTo(hx + Math.cos(a + 2.4) * r * 0.7, hy + Math.sin(a + 2.4) * r * 0.7); ctx.lineTo(hx + Math.cos(a - 2.4) * r * 0.7, hy + Math.sin(a - 2.4) * r * 0.7); ctx.fill();
    if (big) Font.draw(ctx, tr('labyFloorN', G.floor) + ' · ' + tr('labyName_' + G.theme), w / 2, oy - 14, T.glow, { align: 'center', shadow: '#000' });
  }
  function drawHud(ctx, w) {
    const p = W.player, T = TH[G.theme];
    ctx.fillStyle = 'rgba(4,4,12,0.55)'; ctx.fillRect(4, 4, 92, 34);
    Font.draw(ctx, 'HP', 8, 8, '#fcfcfc', { shadow: '#000' });
    const bw2 = 64, f = clampN(p.hp / p.maxHp, 0, 1); ctx.fillStyle = '#2c0c14'; ctx.fillRect(26, 9, bw2, 6); ctx.fillStyle = f > 0.3 ? '#f83c58' : (G.t >> 3) % 2 ? '#f83c58' : '#fc9cac'; ctx.fillRect(26, 9, Math.round(bw2 * f), 6);
    Font.draw(ctx, '♦' + W.score, 8, 19, '#fce070', { shadow: '#000' });
    Font.draw(ctx, tr('labySheepHud', G.counted, G.sheep), 8, 29, '#e8f0fc', { shadow: '#000' });
    if (G.keys > 0) { const M0 = MAP.key; if (M0 && IMG.complete) ctx.drawImage(IMG, M0[0], M0[1], M0[2], M0[3], 70, 18, M0[2] / 2.4, M0[3] / 2.4); Font.draw(ctx, '×' + G.keys, 80, 22, '#fcfcfc', { shadow: '#000' }); }
    drawMap(ctx, w, false);
  }
  function msgBox(ctx, w, text) {
    const lines = Duell.wrap(text, Math.min(w - 44, 320)), h = lines.length * 10 + 10, bwid = Math.min(w - 24, 340), x = Math.round((w - bwid) / 2), y = H - 20 - h;
    ctx.fillStyle = 'rgba(6,4,16,0.88)'; ctx.fillRect(x, y, bwid, h); ctx.fillStyle = TH[G.theme] ? TH[G.theme].glow : '#84acfc'; ctx.fillRect(x, y, bwid, 1); ctx.fillRect(x, y + h - 1, bwid, 1);
    lines.forEach((l, i) => Font.draw(ctx, l, w / 2, y + 5 + i * 10, '#fcfcfc', { align: 'center', shadow: '#000' }));
  }
  function drawMenu(ctx, w, t) { // Auswahl der Ebene vor dem Spiegel: Traumwirbel
    ctx.fillStyle = '#04030c'; ctx.fillRect(0, 0, w, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const a = t * 0.01 + i * 1.256, r = 70 + Math.sin(t * 0.02 + i) * 20, x = w / 2 + Math.cos(a) * r * 1.4, y = 120 + Math.sin(a) * r * 0.7; ctx.globalAlpha = 0.5; ctx.drawImage(FX.disc(16, hexRGB(Traum.COL[SLEEP[i]]), [0.7, 0.35, 0.12, 0.02]), x - 70, y - 70, 140, 140); }
    ctx.restore(); ctx.globalAlpha = 1;
    Game.big(ctx, tr('labyTitle'), w / 2, 26, Font.width(tr('labyTitle')) * 2 > w - 20 ? 1 : 2, '#c8dcfc', null, '#000');
    Font.draw(ctx, tr('labyShards', shards()), w / 2, 48, '#a8b8e8', { align: 'center', shadow: '#000' });
    const n = Math.min(5, unlocked());
    for (let i = 0; i <= n; i++) {
      const y = 70 + i * 20, sel = G.sel === i, back = i === n, id = SLEEP[i];
      const s = back ? tr('labyBack') : tr('labyFloorN', i + 1) + '  ' + tr('labyName_' + id) + (cleared(i + 1) ? '  ✓' : '') + (flags()['laby_sheep_' + (i + 1)] ? ' ♥' : '');
      if (sel) { ctx.fillStyle = 'rgba(200,220,252,0.14)'; ctx.fillRect(w / 2 - 150, y - 4, 300, 16); }
      Font.draw(ctx, (sel ? '▶ ' : '  ') + s, w / 2, y, back ? '#a8a8b8' : sel ? '#fcfcfc' : Traum.COL[id], { align: 'center', shadow: '#000' });
    }
    if (n < 5) Font.draw(ctx, tr('labyMore'), w / 2, 78 + (n + 1) * 20, '#6c7894', { align: 'center', shadow: '#000' });
  }
  const hexRGB = (h) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  function draw(ctx, t) {
    if (!G) return;
    const w = View.w;
    if (G.mode === 'menu') { drawMenu(ctx, w, G.t); return; }
    if (!decode()) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, H); Font.draw(ctx, '…', w / 2, 116, '#84acfc', { align: 'center' }); return; }
    const hz = render(ctx);
    if (G.mode !== 'faint') drawHand(ctx, w, hz);
    // Vignette, Treffer, Traumglanz
    const vg = ctx.createRadialGradient(w / 2, H / 2, H * 0.35, w / 2, H / 2, w * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,8,0.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, H);
    if (G.hurtT > 0) { ctx.fillStyle = 'rgba(220,20,40,' + (G.hurtT / 22 * 0.35).toFixed(2) + ')'; ctx.fillRect(0, 0, w, H); }
    if (G.mode !== 'clear' && G.mode !== 'faint') drawHud(ctx, w);
    if (G.big && G.mode === 'play') drawMap(ctx, w, true);
    if (G.msg && G.mode === 'play') msgBox(ctx, w, tr(G.msg.k, ...(G.msg.args || [])));
    if (G.mode === 'intro' || (G.mode === 'play' && G.t < 160)) { // Name der Ebene
      const k = G.mode === 'intro' ? 1 : clampN((160 - G.t) / 40, 0, 1); ctx.globalAlpha = k;
      Game.big(ctx, tr('labyName_' + G.theme), w / 2, 64, Font.width(tr('labyName_' + G.theme)) * 2 > w - 20 ? 1 : 2, TH[G.theme].glow, null, '#000');
      Font.draw(ctx, tr('labyFloorN', G.floor) + ' · ' + tr('dream' + G.floor), w / 2, 86, '#e8ecfc', { align: 'center', shadow: '#000' }); ctx.globalAlpha = 1;
    }
    if (G.fade > 0) { ctx.fillStyle = 'rgba(230,236,252,' + (G.fade / 40).toFixed(2) + ')'; ctx.fillRect(0, 0, w, H); }
    if (G.mode === 'pause') {
      ctx.fillStyle = 'rgba(0,0,8,0.7)'; ctx.fillRect(0, 0, w, H); Game.big(ctx, tr('labyTitle'), w / 2, 70, 1, '#c8dcfc', null, '#000');
      [tr('labyGoOn'), tr('labyWake')].forEach((s, i) => Font.draw(ctx, (G.sel === i ? '▶ ' : '  ') + s, w / 2, 104 + i * 16, G.sel === i ? '#fcfcfc' : '#8c94b0', { align: 'center', shadow: '#000' }));
      Font.draw(ctx, tr('labyWakeNote'), w / 2, 146, '#6c7894', { align: 'center' });
    }
    if (G.mode === 'faint') { const a = clampN(G.t / 60, 0, 1); ctx.fillStyle = 'rgba(200,210,240,' + (a * 0.85).toFixed(2) + ')'; ctx.fillRect(0, 0, w, H); if (G.t > 40) msgBox(ctx, w, tr('labyFaintNote')); }
    if (G.mode === 'clear') {
      const a = clampN(G.t / 50, 0, 1); ctx.fillStyle = 'rgba(244,240,252,' + (a * 0.9).toFixed(2) + ')'; ctx.fillRect(0, 0, w, H);
      if (G.t > 30) {
        Game.big(ctx, tr('labyClear'), w / 2, 60, 2, '#3c3c8c', null, '#fcfcfc');
        const L = [tr('labyClearGold', G.gold)];
        if (G.first) L.push(tr('labyShard', shards()), tr('labyShardHp'));
        else L.push(tr('labyAgain'));
        if (G.sheepPrize) L.push(tr('labySheepPrize'));
        if (G.first && shards() >= 5) L.push(tr('labyAllDone'));
        L.forEach((s, i) => { if (G.t > 50 + i * 20) Font.draw(ctx, s, w / 2, 96 + i * 14, '#2c2c5c', { align: 'center' }); });
        if (G.first && G.t > 50) { const M0 = MAP.splitter; if (M0 && IMG.complete) { const k = 1 + Math.sin(G.t * 0.06) * 0.06; ctx.drawImage(IMG, M0[0], M0[1], M0[2], M0[3], w / 2 - M0[2] * k / 2, 150, M0[2] * k, M0[3] * k); } }
      }
    }
  }

  // ---------------- Der Schlafspiegel in der Eingangshalle ----------------
  const MX = 67 * 16 + 8, MY = 18 * 16;
  class Spiegel extends Ent {
    constructor() { super(MX - 12, MY - 54, 24, 54); this.kind = 'prop'; this.k = 0; this.near = false; }
    update() {
      this.t++; const p = W.player, near = p && p.alive && Math.abs(p.cx - this.cx) < 18 && Math.abs(p.feet - MY) < 10 && p.onGround && Game.state === 'play';
      this.near = near; this.k = clampN(this.k + (near ? 0.12 : -0.08), 0, 1);
      if (near && Input.pressed.up && !Castle.talk && unlocked() > 0) { p.vx = 0; open(); }
      if (unlocked() > 0 && this.t % (View.lite ? 14 : 7) === 0) W.spawn(new Particle(this.cx + rnd(-8, 8), MY - 30 + rnd(-14, 14), rnd(-0.15, 0.15), rnd(-0.5, -0.1), Traum.COL[SLEEP[(this.t / 7 | 0) % 5]], 40, 1, 0));
    }
    lightUp(L, cx, cy) { if (unlocked() > 0) L.push({ x: this.cx - cx, y: MY - 30 - cy, r: 40 + Math.sin(this.t * 0.04) * 4, c: [160, 140, 252], a: 0.45 }); }
    draw(ctx) {
      const x = Math.round(this.cx - W.cam.x), y = Math.round(MY - W.cam.y);
      if (x < -40 || x > View.w + 40) return;
      const M0 = MAP.spiegel; if (!M0 || !IMG.complete || !IMG.naturalWidth) { if (!IMG.src) loadImg(); ctx.fillStyle = '#2c2c5c'; ctx.fillRect(x - 10, y - 50, 20, 50); return; }
      ctx.drawImage(IMG, M0[0], M0[1], M0[2], M0[3], x - 16, y - 56, 32, 56);
      // Glas: wirbelnder Traum, wenn ein Schläfer wach ist, sonst ein dunkles Spiegelbild
      ctx.save(); ctx.beginPath(); ctx.ellipse(x, y - 45, 9, 13, 0, 0, Math.PI * 2); ctx.clip();
      if (unlocked() > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) { const a = this.t * 0.03 + i * 1.256, r = 5 + Math.sin(this.t * 0.05 + i) * 2; ctx.globalAlpha = 0.55; ctx.drawImage(FX.disc(16, hexRGB(Traum.COL[SLEEP[i]]), [0.9, 0.5, 0.15, 0.02]), x + Math.cos(a) * r - 10, y - 45 + Math.sin(a) * r * 1.4 - 10, 20, 20); }
      } else { ctx.fillStyle = 'rgba(160,170,220,0.12)'; ctx.fillRect(x - 9, y - 58, 4, 26); }
      ctx.restore();
    }
    drawHud(ctx) {
      if (this.k <= 0.02 || Castle.talk) return;
      const s = unlocked() > 0 ? '↑ ' + tr('labyMirror') : tr('labyMirrorShut'), lines = Game.wrapLine(s, Math.min(View.w - 40, 280));
      const wd = Math.max(...lines.map(l => Font.width(l))) + 24, h = lines.length * 10 + 9, x = Math.round(View.cx - wd / 2), y = 192 - h;
      ctx.save(); ctx.globalAlpha = this.k; ctx.fillStyle = 'rgba(6,4,20,0.86)'; ctx.fillRect(x, y, wd, h); ctx.fillStyle = '#8c7cf8'; ctx.fillRect(x, y, wd, 1); ctx.fillRect(x, y + h - 1, wd, 1);
      lines.forEach((l, i) => Font.draw(ctx, l, View.cx, y + 5 + i * 10, '#d8d0fc', { align: 'center', shadow: '#000' })); ctx.restore();
    }
  }
  function enter(here) { if (here([0, 1])) { if (!IMG.src) loadImg(); W.spawn(new Spiegel()); } }

  // Testhilfen: Ebene mit festem Startwert, Held versetzen
  const test = { begin: (floor, seed) => { begin(floor, seed); Game.go('laby'); }, place: (x, y, a) => { G.x = x; G.y = y; if (a !== undefined) G.a = a; }, gen };
  return { open, input, draw, enter, hpBonus, shards, unlocked, Spiegel, MAP, test, get game() { return G; }, get ready() { return !!TX || decode(); } };
})();
