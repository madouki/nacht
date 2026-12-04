// Orchester: gerechnete Instrumente für die Musik (Option MUSIK: ORCHESTER). Läuft im Klang-Worker (js/klangwerk.js lädt diese Datei)
// und genauso in Node (Prüfwerkzeuge). Keine Aufnahmen – jedes Instrument entsteht aus seiner Bauweise:
//  · gestrichen, geblasen, gesungen, Pfeifen (Geige, Streicher, Bass, Flöte, Horn, Chor, Orgel): Teiltöne, gefärbt vom Körper des
//    Instruments. Schwankt die Tonhöhe (Vibrato), wandern die Teiltöne durch die Resonanzen des Körpers und werden mal lauter, mal
//    leiser – das macht den Klang lebendig. Alles, was sich bewegt, wiederholt sich genau nach L Sekunden: der Ausschnitt [A, A+L)
//    läuft nahtlos in Schleife, solange der Ton gehalten wird.
//  · gezupft (Cembalo, Harfe, Pizzicato): schwingende Saite (Karplus-Strong) mit Resonanzboden, klingt von selbst aus.
//  · geschlagen (Pauke, Celesta): Eigenschwingungen von Fell und Stahlplatte.
// Jede Probe kommt auf dieselbe Lautheit (−20 dB, K-bewertet). f = genaue Tonhöhe der Probe (für die Abspielrate), ls/le = Schleife (s).
'use strict';
const Orchester = (() => {
  const TAU = Math.PI * 2, L60 = Math.log(1000);
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; // weicher Übergang 0 → 1

  // Instrumente: Tonumfang (MIDI) wie in den Liedern, Abtastrate, Schleifenlänge L und Einschwingzeit A (s) bzw. Länge der Probe (one)
  const INST = {
    geige: { lo: 57, hi: 100, sr: 32000, L: 0.5, A: 0.25 },     // Melodie (p1): kleine Geigengruppe
    streicher: { lo: 45, hi: 93, sr: 24000, L: 1, A: 0.35 },    // str: Streichergruppe, Körper nach Lage (Cello … Geige)
    bass: { lo: 28, hi: 59, sr: 16000, L: 0.5, A: 0.3 },        // tri, lange Töne: Celli und Kontrabässe gestrichen
    chor: { lo: 43, hi: 85, sr: 24000, L: 1, A: 0.45 },         // pad: Chor „Aah“
    floete: { lo: 57, hi: 99, sr: 24000, L: 1, A: 0.3 },
    horn: { lo: 55, hi: 82, sr: 24000, L: 0.25, A: 0.2 },       // brs: weiche Hörner statt Trompeten
    orgel: { lo: 31, hi: 77, sr: 24000, L: 0.5, A: 0.15 },      // org: Pfeifenorgel des Grafen
    cembalo: { lo: 49, hi: 92, sr: 24000, len: 0.9, one: true }, // p2: zweite Stimme
    pizz: { lo: 28, hi: 59, sr: 16000, len: 0.7, one: true },   // tri, kurze Töne
    harfe: { lo: 55, hi: 80, sr: 24000, len: 1.6, one: true },
    celesta: { lo: 79, hi: 99, sr: 24000, len: 1.8, one: true }, // glk
    pauke: { lo: 35, hi: 48, sr: 16000, len: 2, one: true },
  };
  // Grundtöne der Proben: alle 6 Halbtöne (beim Abspielen höchstens ± 3 verschoben), im Spar-Modus alle 9
  function roots(n, spar) { const d = INST[n], st = spar ? 9 : 6, h = Math.floor(st / 2), r = []; for (let m = d.lo + h; m - h <= d.hi - 2; m += st) r.push(m); return r; }

  // ---------------- Lautheit (K-Bewertung wie im Klangwerk) ----------------
  function biquad(x, b0, b1, b2, a1, a2) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
  function kw(x, sr) {
    const A = Math.pow(10, 4 / 40), w = TAU * 1500 / sr, c = Math.cos(w), al = Math.sin(w) / 2 * Math.SQRT2, sq = 2 * Math.sqrt(A) * al, a0 = (A + 1) - (A - 1) * c + sq;
    let y = biquad(x, A * ((A + 1) + (A - 1) * c + sq) / a0, -2 * A * ((A - 1) + (A + 1) * c) / a0, A * ((A + 1) + (A - 1) * c - sq) / a0, 2 * ((A - 1) - (A + 1) * c) / a0, ((A + 1) - (A - 1) * c - sq) / a0);
    const w2 = TAU * 38 / sr, c2 = Math.cos(w2), al2 = Math.sin(w2), d0 = 1 + al2;
    return biquad(y, (1 + c2) / 2 / d0, -(1 + c2) / d0, (1 + c2) / 2 / d0, -2 * c2 / d0, (1 - al2) / d0);
  }
  const powIn = (y, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += y[i] * y[i]; return s / Math.max(1, i1 - i0); };
  function loudest(y, n) { let s = 0, best = 0; for (let i = 0; i < y.length; i++) { s += y[i] * y[i]; if (i >= n) s -= y[i - n] * y[i - n]; if (s > best) best = s; } return best / n; }

  // ---------------- Frequenzgänge ----------------
  // Als Tabelle 0 … sr/2 (2048 Schritte, linear gelesen), gebaut aus Resonanzen und Flanken in dB
  function curve(sr, fn) { const n = 2048, T = new Float32Array(n + 2), df = sr / 2 / n; for (let i = 0; i <= n + 1; i++) T[i] = Math.pow(10, fn(Math.max(1, i * df)) / 20); return { T, k: n / (sr / 2) }; }
  const at = (C, f) => { const x = f * C.k, i = x | 0; if (i >= C.T.length - 1) return 0; return C.T[i] + (C.T[i + 1] - C.T[i]) * (x - i); };
  const res = (f, fc, q, g) => g / (1 + q * q * (f / fc - fc / f) * (f / fc - fc / f)); // Resonanz (dB) um fc
  const lp = (f, fc, s) => (f > fc ? -s * Math.log2(f / fc) : 0); // fällt um s dB je Oktave über fc
  const hp = (f, fc, s) => (f < fc ? -s * Math.log2(fc / f) : 0);
  // Geigenkörper (Messungen von Jansson und Bissinger): Luftresonanz A0, die Holzresonanzen B1− und B1+, eine Senke um 1,1 kHz,
  // der „Brückenberg“ um 2,5 kHz, darüber Abfall; dazu viele kleine Resonanzen – jedes Instrument hat andere. s < 1: größere Körper
  function geigenKoerper(s, R) {
    const fein = []; for (let i = 0; i < 34; i++) fein.push([700 * s * Math.pow(9, R()), 14 + R() * 22, R() < 0.62 ? 1.5 + R() * 4.5 : -1 - R() * 3]);
    const ws = Math.sqrt(s);
    return (f) => {
      let d = res(f, 275 * s, 7, 7) + res(f, 465 * s, 9, 8) + res(f, 545 * s, 9, 7) + res(f, 1150 * s, 1.6, -4) + res(f, 2500 * ws, 1.3, 7) + lp(f, 4200 * ws, 14) + hp(f, 230 * s, 12);
      for (let i = 0; i < fein.length; i++) d += res(f, fein[i][0], fein[i][1], fein[i][2]);
      return d;
    };
  }
  // Körpergröße nach Lage: Kontrabass 0.3, Cello 0.45, Bratsche 0.85, Geige 1
  const groesse = (m) => { const P = [[28, 0.27], [36, 0.3], [48, 0.45], [60, 0.85], [67, 1]]; if (m <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (m <= P[i][0]) { const u = (m - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] * Math.pow(P[i][1] / P[i - 1][1], u); } return 1; };
  // Gestrichene Saite (Helmholtz-Bewegung): Teiltöne wie 1/k, dazu Kerben bei Vielfachen von 1/β (dort steht der Bogen auf einem Knoten)
  const gestrichen = (beta, tilt) => (k) => { const x = k * beta, n = Math.round(x); return Math.pow(k, -1 - tilt) * (n >= 1 ? 1 - 0.82 * Math.exp(-((x - n) / 0.13) * ((x - n) / 0.13)) : 1); };

  // ---------------- Filter ----------------
  function coef(type, fc, q, sr) { // RBJ-Biquad; bp mit 0 dB in der Mitte
    const w = TAU * Math.min(fc, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (type === 'lp') return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0];
    if (type === 'hp') return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - al) / a0];
    return [al / a0, 0, -al / a0, -2 * c / a0, (1 - al) / a0];
  }
  function filt(x, C, s, out) { const [b0, b1, b2, a1, a2] = C; let [x1, x2, y1, y2] = s; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; out[i] = y; } s[0] = x1; s[1] = x2; s[2] = y1; s[3] = y2; return out; }
  // Rauschen, n Abtastungen, gefiltert; loop: im Kreis gefiltert (zwei Durchläufe, der zweite zählt) – wiederholt sich dann nahtlos
  function rauschen(n, sr, nz, R, loop) {
    const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R() * 2 - 1;
    const C = coef(nz.type || 'bp', nz.f, nz.q || 0.7, sr), s = [0, 0, 0, 0], y = new Float32Array(n);
    if (loop) filt(x, C, s, y); filt(x, C, s, y);
    if (nz.f2) { const C2 = coef('bp', nz.f2, nz.q || 0.7, sr), s2 = [0, 0, 0, 0], y2 = new Float32Array(n); if (loop) filt(x, C2, s2, y2); filt(x, C2, s2, y2); for (let i = 0; i < n; i++) y[i] += y2[i] * 0.7; }
    const r = Math.sqrt(powIn(y, 0, n)) || 1; for (let i = 0; i < n; i++) y[i] /= r;
    return y;
  }

  // ---------------- Gehaltene Töne ----------------
  // o: sr, f (Ziel), A, L, fmax, voices: [{ vr Vibrato (Hz), vd Tiefe (Anteil), v0/v1 Vibrato setzt ein / ist voll (s), ph, am Lautstärke-
  //    schwankung mit dem Vibrato (ak: höhere Teiltöne schwanken mehr), src(k) Quelle, body Frequenzgang, g, dr Wandern der Tonhöhe }],
  //    env(t) Lautstärke beim Einsatz, bright(k, t) Einsatz der Teiltöne, scoop(t) Tonhöhe beim Einsatz – alle drei ab A genau 1 bzw. 0;
  //    noise: [{ lvl (Dauerrauschen) | burst (nur beim Einsatz, tau), type, f, q }]
  function sustain(o, R) {
    const sr = o.sr, B = 16, Ls = Math.round(o.L * sr), As = Math.ceil(o.A * sr / B) * B, N = As + Ls, len = N + 2, Lx = Ls / sr, out = new Float32Array(len);
    const q = (f) => Math.max(1, Math.round(f * Lx)) / Lx; // Frequenzen, die in L ganz aufgehen
    const f0 = q(o.f), env = new Float32Array(len), sc = new Float32Array(len);
    for (let i = 0; i < len; i++) { const t = i / sr; env[i] = t >= o.A ? 1 : o.env(t); sc[i] = o.scoop && t < o.A ? o.scoop(t) : 0; }
    for (const v of o.voices) {
      const vr = v.vr ? Math.max(1, Math.round(v.vr * Lx)) / Lx : 0, vd = vr ? v.vd : 0, K = Math.max(1, Math.floor(Math.min(o.fmax, sr * 0.46) / (f0 * (1 + 2 * vd))));
      const th = new Float64Array(K), sa = new Float64Array(K), amk = new Float64Array(K), ck = new Float64Array(K), sk = new Float64Array(K);
      for (let k = 0; k < K; k++) { th[k] = R() * TAU; sa[k] = v.src(k + 1); amk[k] = (v.am || 0) * Math.pow(k + 1, v.ak || 0); }
      const dr = v.dr || 0, D = [[1 / Lx, R() * TAU, dr], [2 / Lx, R() * TAU, dr * 0.6], [3 / Lx, R() * TAU, dr * 0.4]];
      let ph = R() * TAU;
      for (let i0 = 0; i0 < len; i0 += B) {
        const t0 = i0 / sr, ve = vr ? (t0 >= o.A ? 1 : ss((t0 - v.v0) / Math.max(1e-3, v.v1 - v.v0))) : 0, vs0 = vr ? Math.sin(TAU * vr * t0 + v.ph) : 0;
        let d0 = 0; for (const [fr, p, a] of D) d0 += a * Math.sin(TAU * fr * t0 + p);
        const fi = f0 * (1 + vd * ve * vs0 + d0 + sc[i0]);
        for (let k = 0; k < K; k++) {
          const fk = fi * (k + 1);
          const a = fk < sr * 0.47 ? sa[k] * at(v.body, fk) * (o.bright && t0 < o.A ? o.bright(k + 1, t0) : 1) * (1 + amk[k] * ve * vs0) : 0;
          ck[k] = a * Math.cos(th[k]); sk[k] = a * Math.sin(th[k]);
        }
        const i1 = Math.min(len, i0 + B);
        for (let i = i0; i < i1; i++) {
          const t = i / sr; let fr = 1 + sc[i];
          if (vr) fr += vd * (t >= o.A ? 1 : ss((t - v.v0) / Math.max(1e-3, v.v1 - v.v0))) * Math.sin(TAU * vr * t + v.ph);
          if (dr) fr += dr * Math.sin(TAU * D[0][0] * t + D[0][1]) + D[1][2] * Math.sin(TAU * D[1][0] * t + D[1][1]) + D[2][2] * Math.sin(TAU * D[2][0] * t + D[2][1]);
          const c = Math.cos(ph), s = Math.sin(ph); let zr = c, zi = s, y = 0;
          for (let k = 0; k < K; k++) { y += ck[k] * zi + sk[k] * zr; const nr = zr * c - zi * s; zi = zr * s + zi * c; zr = nr; }
          out[i] += y * env[i] * v.g;
          ph += TAU * f0 * fr / sr; if (ph > TAU) ph -= TAU;
        }
      }
    }
    const ton = Math.sqrt(powIn(out, As, N)) || 1; // Rauschpegel bezogen auf den Ton
    for (const nz of o.noise || []) {
      if (nz.burst) { const y = rauschen(As, sr, nz, R, false); for (let i = 0; i < As; i++) { const t = i / sr; out[i] += nz.burst * ton * y[i] * Math.exp(-t / nz.tau) * (1 - ss((t - 0.6 * o.A) / (0.4 * o.A))) * ss(t / 0.002); } }
      else { const y = rauschen(Ls, sr, nz, R, true); for (let i = 0; i < len; i++) out[i] += nz.lvl * ton * y[i % Ls] * env[i]; }
    }
    return { data: out, f: f0, ls: As, le: N };
  }

  // ---------------- Gezupfte Saite ----------------
  // Karplus-Strong mit Feinstimmung (Jaffe/Smith): Verzögerung von einer Periode, darin ein Verlustfilter (Höhen sterben schneller,
  // t60lo = Abklingzeit des Grundtons, t60hi = bei 4 kHz) und ein Allpass für den Bruchteil einer Abtastung. Anfangsform: die Neigung
  // der gezupften Saite – ein Rechteck so breit wie die Zupfstelle β (Teiltöne ~ sin(kπβ)/k, Lücken bei Vielfachen von 1/β), durch die
  // Härte von Plektrum oder Finger (bright) geglättet, dazu ein wenig Rauschen
  function saite(out, o, R) {
    const sr = o.sr, f = o.f, P = sr / f, N = out.length, rho = Math.pow(10, -3 / (f * o.t60lo));
    const w = TAU * Math.min(4000, sr * 0.4) / sr, tgt = Math.min(1, Math.pow(10, -3 / (f * o.t60hi)) / rho);
    const c = clamp((1 - tgt * tgt) / (2 * (1 - Math.cos(w))), 0, 0.25), b = (1 - Math.sqrt(1 - 4 * c)) / 2;
    let D = Math.floor(P - b - 0.1); if (D < 2) D = 2; const fr = P - b - D, C = (1 - fr) / (1 + fr);
    const buf = new Float64Array(D), lpA = Math.exp(-TAU * (300 + 9000 * o.bright * o.bright) / sr), M = Math.max(1, Math.round(o.beta * D));
    for (let i = 0; i < D; i++) buf[i] = (i < M ? 1 : 0) + 0.12 * (R() * 2 - 1);
    let z = 0, mean = 0; for (let r = 0; r < 3; r++) for (let i = 0; i < D; i++) { z = (1 - lpA) * buf[i] + lpA * z; if (r === 2) { buf[i] = z; mean += z / D; } }
    for (let i = 0; i < D; i++) buf[i] -= mean;
    let p = 0, x1 = 0, ax = 0, ay = 0;
    for (let n = Math.round((o.delay || 0) * sr); n < N; n++) {
      const x = buf[p], l = rho * ((1 - b) * x + b * x1); x1 = x;
      const y = C * l + ax - C * ay; ax = l; ay = y;
      buf[p] = y; p = p + 1 === D ? 0 : p + 1;
      out[n] += x * o.g;
    }
  }
  // Resonanzboden: parallele Resonanzen [f, Güte, dB] auf das trockene Signal
  function boden(out, sr, peaks) {
    const dry = Float32Array.from(out), y = new Float32Array(out.length);
    for (const [fc, q, gdb] of peaks) { if (fc > sr * 0.45) continue; const g = Math.pow(10, gdb / 20) - 1; filt(dry, coef('bp', fc, q, sr), [0, 0, 0, 0], y); for (let i = 0; i < out.length; i++) out[i] += g * y[i]; }
  }
  const ausblenden = (out, sr, s) => { const n = Math.min(out.length, Math.round(s * sr)); for (let i = 0; i < n; i++) out[out.length - 1 - i] *= ss(i / n); };
  // kurzer Anschlag (Plektrum, Fingerkuppe, Filzschlegel): gefiltertes Rauschen
  function anschlag(out, sr, R, g, type, f, tau) { const n = Math.min(out.length, Math.round(tau * 6 * sr)), y = rauschen(n, sr, { type, f, q: 0.8 }, R, false); for (let i = 0; i < n; i++) out[i] += g * y[i] * Math.exp(-i / (tau * sr)) * ss(i / (0.0015 * sr)); }
  // Eigenschwingungen [Verhältnis, Stärke, T60 (s)], Tonhöhe gleitet beim Schlag von (1+glide) auf 1
  function modal(out, sr, f, modes, R, glide = 0, gtau = 0.05) {
    for (const [r, a, d] of modes) {
      const fr = f * r * (1 + 0.003 * (R() - 0.5)); if (fr > sr * 0.45) continue;
      const dk = Math.exp(-L60 / (d * sr)); let e = a, ph = R() * TAU;
      for (let n = 0; n < out.length; n++) { out[n] += e * Math.sin(ph) * (n < 40 ? n / 40 : 1); e *= dk; ph += TAU * fr * (1 + glide * Math.exp(-n / (gtau * sr))) / sr; if (e < 1e-5) break; }
    }
  }

  // ---------------- Die Instrumente ----------------
  const MAKE = {
    // Melodie: drei Geigen. Kurzer, bissiger Bogenstrich (Melodien sind meist schnell), das Vibrato kommt erst bei längeren Tönen
    geige(f, sr, R) {
      const vo = [0, 1, 2].map(i => ({ vr: [6, 6, 4][i], vd: [0.0045, 0.0036, 0.0042][i], v0: 0.08 + 0.03 * i, v1: 0.22, ph: R() * TAU, am: 0.02, ak: 0.3,
        src: gestrichen(0.09 + 0.04 * R(), 0.02 + 0.06 * R()), body: curve(sr, geigenKoerper(1 + 0.06 * (R() - 0.5), R)), g: [1, 0.8, 0.72][i], dr: 0.0006 }));
      return sustain({ sr, f, A: INST.geige.A, L: INST.geige.L, fmax: 9500, voices: vo,
        env: (t) => ss(t / 0.022) * (1 + 0.16 * Math.exp(-t / 0.05) * (1 - ss((t - 0.15) / 0.08))),
        bright: (k, t) => 1 + 0.3 * Math.min(k, 12) / 12 * Math.exp(-t / 0.035) * (1 - ss((t - 0.15) / 0.08)),
        noise: [{ lvl: 0.03, type: 'bp', f: 3200, q: 0.8 }, { burst: 0.22, type: 'bp', f: 2600, q: 0.9, tau: 0.016 }] }, R);
    },
    // Streichergruppe: weicher Einsatz, drei Spieler mit eigenem Instrument; tiefe Lagen klingen nach Cello, mittlere nach Bratsche
    streicher(f, sr, R, m) {
      const s = groesse(m), vt = m < 55 ? 0.7 : 1;
      const vo = [0, 1, 2].map(i => ({ vr: [5, 6, 5][i], vd: [0.004, 0.0034, 0.0044][i] * vt, v0: 0.1 + 0.04 * i, v1: 0.31, ph: R() * TAU, am: 0.03, ak: 0.3,
        src: gestrichen(0.1 + 0.04 * R(), 0.25 + 0.1 * R()), body: curve(sr, geigenKoerper(s * (1 + 0.08 * (R() - 0.5)), R)), g: [1, 0.85, 0.75][i], dr: 0.0009 }));
      return sustain({ sr, f, A: INST.streicher.A, L: INST.streicher.L, fmax: 8000, voices: vo, env: (t) => ss(t / 0.075),
        bright: (k, t) => ss(t / Math.min(0.3, 0.04 + 0.005 * k)),
        noise: [{ lvl: 0.022, type: 'bp', f: 2800 * Math.sqrt(s), q: 0.7 }, { burst: 0.1, type: 'bp', f: 2200 * Math.sqrt(s), q: 0.8, tau: 0.03 }] }, R);
    },
    bass(f, sr, R, m) { // Celli und Kontrabässe, gestrichen
      const s = groesse(m);
      const vo = [0, 1].map(i => ({ vr: [4, 6][i], vd: 0.0028, v0: 0.12, v1: 0.27, ph: R() * TAU, am: 0.02, ak: 0.3,
        src: gestrichen(0.11 + 0.04 * R(), 0.4), body: curve(sr, geigenKoerper(s * (1 + 0.06 * (R() - 0.5)), R)), g: [1, 0.85][i], dr: 0.0008 }));
      return sustain({ sr, f, A: INST.bass.A, L: INST.bass.L, fmax: 5000, voices: vo, env: (t) => ss(t / 0.05),
        bright: (k, t) => ss(t / Math.min(0.27, 0.025 + 0.004 * k)),
        noise: [{ lvl: 0.02, type: 'bp', f: 1500 * Math.sqrt(s), q: 0.7 }, { burst: 0.14, type: 'bp', f: 1200, q: 0.8, tau: 0.025 }] }, R);
    },
    // Chor „Aah“: Stimmband-Impulse durch die Formanten des Vokals – wie in der Sprachforschung als Kette von Schwingkreisen (Klatt),
    // das gibt den Formanten ihre natürliche Breite und den Abfall dazwischen. Tiefe Lage Männer-, hohe Frauenstimmen; bei hohen Tönen
    // folgt der erste Formant dem Grundton (so singen Soprane). Jede Stimme hat etwas andere Formanten
    chor(f, sr, R, m) {
      const fem = ss((m - 55) / 12);
      const vo = [0, 1, 2].map(i => {
        const sh = 1 + 0.1 * (R() - 0.5), F = [[650, 80], [1080, 90], [2650, 120], [2900, 130], [3300, 140]].map(([a, bw], j) => [a * (1 + fem * [0.22, 0.08, 0.1, 0.25, 0.3][j]) * sh, bw * (1 + fem * 0.4)]);
        F[0][0] = Math.max(F[0][0], f * 1.12);
        return { vr: [5, 6, 5][i], vd: [0.006, 0.005, 0.0065][i], v0: 0.12 + 0.05 * i, v1: 0.42, ph: R() * TAU, am: 0.05, ak: 0.2, src: (k) => Math.pow(k, -0.9),
          body: curve(sr, (x) => F.reduce((a, [fc, bw]) => a - 10 * Math.log10((1 - (x / fc) * (x / fc)) * (1 - (x / fc) * (x / fc)) + (x * bw / (fc * fc)) * (x * bw / (fc * fc))), 0) + hp(x, 120, 12)), g: [1, 0.9, 0.8][i], dr: 0.0012 };
      });
      return sustain({ sr, f, A: INST.chor.A, L: INST.chor.L, fmax: 7000, voices: vo, env: (t) => ss(t / 0.16),
        bright: (k, t) => ss(t / Math.min(0.4, 0.12 + 0.008 * k)), noise: [{ lvl: 0.03, type: 'bp', f: 1100, f2: 2800, q: 1.2 }] }, R);
    },
    // Flöte: fast reiner Grundton, in der Tiefe ein kräftiger zweiter Teilton; Atemgeräusch, Vibrato vor allem in der Lautstärke
    floete(f, sr, R, m) {
      const a2 = 0.18 + 0.3 * (1 - ss((m - 62) / 18)), src = (k) => (k === 1 ? 1 : k === 2 ? a2 : a2 * 0.6 * Math.pow(2 / k, 2.6));
      const vo = [{ vr: 5, vd: 0.0032, v0: 0.12, v1: 0.27, ph: R() * TAU, am: 0.1, ak: 0.5, src, body: curve(sr, (x) => lp(x, 3500, 6)), g: 1, dr: 0.0006 }];
      return sustain({ sr, f, A: INST.floete.A, L: INST.floete.L, fmax: 9000, voices: vo, env: (t) => ss(t / 0.035),
        bright: (k, t) => (k === 1 ? ss(t / 0.04) : 1 + (k === 2 ? 0.8 : 0.3) * Math.exp(-t / 0.03) * (1 - ss((t - 0.15) / 0.1))),
        noise: [{ lvl: 0.055, type: 'bp', f: Math.min(6000, f * 4), q: 0.6 }, { burst: 0.45, type: 'bp', f: Math.min(7000, f * 5), q: 1.2, tau: 0.025 }] }, R);
    },
    // Horn: runder Klang mit Schwerpunkt um 400 Hz, darüber fällt er rasch ab; beim Einsatz kommen die hohen Teiltöne zuletzt, die
    // Lippen setzen eine Spur zu tief an
    horn(f, sr, R) {
      const vo = [{ vr: 0, src: () => 1, body: curve(sr, (x) => res(x, 420, 0.9, 6) + res(x, 1250, 2.2, 2) + lp(x, 800, 13) + hp(x, 110, 10)), g: 1 }];
      return sustain({ sr, f, A: INST.horn.A, L: INST.horn.L, fmax: 7000, voices: vo, env: (t) => ss(t / 0.045), scoop: (t) => -0.012 * (1 - ss(t / 0.06)),
        bright: (k, t) => ss(t / Math.min(0.18, 0.012 + 0.0075 * k)),
        noise: [{ burst: 0.12, type: 'lp', f: 900, q: 0.7, tau: 0.02 }, { lvl: 0.006, type: 'bp', f: 600, q: 0.7 }] }, R);
    },
    // Pfeifenorgel: Bourdon 16', Prinzipal 8', Oktave 4', Nasat 2 2/3', Superoktave 2' – alles Teiltöne über f/2; Tremulant 6 Hz,
    // die Pfeifen sprechen mit einem kurzen Anblasgeräusch an
    orgel(f, sr, R) {
      const amp = new Map(), add = (h, a) => amp.set(h, (amp.get(h) || 0) + a);
      [1, 3, 5].forEach((h, i) => add(h, 0.5 * [1, 0.14, 0.05][i]));
      for (let k = 1; k <= 24; k++) add(2 * k, Math.pow(k, -1.35) * (1 + 0.15 * (R() - 0.5)));
      for (let k = 1; k <= 12; k++) add(4 * k, 0.42 * Math.pow(k, -1.4));
      add(6, 0.2); add(12, 0.03);
      for (let k = 1; k <= 6; k++) add(8 * k, 0.22 * Math.pow(k, -1.5));
      const vo = [{ vr: 6, vd: 0.0012, v0: 0, v1: 0.002, ph: 0, am: 0.08, src: (k) => amp.get(k) || 0, body: curve(sr, (x) => lp(x, 3000, 8)), g: 1 }];
      const r = sustain({ sr, f: f / 2, A: INST.orgel.A, L: INST.orgel.L, fmax: 9000, voices: vo, env: (t) => ss(t / 0.03),
        bright: (k, t) => (k >= 4 ? 1 : ss(t / 0.05)), noise: [{ burst: 0.3, type: 'bp', f: Math.min(5000, f * 4), q: 1.5, tau: 0.03 }, { lvl: 0.008, type: 'lp', f: 2000, q: 0.7 }] }, R);
      r.f *= 2; return r;
    },
    // Cembalo: zwei 8'-Saiten (eine minimal höher, einen Hauch später gezupft) und eine 4'-Saite; Kielplektrum nahe am Ende der Saite
    cembalo(f, sr, R, m) {
      const out = new Float32Array(Math.round(INST.cembalo.len * sr)), lo = clamp(9 - (m - 49) * 0.16, 1.6, 9), hi = clamp(1.4 - (m - 49) * 0.02, 0.35, 1.4);
      saite(out, { sr, f, beta: 0.12, bright: 0.85, t60lo: lo, t60hi: hi, g: 1 }, R);
      saite(out, { sr, f: f * Math.pow(2, 1.6 / 1200), beta: 0.14, bright: 0.85, t60lo: lo, t60hi: hi, g: 0.75, delay: 0.0015 }, R);
      saite(out, { sr, f: f * 2, beta: 0.2, bright: 0.8, t60lo: lo * 0.6, t60hi: hi * 0.7, g: 0.3, delay: 0.003 }, R);
      boden(out, sr, [[180, 3, 3], [310, 4, 3], [520, 5, 2.5], [900, 4, 2], [1500, 3, 2], [2600, 2.5, 3], [4200, 2, 2]]);
      anschlag(out, sr, R, 0.05, 'hp', 3500, 0.002);
      ausblenden(out, sr, 0.25); return { data: out, f };
    },
    pizz(f, sr, R, m) { // gezupfte Celli und Bässe: weiche Fingerkuppe, kurzer Ausklang, Körper nach Lage
      const out = new Float32Array(Math.round(INST.pizz.len * sr)), s = groesse(m);
      saite(out, { sr, f, beta: 0.22, bright: 0.28, t60lo: clamp(1.2 - (m - 28) * 0.015, 0.6, 1.2), t60hi: 0.08, g: 1 }, R);
      boden(out, sr, [[275 * s, 5, 5], [465 * s, 6, 4], [545 * s, 6, 3], [2500 * Math.sqrt(s), 1.5, 2]]);
      anschlag(out, sr, R, 0.08, 'lp', 600, 0.006);
      ausblenden(out, sr, 0.2); return { data: out, f };
    },
    harfe(f, sr, R, m) { // in der Mitte gezupft (runder Klang), Darmsaite: Höhen klingen rasch ab
      const out = new Float32Array(Math.round(clamp(INST.harfe.len - (m - 55) * 0.025, 0.9, INST.harfe.len) * sr));
      saite(out, { sr, f, beta: 0.38 + 0.05 * R(), bright: 0.32, t60lo: clamp(4.5 - (m - 55) * 0.12, 1.2, 4.5), t60hi: 0.25, g: 1 }, R);
      boden(out, sr, [[120, 3, 4], [240, 3, 3], [420, 3, 2], [800, 2.5, 1.5]]);
      ausblenden(out, sr, 0.35); return { data: out, f };
    },
    // Celesta: Stahlplatte mit Resonanzkasten – fast reiner Grundton, leise unharmonische Obertöne, weicher Filzhammer
    celesta(f, sr, R) {
      const out = new Float32Array(Math.round(INST.celesta.len * sr)), k = Math.pow(f / 1000, -0.35);
      modal(out, sr, f, [[1, 1, 2.6 * k], [2, 0.1, 1.2 * k], [2.756, 0.28, 0.8 * k], [5.404, 0.1, 0.4 * k], [8.933, 0.04, 0.2 * k]], R);
      anschlag(out, sr, R, 0.08, 'bp', Math.min(4000, f * 3), 0.003);
      ausblenden(out, sr, 0.3); return { data: out, f };
    },
    // Pauke: Fellschwingungen (gestimmt: 1, 1,5, 2, 2,44, 2,9 × Grundton), der dumpfe (0,1)-Ton stirbt schnell; beim Schlag ist das
    // Fell kurz stärker gespannt, die Tonhöhe gleitet von etwas höher auf den Ton
    pauke(f, sr, R) {
      const out = new Float32Array(Math.round(INST.pauke.len * sr));
      modal(out, sr, f, [[1, 1, 1.8], [1.504, 0.5, 1.3], [1.987, 0.32, 1], [2.44, 0.18, 0.75], [2.91, 0.1, 0.55], [0.92, 0.55, 0.22], [1.66, 0.14, 0.35], [2.16, 0.08, 0.3]], R, 0.012, 0.05);
      anschlag(out, sr, R, 0.25, 'lp', 700, 0.008);
      ausblenden(out, sr, 0.4); return { data: out, f };
    },
  };

  // Eine Probe rechnen: n = Instrument, m = MIDI-Grundton, spar = Xbox (höchstens 24 kHz)
  function render(n, m, spar) {
    const d = INST[n]; if (!d) return null;
    const sr = spar ? Math.min(d.sr, 24000) : d.sr, R = rng(hash(n) + m * 7919), r = MAKE[n](mtof(m), sr, R, m), x = r.data, y = kw(x, sr);
    const p = d.one ? loudest(y, Math.round(0.1 * sr)) : powIn(y, r.ls, r.le), g = Math.sqrt(0.01 / (p || 1e-9)); // −20 dB
    for (let i = 0; i < x.length; i++) x[i] *= g;
    return { data: x, rate: sr, f: r.f, ls: d.one ? 0 : r.ls / sr, le: d.one ? 0 : r.le / sr };
  }
  const meta = (spar) => { const o = {}; for (const n in INST) o[n] = { roots: roots(n, spar), one: !!INST[n].one, len: INST[n].len || 0 }; return o; };
  return { INST, roots, render, meta, mtof };
})();
if (typeof module !== 'undefined') module.exports = Orchester;
