# Figuren und Dinge des Traumlabyrinths (js/laby.js), von vorn gesehen (Billboards in der Ich-Sicht). Spielpixel, SS-fach überabgetastet:
#   wandler0/1/2  40×56  Schlafwandler im Nachthemd mit Kerze, Arme nach vorn (2: aufgeschreckt, Augen offen)
#   kissen0/1     40×32  Kopfkissen mit Kreuzstich-Augen und Reißverschlussmund (1: gestaucht)
#   wecker0/1     36×44  Wecker auf Beinen, Glupschaugen im Zifferblatt (1: klingelt, Hammer schlägt)
#   schaf0/1      36×32  Schäfchen mit Glöckchen (1: Sprung, Beine angezogen)
#   milch 24×24, gold 20×14, key 16×28, splitter 18×28, bett 64×48, kerze 20×40, uhr 28×60, spiegel 32×56, hand0/1 96×72
# Aufruf: python bl.py laby_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_laby", "ss": 8}'   danach pack_laby.py
import bpy, bmesh, math, os
_src = open(os.path.join(CFG['dir'], 'uhr_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index("SS = CFG.get('ss', 6)")], 'uhr-helpers', 'exec'))
K = CFG.get('ss', 8)

def tilt(deg):  # Kamera neigt sich nach unten (Bett, Teller, Münzen von schräg oben)
    co = bpy.data.objects['NMCam']; t = math.radians(deg)
    co.rotation_euler = (math.radians(90) - t, 0, 0); co.location = (0, -200 * math.cos(t), FH / 2 + 200 * math.sin(t))

def lmats():
    global SKIN, SKIND, LIP, LASH, EYEW, PUP, GOWN, GOWND, CAP, CAPD, WAX, FLAME, SILVER, BRASS2, CREAM2, RED2, REDD, WOOL, FACE, SHOE, GLASS, MILK, COOKIE, CHOC, COIN, CRYS, WOOD, WOODD, QUILT, QUILT2, LINEN, VELVET, GOLD2, MIRROR, LEATH, LEATHD, SLEEVE
    SKIN, SKIND, LIP, LASH = M('#f0c8a8', 0.55), M('#d8a088', 0.6), M('#b86858', 0.5), M('#3c2418', 0.6)
    EYEW, PUP = M('#fcfcfc', 0.25), M('#141420', 0.15)
    GOWN, GOWND, CAP, CAPD = M('#e8e8f4', 0.8, 0, 0, 0.3, 0.4), M('#a8b0d8', 0.8), M('#7c8cd8', 0.75, 0, 0, 0.3, 0.3), M('#fcfcfc', 0.9)
    WAX, FLAME = M('#f8f0d8', 0.5), M('#ffc860', 0.3, 0, 6.0)
    SILVER, BRASS2, CREAM2 = M('#d8dce8', 0.22, 0.95), M('#e0b040', 0.25, 0.9), M('#f4ecd0', 0.6)
    RED2, REDD, WOOL, FACE, SHOE = M('#d83c3c', 0.35, 0.2), M('#8c1c24', 0.45), M('#f8f8f0', 0.95, 0, 0, 0.2, 0.8), M('#3c3034', 0.7), M('#5c3420', 0.5)
    GLASS, MILK, COOKIE, CHOC, COIN = M('#d8f0fc', 0.05, 0, 0, 0.8), M('#fcfcf8', 0.35), M('#c88c4c', 0.75), M('#4c2c1c', 0.6), M('#f8c840', 0.22, 1.0)
    CRYS = M('#7cb8f4', 0.08, 0.1, 0.45, 0.9)
    WOOD, WOODD, QUILT, QUILT2, LINEN = M('#8c5430', 0.5), M('#4c2c18', 0.6), M('#5c6cc8', 0.8, 0, 0, 0.3, 0.5), M('#e8d070', 0.8, 0, 0, 0.3, 0.5), M('#f4f0e8', 0.85)
    VELVET, GOLD2, MIRROR = M('#7c2c5c', 0.9, 0, 0, 0.2, 0.9), M('#e8b830', 0.28, 0.9), M('#2c2c5c', 0.05, 0.6, 0.4)
    LEATH, LEATHD, SLEEVE = M('#6c3c24', 0.55), M('#3c2014', 0.6), M('#6c2030', 0.7)

def face(hx, hy, r, y=0.0, open_=False, mouth='o'):  # Gesicht von vorn
    S(hx, hy, y, r, SKIN)
    for s in (-1, 1):
        ex = hx + s * r * 0.38
        if open_:
            S(ex, hy - r * 0.08, y - r * 0.78, r * 0.24, EYEW); S(ex, hy - r * 0.06, y - r * 0.98, r * 0.11, PUP)
            tube((ex - r * 0.22, hy - r * 0.42 - s * 0.0), (ex + r * 0.22, hy - r * 0.48), r * 0.06, r * 0.06, LASH, y - r * 0.9, y - r * 0.9)
        else:
            curve([(ex - r * 0.22, hy - r * 0.02), (ex, hy + r * 0.1), (ex + r * 0.22, hy - r * 0.02)], r * 0.07, r * 0.07, LASH, y - r * 0.93, 6)
        S(ex + s * r * 0.08, hy + r * 0.3, y - r * 0.78, r * 0.16, M('#f0a0a0', 0.7), r * 0.06, r * 0.1)   # rote Wangen
    S(hx, hy + r * 0.2, y - r * 0.98, r * 0.15, SKIND)
    if mouth == 'o': S(hx, hy + r * 0.55, y - r * 0.86, r * 0.14, LIP, r * 0.1, r * 0.16)
    else: S(hx, hy + r * 0.55, y - r * 0.82, r * 0.3, LIP, r * 0.12, r * 0.22)

def wandler(f):  # Schlafwandler
    lmats(); dy = (-0.8 if f == 1 else 0.0); up = f == 2
    for x in (15.6, 24.4): S(x, 54.6, -2.4, 2.6, M('#6c7cc8', 0.7), 3.4, 1.4)
    lathe(20, [(21 + dy, 4.0), (24 + dy, 5.4), (31 + dy, 6.2), (43, 7.8), (52, 9.2), (53.6, 9.3)], GOWN, 0, 36); ringh(20, 53.2, 0, 9.2, 0.55, GOWND)
    for k in range(4): S(20, 27 + dy + k * 4.2, -6.3 - k * 0.4, 0.55, GOWND)                         # Knöpfe
    ax = 9 if up else 12.4; ay = 17 if up else 29.5
    tube((14.6, 24.5 + dy), (ax, ay + dy), 1.8, 1.5, GOWN, 0, -9); S(ax, ay + dy, -10.4, 1.6, SKIN)
    hx, hy = (31, 17) if up else (27.6, 29.5)
    tube((25.4, 24.5 + dy), (hx, hy + dy), 1.8, 1.5, GOWN, 0, -9); S(hx, hy + dy, -10.4, 1.6, SKIN)
    if not up:                                                                                     # Kerzenhalter in der linken Hand
        lathe(ax, [(ay + dy - 0.6, 3.0), (ay + dy + 0.4, 3.2)], BRASS2, -11.5, 24); tube((ax, ay + dy - 0.8), (ax, ay + dy - 6), 0.9, 0.9, WAX, -11.5, -11.5)
        S(ax, ay + dy - 7.4, -11.5, 0.95, FLAME, 0.95, 1.7)
    face(20, 15.5 + dy, 5.3, 0, open_=up, mouth='O' if up else 'o')
    S(14.8, 17 + dy, 0.6, 1.8, M('#a87048', 0.8), 1.6, 2.4); S(25.2, 17 + dy, 0.6, 1.8, M('#a87048', 0.8), 1.6, 2.4)   # Haar seitlich
    S(20, 11.6 + dy, 0.6, 5.7, CAP, 5.5, 3.4); ringh(20, 13.4 + dy, 0, 5.4, 0.8, CAPD)               # Schlafmütze
    curve([(21, 8.6 + dy), (25, 6.6 + dy), (29.5, 8.8 + dy), (31.5, 13.6 + dy)], 2.6, 1.1, CAP, 0.8, 8); S(31.8, 15.2 + dy, 0.8, 1.7, CAPD)
    if up:
        for k in range(3): tube((8 + k * 12, 4), (10 + k * 11, 1), 0.35, 0.35, M('#fce080', 0.4, 0, 2.0), -12, -12)  # Schreckstriche
    shot('wandler%d' % f)

def kissen(f):  # Kopfkissen
    lmats(); sq = 0.85 if f else 1.0; PIL = M('#f0eef8', 0.85, 0, 0, 0.3, 0.6); PILD = M('#b8b4d0', 0.85)
    cy = 16 + (1.5 if f else 0)
    S(20, cy, 0, 15.5 / sq * 0.95, PIL, 5.8 * sq, 10.5 * sq)
    for sx in (-1, 1):
        for sy in (-1, 1): S(20 + sx * 14.4 / sq * 0.9, cy + sy * 9.0 * sq, 0, 3.4, PIL, 3.0, 3.0); S(20 + sx * 16.8 / sq * 0.9, cy + sy * 11.0 * sq, 0, 1.3, PILD)
    for s in (-1, 1):                                                                               # Kreuzstich-Augen, böse Brauen
        ex, ey = 20 + s * 5.6, cy - 2.4
        tube((ex - 2, ey - 2), (ex + 2, ey + 2), 0.55, 0.55, M('#3c2c6c', 0.6), -5.9, -5.9); tube((ex - 2, ey + 2), (ex + 2, ey - 2), 0.55, 0.55, M('#3c2c6c', 0.6), -5.9, -5.9)
        tube((ex - s * 3.2, ey - 5.2), (ex + s * 2.2, ey - 3.4), 0.7, 0.7, M('#3c2c6c', 0.6), -5.6, -5.8)
    mz = cy + 4.2; tube((12.6, mz), (27.4, mz), 0.9, 0.9, M('#5c5c6c', 0.3, 0.8), -5.7, -5.7)      # Reißverschluss als Mund
    for k in range(15): box(12.8 + k * 1.02, mz + (0.7 if k % 2 else -0.7), -6.1, 0.7, 1.0, 0.6, M('#c8ccd8', 0.25, 0.9), 0)
    box(28.6, mz + 1.4, -6.2, 1.6, 2.6, 0.6, M('#c8ccd8', 0.25, 0.9), 0.2)
    box(33, cy + 7.5 * sq, -4.2, 4.2, 2.6, 0.4, M('#fcfcf0', 0.8), 0.2)                              # Waschzettel
    for k in range(6): S(4 + k * 6.4, 30.5 if not f else 29.0, -1, 1.4, M('#e8d8f8', 0.9))           # Rüschen unten
    shot('kissen%d' % f)

def wecker(f):  # Wecker auf Beinen
    lmats(); sh = 1.4 if f else 0.0
    for x in (13, 23): tube((x, 30), (x - 1 + (x - 18) * 0.1, 40.5), 0.85, 0.85, M('#3c3c48', 0.4, 0.8)); S(x - 1 + (x - 18) * 0.1, 41.8, -1.6, 2.6, SHOE, 3.2, 1.5)
    disc(18, 21, 0, 12.2, 5.2, RED2, 64, 0.8); ring(18, 21, -2.8, 11.6, 0.9, BRASS2)
    disc(18, 21, -2.6, 10.4, 0.5, CREAM2, 64, 0.1)
    for k in range(12):
        a = k / 12 * math.tau; r0 = 8.6; box(18 + math.sin(a) * r0, 21 - math.cos(a) * r0, -3.1, 0.7 if k % 3 else 1.1, 1.6 if k % 3 else 2.2, 0.3, M('#2c2c34', 0.4), 0, -a)
    for s in (-1, 1): S(18 + s * 3.8, 19.4, -3.4, 2.5, EYEW, 1.0, 2.9); S(18 + s * 3.4 + (0.6 if f else 0), 20.0 + (0.6 if f else 0), -4.3, 1.1, PUP, 0.6, 1.2)
    if f:
        for s in (-1, 1): tube((18 + s * 6.2, 15.4), (18 + s * 1.6, 17.0), 0.45, 0.45, M('#2c2c34', 0.4), -3.6, -3.6)          # böse Brauen
    tube((18, 21), (18, 26.6), 0.45, 0.45, M('#2c2c34', 0.4), -3.5, -3.5); tube((18, 21), (21.6, 23), 0.45, 0.45, M('#2c2c34', 0.4), -3.5, -3.5)
    S(18, 21, -3.6, 0.8, BRASS2)
    for s in (-1, 1):                                                                               # Glocken
        bx = 18 + s * 8.4 + (s * sh if f else 0); by = 8.0 - (0.8 if f else 0)
        S(bx, by, 0, 4.6, BRASS2, 4.6, 4.0); S(bx, by - 3.6, 0, 0.9, BRASS2)
        tube((18 + s * 3.6, 10.5), (bx - s * 1.4, by + 2.6), 0.5, 0.5, BRASS2)
    hx = 18 + (-5.6 if f else 0); tube((18, 9.6), (hx, 4.4), 0.45, 0.45, M('#8c8c9c', 0.3, 0.9)); S(hx, 4.2, 0, 1.1, M('#8c8c9c', 0.3, 0.9))   # Hammer
    box(18, 9.8, 0.6, 3.4, 1.6, 2.6, BRASS2, 0.3)
    if f:
        for s in (-1, 1):
            for k in range(2): curve([(18 + s * (13.4 + k * 2.4), 2.6), (18 + s * (15.2 + k * 2.4), 7.6), (18 + s * (13.4 + k * 2.4), 12.6)], 0.4, 0.4, M('#fce890', 0.4, 0, 2.4), -6, 6)
    shot('wecker%d' % f)

def schaf(f):  # Schäfchen
    lmats(); jy = -3.0 if f else 0.0
    if f:
        for x in (11, 16, 20, 25): tube((x, 22 + jy), (x + (1 if x > 18 else -1), 25 + jy), 1.0, 0.9, FACE)
    else:
        for x in (11, 16, 20, 25): tube((x, 22), (x, 30), 1.0, 0.9, FACE); S(x, 30.6, -0.6, 1.2, M('#1c1418', 0.5), 1.2, 0.8)
    import random; rr = random.Random(7)
    for k in range(26):
        a = rr.random() * math.tau; d = rr.random() ** 0.6
        S(18 + math.cos(a) * 9.6 * d, 15 + jy + math.sin(a) * 6.4 * d, 1 - rr.random() * 3, 3.6 + rr.random() * 1.6, WOOL)
    S(18, 16.5 + jy, -7.4, 3.9, FACE, 3.4, 4.9)
    for s in (-1, 1):
        S(18 + s * 5.0, 13.4 + jy, -6.6, 2.4, FACE, 1.2, 1.1); S(18 + s * 5.3, 13.6 + jy, -7.6, 1.3, M('#d89c9c', 0.6), 0.6, 0.6)
        S(18 + s * 1.8, 15.0 + jy, -10.4, 1.15, EYEW); S(18 + s * 1.8, 15.2 + jy, -11.4, 0.55, PUP)
    S(18, 11.2 + jy, -6.4, 2.6, WOOL); S(16.4, 11.8 + jy, -6.0, 1.8, WOOL); S(19.8, 11.6 + jy, -6.0, 1.9, WOOL)                   # Wollschopf
    S(18, 19.6 + jy, -10.6, 0.9, M('#5c3c44', 0.6), 1.0, 0.5)
    ringh(18, 21.6 + jy, -5.2, 3.0, 0.5, M('#d83c5c', 0.6)); S(18, 23.6 + jy, -8.2, 1.4, BRASS2)                                 # Halsband mit Glöckchen
    shot('schaf%d' % f)

def milch():
    lmats(); tilt(28)
    lathe(12, [(19.6, 0.5), (20, 10.4), (21.0, 9.6)], M('#e8f0fc', 0.25), 0, 48)                                                  # Teller
    for k, (x, y) in enumerate(((6.5, 17.2), (9.8, 18.6), (15.4, 18.2))):
        o = disc(x, y, -2 + k, 3.4, 1.3, COOKIE, 32, 0.4); o.rotation_euler = (math.radians(62), 0, 0)
        for j in range(4): S(x - 1.6 + (j * 1.3 % 3.2), y - 0.6 + (j * 0.9 % 1.6), -3.4 + k, 0.5, CHOC)
    lathe(17, [(4.2, 3.6), (17.6, 3.2), (18.4, 3.3)], GLASS, 1, 40); lathe(17, [(7.0, 3.2), (17.4, 2.9)], MILK, 1, 40)
    shot('milch'); tilt(0)

def gold():
    lmats(); tilt(30)
    import random; rr = random.Random(3)
    for k in range(26):                                                                             # Münzhaufen: flache Linsen auf einem Hügel
        a = rr.random() * math.tau; d = rr.random() ** 0.7; x = 10 + math.cos(a) * 7.2 * d; dep = math.sin(a) * 4 * d
        z = (1 - d) * 4.2 + rr.random() * 0.8
        S(x, 11.6 - z, dep, 2.3, COIN, 2.3, 0.55, (math.radians(rr.uniform(-12, 12)), math.radians(rr.uniform(-12, 12)), 0))
    for x, y in ((6.2, 7.6), (13.6, 6.8)): S(x, y, -1.5, 2.3, COIN, 0.55, 2.3)                       # zwei hochkant
    shot('gold'); tilt(0)

def key():
    lmats()
    ring(8, 6.4, 0, 4.4, 1.2, SILVER); S(8, 6.4, -0.4, 1.7, M('#4c9cfc', 0.1, 0, 1.2))
    tube((8, 10.6), (8, 25.4), 1.05, 1.05, SILVER); ringh(8, 12.4, 0, 1.5, 0.45, SILVER)
    box(10.4, 22.6, 0, 3.2, 1.6, 1.2, SILVER, 0.3); box(10.0, 25.4, 0, 2.4, 1.8, 1.2, SILVER, 0.3)
    shot('key')

def splitter():
    lmats()
    for x, y0, y1, r in ((9, 3, 26, 3.6), (4.6, 12, 26, 2.2), (13.6, 10, 26, 2.4)):
        lathe(x, [(y0, 0.01), (y0 + r * 1.6, r), (y1 - r * 0.8, r), (y1, 0.4)], CRYS, 0, 6)
    shot('splitter')

def bett():
    lmats(); tilt(16)
    for x in (5, 59):
        tube((x, 11), (x, 46), 1.5, 1.5, WOODD, -6, -6); S(x, 10, -6, 2.0, GOLD2)
        tube((x, 7), (x, 30), 1.5, 1.5, WOODD, 30, 30)
    box(32, 8.0, 12, 60, 3.2, 38, VELVET, 0.6)                                                       # Baldachin
    for x in (5.5, 58.5): prism(x, 23, 2, [(-3.2, -15), (3.2, -15), (2.4, 15), (-2.4, 15)], 2.6, VELVET, 0.6)    # Vorhänge
    for k in range(10): S(8 + k * 5.4, 10.8, -7.2, 1.7, GOLD2, 1.0, 1.0)                              # Fransen
    box(32, 38, 12, 54, 8, 38, WOODD, 0.8)                                                           # Bettkasten
    box(32, 33, 12, 53, 5, 36, LINEN, 1.4)                                                            # Matratze
    box(32, 30.6, 16, 52, 4.2, 26, QUILT, 1.8)                                                        # Steppdecke
    for k in range(5):
        for j in range(3): box(10 + k * 11, 28.6 + 0.0, 4 + j * 8.6, 4, 0.8, 3, QUILT2, 0.4)
    S(22, 27.4, 26, 6.6, LINEN, 4.2, 3.2); S(42, 27.4, 26, 6.6, LINEN, 4.2, 3.2)                       # Kissen
    box(32, 22, 31, 58, 22, 3, WOODD, 0.8); disc(32, 14, 29.6, 8, 1.2, GOLD2, 40, 0.3)               # Kopfteil mit Mond
    box(32, 41, -7.4, 58, 10, 2.4, WOOD, 0.6)                                                        # Fußteil
    S(32, 41, -9, 2.4, GOLD2)
    shot('bett'); tilt(0)

def kerze():
    lmats()
    lathe(10, [(35, 1.2), (37.6, 4.6), (39.6, 5.4)], BRASS2, 0, 32); tube((10, 35), (10, 18), 0.9, 0.9, BRASS2); ringh(10, 26, 0, 1.4, 0.5, BRASS2)
    curve([(10, 20), (5, 19.4), (3.6, 15)], 0.6, 0.6, BRASS2); curve([(10, 20), (15, 19.4), (16.4, 15)], 0.6, 0.6, BRASS2)
    for x, y in ((3.6, 14), (10, 12.4), (16.4, 14)):
        lathe(x, [(y + 0.4, 1.8), (y + 1.2, 1.9)], BRASS2, 0, 20); tube((x, y), (x, y - 6), 1.0, 1.0, WAX); S(x, y - 7.6, 0, 1.0, FLAME, 1.0, 1.8)
    shot('kerze')

def uhr():
    lmats()
    box(14, 40, 0, 16, 36, 9, WOOD, 0.8); box(14, 58, 0, 20, 4, 11, WOODD, 0.8)
    box(14, 13, 0, 20, 20, 10, WOOD, 0.8); disc(14, 13, -5.2, 7.4, 0.6, CREAM2, 48, 0.1); ring(14, 13, -5.6, 7.6, 0.6, GOLD2)
    disc(14, 3.6, 0, 8, 6, WOODD, 40, 0.6)
    for k in range(12): a = k / 12 * math.tau; S(14 + math.sin(a) * 6, 13 - math.cos(a) * 6, -5.8, 0.5, M('#2c2c34', 0.4))
    tube((14, 13), (14, 8.6), 0.35, 0.35, M('#2c2c34', 0.4), -6, -6); tube((14, 13), (17.4, 14.6), 0.35, 0.35, M('#2c2c34', 0.4), -6, -6)
    box(14, 40, -4.6, 9, 24, 0.6, M('#1c1830', 0.1, 0.4), 0.2); tube((14, 29), (14, 47), 0.4, 0.4, GOLD2, -5.4, -5.4); disc(14, 48, -5.4, 2.6, 0.8, GOLD2, 32, 0.3)
    shot('uhr')

def spiegel():
    lmats()
    S(16, 22, 0, 10.4, MIRROR, 1.0, 15.0)                                                            # Glas
    for k in range(48):
        a = k / 48 * math.tau; S(16 + math.sin(a) * 11.4, 22 - math.cos(a) * 16.2, -0.6, 1.25, GOLD2)
    for k in range(8): a = k / 8 * math.tau; S(16 + math.sin(a) * 12.4, 22 - math.cos(a) * 17.4, -1.2, 1.6, GOLD2)
    S(16, 4.2, -1.4, 2.4, M('#c878f8', 0.15, 0, 1.4))                                                # Traumstein oben
    for s in (-1, 1): tube((16 + s * 12, 24), (16 + s * 12.6, 52), 1.1, 1.1, WOODD); S(16 + s * 13.2, 53.6, -1, 2.4, GOLD2, 2.8, 1.2)
    tube((4, 46), (28, 46), 0.8, 0.8, WOODD)
    shot('spiegel')

def hand(f):  # Ich-Sicht: rechte Hand mit dem Peitschengriff, von hinten unten rechts
    lmats()
    if not f: arm0, wrist, tip = (92, 70), (66, 50), (50, 28)
    else: arm0, wrist, tip = (86, 66), (58, 42), (46, 20)
    tube(arm0, wrist, 11, 8.6, SLEEVE, 4, 2); tube((arm0[0] + 8, arm0[1] + 6), arm0, 12, 11, SLEEVE, 5, 4); ringh(wrist[0] + 4, wrist[1] + 3, 4, 8.6, 1.8, M('#c8a040', 0.35, 0.8))   # Ärmel mit Goldborte
    S(wrist[0] - 3, wrist[1] - 3, 0, 7.4, LEATH, 7.0, 7.8)                                         # Faust im Handschuh
    for k in range(4): S(wrist[0] - 9.0 + k * 0.6, wrist[1] - 9 + k * 3.4, -5.4, 2.9, LEATH, 3.0, 2.0)      # Finger
    S(wrist[0] + 2.0, wrist[1] - 9, -4.6, 2.6, LEATH, 2.4, 3.6)                                      # Daumen
    g0 = (wrist[0] - 5, wrist[1] - 7); tube(g0, tip, 2.1, 1.7, WOODD, -3, -6)                       # Griff
    for k in range(5): t = 0.2 + k * 0.15; S(g0[0] + (tip[0] - g0[0]) * t, g0[1] + (tip[1] - g0[1]) * t, -3 - 3 * t, 2.3, LEATHD, 2.3, 1.0)
    S(tip[0], tip[1], -6, 2.6, BRASS2); S(g0[0] + 2.6, g0[1] + 3, -2, 2.4, BRASS2)
    shot('hand%d' % f)

JOBS = {'wandler': ((40, 56), lambda: [wandler(f) for f in (0, 1, 2)]), 'kissen': ((40, 32), lambda: [kissen(f) for f in (0, 1)]),
        'wecker': ((36, 44), lambda: [wecker(f) for f in (0, 1)]), 'schaf': ((36, 32), lambda: [schaf(f) for f in (0, 1)]),
        'milch': ((24, 24), milch), 'gold': ((20, 14), gold), 'key': ((16, 28), key), 'splitter': ((18, 28), splitter), 'bett': ((64, 48), bett),
        'kerze': ((20, 40), kerze), 'uhr': ((28, 60), uhr), 'spiegel': ((32, 56), spiegel), 'hand': ((96, 72), lambda: [hand(f) for f in (0, 1)])}
for name in (CFG.get('what') or list(JOBS)):
    (w, h), fn = JOBS[name]; stage(w, h, K); fn()
print('fertig')
