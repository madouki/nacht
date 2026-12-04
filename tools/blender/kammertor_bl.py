# Kammertore (js/kammertor.js): der kleine Baldachin vor jedem Durchgang zu einer Speicher- oder Warpkammer, dazu das Medaillon
# für Schächte, Bildrand und Hinweiszeilen.
#   torS / torW     52×92 – Baldachin am rechten Raumrand (links: gespiegelt): Wandpfeiler, Rippenkuppel, vordere Säule, Schwelle;
#                   vorn das Medaillon: S = rotes Herz mit Kerzenflamme (Speichern), W = blauer Wirbel (Warp)
#   ringtor         48×62 – das Warptor, das nach einem Bosssieg stehen bleibt
#   medS / medW     22×22 – nur das Medaillon (Schacht, Bildrand, Hinweiszeile)
# Aufruf: python bl.py kammertor_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_tor", "ss": 8}', danach pack_kammertor.py
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'uhr_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index("SS = CFG.get('ss', 6)")], 'uhr-helpers', 'exec'))

def farben(k):
    global STE, STED, STEL, MET, METD, METL, GLAS, KERN, HELL
    mats()
    if k == 'S':
        STE, STED, STEL = M('#5c4a44', 0.8), M('#33282a', 0.88), M('#8a746a', 0.7)
        MET, METD, METL = M('#d8982c', 0.3, 0.9), M('#8c5818', 0.38, 0.9), M('#fcd878', 0.22, 0.85)
        GLAS, KERN, HELL = M('#e02440', 0.18, 0.1, 2.0), M('#ff5c50', 0.25, 0, 3.6), M('#fff0c0', 0.2, 0, 5.5)
    else:
        STE, STED, STEL = M('#485066', 0.8), M('#262c3e', 0.88), M('#76809c', 0.7)
        MET, METD, METL = M('#9ab4d4', 0.28, 0.9), M('#4c6488', 0.36, 0.9), M('#e0f0fc', 0.2, 0.85)
        GLAS, KERN, HELL = M('#1c78e0', 0.16, 0.1, 1.8), M('#40c8ff', 0.22, 0, 3.4), M('#e8fcff', 0.2, 0, 5.5)

def medaillon(cx, cy, r, y, k):  # Scheibe mit Wulstrand, Nieten und dem Zeichen
    disc(cx, cy, y, r, 2.2, METD, 48, 0.4); disc(cx, cy, y - 1.0, r * 0.86, 1.6, STED, 48, 0.3)
    ring(cx, cy, y - 1.4, r * 0.93, r * 0.12, MET)
    for i in range(8):
        a = i / 8 * math.tau + 0.2; S(cx + math.cos(a) * r * 0.93, cy + math.sin(a) * r * 0.93, y - 2.4, r * 0.1, METL)
    if k == 'S':  # Herz mit Flamme
        h = r * 0.62; pts = []
        for i in range(40):
            t = i / 40 * math.tau
            pts.append((h * 1.06 * math.sin(t) ** 3, -h * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 15.0))
        prism(cx, cy + h * 0.2, y - 2.8, pts, h * 0.7, GLAS, h * 0.22)
        prism(cx, cy + h * 0.24, y - 4.4, [(a * 0.5, b * 0.5) for a, b in pts], h * 0.3, KERN, h * 0.12)
        for i in range(8): t = i / 7; S(cx + math.sin(t * 3) * h * 0.08, cy - h * (0.3 + t * 1.0), y - 4.6, h * 0.27 * math.sin(math.pi * min(1, t * 0.8 + 0.2)) + 0.08, HELL, None, h * 0.2)
    else:         # Wirbel: drei Arme um einen hellen Kern
        for arm in range(3):
            for i in range(16):
                t = i / 15; a = arm / 3 * math.tau + t * 3.7; rr = r * (0.1 + 0.62 * t)
                S(cx + math.cos(a) * rr, cy + math.sin(a) * rr, y - 2.6, r * (0.17 - 0.1 * t) + 0.12, KERN if t < 0.55 else GLAS)
        S(cx, cy, y - 3.4, r * 0.2, HELL)

