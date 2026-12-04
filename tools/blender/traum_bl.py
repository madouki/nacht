# Geschichte „Das Schloss aus gestohlenen Träumen“ (js/traum.js): die fünf erwachten Schläfer im Nachthemd, der schlaflose Ritter
# Wachholder, Ritter Allium in seiner Knoblauchrüstung, die sitzende Steinstatue und das Traumfeuer.
# Figuren 40×48 (Füße bei 20/48), Blick nach rechts (3/4 von vorn), je zwei Bilder:
#   turm   – die Türmerin: Zipfelmütze, rotes Schultertuch, Handlaterne      brunnen – der Brunnenbauer: Vollbart, gestreiftes Nachthemd, Eimer
#   bild   – die Bildhauerin: Dutt, Marmorstaub, Hammer und Meißel           bau     – der Baumeister: hager, Rundbrille, Bauplan, Stift am Ohr
#   garten – die Gärtnerin und Erfinderin: Schutzbrille, Topf mit kleiner Schnappblume (Bild 1: offen)
#   wach   – Ritter Wachholder: Rüstung, Schlafmütze, Augenringe, Kaffeetasse; sitzt auf einem Baumstumpf
# knob 48×56 (Füße 24/56): ks = steht, kd = sitzt und denkt (je zwei Bilder). statue 56×64. feuer 56×36 (Steinring, Asche, darin ein
# Kegel aus Holzscheiten). fl0–fl5 32×44: Flammen. Aufruf: python bl.py traum_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_traum", "ss": 8}'
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'uhr_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index("SS = CFG.get('ss', 6)")], 'uhr-helpers', 'exec'))
_npc = open(os.path.join(CFG['dir'], 'npc_bl.py'), encoding='utf-8').read()
exec(compile(_npc[_npc.index('def skinmats():'):_npc.index('def bellringer(f):')], 'npc-helpers', 'exec'))

def gown(cx, top, col, dark, r0=4.2, r1=8.2, dy=0.0):  # Nachthemd bis zu den Knöcheln, Saumband
    G, D = M(col, 0.75), M(dark, 0.8)
    lathe(cx, [(top + dy, r0 * 0.8), (top + 2.5 + dy, r0), (top + 9, r0 * 1.12), (40, r1 * 0.9), (45, r1)], G, 0, 36)
    ringh(cx, 44.6, 0, r1 * 0.985, 0.5, D)
    return G, D
def slippers(col, x0=16.6, x1=23.4):
    for x in (x0, x1): S(x + 0.6, 46.8, -2.2, 2.4, M(col, 0.7), 2.9, 1.5)
def cap(hx, hy, col, dark, tip=(1, 1), dy=0.0):  # Zipfelmütze, der Zipfel hängt nach hinten
    C, D = M(col, 0.7), M(dark, 0.75)
    S(hx - 0.4, hy - 3.0 + dy, 0.2, 4.6, C, 4.7, 2.8); ringh(hx - 0.2, hy - 1.6 + dy, 0, 4.5, 0.75, D)
    curve([(hx - 1.2, hy - 5.0 + dy), (hx - 4.4, hy - 6.6 + dy), (hx - 7.2, hy - 3.2 + dy), (hx - 8.0, hy + 1.8 + dy)], 2.4, 1.0, C, 0.6)
    S(hx - 8.1, hy + 3.0 + dy, 0.6, 1.5, M('#f4f0e4', 0.9))

