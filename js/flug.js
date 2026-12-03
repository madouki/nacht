// Flugschreiber: merkt sich alle zwei Sekunden, wo das Spiel gerade steht (nur auf diesem Gerät, nichts wird verschickt). Verabschiedet
// sich die Seite ordentlich (Tab zu, Browser im Hintergrund, Neuladen), wird der Eintrag geschlossen. Steht beim nächsten Start noch ein
// offener Eintrag da, wurde das Spiel mittendrin beendet – auf der Xbox meist, weil Edge der Speicher ausging. Dann zeigt der Titel einen
// kurzen Hinweis; nach zwei Vorfällen binnen einer Stunde läuft das Spiel im engen Spar-Modus (tight, s. js/speicher.js). Optionen →
// DIAGNOSE listet die letzten Vorfälle auf.
'use strict';

const Flug = (() => {
  const KEY = 'nachtmahr.flug', HOUR = 3600000, born = Date.now();
  let d = { n: [], o: null };
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.n)) d = v; } catch (e) { /* privat */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* privat */ } };
  let crashed = null, rooms = 0, lastRoom = '';
  if (d.o) { crashed = Object.assign({ k: 'x' }, d.o); d.n.unshift(crashed); d.n.length = Math.min(d.n.length, 8); d.o = null; save(); }
  const recent = d.n.filter(e => e.k === 'x' && born - e.t < HOUR).length, tight = /[?&]eng\b/.test(location.search) || recent >= 2;

  const IDLE = ['title', 'options', 'changelog', 'diag', 'demo', 'scores', 'charsel', 'sections', 'milestones']; // hier zählt ein Ende nicht als Absturz
  function state() {
    if (typeof Game === 'undefined' || typeof W === 'undefined' || !W.room || IDLE.includes(Game.state)) return null;
    const key = W.stage + ':' + W.roomIdx; if (key !== lastRoom) { lastRoom = key; rooms++; }
    const heap = typeof performance !== 'undefined' && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
    return { t: Date.now(), b: String(window.BUILD || ''), s: Game.state, r: key, th: W.room.theme, l: W.room.label || '', u: Math.round((Date.now() - born) / 1000), n: rooms, h: heap };
  }
  function beat() { if (document.hidden) return; const s = state(); if (!s && !d.o) return; d.o = s; save(); }
  function close() { if (d.o) { d.o = null; save(); } }
  // Vorfall ohne Absturz (g = Grafikspeicher verloren, Seite lädt sich neu)
  function mark(k) { const s = state() || { t: Date.now(), b: String(window.BUILD || ''), s: typeof Game !== 'undefined' ? Game.state : '', r: '', u: Math.round((Date.now() - born) / 1000), n: rooms, h: 0 }; d.n.unshift(Object.assign({ k }, s)); d.n.length = Math.min(d.n.length, 8); d.o = null; save(); }
  function clear() { d.n = []; crashed = null; save(); }
  setInterval(beat, 2000);
  window.addEventListener('pagehide', close);
  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); else beat(); });
  return { mark, clear, beat, close, get list() { return d.n; }, get crashed() { return crashed; }, tight, get rooms() { return rooms; }, get up() { return Math.round((Date.now() - born) / 1000); } };
})();
