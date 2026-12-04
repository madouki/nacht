# Dritte Kulissen-Lieferung für NACHTMAHR: Sternprojektor fürs Planetarium (zwei Sternkugeln voller Linsen an einer schrägen Achse,
# in der Mitte der Käfig mit den Planetenprojektoren, auf einer Säule mit Lagerscheibe und Steinsockel). Unter offenem Himmel –
# doppelt hält besser.
# Aufruf: python bl.py kulisse3_bl.py '{"dir": "<dieser Ordner>", "out": ".../r_kulisse3", "ss": 4}'
import bpy, bmesh, math, os
_src = open(os.path.join(CFG['dir'], 'kulisse_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def rohr():')], 'helpers3', 'exec'))
LENS = []   # Linsen in Spielpixeln (für das Funkeln im Spiel)

def projektor():   # Sternprojektor (112×128)
    BR, BRL, BRD, ST, ST2 = M('#b08238', 0.3, 0.9), M('#e4b866', 0.24, 0.9), M('#7c5620', 0.36, 0.9), M('#5a5a68', 0.85), M('#70707e', 0.82)
    IRON, RIM = M('#3e3e4e', 0.45, 0.55), M('#22222c', 0.45, 0.8)   # Hälse und Säule; Fassungen der Linsen (dunkel, damit die Lichtpunkte leuchten)
    STEEL = M('#56628c', 0.32, 0.4)   # blau angelaufener Stahl, nur halb metallisch: vor dem Nachthimmel sonst unsichtbar
    WARM, COLD = M('#ffd890', 0.2, 0, 1.8), M('#a8c8ff', 0.2, 0, 1.8)
    ax, ay, bx, by = 88.0, 28.0, 24.0, 80.0   # Achse: obere Sternkugel rechts, untere links
    L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L; nx, ny = -uy, ux
    def P(t): return (ax + (bx - ax) * t, ay + (by - ay) * t)
    R = 17.5
    # Sockel aus Stein, Messingplatte, Säule mit Fuß
    JOINT = M('#26242e', 0.95)
    box(24, 114, 88, 128, ST, -8.0, 8.0); box(30, 108, 82, 114, ST2, -9.0, 8.0); box(36, 103, 76, 108, BRD, -10.0, 7.0)
    box(23, 113, 89, 115, ST2, -8.8, 8.6)   # Deckplatte des Sockels
    box(24, 120.6, 88, 121.4, JOINT, -8.3, -7.9)   # Fugen der Quader
    for x, y0, y1 in ((40, 115, 120.6), (64, 115, 120.6), (32, 121.4, 128), (52, 121.4, 128), (74, 121.4, 128), (48, 108, 113), (66, 108, 113)):
        box(x - 0.4, y0, x + 0.4, y1, JOINT, -9.3 if y0 < 112 else -8.3, -7.9)
    for x in (40, 56, 72): S(x, 105.5, -10.4, 1.2, BRL)
    S(56, 102, -8.0, 9.0, BR, 9.0, 3.0)
    # Hälse zwischen Kugeln und Käfig, Käfig mit Flanschen
    tube(P(0.18), P(0.36), 4.0, 6.0, IRON, -2.0, caps=False); tube(P(0.64), P(0.82), 6.0, 4.0, IRON, -2.0, caps=False)
    tube(P(0.35), P(0.65), 8.5, 8.5, BRD, -2.0, caps=False)
    for t in (0.35, 0.5, 0.65): tube(P(t - 0.012), P(t + 0.012), 11.0, 11.0, BRL, -2.0, caps=False)
    for off, dep in ((12.5, -2.0), (-12.5, -2.0), (0.0, -13.5)):   # Planetenprojektoren rund um den Käfig
        a, b = P(0.38), P(0.62)
        tube((a[0] + nx * off, a[1] + ny * off), (b[0] + nx * off, b[1] + ny * off), 2.8, 2.8, BR, dep, caps=False)
        for t, mat in ((0.38, WARM), (0.62, COLD)):
            q = P(t); S(q[0] + nx * off - ux * 0.5, q[1] + ny * off - uy * 0.5, dep - 0.8, 1.6, RIM); S(q[0] + nx * off, q[1] + ny * off, dep - 2.2, 0.9, mat)
    # Sternkugeln: dunkler Stahl, Messingband quer zur Achse, Linsen auf der sichtbaren Seite
    for (cx, cy), sgn in (((ax, ay), 1), ((bx, by), -1)):
        S(cx, cy, 0.0, R, STEEL)
        for k in range(22):   # Band
            a = k / 22 * 2 * math.pi; S(cx + nx * math.cos(a) * R * 1.01, cy + ny * math.cos(a) * R * 1.01, -math.sin(a) * R * 1.01, 1.3, BRL)
        S(cx - ux * sgn * (R + 1.0), cy - uy * sgn * (R + 1.0), 0.0, 3.6, BR)   # Kappe am Ende
        n = 0
        for th in (0.3, 0.72, 1.12):
            m = 1 if th < 0.5 else (5 if th < 1.0 else 8)
            for j in range(m):
                ph = j / m * 2 * math.pi + th * 2.1 + (0.4 if sgn > 0 else 1.3)
                ox, oy, oz = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)
                px, py, d = cx + ox * R, cy + oy * R, -oz * R
                S(px, py, d - 0.4, 2.1, RIM); S(px, py, d - 2.6, 0.95, (WARM, COLD)[n % 2])   # Linse: leuchtender Punkt vorn auf der Fassung
                LENS.append((round(px, 1), round(py, 1))); n += 1
    # Säule mit Lagerscheibe vor dem Käfig
    tube((56, 100), (56, 62), 4.6, 3.6, IRON, -12.0, -14.0)
    for y in (92, 80, 70): tube((56, y - 1.2), (56, y + 1.2), 5.8, 5.8, BR, -12.0 - (100 - y) / 38 * 2, caps=False)
    S(56, 54.5, -16.0, 7.2, BRL, 7.2, 2.4); S(56, 54.5, -18.6, 2.6, BRD)
    for k in range(6): a = k / 6 * 2 * math.pi; S(56 + math.cos(a) * 5.0, 54.5 + math.sin(a) * 5.0, -18.2, 0.8, BRD)

os.makedirs(CFG['out'], exist_ok=True)
for name, fn, w, h in (('projektor', projektor, 112, 128),):
    if CFG.get('only') and name not in CFG['only']: continue
    stage(w, h); fn(); shot(name)
print('ok', LENS)
