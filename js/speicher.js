// Speicher klein halten (Xbox, Handys). Gemeldet: Edge auf der Xbox schließt sich, oft beim Wechsel aus der Haupthalle. Gemessen: bei
// jedem Regionswechsel wuchs das Spiel um 50–100 MB und gab kaum etwas zurück, bis der knappe Topf der Konsole voll war.
//  · Auswaschen: jede einmal bemalte Leinwand behält im Browser ihren Puffer mit Zeichenbefehlen (bis 4 MB je Stück, zusammen über
//    130 MB). Kurz nach dem Bemalen wird sie einmal umgefüllt: Bild zur Seite kopieren, Leinwand zurücksetzen, Bild zurück.
//  · Vorrat: Zwischenspeicher, der nur behält, was in den letzten Räumen gebraucht wurde. Der Rest wird freigegeben und bei Bedarf neu gebaut.
//  · Räume: js/world.js meldet jeden Raumwechsel (Speicher.room) – danach räumen Vorräte und angemeldete Stellen auf (onRoom).
// Aktiv im Spar-Modus (View.lite) oder mit ?sparen; auf dem PC bleibt alles, wie es war. ?nospar schaltet es zum Vergleichen ab.
'use strict';

const Speicher = (() => {
  const force = /[?&]sparen\b/.test(location.search), never = /[?&]nospar\b/.test(location.search), BIG = 65536, WEAK = typeof WeakRef !== 'undefined';
  const on = () => !never && (force || (typeof View !== 'undefined' && View.lite));
  const tight = typeof Flug !== 'undefined' && Flug.tight; // enger Spar-Modus nach wiederholten Abstürzen (js/flug.js)
  const stat = { n: 0, ms: 0, max: 0, drops: 0, rooms: 0 };

  // ---------------- Auswaschen ----------------
  const fresh = [], late = []; // [Leinwand, Bildnummer]: frisch bemalt; late = große, die im laufenden Spiel warten müssen
  let frame = 0, nextBig = 0, small = null, large = null, idle = 0;
  function add(c) { if (WEAK && !never) fresh.push({ r: new WeakRef(c), f: frame }); }
  const KEEP = ['imageSmoothingEnabled', 'imageSmoothingQuality', 'fillStyle', 'strokeStyle', 'globalAlpha', 'globalCompositeOperation', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset',
    'font', 'textAlign', 'textBaseline', 'filter', 'shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY'];
  let base = null; // Grundwerte eines frischen Kontexts: nur was davon abweicht, wird gemerkt und zurückgesetzt
  function scratch(big) {
    let t = big ? large : small;
    if (!t) {
      const c = document.createElement('canvas'); c.width = c.height = 1; c.__xb = 1; // nicht selbst anmelden
      t = { c, x: c.getContext('2d', big ? undefined : { willReadFrequently: true }) };
      if (!base) base = KEEP.map(k => t.x[k]);
      if (big) large = t; else small = t;
    }
    return t;
  }
  function wash(c) { // true = umgefüllt
    const w = c.width, h = c.height; if (w < 2 || h < 2 || c.isConnected) return false;
    const x = c.getContext('2d'); if (!x || (x.isContextLost && x.isContextLost())) return false;
    const at = w * h > BIG && x.getContextAttributes ? x.getContextAttributes() : null, gpu = w * h > BIG && !(at && at.willReadFrequently); // große Kulissen liegen im Spar-Modus im Arbeitsspeicher (js/tiles.js)
    if (w * h > BIG && typeof Flug !== 'undefined') Flug.spur('W', w + 'x' + h);
    const t0 = performance.now(), t = scratch(gpu), m = x.getTransform(), dash = x.getLineDash(), st = [];
    for (let i = 0; i < KEEP.length; i++) { const v = x[KEEP[i]]; if (v !== base[i]) st.push(i, v); }
    t.c.width = w; t.c.height = h; t.x.globalCompositeOperation = 'copy'; t.x.drawImage(c, 0, 0);
    c.width = 0; c.height = 0; c.width = w; c.height = h; // erst 0: gleiche Maße allein geben nichts frei
    x.drawImage(t.c, 0, 0);
    for (let i = 0; i < st.length; i += 2) x[KEEP[st[i]]] = st[i + 1];
    if (dash.length) x.setLineDash(dash);
    if (!m.isIdentity) x.setTransform(m);
    const ms = performance.now() - t0; stat.n++; stat.ms += ms; if (ms > stat.max) stat.max = ms;
    return true;
  }
  // einmal je Bild, zwischen Rechnen und Zeichnen. play: Spiel läuft, dann nur Krümel; sonst (Blende, Karte, Pause) gründlich
  function tick(play) {
    frame++;
    if (!on()) { if (fresh.length > 6000) fresh.splice(0, 3000); return; }
    if (!fresh.length && !late.length) { if (++idle === 120) { for (const t of [small, large]) if (t) t.c.width = t.c.height = 1; } return; }
    idle = 0;
    const t0 = performance.now(), bud = play ? 1 : 7, age = play ? 30 : 3;
    let k = 0;
    while (k < fresh.length) {
      const e = fresh[k]; if (frame - e.f < age) break;
      k++; const c = e.r.deref(); if (!c) continue;
      if (c.width * c.height > BIG) { late.push(e); continue; }
      wash(c); if (performance.now() - t0 > bud) break;
    }
    if (k) fresh.splice(0, k);
    while (late.length && (!play || (frame >= nextBig && frame - late[0].f > 240))) { // große: außerhalb des Spiels sofort, im Spiel höchstens eine je halbe Sekunde
      if (performance.now() - t0 > bud) break;
      const c = late.shift().r.deref(); if (c) { wash(c); nextBig = frame + 30; if (play) break; }
    }
  }

  // ---------------- Vorräte ----------------
  const stores = [], hooks = []; let gen = 0;
  const shrink = (c) => { if (c && c.width > 1 && typeof c.getContext === 'function') { c.width = 1; c.height = 1; } };
  // Vorrat mit Verfall: was in den letzten `keep` Räumen nicht geholt wurde, fliegt raus (drop bekommt den Wert zum Freigeben)
  function vorrat(keep, drop = shrink) {
    const m = new Map();
    const v = {
      get(k) { const e = m.get(k); if (!e) return undefined; e.g = gen; return e.v; },
      set(k, val) { m.set(k, { v: val, g: gen }); return val; },
      has: (k) => m.has(k), delete(k) { const e = m.get(k); if (e) { m.delete(k); drop(e.v, k); } },
      clear(free) { if (free) m.forEach((e, k) => drop(e.v, k)); m.clear(); },
      get size() { return m.size; }, keys: () => [...m.keys()],
      trim() { m.forEach((e, k) => { if (gen - e.g > (tight ? Math.min(1, keep) : keep)) { m.delete(k); stat.drops++; drop(e.v, k); } }); },
    };
    stores.push(v); return v;
  }
  function onRoom(fn) { hooks.push(fn); }
  function room(def) { // neuer Raum wird geladen (vor dem Bau): alter Vorrat verfällt, angemeldete Stellen räumen auf
    gen++; stat.rooms++;
    if (!on()) return;
    for (const v of stores) v.trim();
    for (const f of hooks) { try { f(def); } catch (e) { console.warn(e); } }
  }
  return { add, tick, wash, vorrat, shrink, onRoom, room, stat, on, tight, get queue() { return fresh.length + late.length; }, get gen() { return gen; } };
})();
