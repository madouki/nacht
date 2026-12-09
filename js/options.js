// Spieloptionen (Titel → OPTIONEN), dauerhaft im Browser gespeichert.
'use strict';

const Options = (() => {
  const KEY = 'nachtmahr.opts';
  const o = { easy: false, maxWhip: false, infHearts: false, bild: 'hd', music: 8, sfx: 8, hdsfx: true, hdmusic: true, character: 'henrik', fullscreen: true,
    lang: 'en', voice: false, bloom: true, gore: true, speed: 100, guide: true, allRelics: false, maxLevel: false, god: false, skin: '' }; // skin: zweiter Look des Helden ('adv' = Abenteurer, nur Henrik) // die letzten drei: Testhilfen // guide: Wegweiser-Pfeil im Schloss
  try { Object.assign(o, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* privat */ }
  if ((o.optVer || 0) < 2) o.voice = false; // Sprachausgabe standardmäßig aus (auch für alte Speicherstände)
  if ((o.optVer || 0) < 3) o.guide = true;  // Wegweiser standardmäßig an: ohne ihn verirrt man sich leicht (einmalig auch für alte Speicherstände)
  // Sprache aus dem Browser, solange niemand selbst eine gewählt hat (langSet). Bis Version 3 stand ohne Wahl immer 'en' im Speicher:
  // solche Stände bekommen einmalig die Browsersprache, eine bewusst gewählte andere Sprache bleibt
  if (!o.langSet && (o.lang === 'en' || !o.lang)) {
    try {
      const LS = ['de', 'en', 'fr', 'es', 'ja', 'zh', 'it', 'ro'], q = new URLSearchParams(location.search).get('lang');
      const want = [q, ...(navigator.languages || []), navigator.language].filter(Boolean).map(l => String(l).slice(0, 2).toLowerCase());
      o.lang = want.find(l => LS.includes(l)) || 'en';
    } catch (e) { o.lang = 'en'; }
  }
  o.optVer = 4;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* privat */ } };
  return {
    get easy() { return o.easy; }, get maxWhip() { return o.maxWhip; }, get infHearts() { return o.infHearts; },
    get bild() { return ['hd', 'pixel', 'crt'].includes(o.bild) ? o.bild : 'hd'; }, get music() { return o.music; }, get sfx() { return Number.isFinite(o.sfx) ? Math.max(0, Math.min(10, o.sfx)) : 8; }, get hdsfx() { return o.hdsfx !== false; }, get hdmusic() { return o.hdmusic !== false; }, // Effekte: Lautstärke, HD oder 8-Bit (js/klang.js)
    get character() { return o.character; }, get fullscreen() { return o.fullscreen; },
    get lang() { return o.lang; }, get voice() { return o.voice; }, get guide() { return o.guide !== false; }, get bloom() { return o.bloom !== false; }, get gore() { return o.gore !== false; }, get speed() { return [100, 85, 70].includes(o.speed) ? o.speed : 100; },
    get skin() { return o.skin || ''; },
    get allRelics() { return !!o.allRelics; }, get maxLevel() { return !!o.maxLevel; }, get god() { return !!o.god; },
    get maxHp() { return o.easy ? 32 : 16; },
    get dmgMul() { return o.easy ? 2 : 1; },
    set(k, v) { o[k] = v; if (k === 'lang') o.langSet = true; save(); }, // langSet: ab jetzt keine Browser-Erkennung mehr
    toggle(k) { o[k] = !o[k]; save(); return o[k]; },
  };
})();
