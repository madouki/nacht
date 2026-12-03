// Randlose Darstellung: Höhe bleibt 240 Spielpixel und füllt das Fenster, die Breite passt sich an (256–640).
'use strict';

const View = {
  w: 256, h: 240, fh: 208, scale: 1, min: 256, max: 640,
  soft: false, // HD-Bild: Licht, Nebel und Schatten weich statt gerastert (js/fx.js, js/tiles.js); gesetzt in game.js (setBild) und unten
  // Spar-Modus: sofort auf Xbox und Touch-Geräten, sonst automatisch, wenn Frames dauerhaft zu lange brauchen (game.js)
  lite: /xbox/i.test(navigator.userAgent) || (!!window.matchMedia && window.matchMedia('(pointer: coarse)').matches),
  // Tatsächlich sichtbarer Bereich: innerHeight kann in Chrome (Adressleiste, Leisten) größer sein als sichtbar.
  // Zusätzlich: sichere Bereiche (Navigationsleiste, Notch) abziehen und Messfehler nachträglich korrigieren.
  trim: 0,
  area() {
    const vv = window.visualViewport, de = document.documentElement;
    const iw = Math.min(window.innerWidth, de.clientWidth || Infinity, vv ? vv.width : Infinity);
    const ih = Math.min(window.innerHeight, de.clientHeight || Infinity, vv ? vv.height : Infinity);
    let sl = 0, sr = 0, st = 0, sb = 0;
    try {
      const cs = getComputedStyle(document.body);
      sl = parseFloat(cs.paddingLeft) || 0; sr = parseFloat(cs.paddingRight) || 0;
      st = parseFloat(cs.paddingTop) || 0; sb = parseFloat(cs.paddingBottom) || 0;
    } catch (e) { /* noch kein body */ }
    return { iw: Math.floor(iw - sl - sr), ih: Math.floor(ih - st - sb - this.trim) };
  },
  // Ragt die Leinwand nach dem Layout doch über den sichtbaren Bereich hinaus? → Überhang in Pixeln
  overflow(canvas) {
    const vv = window.visualViewport, r = canvas.getBoundingClientRect();
    const visBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    return Math.max(0, Math.ceil(Math.max(0, r.bottom - visBottom) + Math.max(0, -r.top) - 0.5)); // zentriert: oben + unten
  },
  fit() {
    const { iw: iw0, ih } = this.area();
    const s = ih / this.h;
    // Touch im Querformat: links und rechts Ränder für die Daumen (Stick, Tasten) – das Spielbild liegt nie unter den Fingern
    const touchLand = typeof document !== 'undefined' && document.body && document.body.classList.contains('touch') && iw0 > ih * 1.2;
    const gut = touchLand ? Math.max(0, Math.min(Math.round(Math.min(200, Math.max(72, iw0 * 0.2))), Math.floor((iw0 - this.min * s) / 2))) : 0;
    const iw = iw0 - 2 * gut, ideal = iw / s;
    if (ideal < this.min) { // Hochformat: Breite füllen, Rest bleibt für Touch-Steuerung
      const s2 = iw / this.min;
      return { w: this.min, scale: s2, cssW: iw, cssH: Math.round(this.h * s2) };
    }
    let w = Math.min(this.max, Math.round(ideal));
    w -= w % 2;
    return { w, scale: s, cssW: iw, cssH: ih }; // ab 640 minimal gestreckt statt Rändern
  },
  get cx() { return this.w / 2; },
};
try { View.soft = typeof Options !== 'undefined' ? Options.bild === 'hd' : (JSON.parse(localStorage.getItem('nachtmahr.opts') || '{}').bild || 'hd') === 'hd'; } catch (e) { View.soft = true; } // schon beim Vorbauen bekannt
if (/[?&]nohd\b/.test(location.search)) View.soft = false;
