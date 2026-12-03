# Dinge, die im Kampf mitspielen (js/wuerze.js): Grablaterne (28×56), lauernde Engelsstatue (48×64, drei Posen, Blick nach rechts),
# Spiegel mit Samttuch (36×58), Medusenrelief (30×34), Turmglocke (60×60), Kegelkugel (18×18, vier Drehstellungen), Kegelknochen (22×36),
# Dampfventil (30×34, vier Drehstellungen) mit Bodengitter (28×10), Fenster und Vorhang des Thronsaals (64×124).
# Aufruf: python bl.py <dieser Ordner>/wuerze_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_wuerze", "ss": 6}'   ("only": ["st_c", …] für einzelne)
import bpy, bmesh, math, os, random
_src = open(os.path.join(CFG['dir'], 'kulisse_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def rohr():')], 'helpers', 'exec'))
SS = CFG.get('ss', 6)
ONLY = CFG.get('only')

def lamp(px, py, d, e, col, size=2):
    L = bpy.data.lights.new('pl', 'POINT'); L.energy = e; L.color = col; L.shadow_soft_size = size
    o = bpy.data.objects.new('pl', L); bpy.context.scene.collection.objects.link(o); o.location = (px - FW / 2, d, FH - py); OBJ.append(o)

# ---------------- Grablaterne: gusseiserner Pfahl auf Steinsockel, oben die Laterne mit Glasscheiben ----------------
def laterne(on):
    IRON, IRON2, STONE, STONE2 = M('#403c4c', 0.45, 0.6), M('#6c687c', 0.38, 0.65), M('#5c5a66', 0.9), M('#44424e', 0.92)
    GLAS = M('#ffe8a8', 0.2, 0, 3.4) if on else M('#4a5a78', 0.25, 0.1, 0.12)
    FL = M('#fff8e0', 0.2, 0, 7.0) if on else M('#8c8474', 0.8)
    cx = 14
    box(cx - 6.5, 52.2, cx + 6.5, 56, STONE, -5, 5); box(cx - 4.8, 49.4, cx + 4.8, 52.4, STONE2, -4, 4)
    tube((cx, 50), (cx, 23), 1.5, 1.2, IRON)
    for y in (44, 36, 28): S(cx, y, 0, 2.0, IRON2, 2.0, 0.9)
    for s in (-1, 1):   # Schnörkel unter der Laterne
        for k in range(9):
            a = k / 8 * 4.2; r = 3.6 * (1 - k / 13); S(cx + s * (3.6 - math.cos(a) * r), 27 - math.sin(a) * r, 0, 0.72, IRON2)
    box(cx - 5.6, 21.6, cx + 5.6, 23.2, IRON, -5, 5)
    for (x, d) in ((-4.8, -4.4), (4.8, -4.4), (-4.8, 4.4), (4.8, 4.4)): tube((cx + x, 22), (cx + x * 1.12, 9.4), 0.55, 0.55, IRON, d)
    box(cx - 4.4, 10, cx + 4.4, 21.8, GLAS, -3.8, 3.8)
    tube((cx, 21.4), (cx, 16.6), 1.4, 1.3, M('#efe6d0', 0.6), -4.4)          # Kerze
    S(cx, 14.6, -4.7, 1.0, FL, 1.0, 2.0)
    def dach(u, v):                                                            # Dach: geschwungener Kegel
        th = (u - 0.5) * math.tau; r = 0.9 + 6.6 * v ** 1.6; return (cx + math.sin(th) * r, 3.2 + 6.6 * v, -math.cos(th) * r)
    grid(dach, 40, 10, IRON)
    for i in range(22): a = math.pi * (i / 21) - math.pi / 2; S(cx + math.sin(a) * 7.3, 9.8, -math.cos(a) * 7.3, 0.7, IRON2)
    S(cx, 2.4, 0, 1.4, IRON2); S(cx, 0.9, 0, 0.8, IRON2)
    for s in (-1, 1): tube((cx - 0.0, 13.2 + 0), (cx, 13.2), 0.2, 0.2, IRON, -4.2)
    for y in (13.4, 17.6): tube((cx - 4.8, y), (cx + 4.8, y), 0.36, 0.36, IRON, -4.6)
    for k in (-1, 1): S(cx + k * 5, 51, -4.6, 1.5, M('#3e6a3a', 0.9), 0.8, 0.9)   # Moos
    if on: lamp(cx, 15, -9, 900, (1.0, 0.82, 0.45))