def turm(f):
    mats(); skinmats(); dy = -0.6 if f else 0.0
    slippers('#8c3c4c'); G, D = gown(20, 24, '#c8d0ec', '#8c98c8', dy=dy)
    RED, GLASS, BR = M('#a82c34', 0.7), M('#ffe0a0', 0.2, 0, 4.2), M('#c89838', 0.32, 0.9)
    S(20, 25.4 + dy, -0.6, 5.6, RED, 5.6, 2.8); prism(20.6, 29 + dy, -4.6, [(-3.4, -2.6), (3.4, -2.6), (0.2, 4.2)], 1.0, RED, 0.3)        # Schultertuch
    for k in range(5): S(14.4 + k * 2.9, 28.2 + dy + (k % 2) * 0.5, -3.6, 0.5, M('#e8b030', 0.4, 0.6))                                  # Fransen
    tube((14.8, 26 + dy), (13.2, 33), 1.6, 1.4, G, -0.5, -1.6); S(13.2, 33.8, -1.8, 1.2, SKIN)
    tube((25.2, 26 + dy), (28.6, 29.4 + dy), 1.6, 1.4, G, -0.5, -3.2); S(29.0, 29.8 + dy, -3.4, 1.2, SKIN)
    lx, ly = 30.0, 35.0 + dy                                                                                                           # Handlaterne
    ring(lx, ly - 4.4, -3.6, 1.6, 0.35, BR); lathe(lx, [(ly - 3.4, 0.6), (ly - 2.2, 2.4), (ly - 1.8, 2.4)], BR, -3.6, 20)
    lathe(lx, [(ly - 1.8, 1.8), (ly + 2.2, 1.9)], GLASS, -3.6, 20); lathe(lx, [(ly + 2.2, 2.4), (ly + 3.2, 2.5)], BR, -3.6, 20)
    for a in range(4): tube((lx - 1.8 + a * 1.2, ly - 1.8), (lx - 1.8 + a * 1.2, ly + 2.4), 0.22, 0.22, BR, -5.4, -5.4)
    head(20.6, 18.6, 4.5, dy); HAIR = M('#d8a858', 0.6)
    S(16.8, 20.0 + dy, 0.4, 2.0, HAIR, 1.8, 3.0); curve([(16.4, 21.6 + dy), (15.2, 25.6 + dy), (15.8, 29.4 + dy)], 1.5, 0.8, HAIR, -2.0)  # Zopf
    cap(20.4, 17.2, '#6c7cc0', '#e4e4f4', dy=dy)
    shot('turm%d' % f)

def brunnen(f):
    mats(); skinmats(); dy = -0.6 if f else 0.0
    slippers('#5c4a34', 15.6, 24.4); G, D = gown(20, 24, '#e4dcc4', '#3c7c8c', 5.4, 9.4, dy)
    for k in range(7): a = -1.1 + k * 0.37; tube((20 + math.sin(a) * 5.4, 27 + dy), (20 + math.sin(a) * 9.0, 44), 0.34, 0.34, D, -math.cos(a) * 5.6, -math.cos(a) * 9.1)   # blaue Streifen
    ROPE, WOOD, WOODD = M('#c8a868', 0.75), M('#8c5c30', 0.6), M('#5c3818', 0.65)
    S(15.0, 26.6 + dy, -1, 3.4, ROPE, 2.6, 4.0); ring(14.8, 26.8 + dy, -2.8, 2.9, 0.7, ROPE); ring(14.8, 26.8 + dy, -3.4, 1.8, 0.6, ROPE)     # Seil über der Schulter
    tube((14.2, 26.4 + dy), (12.6, 34), 2.0, 1.7, G, -0.5, -1.4); S(12.6, 34.8, -1.8, 1.5, SKIN)
    tube((25.8, 26.4 + dy), (28.4, 33.4), 2.0, 1.7, G, -0.5, -2.4); S(28.6, 34.2, -2.8, 1.5, SKIN)
    bx, by = 30.0, 41.6                                                                                                                # Wassereimer
    lathe(bx, [(by - 4.4, 3.6), (by + 4.4, 2.8)], WOOD, -2.8, 24); ringh(bx, by - 2.6, -2.8, 3.55, 0.35, IRONL); ringh(bx, by + 2.2, -2.8, 3.1, 0.35, IRONL)
    S(bx, by - 4.2, -2.8, 3.1, M('#58b8e8', 0.15, 0.1, 0.6), 3.1, 0.6); curve([(bx - 3.4, by - 4.0), (bx - 1.6, by - 7.2), (bx + 1.6, by - 7.2), (bx + 3.4, by - 4.0)], 0.35, 0.35, IRONL, -2.8)
    head(20.6, 18.4, 4.9, dy); BEARD = M('#6c4c30', 0.85)
    for k in range(9): a = k / 8 * math.pi; S(20.8 + math.cos(a) * 4.4, 20.6 + dy + math.sin(a) * 3.4, -2.8, 1.9, BEARD)                # Vollbart
    for k in range(5): S(18.0 + k * 1.4, 24.6 + dy + (k % 2) * 0.6, -4.0, 1.7, BEARD, 1.5, 2.2)
    S(22.8, 20.2 + dy, -4.6, 1.5, BEARD, 2.4, 0.8)
    cap(20.4, 16.8, '#3c7c8c', '#e4dcc4', dy=dy)
    shot('brunnen%d' % f)

