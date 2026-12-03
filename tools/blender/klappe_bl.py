# Klappen für NACHTMAHR (Abkürzungen im Schloss, js/riegel.js): Bodenklappe von schräg oben (40×20: zu, drei Öffnungswinkel; dazu die
# eiserne Gegenseite mit Kette), Deckenluke von unten (40×30: zu, drei Winkel, Gegenseite) und der Hebel daneben (26×32, fünf Stellungen).
# Aufruf: python bl.py <dieser Ordner>/klappe_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_klappe", "ss": 8}'
import bpy, bmesh, math, os
_src = open(os.path.join(CFG['dir'], 'count_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def count(')], 'helpers', 'exec'))
SS = CFG.get('ss', 8)

def stage(w, h):
    global FW, FH
    FW, FH = w, h
    MATS.clear(); MESH.clear(); OBJ.clear()
    reset(); setup(); meshes()
    bpy.data.cameras['NMCam'].ortho_scale = max(w, h)
def shot(name):
    bpy.context.scene.render.filepath = os.path.join(CFG['out'], name + '.png'); bpy.ops.render.render(write_still=True); clear()

def mats():
    global OAK, DARK, IRON, IRONL, BRASS, STONE, STONEL, RUST
    OAK = [M('#7c5230', 0.6), M('#664024', 0.64), M('#8a5c36', 0.56), M('#6e4628', 0.62)]
    DARK, IRON, IRONL, BRASS = M('#160e0a', 0.9), M('#3c3846', 0.42, 0.85), M('#7a768e', 0.32, 0.85), M('#d09c48', 0.3, 0.9)
    STONE, STONEL, RUST = M('#34303c', 0.85), M('#4c4858', 0.8), M('#7a4a34', 0.7, 0.5)

# ---- Bodenklappe: Boden liegt waagerecht, TILT hebt die hinteren Kanten an (man sieht die Oberseite von schräg oben)
TILT = 0.55
def box(P, u0, u1, h0, h1, z0, z1, mat):   # Quader in lokalen Koordinaten: u waagerecht, h Höhe, z Tiefe (negativ = vorn)
    f = [((u0, h1, z0), (u1, h1, z1), 'top'), ((u0, h0, z0), (u1, h1, z0), 'front'), ((u0, h0, z0), (u0, h1, z1), 'l'), ((u1, h0, z0), (u1, h1, z1), 'r'), ((u0, h0, z0), (u1, h0, z1), 'bot')]
    grid(lambda s, v: P(u0 + (u1 - u0) * s, h1, z0 + (z1 - z0) * v), 2, 2, mat)
    grid(lambda s, v: P(u0 + (u1 - u0) * s, h0 + (h1 - h0) * v, z0), 2, 1, mat)
    grid(lambda s, v: P(u0 + (u1 - u0) * s, h0, z0 + (z1 - z0) * v), 2, 2, mat)
    grid(lambda s, v: P(u0, h0 + (h1 - h0) * v, z0 + (z1 - z0) * s), 2, 1, mat)
    grid(lambda s, v: P(u1, h0 + (h1 - h0) * v, z0 + (z1 - z0) * s), 2, 1, mat)

BY = 12.0   # Bildzeile der vorderen Oberkante (Bodenlinie)
def flat(px, h, z): return (px, BY - h - (z + 7) * TILT, z)

def floor_frame():
    box(flat, 0.6, 3.6, -2.2, 0.5, -7, 8, STONEL); box(flat, 36.4, 39.4, -2.2, 0.5, -7, 8, STONEL)
    box(flat, 0.6, 39.4, -2.2, 0.5, 6.2, 8.6, STONE)
    box(flat, 0.6, 39.4, -2.4, 0.5, -8.2, -6.4, STONEL)
    for x in (2.1, 37.9):
        X = flat(x, 0.8, -5.0); S(X[0], X[1], X[2], 0.7, IRONL); X = flat(x, 0.8, 5.0); S(X[0], X[1], X[2], 0.7, IRONL)

def floor_leaf(hx, sgn, ang, iron):   # Flügel 16 lang, Scharnier außen, klappt nach unten
    a = math.radians(ang); ca, sa = math.cos(a), math.sin(a)
    def P(u, h, z): x, y = hx + sgn * (u * ca + h * sa), (-u * sa + h * ca); return flat(x, y, z)
    L = 16.2
    if iron:
        box(P, 0.2, L, -1.6, -0.2, -6.2, 6.0, IRON)
        for z in (-4.4, 0, 4.4):
            for u in (2.2, 7.4, 12.6): X = P(u, 0.2, z); S(X[0], X[1], X[2], 0.62, IRONL)
        for k in range(2): box(P, 0.6 + k * 12.2, 2.8 + k * 12.2, -0.3, 0.3, -6.0, 5.8, RUST)
    else:
        n = 4
        for i in range(n):
            z0, z1 = -6.2 + i * 12.2 / n + 0.12, -6.2 + (i + 1) * 12.2 / n - 0.12
            box(P, 0.2, L, -1.6, 0.0, z0, z1, OAK[(i * 2 + (sgn > 0)) % 4])
        for u in (2.4, 11.0): box(P, u, u + 2.2, -0.2, 0.5, -6.1, 5.9, IRON)
        for u in (3.5, 12.1):
            for z in (-4.6, 0, 4.4): X = P(u, 0.7, z); S(X[0], X[1], X[2], 0.6, IRONL)