def tor(k):  # 52×92, Boden bei y 92, Raumrand rechts bei x 52
    farben(k); random.seed(4)
    # Wandpfeiler am Rand
    box(47, 56, 4, 12, 72, 10, STED, 0.6)
    for i in range(6): box(46.4 + (i % 2) * 0.6, 27 + i * 11.2, 2.6, 11.6, 10.2, 11, STE if i % 2 else STED, 0.9)
    tube((41.4, 26), (41.4, 87), 1.2, 1.2, STEL, -3.6, -3.6)
    for yy in (30, 58, 86): ringh(41.4, yy, -3.6, 1.6, 0.5, MET)
    # Schwelle: zwei Stufen mit Leuchtband
    box(33, 90.2, -2, 40, 3.8, 14, STED, 0.7); box(35.6, 86.9, -2.4, 34, 3.2, 13, STE, 0.6)
    box(34.4, 88.5, -9.2, 35, 0.9, 0.8, KERN, 0.1)
    for i in range(6): box(20.6 + i * 5.4, 85.0, -8.4, 2.6, 0.8, 1.0, MET, 0.2)
    # vordere Säule
    lathe(17.4, [(26.4, 2.6), (28.2, 3.2), (29.4, 2.0), (31, 1.7), (56, 1.9), (57.2, 2.7), (58.8, 2.7), (60, 1.9), (81, 2.1), (82.6, 3.0), (85.6, 3.6)], STEL, -5, 24)
    for yy in (28.6, 58, 82.6): ringh(17.4, yy, -5, 2.6, 0.5, MET)
    for s in (-1, 0, 1): tube((17.4 + s * 1.3, 32), (17.4 + s * 1.4, 55), 0.28, 0.28, STED, -6.9 + abs(s) * 0.6, -6.9 + abs(s) * 0.6)
    # Gebälk und Kuppel
    box(32, 24.6, -2, 42, 4.6, 14, STE, 0.7); box(32, 21.8, -2.6, 44, 1.6, 15, MET, 0.4)
    for i in range(9): S(13.6 + i * 4.7, 25.2, -9.4, 0.9, METL)
    DX, DY, DR, DH = 38, 21.4, 16.5, 15.0  # Kuppel mit Rippen, Knauf auf dem Scheitel
    lathe(DX, [(DY - DH * math.cos(i / 24 * math.pi / 2), DR * math.sin(i / 24 * math.pi / 2) + 0.02) for i in range(25)], STE, 2, 48); ringh(DX, DY, 2, DR + 0.2, 0.9, METL)
    for i in range(9):
        lon = -1.5 + i * 0.375
        for q in range(22):
            lat = q / 21 * math.pi / 2; S(DX + DR * math.sin(lon) * math.cos(lat), DY - DH * math.sin(lat), 2 - (DR + 0.6) * math.cos(lon) * math.cos(lat), 1.0 - 0.4 * q / 21, MET if i % 2 else STEL)
    lathe(DX, [(DY - DH - 6.2, 0.4), (DY - DH - 4.4, 1.0), (DY - DH - 3.0, 2.0), (DY - DH - 1.4, 1.4), (DY - DH, 2.6), (DY - DH + 1.2, 3.4)], METL, 2, 20)
    # Konsole und Medaillon vorn
    medaillon(17.4, 14.2, 9.6, -9.4, k)
    for cx, sg in ((19.4, 1), (40.6, -1)): curve([(cx + sg * 7.5 * math.sin(a / 8 * math.pi / 2), 27.0 + 6.5 * math.cos(a / 8 * math.pi / 2)) for a in range(9)], 0.7, 0.5, MET, -5, 6)
    shot('tor' + k)

def ring_tor():  # 48×62, Boden bei y 62: Warptor, das nach einem Bosssieg stehen bleibt – ovaler Ring in Klauen auf zwei Stufen (innen leer, der Wirbel kommt aus dem Spiel)
    farben('W'); CX, CY, RX, RY = 24, 30, 15.5, 22.0
    box(24, 60.2, -1, 44, 3.6, 18, STED, 0.7); box(24, 57.2, -1.6, 36, 2.8, 15, STE, 0.6); box(24, 55.4, -2.2, 26, 1.8, 12, STEL, 0.5)
    box(24, 58.7, -9.6, 38, 0.8, 0.8, KERN, 0.1)
    N = 72
    def oval(rx, ry, r, mat, y):
        for i in range(N):
            a, b = i / N * math.tau, (i + 1) / N * math.tau
            tube((CX + math.cos(a) * rx, CY + math.sin(a) * ry), (CX + math.cos(b) * rx, CY + math.sin(b) * ry), r, r, mat, y, y, caps=False)
    oval(RX, RY, 2.5, METD, 0); oval(RX + 0.2, RY + 0.2, 1.1, MET, -2.0); oval(RX - 2.4, RY - 2.4, 0.5, KERN, -1.4)
    for i in range(12):  # Runensteine im Ring, jeder dritte leuchtet
        a = i / 12 * math.tau - math.pi / 2; x, y = CX + math.cos(a) * RX, CY + math.sin(a) * RY
        if i % 3 == 0: S(x, y, -3.0, 1.7, GLAS); S(x, y, -4.2, 0.8, HELL)
        else: S(x, y, -2.8, 0.9, METL)
    for s in (-1, 1):  # Klauen links und rechts, eine Schuppe über der anderen
        for q in range(9):
            t = q / 8; a = math.pi / 2 - s * (0.35 + t * 1.25)
            x, y = CX + s * abs(math.cos(a)) * (RX + 2.4), CY + math.sin(a) * (RY + 1.0)
            S(x, y, -3.4, 2.6 - 1.7 * t, STEL if q % 2 else STE, 2.2 - 1.3 * t, 2.4 - 1.4 * t)
        tube((CX + s * 9, 55.6), (CX + s * 13, 49.6), 3.0, 2.2, STE, -2.0, -2.6); tube((CX + s * 15.6, 56), (CX + s * 19.6, 50.8), 1.5, 0.6, STEL, -5, -5)
    prism(CX, 6.4, -2.6, [(-6, 2.6), (-3.4, -0.4), (-1.8, 0.8), (0, -5.6), (1.8, 0.8), (3.4, -0.4), (6, 2.6)], 2.4, MET, 0.4)  # Krone
    S(CX, 8.2, -5.0, 1.9, GLAS); S(CX, 8.2, -6.4, 0.9, HELL)
    shot('ringtor')

def med(k):
    farben(k); medaillon(11, 11, 9.4, 0, k); shot('med' + k)

SS = CFG.get('ss', 8); WHAT = CFG.get('what') or ['tor', 'med', 'ring']
os.makedirs(CFG['out'], exist_ok=True)
for k in ('S', 'W'):
    if 'tor' in WHAT: stage(52, 92, SS); tor(k)
    if 'med' in WHAT: stage(22, 22, SS); med(k)
if 'ring' in WHAT: stage(48, 62, SS); ring_tor()
print('ok')