def bild(f):
    mats(); skinmats(); dy = -0.6 if f else 0.0; hit = 1.0 if f else 0.0
    slippers('#8c8494'); G, D = gown(20, 24, '#d8d4dc', '#a49cac', dy=dy)
    APR, STEEL, WOOD, DUST = M('#8c8c9c', 0.85), M('#c8ccd8', 0.25, 0.9), M('#8c5c30', 0.6), M('#f4f4f8', 0.95)
    prism(20.6, 35, -6.6, [(-4.0, -8.5), (4.0, -8.5), (5.2, 8.5), (-5.2, 8.5)], 1.0, APR, 0.3)                                           # Schürze
    for k in range(9): S(16.6 + (k * 37 % 9), 28 + (k * 53 % 15), -7.4, 0.5 + (k % 3) * 0.15, DUST)                                    # Marmorstaub
    tube((14.8, 26 + dy), (13.4, 31.6), 1.6, 1.4, G, -0.5, -2.6); S(13.6, 32.4, -3.2, 1.2, SKIN)
    tube((13.8, 27.6), (14.2, 37.4), 0.6, 0.5, STEEL, -4.0, -4.0); box(14.0, 28.2, -4.0, 1.8, 1.4, 1.4, WOOD, 0.3)                      # Meißel
    tube((25.2, 26 + dy), (28.6, 27.6 - hit * 3), 1.6, 1.4, G, -0.5, -3.0); S(29.0, 27.2 - hit * 3.2, -3.4, 1.2, SKIN)
    hx, hy = 30.2, 22.6 - hit * 3.4                                                                                                    # Hammer
    tube((28.8, 29.4 - hit * 3), (hx, hy), 0.55, 0.55, WOOD, -3.6, -3.6); box(hx + 0.2, hy - 0.6, -3.6, 5.0, 3.0, 2.6, STEEL, 0.4)
    head(20.6, 18.4, 4.5, dy); HAIR = M('#8c3c28', 0.6)
    S(19.6, 15.0 + dy, 0.6, 4.8, HAIR, 4.4, 3.0); S(18.4, 10.8 + dy, 1.2, 2.5, HAIR); S(16.4, 17.6 + dy, 0.8, 1.8, HAIR, 1.8, 2.8)       # Haar, Dutt
    tube((15.2, 9.4 + dy), (21.8, 12.0 + dy), 0.4, 0.3, STEEL, -0.6, -0.6)                                                             # Nadel im Dutt: ein Meißel
    S(18.8, 20.2 + dy, -4.0, 0.9, DUST, 1.1, 0.6); S(23.6, 16.0 + dy, -3.6, 0.6, DUST)
    shot('bild%d' % f)

def bau(f):
    mats(); skinmats(); dy = -0.6 if f else 0.0
    slippers('#4c5c6c', 17.4, 22.8); G, D = gown(20, 22, '#f0e4b8', '#c8982c', 3.6, 6.8, dy)
    PLAN, INKB = M('#d8e8f4', 0.8), M('#3c6cb0', 0.6)
    tube((15.6, 24 + dy), (13.4, 31), 1.4, 1.2, G, -0.5, -2.2); S(13.6, 31.8, -2.8, 1.1, SKIN)
    tube((24.4, 24 + dy), (27.6, 29.6), 1.4, 1.2, G, -0.5, -3.0); S(28.0, 30.2, -3.4, 1.1, SKIN)
    prism(21.6, 33.0, -5.2, [(-8.2, -4.8), (7.2, -5.6), (7.6, 4.4), (-7.8, 5.2)], 0.4, PLAN, 0.1)                                         # aufgerollter Bauplan
    for (x0, y0, x1, y1) in ((-5.6, 2.8, -5.6, -2.0), (-5.6, -2.0, 0, -4.0), (0, -4.0, 5.2, -2.2), (5.2, -2.2, 5.2, 2.4), (-5.6, 2.8, 5.2, 2.4), (-1.6, 2.6, -1.6, -0.6), (1.6, 2.5, 1.6, -0.7), (-1.6, -0.6, 1.6, -0.7)):
        tube((21.6 + x0, 33 + y0), (21.6 + x1, 33 + y1), 0.28, 0.28, INKB, -5.6, -5.6)
    for x in (13.2, 29.4): tube((x, 28.0), (x + 0.2, 38.2), 0.9, 0.9, PLAN, -5.2, -5.2)
    tube((20, 19.5 + dy), (20, 23 + dy), 1.3, 1.3, SKIN, 0, 0)
    S(20.5, 15.6 + dy, 0, 4.2, SKIN, 4.0, 4.6)                                                                                          # hageres Gesicht
    for ex in (20.2, 23.2): S(ex, 15.0 + dy, -3.8, 0.75, EYEW); S(ex + 0.2, 15.0 + dy, -4.4, 0.4, PUP); ring(ex, 15.0 + dy, -4.4, 1.35, 0.26, GOLD)   # Rundbrille
    tube((21.4, 15.0 + dy), (21.9, 15.0 + dy), 0.2, 0.2, GOLD, -4.6, -4.6)
    S(23.4, 17.2 + dy, -4.0, 1.0, SKIND, 0.9, 1.2); S(21.6, 19.0 + dy, -3.6, 0.8, LIP, 1.0, 0.35)
    for k in range(6): S(20.6 + (k - 2.5) * 0.8, 20.4 + dy + abs(k - 2.5) * -0.3, -2.8, 0.8, HAIRG, 0.7, 1.6)                              # Spitzbart
    tube((15.4, 13.6 + dy), (19.4, 15.2 + dy), 0.4, 0.3, M('#f0b020', 0.5), -3.2, -3.6)                                                  # Stift am Ohr
    cap(20.4, 13.4, '#c8982c', '#fcf4d4', dy=dy)
    shot('bau%d' % f)

