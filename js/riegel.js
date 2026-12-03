// Klappen (Abkürzungen im Schloss, Logik in castle.js): Falltür im Boden, Luke in der Decke und der Hebel, der sie öffnet. Bilder aus
// Blender (tools/blender/klappe_bl.py → pack_klappe.py → img/klappe3d.png). Dazu die Torhäuser an Eis- und Sonnenturm (gate)
// und die Dornenranken vor dem Wintergarten (vines).
// o: { k: 0–1 Öffnung, far: von dieser Seite verschlossen, depth: Tiefe des Schachts in Pixeln, t: Bildzähler }
'use strict';
const Riegel = (() => {
  const KMAP = {"ce_0":[0,0,40,30],"ce_1":[41,0,40,30],"ce_2":[82,0,40,30],"ce_3":[123,0,40,30],"cx_0":[164,0,40,30],"fl_0":[205,0,40,20],"fl_1":[246,0,40,20],"fl_2":[287,0,40,20],"fl_3":[328,0,40,20],"fx_0":[369,0,40,20],"lv_0":[410,0,32,32],"lv_1":[443,0,32,32],"lv_2":[476,0,32,32],"lv_3":[509,0,32,32],"lv_4":[542,0,32,32]};
  const C = {}, img = new Image();
  img.onload = () => { for (const n in KMAP) { const r = KMAP[n], c = Sprites.canvas(r[2], r[3]); c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); C[n] = c; } };
  img.src = 'img/klappe3d.png?v=' + (window.BUILD || '');
  const glint = (ctx, t, x0, w, y) => { // ein Glanz läuft über die Eisenbänder und zieht den Blick an
    const ph = t % 170; if (ph < w) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff4d0'; ctx.fillRect(x0 + ph, y, 2, 3); ctx.globalAlpha = 1; }
  };
  // Falltür: y = Bodenlinie. Offen hängen die Flügel nach unten, der Schacht darunter ist dunkel, von tief unten schimmert Licht
  function floor(ctx, cx, y, o) {
    const k = o.k || 0, t = o.t || 0, d = o.depth || 32;
    if (k > 0) {
      ctx.fillStyle = '#07050a'; ctx.fillRect(cx - 16, y, 32, d);
      ctx.fillStyle = '#1c1620'; ctx.fillRect(cx - 16, y, 2, d); ctx.fillRect(cx + 14, y, 2, d); // Schachtwände
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = k * (0.07 + 0.015 * Math.sin(t * 0.06)) * (i + 1); ctx.fillStyle = '#fcb860'; ctx.fillRect(cx - 12 + i, y + d - 6 - (3 - i) * 5, 24 - i * 2, 6 + (3 - i) * 5); }
      ctx.globalAlpha = 1;
    }
    const b = C[o.far && k === 0 ? 'fx_0' : 'fl_' + clamp(Math.round(k * 3), 0, 3)];
    if (b) ctx.drawImage(b, cx - 20, y - 12); else if (k < 0.5) { ctx.fillStyle = '#4c3020'; ctx.fillRect(cx - 16, y - 1, 32, 5); ctx.fillStyle = '#2c1c14'; ctx.fillRect(cx, y - 1, 1, 5); } // bis das Bild geladen ist
    if (!o.far && k === 0 && o.shine) glint(ctx, t, cx - 14, 28, y - 4);
  }
  // Luke: y = Unterkante der Decke. Darüber ein gemauerter Schacht, offen fällt warmes Licht herab
  function ceil(ctx, cx, y, o) {
    const k = o.k || 0, t = o.t || 0, d = Math.max(16, o.depth || 16);
    ctx.fillStyle = '#07050a'; ctx.fillRect(cx - 16, y - d, 32, d);
    ctx.fillStyle = '#2a222c'; ctx.fillRect(cx - 16, y - d, 2, d); ctx.fillRect(cx + 14, y - d, 2, d);
    if (k > 0) {
      const a = k * (0.15 + 0.05 * Math.sin(t * 0.06));
      ctx.globalAlpha = a * 1.6; ctx.fillStyle = '#fcc878'; ctx.fillRect(cx - 13, y - d, 26, d);
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * (4 - i) / 5; ctx.fillStyle = '#fce0a8'; ctx.fillRect(cx - 14 + i * 2, y, 28 - i * 4, 8 + i * 7); }
      ctx.globalAlpha = 1;
    }
    const b = C[o.far && k === 0 ? 'cx_0' : 'ce_' + clamp(Math.round(k * 3), 0, 3)];
    if (b) ctx.drawImage(b, cx - 20, y - 10); else if (k < 0.5) { ctx.fillStyle = '#4c3020'; ctx.fillRect(cx - 16, y - 5, 32, 6); ctx.fillStyle = '#2c1c14'; ctx.fillRect(cx, y - 5, 1, 6); }
    if (!o.far && k === 0 && o.shine) glint(ctx, t, cx - 14, 28, y - 4);
  }
  // Hebel: y = Boden, k = 0 (nach links gekippt) … 1 (umgelegt); wach: er lockt mit einem Funkeln am Knauf
  function lever(ctx, cx, y, k, t, wach) {
    const b = C['lv_' + clamp(Math.round(k * 4), 0, 4)];
    if (b) ctx.drawImage(b, cx - 16, y - 31); else { ctx.fillStyle = '#5c5868'; ctx.fillRect(cx - 8, y - 6, 16, 6); ctx.fillRect(cx - 1, y - 20, 2, 14); }
    if (!wach) return;
    const ph = t % 110; if (ph < 18) { const r = ph < 9 ? ph : 18 - ph, x0 = cx - 11, y0 = y - 22; ctx.fillStyle = '#fff4d0'; ctx.fillRect(x0 - (r >> 1), y0, r | 1, 1); ctx.fillRect(x0, y0 - (r >> 1), 1, r | 1); }
  }
  // Torhaus an einem Turm (tools/blender/torhaus_bl.py → img/torhaus3d.png): y = Weg, x0 = Kachelgrenze, an der der Held vor dem Tor steht.
  // Das Bild reicht 34 Pixel nach links (Mauerblock) und 22 nach rechts (Torwand, Schwelle)
  const tor = new Image(); tor.src = 'img/torhaus3d.png?v=' + (window.BUILD || '');
  function gate(ctx, x0, y, ice, t) {
    if (tor.complete && tor.naturalWidth) ctx.drawImage(tor, ice ? 0 : 57, 0, 56, 84, x0 - 34, y - 80, 56, 84);
    else { ctx.fillStyle = ice ? '#2c5c9c' : '#a88454'; ctx.fillRect(x0 - 30, y - 64, 30, 64); ctx.fillStyle = '#07050a'; ctx.fillRect(x0, y - 38, 10, 38); } // bis das Bild geladen ist
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34 + 0.08 * Math.sin(t * 0.07) + 0.04 * Math.sin(t * 0.31); // Laterne und Schein aus dem Gang
    ctx.drawImage(FX.disc(20, ice ? [120, 210, 255] : [255, 180, 90], [0.6, 0.4, 0.2, 0.06]), x0 - 4, y - 66);
    ctx.drawImage(FX.disc(14, ice ? [60, 150, 255] : [255, 130, 50], [0.6, 0.4, 0.2, 0.06]), x0 - 5, y - 26);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  // Dornenranken vor dem Wintergarten (tools/blender/ranken_bl.py → img/ranken3d.png): x = Raumrand, y = Boden, k = 0 zu … 1 offen,
  // left: am linken Rand. Beim Öffnen ziehen sich die Ranken streifenweise an den Rand zurück, dahinter blühen die Rosen auf
  const thorns = new Image(); thorns.src = 'img/ranken3d.png?v=' + (window.BUILD || '');
  const RW = 80, RH = 176;
  function vines(ctx, x, y, k, left) {
    if (!thorns.complete || !thorns.naturalWidth) { if (k < 1) { ctx.fillStyle = '#2c3c20'; ctx.fillRect(left ? x : x - 30, y - 120, 30, 120); } return; }
    ctx.save(); ctx.translate(x, y - RH); if (left) ctx.scale(-1, 1);
    if (k > 0.35) { ctx.globalAlpha = Math.min(1, (k - 0.35) / 0.45); ctx.drawImage(thorns, RW + 1, 0, RW, RH, -RW, 0, RW, RH); ctx.globalAlpha = 1; }
    if (k <= 0) ctx.drawImage(thorns, 0, 0, RW, RH, -RW, 0, RW, RH);
    else if (k < 1) for (let i = 0; i < 22; i++) { // unten und oben zuerst, die Mitte hält am längsten
      const q = Math.max(0, Math.min(1, k * 2.1 - (1 - Math.abs(i - 12) / 12) * 0.9)), e = q * q * (3 - 2 * q);
      if (e >= 1) continue;
      ctx.globalAlpha = 1 - e * 0.85; ctx.drawImage(thorns, 0, i * 8, RW, 8, Math.round(-RW + e * (RW + 6)), i * 8, RW, 8);
    }
    ctx.restore();
  }
  return { floor, ceil, lever, gate, vines };
})();
