# Torhäuser an den Türmen für NACHTMAHR (js/riegel.js, Logik in castle.js): Seitentor, in das der Held nach links hineinläuft – statt
# einer Tür, vor der man „hoch“ drückt. Zwei Bilder je 56×84 Pixel: Eisturm (Gletschereis, Schnee, Zapfen) und Sonnenturm (Sandstein, Gold).
# Die Vorderseite steht bündig auf dem Weg, rechts sieht man in die offene Torwand (schräge Parallelansicht).
# Aufruf: python bl.py <dieser Ordner>/torhaus_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_tor", "ss": 8}'
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'count_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def count(')], 'helpers', 'exec'))
SS = CFG.get('ss', 8)
W, H = 56, 84

def stage():
    global FW, FH
    FW, FH = W, H
    MATS.clear(); MESH.clear(); OBJ.clear()
    reset(); setup(); meshes()
    bpy.data.cameras['NMCam'].ortho_scale = max(W, H)
def shot(name):
    bpy.context.scene.render.filepath = os.path.join(CFG['out'], name + '.png'); bpy.ops.render.render(write_still=True); clear()

# lokale Koordinaten: u waagerecht (0 = linke Kante, U = Torwand), h Höhe über dem Weg, z Tiefe (negativ = vorn)
U, KX, KY, X0, BASE = 30.0, 0.62, 0.26, 4.0, 80.0
def P(u, h, z): return (X0 + u + (z + 11) * KX, BASE - h - (z + 11) * KY, z)
def quad(a, b, c, d, mat): grid(lambda s, v: tuple((1 - s) * ((1 - v) * p + v * r) + s * ((1 - v) * q + v * t) for p, q, r, t in zip(a, b, d, c)), 1, 1, mat)
def box(u0, u1, h0, h1, z0, z1, mat, side=None, top=None):
    quad(P(u0, h0, z0), P(u1, h0, z0), P(u1, h1, z0), P(u0, h1, z0), mat)
    quad(P(u1, h0, z0), P(u1, h0, z1), P(u1, h1, z1), P(u1, h1, z0), side or mat)
    quad(P(u0, h1, z0), P(u1, h1, z0), P(u1, h1, z1), P(u0, h1, z1), top or mat)
    quad(P(u0, h0, z0), P(u0, h0, z1), P(u0, h1, z1), P(u0, h1, z0), mat)