def garten(f):
    mats(); skinmats(); dy = -0.6 if f else 0.0
    slippers('#3c6c34'); G, D = gown(20, 24, '#9cc88c', '#4c8c4c', dy=dy)
    POT, SOIL, PL, PLD, RED, TOOTH = M('#b8603c', 0.65), M('#3c2414', 0.9), M('#58b048', 0.45), M('#2c7030', 0.5), M('#d83c5c', 0.35), M('#fcfcf4', 0.5)
    for (x, y) in ((17.2, 33), (22.6, 37), (18.8, 41), (24.4, 43)): S(x, y, -6.6 - (y - 30) * 0.12, 0.8, M('#f8d858', 0.5)); S(x, y, -7.0 - (y - 30) * 0.12, 0.35, RED)   # Blümchen
    tube((14.8, 26 + dy), (16.6, 33.0), 1.6, 1.4, G, -0.5, -4.2); S(17.4, 33.8, -5.0, 1.2, SKIN)
    tube((25.2, 26 + dy), (28.0, 32.6), 1.6, 1.4, G, -0.5, -4.2); S(27.6, 33.6, -5.2, 1.2, SKIN)
    px, py = 23.2, 34.0                                                                                                                # Topf mit Schnappblume
    lathe(px + 1.4, [(py - 2.6, 4.0), (py - 1.2, 4.0), (py - 1.0, 3.4), (py + 4.0, 2.6)], POT, -6.0, 24); S(px + 1.4, py - 2.6, -6.0, 3.4, SOIL, 3.4, 0.6)
    curve([(px + 1.4, py - 2.6), (px + 3.4, py - 6.0), (px + 4.6, py - 9.4)], 0.7, 0.6, PLD, -6.4); S(px - 0.8, py - 4.4, -6.4, 1.8, PL, 2.2, 0.7); S(px + 4.2, py - 4.0, -6.0, 1.6, PL, 2.0, 0.6)
    hx, hy, op = px + 5.4, py - 11.0, (1.5 if f else 0.3)
    S(hx, hy - op, -6.6, 2.7, PL, 3.2, 1.5); S(hx, hy + 1.2 + op * 0.4, -6.6, 2.6, PLD, 3.0, 1.2); S(hx + 0.4, hy + 0.4, -6.9, 2.2, RED, 2.4, 0.5 + op * 0.4)
    for k in range(4): S(hx - 1.6 + k * 1.2, hy + 0.2 - op * 0.6, -8.4, 0.34, TOOTH, 0.3, 0.8)
    head(20.2, 18.4, 4.5, dy); HAIR = M('#c8642c', 0.6)
    S(19.4, 15.2 + dy, 0.6, 4.7, HAIR, 4.4, 3.0); S(16.2, 18.6 + dy, 0.6, 1.9, HAIR, 1.8, 3.4); S(24.0, 14.6 + dy, -2.6, 1.6, HAIR, 1.6, 1.0)
    tube((15.4, 13.6 + dy), (25.4, 13.2 + dy), 0.7, 0.7, M('#5c3c20', 0.6), -3.0, -3.0)                                                  # Schutzbrille auf der Stirn
    for ex in (19.4, 23.2): disc(ex, 13.2 + dy, -4.6, 1.9, 1.4, BRASS, 24, 0.3); disc(ex, 13.2 + dy, -5.5, 1.35, 0.5, M('#7cdcfc', 0.1, 0.1, 0.8), 24, 0.1)
    shot('garten%d' % f)

