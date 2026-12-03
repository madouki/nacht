# Die Torhäuser aus torhaus_bl.py auf Spielgröße (je 56×84) verkleinern und zu img/torhaus3d.png packen.
# python pack_torhaus.py <render-dir> <torhaus3d.png>
import sys, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src, png = sys.argv[1:3]
sys.argv = ['x', 'none']
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
W, H = 56, 84
atlas = Image.new('RGBA', (W * 2 + 1, H))
for i, (n, k) in enumerate((('tor_eis', (0.66, 0.74, 0.84)), ('tor_sonne', (0.8, 0.74, 0.7)))):   # etwas zurücknehmen: das Tor soll neben dem Helden nicht blenden
    im = grade(down(Image.open(os.path.join(src, n + '.png')), W, H, 100))
    r, g, b, a = im.split(); im = Image.merge('RGBA', tuple(c.point(lambda v, f=f: int(v * f)) for c, f in zip((r, g, b), k)) + (a,))
    atlas.paste(im, (i * (W + 1), 0))
atlas.save(png, optimize=True); print('gepackt:', atlas.size)
