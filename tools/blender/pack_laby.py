# Traumlabyrinth: Wände/Böden aus laby_np.py (64×64, unverändert) und Figuren aus laby_bl.py zu img/laby3d.png packen; die Karte
# kommt als `const MAP = {...};` nach js/laby.js. Figuren werden doppelt so fein gespeichert wie ihre Spielgröße (in der Ich-Sicht
# kommen sie nah heran), auf ihren Inhalt zugeschnitten und unten mittig auf den Boden gestellt (die Hand: unten rechts).
# MAP-Eintrag: [x, y, w, h, s] – s = Pixel je Spielpixel (Wände 1, Figuren 2).
# python pack_laby.py <render-dir> <laby.js> <laby3d.png>
import sys, os, re, json
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src, js, png = sys.argv[1:4]
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
SPR = {'wandler': (40, 56), 'kissen': (40, 32), 'wecker': (36, 44), 'schaf': (36, 32), 'milch': (24, 24), 'gold': (20, 14), 'key': (16, 28),
       'splitter': (18, 28), 'bett': (64, 48), 'kerze': (20, 40), 'uhr': (28, 60), 'spiegel': (32, 56), 'hand': (96, 72)}
HD = 2
tex = sorted(f[2:-4] for f in os.listdir(src) if f.startswith('t_') and f.endswith('.png'))
spr = sorted(f[:-4] for f in os.listdir(src) if f.endswith('.png') and f[:-4].rstrip('0123456789') in SPR)
W = 512; MAP = {}; parts = []
x = y = 0
for n in tex:
    if x + 64 > W: x = 0; y += 64
    MAP[n] = [x, y, 64, 64, 1]; parts.append((n, Image.open(os.path.join(src, 't_' + n + '.png')).convert('RGBA'))); x += 64
y += 64; x = 0; row = 0
ims = {}
for n in spr:
    w, h = SPR[n.rstrip('0123456789')]; s = HD
    im = down(Image.open(os.path.join(src, n + '.png')), w * s, h * s, 100)
    if not n.startswith('hand'):
        im = grade(im); bb = im.getbbox()
        if bb:
            c = im.crop(bb); out = Image.new('RGBA', (w * s, h * s)); out.alpha_composite(c, ((w * s - c.width) // 2, h * s - c.height)); im = out
    ims[n] = im
for n in sorted(spr, key=lambda n: -ims[n].height):
    im = ims[n]
    if x + im.width > W: x = 0; y += row + 1; row = 0
    MAP[n] = [x, y, im.width, im.height, HD]; parts.append((n, im)); x += im.width + 1; row = max(row, im.height)
atlas = Image.new('RGBA', (W, y + row))
for n, im in parts: atlas.paste(im, tuple(MAP[n][:2]))
atlas.save(png, optimize=True)
if os.path.exists(js):
    s = open(js, encoding='utf-8', newline='').read()
    s2 = re.sub(r'const MAP = \{.*?\};', lambda m: 'const MAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
    open(js, 'w', encoding='utf-8', newline='').write(s2)
print(atlas.size, len(tex), len(spr), os.path.getsize(png))