def wach(f):  # sitzt auf dem Stumpf, Tasse in der Hand, hält die Augen mit Mühe offen
    mats(); skinmats(); dy = -0.5 if f else 0.0
    ST, STL, STD, WOOD, WOODL = M('#6c7488', 0.35, 0.8), M('#a8b0c4', 0.28, 0.85), M('#3c4254', 0.45, 0.8), M('#5c3c20', 0.8), M('#c89c60', 0.7)
    lathe(18, [(37.4, 6.6), (46, 7.2)], WOOD, 1.6, 28); S(18, 37.4, 1.6, 6.5, WOODL, 6.5, 0.8)                                            # Baumstumpf
    for s, x in ((0, 17.0), (1, 21.6)):                                                                                                # Beine in Schienen
        tube((x, 36), (x + 6.2, 37.2), 2.0, 1.8, ST, -2.0 - s, -4.4 - s); S(x + 6.6, 37.0, -4.6 - s, 1.9, STL)
        tube((x + 6.6, 38), (x + 6.8, 45), 1.6, 1.5, ST, -4.4 - s, -4.4 - s); box(x + 8.0, 46.6, -5.4 - s, 5.4, 2.6, 3.2, STD, 0.6)
    lathe(18.6, [(24 + dy, 4.8), (26.5 + dy, 5.8), (31, 5.6), (36.6, 5.0)], ST, 0, 32)                                                    # Brustpanzer
    prism(20.6, 29 + dy * 0.6, -5.4, [(-2.2, -4.2), (2.2, -4.2), (3.0, 0.4), (0, 4.8), (-3.0, 0.4)], 1.0, STL, 0.4); S(20.6, 28.4 + dy * 0.6, -6.2, 1.1, M('#c8982c', 0.3, 0.9))
    for x in (13.6, 23.8): S(x, 25.6 + dy, -0.6, 2.7, STL, 2.8, 2.4)                                                                      # Schulterstücke
    tube((13.4, 26.6 + dy), (13.8, 32.6), 1.6, 1.5, STD, -0.8, -2.8); tube((13.8, 32.6), (18.4, 34.8), 1.4, 1.2, STD, -2.8, -5.0); S(18.9, 35.0, -5.2, 1.2, STL)
    tube((24.0, 26.6 + dy), (27.0, 31.2), 1.6, 1.5, STD, -0.8, -3.6); tube((27.0, 31.2), (26.6, 27.6 + dy), 1.4, 1.2, STD, -3.6, -5.2); S(26.6, 26.8 + dy, -5.6, 1.2, STL)
    CUP = M('#f4ecd8', 0.4); lathe(28.4, [(24.4 + dy, 1.9), (27.8 + dy, 1.6), (28.2 + dy, 1.2)], CUP, -6.0, 20); ring(30.3, 26.0 + dy, -6.0, 0.9, 0.3, CUP); S(28.4, 24.5 + dy, -6.0, 1.6, M('#3c1c0c', 0.3), 1.6, 0.35)   # Tasse
    head(19.6, 18.6, 4.4, dy)
    for ex in (19.8, 22.3): S(ex, 19.4 + dy, -4.3, 1.1, M('#6c4c74', 0.7), 1.1, 0.55); box(ex, 17.4 + dy, -4.7, 2.0, 0.6, 0.4, SKIND, 0.1)  # Augenringe, schwere Lider
    for k in range(4): S(17.6 + k * 1.6, 22.4 + dy, -3.4, 0.5, M('#5c4c40', 0.9))                                                        # Stoppeln
    ringh(19.4, 22.6 + dy, 0, 3.8, 1.0, STL)
    cap(19.4, 17.0, '#a83c4c', '#f4f0e4', dy=dy)
    shot('wach%d' % f)

