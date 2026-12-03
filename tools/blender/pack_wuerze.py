# Die Bilder aus wuerze_bl.py auf Spielgröße verkleinern und zu img/wuerze3d.png packen; die Karte kommt nach js/wuerze.js.
# python pack_wuerze.py <render-dir> <wuerze.js> <wuerze3d.png>
import sys, os, re, json
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src, js, png = sys.argv[1:4]
sys.argv = ['x', 'none']
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
SZ = {'lat': (28, 56), 'st': (48, 64), 'sp': (36, 58), 'rl': (30, 34), 'gl': (60, 60), 'ku': (18, 18), 'kk': (22, 36), 've': (30, 34), 'gr': (28, 10), 'fe': (64, 124), 'vo': (64, 124)}
TINT = {'ku': 0.9, 'fe': 0.8, 'rl': 0.9}   # etwas dunkler, damit nichts aus dem Raum herausleuchtet
names = sorted(f[:-4] for f in os.listdir(src) if f.endswith('.png') and f.split('_')[0] in SZ)
# zwei Reihen: hohe Bilder oben, flache darunter
hi = [n for n in names if SZ[n.split('_')[0]][1] >= 100]; lo = [n for n in names if n not in hi]
W = 512; MAP = {}; x = y = row = 0
for n in hi + lo:
    w, h = SZ[n.split('_')[0]]
    if x + w > W: x = 0; y += row + 1; row = 0
    MAP[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
atlas = Image.new('RGBA', (W, y + row))
for n in names:
    x, y, w, h = MAP[n]
    im = grade(down(Image.open(os.path.join(src, n + '.png')), w, h, 100))
    k = TINT.get(n.split('_')[0])
    if k: r, g, b, a = im.split(); im = Image.merge('RGBA', (*[c.point(lambda v: int(v * k)) for c in (r, g, b)], a))
    atlas.paste(im, (x, y))
atlas.save(png, optimize=True)
if os.path.exists(js):
    s = open(js, encoding='utf-8', newline='').read()
    s2 = re.sub(r'const WMAP = \{.*?\};', lambda m: 'const WMAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
    open(js, 'w', encoding='utf-8', newline='').write(s2)
print('gepackt:', len(names), atlas.size, json.dumps(MAP, separators=(',', ':')))
