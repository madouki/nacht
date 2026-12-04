// Flugschreiber: merkt sich alle zwei Sekunden, wo das Spiel gerade steht (nur auf diesem Gerät, nichts wird verschickt). Verabschiedet
// sich die Seite ordentlich (Tab zu, Browser im Hintergrund, Neuladen), wird der Eintrag geschlossen. Steht beim nächsten Start noch ein
// offener Eintrag da, wurde das Spiel mittendrin beendet – auf der Xbox meist, weil Edge der Speicher ausging. Dann zeigt der Titel einen
// kurzen Hinweis; nach zwei Vorfällen binnen einer Stunde läuft das Spiel im engen Spar-Modus (tight, s. js/speicher.js). Optionen →
// DIAGNOSE listet die letzten Vorfälle auf.
//  · Spur: die letzten Ereignisse (Raum, Blitz, Vibration, Bau, Fehler …) mit Zeit – so ist zu sehen, was direkt vor einem Absturz war.
//  · Schonmodus (stufe): ein Absturz mit diesem Build → 1 (keine Vibration, HD-Bild kleiner, keine Schlagschatten, nur der aktuelle Raum
//    im Vorrat), ab zwei → 2 (zusätzlich Pixelbild statt HD, kein Glühen, klassische Geräusche). Gilt drei Tage; ein neuer Build oder
//    LÖSCHEN unter DIAGNOSE setzt ihn zurück. ?schon=0|1|2 erzwingt eine Stufe.
'use strict';

const Flug = (() => {
  const KEY = 'nachtmahr.flug', HOUR = 3600000, born = Date.now();
  let d = { n: [], o: null };
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.n)) d = v; } catch (e) { /* privat */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* privat */ } };
  let crashed = null, rooms = 0, lastRoom = '';
  if (d.o) { crashed = Object.assign({ k: 'x' }, d.o); d.n.unshift(crashed); d.n.length = Math.min(d.n.length, 8); d.o = null; save(); }
  const build = String(window.BUILD || ''), recent = d.n.filter(e => e.k === 'x' && born - e.t < HOUR).length, force = /[?&]schon=([012])/.exec(location.search);
  const stufe = force ? +force[1] : Math.min(2, d.n.filter(e => e.k === 'x' && e.b === build && born - e.t < 72 * HOUR).length), tight = /[?&]eng\b/.test(location.search) || recent >= 2 || stufe > 0;

  // ---------------- Spur ----------------
  // R Raum betreten, T Wechsel beginnt, B Blitz, V Vibration, P Vorbau fertig, W große Leinwand umgefüllt, F Fehler, G Grafikkarte verloren, H HD-Stufe
  const TR = []; let trSave = 0;
  function spur(c, v) {
    const t = Math.round((Date.now() - born) / 100) / 10, l = TR[TR.length - 1];
    if (l && l[0] === c && c !== 'R' && c !== 'F') { l[1] = t; l[2] = v; l[3] = (l[3] || 1) + 1; } // gleiche Ereignisse hintereinander: nur zählen
    else { TR.push([c, t, v]); if (TR.length > 12) TR.shift(); }
    if (d.o && (c === 'R' || c === 'F' || Date.now() - trSave > 250)) { trSave = Date.now(); d.o.q = TR.slice(); d.o.u = Math.round((Date.now() - born) / 1000); d.o.t = Date.now(); save(); }
  }

  const IDLE = ['title', 'options', 'changelog', 'diag', 'demo', 'scores', 'charsel', 'sections', 'milestones']; // hier zählt ein Ende nicht als Absturz
  function state() {
    if (typeof Game === 'undefined' || typeof W === 'undefined' || !W.room || IDLE.includes(Game.state)) return null;
    const key = W.stage + ':' + W.roomIdx; if (key !== lastRoom) { lastRoom = key; rooms++; }
    const heap = typeof performance !== 'undefined' && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
    return { t: Date.now(), b: build, s: Game.state, r: key, th: W.room.theme, l: W.room.label || '', u: Math.round((Date.now() - born) / 1000), n: rooms, h: heap, hd: typeof HdBild !== 'undefined' ? HdBild.level : 0, z: stufe, q: TR.slice() };
  }
  function beat() { if (document.hidden) return; const s = state(); if (!s && !d.o) return; d.o = s; save(); }
  function close() { if (d.o) { d.o = null; save(); } }
  // Vorfall ohne Absturz (g = Grafikspeicher verloren, Seite lädt sich neu)
  function mark(k) { const s = state() || { t: Date.now(), b: String(window.BUILD || ''), s: typeof Game !== 'undefined' ? Game.state : '', r: '', u: Math.round((Date.now() - born) / 1000), n: rooms, h: 0 }; d.n.unshift(Object.assign({ k }, s)); d.n.length = Math.min(d.n.length, 8); d.o = null; save(); }
  function clear() { d.n = []; crashed = null; save(); }
  setInterval(beat, 2000);
  window.addEventListener('pagehide', close);
  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); else beat(); });
  return { mark, clear, beat, close, spur, stufe, get list() { return d.n; }, get crashed() { return crashed; }, tight, get rooms() { return rooms; }, get up() { return Math.round((Date.now() - born) / 1000); } };
})();
