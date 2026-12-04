// Klangwerk: reine Klangsynthese ohne Browser-Klangknoten. Läuft als Worker (js/klang.js startet ihn), damit das Vorrechnen das
// Spiel nie anhält, und genauso in Node (tools/klang). Zwei Aufgaben:
//   render(name, variante, rate)  → ein fertiges Geräusch (Float32Array, mono, auf seine Ziel-Lautheit gebracht)
//   room({...}, rate)             → eine Raum-Impulsantwort: frühe Reflexionen nach Raummaß, dahinter eine Hallfahne, deren Höhen
//                                   schneller abklingen als die Tiefen (wie in echten Räumen)
// Aufbau der Geräusche: Anschlag (kurz, hell) + Körper (Material) + Nachklang (Splitter, Späne, Rasseln). Der Zufall hat einen
// festen Startwert je Name und Variante – dieselbe Variante klingt überall gleich, vier Varianten klingen nie wie ein Maschinengewehr.
'use strict';
const Klangwerk = (() => {
  const TAU = Math.PI * 2, L60 = Math.log(1000); // −60 dB
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ---------------- Baukasten: jede Schicht addiert sich in den Puffer ----------------
  function synth(sr, dur, seed) {
    const N = Math.ceil(sr * dur), out = new Float32Array(N), R = rng(seed);
    const S = { sr, N, out, R, rr: (a, b) => a + (b - a) * R(), rx: (a, b) => a * Math.pow(b / a, R()), pick: (l) => l[Math.floor(R() * l.length)] };
    // Rauschen durch ein gleitendes Filter (zustandsvariabel, stabil auch bei schnellen Fahrten)
    S.noise = ({ t = 0, a = 0.001, hold = 0, t60 = 0.1, type = 'bp', f0 = 1000, f1 = f0, gl = 0, q = 0.8, g = 1, pink = false, am = null }) => {
      const i0 = Math.floor(t * sr), na = Math.max(1, Math.floor(a * sr)), nh = Math.floor(hold * sr), len = Math.min(N - i0, na + nh + Math.floor(t60 * sr * 1.05));
      if (len <= 0) return S;
      const k = 1 / q, sweep = Math.max(1, gl ? gl * sr : len), rat = Math.log(f1 / f0), dec = Math.exp(-L60 / (t60 * sr));
      let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0, e = 1, p0 = 0, p1 = 0, p2 = 0;
      for (let i = 0; i < len; i++) {
        if ((i & 15) === 0) { const f = Math.min(sr * 0.46, f0 * Math.exp(rat * Math.min(1, i / sweep))), gg = Math.tan(Math.PI * f / sr); a1 = 1 / (1 + gg * (gg + k)); a2 = gg * a1; a3 = gg * a2; }
        let w = R() * 2 - 1;
        if (pink) { p0 = 0.99765 * p0 + w * 0.099046; p1 = 0.963 * p1 + w * 0.2965164; p2 = 0.57 * p2 + w * 1.0526913; w = (p0 + p1 + p2 + w * 0.1848) * 0.35; }
        const v3 = w - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const y = type === 'lp' ? v2 : type === 'hp' ? w - k * v1 - v2 : v1 * k;
        let env = i < na ? i / na : 1; if (i >= na + nh) { env = e; e *= dec; }
        out[i0 + i] += y * g * env * (am ? am(i / sr) : 1);
      }
      return S;
    };
    // Ton mit Tonhöhenfahrt (exponentiell von f0 nach f1 mit Zeitkonstante gl), optional Frequenzmodulation
    S.tone = ({ t = 0, f0 = 200, f1 = f0, gl = 0.05, a = 0.001, hold = 0, t60 = 0.2, g = 1, sh = 'sin', fm = null, vib = null, ph = 0 }) => {
      const i0 = Math.floor(t * sr), na = Math.max(1, Math.floor(a * sr)), nh = Math.floor(hold * sr), len = Math.min(N - i0, na + nh + Math.floor(t60 * sr * 1.05));
      const dec = Math.exp(-L60 / (t60 * sr)), kd = Math.exp(-1 / (gl * sr)); let x = 1, e = 1, p = ph, pm = 0, fe = 1; const fd = fm ? Math.exp(-L60 / (fm[2] * sr)) : 0;
      for (let i = 0; i < len; i++) {
        let f = f1 + (f0 - f1) * x; x *= kd; if (vib) f *= 1 + vib[1] * Math.sin(TAU * vib[0] * i / sr);
        let m = 0; if (fm) { pm += TAU * f * fm[0] / sr; m = fm[1] * fe * Math.sin(pm); fe *= fd; }
        p += TAU * f / sr; const u = p + m;
        let y = Math.sin(u);
        if (sh === 'tri') y = Math.asin(y) * 0.63662; else if (sh === 'sq') y = Math.tanh(y * 3.2); else if (sh === 'saw') { y = 0; for (let h = 1; h <= 7 && f * h < sr * 0.45; h++) y += Math.sin(u * h) / h; y *= 0.6; }
        let env = i < na ? i / na : 1; if (i >= na + nh) { env = e; e *= dec; }
        out[i0 + i] += y * g * env;
      }
      return S;
    };
    // Schwingungsformen eines Körpers (Glas, Metall, Knochen, Holz): gedämpfte Sinus-Teiltöne
    S.modes = ({ t = 0, f = [], d = [], g = 1, gs = null, det = 0.02, tilt = 0 }) => {
      const i0 = Math.floor(t * sr);
      f.forEach((f0, k) => {
        const fr = f0 * (1 + S.rr(-det, det)); if (fr > sr * 0.46) return;
        const t60 = (Array.isArray(d) ? d[k] : d) * S.rr(0.88, 1.12), w = TAU * fr / sr, r = Math.exp(-L60 / (t60 * sr)), amp = g * (gs ? gs[k] : 1 / (k + 1)) * S.rr(0.8, 1.2) * Math.pow(k + 1, -tilt);
        const len = Math.min(N - i0, Math.floor(t60 * sr * 1.05)), b1 = 2 * r * Math.cos(w), b2 = -r * r; let y1 = 0, y2 = -amp * Math.sin(w) / r;
        for (let i = 0; i < len; i++) { const y = b1 * y1 + b2 * y2; y2 = y1; y1 = y; out[i0 + i] += y; }
      });
      return S;
    };
    // Körner: viele kleine Ereignisse (Splitter, Steinchen, Knöchelchen); dichte > 1 ballt sie an den Anfang
    S.grains = (n, t0, dur, dichte, fn) => { for (let k = 0; k < n; k++) { const u = Math.pow(R(), dichte); fn(t0 + u * dur, k, u); } return S; };
    S.sat = (dr) => { const k = 1 / Math.tanh(dr); for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] * dr) * k; return S; };
    // kurzer Nahraum (drei Reflexionen), gibt trockenen Schlägen Körper
    S.slap = (ms, g) => { const src = out.slice(); [ms, ms * 1.63, ms * 2.41].forEach((m, k) => { const dl = Math.floor(m * sr / 1000), gg = g * Math.pow(0.62, k); let lp = 0; for (let i = dl; i < N; i++) { lp += (src[i - dl] - lp) * 0.45; out[i] += lp * gg; } }); return S; };
    return S;
  }

  // ---------------- Lautheit (K-Bewertung, lautestes 100-ms-Fenster) ----------------
  function biquad(x, b0, b1, b2, a1, a2) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
  function bq(x, type, f, sr) { // Butterworth 2. Ordnung, am Ort
    const w = TAU * f / sr, c = Math.cos(w), al = Math.sin(w) * Math.SQRT1_2, a0 = 1 + al, b = type === 'lp' ? (1 - c) / 2 / a0 : (1 + c) / 2 / a0, b1 = type === 'lp' ? 2 * b : -2 * b, a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b * v + b1 * x1 + b * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  }
  function kw(x, sr) {
    const A = Math.pow(10, 4 / 40), w = TAU * 1500 / sr, c = Math.cos(w), al = Math.sin(w) / 2 * Math.SQRT2, sq = 2 * Math.sqrt(A) * al, a0 = (A + 1) - (A - 1) * c + sq; // Höhenregal +4 dB
    let y = biquad(x, A * ((A + 1) + (A - 1) * c + sq) / a0, -2 * A * ((A - 1) + (A + 1) * c) / a0, A * ((A + 1) + (A - 1) * c - sq) / a0, 2 * ((A - 1) - (A + 1) * c) / a0, ((A + 1) - (A - 1) * c - sq) / a0);
    const w2 = TAU * 38 / sr, c2 = Math.cos(w2), al2 = Math.sin(w2), d0 = 1 + al2; // Hochpass 38 Hz
    y = biquad(y, (1 + c2) / 2 / d0, -(1 + c2) / d0, (1 + c2) / 2 / d0, -2 * c2 / d0, (1 - al2) / d0);
    return y;
  }
  function loud(x, sr, win = 0.1) { const y = kw(x, sr), n = Math.max(1, Math.floor(win * sr)); let s = 0, best = 0; for (let i = 0; i < y.length; i++) { s += y[i] * y[i]; if (i >= n) s -= y[i - n] * y[i - n]; if (s > best) best = s; } return -0.691 + 10 * Math.log10(best / n + 1e-12); }

  // Feinschliff: Gleichanteil weg, weiche Ränder, auf Ziel-Lautheit; Spitzen über 0,8 werden weich gerundet
  function finish(S, target) {
    const x = S.out, n = x.length, sr = S.sr, r = Math.exp(-TAU * 28 / sr); let px = 0, py = 0;
    for (let i = 0; i < n; i++) { const y = x[i] - px + r * py; px = x[i]; py = y; x[i] = y; }
    const fi = Math.floor(0.0004 * sr), fo = Math.min(n, Math.floor(0.014 * sr)); for (let i = 0; i < fi; i++) x[i] *= i / fi; for (let i = 0; i < fo; i++) x[n - 1 - i] *= i / fo;
    const g = Math.pow(10, (target - loud(x, sr)) / 20); for (let i = 0; i < n; i++) { let v = x[i] * g; const a = Math.abs(v); if (a > 0.8) v = Math.sign(v) * (0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18)); x[i] = v; }
    let end = n; while (end > sr * 0.03 && Math.abs(x[end - 1]) < 1e-4) end--; // stille Enden abschneiden
    return x.slice(0, end);
  }

  // ---------------- Materialien: Anschlag, Körper, Nachklang ----------------
  // z = Größe (1 = Treffer, >1 = schwerer Boss-Treffer: tiefer, länger, mehr Druck)
  const thump = (S, f0, f1, t60, g, gl = 0.02) => S.tone({ f0, f1, gl, t60, g, a: 0.0008 });
  const tick = (S, f, t60, g, t = 0) => S.noise({ t, type: 'hp', f0: f, t60, g, a: 0.0003, q: 0.7 });
  const MAT = {
    fleisch(S, z) { // dumpfer Schlag, feuchtes Nachgeben
      S.noise({ type: 'lp', f0: 1500 / z, f1: 300 / z, t60: 0.085 * z, g: 0.9, q: 0.75 });
      const fa = S.rr(52, 78); S.noise({ t: 0.004, type: 'bp', f0: 820 / z, f1: 360 / z, q: 1.6, a: 0.005, t60: 0.085 * z, g: 0.55, am: (t) => 0.6 + 0.4 * Math.sin(TAU * fa * t) });
      thump(S, S.rr(150, 172) / z, 56 / z, 0.1 * z, 0.95);
    },
    knochen(S, z) { // trockenes Klacken, kleine Stücke rasseln nach
      const b = S.rr(640, 760) / Math.sqrt(z); S.modes({ f: [b, b * 1.67, b * 2.46, b * 3.6, b * 5.1], d: [0.075 * z, 0.06, 0.05, 0.036, 0.028], gs: [1, 0.8, 0.62, 0.45, 0.3], g: 0.75 });
      tick(S, 3200, 0.014, 0.55); thump(S, 150 / z, 64 / z, 0.07 * z, 0.5);
      S.grains(Math.round(S.rr(3, 5) * z), 0.028, 0.16 * z, 1.3, (t, k, u) => { const f = S.rx(900, 2300); S.modes({ t, f: [f, f * 1.58, f * 2.43], d: [0.045, 0.034, 0.024], g: S.rr(0.1, 0.28) * (1 - u * 0.5) }); });
    },
    metall(S, z) { // Rüstung, Blech: unharmonische Teiltöne mit Nachhall
      const b = S.rr(430, 540) / z; S.modes({ f: [b, b * 1.51, b * 2.76, b * 4.07, b * 5.4, b * 7.3], d: [0.36 * z, 0.3 * z, 0.26, 0.2, 0.14, 0.1], gs: [0.7, 0.5, 0.62, 0.42, 0.3, 0.22], g: 0.55, det: 0.015 });
      tick(S, 4200, 0.02, 0.7); thump(S, 165 / z, 72 / z, 0.07 * z, 0.5);
      if (S.R() < 0.6) S.modes({ t: S.rr(0.03, 0.05), f: [b * 1.22, b * 2.1, b * 3.4], d: [0.16, 0.13, 0.1], g: 0.18 });
    },
    stein(S, z) { // harter, dunkler Schlag, Steinchen rieseln
      S.noise({ type: 'lp', f0: 2600 / z, f1: 420 / z, t60: 0.07 * z, g: 1 });
      S.modes({ f: [310 / z, 540 / z, 905 / z, 1480], d: [0.06 * z, 0.05, 0.04, 0.03], g: 0.5 }); thump(S, 124 / z, 50 / z, 0.13 * z, 0.95); tick(S, 2600, 0.01, 0.35);
      S.grains(Math.round(S.rr(6, 9) * z), 0.03, 0.24 * z, 1.5, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(1400, 4800), q: 4, t60: S.rr(0.014, 0.03), g: S.rr(0.25, 0.7) * (1 - u * 0.6) }));
    },
    holz(S, z) { // hohles Klopfen, Splitter
      const b = S.rr(240, 295) / z; S.modes({ f: [b, b * 1.94, b * 3.2, b * 5.1, b * 7.6], d: [0.09 * z, 0.07, 0.05, 0.04, 0.03], gs: [1, 0.75, 0.52, 0.34, 0.2], g: 0.75 });
      S.noise({ type: 'bp', f0: 1600, f1: 700, q: 0.9, t60: 0.032, g: 0.6 }); thump(S, 135 / z, 66 / z, 0.08 * z, 0.5);
      S.grains(Math.round(S.rr(2, 4) * z), 0.012, 0.09 * z, 1, (t) => { tick(S, S.rx(2200, 4200), 0.009, S.rr(0.15, 0.35), t); S.modes({ t, f: [S.rx(700, 1700)], d: 0.03, g: 0.15 }); });
    },
    pflanze(S, z) { // Faser reißt, Blätter rascheln, feuchter Kern
      S.noise({ type: 'bp', f0: 2300, f1: 760, q: 0.9, t60: 0.07 * z, g: 0.8 }); S.noise({ type: 'lp', f0: 820 / z, f1: 250 / z, t60: 0.08 * z, g: 0.75 }); thump(S, 140 / z, 66 / z, 0.085 * z, 0.6);
      S.grains(Math.round(10 * z), 0.015, 0.2 * z, 1.2, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(2600, 6500), q: 1.4, t60: S.rr(0.012, 0.022), g: S.rr(0.2, 0.5) * (1 - u * 0.6) }));
    },
    papier(S, z) { // Klatschen und Rascheln
      S.noise({ type: 'bp', f0: 720 / z, f1: 420 / z, q: 1.1, t60: 0.05 * z, g: 0.8 }); thump(S, 150 / z, 90 / z, 0.05, 0.35);
      S.grains(Math.round(14 * z), 0, 0.16 * z, 1.1, (t, k, u) => S.noise({ t, type: 'hp', f0: S.rx(1900, 4200), t60: S.rr(0.01, 0.024), g: S.rr(0.2, 0.55) * (1 - u * 0.5) }));
    },
    glas(S, z) { // Kristall, Eis: heller Klang, kleine Scherben
      const b = S.rr(1750, 2100) / z; S.modes({ f: [b, b * 1.57, b * 2.24, b * 3.06, b * 4], d: [0.22 * z, 0.17, 0.13, 0.1, 0.07], gs: [0.8, 0.7, 0.6, 0.5, 0.35], g: 0.5, det: 0.012 });
      tick(S, 5600, 0.015, 0.8); thump(S, 180 / z, 88 / z, 0.06 * z, 0.45);
      S.grains(Math.round(S.rr(4, 6) * z), 0.02, 0.2 * z, 1.2, (t) => S.modes({ t, f: [S.rx(3200, 8200)], d: S.rr(0.04, 0.09), g: S.rr(0.08, 0.2) }));
    },
    geist(S, z) { // Luft fährt heraus, ein klagender Ton sinkt ab
      S.noise({ type: 'bp', f0: 1900 / z, f1: 600 / z, q: 2.4, a: 0.012, t60: 0.22 * z, g: 1.6 }); const f = S.rr(720, 820) / z;
      S.tone({ f0: f, f1: f * 0.52, gl: 0.09, a: 0.01, t60: 0.24 * z, g: 0.28, vib: [9, 0.03] }); S.tone({ f0: f * 1.5, f1: f * 0.8, gl: 0.09, a: 0.012, t60: 0.2 * z, g: 0.13 }); thump(S, 112 / z, 58 / z, 0.09 * z, 0.4);
    },
    schleim(S, z) { // Glibber: federnder Ton mit Blasen
      S.tone({ f0: 330 / z, f1: 92 / z, gl: 0.03, t60: 0.14 * z, g: 0.85, fm: [0.5, 1.6, 0.1] }); S.noise({ type: 'lp', f0: 1000 / z, f1: 210 / z, t60: 0.11 * z, g: 0.65 });
      S.grains(Math.round(3 * z), 0.04, 0.13 * z, 1, (t) => { const f = S.rx(240, 520); S.tone({ t, f0: f, f1: f * 1.9, gl: 0.03, t60: 0.06, g: 0.3 }); });
    },
    wachs(S, z) { // stumpf, bröselt
      S.noise({ type: 'lp', f0: 1900, f1: 480, t60: 0.05 * z, g: 0.9 }); S.modes({ f: [410, 760, 1240], d: [0.045, 0.035, 0.025], g: 0.5 }); thump(S, 140, 70, 0.07, 0.5);
      S.grains(5, 0.015, 0.12, 1.2, (t) => S.noise({ t, type: 'bp', f0: S.rx(2000, 4000), q: 2.5, t60: 0.014, g: S.rr(0.2, 0.5) }));
    },
    muenzen(S, z) { // Klingelbeutel: Stoff und klimpernde Münzen
      S.noise({ type: 'lp', f0: 760, f1: 260, t60: 0.07, g: 0.8 }); thump(S, 130, 70, 0.07, 0.4);
      S.grains(Math.round(7 * z), 0, 0.15 * z, 1, (t, k, u) => { const f = S.rx(3600, 6000); S.modes({ t, f: [f, f * 1.34, f * 1.87], d: [S.rr(0.09, 0.16), 0.09, 0.06], g: S.rr(0.12, 0.3) * (1 - u * 0.4) }); });
    },
    feder(S, z) { // Vogel: kleiner Körper, Gefieder flattert
      S.noise({ type: 'lp', f0: 1300 / z, f1: 380 / z, t60: 0.06 * z, g: 0.85 }); thump(S, 175 / z, 84 / z, 0.07 * z, 0.7); const fa = S.rr(24, 31);
      S.noise({ t: 0.01, type: 'bp', f0: 1500, f1: 900, q: 0.9, a: 0.01, t60: 0.17 * z, g: 0.55, am: (t) => Math.max(0, Math.sin(TAU * fa * t)) });
    },
    funken(S, z) { // Galvanik: Schlag plus knisternder Lichtbogen
      MAT.fleisch(S, z); let on = 1, nx = 0; S.noise({ type: 'hp', f0: 3400, t60: 0.11 * z, hold: 0.03, g: 0.5, am: (t) => { if (t >= nx) { on = S.R() < 0.55 ? 1 : 0.06; nx = t + S.rr(0.002, 0.011); } return on; } });
      S.tone({ f0: 122, f1: 92, t60: 0.09, g: 0.22, sh: 'saw' });
    },
  };
  const MATS = Object.keys(MAT);
  // Gemeinsam bei jedem Tod: Druckstoß, Luft entweicht, feiner Schimmer (die Seele löst sich)
  const aus = (S, g = 1) => { S.tone({ f0: 98, f1: 34, gl: 0.05, t60: 0.34, g: 0.95 * g }); S.noise({ type: 'lp', f0: 950, f1: 120, t60: 0.3, g: 0.75 * g }); S.noise({ t: 0.03, type: 'hp', f0: 5200, a: 0.03, t60: 0.36, g: 0.1 * g }); };
  const TOD = {
    fleisch(S) { aus(S); S.noise({ type: 'lp', f0: 1700, f1: 200, t60: 0.22, g: 1, am: (t) => 0.65 + 0.35 * Math.sin(TAU * 41 * t) }); S.grains(9, 0.03, 0.34, 1.2, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(600, 2400), q: 2, t60: 0.035, g: S.rr(0.3, 0.8) * (1 - u * 0.6) })); },
    knochen(S) { aus(S, 0.8); MAT.knochen(S, 1.25); S.grains(17, 0.03, 0.58, 1.5, (t, k, u) => { const f = S.rx(620, 2100) * (1 - u * 0.25); S.modes({ t, f: [f, f * 1.61, f * 2.4], d: [0.06, 0.045, 0.03], g: S.rr(0.18, 0.5) * (1 - u * 0.65) }); tick(S, 3000, 0.006, 0.1, t); }); },
    metall(S) { aus(S, 0.8); MAT.metall(S, 1.2); S.grains(8, 0.05, 0.6, 1.1, (t, k, u) => { const b = S.rx(360, 920); S.modes({ t, f: [b, b * 1.51, b * 2.76, b * 4.07], d: [S.rr(0.16, 0.34), 0.2, 0.14, 0.1], g: S.rr(0.2, 0.45) * (1 - u * 0.6) }); tick(S, 4000, 0.012, 0.25 * (1 - u), t); }); },
    stein(S) { aus(S); MAT.stein(S, 1.4); S.grains(28, 0.04, 0.68, 1.4, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(700, 4200) * (1 - u * 0.3), q: 3, t60: S.rr(0.016, 0.045), g: S.rr(0.4, 1.1) * (1 - u * 0.7) })); S.noise({ t: 0.02, type: 'lp', f0: 340, f1: 110, t60: 0.5, g: 0.8 }); },
    holz(S) { aus(S, 0.75); MAT.holz(S, 1.3); [0.045, 0.11].forEach(t => { tick(S, 1700, 0.02, 0.7, t); S.modes({ t, f: [S.rr(380, 520), S.rr(820, 1000), 1700], d: [0.07, 0.05, 0.03], g: 0.4 }); }); S.grains(11, 0.08, 0.46, 1.3, (t, k, u) => { const f = S.rx(420, 1600); S.modes({ t, f: [f, f * 2.1], d: [0.05, 0.03], g: S.rr(0.15, 0.4) * (1 - u * 0.6) }); }); },
    pflanze(S) { aus(S, 0.75); MAT.pflanze(S, 1.3); S.grains(30, 0.01, 0.44, 1.3, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(1500, 6800), q: 1.3, t60: S.rr(0.014, 0.034), g: S.rr(0.25, 0.7) * (1 - u * 0.6) })); },
    papier(S) { aus(S, 0.6); MAT.papier(S, 1.2); const fa = S.rr(11, 15); S.grains(34, 0.02, 0.6, 1, (t, k, u) => S.noise({ t, type: 'hp', f0: S.rx(1500, 4200), t60: S.rr(0.012, 0.03), g: S.rr(0.2, 0.6) * (0.4 + 0.6 * Math.abs(Math.sin(TAU * fa * 0.5 * t))) * (1 - u * 0.7) })); },
    glas(S) { aus(S, 0.65); MAT.glas(S, 1.1); S.grains(26, 0.01, 0.6, 1.5, (t, k, u) => { const f = S.rx(2300, 8600); S.modes({ t, f: [f, f * 1.41], d: [S.rr(0.05, 0.14), 0.05], g: S.rr(0.12, 0.36) * (1 - u * 0.55) }); }); S.noise({ type: 'hp', f0: 4200, t60: 0.16, g: 0.6 }); },
    geist(S) { S.tone({ f0: 80, f1: 46, t60: 0.22, g: 0.4 }); S.noise({ type: 'bp', f0: 480, f1: 3300, gl: 0.5, q: 2, a: 0.07, hold: 0.08, t60: 0.5, g: 1.7 }); const f = S.rr(310, 350); [[1, 0.3], [1.5, 0.2], [2, 0.14], [3, 0.07]].forEach(([m, g]) => S.tone({ f0: f * m, f1: f * m * 2.9, gl: 0.3, a: 0.06, hold: 0.06, t60: 0.46, g, vib: [7, 0.018] })); },
    schleim(S) { aus(S, 0.8); MAT.schleim(S, 1.35); S.grains(9, 0.05, 0.4, 1, (t, k, u) => { const f = S.rx(180, 620); S.tone({ t, f0: f, f1: f * 1.8, gl: 0.03, t60: 0.07, g: 0.34 * (1 - u * 0.5) }); }); },
    wachs(S) { aus(S, 0.7); MAT.wachs(S, 1.2); S.grains(14, 0.02, 0.4, 1.3, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(1300, 3800), q: 2.4, t60: 0.02, g: S.rr(0.25, 0.6) * (1 - u * 0.6) })); },
    muenzen(S) { aus(S, 0.7); MAT.muenzen(S, 1.4); S.grains(18, 0.06, 0.62, 1.2, (t, k, u) => { const f = S.rx(3400, 6200); S.modes({ t, f: [f, f * 1.34, f * 1.87], d: [S.rr(0.1, 0.22), 0.1, 0.06], g: S.rr(0.12, 0.3) * (1 - u * 0.5) }); }); },
    feder(S) { aus(S, 0.75); MAT.feder(S, 1.2); const fa = S.rr(19, 25); S.noise({ t: 0.03, type: 'bp', f0: 1700, f1: 700, q: 0.8, a: 0.02, t60: 0.5, g: 0.6, am: (t) => Math.max(0.05, Math.sin(TAU * fa * t)) }); },
    funken(S) { aus(S, 0.8); MAT.funken(S, 1.4); S.grains(16, 0.03, 0.44, 1.3, (t, k, u) => tick(S, S.rx(2600, 5600), S.rr(0.005, 0.016), S.rr(0.3, 0.9) * (1 - u * 0.6), t)); },
  };
  // Rachen großer Tiere: einzelne, unregelmäßige Luftstöße der Stimmfalten (jeder anders lang und anders laut), im Takt dazu Atem,
  // dahinter ein Rachen aus wandernden Formanten. f0, env und luft sind Funktionen von u (0 … 1 über die Dauer).
  function rachen(S, dur, o) {
    const sr = S.sr, N = Math.floor(dur * sr), src = new Float32Array(N), jit = o.jit === undefined ? 0.1 : o.jit, shim = o.shim === undefined ? 0.45 : o.shim, sub = o.sub || 0, luft = typeof o.luft === 'function' ? o.luft : () => (o.luft === undefined ? 0.35 : o.luft);
    let i = 0, k = 0, lp = 0, drift = 0, hi = 0;
    while (i < N) { // ein Stoß nach dem anderen
      const u = i / N; drift += ((S.R() * 2 - 1) * 0.5 - drift) * 0.35;
      const f = o.f0(u) * (1 + drift * jit + (S.R() * 2 - 1) * jit * 0.5), n = Math.max(8, Math.floor(sr / f * ((k++ & 1) ? 1 + sub : 1 - sub)));
      const a = o.env(u) * (1 - shim * S.R()), oq = (o.oq || 0.55) * S.rr(0.85, 1.12), nO = Math.floor(n * oq * 0.68), nC = Math.max(3, Math.floor(n * oq * 0.32)), L = luft(u);
      let g0 = 0;
      for (let j = 0; j < n && i + j < N; j++) {
        let g = 0; if (j < nO) g = 0.5 - 0.5 * Math.cos(Math.PI * j / nO); else if (j < nO + nC) g = Math.cos(Math.PI / 2 * (j - nO) / nC);
        const w = S.R() * 2 - 1; lp += (w - lp) * 0.5; hi += (w - hi) * 0.08; // Atemrauschen, ohne tiefe Anteile
        src[i + j] = ((g - g0) * n * 0.16 + (lp - hi * 0.6) * L * (0.25 + 0.75 * g)) * a; g0 = g;
      }
      i += n;
    }
    const i0 = Math.floor((o.t || 0) * sr), W = o.mund || ((u) => 1); // Mundöffnung verschiebt alle Formanten
    (o.form || [[330, 300, 4, 1], [760, 640, 6, 0.6], [1500, 1300, 7, 0.3], [2600, 2300, 8, 0.12]]).forEach(([f0, f1, q, g], z) => {
      let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0, wob = 0; const kq = 1 / q;
      for (let j = 0; j < N && i0 + j < S.N; j++) {
        if ((j & 15) === 0) { const u = j / N; wob += ((S.R() * 2 - 1) * 0.05 - wob) * 0.02; const ff = Math.min(sr * 0.45, (f0 + (f1 - f0) * u) * W(u) * (1 + wob)), gg = Math.tan(Math.PI * ff / sr); a1 = 1 / (1 + gg * (gg + kq)); a2 = gg * a1; a3 = gg * a2; }
        const v3 = src[j] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; S.out[i0 + j] += v1 * kq * 2 * g * (o.g || 1);
      }
    });
    return S;
  }

  // ---------------- Geräusche: [Dauer s, Varianten, Ziel-Lautheit (LUFS, 100 ms), Bau, tief? (halbe Abtastrate genügt)] ----------------
  const DEF = {};
  MATS.forEach(m => {
    DEF['hit_' + m] = [0.5, 4, -23, (S) => { tick(S, 1900, 0.02, 0.3); MAT[m](S, 1); S.slap(6.5, 0.22); }];
    DEF['kill_' + m] = [0.95, 3, -18, (S) => { tick(S, 1700, 0.024, 0.35); TOD[m](S); S.slap(8, 0.2); }];
    DEF['boss_' + m] = [0.75, 4, -18, (S) => { tick(S, 1600, 0.026, 0.45); MAT[m](S, 1.5); S.tone({ f0: 108, f1: 38, gl: 0.035, t60: 0.24, g: 1.05 }); S.slap(9, 0.28); S.sat(1.15); }];
  });
  const D = (n, dur, vars, lufs, fn, tief) => { DEF[n] = [dur, vars, lufs, fn, tief]; };
  // Held: Peitsche, Klinge, Schritte, Sprünge
  D('whip', 0.34, 4, -27, (S) => { const p = S.rr(0.9, 1.12); S.noise({ type: 'bp', f0: 340 * p, f1: 2700 * p, gl: 0.17, q: 1.15, a: 0.1, hold: 0.02, t60: 0.11, g: 1 }); S.noise({ type: 'lp', f0: 260, f1: 520, gl: 0.15, a: 0.08, t60: 0.1, g: 0.5 }); });
  D('crack', 0.22, 4, -20, (S) => { const n = Math.floor(0.0007 * S.sr); for (let i = 0; i < n; i++) S.out[i] += 1.6 * (1 - 2 * i / n); S.noise({ t: 0.0006, type: 'hp', f0: 2100, t60: 0.034, g: 1, a: 0.0003 }); S.noise({ type: 'bp', f0: S.rr(1150, 1450), f1: 820, q: 1.2, t60: 0.06, g: 0.8, a: 0.0004 }); thump(S, 210, 110, 0.04, 0.3); S.slap(7.5, 0.34); });
  D('blade', 0.36, 4, -27, (S) => { const p = S.rr(0.92, 1.1); S.noise({ type: 'bp', f0: 900 * p, f1: 5400 * p, gl: 0.12, q: 2.1, a: 0.06, hold: 0.015, t60: 0.1, g: 1 }); S.noise({ type: 'bp', f0: 420, f1: 1500, gl: 0.12, q: 1, a: 0.05, t60: 0.09, g: 0.45 }); S.modes({ t: 0.05, f: [2950 * p, 4720 * p, 6900 * p], d: [0.26, 0.2, 0.14], g: 0.016 }); });
  D('pole', 0.46, 4, -26, (S) => { const p = S.rr(0.92, 1.1); S.noise({ type: 'bp', f0: 220 * p, f1: 1500 * p, gl: 0.2, q: 1, a: 0.12, hold: 0.03, t60: 0.15, g: 1 }); S.noise({ type: 'lp', f0: 180, f1: 340, gl: 0.2, a: 0.1, t60: 0.16, g: 0.8 }); });
  D('hurt', 0.5, 3, -20, (S) => { MAT.fleisch(S, 1.1); S.tone({ f0: S.rr(400, 450), f1: 92, gl: 0.09, t60: 0.26, g: 0.24, sh: 'sq' }); S.noise({ t: 0.02, type: 'bp', f0: 1800, f1: 900, q: 0.8, a: 0.01, t60: 0.1, g: 0.3 }); S.slap(7, 0.2); });
  const ferse = (S, f, g) => [0, S.rr(0.024, 0.038)].forEach((t, k) => { const v = k ? 0.62 : 1; S.noise({ t, type: 'lp', f0: f * S.rr(0.9, 1.1), f1: f * 0.28, t60: 0.034, g: g * v }); S.tone({ t, f0: 118 * S.rr(0.92, 1.08), f1: 70, gl: 0.012, t60: 0.045, g: 0.5 * v }); });
  D('step', 0.16, 4, -37, (S) => { ferse(S, 1900, 1); S.modes({ f: [S.rr(380, 470), S.rr(860, 960)], d: [0.026, 0.018], g: 0.28 }); S.grains(4, 0.004, 0.06, 1, (t) => tick(S, 3000, 0.006, S.rr(0.06, 0.16), t)); });
  D('step_wood', 0.22, 4, -36, (S) => { ferse(S, 1100, 0.6); [0, S.rr(0.026, 0.036)].forEach((t, k) => S.modes({ t, f: [S.rr(165, 190), S.rr(320, 350), S.rr(590, 640)], d: [0.085, 0.06, 0.035], g: (k ? 0.45 : 0.8) })); });
  D('step_metal', 0.28, 4, -37, (S) => { ferse(S, 1500, 0.5); S.modes({ f: [S.rr(500, 545), 980, 1720, 2900], d: [0.16, 0.13, 0.09, 0.06], g: 0.3, det: 0.03 }); tick(S, 3400, 0.008, 0.2); });
  D('step_snow', 0.2, 4, -35, (S) => { S.noise({ type: 'lp', f0: 900, f1: 300, t60: 0.08, g: 0.5 }); S.grains(22, 0, 0.12, 1.1, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(1300, 5000), q: 1.3, t60: S.rr(0.006, 0.014), g: S.rr(0.3, 0.9) * (1 - u * 0.5) })); });
  D('step_soft', 0.18, 4, -39, (S) => { S.noise({ type: 'lp', f0: 640, f1: 180, t60: 0.07, g: 1 }); S.tone({ f0: 92, f1: 58, t60: 0.06, g: 0.5 }); S.grains(5, 0.008, 0.09, 1, (t) => tick(S, 2400, 0.012, S.rr(0.03, 0.08), t)); });
  D('stepWet', 0.24, 4, -35, (S) => { ferse(S, 1200, 0.5); S.noise({ type: 'bp', f0: 2500, f1: 900, q: 0.8, a: 0.004, t60: 0.08, g: 0.8 }); S.grains(4, 0.02, 0.13, 1, (t) => { const f = S.rx(900, 2100); S.tone({ t, f0: f, f1: f * 1.5, gl: 0.02, t60: 0.035, g: 0.16 }); }); });
  D('land', 0.34, 3, -28, (S) => { S.tone({ f0: 112, f1: 44, gl: 0.025, t60: 0.15, g: 1.1 }); S.noise({ type: 'lp', f0: 1300, f1: 260, t60: 0.08, g: 0.8 }); S.noise({ t: 0.02, type: 'bp', f0: 1500, f1: 900, q: 0.7, a: 0.012, t60: 0.14, g: 0.2 }); });
  D('djump', 0.3, 3, -27, (S) => { S.noise({ type: 'bp', f0: 480, f1: 2700, gl: 0.1, q: 0.9, a: 0.012, t60: 0.15, g: 1 }); S.tone({ f0: 235, f1: 540, gl: 0.04, a: 0.008, t60: 0.1, g: 0.22 }); });
  D('whoosh', 0.42, 3, -26, (S) => { const p = S.rr(0.9, 1.12); S.noise({ type: 'bp', f0: 380 * p, f1: 3000 * p, gl: 0.13, q: 1, a: 0.035, hold: 0.02, t60: 0.2, g: 1 }); S.noise({ type: 'lp', f0: 220, f1: 420, a: 0.04, t60: 0.2, g: 0.7 }); });
  D('throw', 0.24, 3, -27, (S) => { const p = S.rr(0.9, 1.1); S.noise({ type: 'bp', f0: 850 * p, f1: 4200 * p, gl: 0.07, q: 1.2, a: 0.016, t60: 0.1, g: 1 }); });
  D('axe', 0.46, 3, -25, (S) => { const fa = S.rr(15, 18); S.noise({ type: 'bp', f0: 360, f1: 1300, gl: 0.22, q: 1, a: 0.04, hold: 0.12, t60: 0.2, g: 1, am: (t) => 0.45 + 0.55 * Math.abs(Math.sin(TAU * fa * 0.5 * t)) }); S.modes({ f: [1650, 2480], d: 0.1, g: 0.05 }); });
  D('spin', 0.2, 3, -30, (S) => S.noise({ type: 'bp', f0: 1200, f1: 2600, q: 1.2, a: 0.03, t60: 0.12, g: 1 }));
  D('crit', 0.55, 3, -18, (S) => { const b = S.rr(1780, 1960); S.modes({ f: [b, b * 1.51, b * 2.37, b * 3.68], d: [0.28, 0.22, 0.16, 0.1], gs: [0.7, 0.7, 0.55, 0.35], g: 0.5, det: 0.01 }); tick(S, 3000, 0.024, 0.8); S.tone({ f0: 162, f1: 44, gl: 0.025, t60: 0.2, g: 1.15 }); S.noise({ type: 'lp', f0: 1600, f1: 260, t60: 0.08, g: 0.6 }); S.slap(8, 0.24); });
  D('tink', 0.4, 4, -22, (S) => { const b = S.rr(2300, 2620); S.modes({ f: [b, b * 1.52, b * 2.17, b * 3.1], d: [0.2, 0.15, 0.11, 0.08], gs: [0.8, 0.7, 0.5, 0.35], g: 0.7, det: 0.01 }); tick(S, 6200, 0.012, 0.6); thump(S, 240, 120, 0.04, 0.3); });
  D('clank', 0.6, 4, -21, (S) => { const b = S.rr(290, 350); S.modes({ f: [b, b * 1.48, b * 2.61, b * 3.94, b * 5.6, b * 7.9], d: [0.3, 0.28, 0.22, 0.17, 0.12, 0.09], g: 0.6, gs: [0.8, 0.6, 0.7, 0.45, 0.35, 0.22] }); tick(S, 3800, 0.02, 0.6); S.modes({ t: S.rr(0.024, 0.034), f: [b * 1.3, b * 2.2, b * 3.6], d: [0.2, 0.16, 0.1], g: 0.3 }); tick(S, 4400, 0.012, 0.35, 0.028); });
  D('candle', 0.42, 4, -20, (S) => { tick(S, 3600, 0.012, 0.5); S.modes({ f: [1250, 1980, 3120], d: [0.04, 0.034, 0.026], g: 0.35 }); S.modes({ t: 0.008, f: [S.rr(4000, 4600), S.rr(5800, 6500)], d: [0.09, 0.07], g: 0.14 }); S.noise({ t: 0.012, type: 'bp', f0: 2600, f1: 800, q: 0.8, a: 0.008, t60: 0.2, g: 0.6 }); S.grains(4, 0.03, 0.16, 1.2, (t) => S.noise({ t, type: 'bp', f0: S.rx(2400, 5200), q: 3, t60: 0.014, g: 0.35 })); });
  // Wucht: Explosionen, Stein, Türen
  D('explode', 1.1, 3, -13, (S) => { tick(S, 900, 0.03, 0.8); S.tone({ f0: 86, f1: 27, gl: 0.09, t60: 0.75, g: 1.2 }); S.noise({ type: 'lp', f0: 2600, f1: 90, t60: 0.62, g: 1.2, q: 0.7 }); S.noise({ t: 0.05, type: 'bp', f0: 900, f1: 260, q: 0.7, a: 0.03, t60: 0.6, g: 0.5 }); S.grains(22, 0.06, 0.7, 1.4, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(800, 4200), q: 2.5, t60: S.rr(0.012, 0.04), g: S.rr(0.2, 0.6) * (1 - u * 0.7) })); S.sat(1.5); });
  D('boom', 2.3, 2, -12.5, (S) => { S.tone({ f0: 70, f1: 24, gl: 0.16, t60: 1.5, g: 1.2 }); S.noise({ type: 'lp', f0: 760, f1: 38, t60: 1.5, g: 1.4, q: 0.8 }); tick(S, 600, 0.03, 0.4); S.noise({ t: 0.08, type: 'bp', f0: 260, f1: 90, q: 0.8, a: 0.08, t60: 1.5, g: 0.6 }); S.sat(1.4); }, true);
  D('wall', 0.9, 3, -18, (S) => { MAT.stein(S, 1.6); S.grains(24, 0.03, 0.5, 1.5, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(600, 3600), q: 3, t60: S.rr(0.016, 0.04), g: S.rr(0.4, 1) * (1 - u * 0.7) })); S.tone({ f0: 104, f1: 36, gl: 0.03, t60: 0.28, g: 1 }); S.slap(9, 0.2); });
  D('crumble', 0.8, 3, -23, (S) => { S.noise({ type: 'lp', f0: 420, f1: 120, a: 0.01, t60: 0.4, g: 0.9 }); S.grains(26, 0, 0.55, 1.3, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(650, 3800), q: 3.2, t60: S.rr(0.014, 0.036), g: S.rr(0.5, 1.2) * (1 - u * 0.6) })); });
  D('stone', 0.6, 3, -20, (S) => { MAT.stein(S, 1.25); S.grains(10, 0.06, 0.3, 1.2, (t) => S.noise({ t, type: 'bp', f0: S.rx(900, 3600), q: 3, t60: 0.02, g: 0.5 })); });
  D('door', 0.85, 3, -18, (S) => { tick(S, 1500, 0.02, 0.35); S.tone({ f0: 96, f1: 36, gl: 0.035, t60: 0.42, g: 1.15 }); S.noise({ type: 'lp', f0: 1000, f1: 110, t60: 0.24, g: 1 }); S.modes({ f: [S.rr(140, 156), 236, 410, 690], d: [0.2, 0.16, 0.1, 0.06], g: 0.45 }); S.modes({ t: 0.05, f: [1350, 2080, 3300], d: [0.06, 0.05, 0.035], g: 0.14 }); S.noise({ t: 0.09, type: 'bp', f0: 620, f1: 380, q: 1.4, a: 0.05, t60: 0.3, g: 0.16 }); S.grains(5, 0.06, 0.3, 1.2, (t) => S.noise({ t, type: 'bp', f0: S.rx(1200, 3200), q: 3, t60: 0.02, g: 0.12 })); S.slap(11, 0.24); });
  D('latch', 0.3, 3, -25, (S) => [[0, 1], [0.06, 0.75]].forEach(([t, g]) => { const b = S.rr(1750, 2050); S.modes({ t, f: [b, b * 1.46, b * 2.3], d: [0.05, 0.04, 0.03], g: 0.6 * g }); tick(S, 4200, 0.01, 0.5 * g, t); S.tone({ t, f0: 260, f1: 150, t60: 0.03, g: 0.25 * g }); }));
  D('creak', 0.75, 4, -28, (S) => { let t = 0.02; const r0 = S.rr(34, 46), r1 = S.rr(58, 86), b = S.rr(380, 470); while (t < 0.6) { const u = t / 0.6, v = Math.sin(Math.PI * u) * S.rr(0.6, 1); S.modes({ t, f: [b * (1 + u * 0.12), b * 1.83, b * 3.2, b * 5.1], d: [0.034, 0.028, 0.02, 0.012], g: 0.4 * v }); t += S.rr(0.75, 1.3) / (r0 + (r1 - r0) * u); } });
  D('cog', 0.14, 4, -31, (S) => { const b = S.rr(1500, 1900); S.modes({ f: [b, b * 1.7, b * 2.9], d: [0.04, 0.03, 0.02], g: 0.6 }); tick(S, 3600, 0.008, 0.5); thump(S, 220, 130, 0.025, 0.3); });
  D('chain', 0.5, 3, -29, (S) => { S.grains(9, 0, 0.3, 1, (t, k, u) => { const b = S.rx(1900, 3900); S.modes({ t, f: [b, b * 1.53, b * 2.4], d: [0.07, 0.05, 0.035], g: S.rr(0.25, 0.6) * (1 - u * 0.4) }); tick(S, 4200, 0.008, 0.2, t); }); });
  D('shatter', 1.0, 3, -14, (S) => { tick(S, 2600, 0.03, 0.9); TOD.glas(S); });
  D('klack', 0.24, 4, -22, (S) => { const b = S.rr(300, 360); S.modes({ f: [b, b * 1.9, b * 3.1, b * 4.7], d: [0.08, 0.06, 0.04, 0.03], g: 0.8 }); tick(S, 2000, 0.014, 0.4); thump(S, 130, 78, 0.06, 0.5); });
  D('klack2', 0.24, 4, -25, (S) => { const b = S.rr(480, 560); S.modes({ f: [b, b * 2.1, b * 3.7], d: [0.05, 0.04, 0.028], g: 0.7 }); S.noise({ type: 'bp', f0: 2400, f1: 1100, q: 0.9, t60: 0.04, g: 0.5 }); S.grains(4, 0.01, 0.07, 1, (t) => tick(S, 3600, 0.006, 0.14, t)); });
  // Wasser, Schleim, Feuer, Blitz
  D('splash', 0.8, 3, -21, (S) => { S.noise({ type: 'bp', f0: 1500, f1: 480, q: 0.7, a: 0.012, t60: 0.42, g: 1 }); S.noise({ type: 'lp', f0: 380, f1: 150, a: 0.01, t60: 0.26, g: 1 }); S.grains(16, 0.06, 0.5, 1.2, (t, k, u) => { const f = S.rx(700, 2600); S.tone({ t, f0: f, f1: f * 1.6, gl: 0.025, t60: 0.05, g: S.rr(0.06, 0.18) * (1 - u * 0.5) }); }); });
  D('splat', 0.6, 3, -20, (S) => { MAT.schleim(S, 1.3); S.noise({ type: 'lp', f0: 1900, f1: 260, t60: 0.16, g: 0.8 }); S.grains(8, 0.03, 0.3, 1.2, (t) => S.noise({ t, type: 'bp', f0: S.rx(600, 2200), q: 2, t60: 0.03, g: 0.5 })); });
  D('slime', 0.6, 3, -23, (S) => { S.noise({ type: 'lp', f0: 720, f1: 150, a: 0.02, t60: 0.34, g: 0.7 }); S.grains(7, 0, 0.4, 1, (t) => { const f = S.rx(120, 340); S.tone({ t, f0: f, f1: f * 1.7, gl: 0.04, a: 0.008, t60: 0.1, g: 0.5 }); }); });
  D('chomp', 0.36, 3, -19, (S) => { tick(S, 1800, 0.02, 0.6); S.modes({ f: [S.rr(820, 960), 1480, 2300, 3300], d: [0.034, 0.028, 0.02, 0.015], g: 0.8 }); S.noise({ type: 'lp', f0: 1300, f1: 260, t60: 0.1, g: 0.8 }); thump(S, 138, 54, 0.11, 0.9); });
  D('fire', 0.55, 3, -23, (S) => { S.noise({ type: 'bp', f0: 480, f1: 1500, gl: 0.12, q: 0.8, a: 0.025, t60: 0.36, g: 1.2, pink: true }); S.noise({ type: 'lp', f0: 260, a: 0.03, t60: 0.3, g: 0.6 }); S.grains(7, 0.04, 0.36, 1, (t) => tick(S, S.rx(1800, 4200), 0.008, S.rr(0.1, 0.3), t)); });
  D('flameTick', 0.18, 4, -35, (S) => { S.noise({ type: 'bp', f0: 700, f1: 420, q: 0.9, a: 0.015, t60: 0.1, g: 1, pink: true }); S.grains(2, 0, 0.1, 1, (t) => tick(S, 2600, 0.006, 0.25, t)); });
  D('holy', 0.95, 3, -16, (S) => { tick(S, 3400, 0.02, 0.8); S.grains(12, 0, 0.2, 1.4, (t) => S.modes({ t, f: [S.rx(2600, 7600)], d: S.rr(0.05, 0.1), g: S.rr(0.12, 0.3) })); S.noise({ t: 0.03, type: 'bp', f0: 520, f1: 1300, gl: 0.15, q: 0.7, a: 0.04, t60: 0.6, g: 1, pink: true }); S.noise({ t: 0.03, type: 'hp', f0: 5200, a: 0.05, t60: 0.4, g: 0.12 }); });
  D('zap', 0.4, 3, -17, (S) => { let on = 1, nx = 0; S.noise({ type: 'hp', f0: 2600, t60: 0.16, hold: 0.09, g: 1, am: (t) => { if (t >= nx) { on = S.R() < 0.5 ? 1 : 0.05; nx = t + S.rr(0.002, 0.012); } return on; } }); S.tone({ f0: 120, f1: 94, hold: 0.08, t60: 0.12, g: 0.4, sh: 'saw' }); tick(S, 1400, 0.02, 0.8); });
  D('thunder', 3.0, 2, -15, (S) => { S.grains(6, 0, 0.17, 1, (t) => S.noise({ t, type: 'bp', f0: S.rx(700, 3000), q: 0.7, t60: S.rr(0.04, 0.1), g: S.rr(0.5, 1.1) })); let a = 1, z = 1; S.noise({ t: 0.04, type: 'lp', f0: 820, f1: 46, gl: 1.6, a: 0.05, hold: 0.25, t60: 2.2, g: 2.4, q: 0.7, am: () => { if (S.R() < 0.0005) z = S.rr(0.25, 1.25); return (a += (z - a) * 0.0007); } }); S.tone({ t: 0.05, f0: 58, f1: 26, gl: 0.4, a: 0.04, t60: 1.9, g: 0.55 }); S.sat(1.3); }, true);
  // Ungeheuer
  const bogen = (a, b, p = 1) => (u) => Math.pow(Math.min(1, u / a), 1.2) * Math.pow(Math.min(1, Math.max(0, (1 - u) / b)), 1.4) * p; // weicher An- und Abschwung
  // Knurren: tief aus der Brust, schwillt an und fällt ab; keine gleichmäßige Fläche
  D('growl', 1.15, 4, -25, (S) => {
    const p = S.rr(0.9, 1.12), d = S.rr(0.85, 1.05), sp = S.rr(0.28, 0.4), env = (u) => Math.pow(Math.min(1, u / sp), 1.6) * Math.pow(Math.max(0, 1 - Math.max(0, u - sp) / (1 - sp)), 1.5) * (0.82 + 0.18 * Math.sin(TAU * 3.1 * u + p));
    rachen(S, d, { f0: (u) => (44 + 12 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * p, env, jit: 0.14, shim: 0.55, sub: 0.1, oq: 0.5, luft: 0.5, mund: (u) => 0.86 + 0.26 * Math.sin(Math.PI * Math.min(1, u * 1.2)), form: [[190, 170, 2, 0.3], [430, 370, 3.6, 1], [980, 820, 4.5, 1.25], [1750, 1500, 5, 0.85], [2700, 2400, 6, 0.4]] });
    S.noise({ t: 0.05, type: 'bp', f0: 620, f1: 420, q: 0.9, a: 0.2, hold: 0.1, t60: 0.5, g: 0.04, pink: true });
    S.slap(11, 0.16);
  });
  // Brüllen: Ansatz aus der Brust, Maul geht auf (Formanten steigen), Kraft in der Mitte, fällt in ein Grollen zurück
  D('roar', 1.9, 3, -16, (S) => {
    const p = S.rr(0.92, 1.08), d = 1.75, env = (u) => (u < 0.2 ? Math.pow(u / 0.2, 1.3) : Math.pow(Math.max(0, 1 - (u - 0.2) / 0.8), 1.25)) * (0.9 + 0.1 * Math.sin(TAU * 4.3 * u)), mund = (u) => 0.72 + 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.62))), 0.9);
    rachen(S, d, { f0: (u) => (58 + 46 * Math.sin(Math.PI * Math.pow(u, 0.55)) - 14 * u) * p, env, jit: 0.1, shim: 0.4, sub: 0.14, oq: 0.6, luft: (u) => 0.45 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.4)), mund, form: [[260, 220, 2, 0.35], [560, 480, 3.4, 1], [1080, 940, 4.2, 1.3], [1900, 1700, 5, 1], [2900, 2600, 6, 0.55]] });
    rachen(S, d * 0.96, { t: 0.03, f0: (u) => (34 - 7 * u) * p, env: (u) => env(u) * 0.9, jit: 0.16, shim: 0.6, luft: 0.15, form: [[110, 95, 1.6, 0.45], [240, 200, 3, 0.4]] });
    S.noise({ t: 0.08, type: 'bp', f0: 900, f1: 520, q: 0.7, a: 0.2, hold: 0.25, t60: 0.8, g: 0.1, pink: true });
    S.sat(1.25); S.slap(17, 0.2);
  }, true);
  // Jaguar vor dem Sprung: kurzes, heiseres „Hhrrr“ – mehr Atem als Ton, leise
  D('panther', 0.62, 4, -30, (S) => {
    const p = S.rr(0.92, 1.12), d = S.rr(0.46, 0.54), env = bogen(0.22, 0.62);
    rachen(S, d, { f0: (u) => (62 - 14 * u) * p, env, jit: 0.16, shim: 0.6, sub: 0.08, oq: 0.45, luft: 1.1, mund: (u) => 0.95 + 0.25 * Math.sin(Math.PI * u), form: [[260, 220, 2.2, 0.3], [620, 520, 3.6, 0.9], [1350, 1150, 4.5, 0.95], [2500, 2100, 4.5, 0.4]] });
    S.noise({ type: 'bp', f0: 1500, f1: 900, gl: 0.3, q: 0.9, a: 0.09, hold: 0.06, t60: 0.28, g: 0.09, pink: true }); S.slap(9, 0.14);
  });
  // Ahnenbild: hinter der Leinwand atmet jemand; der Rahmen knarrt dazu
  D('raunen', 1.5, 3, -33, (S) => {
    const f = S.rr(0.92, 1.08); S.noise({ type: 'bp', f0: 520 * f, f1: 760 * f, gl: 0.5, q: 2.2, a: 0.42, hold: 0.08, t60: 0.7, g: 0.8, pink: true }); S.noise({ t: 0.1, type: 'bp', f0: 1250 * f, f1: 1700 * f, gl: 0.5, q: 3, a: 0.36, hold: 0.04, t60: 0.6, g: 0.28 });
    S.tone({ t: 0.16, f0: 92 * f, f1: 78 * f, gl: 0.5, a: 0.3, hold: 0.2, t60: 0.6, g: 0.05, vib: [5, 0.02] });
    let t = 0.5; const b = S.rr(300, 360); while (t < 0.95) { S.modes({ t, f: [b, b * 1.83, b * 3.1], d: [0.03, 0.024, 0.016], g: 0.05 * S.rr(0.4, 1) }); t += S.rr(0.02, 0.05); }
  });
  // Dampf, Gas, Schlange: kurzes Zischen mit rundem Anfang, ohne schneidende Höhen
  D('hiss', 0.8, 4, -27, (S) => {
    const p = S.rr(0.92, 1.1); S.noise({ type: 'bp', f0: 3000 * p, f1: 2100 * p, gl: 0.3, q: 0.7, a: 0.02, hold: 0.1, t60: 0.5, g: 0.8 }); S.noise({ t: 0.01, type: 'bp', f0: 5200 * p, f1: 3600 * p, gl: 0.25, q: 0.8, a: 0.015, hold: 0.04, t60: 0.32, g: 0.35 });
    S.noise({ type: 'bp', f0: 700, f1: 420, q: 0.8, a: 0.012, t60: 0.22, g: 0.5, pink: true }); tick(S, 1400, 0.018, 0.2);
  });
  D('flap', 0.34, 4, -33, (S) => [0, S.rr(0.1, 0.125)].forEach((t, k) => { S.noise({ t, type: 'bp', f0: 620, f1: 260, q: 0.8, a: 0.014, t60: 0.09, g: k ? 0.8 : 1 }); S.noise({ t: t + 0.012, type: 'bp', f0: 1900, f1: 1100, q: 0.9, a: 0.008, t60: 0.05, g: 0.3 }); }));
  D('page', 0.28, 4, -29, (S) => { S.noise({ type: 'bp', f0: 1500, f1: 4200, gl: 0.12, q: 0.8, a: 0.03, t60: 0.12, g: 0.4 }); S.grains(18, 0, 0.17, 1, (t) => S.noise({ t, type: 'hp', f0: S.rx(1800, 4200), t60: S.rr(0.006, 0.018), g: S.rr(0.1, 0.4) })); });
  // Würze (js/wuerze.js): Kegel, Steinkugel, Spiegel, Vorhang, Dampf, „PSSST!“
  D('kegel', 0.5, 4, -20, (S) => { MAT.holz(S, 0.82); const b = S.rr(820, 960); S.modes({ t: 0.003, f: [b, b * 1.72, b * 2.6, b * 3.9], d: [0.07, 0.05, 0.036, 0.026], g: 0.5 }); tick(S, 3000, 0.012, 0.4); S.grains(3, 0.07, 0.2, 1, (t) => { const f = S.rx(620, 1300); S.modes({ t, f: [f, f * 1.9], d: [0.05, 0.03], g: S.rr(0.1, 0.24) }); }); });
  D('rollen', 0.36, 4, -31, (S) => { S.noise({ type: 'lp', f0: 230, f1: 170, a: 0.05, hold: 0.08, t60: 0.16, g: 1.2, am: (t) => 0.7 + 0.3 * Math.sin(TAU * 17 * t) }); S.tone({ f0: 62, f1: 52, a: 0.04, hold: 0.08, t60: 0.14, g: 0.5 }); S.grains(6, 0, 0.24, 1, (t) => S.noise({ t, type: 'bp', f0: S.rx(500, 1500), q: 3, t60: 0.02, g: S.rr(0.1, 0.3) })); });
  // Kammern: Lichtschleier vor dem Tor teilt sich; Reise durch den Wirbel
  D('schleier', 0.7, 3, -33, (S) => { const p = S.rr(0.94, 1.06); S.noise({ type: 'bp', f0: 900 * p, f1: 4200 * p, gl: 0.34, q: 1.4, a: 0.12, hold: 0.04, t60: 0.34, g: 0.5 }); S.grains(16, 0.02, 0.42, 0.9, (t, k, u) => { const f = [1047, 1319, 1568, 2093][k & 3] * p * (1 + u * 0.02); S.modes({ t, f: [f, f * 2.01, f * 3.02], d: [S.rr(0.14, 0.26), 0.09, 0.05], g: S.rr(0.1, 0.24) * (1 - u * 0.4) }); }); });
  D('warp', 1.7, 2, -21, (S) => {
    S.noise({ type: 'bp', f0: 180, f1: 2600, gl: 0.95, q: 1.3, a: 0.75, hold: 0.06, t60: 0.5, g: 1, am: (t) => 0.62 + 0.38 * Math.sin(TAU * (4 + t * 9) * t) });
    S.noise({ type: 'lp', f0: 140, f1: 420, gl: 0.9, a: 0.6, hold: 0.1, t60: 0.5, g: 0.8 });
    [[110, 1], [165, 0.6], [220.8, 0.5]].forEach(([f, g]) => S.tone({ f0: f, f1: f * 4, gl: 0.95, a: 0.5, hold: 0.25, t60: 0.5, g: 0.2 * g }));
    S.grains(30, 0.1, 0.9, 0.7, (t, k, u) => { const f = S.rx(1200, 3000) * (1 + u); S.modes({ t, f: [f, f * 1.5], d: [0.07, 0.04], g: S.rr(0.05, 0.14) * u }); });
    [523.3, 659.3, 784, 1046.5, 1568].forEach((f, i) => S.modes({ t: 0.86 + i * 0.045, f: [f, f * 2, f * 3.01], d: [0.8, 0.5, 0.3], gs: [1, 0.3, 0.12], g: 0.2 }));
    S.slap(11, 0.24);
  });
  D('glass', 1.3, 3, -23, (S) => { const b = S.rr(1180, 1290); S.modes({ f: [b, b * 1.5, b * 2.01, b * 2.98, b * 4.2, b * 5.6], d: [1.1, 0.9, 0.7, 0.5, 0.36, 0.24], gs: [0.7, 0.4, 0.6, 0.4, 0.28, 0.2], g: 0.45, det: 0.004 }); tick(S, 6400, 0.02, 0.5); S.noise({ type: 'hp', f0: 5200, a: 0.01, t60: 0.12, g: 0.16 }); });
  D('rip', 1.1, 2, -18, (S) => { S.grains(46, 0, 0.5, 0.8, (t, k, u) => S.noise({ t, type: 'bp', f0: S.rx(1300, 2600) * (1 + u), q: 1.6, t60: S.rr(0.012, 0.03), g: S.rr(0.4, 1) * (0.5 + u * 0.7) })); S.noise({ type: 'bp', f0: 1500, f1: 3400, gl: 0.4, q: 0.9, a: 0.03, hold: 0.36, t60: 0.1, g: 0.4 }); S.noise({ t: 0.46, type: 'lp', f0: 900, f1: 180, a: 0.02, t60: 0.5, g: 1 }); thump(S, 120, 52, 0.2, 0.2, 0.05); });
  D('steam', 1.7, 2, -18, (S) => { S.noise({ type: 'hp', f0: 1700, f1: 3600, gl: 0.3, a: 0.03, hold: 0.4, t60: 1.1, g: 0.8 }); S.noise({ type: 'bp', f0: 620, f1: 380, q: 0.7, a: 0.02, hold: 0.2, t60: 0.9, g: 0.9, pink: true }); S.tone({ f0: 96, f1: 58, gl: 0.1, a: 0.01, t60: 0.5, g: 0.6 }); S.tone({ t: 0.05, f0: 2250, f1: 2080, gl: 0.6, a: 0.08, hold: 0.25, t60: 0.6, g: 0.05, vib: [7, 0.006] }); });
  D('psst', 1.25, 2, -17, (S) => { tick(S, 700, 0.02, 0.9); S.noise({ type: 'lp', f0: 900, f1: 300, t60: 0.05, g: 0.8 }); S.noise({ t: 0.05, type: 'bp', f0: 5600, f1: 6600, q: 1.5, a: 0.04, hold: 0.56, t60: 0.2, g: 1.2 }); S.noise({ t: 0.05, type: 'hp', f0: 7600, a: 0.05, hold: 0.5, t60: 0.2, g: 0.4 }); tick(S, 3400, 0.03, 0.9, 0.82); S.noise({ t: 0.82, type: 'bp', f0: 3600, f1: 2200, q: 1, t60: 0.06, g: 0.6 }); });
  // Menü und Glocke
  D('select', 0.16, 2, -33, (S) => { S.modes({ f: [880, 1762, 2648, 4420], d: [0.085, 0.06, 0.045, 0.03], gs: [1, 0.5, 0.3, 0.16], g: 0.7, det: 0.003 }); tick(S, 4200, 0.006, 0.35); thump(S, 300, 170, 0.03, 0.35); });
  D('tick', 0.1, 2, -35, (S) => { S.modes({ f: [1760, 2890], d: [0.04, 0.03], g: 0.6, det: 0.004 }); tick(S, 5200, 0.005, 0.4); });
  D('bell', 4.4, 1, -15, (S) => { const b = 98; tick(S, 1800, 0.03, 0.25); S.modes({ f: [b, b * 2, b * 2.39, b * 3, b * 4, b * 5.1, b * 5.42, b * 6.06, b * 8.1, b * 10.7], d: [5.2, 4.4, 3.4, 2.6, 2.9, 1.6, 1.4, 1.2, 0.8, 0.5], gs: [0.55, 0.9, 0.62, 0.4, 0.75, 0.26, 0.22, 0.2, 0.14, 0.08], g: 0.5, det: 0.0012 }); }, true);
  const NAMES = Object.keys(DEF);
  function render(name, v, sr) {
    const d = DEF[name]; if (!d) return null;
    const rate = d[4] ? Math.round(sr / 2) : sr, S = synth(rate, d[0], hash(name) + v * 7919);
    d[3](S, v); return { rate, data: finish(S, d[2]) };
  }

  // ---------------- Raum-Impulsantworten ----------------
  // dim [Breite, Höhe, Tiefe] in Metern, rt = Nachhallzeit (s), lo/hi = Faktor für Tiefen/Höhen, spaet = Energie der Hallfahne je
  // Energie der frühen Reflexionen, echo = [[Abstand s, Stärke]] ferner Wände (Hof, Schlucht). Energie je Kanal = 1.
  function room(P, sr) {
    const len = Math.min(3.3, Math.max(0.35, P.rt * 0.92 + 0.12)), n = Math.floor(sr * len), L = new Float32Array(n), Q = new Float32Array(n), R = rng(hash(JSON.stringify(P)));
    const [lx, ly, lz] = P.dim, V = lx * ly * lz, Sf = 2 * (lx * ly + ly * lz + lx * lz), c = 343;
    const beta = Math.max(0.35, Math.min(0.96, Math.exp(-L60 * (4 * V / Sf) / (c * P.rt)))), tmix = Math.max(0.022, Math.min(0.12, 0.0013 * Math.sqrt(V) + 0.012));
    const s = [lx * 0.36, Math.min(1.5, ly * 0.4), lz * 0.42], l = [lx * 0.6, Math.min(1.6, ly * 0.42), lz * 0.56], d0 = Math.hypot(s[0] - l[0], s[1] - l[1], s[2] - l[2]);
    let eE = 0;
    const put = (arr, i, v, w) => { const a = Math.min(0.32, 0.07 * w); if (i > 1 && i < n - 2) { arr[i] += v * (1 - 2 * a); arr[i - 1] += v * a; arr[i + 1] += v * a; } };
    const M = 3;
    for (let nx = -M; nx <= M; nx++) for (let ny = -M; ny <= M; ny++) for (let nz = -M; nz <= M; nz++) for (let p = 0; p < 8; p++) {
      const px = p & 1, py = p >> 1 & 1, pz = p >> 2, o = Math.abs(nx - px) + Math.abs(nx) + Math.abs(ny - py) + Math.abs(ny) + Math.abs(nz - pz) + Math.abs(nz); if (!o || o > 5) continue;
      const x = (1 - 2 * px) * s[0] + 2 * nx * lx - l[0], y = (1 - 2 * py) * s[1] + 2 * ny * ly - l[1], z = (1 - 2 * pz) * s[2] + 2 * nz * lz - l[2], dd = Math.hypot(x, y, z), t = (dd - d0) / c + (P.pre || 0);
      if (t <= 0.0012 || t > tmix * 1.5) continue;
      const g = Math.pow(beta, o) * d0 / dd * (t > tmix ? 1 - (t - tmix) / (tmix * 0.5) : 1) * (R() < 0.5 ? -1 : 1), pan = Math.max(-1, Math.min(1, x / dd)) * 0.85, i = Math.floor(t * sr * (1 + (R() - 0.5) * 0.01));
      const gl = g * Math.sqrt(0.5 * (1 - pan)), gr = g * Math.sqrt(0.5 * (1 + pan)); put(L, i, gl, o); put(Q, i + Math.floor(R() * 14), gr, o); eE += gl * gl + gr * gr;
    }
    (P.echo || []).forEach(([t, g], k) => { for (let j = 0; j < 26; j++) { const i = Math.floor((t + R() * 0.012) * sr), v = g * (R() * 2 - 1) * 0.5; put(L, i, v * (k & 1 ? 0.45 : 1), 4); put(Q, i + 9, v * (k & 1 ? 1 : 0.45), 4); eE += v * v; } });
    // Hallfahne: vier steil getrennte Bänder mit eigener Abklingzeit (Höhen sterben zuerst), Tiefen teils gleichphasig, weich eingeblendet
    const T = [new Float32Array(n), new Float32Array(n)], i0 = Math.floor((tmix * 0.35 + (P.pre || 0)) * sr), fade = Math.max(1, Math.floor(tmix * 0.8 * sr)), rtH = P.rt * (P.hi || 0.5); let eL = 0;
    [[90, 380, P.rt * (P.lo || 1.15), 0.9], [380, 2600, P.rt, 1], [2600, 7000, rtH, 1], [7000, 0, rtH * 0.6, 0.8]].forEach(([f0, f1, rt, g], k) => {
      const com = k ? null : new Float32Array(n - i0); if (com) for (let i = 0; i < com.length; i++) com[i] = R() * 2 - 1;
      for (let ch = 0; ch < 2; ch++) {
        const x = new Float32Array(n - i0); for (let i = 0; i < x.length; i++) x[i] = com ? (R() * 2 - 1) * 0.8 + com[i] * 0.6 : R() * 2 - 1;
        for (let r = 0; r < 2; r++) { bq(x, 'hp', f0, sr); if (f1) bq(x, 'lp', f1, sr); }
        const dk = Math.exp(-L60 / (rt * sr)), y = T[ch]; let e = g; for (let i = 0; i < x.length; i++) { const f = i < fade ? i / fade : 1; y[i0 + i] += x[i] * e * f * f * (3 - 2 * f); e *= dk; }
      }
    });
    for (let i = 0; i < n; i++) eL += T[0][i] * T[0][i] + T[1][i] * T[1][i];
    const kL = Math.sqrt((P.spaet === undefined ? 2 : P.spaet) * Math.max(eE, 1e-6) / (eL || 1)); let e = 0;
    for (let i = 0; i < n; i++) { L[i] += T[0][i] * kL; Q[i] += T[1][i] * kL; e += L[i] * L[i] + Q[i] * Q[i]; }
    const k = Math.sqrt(2 / (e || 1)), fo = Math.floor(0.05 * sr); for (let i = 0; i < n; i++) { const w = i > n - fo ? (n - i) / fo : 1; L[i] *= k * w; Q[i] *= k * w; }
    return [L, Q];
  }

  return { synth, rng, hash, loud, kw, finish, render, room, DEF, NAMES, MATS, TAU, L60 };
})();
if (typeof module !== 'undefined') module.exports = Klangwerk;
// Als Worker: Aufträge der Reihe nach rechnen, Ergebnisse ohne Kopie zurückgeben
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  // Orchester (js/orchester.js) kommt beim Start dazu; fehlt die Datei, bleibt die Musik bei den alten Stimmen
  const orchester = () => { try { if (typeof Orchester === 'undefined') importScripts('orchester.js' + (self.location.search || '')); return { normal: Orchester.meta(false), spar: Orchester.meta(true) }; } catch (err) { return null; } };
  self.onmessage = (e) => {
    const m = e.data;
    try {
      if (m.k === 'names') { const o = {}; Klangwerk.NAMES.forEach(n => { o[n] = Klangwerk.DEF[n][1]; }); self.postMessage({ id: m.id, vars: o, inst: orchester() }); return; }
      if (m.k === 'inst') { orchester(); const r = Orchester.render(m.n, m.m, m.spar); self.postMessage({ id: m.id, data: r.data, rate: r.rate, f: r.f, ls: r.ls, le: r.le }, [r.data.buffer]); return; }
      if (m.k === 'sfx') { const r = Klangwerk.render(m.n, m.v, m.sr); self.postMessage({ id: m.id, data: r.data, rate: r.rate }, [r.data.buffer]); return; }
      if (m.k === 'room') { const r = Klangwerk.room(m.P, m.sr); self.postMessage({ id: m.id, L: r[0], R: r[1] }, [r[0].buffer, r[1].buffer]); return; }
      self.postMessage({ id: m.id, fehler: 'unbekannt' });
    } catch (err) { self.postMessage({ id: m.id, fehler: String(err && err.message || err) }); }
  };
}
