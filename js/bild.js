// Bilder zuverlässig laden (gemeldet: „im Wintergarten sind plötzlich Gegner unsichtbar“). Viele Gegner bestehen aus einem Bild
// (img/*.png). Scheiterte das Laden ein einziges Mal, etwa durch einen kurzen Netzaussetzer, blieb der Gegner bis zum Neustart
// unsichtbar und tat trotzdem weh. Darum zwei Sicherungen:
// 1. Jedes fehlgeschlagene Bild wird neu angefordert, mit wachsendem Abstand und sofort, wenn das Netz oder der Tab zurückkommt.
// 2. Solange das Bild fehlt, zeichnet Bild.ghost(ctx, gegner) eine Schattengestalt in der Größe der Trefferfläche.
// Muss vor allen Skripten stehen, die Bilder laden.
'use strict';
const Bild = (() => {
  const WAIT = [400, 1000, 2500, 5000, 10000, 20000], MAX = 14, Native = window.Image;
  const open = new Map(); // Bild → { base, n, timer }
  const stats = { failed: 0, recovered: 0 };
  function again(img) {
    const q = open.get(img); if (!q) return;
    clearTimeout(q.timer); q.timer = 0; q.n++;
    img.src = q.base + (q.base.includes('?') ? '&' : '?') + 'wdh=' + q.n; // andere Adresse: auch eine kaputte Kopie im Zwischenspeicher wird umgangen
  }
  function failed(img) {
    const base = String(img.src || '').replace(/[?&]wdh=\d+$/, '');
    if (!/\/img\/[^/?]+\.png/.test(base)) return;
    let q = open.get(img); if (!q) { q = { base, n: 0, timer: 0 }; open.set(img, q); stats.failed++; }
    if (q.n < MAX) q.timer = setTimeout(() => again(img), WAIT[Math.min(q.n, WAIT.length - 1)]);
  }
  window.Image = function (w, h) {
    const img = new Native(w, h);
    img.addEventListener('error', () => failed(img));
    img.addEventListener('load', () => { if (open.delete(img)) stats.recovered++; });
    return img;
  };
  window.Image.prototype = Native.prototype;
  const wake = () => { for (const [img, q] of open) if (q.timer || q.n >= MAX) { q.n = Math.min(q.n, MAX - 3); again(img); } };
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  // Schattengestalt: dunkler Leib mit hellem Rand und zwei glühenden Augen – man sieht, wo der Gegner steht
  function ghost(ctx, e) {
    const x = Math.round(e.x - W.cam.x), y = Math.round(e.y - W.cam.y), w = Math.max(8, Math.round(e.w)), h = Math.max(8, Math.round(e.h)), hurt = e.flash || (e.flashT > 0 && (e.flashT & 2));
    ctx.fillStyle = hurt ? '#fcfcfc' : '#e0c8ff'; ctx.fillRect(x + 1, y - 1, w - 2, h + 2); ctx.fillRect(x - 1, y + 1, w + 2, h - 2);
    ctx.fillStyle = hurt ? '#fcfcfc' : '#5a3a90'; ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2);
    const cx = x + (w >> 1) + (e.face < 0 ? -1 : 1), ey = y + Math.max(2, Math.round(h * 0.25));
    ctx.fillStyle = '#fc7460'; ctx.fillRect(cx - 3, ey, 2, 2); ctx.fillRect(cx + 1, ey, 2, 2);
  }
  return { ghost, stats, get pending() { return open.size; } };
})();