# ---------------- Engelsstatue: Marmor, Flügel auf dem Rücken. a = verhüllt das Gesicht, b = greift, c = springt los ----------------
def statue(pose):
    MAR, MAR2, MAR3, DARK = M('#8f8aa0', 0.82, 0, 0, 0.2), M('#6c6682', 0.88, 0, 0, 0.15), M('#a8a2b4', 0.75, 0, 0, 0.25), M('#140e1e', 0.95)
    GLOW = M('#ff5040', 0.3, 0, 5.0)
    lean = {'a': 0.0, 'b': 2.6, 'c': 6.0}[pose]; drop = {'a': 0.0, 'b': 0.6, 'c': 4.0}[pose]
    cx = {'a': 23.0, 'b': 21.0, 'c': 22.0}[pose]
    # Sockelplatte
    box(cx - 9, 61.6, cx + 9, 64, MAR2, -6, 6)
    # Gewand mit Falten
    wx, wy = cx + lean * 0.45, 35 + drop * 0.6
    def robe(u, v):
        th = (u - 0.5) * math.tau; r = 4.6 + 5.6 * v ** 1.25 + (0.5 + 1.5 * v) * math.sin(th * 8 + 0.6 + v * 1.4)
        bx = wx + (cx - 1.2 - wx) * v - (3.0 * v * v if pose == 'c' else 0)
        return (bx + math.sin(th) * r * 1.02, wy + (62.4 - wy) * v, -math.cos(th) * r * 0.72)
    grid(robe, 72, 18, MAR)
    # Rumpf
    tx, ty = cx + lean * 0.75, 27 + drop
    S(tx, ty, 0, 5.2, MAR, 4.0, 8.0); S(tx + 0.6, ty - 2.4, -1.4, 4.6, MAR, 3.2, 3.6)
    for k in range(5): tube((tx - 3.6 + k * 1.7, ty - 4), (wx - 3.4 + k * 1.7, wy + 2), 0.6, 0.7, MAR2, -3.4 - 0.5 * math.sin(k * 2))
    for k in range(9): th = -1.9 + k / 8 * 3.8; S(wx + math.sin(th) * 5.0, wy - 0.2 + 0.4 * math.cos(th), -math.cos(th) * 3.9, 0.9, MAR2)   # Gürtelkordel
    # Kopf: Blick nach rechts
    hx, hy = cx + lean + 1.0 + (2.0 if pose == 'c' else 0), 14.5 + drop * 1.15
    tube((tx + 0.6, ty - 6), (hx - 0.6, hy + 3.4), 2.0, 1.8, MAR)
    S(hx, hy, 0, 4.5, MAR3, 4.2, 5.2)
    S(hx + 4.3, hy + 0.6, 0, 0.8, MAR3, 0.8, 1.1)                                       # Nase
    for k in range(9):                                                                   # Haar: Locken um den Hinterkopf
        a = math.pi * (0.42 + 0.86 * k / 8); S(hx + math.cos(a) * 4.5 - 0.4, hy - math.sin(a) * 4.9 - 0.4, 0, 1.7, MAR2, 3.2, 1.6)
    for k in range(4): S(hx - 4.6 + k * 0.5, hy + 0.6 + k * 1.9, -0.6, 1.6, MAR2, 2.4, 1.7)
    for k in range(6): a = math.pi * (0.15 + 0.7 * k / 5); S(hx + math.cos(a) * 3.8 + 0.2, hy - math.sin(a) * 4.7, -2.6, 0.75, MAR3)      # Stirnreif
    ey = hy - 0.6
    if pose == 'a': S(hx + 3.0, ey, -2.9, 0.9, MAR2, 0.5, 0.4)
    else:
        S(hx + 2.9, ey, -3.0, 1.25, DARK, 0.7, 1.0); S(hx + 3.1, ey, -3.5, 0.5, GLOW if pose == 'c' else DARK, 0.4, 0.45)
        tube((hx + 1.6, ey - 1.7), (hx + 4.0, ey - 1.0), 0.45, 0.4, MAR2, -3.2)          # Braue
    if pose == 'b': S(hx + 3.2, hy + 2.7, -2.4, 1.0, DARK, 0.8, 0.55)
    if pose == 'c':                                                                       # aufgerissener Mund mit Zähnen
        S(hx + 3.0, hy + 3.4, -2.2, 1.6, DARK, 1.6, 2.0)
        for k in range(3): add('k', hx + 2.0 + k * 1.0, hy + 2.2, -3.4, 0.4, 0.4, 0.8, MAR3, (math.pi, 0, 0)); add('k', hx + 2.0 + k * 1.0, hy + 4.7, -3.4, 0.4, 0.4, 0.8, MAR3)
    # Flügel
    def wing(x0, y0, base, n, L, dep, mat):
        for k in range(n):
            t = k / (n - 1); a = base + t * 0.95; LL = L * (0.72 + 0.28 * math.sin(math.pi * (0.25 + 0.6 * t)))
            x1, y1 = x0 + math.cos(a) * LL, y0 + math.sin(a) * LL
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            S(mx, my, dep + k * 0.35, LL * 0.54, mat if k % 2 else MAR, 0.9, 1.75, (0, a, 0))
        for k in range(5): a = base + 0.1 + k * 0.2; S(x0 + math.cos(a) * 5, y0 + math.sin(a) * 5, dep - 0.8, 2.4, MAR3, 1.0, 1.5, (0, a, 0))
    up = {'a': 1.75, 'b': 1.6, 'c': 2.75}[pose]
    wl = {'a': 23, 'b': 22, 'c': 19}[pose]
    wing(tx - 3.0, ty - 4.6, up, 8, wl, 4.2, MAR2)
    wing(tx - 4.0, ty - 5.2, up + 0.14, 8, wl - 3, 7.0, MAR2)
    # Arme
    def arm(sh, el, ha, d, claw):
        tube(sh, el, 2.0, 1.7, MAR, d); tube(el, ha, 1.7, 1.2, MAR3, d)
        S(ha[0], ha[1], d, 1.7, MAR3, 1.4, 1.6)
        dx, dy = ha[0] - el[0], ha[1] - el[1]; L = math.hypot(dx, dy) or 1; ux, uy = dx / L, dy / L
        for k in (-1.3, -0.4, 0.5, 1.4):
            fx, fy = ha[0] + ux * (3.4 if claw else 2.4) - uy * k, ha[1] + uy * (3.4 if claw else 2.4) + ux * k
            tube((ha[0] - uy * k * 0.5, ha[1] + ux * k * 0.5), (fx, fy), 0.6, 0.42, MAR3, d - 0.2)
            if claw: add('k', fx + ux * 0.9, fy + uy * 0.9 + 0.2, d - 0.2, 0.34, 0.34, 1.0, MAR3, (0, math.atan2(ux, -uy), 0))
    shY = ty - 4.8
    if pose == 'a': arm((tx + 1, shY), (tx + 5.6, shY + 5.6), (hx + 3.6, hy + 2.0), -4.0, False); arm((tx - 0.6, shY), (tx + 4.4, shY + 6.6), (hx + 3.0, hy + 0.4), 2.4, False)
    elif pose == 'b': arm((tx + 1.6, shY), (tx + 8.0, shY + 3.0), (tx + 15.6, shY + 1.0), -4.0, False); arm((tx + 0.6, shY), (tx + 7.6, shY - 0.6), (tx + 14.4, shY - 4.2), 3.0, False)
    else: arm((tx + 1.6, shY), (tx + 8.6, shY - 2.6), (tx + 15.0, shY + 2.6), -4.2, True); arm((tx + 0.4, shY), (tx + 6.4, shY - 6.6), (tx + 13.0, shY - 9.4), 3.2, True)
    # Risse
    for (a, b) in (((wx + 2, wy + 8), (wx + 3.6, wy + 13)), ((wx + 3.6, wy + 13), (wx + 2.6, wy + 17))): tube(a, b, 0.22, 0.2, DARK, -8.6, caps=False)

