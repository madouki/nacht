# Portier (Hotel Krat) aus portier_bl.py: fünf Posen (gerendert 320×384 → 40×48) nach img/portier3d.png, Karte in js/castle.js.
# Wie die anderen Blender-Figuren etwas abgedunkelt, sonst überstrahlt das Glühen im Hotel.
# python pack_portier.py <render-dir> <castle.js> <portier3d.png>
import sys, os, re, json
from PIL import Image, ImageEnhance
here = os.path.dirname(os.path.abspath(__file__))
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
src, js, png = sys.argv[1:4]
POSES = ['idle0', 'idle1', 'blink', 'gruss', 'sprich']; MAP = {}
atlas = Image.new('RGBA', (len(POSES) * 41, 48))
for i, p in enumerate(POSES):
    im = grade(down(Image.open(os.path.join(src, 'portier_' + p + '.png')), 40, 48))
    a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(0.85).convert('RGBA'); im.putalpha(a)
    atlas.paste(im, (i * 41, 0)); MAP[p] = [i * 41, 0, 40, 48]
atlas.save(png, optimize=True)
s = open(js, encoding='utf-8', newline='').read()
s = re.sub(r'const PORT_MAP = \{.*?\};', lambda m: 'const PORT_MAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
open(js, 'w', encoding='utf-8', newline='').write(s)
print('gepackt', atlas.size)