def knob(pose, f):  # Ritter Allium: Rüstung in Form einer Knoblauchknolle
    mats(); skinmats(); dy = -0.6 if f else 0.0; sit = pose == 'kd'
    KN, KND, KNL, ST, GR, VOIDM = M('#e4dcd0', 0.4, 0.35), M('#b8a8ac', 0.45, 0.35), M('#f8f4ec', 0.3, 0.3), M('#7c8090', 0.35, 0.8), M('#6c8c3c', 0.5), M('#100c14', 0.9)
    by = 4.0 if sit else 0.0
    if sit:   # sitzt breitbeinig am Boden
        for x, z in ((17, -5), (31, -6)): tube((24 + (x - 24) * 0.5, 48), (x, 51.5), 2.6, 2.4, ST, -2, z); box(x + (-1 if x < 24 else 1) * 1.6, 52.6, z - 2.6, 4.4, 5.6, 4, ST, 0.8)
    else:
        for x in (19.4, 28.6): tube((x, 46), (x, 52.6), 2.2, 2.0, ST, 0, 0); box(x + 0.6, 54.0, -1.4, 5.4, 3.0, 6, ST, 0.7)
    lathe(24, [(26 + by + dy, 4.6), (29 + by + dy, 8.2), (34 + by, 11.2), (40 + by * 0.8, 11.8), (45 + by * 0.6, 9.6), (48 + by * 0.5, 6.0)], KN, 0, 48)         # Bauch: die Knolle
    for k in range(9):   # Zehen der Knolle: senkrechte Rippen
        a = -1.35 + k * 0.34
        curve([(24 + math.sin(a) * 4.8, 27 + by + dy), (24 + math.sin(a) * 11.6, 35 + by), (24 + math.sin(a) * 11.9, 41 + by * 0.8), (24 + math.sin(a) * 6.6, 47.4 + by * 0.5)], 0.55, 0.55, KND if k % 2 else KNL, -math.cos(a) * 9.6, 8)
    lathe(24.4, [(10 + by + dy, 1.5), (13 + by + dy, 2.0), (16 + by + dy, 5.2), (20 + by + dy, 6.8), (24 + by + dy, 6.2), (27 + by + dy, 4.8)], KN, 0, 40)           # Helm: kleinere Knolle
    for k in range(7):
        a = -1.2 + k * 0.4
        curve([(24.4 + math.sin(a) * 1.8, 13 + by + dy), (24.4 + math.sin(a) * 6.4, 18 + by + dy), (24.4 + math.sin(a) * 6.4, 23 + by + dy)], 0.36, 0.36, KND, -math.cos(a) * 5.6, 6)
    curve([(24.2, 11.4 + by + dy), (23.4, 7.4 + by + dy), (25.4, 3.6 + by + dy), (24.6, 1.4 + by + dy)], 1.4, 0.5, GR, 0)                               # Stängel
    box(26.0, 20.0 + by + dy, -6.6, 8.0, 1.5, 1.2, VOIDM, 0.2); box(26.0, 23.2 + by + dy, -6.2, 5.0, 0.7, 1.0, VOIDM, 0.1)                              # Sehschlitz
    for ex in (24.6, 27.4): S(ex, 20.0 + by + dy, -7.3, 0.42, M('#fce890', 0.2, 0, 3.0))
    if sit:   # Hand am Kinn: hmmm …
        tube((14.6, 33 + by), (12.6, 40 + by), 2.4, 2.2, ST, -1.6, -5); S(13.0, 41 + by, -5.6, 2.0, KND)
        tube((33.2, 33 + by), (35.0, 37 + by), 2.4, 2.2, ST, -1.6, -5.4); tube((35.0, 37 + by), (30.6, 29.6 + by + dy), 2.0, 1.8, ST, -5.4, -7.6); S(30.2, 28.6 + by + dy, -7.8, 1.9, KND)
    else:
        tube((14.6, 33), (11.6, 41), 2.4, 2.2, ST, -1.6, -3); S(11.6, 42.2, -3.4, 2.0, KND)
        tube((33.2, 33), (37.2, 38), 2.4, 2.2, ST, -1.6, -4.4); S(37.8, 38.8, -4.8, 2.0, KND)
        tube((38.2, 49.6), (39.4, 15.0), 0.7, 0.7, M('#5c3c20', 0.6), -5, -5); prism(39.5, 11.6, -5, [(-1.6, 3.4), (0, -5.4), (1.6, 3.4)], 1.0, STL if False else M('#c8ccd8', 0.25, 0.9), 0.2)    # Spieß
    shot('%s%d' % (pose, f))