# ---------------- Spiegel: goldener Rahmen auf Löwenfüßen; zu = Samttuch darüber ----------------
def spiegel(zu):
    GOLD, GOLD2, DARK, WINE, WINE2 = M('#d8a848', 0.28, 0.9), M('#8c6420', 0.4, 0.85), M('#20141c', 0.8), M('#5c0a20', 0.8, 0, 0, 0.15, 0.15), M('#84102c', 0.75, 0, 0, 0.15, 0.15)
    cx, cy, rx, ry = 18, 27, 12.0, 22.0
    for s in (-1, 1): tube((cx + s * 7, 46), (cx + s * 11, 55.4), 1.5, 1.1, GOLD2, 0); S(cx + s * 11.6, 56.2, -1, 2.4, GOLD, 2.0, 1.4)
    tube((cx, 46), (cx, 55), 1.2, 1.2, GOLD2, 4)
    if not zu:
        # Glas mit Verlauf: schräge helle Streifen
        for i in range(26):
            t = i / 25; y = cy - ry + 2 * ry * t; w = rx * math.sqrt(max(0, 1 - ((y - cy) / ry) ** 2)) - 0.6
            if w <= 0.4: continue
            k = 0.5 + 0.5 * math.sin(t * 7.0); c = '#%02x%02x%02x' % (int(70 + 60 * k + 30 * (1 - t)), int(110 + 70 * k + 20 * (1 - t)), int(150 + 80 * k))
            box(cx - w, y - ry / 25, cx + w, y + ry / 25 + 0.2, M(c, 0.12, 0.6, 0.35), -0.6, 0.4)
        for (o, w) in ((-3.5, 2.2), (2.0, 0.9)):
            grid(lambda u, v, o=o, w=w: (cx + o + 5.5 - u * 11 + v * w, cy - 12 + u * 24, -1.0), 1, 1, M('#e8f4ff', 0.2, 0, 0.9))
    for i in range(56):   # Rahmen
        a = i / 56 * math.tau; S(cx + math.cos(a) * rx, cy + math.sin(a) * ry, -0.6, 1.75, GOLD if i % 4 else GOLD2, 1.8, 1.75)
    for i in range(28):
        a = i / 28 * math.tau; S(cx + math.cos(a) * (rx + 1.5), cy + math.sin(a) * (ry + 1.5), 0, 0.95, GOLD)
    S(cx, cy - ry - 2.0, -1.6, 2.6, GOLD, 1.8, 2.0); S(cx, cy - ry - 2.2, -3.0, 1.2, M('#c01c3c', 0.2, 0, 0.8), 0.8, 1.1)     # Schmuckstein
    for s in (-1, 1): S(cx + s * 4, cy - ry - 0.8, -1.4, 1.9, GOLD, 1.4, 1.2, (0, s * 0.5, 0))
    if zu:
        def tuch(u, v):
            th = (u - 0.5) * math.pi * 1.16; w = (9.5 + 5.6 * v ** 0.8) * (1 if v > 0.04 else 0.7)
            x = cx + math.sin(th) * w + 0.5 * math.sin(v * 7 + u * 11)
            y = 3.2 + 45.5 * v - 2.6 * math.cos(th) * (1 - v) + 2.2 * math.sin(u * 19) * v * v
            return (x, y, -3.4 - 3.4 * math.cos(th) - 1.4 * v * math.sin(u * 26))
        grid(tuch, 70, 26, WINE)
        for k in range(15):   # Goldsaum
            u = k / 14; p = tuch(u, 0.97); S(p[0], p[1], p[2] - 0.6, 0.9, GOLD)
        for s in (0.06, 0.94): p = tuch(s, 1.0); tube((p[0], p[1]), (p[0], p[1] + 4.5), 0.9, 1.3, GOLD, p[2])
        for k in range(5): u = 0.2 + k * 0.15; tube(tuch(u, 0.1)[:2], tuch(u + 0.01, 0.9)[:2], 0.3, 0.55, WINE2, tuch(u, 0.5)[2] - 1.2, caps=False)

