# Dornenranken für NACHTMAHR (js/riegel.js): versperren den Weg in den Wintergarten, bis die Sonne über den Sonnenwächter siegt.
# Zwei Bilder je 80×176 Pixel, rechte Bildkante = Raumrand: „zu“ (dichtes Dornengestrüpp, geschlossene Knospen) und „auf“
# (Ranken an Wand und Decke, offene Rosen). Aufruf: python bl.py <dieser Ordner>/ranken_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_ranken", "ss": 6}'
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'count_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def count(')], 'helpers', 'exec'))
SS = CFG.get('ss', 6)
W, H = 80, 176

def stage():
    global FW, FH
    FW, FH = W, H
    MATS.clear(); MESH.clear(); OBJ.clear()
    reset(); setup(); meshes()
    bpy.data.cameras['NMCam'].ortho_scale = max(W, H)
def shot(name):
    bpy.context.scene.render.filepath = os.path.join(CFG['out'], name + '.png'); bpy.ops.render.render(write_still=True); clear()

def vine(pts, r0, r1, mat):   # Ranke als Kurve mit Dicke; pts = [(px, py, Tiefe)]
    cu = bpy.data.curves.new('v', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, (x, y, z) in enumerate(pts):
        t = i / (len(pts) - 1); sp.points[i].co = (x - FW / 2, z, FH - y, 1); sp.points[i].radius = (r0 + (r1 - r0) * t) * (1 + 0.12 * math.sin(i * 1.9))
    sp.use_smooth = True
    o = bpy.data.objects.new('v', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(mat); OBJ.append(o)

def thorn(x, y, z, dx, dy, L, mat): add('k', x + dx * L * 0.9, y + dy * L * 0.9, z, 0.85, 0.85, L, mat, (0, math.atan2(dx, -dy), 0))
def leaf(x, y, z, a, L, w, mat):
    ca, sa = math.cos(a), math.sin(a)
    def f(u, v):
        s = (v - 0.5) * 2; b = w * (math.sin(math.pi * min(1, u * 0.98 + 0.02)) ** 0.75) * (1 - 0.25 * u)
        lx, ly = u * L, s * b
        return (x + lx * ca - ly * sa, y + lx * sa + ly * ca + u * u * L * 0.12, z - 1.2 - 0.9 * abs(s) * b * 0.5 - u * 0.5)
    grid(f, 8, 4, mat)
def rose(x, y, z, r, cols, rnd, open_=1.0):
    S(x, y, z, r * 0.95, cols[0], r * 0.8, r * 0.95)
    for ring, (n, rr, sz, c) in enumerate(((6, 0.66, 0.62, cols[1]), (5, 0.4, 0.5, cols[2]), (3, 0.16, 0.34, cols[1]))):
        if open_ < 1 and ring == 0: continue
        for k in range(n):
            a = k / n * 2 * math.pi + ring * 0.6 + rnd.random() * 0.2
            S(x + math.cos(a) * r * rr, y + math.sin(a) * r * rr * 0.92, z - r * (0.35 + ring * 0.22), r * sz, c, r * 0.22, r * sz * 0.82, (math.sin(a) * 0.5, -a, math.cos(a) * 0.4))
    S(x, y, z - r * 0.95, r * 0.16, cols[3])
def bud(x, y, z, a, r, cols, green):
    S(x, y, z, r * 0.72, cols[0], r * 0.72, r * 1.25, (0, a, 0)); S(x + math.sin(a) * r * 0.35, y - math.cos(a) * r * 0.35, z - r * 0.4, r * 0.45, cols[1], r * 0.4, r * 0.95, (0, a, 0))
    for s in (-0.5, 0.0, 0.5): add('k', x - math.sin(a) * r * 0.5 + math.sin(a + s) * r * 0.4, y + math.cos(a) * r * 0.5 - math.cos(a + s) * r * 0.4, z - r * 0.55, r * 0.34, r * 0.2, r * 0.95, green, (0, a + s * 1.2, 0))

def path(x0, y0, x1, y1, amp, freq, ph, n, rnd, z0, z1):
    out = []
    L = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    for i in range(n + 1):
        t = i / n; w = amp * math.sin(ph + t * freq) * (0.35 + 0.65 * math.sin(math.pi * min(1, t * 1.1)))
        out.append((x0 + (x1 - x0) * t + nx * w, y0 + (y1 - y0) * t + ny * w, z0 + (z1 - z0) * t + math.sin(ph * 2 + t * freq * 1.3) * 3.0))
    return out
def dress(pts, r0, r1, rnd, mats, thorns, leaves):
    n = len(pts) - 1
    for i in range(2, n - 1):
        (xa, ya, za), (xb, yb, zb) = pts[i - 1], pts[i + 1]
        L = math.hypot(xb - xa, yb - ya) or 1; tx, ty = (xb - xa) / L, (yb - ya) / L
        r = r0 + (r1 - r0) * i / n; x, y, z = pts[i]
        if rnd.random() < thorns:
            s = 1 if rnd.random() < 0.5 else -1; a = 0.35
            dx, dy = -ty * s + tx * a, tx * s + ty * a; d = math.hypot(dx, dy)
            thorn(x + dx / d * r * 0.5, y + dy / d * r * 0.5, z - 0.6, dx / d, dy / d, 1.5 + rnd.random() * 1.6, mats['thorn'])
        if rnd.random() < leaves:
            s = 1 if rnd.random() < 0.5 else -1
            leaf(x, y, z - r, math.atan2(tx * s * 0.9 + ty * 0.5, -ty * s * 0.9 + tx * 0.5), 5.5 + rnd.random() * 4.5, 2.1 + rnd.random() * 1.4, mats['leaf'][int(rnd.random() * 3)])

def mats():
    return {'stem': [M('#3c3420', 0.75), M('#46402a', 0.7), M('#34381f', 0.75), M('#4c3a28', 0.72)], 'thorn': M('#b89870', 0.4), 'leaf': [M('#2c5c30', 0.6), M('#3c7438', 0.55), M('#1f4824', 0.65)], 'green': M('#3c6a34', 0.6),
            'rose': [M('#5c0a1c', 0.6), M('#b01838', 0.5), M('#e04060', 0.45), M('#fcd0c0', 0.5)], 'roseO': [M('#80102c', 0.6), M('#d02c50', 0.5), M('#f87090', 0.45), M('#fce890', 0.4, 0, 0.6)], 'glow': M('#fce890', 0.4, 0, 1.2)}

def closed():
    rnd = random.Random(41); m = mats()
    stems = []
    for k in range(11):   # vom Boden hinauf
        x0 = 30 + k * 5.2 + rnd.uniform(-2, 2); top = rnd.uniform(-6, 60) if k > 2 else rnd.uniform(60, 100)
        stems.append((path(x0, 178, min(84, x0 + rnd.uniform(-10, 18)), top, rnd.uniform(5, 11), rnd.uniform(7, 12), rnd.uniform(0, 6), 46, rnd, rnd.uniform(-2, 6), rnd.uniform(-6, 4)), rnd.uniform(2.4, 3.8), rnd.uniform(1.0, 1.5)))
    for k in range(6):    # von der Decke herab
        x0 = 40 + k * 8 + rnd.uniform(-3, 3)
        stems.append((path(x0, -2, x0 + rnd.uniform(-16, 4), rnd.uniform(50, 110), rnd.uniform(4, 9), rnd.uniform(6, 10), rnd.uniform(0, 6), 34, rnd, rnd.uniform(-5, 3), rnd.uniform(-8, 0)), rnd.uniform(1.8, 2.8), 0.8))
    for k in range(9):    # quer vom Rand herein
        y0 = 12 + k * 18 + rnd.uniform(-5, 5); reach = 22 + rnd.uniform(-6, 14) + (8 if k < 3 else 0)
        stems.append((path(84, y0, reach, y0 + rnd.uniform(-14, 22), rnd.uniform(5, 9), rnd.uniform(6, 10), rnd.uniform(0, 6), 34, rnd, rnd.uniform(-9, -2), rnd.uniform(-9, -3)), rnd.uniform(2.0, 3.0), 0.7))
    for i, (pts, r0, r1) in enumerate(stems):
        vine(pts, r0, r1, m['stem'][i % 4]); dress(pts, r0, r1, rnd, m, 0.62, 0.3)
        x, y, z = pts[-1]
        if 6 < x < 78 and 4 < y < 170:
            (xa, ya, _) = pts[-4]; bud(x, y, z - 1.5, math.atan2(x - xa, ya - y), 3.0 + rnd.random() * 0.8, m['rose'], m['green'])
    for k in range(7): rose(rnd.uniform(44, 76), 20 + k * 22 + rnd.uniform(-6, 6), -14, 4.4 + rnd.random() * 1.3, m['rose'], rnd, 0.5)
def opened():
    rnd = random.Random(17); m = mats()
    stems = []
    for k in range(4): stems.append((path(70 + k * 4, 178, 72 + k * 4, -4, 3.2, 15 + k, k * 1.4, 60, rnd, -2, -2), 2.6, 1.5))
    for k in range(4): stems.append((path(84, 4 + k * 6, 20 - k * 4, 8 + k * 9, 4.0, 8, k * 1.7, 40, rnd, -4, -6), 2.4, 0.8))
    for k in range(5): x0 = 30 + k * 10; stems.append((path(x0, 6, x0 + rnd.uniform(-6, 6), rnd.uniform(26, 52), 3.0, 7, k, 22, rnd, -5, -7), 1.6, 0.6))
    for i, (pts, r0, r1) in enumerate(stems):
        vine(pts, r0, r1, m['stem'][i % 4]); dress(pts, r0, r1, rnd, m, 0.28, 0.42)
        x, y, z = pts[-1]
        if 6 < x < 78 and 4 < y < 170: rose(x, y, z - 2, 4.2, m['roseO'], rnd)
    for k in range(8): rose(72 + rnd.uniform(-3, 3), 34 + k * 18, -12, 5.0 + rnd.random() * 1.2, m['roseO'], rnd)
    for k in range(6): rose(24 + k * 9.5, 12 + rnd.uniform(-4, 8), -12, 4.8 + rnd.random(), m['roseO'], rnd)

os.makedirs(CFG['out'], exist_ok=True)
for name, fn in (('ranken_zu', closed), ('ranken_auf', opened)):
    stage()
    bpy.data.worlds['NMWorld'].node_tree.nodes['Background'].inputs[0].default_value = (0.16, 0.16, 0.2, 1)
    fn(); shot(name)
print('ok')