def statue():  # 56×64: sitzender Steinritter mit Vogelhelm, offene Hände im Schoß
    mats(); random.seed(5)
    ST, STD, STL, MOSS = M('#6c6a78', 0.9), M('#4c4a58', 0.92), M('#8c8a98', 0.85), M('#4c5c3c', 0.95)
    box(26, 59, 3, 44, 10, 20, STD, 0.8); box(26, 52.6, 4, 38, 4, 18, ST, 0.6)                                                          # Sockel
    box(16, 36, 6, 12, 34, 14, STD, 0.8); box(16, 18, 6, 15, 5, 15, ST, 0.6); S(16, 14, 6, 3.2, STL)                                     # Thronlehne
    lathe(24, [(27, 4.6), (31, 7.4), (39, 7.6), (46, 8.0)], ST, 0, 32)                                                                  # Leib
    prism(26, 35, -6.6, [(-4, -6), (4, -6), (5, 0), (0, 7), (-5, 0)], 1.4, STL, 0.4)
    for x, z in ((24, -5), (30, -8)): tube((x, 46), (x + 10, 46.5), 3.0, 2.8, ST, z + 3, z); tube((x + 10.4, 47), (x + 10.4, 56), 2.6, 2.6, STD, z, z); box(x + 12.4, 56.6, z - 1, 8, 4, 5, STL, 0.8)   # Beine
    for x in (17.6, 30.6): S(x, 29, -1, 3.8, STL, 3.8, 3.2)
    tube((30.8, 31), (34.0, 38), 2.4, 2.2, ST, -3, -6); tube((34.0, 38), (42.0, 39.4), 2.0, 1.8, ST, -6, -8)                               # Arm nach vorn
    tube((18, 31), (25, 39), 2.4, 2.2, ST, -5, -9); tube((25, 39), (40.4, 41.0), 2.0, 1.8, STL, -9, -11)
    S(43.6, 40.2, -8.6, 2.8, STL, 3.4, 1.2); S(42.4, 41.6, -11.4, 2.8, STL, 3.4, 1.2)                                                    # offene Hände (Relikt bei 43/34)
    for k in range(3): tube((44 + k * 0.9, 40.0), (47.4, 38.6 + k * 1.2), 0.55, 0.45, STL, -8 - k, -8.6 - k)
    S(25.4, 19, -1, 5.6, ST, 5.4, 6.0); prism(31.6, 20.0, -2, [(-3.4, -3.2), (6.4, 0.4), (-3.4, 3.0)], 5.0, STL, 0.6)                     # Vogelhelm mit Schnabel
    for s in (-1, 1): S(28.4, 17.6, -4.6, 1.2, M('#f0c860', 0.3, 0, 2.2) if s > 0 else STD, 1.2, 0.7)
    for k in range(5): tube((22.6 - k * 1.2, 14.4 + k * 0.6), (15.6 - k * 1.5, 8.6 + k * 2.4), 1.0, 0.4, STL if k % 2 else ST, 0, 2)       # Federkamm
    for k in range(16): S(8 + random.random() * 40, 50 + random.random() * 12, -6 - random.random() * 2, 0.9 + random.random() * 0.8, MOSS, 1.5, 0.6)
    for k in range(5): S(14 + random.random() * 8, 20 + random.random() * 24, -2, 0.9, MOSS, 1.1, 1.4)
    shot('statue')