# ---------------- Medusenrelief: Steinplatte mit Schlangenhaupt (0 ruhig, 1 Augen glühen, 2 zersprungen) ----------------
def relief(k):
    ST, ST2, DARK = M('#8a8694', 0.85), M('#5c5868', 0.9), M('#16121c', 0.95)
    EYE = M('#f8f060', 0.2, 0, 6.0) if k == 1 else M('#2c2834', 0.9)
    cx, cy = 15, 17
    if k == 2:
        rnd = random.Random(5); top = [20, 17, 19, 23, 25, 22, 26, 24, 21, 18, 22, 25, 21, 19]
        for i, y0 in enumerate(top): box(1 + i * 2, y0 + rnd.random(), 3 + i * 2, 33, ST2 if i not in (3, 8) else ST, 0, 4)
        for (x0, y0, x1, y1) in ((2, 2, 6, 7), (24, 1, 28, 5)): box(x0, y0, x1, y1, ST2, 0, 3)
        for i in range(9): S(3 + rnd.random() * 24, 30.5 + rnd.random() * 2.4, -3, 1.0 + rnd.random(), ST)
        for (a, b) in (((9, 24), (11, 30)), ((20, 23), (18, 31))): tube(a, b, 0.3, 0.2, DARK, -1.2, caps=False)
        return
    box(1, 1, 29, 33, ST2, 0, 4); box(2.4, 2.4, 27.6, 31.6, M('#423e4c', 0.95), -0.6, 0.4)
    for i in range(22):   # Rahmenperlen
        a = i / 22 * math.tau; S(cx + math.cos(a) * 12.2, cy + math.sin(a) * 14, -0.9, 0.7, ST)
    for i in range(11):   # Schlangen
        a = math.pi * (0.96 + 1.08 * i / 10); x0, y0 = cx + math.cos(a) * 6.2, cy + 1 + math.sin(a) * 6.8
        px, py, d = x0, y0, a
        for j in range(7):
            d = a + math.sin(i * 1.9 + j * 0.9) * 0.7; px += math.cos(d) * 0.95; py += math.sin(d) * 0.95; S(px, py, -1.6 - j * 0.12, 1.25 - j * 0.08, ST if i % 2 else ST2)
        S(px, py, -2.8, 1.2, ST, 1.0, 1.0)
    S(cx, cy + 2, -1.2, 6.0, ST, 4.0, 8.0)
    for s in (-1, 1):
        S(cx + s * 2.5, cy + 0.4, -5.0, 1.5, DARK, 0.7, 1.1); S(cx + s * 2.5, cy + 0.4, -5.6, 0.95, EYE, 0.5, 0.75)
        tube((cx + s * 0.8, cy - 1.8), (cx + s * 4.4, cy - 2.6), 0.6, 0.5, ST2, -5.0)
    S(cx, cy + 3.0, -5.2, 0.9, ST, 1.0, 2.0)
    S(cx, cy + 6.4, -4.6, 2.2, DARK, 0.8, 1.2)
    for s in (-1, 1): add('k', cx + s * 1.2, cy + 6.6, -5.2, 0.4, 0.4, 0.8, M('#d8d4dc', 0.6), (math.pi, 0, 0))
    if k == 1: lamp(cx, cy, -10, 260, (1.0, 0.95, 0.4))

