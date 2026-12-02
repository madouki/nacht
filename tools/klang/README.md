# Klangwerk

Die Geräusche des Spiels werden gerechnet, nicht aufgenommen. `js/klangwerk.js` enthält die Synthese (läuft im Spiel als Worker), `js/klang.js` verbindet sie mit der Klang-Engine `js/audio.js`.

- **Neues Geräusch:** in `js/klangwerk.js` eine Zeile `D(name, dauer, varianten, lautheit, bau)` ergänzen. `lautheit` ist das Ziel in LUFS im lautesten 100-ms-Fenster; am Ausgang kommen rund 3 dB weniger an. Treffer liegen bei −23, Tode und Boss-Treffer bei −18, Schritte bei −35 bis −39.
- **Neuer Gegner:** in `js/klang.js` unter `MATERIAL` Klasse, Material und Tonhöhe eintragen. Unterklassen erben.
- **Neues Gebiet:** in `js/klang.js` unter `RAUM` Maße, Nachhallzeit und Hallanteil (`wet`, höchstens 0,25) eintragen.
- **Prüfen:** `node tools/klang/pruef.js` rechnet alle Klänge und meldet Ausreißer bei Lautheit, Spitzen, Gleichanteil und Rechenzeit.

Fehlt der Worker (zum Beispiel beim Öffnen als lokale Datei), spielen die alten 8-Bit-Töne und der einfache Hall.
