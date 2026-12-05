// Eingabe: Tastatur, Gamepad (Xbox/Standard-Mapping inkl. Vibration), Touch. Gehaltene Tasten + Flanken pro Frame.
'use strict';

const Input = (() => {
  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    KeyZ: 'jump', KeyK: 'jump', Space: 'jump',
    KeyX: 'attack', KeyJ: 'attack',
    KeyC: 'sub', KeyL: 'sub',
    ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'dash', KeyI: 'dash',
    Enter: 'start', Escape: 'start', KeyP: 'start',
    Tab: 'map', KeyQ: 'map', // Schloss-Modus: Karte als Overlay (Q liegt beim Spielen mit WASD unter dem Finger)
  };
  const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'sub', 'start', 'dash', 'map'];
  const kb = {}, touch = {}, held = {}, prev = {}, pressed = {}, latch = {}, prevReal = {};
  // Stick in Menüs: ↑↓ gehalten wiederholt sich (erst nach einer Pause, dann im Takt) – nur in Listen, nicht bei Schaltern (←→),
  // Namenseingabe oder Gesprächen; eine aus dem vorigen Zustand mitgebrachte Richtung wiederholt erst nach dem Loslassen
  const rep = { dir: null, n: 0, state: null, block: null };
  const REPEAT = ['title', 'options', 'sections', 'pausesec', 'milestones', 'tools', 'equip', 'shop', 'pause', 'warp', 'status', 'map']; // Bestiarium, Warp-Ziele, Karte (gezoomt) blättern auch
  let remapTouch = null; // Stick neu deuten, wenn das Spiel zwischen Spiel- und Menüzustand wechselt (setupTouch)
  const inMenu = () => typeof Game !== 'undefined' && Game.state !== 'play';
  let demoFn = null, realHit = false, tapHit = false; // Demo-Modus: Eingaben kommen aus einer Funktion, echte Tasten beenden ihn
  let anyListener = null, lastDevice = 'keys', padName = null, padIndex = -1, prevPadBack = false;
  let toast = null, castleCls = null; // body.castle: Karten-Knopf auf dem Touchscreen nur im Schloss-Modus

  window.addEventListener('keydown', e => {
    lastDevice = 'keys';
    if (anyListener) anyListener();
    if (e.code === 'KeyF') { Game.toggleFullscreen(); return; }
    if (e.code !== 'Escape') Game.autoFullscreen();
    if (e.code === 'KeyM') { Audio8.toggleMute(); return; }
    if (e.code === 'KeyV') { Game.toggleCrt(); return; }
    const a = KEYS[e.code];
    if (!a) return;
    e.preventDefault();
    if (!e.repeat) latch[a] = true; // kurze Taps überleben bis zum nächsten Frame
    kb[a] = true;
  });
  window.addEventListener('keyup', e => {
    const a = KEYS[e.code];
    if (a) { kb[a] = false; e.preventDefault(); }
  });
  window.addEventListener('blur', () => ACTIONS.forEach(a => { kb[a] = false; touch[a] = false; }));
  window.addEventListener('pointerdown', () => { tapHit = true; if (anyListener) anyListener(); Game.autoFullscreen(); });
  window.addEventListener('pointerup', () => Game.autoFullscreen());
  window.addEventListener('touchend', () => Game.autoFullscreen());

  // ---------------- Gamepad ----------------
  const niceName = (id) => /xbox|xinput|045e/i.test(id) ? 'XBOX CONTROLLER' : /dualsense|dualshock|054c/i.test(id) ? 'PLAYSTATION CONTROLLER' : 'CONTROLLER';
  window.addEventListener('gamepadconnected', e => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [], cur = padIndex >= 0 && padIndex !== e.gamepad.index ? pads[padIndex] : null;
    if (cur && cur.connected !== false && typeof Castle !== 'undefined' && Castle.on && typeof Game !== 'undefined' && Game.state !== 'title') return; // im Schloss bleibt der erste Controller beim Helden; der neue kann als Irrlicht einsteigen (js/irrlicht.js)
    padName = niceName(e.gamepad.id); padIndex = e.gamepad.index; lastDevice = 'pad';
    toast = { text: tr('padOn', padName), t: 180 };
    rumble(0.3, 0.3, 150);
  });
  window.addEventListener('gamepaddisconnected', e => {
    if (e.gamepad.index === padIndex) { padIndex = -1; toast = { text: tr('padOff'), t: 150 }; }
  });

  function activePad() { // der Controller des Irrlichts (zweiter Spieler, js/irrlicht.js) steuert nie den Helden
    const pads = navigator.getGamepads ? navigator.getGamepads() : [], skip = typeof Irrlicht !== 'undefined' ? Irrlicht.padIdx : -1;
    if (padIndex >= 0 && padIndex !== skip && pads[padIndex] && pads[padIndex].connected !== false) return pads[padIndex];
    for (const p of pads) if (p && p.connected && p.index !== skip) { if (p.index !== padIndex) padName = niceName(p.id); padIndex = p.index; return p; }
    return null;
  }
  // Titelbild: drückt man dort an einem anderen Controller frisch eine Taste, steuert dieser danach den Helden (der andere kann im
  // Schloss als Irrlicht einsteigen). Frisch heißt: vorher einmal losgelassen gesehen, ein Controller mit Dauer-Taste übernimmt nie
  const spare = [];
  function titleSwap() {
    if (typeof Game === 'undefined' || Game.state !== 'title' || !navigator.getGamepads) { spare.length = 0; return; }
    for (const q of navigator.getGamepads()) {
      if (!q || !q.connected || q.index === padIndex) continue;
      const d = q.buttons.some(b => b.pressed);
      if (d && spare[q.index] === false) { padIndex = q.index; padName = niceName(q.id); lastDevice = 'pad'; spare.length = 0; return; }
      spare[q.index] = d;
    }
  }

  function pollPad() {
    const out = {};
    titleSwap();
    const p = activePad();
    if (!p) return out;
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const dz = 0.38;
    out.left = b(14) || ax < -dz;
    out.right = b(15) || ax > dz;
    out.up = b(12) || ay < -0.55;
    out.down = b(13) || ay > 0.55;
    out.jump = b(0);                       // A
    out.attack = b(2) || b(1);             // X oder B
    out.sub = b(3) || b(7);                // Y oder RT
    out.dash = b(5) || b(4) || b(6);       // RB, LB oder LT: Dash
    out.start = b(9);                      // Menü-Taste
    const back = b(8);                     // Ansicht-/Select-Taste: im Schloss-Modus die Karte, im Arcade-Modus der Ton
    const castle = typeof Castle !== 'undefined' && Castle.on;
    if (back && !prevPadBack && !castle) Audio8.toggleMute();
    prevPadBack = back;
    out.map = castle && back;
    if (p.buttons.some(x => x.pressed) || Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5) {
      lastDevice = 'pad';
      if (anyListener) anyListener();
    }
    return out;
  }

  // Dual-Rumble (Edge/Chrome mit Xbox-Controller). Stärke 0..1, Dauer in ms. Gedrosselt: früher ging jeder Aufruf (bis zu Dutzende je
  // Sekunde) als eigener Auftrag an den Browser. Jetzt höchstens einer je 110 ms, und eine schwächere unterbricht keine laufende Vibration.
  let rumAt = -1e9, rumEnd = 0, rumPow = 0;
  function rumble(strong, weak, ms) {
    if (typeof Flug !== 'undefined' && Flug.stufe > 0) return; // Schonmodus nach einem Absturz: keine Vibration
    const now = performance.now(), pow = Math.max(strong, weak * 0.7);
    if (now - rumAt < 110 || (now < rumEnd - 40 && pow <= rumPow + 0.04)) return;
    try {
      const p = activePad();
      const act = p && p.vibrationActuator;
      if (!act || !act.playEffect) return;
      rumAt = now; rumEnd = now + ms; rumPow = pow;
      if (typeof Flug !== 'undefined') Flug.spur('V');
      const q = act.playEffect('dual-rumble', { startDelay: 0, duration: Math.min(1200, ms), strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) });
      if (q && q.catch) q.catch(() => {});
    } catch (e) { /* nicht unterstützt */ }
  }

  // ---------------- Touch: schwebender Stick (linke Hälfte) + große Tasten (rechts) ----------------
  function setupTouch() {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) document.body.classList.add('touch');
    const btns = [...document.querySelectorAll('#touch .tbtn')];
    const base = document.getElementById('stickBase'), knob = document.getElementById('stickKnob'), hint = document.getElementById('stickHint');
    const active = new Map(); // touchId -> Taste
    let fullTouch = null; // Vollbild-Knopf: erst beim Loslassen umschalten (Browser verlangen eine abgeschlossene Geste)
    const taps = new Map(); // touchId -> Startpunkt eines möglichen Tipps in einem Menü
    remapTouch = () => { refresh(); showStick(); };
    const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0, dir: null, t0: 0, max: 0 };
    let menuT = null; // Finger im Pausenmenü (wischen/tippen)
    const refresh = () => {
      ACTIONS.forEach(a => { touch[a] = false; });
      active.forEach(a => { touch[a] = true; });
      if (stick.id !== null) {
        const { dx, dy } = stick, dz = 14, ax = Math.abs(dx), ay = Math.abs(dy);
        if (inMenu()) { // Menüs: nur die stärkere Achse, Schwelle mit Spiel (rastet bei 26 px ein, löst unter 12 px), keine Schrägen
          const d = Math.hypot(dx, dy), want = ax > ay ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
          if (stick.dir && d < 12) stick.dir = null;
          else if (!stick.dir && d > 26) stick.dir = want;
          else if (stick.dir && want !== stick.dir && Math.max(ax, ay) > Math.min(ax, ay) * 2 && d > 26) stick.dir = want; // nur bei deutlich anderer Richtung umschwenken
          if (stick.dir) touch[stick.dir] = true;
        } else {
          stick.dir = null;
          if (dx < -dz && ax > ay * 0.45) touch.left = true;
          if (dx > dz && ax > ay * 0.45) touch.right = true;
          if (dy < -dz && ay > ax * 0.45) touch.up = true;
          if (dy > dz && ay > ax * 0.45) touch.down = true;
        }
      } else stick.dir = null;
      rep.dir = stick.dir;
      btns.forEach(b => b.classList.toggle('on', !!touch[b.dataset.k]));
    };
    const hitTest = (x, y) => { // großzügig: nächstgelegene Taste, gemessen in Tastenradien (kleine Tasten verlieren nicht gegen große)
      let best = null, bd = 1e9;
      for (const b of btns) {
        const r = b.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
        const d = Math.hypot(x - cx, y - cy) / Math.max(1, r.width / 2);
        if (d < bd) { bd = d; best = b.dataset.k; }
      }
      return bd < 1.75 ? best : null;
    };
    const showStick = () => {
      base.classList.toggle('on', stick.id !== null);
      if (stick.id === null) return;
      base.style.left = stick.ox + 'px'; base.style.top = stick.oy + 'px';
      const d = Math.hypot(stick.dx, stick.dy), k = d > 40 ? 40 / d : 1;
      knob.style.transform = `translate(${stick.dx * k}px, ${stick.dy * k}px)`;
    };
    const onTouch = e => {
      lastDevice = 'touch';
      if (anyListener) anyListener();
      for (const tc of e.changedTouches) {
        const id = tc.identifier, x = tc.clientX, y = tc.clientY;
        if (e.type === 'touchstart') {
          const a = hitTest(x, y), btn = a && a !== 'full' && (x > window.innerWidth * 0.45 || a === 'start');
          // Pause: wischen = auswählen, tippen (beim Loslassen) = Menüpunkt bzw. weiter. Die Tasten bleiben Tasten (A bestätigt den
          // gewählten Punkt) – vorher galt ein Druck auf A als Tipp auf die Menüzeile in derselben Höhe, oft ZUM TITEL
          if (!btn && a !== 'full' && typeof Game !== 'undefined' && Game.state === 'pause') { menuT = { id, y, acc: 0, moved: false }; continue; }
          if (a === 'full') { fullTouch = id; continue; }
          if (btn) { latch[a] = true; active.set(id, a); continue; }
          if (inMenu()) taps.set(id, { x, y, t0: performance.now() }); // Menüs: kurzer Tipp auf einen Eintrag wählt ihn
          if (x < window.innerWidth * 0.5 && stick.id === null) { stick.id = id; stick.ox = x; stick.oy = y; stick.dx = 0; stick.dy = 0; if (hint) hint.style.display = 'none'; }
        } else if (e.type === 'touchmove') {
          const tp = taps.get(id); if (tp && Math.hypot(x - tp.x, y - tp.y) > 12) taps.delete(id);
          if (menuT && id === menuT.id) { // Pause: senkrecht wischen blättert durch die Punkte
            menuT.acc += y - menuT.y; menuT.y = y;
            while (Math.abs(menuT.acc) >= 22) { const d = Math.sign(menuT.acc); latch[d > 0 ? 'down' : 'up'] = true; menuT.acc -= d * 22; menuT.moved = true; }
            continue;
          }
          if (id === stick.id) {
            stick.dx = x - stick.ox; stick.dy = y - stick.oy;
            const d = Math.hypot(stick.dx, stick.dy);
            if (d > 70) { stick.ox += stick.dx * (1 - 70 / d); stick.oy += stick.dy * (1 - 70 / d); stick.dx = x - stick.ox; stick.dy = y - stick.oy; }
          } else if (active.has(id)) { const a = hitTest(x, y); if (a) active.set(id, a); }
        } else {
          if (menuT && id === menuT.id) { const m = menuT; menuT = null; if (!m.moved && e.type === 'touchend' && typeof Game !== 'undefined' && Game.state === 'pause' && !Game.pauseTouch(x, y)) latch.start = true; continue; }
          if (id === fullTouch) { fullTouch = null; if (e.type === 'touchend' && typeof Game !== 'undefined') Game.toggleFullscreen(); }
          const tp = taps.get(id); taps.delete(id);
          if (tp && e.type === 'touchend' && performance.now() - tp.t0 < 350 && inMenu() && Game.menuTap) { const act = Game.menuTap(x, y); if (act) latch[act] = true; }
          if (id === stick.id) { stick.id = null; stick.dx = stick.dy = 0; }
          active.delete(id);
        }
      }
      refresh(); showStick();
      e.preventDefault();
    };
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(ev => document.addEventListener(ev, onTouch, { passive: false }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupTouch); else setupTouch();

  function update() {
    const pad = pollPad(), demo = demoFn ? demoFn() : null;
    realHit = tapHit; tapHit = false;
    const st = typeof Game !== 'undefined' ? Game.state : null;
    if (st !== rep.state) { rep.state = st; if (remapTouch) remapTouch(); rep.block = rep.dir; rep.n = 0; } // neuer Zustand: Stick neu deuten, mitgebrachte Richtung sperren
    if (rep.block && rep.dir !== rep.block) rep.block = null;
    if (rep.dir !== rep.last) { rep.last = rep.dir; rep.n = 0; }
    if ((rep.dir === 'up' || rep.dir === 'down') && !rep.block && REPEAT.includes(st)) { rep.n++; if (rep.n >= 28 && (rep.n - 28) % 9 === 0) latch[rep.dir] = true; } // nach ½ s alle 0,15 s ein Schritt
    else rep.n = 0;
    ACTIONS.forEach(a => {
      const real = !!(kb[a] || touch[a] || pad[a] || latch[a]);
      if (real && (!prevReal[a] || latch[a])) realHit = true; // echte, frisch gedrückte Taste
      prevReal[a] = real;
      prev[a] = held[a];
      held[a] = demo ? !!demo[a] : real;
      pressed[a] = (held[a] && !prev[a]) || (!demo && !!latch[a]);
      latch[a] = false;
    });
    if (toast && --toast.t <= 0) toast = null;
    const cm = typeof Castle !== 'undefined' && !!Castle.on;
    if (cm !== castleCls) { castleCls = cm; document.body.classList.toggle('castle', cm); }
  }

  function onAny(fn) { anyListener = fn; }
  function clear() { ACTIONS.forEach(a => { pressed[a] = false; }); }

  return {
    held, pressed, update, onAny, clear, rumble,
    setDemo(fn) { demoFn = fn; }, get realHit() { return realHit; },
    get device() { return lastDevice; }, get padName() { return padIndex >= 0 ? padName : null; }, get toast() { return toast; },
    get padIndex() { return padIndex; }, say(text, t = 180) { toast = { text, t }; }, // Controller des Helden; Hinweis oben (js/irrlicht.js)
  };
})();