# ---------------- Turmglocke: Bronze mit Reliefband, Klöppel ----------------
def glocke():
    BR, BR2, BR3, IRON = M('#b07c34', 0.32, 0.92), M('#8a5c22', 0.38, 0.9), M('#e0b060', 0.24, 0.92), M('#3a3640', 0.5, 0.8)
    cx = 30
    prof = [(6.0, 8), (9.6, 10), (11.2, 14), (12.0, 20), (12.8, 28), (14.4, 36), (17.6, 43), (21.6, 47.5), (22.4, 49.5), (21.2, 50.6)]
    def bell(u, v):
        th = (u - 0.5) * math.tau; f = v * (len(prof) - 1); i = min(int(f), len(prof) - 2); k = f - i
        r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * k; y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * k
        return (cx + math.sin(th) * r, y, -math.cos(th) * r)
    grid(bell, 64, 45, BR)
    grid(lambda u, v: (cx + math.sin(u * math.tau) * 20.6 * v, 50.4, -math.cos(u * math.tau) * 20.6 * v), 40, 2, M('#1c120a', 0.9))
    for (r, y) in ((11.4, 13.4), (12.0, 16.0), (14.0, 35.0), (15.2, 37.6)):
        for i in range(34): a = math.pi * (i / 33) - math.pi / 2; S(cx + math.sin(a) * r, y, -math.cos(a) * r, 0.6, BR3)
    for i in range(7):   # Reliefband: kleine Monde und Sterne
        a = -1.2 + i * 0.4; x, d = cx + math.sin(a) * 12.9, -math.cos(a) * 13.3; S(x, 25.5, d, 1.3, BR3, 0.8, 1.9 if i % 2 else 1.3)
    tube((cx, 50), (cx, 54.4), 1.4, 1.6, IRON, -2); S(cx, 55.6, -2, 3.2, IRON)
    for s in (-1, 1):   # Krone
        for k in range(8): a = k / 7 * math.pi; S(cx + s * 2.4 + math.cos(a) * 2.6, 7.6 - math.sin(a) * 4.2, 0, 1.0, BR2)
    box(cx - 12, 0, cx + 12, 4.4, M('#4a3020', 0.7), -3.5, 3.5); box(cx - 12.4, 0.8, cx - 9.4, 4.0, IRON, -4, 4); box(cx + 9.4, 0.8, cx + 12.4, 4.0, IRON, -4, 4)