def arch_side(u, hw, ht, steps, mat):   # gefüllter Rundbogen in der Torwand (Ebene u = const), hw = halbe Breite, ht = Höhe der Wangen
    pts = [(-hw, 0.0), (-hw, ht)] + [(-hw * math.cos(math.pi * k / steps), ht + hw * math.sin(math.pi * k / steps)) for k in range(1, steps)] + [(hw, ht), (hw, 0.0)]
    for k in range(len(pts) // 2):
        a, b = pts[k], pts[-1 - k]
        if k + 1 < len(pts) - 1 - k:
            c, d = pts[k + 1], pts[-2 - k]
            quad(P(u, a[1], a[0]), P(u, b[1], b[0]), P(u, d[1], d[0]), P(u, c[1], c[0]), mat)

def ring_side(u, hw, ht, w, n, mats):   # Keilsteine um den Bogen
    segs = []
    for k in range(4): segs.append(((-1, k / 4 * ht), (-1, (k + 1) / 4 * ht)))
    for k in range(n): segs.append((k / n, (k + 1) / n))
    i = 0
    for s in segs:
        m = mats[i % len(mats)]; i += 1
        if isinstance(s[0], tuple):
            for sg in (-1, 1):
                a, b = s[0][1] + 0.15, s[1][1] - 0.15
                quad(P(u, a, sg * hw), P(u, a, sg * (hw + w)), P(u, b, sg * (hw + w)), P(u, b, sg * hw), m)
        else:
            a0, a1 = math.pi * s[0] + 0.02, math.pi * s[1] - 0.02
            q = lambda a, r: P(u, ht + r * math.sin(a), -r * math.cos(a))
            quad(q(a0, hw), q(a0, hw + w), q(a1, hw + w), q(a1, hw), m)

def wall_front(h1, rows, cols, mats, rnd):   # Quader der Vorderseite, leicht gegeneinander versetzt
    rh = h1 / rows
    for r in range(rows):
        off = 0 if r % 2 else 0.5
        for c in range(-1, cols + 1):
            u0, u1 = (c + off) * U / cols + 0.25, (c + 1 + off) * U / cols - 0.25
            u0, u1 = max(0.0, u0), min(U, u1)
            if u1 - u0 < 1: continue
            z = -11 - rnd.random() * 0.9
            box(u0, u1, r * rh + 0.25, (r + 1) * rh - 0.25, z, -9, mats[int(rnd.random() * len(mats))])
def wall_side(h1, rows, cols, mats, rnd):
    rh = h1 / rows
    for r in range(rows):
        off = 0 if r % 2 else 0.5
        for c in range(-1, cols + 1):
            z0, z1 = -11 + (c + off) * 22 / cols + 0.25, -11 + (c + 1 + off) * 22 / cols - 0.25
            z0, z1 = max(-11.0, z0), min(11.0, z1)
            if z1 - z0 < 1: continue
            u = U + rnd.random() * 0.4
            quad(P(u, r * rh + 0.25, z0), P(u, r * rh + 0.25, z1), P(u, (r + 1) * rh - 0.25, z1), P(u, (r + 1) * rh - 0.25, z0), mats[int(rnd.random() * len(mats))])

def gate(kind):
    rnd = random.Random(7 if kind == 'eis' else 11)
    ice = kind == 'eis'
    if ice:
        st = [M('#5c94c8', 0.35), M('#4c84bc', 0.4), M('#6ca4d4', 0.3), M('#4478b0', 0.42)]
        sd = [M('#3c6ca4', 0.45), M('#34609a', 0.5), M('#4474ac', 0.45)]
        joint, trim, trimL, cap = M('#16305c', 0.8), M('#8cc8f0', 0.25), M('#d8f2ff', 0.2), M('#f0faff', 0.5)
    else:
        st = [M('#d8b880', 0.7), M('#ccaa72', 0.72), M('#e0c48e', 0.66), M('#c4a06a', 0.75)]
        sd = [M('#a88454', 0.75), M('#9c784c', 0.8), M('#b08c5c', 0.75)]
        joint, trim, trimL, cap = M('#5c4028', 0.9), M('#e8b848', 0.3, 0.85), M('#fce890', 0.25, 0.8), M('#f0dcb0', 0.6)
    deep, glow = M('#05030a', 1.0), M('#fcb050' if not ice else '#8ce0ff', 0.6, 0, 1.4)
    HW = 60.0
    box(0, U, 0, HW, -9.5, 11, joint)                      # Kern (Fugenfarbe)
    wall_front(HW, 8, 3, st, rnd)
    wall_side(HW, 8, 3, sd, rnd)
    # Torbogen in der rechten Wand
    ring_side(U + 0.8, 7.2, 30, 3.0, 7, [trim, trimL] if ice else [trim, trimL])
    arch_side(U + 0.7, 7.2, 30, 12, deep)
    for k, (w, t, a) in enumerate(((5.6, 24, 0.16), (4.0, 17, 0.3), (2.4, 10, 0.6))):   # Lichtschein im Gang (unten heller)
        arch_side(U + 0.9 + k * 0.1, w, t, 10, M(('#2c1a10', '#5c3418', '#a8642c')[k] if not ice else ('#0c1c34', '#143c64', '#2470a4')[k], 0.9, 0, a))
    # Kranzgesims und Zinnen bzw. Schneehaube
    box(-1.5, U + 1.5, HW, HW + 3.2, -12.5, 12.5, trim if not ice else st[2], sd[0], cap)
    box(-0.5, U + 0.5, HW + 3.2, HW + 5.2, -11.5, 11.5, st[0], sd[1], cap)
    if ice:
        for k in range(15):                                # Schneewulst
            u = k / 14 * (U + 3) - 1.5; p = P(u, HW + 5.6 + math.sin(k * 1.7) * 0.8, -8 + rnd.random() * 4); S(p[0], p[1], p[2], 3.2 + rnd.random(), cap, 5, 2.1)
        for k in range(9):
            z = -11 + k / 8 * 22; p = P(U + 0.6, HW + 5.2 + math.sin(k * 2.1) * 0.6, z); S(p[0], p[1], p[2], 2.4, cap, 3, 1.8)
        for k in range(12):                                # Eiszapfen am Gesims
            u = -1 + k / 11 * (U + 2); L = 4 + rnd.random() * 8; p = P(u, HW - L / 2 + 0.4, -12.6); add('k', p[0], p[1], p[2], 1.0 + rnd.random() * 0.5, 1.0, L / 2, trimL, (math.pi, 0, 0))
        for k in range(5):
            z = -9 + k * 4.6; L = 3 + rnd.random() * 5; p = P(U + 2.0, HW - L / 2 + 0.4, z); add('k', p[0], p[1], p[2], 0.9, 0.9, L / 2, trimL, (math.pi, 0, 0))
        for (u, h, a) in ((4, 6, -20), (9, 3, 12), (24, 5, 18)):   # Kristalle am Fuß
            p = P(u, h + 4, -14); add('k', p[0], p[1], p[2], 2.2, 2.2, 7, M('#a4ecff', 0.1, 0, 0.35), (0, math.radians(a), 0))
    else:
        for k in range(4):                                 # Zinnen
            u0 = 1 + k * 7.6; box(u0, u0 + 4.6, HW + 5.2, HW + 10.4, -11, -5.5, st[(k * 2) % 4], sd[k % 3], cap)
        for k in range(2):
            z0 = -2.5 + k * 8.0; box(U - 5, U, HW + 5.2, HW + 10.4, z0, z0 + 4.8, st[1], sd[k % 3], cap)
        box(0.6, 3.2, 0, HW, -12.4, -9, trim, trim); box(U - 3.2, U - 0.6, 0, HW, -12.4, -9, trim, trim)   # goldene Lisenen
        cx, cy, cz = P(U / 2, 42, -13.4)                   # Sonnenscheibe
        S(cx, cy, cz, 5.0, trim, 1.2, 5.0)
        S(cx, cy, cz - 1.0, 3.6, trimL, 1.0, 3.6)
        for k in range(12):
            a = k / 12 * 2 * math.pi; tube((cx + math.cos(a) * 5.4, cy + math.sin(a) * 5.4), (cx + math.cos(a) * (8.4 if k % 2 else 7.0), cy + math.sin(a) * (8.4 if k % 2 else 7.0)), 0.8, 0.2, trim, cz)
    if ice:                                                # Eisrune
        cx, cy, cz = P(U / 2, 40, -13.0)
        for k in range(6):
            a = k / 6 * 2 * math.pi; ex, ey = cx + math.cos(a) * 8, cy + math.sin(a) * 8
            tube((cx, cy), (ex, ey), 0.9, 0.5, M('#c8f6ff', 0.2, 0, 0.8), cz)
            for sg in (-1, 1):
                b = a + sg * 0.6; tube((cx + math.cos(a) * 5, cy + math.sin(a) * 5), (cx + math.cos(a) * 5 + math.cos(b) * 2.6, cy + math.sin(a) * 5 + math.sin(b) * 2.6), 0.6, 0.35, M('#c8f6ff', 0.2, 0, 0.8), cz)
    # Laterne über dem Tor
    p = P(U + 5.0, 45, 0)
    tube(P(U + 0.5, 50, 0)[:2], (p[0], p[1] - 2.4), 0.6, 0.5, M('#2c2834', 0.5, 0.8), -1)
    S(p[0], p[1], -3, 2.4, glow, 2.0, 2.9); S(p[0], p[1] - 2.9, -3, 1.6, M('#2c2834', 0.5, 0.8), 1.4, 0.8); S(p[0], p[1] + 2.9, -3, 1.2, M('#2c2834', 0.5, 0.8), 1.2, 0.7)
    # Schwelle
    box(U, U + 7, 0, 1.6, -9.5, 9.5, trim if not ice else st[1], sd[0], cap)

os.makedirs(CFG['out'], exist_ok=True)
for kind in ('eis', 'sonne'):
    stage()
    if kind == 'sonne':
        bpy.data.worlds['NMWorld'].node_tree.nodes['Background'].inputs[0].default_value = (0.24, 0.18, 0.14, 1)
        bpy.data.lights['Key'].color = (1.0, 0.9, 0.72) if 'Key' in bpy.data.lights else (1, 1, 1)
    gate(kind); shot('tor_' + kind)
print('ok')
