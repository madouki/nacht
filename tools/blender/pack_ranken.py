# Die Dornenranken aus ranken_bl.py auf Spielgröße (je 80×176) verkleinern und zu img/ranken3d.png packen (links zu, rechts offen).
# python pack_ranken.py <render-dir> <ranken3d.png>
import sys, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
src, png = sys.argv[1:3]
sys.argv = ['x', 'none']
ns = {}; exec(open(os.path.join(here, 'pack.py'), encoding='utf-8').read().split("if sys.argv[1] == 'preview'")[0], ns)
down, grade = ns['down'], ns['grade']
W, H = 80, 176
atlas = Image.new('RGBA', (W * 2 + 1, H))
for i, (n, k) in enumerate((('ranken_zu', (0.66, 0.6, 0.66)), ('ranken_auf', (0.76, 0.56, 0.6)))):   # dunkler und kühler: die Rosen sollen nicht leuchten wie Lampen
    im = grade(down(Image.open(os.path.join(src, n + '.png')), W, H, 150))
    r, g, b, a = im.split(); im = Image.merge('RGBA', tuple(c.point(lambda v, f=f: int(v * f)) for c, f in zip((r, g, b), k)) + (a,))
    atlas.paste(im, (i * (W + 1), 0))
atlas.save(png, optimize=True); print('gepackt:', atlas.size)