# ---------------- Kegelkugel: steinerner Totenkopf, rollt ----------------
def kugel(i):
    ST, ST2, DARK = M('#8a8478', 0.6), M('#68625a', 0.75), M('#1a1418', 0.95)
    cx, cy, r, a0 = 9, 9, 8.2, -i * math.pi / 2
    S(cx, cy, 0, r, ST)
    def at(x, y): return (cx + x * math.cos(a0) - y * math.sin(a0), cy + x * math.sin(a0) + y * math.cos(a0))
    for (x, y, s, ry) in ((-2.9, -0.8, 2.0, 2.3), (2.9, -0.8, 2.0, 2.3)): p = at(x, y); S(p[0], p[1], -7.0, s, DARK, 1.6, ry, (0, a0, 0))
    p = at(0, 2.4); S(p[0], p[1], -8.0, 0.8, DARK, 0.8, 1.2, (0, a0, 0))
    for k in range(5): p = at(-2.6 + k * 1.3, 5.0); S(p[0], p[1], -6.6, 0.55, M('#e8e2d0', 0.5), 0.8, 1.0, (0, a0, 0))
    for (x, y) in ((-1.0, -5.6), (1.4, -5.4), (0.2, -3.8)): p = at(x, y); S(p[0], p[1], -6.9, 0.75, DARK, 0.9, 0.75)   # Grifflöcher
    for (x, y, s) in ((-5.6, 3.0, 1.1), (5.4, 2.2, 1.3), (4.6, -5.0, 1.0)): p = at(x, y); S(p[0], p[1], -5.2, s, ST2, 1.2, s * 0.8)

# ---------------- Kegelknochen: ein Kegel mit Totenkopf, zwei rote Streifen, Knochenfüße (0/1 steht, 2 erschrocken, 3 fliegt) ----------------
def kegel(k):
    BONE, BONE2, RED, DARK, CAP = M('#b8ac8c', 0.6), M('#948868', 0.7), M('#b0141c', 0.5), M('#1a1216', 0.95), M('#2c5c34', 0.7)
    cx, dy = 11, (0.6 if k == 1 else 0.0)
    prof = [(3.4, 14.5), (2.9, 17.0), (3.2, 19.0), (5.4, 23.5), (6.6, 27.0), (6.2, 30.0), (4.6, 33.0), (3.6, 34.0)]
    def body(u, v):
        th = (u - 0.5) * math.tau; f = v * (len(prof) - 1); i = min(int(f), len(prof) - 2); t = f - i
        r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t; y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t
        return (cx + math.sin(th) * r, y + dy, -math.cos(th) * r)
    grid(body, 40, 28, BONE)
    for y, r in ((16.4, 3.35), (18.6, 3.5)):
        for i in range(24): a = math.pi * (i / 23) - math.pi / 2; S(cx + math.sin(a) * r, y + dy, -math.cos(a) * r, 0.75, RED)
    for s in (-1, 1): S(cx + s * 2.6, 34.8, -1.5, 2.1, BONE2, 2.4, 1.1)
    hy = 9.4 + dy
    S(cx, hy, 0, 5.4, BONE, 5.0, 5.6); S(cx, hy + 4.2, -1.2, 3.6, BONE, 3.4, 2.4)
    wide = 1.0 if k in (2, 3) else 0.0
    for s in (-1, 1):
        S(cx + s * 2.1, hy - 0.2, -4.3, 1.6 + wide * 0.3, DARK, 1.2, 1.7 + wide * 0.5); S(cx + s * 2.1 + (0.3 if k == 0 else -0.2), hy, -5.6, 0.5 + wide * 0.15, M('#ffd860', 0.3, 0, 3.0))
    S(cx, hy + 2.2, -5.0, 0.6, DARK, 0.6, 0.9)
    if k in (2, 3): S(cx, hy + 4.9, -4.2, 1.5, DARK, 0.8, 1.5)
    else:
        for i in range(5): S(cx - 2.0 + i, hy + 4.5, -4.5, 0.5, BONE2, 0.5, 0.8)
        tube((cx - 2.4, hy + 4.6), (cx + 2.4, hy + 4.6), 0.2, 0.2, DARK, -5.1, caps=False)
    def arm(s, el, ha): tube((cx + s * 5.0, 23 + dy), el, 0.7, 0.65, BONE2, -2); tube(el, ha, 0.65, 0.6, BONE2, -3); S(ha[0], ha[1], -3, 1.1, BONE)
    if k == 3: arm(-1, (cx - 8, 18), (cx - 9, 11)); arm(1, (cx + 8, 18), (cx + 9, 11))
    elif k == 2: arm(-1, (cx - 8.4, 21), (cx - 7.2, 14)); arm(1, (cx + 8.4, 21), (cx + 7.2, 14))
    else: arm(-1, (cx - 8.0, 26 + dy), (cx - 5.4, 29.6)); arm(1, (cx + 8.0, 26 + dy), (cx + 5.4, 29.6))
    # Vereinsmütze
    for i in range(14): a = i / 14 * math.tau; S(cx + math.cos(a) * 4.2, hy - 4.2, math.sin(a) * 4.0, 1.1, CAP)
    S(cx, hy - 5.2, 0, 4.2, CAP, 4.0, 2.0); S(cx + 2.4, hy - 4.2, -4.6, 2.4, M('#1c3c22', 0.7), 1.4, 0.5); S(cx - 0.4, hy - 4.8, -4.4, 0.8, M('#f0c040', 0.3, 0.8), 0.5, 0.8)

