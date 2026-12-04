# Die Bilder aus kammertor_bl.py auf Spielgröße verkleinern und zu img/kammertor.png packen; die Karte kommt nach js/kammertor.js.
# python pack_kammertor.py <render-dir> <kammertor.js> <kammertor.png>
import sys, os, re, json
from PIL import Image, ImageEnhance
here = os.path.dirname(os.path.abspath(__file__))
src, js, png = sys.argv[1:4]
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
SIZE = {'torS': (52, 92, 0.82), 'torW': (52, 92, 0.82), 'medS': (22, 22, 1.0), 'medW': (22, 22, 1.0), 'ringtor': (48, 62, 0.9)}
def dim(im, k):
    a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(k).convert('RGBA'); im.putalpha(a); return im
names = sorted((f[:-4] for f in os.listdir(src) if f.endswith('.png') and f[:-4] in SIZE), key=lambda n: (-SIZE[n][1], n))
W = 156; MAP = {}; x = y = row = 0
for n in names:
    w, h, k = SIZE[n]
    if x + w > W: x = 0; y += row + 1; row = 0
    MAP[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
atlas = Image.new('RGBA', (W, y + row))
for n in names:
    w, h, k = SIZE[n]
    atlas.paste(dim(grade(down(Image.open(os.path.join(src, n + '.png')), w, h, 100)), k), tuple(MAP[n][:2]))
atlas.save(png, optimize=True)
if os.path.exists(js):
    s = open(js, encoding='utf-8', newline='').read()
    s2 = re.sub(r'const TMAP = \{.*?\};', lambda m: 'const TMAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
    open(js, 'w', encoding='utf-8', newline='').write(s2)
print(atlas.size, len(names), os.path.getsize(png))
