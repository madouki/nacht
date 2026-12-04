# Die Bilder aus traum_bl.py auf Spielgröße verkleinern, nachts etwas abdunkeln und zu img/traum3d.png packen; die Karte kommt nach js/traum.js.
# python pack_traum.py <render-dir> <traum.js> <traum3d.png>
import sys, os, re, json
from PIL import Image, ImageEnhance
here = os.path.dirname(os.path.abspath(__file__))
src, js, png = sys.argv[1:4]
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
SIZE = {'turm': (40, 48, 0.8), 'brunnen': (40, 48, 0.8), 'bild': (40, 48, 0.8), 'bau': (40, 48, 0.8), 'garten': (40, 48, 0.8), 'wach': (40, 48, 0.85), 'ks': (48, 56, 0.82), 'kd': (48, 56, 0.82),
        'statue': (56, 64, 0.8), 'feuer': (56, 36, 0.85), 'fl': (32, 44, 1.0)}
def dim(im, k):
    a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(k).convert('RGBA'); im.putalpha(a); return im
names = sorted((f[:-4] for f in os.listdir(src) if f.endswith('.png') and f[:-4].rstrip('0123456789') in SIZE), key=lambda n: -SIZE[n.rstrip('0123456789')][1])
W = 420; MAP = {}; x = y = row = 0
for n in names:
    w, h, k = SIZE[n.rstrip('0123456789')]
    if x + w > W: x = 0; y += row + 1; row = 0
    MAP[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
atlas = Image.new('RGBA', (W, y + row))
for n in names:
    w, h, k = SIZE[n.rstrip('0123456789')]
    im = down(Image.open(os.path.join(src, n + '.png')), w, h, 100)
    atlas.paste(dim(im if n.startswith('fl') else grade(im), k), tuple(MAP[n][:2]))
atlas.save(png, optimize=True)
if os.path.exists(js):
    s = open(js, encoding='utf-8', newline='').read()
    s2 = re.sub(r'const TMAP = \{.*?\};', lambda m: 'const TMAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
    open(js, 'w', encoding='utf-8', newline='').write(s2)
print(atlas.size, len(names), os.path.getsize(png))
