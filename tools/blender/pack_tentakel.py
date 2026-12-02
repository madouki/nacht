# Lila Tentakel aus tentakel_bl.py: 18 Bilder (gerendert 320×384 → 40×48; i/b/s = ruhig, Auge zu, spricht; je sechs Schwungphasen)
# nach img/tentakel3d.png (6 Spalten, 3 Zeilen), Karte in js/castle.js. Wie die anderen Blender-Figuren etwas abgedunkelt.
# python pack_tentakel.py <render-dir> <castle.js> <tentakel3d.png>
import sys, os, re, json
from PIL import Image, ImageEnhance
here = os.path.dirname(os.path.abspath(__file__))
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
src, js, png = sys.argv[1:4]
atlas = Image.new('RGBA', (6 * 41, 3 * 49)); MAP = {}
for row, pose in enumerate('ibs'):
    for k in range(6):
        im = grade(down(Image.open(os.path.join(src, 'tent_%s%d.png' % (pose, k))), 40, 48))
        a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(0.86).convert('RGBA'); im.putalpha(a)
        atlas.paste(im, (k * 41, row * 49)); MAP['%s%d' % (pose, k)] = [k * 41, row * 49, 40, 48]
atlas.save(png, optimize=True)
s = open(js, encoding='utf-8', newline='').read()
s, n = re.subn(r'const TENT_MAP = \{.*?\};', lambda m: 'const TENT_MAP = ' + json.dumps(MAP, separators=(',', ':')) + ';', s, count=1, flags=re.S)
open(js, 'w', encoding='utf-8', newline='').write(s)
print('gepackt', atlas.size, 'Karte', 'eingetragen' if n else 'FEHLT')
