# NACHTMAHR Remastered (Early Access)

Das Schloss in 3D, spielbar direkt im Browser. Die Große Halle ist aus den echten Raumdaten des Originals gebaut, danach geht es weiter durch neue Abschnitte.

**Spielen:** `remastered/index.html` öffnen (eine einzige Datei, three.js kommt vom CDN).

## Weg durchs Schloss

Große Halle (drei Siegel) → Sturmgalerie → Sturmzinnen → Leuchtersaal → Riesenfledermaus → Seelenstrudel → Herz des Strudels → Glasturm

## Figuren

- **Henrik**: Peitsche mit großer Reichweite
- **Thea**: Enterhaken greift Ringe aus größerer Entfernung, doppeltes Gold
- **Quirin**: schwebt mit gehaltener Sprungtaste, verschießt Sterne

## Steuerung

| Taste | Aktion |
|---|---|
| ◀ ▶ ▲ ▼ / WASD | laufen, Treppen, ducken |
| Z / Leertaste | springen, zweimal für Doppelsprung |
| X | Hieb, in der Luft an Ringen einhaken |
| Shift | Dash |
| C | Spiegelwelt |
| V | Echo: wiederholt die letzten vier Sekunden, bleibt in der Sturmgalerie auf der Druckplatte stehen |
| T | Figur wechseln |
| G / F | Qualität oder Leistung / FPS-Zähler |
| M | Ton |

Gamepad und Touch funktionieren ebenfalls.

## Selbst bauen

`python3 quellen/bauen.py` setzt `index.html` neu zusammen (braucht Python 3 und Node). Modelle entstehen mit Blender als Python-Modul (`quellen/blender`), Fenster mit `glas.py`, Musik in `quellen/musik`: `mus2.py` (Partitur und Rhythmusgruppe), `orch.py` (Orchester), `bogen.py`, `enc.sh`. Die Orchesterklänge stammen aus dem freien Soundfont FluidR3 GM von Frank Wen (MIT-Lizenz).

## Stand

Early Access: Der Thronsaal fehlt noch, Spielstände werden nicht gespeichert.