# ---------------- Dampfventil: Handrad an einem Messingrohr; Bodengitter, aus dem der Dampf schießt ----------------
def ventil(i):
    BRZ, BRZ2, RED, RED2, IRON = M('#c08a3c', 0.3, 0.9), M('#8a5c24', 0.4, 0.85), M('#c8281c', 0.4, 0.2), M('#7c140c', 0.5, 0.2), M('#4a4650', 0.45, 0.8)
    cx, cy = 15, 13
    tube((cx, 34.5), (cx, 14), 3.4, 3.4, BRZ, 4, caps=False); tube((cx, 33.8), (cx, 31.6), 5.4, 5.4, BRZ2, 4); tube((cx, 26), (cx, 24), 4.8, 4.8, BRZ2, 4)
    S(cx, 13, 3, 5.4, BRZ, 5.0, 5.4); tube((cx, cy), (cx, cy), 1.4, 1.4, IRON, -2)
    for k in range(8): a = k / 8 * math.tau; S(cx + math.cos(a) * 4.6, 32.6, 4 - 4.6 * abs(math.sin(a)) - 0.8, 0.6, IRON)
    for k in range(40): a = k / 40 * math.tau; S(cx + math.cos(a) * 10.0, cy + math.sin(a) * 10.0, -4.5, 1.5, RED if k % 10 else RED2, 1.4, 1.5)
    for k in range(5):
        a = i * math.tau / 20 + k * math.tau / 5; tube((cx, cy), (cx + math.cos(a) * 10, cy + math.sin(a) * 10), 1.1, 0.9, RED2, -4.4)
    S(cx, cy, -5.4, 2.6, RED, 1.6, 2.6); S(cx, cy, -7.0, 1.1, BRZ, 0.8, 1.1)
def gitter():
    IRON, IRON2, DARK = M('#5a5664', 0.4, 0.8), M('#85808e', 0.35, 0.8), M('#0c0a10', 0.95)
    box(0.5, 3.5, 27.5, 9.6, IRON, -3, 3); box(2.4, 1.6, 25.6, 4.0, DARK, -2.5, 2.5)
    for k in range(7): box(2.8 + k * 3.4, 0.6, 4.6 + k * 3.4, 4.2, IRON2, -3, 3)
    for x in (2.2, 25.8): S(x, 7, -3.4, 0.9, IRON2)

