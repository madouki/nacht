# Der lila Tentakel (drawTentacle in js/castle.js) in Blender: Holzeimer mit Dauben, Eisenreifen, Henkel und Meerwasser, daraus der
# Fangarm mit Saugnäpfen, Sommersprossen, einem großen Auge mit Schurkenbraue, schiefem Mund und eingerollter Spitze.
# Bild 40×48 Spielpixel, Füße unten in der Mitte (20/48), Blick nach rechts. Sechs Schwungphasen (0…5), je Phase drei Bilder:
# i = ruhig, b = Auge zu, s = spricht. Der Schwung folgt der alten Zeichnung: unten steif, oben weit.
# Aufruf: python bl.py tentakel_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_tent", "ss": 8}'; danach pack_tentakel.py
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'uhr_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index("SS = CFG.get('ss', 6)")], 'uhr-helpers', 'exec'))

def stave(th, mat, py0, r0, py1, r1, n, t=1.0):  # eine Daube: Stück eines Kegelmantels
    w = math.pi / n * 0.92; bm = bmesh.new(); vs = []
    for py, r in ((py0, r0), (py1, r1)):
        for rr in (r, r - t):
            for a in (th - w, th + w): vs.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, FH - py)))
    for f in ((0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5), (0, 2, 3, 1), (4, 5, 7, 6)): bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('st'); bm.to_mesh(me); bm.free()
    return bevel(link(me, mat, 'st'), 0.16)

def sweep(path, mat, nu=28):  # Schlauch entlang (x, y, Radius)
    n = len(path)
    def f(u, v):
        i = min(n - 1, int(round(v * (n - 1)))); x, y, r = path[i]
        a, b = path[max(0, i - 1)], path[min(n - 1, i + 1)]; tx, ty = b[0] - a[0], b[1] - a[1]; L = math.hypot(tx, ty) or 1; nx, ny = -ty / L, tx / L
        c = math.cos(u * 2 * math.pi); return (x + nx * r * c, y + ny * r * c, -r * math.sin(u * 2 * math.pi))
    return grid(f, nu, n - 1, mat)