def feuer():  # 56×36: Steinring, Asche und Glut, darin ein Kegel aus fünf Holzscheiten, vorn ein quer liegendes Scheit
    mats(); random.seed(11)
    ST = [M('#5c5866', 0.85), M('#7c7886', 0.8), M('#484452', 0.9)]
    ASH, EMB, WOOD, WOODL, CHAR = M('#2c2830', 0.95), M('#ff7a28', 0.4, 0, 5.0), M('#6c4424', 0.55), M('#a8743c', 0.5), M('#201410', 0.9)
    S(28, 30.4, 0, 20, ASH, 20, 3.6)
    for k in range(30): a = random.random() * math.tau; r = random.random() ** 0.5 * 15; S(28 + math.cos(a) * r, 29.2 + math.sin(a) * 1.4 - 0.6, -math.sin(a) * 8 - 3, 0.6 + random.random() * 0.7, EMB if k % 4 == 0 else ASH)
    for k in range(15):   # Steinring (vorn größer)
        a = k / 15 * math.tau; z = -math.sin(a) * 12; x = 28 + math.cos(a) * 23; y = 31.4 + math.sin(a) * 2.2
        o = box(x, y, z, 6.6 + random.random() * 1.6, 5.0 + random.random() * 1.8, 5.4, ST[k % 3], 1.2, random.uniform(-0.14, 0.14))
    for k, a in enumerate((0.55, 1.8, 3.0, 4.2, 5.4)):   # Kegel: die Scheite lehnen oben aneinander, die Spitzen sind verkohlt
        bx, bz, tx, tz = 28 + math.cos(a) * 10.5, -math.sin(a) * 7, 28 + math.cos(a) * 1.4, -math.sin(a) * 1.0
        tube((bx, 30.4), (tx, 12.0), 1.8, 1.35, WOODL if k % 2 else WOOD, bz, tz)
        mx, my, mz = tx + (bx - tx) * 0.25, 12.0 + 18.4 * 0.25, tz + (bz - tz) * 0.25
        tube((mx, my), (tx, 12.0), 1.55, 1.42, CHAR, mz - 0.1, tz - 0.1)
    tube((15.0, 31.6), (41.0, 29.6), 1.7, 1.6, WOOD, -7.5, -6.5)   # vorn ein quer liegendes Scheit
    S(15.0, 31.6, -8.6, 1.5, WOODL, 1.5, 1.5); S(41.0, 29.6, -7.6, 1.4, WOODL, 1.4, 1.4)   # helle Schnittflächen
    shot('feuer')

def flamme(k):  # 32×44 Flammenbild: leuchtende Zungen, die ineinander wehen
    mats(); ph = k / 6 * math.tau
    HOT, MID, OUT = M('#fff4c0', 0.2, 0, 7.0), M('#ffb040', 0.3, 0, 4.2), M('#e05818', 0.4, 0, 2.6)
    def tongue(x, base, h, r, sway, mat, z):
        n = 14
        for i in range(n):
            t = i / (n - 1); y = base - h * t; w = r * (1 - t) ** 0.75 * (0.55 + 0.9 * math.sin(math.pi * min(1, t * 1.25 + 0.16)))
            S(x + math.sin(ph + t * 4.2 + sway) * 3.0 * t ** 1.3, y, z, max(0.2, w), mat, max(0.2, w), h / n * 0.9)
    tongue(16, 41, 34 + 3 * math.sin(ph), 8.6, 0.0, OUT, 4)
    tongue(10.4, 41, 22 + 4 * math.sin(ph + 2), 5.0, 1.8, OUT, 3); tongue(21.8, 41, 23 + 4 * math.sin(ph + 4), 5.2, 3.6, OUT, 3)
    tongue(16, 41, 25 + 3 * math.sin(ph + 1), 6.0, 0.4, MID, -4); tongue(12, 41, 15 + 2 * math.sin(ph + 3), 3.6, 2.2, MID, -4); tongue(20.2, 41, 16 + 2 * math.sin(ph + 5), 3.8, 4.0, MID, -4)
    tongue(16, 41, 15 + 2 * math.sin(ph + 2), 3.8, 0.8, HOT, -11)
    shot('fl%d' % k)

SS = CFG.get('ss', 8); WHAT = CFG.get('what') or ['turm', 'brunnen', 'bild', 'bau', 'garten', 'wach', 'knob', 'statue', 'feuer', 'fl']
os.makedirs(CFG['out'], exist_ok=True)
for f in (0, 1):
    for n, fn in (('turm', turm), ('brunnen', brunnen), ('bild', bild), ('bau', bau), ('garten', garten), ('wach', wach)):
        if n in WHAT: stage(40, 48, SS); fn(f)
    if 'knob' in WHAT:
        for pose in ('ks', 'kd'): stage(48, 56, SS); knob(pose, f)
if 'statue' in WHAT: stage(56, 64, SS); statue()
if 'feuer' in WHAT: stage(56, 36, SS); feuer()
if 'fl' in WHAT:
    for k in range(6): stage(32, 44, SS); flamme(k)
print('ok')
