# Kesselrennen: Karts (16 Blickwinkel je Fahrer) und Streckenrand-Dinge aus kart_bl.py zu img/kart3d.png packen; die Karte kommt
# als `const MAP = {...};` nach js/kart.js. Alles doppelt so fein wie die Spielgröße (die eigenen Karts sind nah vor der Kamera).
# Karts: alle Bilder auf denselben Ausschnitt (Vereinigung aller Umrisse) – so steht jedes Kart in jedem Winkel gleich auf dem Boden.
# Dinge: auf den Inhalt zugeschnitten, unten mittig. MAP.anchor = Bodenpunkt der Karts im Ausschnitt. MAP-Eintrag: [x, y, w, h, s] – s = Pixel je Spielpixel.
# python pack_kart.py <render-dir> <kart.js> <kart3d.png>
import sys, os, re, json
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src, js, png = sys.argv[1:4]
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
HD = 2
SPR = {'tanne': (48, 80), 'baum': (56, 80), 'laterne': (20, 64), 'grab': (28, 30), 'palme': (56, 84), 'fels': (40, 28), 'kuerbis': (24, 20),
       'wunder': (24, 30), 'kohle': (14, 10), 'kugel': (14, 14), 'fass': (18, 22), 'fleder0': (28, 16), 'fleder1': (28, 16), 'fahne': (96, 56)}
files = [f[:-4] for f in os.listdir(src) if f.endswith('.png')]
karts = sorted((f for f in files if f.startswith('kart_')), key=lambda n: (n.rsplit('_', 1)[0], int(n.rsplit('_', 1)[1])))
ims = {n: grade(down(Image.open(os.path.join(src, n + '.png')), 48 * HD, 36 * HD, 100)) for n in karts}
bb = None
for im in ims.values():
    b = im.getbbox()
    if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
W = 1024; MAP = {}; parts = []; x = y = 0
kw, kh = bb[2] - bb[0], bb[3] - bb[1]
# Ankerpunkt: die Kartmitte am Boden liegt im Bildfeld 48×36 bei (24, 28) – Kamera 22° von oben auf (0, 0, 9), Maßstab 48/40
MAP['anchor'] = [24 * HD - bb[0], 28 * HD - bb[1], 0, 0, HD]
for n in karts:
    if x + kw > W: x = 0; y += kh + 1
    MAP[n] = [x, y, kw, kh, HD]; parts.append((n, ims[n].crop(bb))); x += kw + 1
y += kh + 1; x = 0; row = 0
dec = {}
for n in files:
    if n in SPR:
        w, h = SPR[n]; im = grade(down(Image.open(os.path.join(src, n + '.png')), w * HD, h * HD, 100)); b = im.getbbox()
        if b:
            c = im.crop(b); out = Image.new('RGBA', (c.width, c.height)); out.alpha_composite(c); im = out
        dec[n] = im
for n in sorted(dec, key=lambda n: -dec[n].height):
    im = dec[n]
    if x + im.width > W: x = 0; y += row + 1; row = 0
    MAP[n] = [x, y, im.width, im.height, HD]; parts.append((n, im)); x += im.width + 1; row = max(row, im.height)
atlas = Image.new('RGBA', (W, y + row))
for n, im in parts: atlas.paste(im, tuple(MAP[n][:2]))
atlas.save(png, optimize=True)
if os.path.exists(js):
    s = open(js, encoding='utf-8', newline='').read()
    s2 = re.sub(r'const MAP = \{.*?\};', lambda m: 'const MAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
    open(js, 'w', encoding='utf-8', newline='').write(s2)
print(atlas.size, len(karts), len(dec), (kw, kh), os.path.getsize(png))