def tentakel(k, pose):
    mats(); ph = 2 * math.pi * k / 6; rnd = random.Random(7)
    SKIN, SKIND, SKINL = M('#8c36ac', 0.3), M('#5a1a76', 0.45), M('#bc6cd8', 0.28)
    SUCK, SUCKD = M('#f0a8cc', 0.4), M('#9c4878', 0.5)
    EYEW, IRIS, PUP, GL = M('#fcfcfc', 0.12), M('#e0407c', 0.2), M('#12041a', 0.12), M('#ffffff', 0.1, 0, 0.8)
    INKY, MOUTH, TONG, TOOTH = M('#16041e', 0.4), M('#2c0820', 0.5), M('#e86c94', 0.35), M('#fcf4e0', 0.3)
    W1, W2, W3, HOOP, WIRE = M('#8c5a2c', 0.6), M('#70461f', 0.65), M('#a06c38', 0.55), M('#70748a', 0.32, 0.85), M('#a0a4b4', 0.28, 0.9)
    WATER, FOAM = M('#3a86cc', 0.04), M('#d8f0fc', 0.25)
    # Eimer
    n = 14; rr = lambda py: 7.5 - 1.2 * (py - 34.0) / 13.6
    for i in range(n): stave(2 * math.pi * (i + 0.5) / n, (W1, W2, W3, W1, W2)[i % 5], 33.6 + 0.35 * ((i * 7) % 3 - 1), rr(34.0), 47.7, rr(47.6), n)
    lathe(20, [(47.2, 0.1), (47.2, 5.6)], W2)
    for py in (36.9, 44.4):
        ringh(20, py, 0, rr(py) + 0.12, 0.62, HOOP)
        for dx in (-1.0, 1.0): S(20 + dx, py, -rr(py) - 0.75, 0.3, WIRE)
    S(20, 33.9, 0, 6.6, WATER, 6.6, 1.5)
    for x, d, r in ((15.4, -4.3, 0.5), (16.4, -4.9, 0.34), (25.0, -4.4, 0.45), (23.9, -5.0, 0.3), (14.6, -2.6, 0.4)): S(x, 33.0, d, r, FOAM, r, r * 0.7)
    curve([(12.6, 35.0), (13.6, 38.6), (16.4, 40.9), (20, 41.6), (23.6, 40.9), (26.4, 38.6), (27.4, 35.0)], 0.3, 0.3, WIRE, -8.1)
    tube((17.4, 41.4), (22.6, 41.4), 0.85, 0.85, W3, -8.5); S(12.6, 35.0, -2.0, 0.8, HOOP); S(27.4, 35.0, -2.0, 0.8, HOOP)
    # Arm: k Pixel über dem Wasser
    H = 23.0
    def at(q):  # q = 0 … 1 entlang des Arms → x, y, Radius
        h = q * H; sw = math.sin(ph - h * 0.17) * h / 9.5; bow = 0.9 * math.sin(q * 3.6) - 0.4 * q
        r = 4.9 - 0.8 * min(1, q / 0.5) if q < 0.5 else 4.1 + 0.75 * math.sin((q - 0.5) / 0.36 * math.pi) if q < 0.86 else 4.1 - 1.8 * ((q - 0.86) / 0.14) ** 1.1
        return (20 + sw + bow, 35.2 - h, r)
    path = [at(i / 60) for i in range(61)]
    tx, ty, tr = path[-1]; cx, cy, R0 = tx + 3.3, ty - 0.3, 3.3
    for i in range(1, 40):                                                    # eingerollte Spitze
        q = i / 39; a = math.pi + q * 4.6; R = R0 * (1 - 0.46 * q); path.append((cx + math.cos(a) * R + q * 0.3, cy + math.sin(a) * R, tr * (1 - 0.68 * q)))
    sweep(path, SKIN); e = path[-1]; S(e[0], e[1], 0, e[2], SKINL)
    # helle Innenseite mit Saugnäpfen (vorn rechts), Sommersprossen links
    for q in (0.06, 0.2, 0.33, 0.45):
        x, y, r = at(q); s = 1.25 - q * 0.9
        S(x + r * 0.7, y, -r * 0.74, s * 1.12, SUCK, s * 0.7, s * 0.95); S(x + r * 0.76, y, -r * 0.95, s * 0.68, SUCKD, s * 0.5, s * 0.56)
    for i, q in enumerate((0.2, 0.42, 0.64)):
        x, y, r = path[61 + int(q * 38)]; a = math.pi + q * 4.6; s = 0.72 - 0.18 * i
        S(x - math.cos(a) * r * 0.55, y - math.sin(a) * r * 0.55, -r * 0.9, s, SUCK, s * 0.6, s)
    for i in range(9):
        q = rnd.uniform(0.04, 0.6); x, y, r = at(q); a = rnd.uniform(0.35, 0.95); s = rnd.uniform(0.3, 0.6)
        S(x - r * a * 0.95, y, -r * math.sqrt(max(0.05, 1 - a * a)) * 0.98, s, SKIND, s * 0.5, s * 0.8)
    # Gesicht (groß, damit es in Spielpixeln lesbar bleibt)
    x, y, r = at(0.69); ex, ey, d = x + 0.5, y, -r
    if pose == 'b':
        S(ex, ey, d + 1.0, 3.7, SKIND, 1.9, 3.1); curve([(ex - 3.0, ey + 0.6), (ex, ey + 1.5), (ex + 3.1, ey + 0.5)], 0.5, 0.5, INKY, d - 1.0)
    else:
        S(ex, ey, d + 0.8, 3.8, EYEW, 2.2, 3.4); S(ex + 1.3, ey + 0.5, d - 0.9, 1.9, IRIS, 0.8, 2.0); S(ex + 1.5, ey + 0.55, d - 1.5, 1.15, PUP, 0.6, 1.3); S(ex + 0.8, ey - 0.5, d - 2.0, 0.62, GL)
        S(ex - 0.1, ey - 2.5, d + 0.3, 4.1, SKIND, 2.4, 1.6, (0, math.radians(13), 0))              # schweres Lid, schräg
    curve([(ex - 4.2, ey - 2.9), (ex - 0.4, ey - 4.4), (ex + 4.3, ey - 5.6)], 0.72, 0.9, INKY, d - 0.8)   # Schurkenbraue, rechts hochgezogen
    x, y, r = at(0.4); mx, my, d = x + 0.3, y, -r
    if pose == 's':
        S(mx + 0.2, my, d + 0.1, 2.9, MOUTH, 1.0, 1.9); S(mx, my + 0.95, d - 0.55, 1.7, TONG, 0.6, 0.8); S(mx + 1.2, my - 1.25, d - 0.6, 0.6, TOOTH, 0.4, 0.75)
    else:
        curve([(mx - 2.6, my + 0.9), (mx + 0.2, my + 0.6), (mx + 2.9, my - 1.0)], 0.6, 0.52, MOUTH, d - 0.05); S(mx + 1.4, my + 0.75, d - 0.4, 0.6, TOOTH, 0.35, 0.75)
    shot('tent_%s%d' % (pose, k))

SS = CFG.get('ss', 8)
os.makedirs(CFG['out'], exist_ok=True)
for k in CFG.get('phasen', range(6)):
    for pose in CFG.get('posen', ('i', 'b', 's')): stage(40, 48, SS); tentakel(k, pose)
print('ok')
