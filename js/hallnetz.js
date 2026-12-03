// Hall aus einem Netz von Verzögerungen statt aus Faltung (Spar-Modus: Xbox, Handys). Die drei Faltungshalle belegen im Browser
// zusammen über 100 MB – zu viel für den knappen Topf der Konsole. Das Netz kommt mit rund 1 MB aus:
//  · zwei Stufen Verwischung: acht kurze Strecken, deren Ausgänge zu viert gleich stark gemischt werden – ein harter Anschlag zerfällt
//    so in 128 kleine Echos;
//  · acht lange Strecken im Kreis (Mischung zu zweit, dann zu viert): ein Regler je Strecke bestimmt die Nachhallzeit, ein Filter, wie
//    schnell die Höhen sterben; zwei Strecken schwanken ganz leicht, damit nichts metallisch klingt;
//  · frühe Reflexionen und ferne Echos nach den Raummaßen aus js/klang.js.
// Der Kreis wird nur an einer Stelle gelesen (hub). Chromium legt dort einen Block (128 Werte) Verzögerung ein; läse man an mehreren
// Stellen, wären die Wege verschieden lang und das Netz könnte sich aufschaukeln.
'use strict';

const HallNetz = (() => {
  const VOR1 = [2.3, 3.7, 5.3, 7.9, 3.1, 4.7, 6.7, 9.1], VOR2 = [5.9, 11.3, 17.9, 26.3, 8.3, 14.9, 21.7, 29.9], PERM = [0, 4, 1, 5, 2, 6, 3, 7], LEN = [29.7, 37.1, 41.1, 43.7, 53.3, 59.9, 67.7, 73.1]; // ms
  const SIGN = [1, 1, -1, 1, 1, -1, -1, -1], N = 8, TAPS = 8, ECHOS = 3, C = 343, L60 = Math.log(1000);

  // frühe Reflexionen eines Quaderraums (Spiegelquellen wie in js/klangwerk.js): die stärksten als [Zeit, Stärke, Seite 0/1]
  function early(P) {
    const [lx, ly, lz] = P.dim, V = lx * ly * lz, Sf = 2 * (lx * ly + ly * lz + lx * lz), beta = Math.max(0.35, Math.min(0.96, Math.exp(-L60 * (4 * V / Sf) / (C * P.rt)))), tmix = Math.max(0.022, Math.min(0.12, 0.0013 * Math.sqrt(V) + 0.012));
    const s = [lx * 0.36, Math.min(1.5, ly * 0.4), lz * 0.42], l = [lx * 0.6, Math.min(1.6, ly * 0.42), lz * 0.56], d0 = Math.hypot(s[0] - l[0], s[1] - l[1], s[2] - l[2]), list = [];
    for (let nx = -2; nx <= 2; nx++) for (let ny = -2; ny <= 2; ny++) for (let nz = -2; nz <= 2; nz++) for (let p = 0; p < 8; p++) {
      const px = p & 1, py = p >> 1 & 1, pz = p >> 2, o = Math.abs(nx - px) + Math.abs(nx) + Math.abs(ny - py) + Math.abs(ny) + Math.abs(nz - pz) + Math.abs(nz); if (!o || o > 3) continue;
      const x = (1 - 2 * px) * s[0] + 2 * nx * lx - l[0], y = (1 - 2 * py) * s[1] + 2 * ny * ly - l[1], z = (1 - 2 * pz) * s[2] + 2 * nz * lz - l[2], dd = Math.hypot(x, y, z), t = (dd - d0) / C + (P.pre || 0);
      if (t <= 0.0012 || t > tmix * 1.5) continue;
      list.push([t, Math.pow(beta, o) * d0 / dd * (t > tmix ? 1 - (t - tmix) / (tmix * 0.5) : 1) * ((nx * 7 + ny * 5 + nz * 3 + p) & 1 ? -1 : 1), x / dd]);
    }
    list.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const top = []; for (const e of list) { if (top.length >= TAPS) break; if (!top.some(q => Math.abs(q[0] - e[0]) < 0.0011)) top.push(e); } // dicht beieinander liegende zählen einmal
    const side = [0, 0], out = top.sort((a, b) => a[0] - b[0]).map(([t, g, pan]) => { const k = Math.abs(pan) > 0.25 && Math.abs(side[0] - side[1]) < 2 ? (pan < 0 ? 0 : 1) : side[0] <= side[1] ? 0 : 1; side[k]++; return [t, g, k]; });
    const e = [0, 1].map(k => out.reduce((a, q) => a + (q[2] === k ? q[1] * q[1] : 0), 0)); // je Seite auf Energie 1
    return out.map(([t, g, k]) => [t, g / Math.sqrt(e[k] || 1), k]);
  }

  // o: rt = Nachhall (s), hi = Anteil der Höhen daran, tone = Klangfarbe (Einpol-Tiefpass 0–1), room = frühe Reflexionen und Echos anlegen
  function make(ac, o = {}) {
    const sr = ac.sampleRate, blk = 128 / sr, snap = (s) => Math.max(1, Math.round(s * sr)) / sr;
    const gain = (v, mono) => { const g = ac.createGain(); g.gain.value = v; if (mono) { g.channelCount = 1; g.channelCountMode = 'explicit'; } return g; };
    const delay = (s, max) => { const d = ac.createDelay(max || s + 0.002); d.delayTime.value = snap(s); d.channelCount = 1; d.channelCountMode = 'explicit'; return d; };
    const inp = gain(1); inp.channelCount = 2; inp.channelCountMode = 'explicit';
    const sp = ac.createChannelSplitter(2), out = gain(o.wet === undefined ? 1 : o.wet), pair = ac.createChannelMerger(2); inp.connect(sp);
    // Spiegelmatrix zu viert: jeder Ausgang = eigener Eingang − ½ der Summe seiner Gruppe (alle vier gleich stark gemischt)
    const four = (src, dst) => { const S = [gain(-0.5, true), gain(-0.5, true)]; for (let i = 0; i < N; i++) { src[i].connect(S[i >> 2]); src[i].connect(dst[i]); S[i >> 2].connect(dst[i]); } };
    const stage = (feed, ms) => { const d = ms.map((t, i) => { const x = delay(t / 1000); feed(x, i); return x; }), y = ms.map(() => gain(1, true)); four(d, y); return y; };
    const a1 = stage((d, i) => sp.connect(d, i >> 2), VOR1), a2 = stage((d, i) => a1[PERM[i]].connect(d), VOR2);
    // der Kreis
    const mg = ac.createChannelMerger(N), hub = ac.createChannelSplitter(N), lines = [], R2 = Math.SQRT1_2;
    mg.connect(hub);
    const pairs = []; for (let i = 0; i < 4; i++) { const u = gain(R2, true), v = gain(R2, true), neg = gain(-1, true); hub.connect(u, i); hub.connect(u, i + 4); hub.connect(v, i); hub.connect(neg, i + 4); neg.connect(v); pairs[i] = u; pairs[i + 4] = v; }
    for (let i = 0; i < N; i++) {
      const d = delay(LEN[i] / 1000, LEN[i] / 1000 + 0.003), f = ac.createBiquadFilter(), g = gain(0, true);
      f.type = 'highshelf'; f.frequency.value = o.fhi || 5200;
      a2[i].connect(d); d.connect(f); f.connect(g); g.connect(mg, 0, i);
      lines.push({ d, f, g, T: LEN[i] / 1000 + blk });
    }
    four(pairs, lines.map(l => l.d));
    [[4, 0.53], [7, 0.71]].forEach(([i, hz]) => { const w = ac.createOscillator(), k = gain(0.00012); w.frequency.value = hz; w.connect(k); k.connect(lines[i].d.delayTime); w.start(); });
    const mix = [0, 1].map(ch => [1, -1].map(sg => { const g = gain(0, true); for (let i = 0; i < N; i++) if ((i & 1) === ch && SIGN[i] === sg) hub.connect(g, i); g.connect(pair, 0, ch); return g; })); // [Seite][+, −]
    // Klangfarbe
    if (o.tone) { const lp = ac.createIIRFilter([o.tone], [1, o.tone - 1]); pair.connect(lp); lp.connect(out); }
    else { const hs = ac.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 3000; hs.gain.value = -4; pair.connect(hs); hs.connect(out); }
    // Nachhallzeit rt, Anteil der Höhen hi, Stärke der Fahne k (1 = Energie 1 je Seite)
    const T0 = lines.reduce((a, l) => a + l.T, 0) / N;
    function set(rt, hi, k, tc) {
      const t = ac.currentTime, go = (p, v) => (tc ? p.setTargetAtTime(v, t, tc) : p.setValueAtTime(v, t)), rh = rt * hi;
      for (const l of lines) { go(l.g.gain, Math.pow(10, -3 * l.T / rt)); go(l.f.gain, Math.max(-30, -60 * l.T * (1 / rh - 1 / rt))); }
      const q = Math.pow(10, -6 * T0 / rt), b = k * Math.sqrt((1 - q) / (4 * q)) * (o.tone ? 3.2 : 2.75 - 1.15 * hi); // geeicht an den bisherigen Faltungshallen (Energie 250 Hz – 4 kHz)
      mix.forEach(m => m.forEach((g, j) => go(g.gain, j ? -b : b)));
    }
    // Raum: frühe Reflexionen, ferne Echos
    let taps = null, echos = null;
    if (o.room) {
      const mono = gain(1, true), ep = ac.createChannelMerger(2), elp = ac.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 5600; elp.Q.value = 0.5; inp.connect(mono); ep.connect(elp); elp.connect(out);
      taps = []; for (let i = 0; i < TAPS; i++) { const d = delay(0.01, 0.25), g = [gain(0, true), gain(0, true)]; mono.connect(d); g.forEach((q, ch) => { d.connect(q); q.connect(ep, 0, ch); }); taps.push({ d, g }); }
      echos = []; for (let i = 0; i < ECHOS; i++) { const d = delay(0.1, 0.5), g = [gain(0, true), gain(0, true)]; a2[i * 2 + 1].connect(d); g.forEach((q, ch) => { d.connect(q); q.connect(ep, 0, ch); }); echos.push({ d, g }); }
    }
    function room(P, wet, first) { // Raumwechsel: Fahne gleitet, Reflexionen werden kurz ausgeblendet, umgestellt, eingeblendet
      const t = ac.currentTime, sp2 = P.spaet === undefined ? 2 : P.spaet, out2 = sp2 < 1 ? 0.62 : 1, kt = 1.1 * out2 * Math.sqrt(sp2 / (1 + sp2)), ke = 0.36 * out2 * Math.sqrt(1 / (1 + sp2)), E = early(P), Q = P.echo || []; // im Freien: wenig Raum, dafür ferne Wände
      set(P.rt, P.hi || 0.5, kt, first ? 0 : 0.09);
      const tap = (x, time, gl, gr) => { x.g.forEach((q, ch) => { const v = ch ? gr : gl, p = q.gain; p.cancelScheduledValues(t); if (first) p.setValueAtTime(v, t); else { p.setTargetAtTime(0, t, 0.012); p.setTargetAtTime(v, t + 0.08, 0.02); } }); x.d.delayTime.cancelScheduledValues(t); x.d.delayTime.setValueAtTime(snap(time), first ? t : t + 0.075); };
      taps.forEach((x, i) => { const e = E[i]; tap(x, e ? e[0] : 0.01, e && !e[2] ? e[1] * ke : 0, e && e[2] ? e[1] * ke : 0); });
      echos.forEach((x, i) => { const e = Q[i]; tap(x, e ? Math.max(0.001, e[0] - 0.022) : 0.1, e ? e[1] * (i & 1 ? 0.7 : 1.6) : 0, e ? e[1] * (i & 1 ? 1.6 : 0.7) : 0); });
      if (wet !== undefined) { if (first) out.gain.setValueAtTime(wet, t); else out.gain.setTargetAtTime(wet, t, 0.09); }
    }
    set(o.rt || 2, o.hi || 0.5, 1, 0);
    return { in: inp, out, set, room };
  }
  return { make, early };
})();
