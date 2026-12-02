// Prüft alle Klänge des Klangwerks (node tools/klang/pruef.js): gültige Zahlen, Spitzen, Gleichanteil, Lautheit am Ziel, weiche Enden, Rechenzeit, Speicher
const K = require(process.argv[2] || '../../js/klangwerk.js'); const sr = 48000; let bytes = 0, bad = 0; const t0 = Date.now(), slow = [];
for (const n of K.NAMES) {
  const d = K.DEF[n];
  for (let v = 0; v < d[1]; v++) {
    const t = Date.now(), r = K.render(n, v, sr), ms = Date.now() - t; let p = 0, nan = 0, dc = 0; for (const x of r.data) { if (!isFinite(x)) nan++; const a = Math.abs(x); if (a > p) p = a; dc += x; }
    bytes += r.data.length * 4; const l = K.loud(r.data, r.rate); slow.push([ms, n]);
    const end = Math.max(...Array.from(r.data.slice(-32)).map(Math.abs));
    const msg = []; if (nan) msg.push('NaN ' + nan); if (p > 0.985) msg.push('Spitze ' + p.toFixed(3)); if (Math.abs(l - d[2]) > 1.2) msg.push('Lautheit ' + l.toFixed(1) + ' statt ' + d[2]); if (Math.abs(dc / r.data.length) > 0.004) msg.push('Gleichanteil ' + (dc / r.data.length).toFixed(4)); if (end > 0.02) msg.push('Ende ' + end.toFixed(3)); if (r.data.length / r.rate < 0.03) msg.push('zu kurz');
    if (msg.length) { bad++; console.log('!', n, v, msg.join(', ')); }
  }
}
slow.sort((a, b) => b[0] - a[0]);
console.log(K.NAMES.length + ' Namen, ' + slow.length + ' Klänge, ' + (Date.now() - t0) + ' ms gesamt, ' + (bytes / 1e6).toFixed(1) + ' MB, auffällig ' + bad + ', langsamste: ' + slow.slice(0, 6).map(s => s[1] + ' ' + s[0] + ' ms').join(', '));
