# Der Portier im Hotel Krat (drawConcierge in js/castle.js) in Blender: Holzpuppe mit Kugelgelenken, Klappkiefer, aufgemaltem Haar,
# roten Bäckchen, Monokel an der Kette, grünem Frack mit Goldknöpfen, weißem Hemd und roter Fliege. Die Nase fehlt hier: Sie wächst
# beim Lügen und wird im Spiel gezeichnet (Ansatz bei Bildpunkt 25/23). Bild 40×48 Spielpixel, Füße unten in der Mitte (20/48),
# Blick nach rechts. Posen: idle0/idle1 (Atmen), blink (Augen zu), gruss (Hand einladend gehoben), sprich (Kiefer offen).
# Aufruf: python bl.py portier_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_portier", "ss": 8}'; danach pack_portier.py
import bpy, bmesh, math, os
_src = open(os.path.join(CFG['dir'], 'uhr_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index("SS = CFG.get('ss', 6)")], 'uhr-helpers', 'exec'))

def portier(pose):
    mats()
    WD, WL, JT = M('#d8a468', 0.38), M('#ecc088', 0.35), M('#8a5a30', 0.5)
    GRN, GRND, GOLD, WHITE, RED = M('#1f6a45', 0.5), M('#134430', 0.55), M('#f2c040', 0.25, 0.85), M('#f4f0e8', 0.55), M('#c01c2c', 0.4)
    TRS, SHOE, HAIR, EYEW, PUP = M('#262634', 0.6), M('#141018', 0.15, 0.2), M('#16141c', 0.12, 0.1), M('#fcfcfc', 0.3), M('#1c1424', 0.2)
    CHEEK, LIP, GLAS, DARK = M('#e86058', 0.5), M('#9c3428', 0.5), M('#bfe8f0', 0.05, 0.0), M('#3a1810', 0.7)
    dy = -0.5 if pose == 'idle1' else 0.0
    # Schuhe, Hose, Kniegelenke
    for x, d in ((17.4, 1.2), (22.6, -1.2)):
        box(x + 0.9, 47.0, d - 0.5, 4.8, 1.9, 4.6, SHOE, 0.5)
        tube((x, 42.6), (x, 46.4), 1.55, 1.45, TRS, d, d); S(x, 42.0, d, 1.5, JT)
        tube((x + 0.2, 36.5 + dy * 0.3), (x, 41.4), 1.8, 1.55, TRS, d, d)
    # Frack: Leib, Schöße, Hemdbrust, Revers, Knöpfe
    lathe(20, [(26.0 + dy, 3.6), (27.6 + dy, 5.1), (31.5 + dy, 4.9), (35.5 + dy, 4.3), (37.2 + dy, 4.2)], GRN, 0, 32)
    prism(15.6, 38.5 + dy, 2.2, [(-1.6, -4.0), (2.2, -4.0), (1.2, 4.6), (-2.6, 3.6)], 1.6, GRND, 0.3)
    prism(18.2, 38.5 + dy, 3.2, [(-1.8, -4.0), (2.0, -4.0), (1.2, 4.4), (-2.0, 3.6)], 1.4, GRND, 0.3)
    prism(21.4, 29.4 + dy, -4.5, [(-1.9, -3.2), (1.9, -3.2), (0.0, 4.2)], 0.9, WHITE, 0.15)
    for s in (-1, 1): prism(21.4 + s * 1.9, 29.2 + dy, -4.7, [(-0.2 * s, -3.4), (1.2 * s, -2.2), (-1.6 * s, 4.0)], 0.8, GRND, 0.15)
    for k in range(2): S(21.5, 30.0 + dy + k * 1.7, -5.15, 0.42, GOLD)
    for s in (-1, 1): S(21.4 + s * 2.6, 33.6 + dy, -4.5, 0.5, GOLD)
    curve([(17.6, 29.6 + dy), (18.4, 31.0 + dy), (19.6, 30.8 + dy)], 0.2, 0.2, GOLD, -4.9)   # gekreuzte Schlüssel am Revers, angedeutet
    S(17.5, 29.2 + dy, -4.7, 0.5, GOLD)
    # Arme mit Kugelgelenken und Holzhänden
    def arm(sh, el, ha, d):
        S(sh[0], sh[1], d, 1.75, GRN); tube(sh, el, 1.45, 1.3, GRN, d, d - 0.5); S(el[0], el[1], d - 0.5, 1.3, JT)
        tube(el, ha, 1.3, 1.15, GRN, d - 0.5, d - 1.2); ringh(ha[0], ha[1], d - 1.2, 1.15, 0.4, WHITE); S(ha[0] + 0.25, ha[1] + 0.8, d - 1.6, 1.15, WD)
    if pose == 'gruss':
        arm((24.8, 27.6 + dy), (28.2, 30.4 + dy), (31.6, 27.2 + dy), -2.2)
        for k in range(3): tube((31.9, 27.2 + dy - 0.6 + k * 0.7), (34.2, 26.0 + dy + k * 1.0), 0.45, 0.35, WL, -3.9, -3.9)
    else:
        arm((24.8, 27.6 + dy), (27.0, 32.0 + dy), (28.2, 33.4 + dy), -2.2)
    arm((15.2, 27.6 + dy), (13.6, 32.0 + dy), (14.2, 35.0 + dy), 1.4)
    # Hals mit Gelenk, Kragen, Fliege
    S(20.2, 25.2 + dy, 0, 1.6, JT); ringh(20.2, 26.2 + dy, 0, 2.1, 0.6, WHITE)
    for s in (-1, 1): prism(21.4 + s * 0.4, 27.4 + dy, -5.6, [(0, 0), (s * 2.6, -1.5), (s * 2.6, 1.5)], 0.9, RED, 0.15)
    S(21.4, 27.4 + dy, -6.3, 0.75, RED)
    # Kopf
    hx, hy, r = 20.6, 20.2 + dy, 4.7
    S(hx, hy, 0, r, WD, r * 0.94, r)
    drop = 0.9 if pose == 'sprich' else 0.0
    S(hx + 0.9, hy + r * 0.62 + drop, -r * 0.42, r * 0.5, WL, r * 0.36, r * 0.5)                                    # Klappkiefer
    for s in (-1, 1): curve([(hx + 1.0 + s * 1.5, hy + r * 0.28), (hx + 1.0 + s * 1.6, hy + r * 0.92 + drop)], 0.2, 0.2, JT, -r * 0.86)   # Kieferschlitze
    S(hx + 1.0, hy + r * 0.44 + drop * 0.3, -r * 0.86, r * 0.24, DARK if drop else LIP, r * (0.24 if drop else 0.06), r * 0.16)
    for k, ex in enumerate((hx + 0.1, hx + 2.9)):
        if pose == 'blink': curve([(ex - 0.8, hy - 0.5), (ex, hy - 0.2), (ex + 0.8, hy - 0.5)], 0.28, 0.28, JT, -r * 0.94)
        else: S(ex, hy - 0.6, -r * 0.84, 0.95, EYEW); S(ex + 0.3, hy - 0.5, -r * 1.0, 0.5, PUP)
        curve([(ex - 1.0, hy - 2.0), (ex + 0.1, hy - 2.5), (ex + 1.1, hy - 2.1)], 0.3, 0.3, HAIR, -r * 0.82)
    ring(hx + 2.9, hy - 0.6, -r * 1.06, 1.75, 0.5, GOLD)                                                              # Monokel mit Kette
    curve([(hx + 4.2, hy + 0.4), (hx + 4.4, hy + 3.6), (hx + 2.8, hy + 7.0)], 0.14, 0.14, GOLD, -r * 0.8)
    for ex in (hx - 1.2, hx + 4.0): S(ex, hy + 1.4, -r * 0.72, 0.85, CHEEK, 0.8, 0.5)                                  # Bäckchen
    S(hx - 3.2, hy + 0.2, -0.6, 1.1, WL, 1.3, 0.8)                                                                    # Ohr
    # pomadiges, aufgemaltes Haar mit Scheitel und Glanz
    S(hx - 0.5, hy - 1.4, 0.5, r * 1.0, HAIR, r * 0.86, r * 0.98)
    S(hx + 1.0, hy - 4.4, -1.2, 2.6, HAIR, 1.0, 2.2); S(hx - 3.2, hy - 1.6, -0.8, 1.2, HAIR, 2.0, 1.0)
    curve([(hx - 1.8, hy - 4.8), (hx + 0.2, hy - 5.4), (hx + 2.2, hy - 4.9)], 0.22, 0.12, M('#8c90b0', 0.2), -3.2)
    shot('portier_' + pose)

SS = CFG.get('ss', 8)
os.makedirs(CFG['out'], exist_ok=True)
for pose in ('idle0', 'idle1', 'blink', 'gruss', 'sprich'): stage(40, 48, SS); portier(pose)
print('ok')