def floor_ring():
    for k in range(16):
        th = k / 16 * 2 * math.pi; X = flat(20 + math.cos(th) * 2.6, 0.8, math.sin(th) * 2.4 - 0.5); S(X[0], X[1], X[2], 0.5, BRASS)

def chain_over():   # Kette über Kreuz (Gegenseite)
    for s in (1, -1):
        for k in range(17):
            t = k / 16; X = flat(5 + 30 * t, 1.1 + 0.3 * math.sin(k * 2.4), (-5 + 10 * t) * s); S(X[0], X[1], X[2], 0.7 if k % 2 else 0.5, IRONL)
    X = flat(20, 1.6, 0); S(X[0], X[1], X[2], 2.1, BRASS); S(X[0], X[1] + 0.2, X[2] - 1.8, 0.7, DARK)

# ---- Deckenluke: von unten gesehen; Zargen aus Stein zeichnet das Spiel in den Farben des Raums, hier nur die Flügel mit Bändern
def ceil_leaf(hx, sgn, ang, iron):
    a = math.radians(ang); ca, sa = math.cos(a), math.sin(a)
    TOP = 6.0
    def P(u, h, z): x, y = hx + sgn * (u * ca + h * sa), TOP + (u * sa - h * ca); return (x, y - (z + 6) * -0.16, z)
    L = 16.0
    mats_ = [IRON] * 4 if iron else OAK
    n = 3
    for i in range(n):
        z0, z1 = -6 + i * 4 + 0.1, -6 + (i + 1) * 4 - 0.1
        box(P, 0.2, L, -1.7, 1.7, z0, z1, mats_[(i + (sgn > 0)) % 4])
    for u in (2.2, 10.6): box(P, u, u + 2.2, -2.3, 2.1, -6.6, 6.1, IRONL if iron else IRON)
    for u in (3.3, 11.7):
        for h in (-1.4, 1.2): X = P(u, h, -6.9); S(X[0], X[1], X[2], 0.55, IRONL)

def ceil_chain():
    for k in range(12): S(14 + k * 1.1, 8.6 + 1.6 * math.sin(k / 11 * math.pi), -8.0, 0.8 if k % 2 else 0.58, IRONL)
    S(20, 11.4, -8.6, 2.0, BRASS); S(20, 11.6, -10.4, 0.65, DARK)

# ---- Hebel: Steinsockel, Schlitz, eiserner Arm mit Messingknauf
def lever(k):
    ang = math.radians(-42 + 84 * k)
    bx, by = 16.0, 27.0
    box(lambda u, h, z: (bx + u, by + 4.6 - h + (z + 5) * -0.3, z), -8.2, 8.2, 0, 3.0, -5, 5, STONE)
    box(lambda u, h, z: (bx + u, by + 4.6 - h + (z + 5) * -0.3, z), -6.2, 6.2, 3.0, 6.4, -4, 4, STONEL)
    box(lambda u, h, z: (bx + u, by + 4.6 - h + (z + 5) * -0.3, z), -4.4, 4.4, 6.4, 7.0, -2.2, 2.2, IRON)
    for x in (-4.6, 4.6): S(bx + x, by - 0.2, -4.6, 0.8, IRONL)
    ex, ey = bx + math.sin(ang) * 18, by - 1.5 - math.cos(ang) * 18
    tube((bx, by - 1.5), (ex, ey), 1.35, 1.05, IRONL, -4.0)
    tube((bx, by - 1.5), (bx + math.sin(ang) * 6, by - 1.5 - math.cos(ang) * 6), 1.8, 1.6, IRON, -4.2)
    S(bx, by - 1.5, -4.6, 2.6, IRON); S(bx, by - 1.5, -6.8, 1.0, BRASS)
    S(ex, ey, -4.4, 2.5, BRASS); S(ex - 0.8, ey - 0.8, -6.4, 0.7, M('#ffe8a8', 0.2, 0.6))

os.makedirs(CFG['out'], exist_ok=True)
stage(40, 20)
mats()
for i, ang in enumerate((0, 26, 54, 80)):
    floor_frame(); floor_leaf(3.7, 1, ang, False); floor_leaf(36.3, -1, ang, False)
    if i == 0: floor_ring()
    shot('fl_%d' % i)
floor_frame(); floor_leaf(3.7, 1, 0, True); floor_leaf(36.3, -1, 0, True); chain_over(); shot('fx_0')
stage(40, 30)
mats()
for i, ang in enumerate((0, 28, 58, 86)):
    ceil_leaf(3.8, 1, ang, False); ceil_leaf(36.2, -1, ang, False); shot('ce_%d' % i)
ceil_leaf(3.8, 1, 0, True); ceil_leaf(36.2, -1, 0, True); ceil_chain(); shot('cx_0')
stage(32, 32)
mats()
for i in range(5):
    lever(i / 4); shot('lv_%d' % i)
print('ok')
