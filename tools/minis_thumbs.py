# Vorschaubilder der MINISPIELE-Liste (js/game.js MINIS): echte Spielszenen, je 160x90, untereinander in img/minis.png.
# Die Szenen nimmt der Test-Harness auf (mini_<id>.png, volle Leinwand 426x240, siehe test_minis.js im Testordner).
# Aufruf: python tools/minis_thumbs.py <ordner_mit_mini_pngs> img/minis.png kart laby pfad burg land bude
import sys
from PIL import Image, ImageEnhance

src, out, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
W, H = 160, 90
sheet = Image.new('RGB', (W, H * len(ids)), (16, 8, 24))
for i, k in enumerate(ids):
    im = Image.open(f'{src}/mini_{k}.png').convert('RGB')
    w, h = im.size
    cw = min(w, round(h * 16 / 9)); ch = round(cw * 9 / 16)  # mittig auf 16:9 zuschneiden
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    th = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.LANCZOS)
    th = ImageEnhance.Sharpness(th).enhance(1.25)  # nach dem Verkleinern etwas nachschärfen
    sheet.paste(th, (0, i * H))
sheet.save(out, optimize=True)
print(out, sheet.size)