# ---------------- Thronsaal: hohes Spitzbogenfenster (Scheiben frei), schwerer Vorhang davor; 2 = abgerissene Reste ----------------
def fenster():
    ST, ST2, LEAD = M('#5a4e5c', 0.85), M('#3c3442', 0.9), M('#2c2834', 0.6, 0.5)
    cx = 32
    def arch(t, r0): # t 0..1 vom linken Fuß über die Spitze zum rechten Fuß
        if t < 0.36: return (cx - r0, 118 - (118 - 44) * (t / 0.36))
        if t > 0.64: return (cx + r0, 118 - (118 - 44) * ((1 - t) / 0.36))
        k = (t - 0.36) / 0.28
        return (cx - r0 + 2 * r0 * k, 44 - (34 + (r0 - 17)) * (1 - abs(2 * k - 1) ** 1.7))
    for i in range(120):
        p = arch(i / 119, 19.5); S(p[0], p[1], 0, 2.6, ST if (i // 5) % 2 else ST2, 3.2, 2.6)
    for i in range(120):
        p = arch(i / 119, 17.0); S(p[0], p[1], -1, 0.9, ST)
    box(cx - 23, 117, cx + 23, 122, ST, -5, 4)
    for x in (cx - 6, cx + 6): tube((x, 117), (x, 22), 0.8, 0.8, LEAD)
    for y in (100, 82, 64, 46): tube((cx - 17, y), (cx + 17, y), 0.6, 0.6, LEAD)
    for i in range(24): a = i / 24 * math.tau; S(cx + math.cos(a) * 6.4, 31 + math.sin(a) * 6.4, -0.4, 0.8, LEAD)
def vorhang(torn):
    RED, RED2, GOLD, GOLD2, ROD = M('#640818', 0.8, 0, 0, 0.12, 0.12), M('#44050f', 0.85, 0, 0, 0.1, 0.1), M('#d8a848', 0.3, 0.9), M('#8c6420', 0.4, 0.85), M('#4a3420', 0.6)
    cx = 32
    tube((4, 7), (60, 7), 1.6, 1.6, GOLD2, -4)
    for x in (3.4, 60.6): S(x, 7, -4, 2.8, GOLD);
    def valance(u, v):
        x = 6 + 52 * u; h = 15 + 5.5 * abs(math.sin(u * math.pi * 4)); return (x, 5.4 + h * v, -7.2 - 1.6 * math.sin(u * math.pi * 16) * (0.3 + 0.7 * v))
    grid(valance, 96, 8, RED2)
    for k in range(53): u = k / 52; p = valance(u, 1.0); S(p[0], p[1], p[2] - 0.4, 0.8, GOLD)
    for k in range(5): u = k / 4; p = valance(u, 1.0); tube((p[0], p[1]), (p[0], p[1] + 4), 0.9, 1.4, GOLD, p[2] - 0.6)
    if not torn:
        for s in (-1, 1):
            def drape(u, v, s=s):
                x = cx + s * (0.2 + 25.2 * u * (1 - 0.05 * math.sin(v * math.pi)))
                return (x, 9 + 111 * v + 0.8 * math.sin(u * 20), -5.2 + 2.1 * math.sin(u * math.pi * 9 + s) + 0.8 * math.sin(v * 5 + u * 3))
            grid(drape, 90, 30, RED)
            for k in range(27): u = k / 26; p = drape(u, 0.985); S(p[0], p[1], p[2] - 0.8, 0.95, GOLD)
            for k in range(60): p = drape(0.02, k / 59); S(p[0], p[1], p[2] - 0.4, 0.55, GOLD2)
    else:
        rnd = random.Random(8)
        for s in (-1, 1):
            for k in range(6):
                x0 = cx + s * (5 + k * 4.1); L = 10 + rnd.random() * 22 + (16 if k > 3 else 0)
                def fetzen(u, v, x0=x0, L=L, k=k):
                    w = 2.3 * (1 - v ** 1.5); return (x0 + (u - 0.5) * 2 * w + 1.4 * math.sin(v * 4 + k), 9 + L * v, -5 + math.sin(u * 3 + k))
                grid(fetzen, 4, 14, RED if k % 2 else RED2)

JOBS = [('lat_0', 28, 56, lambda: laterne(False)), ('lat_1', 28, 56, lambda: laterne(True)),
        ('st_a', 48, 64, lambda: statue('a')), ('st_b', 48, 64, lambda: statue('b')), ('st_c', 48, 64, lambda: statue('c')),
        ('sp_0', 36, 58, lambda: spiegel(True)), ('sp_1', 36, 58, lambda: spiegel(False)),
        ('rl_0', 30, 34, lambda: relief(0)), ('rl_1', 30, 34, lambda: relief(1)), ('rl_2', 30, 34, lambda: relief(2)),
        ('gl_0', 60, 60, glocke)] + [('ku_%d' % i, 18, 18, (lambda i: lambda: kugel(i))(i)) for i in range(4)] + [('kk_%d' % i, 22, 36, (lambda i: lambda: kegel(i))(i)) for i in range(4)] + \
       [('ve_%d' % i, 30, 34, (lambda i: lambda: ventil(i))(i)) for i in range(4)] + [('gr_0', 28, 10, gitter), ('fe_0', 64, 124, fenster), ('vo_0', 64, 124, lambda: vorhang(False)), ('vo_1', 64, 124, lambda: vorhang(True))]
os.makedirs(CFG['out'], exist_ok=True)
for (name, w, h, fn) in JOBS:
    if ONLY and name not in ONLY: continue
    stage(w, h)
    bpy.data.worlds['NMWorld'].node_tree.nodes['Background'].inputs[0].default_value = (0.2, 0.2, 0.25, 1)
    fn(); shot(name)
print('ok')
