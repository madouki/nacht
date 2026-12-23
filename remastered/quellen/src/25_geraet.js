// =====================================================================================================
// Geraete: Handy (Vollbild, Querformat, Tasten neben dem Spielfeld), Controller (Xbox, Chrome, Edge), Pause
// =====================================================================================================
const PADN = { an: 0, i: -1, alt: [], rep: 0, name: '' }, FS = { nein: 0 }; let paused = false;
const KTAST = { ...KEYL }, KPAD = { m: 'Y', o: 'RT', a: 'X', j: 'A' };
function eingabe(pad) { if (!!PADN.an === !!pad) return; PADN.an = pad ? 1 : 0; Object.assign(KEYL, pad ? KPAD : KTAST); if (HW2.m) HW2.cur = 0; document.body.classList.toggle('pad', !!pad); size(); }
// Belegung nach Standard-Layout: A springen, X Hieb, RB/LB Dash, Y Spiegelwelt, RT/LT Echo, B Dash, Menue Pause, Ansicht Figur
const padBtn = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .4); };
function padLesen() { let L = []; try { L = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected !== false && p.buttons.length > 3); } catch (_) { return null; }
  // Der Controller, der zuletzt bedient wurde, hat das Wort
  for (const p of L) if (p.index !== PADN.i && (p.buttons.some(b => b.pressed) || p.axes.some((a, k) => k < 4 && Math.abs(a) > .6))) { PADN.i = p.index; PADN.alt = p.buttons.map(b => b.pressed); } return L.find(p => p.index === PADN.i) || null; }
function padStep() { const p = padLesen(); PADN.p = p; if (!p) { if (PADN.an) eingabe(0); return; } const neu = i => padBtn(p, i) && !PADN.alt[i], x = p.axes[0] || 0, any = p.buttons.some(b => b.pressed) || Math.abs(x) > .5 || Math.abs(p.axes[1] || 0) > .5; if (any) eingabe(1);
  if (MO.an) { ladenPad(p, neu); PADN.alt = p.buttons.map((b, i) => padBtn(p, i)); return; }
  if (TE.an) { testPad(p, neu); PADN.alt = p.buttons.map((b, i) => padBtn(p, i)); if (PADN.warte && !padBtn(p, 0) && !padBtn(p, 1)) PADN.warte = 0; return; } if (neu(4) && (paused || game === 'title')) { testAuf(1); TE.rep = true; PADN.alt = p.buttons.map((b, i) => padBtn(p, i)); return; }
  if (game === 'title') { const d = padBtn(p, 14) || x < -.5 ? -1 : padBtn(p, 15) || x > .5 ? 1 : 0; if (d && d !== PADN.rep) { const o = [0, 2, 1, 3], k = o.indexOf(HERO); if (TI.on) setHero(o[(k + d + 4) % 4]); } PADN.rep = d; if (!$('go').disabled) { if (neu(0) || neu(9) || neu(2)) { vollbild(); if (SV.d && !neu(2)) fortsetzen(); else GO(); P0.j = true; PADN.warte = 1; } else if (neu(3)) document.querySelector(`.md[data-m="${MODE ? 0 : 1}"]`).click(); } }
  else { if ($('fin').className && neu(0)) { $('nochmal').click(); return; } if (neu(9)) pause(!paused); else if (paused && (neu(0) || neu(1))) { pause(false); PADN.warte = 1; } if (neu(8) && !dead && !paused) setHero((HERO + 1) % CAST.length, 1); if (neu(11)) setMode(MODE ? 0 : 1); }
  if (A.ac && A.ac.state === 'suspended' && any) A.ac.resume(); if (PADN.warte && !padBtn(p, 0) && !padBtn(p, 1)) PADN.warte = 0; PADN.alt = p.buttons.map((b, i) => padBtn(p, i)); }
function padTasten() { const p = PADN.p, o = {}; if (!p) return o; const b = i => padBtn(p, i), x = p.axes[0] || 0, y = p.axes[1] || 0, std = p.mapping === 'standard' || p.buttons.length > 12, w = PADN.warte;
  o.l = b(14) && std || x < -.32; o.r = b(15) && std || x > .32; o.u = b(12) && std || y < -.55; o.d = b(13) && std || y > .55; o.j = !w && b(0); o.a = b(2); o.s = b(5) || b(4) || !w && b(1); o.m = b(3); o.o = b(7) || b(6); return o; }
// Ruetteln: bei Treffern und Erschuetterungen
function ruettel(k, ms) { const p = PADN.p, v = PADN.an && p && p.vibrationActuator; if (!v || !v.playEffect || STURM.calm) return; try { const q = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * .7) }); if (q && q.catch) q.catch(() => {}); } catch (_) {} }
let ruT = 0, ruS = 0; function stepRuettel(dt) { ruT -= dt; if (shake > ruS + .08 && ruT <= 0) { ruettel(shake * 1.3, 90 + shake * 260); ruT = .14; } ruS = shake; }
function pause(an) { if (game === 'title' || an === paused) return; paused = an; $('pause').classList.toggle('an', an); for (const k in K) K[k] = 0; if (A.main && !A.mute) A.main.gain.value = an ? .25 : 1; if (an) $('weiter').focus({ preventScroll: true }); else { $('weiter').blur(); if (TOUCH) vollbild(); } }
// Vollbild und Querformat: Browser erlauben das erst nach dem ersten Antippen
function vollbild() { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f || FS.nein || document.fullscreenElement || document.webkitFullscreenElement) { quer(); return; } try { const q = f.call(e, { navigationUI: 'hide' }); if (q && q.then) q.then(quer).catch(() => { FS.nein++; }); else quer(); } catch (_) { FS.nein++; } }
function quer() { try { const q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (q && q.catch) q.catch(() => {}); } catch (_) {} }
function geraetInit() { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad';
  addEventListener('gamepadconnected', e => { PADN.i = e.gamepad.index; PADN.alt = e.gamepad.buttons.map(() => true); if (game === 'title') eingabe(1); else say('', 'Controller verbunden', 1.8); }); addEventListener('gamepaddisconnected', e => { if (e.gamepad.index !== PADN.i) return; PADN.i = -1; eingabe(0); if (game !== 'title') pause(true); });
  // B loest im Xbox-Browser „Zurueck“ aus: ein Zwischeneintrag faengt das ab
  if (/Xbox/i.test(navigator.userAgent)) { try { history.pushState({ n: 1 }, ''); addEventListener('popstate', () => history.pushState({ n: 1 }, '')); } catch (_) {} }
  addEventListener('keydown', e => { if (PADN.an) eingabe(0); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && game !== 'title') pause(!paused); if (A.ac && A.ac.state === 'suspended') A.ac.resume(); }); addEventListener('pointerdown', () => { if (A.ac && A.ac.state === 'suspended') A.ac.resume(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  $('weiter').onclick = () => pause(false); $('kpause').onclick = () => pause(true); $('pfig').onclick = () => setHero((HERO + 1) % CAST.length, 1); $('pgra').onclick = () => setMode(MODE ? 0 : 1); $('pton').onclick = () => { A.mute = !A.mute; if (A.main) A.main.gain.value = A.mute ? 0 : .25; };
  if (TOUCH) { document.body.classList.add('touch'); addEventListener('touchend', () => { if (!paused) vollbild(); }, { passive: true }); addEventListener('orientationchange', () => setTimeout(size, 250)); for (const b of document.querySelectorAll('.k')) b.addEventListener('pointerdown', () => { if (navigator.vibrate) navigator.vibrate(7); if (PADN.an) eingabe(0); }); } }
geraetInit();
