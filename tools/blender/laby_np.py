# Wände und Böden des Traumlabyrinths (js/laby.js) ohne Blender: Höhenfelder in numpy, beleuchtet wie ein Relief (Normalen aus
# dem Gefälle, Licht von oben links, Mulden dunkler). Je Traum (turm, brunnen, bild, bau, garten) 64×64-Kacheln:
#   w0 Wand, w1 Wand mit Schmuck, w2 Wand mit feinem Riss (Geheimgang), d Tür, k verschlossene Tür (Schlüsselschild), f Boden.
# Aufruf: python laby_np.py <ausgabe-ordner>   → t_<traum>_<art>.png, danach pack_laby.py
import sys, os, math
import numpy as np
from PIL import Image

N = 64
OUT = sys.argv[1] if len(sys.argv) > 1 else 'r_laby'
os.makedirs(OUT, exist_ok=True)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

def rng(seed): return np.random.default_rng(seed)
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def blur(a, r=1):
    out = a.copy()
    for _ in range(r):
        out = (out + np.roll(out, 1, 0) + np.roll(out, -1, 0) + np.roll(out, 1, 1) + np.roll(out, -1, 1)) / 5
    return out
def noise(seed, scale=8, oct=3):  # kachelbare Wertrauschen-Summe
    r = rng(seed); acc = np.zeros((N, N), np.float32); amp = 1.0; tot = 0
    for o in range(oct):
        g = max(1, N // scale); base = r.random((g, g)).astype(np.float32)
        img = np.array(Image.fromarray((base * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), np.float32) / 255
        # kachelbar machen: mit verschobenem Bild mischen
        img = (img + np.roll(img, N // 2, 0) + np.roll(img, N // 2, 1) + np.roll(np.roll(img, N // 2, 0), N // 2, 1)) / 4
        acc += img * amp; tot += amp; amp *= 0.5; scale = max(1, scale // 2)
    a = acc / tot; return (a - a.min()) / (a.max() - a.min() + 1e-6)

def shade(h, alb, rough=0.6, spec=0.0, emit=None, light=(-0.55, -0.65, 0.52), amb=0.42, ao=0.5):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    nx, ny, nz = -gx * 3.0, -gy * 3.0, np.ones_like(h); l = np.sqrt(nx * nx + ny * ny + nz * nz); nx, ny, nz = nx / l, ny / l, nz / l
    L = np.array(light, np.float32); L = L / np.linalg.norm(L)
    d = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    cav = np.clip(h - blur(h, 3), -1, 1)                                  # Mulden dunkler, Kanten heller
    k = amb + (1 - amb) * d + cav * ao
    col = alb * k[..., None]
    if spec:
        hx, hy, hz = L[0], L[1], L[2] + 1; hl = math.sqrt(hx * hx + hy * hy + hz * hz)
        s = np.clip((nx * hx + ny * hy + nz * hz) / hl, 0, 1) ** (8 + 60 * (1 - rough))
        col = col + (s * spec)[..., None]
    if emit is not None: col = np.maximum(col, emit)
    return np.clip(col, 0, 1)

def save(name, rgb):
    a = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a, 'RGB').convert('RGBA').save(os.path.join(OUT, 't_' + name + '.png'))

def bricks(rows, widths, mortar=1.5, seed=1, bevel=2.5, jitter=0.0):  # Höhenfeld und Stein-ID für versetzte Quader
    h = np.zeros((N, N), np.float32); sid = np.zeros((N, N), np.int32); r = rng(seed)
    rh = N / rows; k = 0
    for i in range(rows):
        y0 = i * rh; w = widths[i % len(widths)]; off = (i % 2) * w / 2 + (r.random() * jitter * w if jitter else 0)
        nb = int(math.ceil(N / w)) + 2
        for j in range(-1, nb):
            x0 = (j * w + off) % N - w if j < 0 else j * w + off
            for dx in (0, -N, N):
                X0 = x0 + dx
                m = (xx >= X0) & (xx < X0 + w) & (yy >= y0) & (yy < y0 + rh)
                if not m.any(): continue
                ex = np.minimum(np.minimum(xx - X0, X0 + w - 1 - xx), np.minimum(yy - y0, y0 + rh - 1 - yy))
                hv = np.clip((ex - mortar) / bevel, 0, 1)
                h = np.where(m, np.maximum(h, hv), h); sid = np.where(m & (hv > 0), k, sid)
            k += 1
    return h, sid

def tint_by(sid, base, var, seed):
    r = rng(seed); n = sid.max() + 1; t = r.random(n).astype(np.float32)
    return base[None, None, :] * (1 - var + 2 * var * t[sid][..., None])

def crack(h, seed, x0=20, y0=6, x1=44, y1=58):  # feiner, gezackter Riss (Geheimgang)
    r = rng(seed); h = h.copy(); pts = [(x0, y0)]
    for i in range(1, 9): t = i / 8; pts.append((x0 + (x1 - x0) * t + r.integers(-5, 6), y0 + (y1 - y0) * t))
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        for s in np.linspace(0, 1, 30):
            px, py = int(ax + (bx - ax) * s), int(ay + (by - ay) * s)
            if 0 <= px < N and 0 <= py < N: h[py, px] -= 0.55; h[py, min(N - 1, px + 1)] -= 0.25
    return h

def plank_door(wood, band, seed, arch=True, frame=None):
    r = rng(seed); h = np.zeros((N, N), np.float32); alb = np.zeros((N, N, 3), np.float32)
    pw = 64 / 5
    for i in range(5):
        m = (xx >= i * pw) & (xx < (i + 1) * pw); ex = np.minimum(xx - i * pw, (i + 1) * pw - 1 - xx)
        h = np.where(m, 0.55 + 0.25 * np.clip(ex / 2, 0, 1), h)
        alb = np.where(m[..., None], wood * (0.85 + 0.3 * r.random()), alb)
    grain = noise(seed + 3, 4, 3); h += (grain - 0.5) * 0.15
    alb *= (0.85 + 0.3 * np.sin(xx * 1.7 + grain * 9))[..., None] * 0.5 + 0.5
    for by in (12, 50):                                                       # Eisenbänder mit Nieten
        m = (yy >= by) & (yy < by + 5); h = np.where(m, 0.9, h); alb = np.where(m[..., None], band, alb)
        for nx in range(5, 64, 13):
            d = np.hypot(xx - nx, yy - (by + 2.5)); m2 = d < 1.8; h = np.where(m2, 1.0 + (1.8 - d) * 0.2, h)
    if frame is not None:                                                     # Steinrahmen mit Rundbogen
        cx, cy, rr = 31.5, 26, 27
        inside = ((yy >= cy) & (np.abs(xx - cx) < rr)) | (np.hypot(xx - cx, yy - cy) < rr)
        h = np.where(inside, h, 0.7 + noise(seed + 9, 8, 2) * 0.3); alb = np.where(inside[..., None], alb, frame)
        edge = np.abs(np.where(yy >= cy, np.abs(xx - cx) - rr, np.hypot(xx - cx, yy - cy) - rr)) < 1.6
        h = np.where(edge, h - 0.4, h)
    # Griff
    d = np.hypot(xx - 50, yy - 34); m = (d < 4.2) & (d > 2.4); h = np.where(m, 1.1, h); alb = np.where(m[..., None], band * 1.4, alb)
    return h, alb

def lock_plate(h, alb):  # goldenes Schlüsselschild mit Schlüsselloch und Kette quer
    h = h.copy(); alb = alb.copy(); gold = hexc('#e8b830')
    m = (np.abs(xx - 31.5) < 9) & (np.abs(yy - 34) < 12); h = np.where(m, 1.2 + 0.1 * np.clip(9 - np.abs(xx - 31.5), 0, 2), h); alb = np.where(m[..., None], gold, alb)
    kh = (np.hypot(xx - 31.5, yy - 31) < 2.6) | ((np.abs(xx - 31.5) < 1.3) & (yy > 31) & (yy < 39)); h = np.where(kh, 0.4, h); alb = np.where(kh[..., None], hexc('#1c1008'), alb)
    for i in range(-5, 6):                                                    # Kette diagonal
        cx, cy = 31.5 + i * 6.2, 34 + i * 3.2; d = np.hypot((xx - cx) / 1.3, yy - cy); m = (d < 3.2) & (d > 1.6)
        h = np.where(m, 1.3, h); alb = np.where(m[..., None], hexc('#9c9cb0'), alb)
    return h, alb

def theme(name, seed):
    r = rng(seed)
    if name == 'turm':  # blaue Quader der Türmerin, Fenster mit Sternen
        h, sid = bricks(4, [32, 22, 27, 21], 1.4, seed, 3.0); h += (noise(seed, 8, 3) - 0.5) * 0.25
        alb = tint_by(sid, hexc('#6c7cb0'), 0.16, seed) * (0.8 + 0.35 * noise(seed + 1, 16, 3))[..., None]
        save('turm_w0', shade(h, alb)); save('turm_w2', shade(crack(h, seed + 5), alb))
        # Spitzbogenfenster mit Nachthimmel (leuchtet)
        cx = 31.5; win = (np.abs(xx - cx) < 10) & (yy > 18) & (yy < 56); top = (yy <= 18) & (yy > 6) & (np.hypot(xx - cx + 10, yy - 18) < 20) & (np.hypot(xx - cx - 10, yy - 18) < 20)
        w = win | top; frame = (~w) & (blur(w.astype(np.float32), 2) > 0.05)
        h1 = np.where(w, 0.0, np.where(frame, h + 0.5, h)); alb1 = np.where(w[..., None], hexc('#1c2c6c') * (0.6 + 0.4 * (1 - yy / 64))[..., None], alb)
        st = (r.random((N, N)) > 0.985) & w; emit = np.zeros((N, N, 3), np.float32); emit[w] = hexc('#203070') * 0.9; emit[st] = hexc('#fcf8d0')
        mull = w & ((np.abs(xx - cx) < 0.8) | (np.abs(yy - 36) < 0.8)); emit[mull] = 0; h1 = np.where(mull, 0.6, h1); alb1 = np.where(mull[..., None], hexc('#2c2c38'), alb1)
        save('turm_w1', shade(h1, alb1, emit=emit))
        dh, da = plank_door(hexc('#6c4428'), hexc('#3c3c4c'), seed + 7, frame=hexc('#5c6c9c'))
        save('turm_d', shade(dh, da, spec=0.15)); kh, ka = lock_plate(dh, da); save('turm_k', shade(kh, ka, spec=0.35, rough=0.3))
        fh, fs = bricks(2, [32], 1.2, seed + 11, 2.0); fh += (noise(seed + 12, 8, 3) - 0.5) * 0.3
        save('turm_f', shade(fh, tint_by(fs, hexc('#3c4870'), 0.18, seed + 13) * (0.8 + 0.4 * noise(seed + 14, 16, 2))[..., None], amb=0.55))
    elif name == 'brunnen':  # nasse Rundsteine im Brunnenschacht, Steigeisen
        r2 = rng(seed); pts = r2.random((26, 2)) * N; d1 = np.full((N, N), 1e9, np.float32); d2 = d1.copy(); idx = np.zeros((N, N), np.int32)
        for i, (px, py) in enumerate(pts):
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    d = np.hypot(xx - px - ox, (yy - py - oy) * 1.15)
                    nd2 = np.where(d < d1, d1, np.minimum(d2, d)); idx = np.where(d < d1, i, idx); d1 = np.minimum(d1, d); d2 = nd2
        edge = d2 - d1; h = np.clip(edge / 4.5, 0, 1) ** 0.6 + (noise(seed, 8, 3) - 0.5) * 0.2
        alb = tint_by(idx, hexc('#4c8c98'), 0.22, seed) * (0.75 + 0.4 * noise(seed + 1, 8, 3))[..., None]
        moss = (noise(seed + 2, 8, 3) > 0.68) & (edge < 3); alb[moss] = hexc('#3c7c3c')
        wet = shade(h, alb, rough=0.15, spec=0.55)
        save('brunnen_w0', wet); save('brunnen_w2', shade(crack(h, seed + 5), alb, rough=0.15, spec=0.55))
        h1 = h.copy(); a1 = alb.copy()
        for ry in (14, 30, 46):                                               # Steigeisen
            m = (np.abs(yy - ry) < 1.6) & (np.abs(xx - 31.5) < 12); h1 = np.where(m, 1.4, h1); a1 = np.where(m[..., None], hexc('#8c5c3c'), a1)
            for sx in (19.5, 43.5): m = (np.abs(xx - sx) < 1.6) & (yy > ry - 1.5) & (yy < ry + 4); h1 = np.where(m, 1.2, h1); a1 = np.where(m[..., None], hexc('#6c4c34'), a1)
        drip = (np.abs(xx - 52) < 1.2) & (yy > 4); a1 = np.where(drip[..., None], a1 * 0.6 + hexc('#a8f0fc') * 0.4, a1)
        save('brunnen_w1', shade(h1, a1, rough=0.15, spec=0.6))
        dh, da = plank_door(hexc('#3c6c6c'), hexc('#5c6c6c'), seed + 7, frame=hexc('#4c8c98'))
        save('brunnen_d', shade(dh, da, spec=0.3, rough=0.2)); kh, ka = lock_plate(dh, da); save('brunnen_k', shade(kh, ka, spec=0.4, rough=0.25))
        fh = h * 0.8 + 0.1; puddle = noise(seed + 9, 16, 2) > 0.62
        fa = alb * 0.7; fa[puddle] = hexc('#5cb8d0') * 0.8; fh = np.where(puddle, 0.2, fh)
        save('brunnen_f', shade(fh, fa, rough=0.1, spec=0.7, amb=0.5))
    elif name == 'bild':  # Marmorgalerie mit Gemälde (halb fertig)
        vein = np.abs(np.sin(xx * 0.09 + yy * 0.05 + noise(seed, 8, 4) * 7)) ** 6
        alb = hexc('#c8bcd8')[None, None, :] * (0.85 + 0.15 * noise(seed + 1, 16, 3))[..., None] - (vein * 0.35)[..., None] * hexc('#8c7cac')[None, None, :]
        h = np.full((N, N), 0.5, np.float32) + (noise(seed + 2, 16, 2) - 0.5) * 0.05
        for py in (0, 63): pass
        rail = (yy > 40) & (yy < 45); h = np.where(rail, 0.85 + 0.1 * np.cos((yy - 42.5) * 0.9), h); alb = np.where(rail[..., None], hexc('#d8c890'), alb)  # Stuhlleiste
        low = yy >= 45; alb = np.where(low[..., None], alb * hexc('#a898c0') * 1.1, alb)
        pan = (np.abs(xx - 31.5) < 25) & (yy > 48) & (yy < 61); pe = pan & ~((np.abs(xx - 31.5) < 23) & (yy > 50) & (yy < 59)); h = np.where(pe, 0.75, h)
        save('bild_w0', shade(h, alb, rough=0.25, spec=0.35)); save('bild_w2', shade(crack(h, seed + 5, 22, 4, 40, 38), alb, rough=0.25, spec=0.35))
        h1 = h.copy(); a1 = alb.copy(); fr = (np.abs(xx - 31.5) < 21) & (yy > 4) & (yy < 37); inner = (np.abs(xx - 31.5) < 17) & (yy > 8) & (yy < 33)
        ring_ = fr & ~inner; h1 = np.where(ring_, 0.95 + 0.15 * np.sin((np.minimum(np.abs(np.abs(xx - 31.5) - 19), np.abs(np.minimum(np.abs(yy - 6), np.abs(yy - 35)))) * 1.2)), h1)
        a1 = np.where(ring_[..., None], hexc('#d8a830'), a1)
        # Bild: Nachtlandschaft, rechts nur Skizze (unfertig)
        sky = inner & (yy < 24); a1 = np.where(sky[..., None], hexc('#2c2c6c') + (1 - (yy - 8) / 16)[..., None] * hexc('#3c2c5c'), a1)
        hill = inner & (yy >= 24 - 3 * np.sin(xx * 0.2)); a1 = np.where(hill[..., None], hexc('#2c4c3c'), a1)
        moon = inner & (np.hypot(xx - 22, yy - 14) < 3.2); a1 = np.where(moon[..., None], hexc('#fcf0b0'), a1)
        sketch = inner & (xx > 36); a1 = np.where(sketch[..., None], hexc('#ece4d0'), a1)
        lines = sketch & ((np.abs((yy - 24 + 3 * np.sin(xx * 0.2))) < 0.6) | (np.abs(np.hypot(xx - 42, yy - 14) - 3) < 0.5)); a1 = np.where(lines[..., None], hexc('#6c6c7c'), a1)
        h1 = np.where(inner, 0.6, h1)
        save('bild_w1', shade(h1, a1, rough=0.3, spec=0.25))
        dh, da = plank_door(hexc('#5c2c4c'), hexc('#d8a830'), seed + 7, frame=hexc('#c8bcd8'))
        save('bild_d', shade(dh, da, spec=0.3, rough=0.3)); kh, ka = lock_plate(dh, da); save('bild_k', shade(kh, ka, spec=0.4, rough=0.25))
        chk = (((xx // 16) + (yy // 16)) % 2).astype(bool); fa = np.where(chk[..., None], hexc('#e4dcec'), hexc('#3c2c4c')) * (0.85 + 0.2 * noise(seed + 8, 16, 3))[..., None]
        fh = np.full((N, N), 0.5, np.float32); g = (np.minimum(xx % 16, 15 - xx % 16) < 0.6) | (np.minimum(yy % 16, 15 - yy % 16) < 0.6); fh = np.where(g, 0.35, fh)
        save('bild_f', shade(fh, fa, rough=0.15, spec=0.5, amb=0.55))
    elif name == 'bau':  # ewige Baustelle: Bretter, Streben, Bauplan
        h = np.zeros((N, N), np.float32); alb = np.zeros((N, N, 3), np.float32); bw = 64 / 6
        for i in range(6):
            m = (xx >= i * bw) & (xx < (i + 1) * bw); ex = np.minimum(xx - i * bw, (i + 1) * bw - 1 - xx)
            h = np.where(m, np.where(ex < 1, 0.15, 0.5 + 0.3 * np.clip(ex / 2, 0, 1)), h); alb = np.where(m[..., None], hexc('#b88848') * (0.8 + 0.35 * r.random()), alb)
        gr = noise(seed + 1, 8, 2); alb *= (0.86 + 0.14 * np.sin(xx * 1.6 + gr * 5))[..., None]; h += (gr - 0.5) * 0.05
        brace = np.abs((xx - yy * 0.9) - 4) < 4; h = np.where(brace, 1.0, h); alb = np.where(brace[..., None], hexc('#8c5c28'), alb)
        for i in range(6):
            for ny in (6, 58): d = np.hypot(xx - (i + 0.5) * bw, yy - ny); m = d < 1.3; h = np.where(m, 1.15, h); alb = np.where(m[..., None], hexc('#5c5c64'), alb)
        save('bau_w0', shade(h, alb)); save('bau_w2', shade(crack(h, seed + 5), alb))
        h1 = h.copy(); a1 = alb.copy(); bp = (np.abs(xx - 31.5) < 20) & (np.abs(yy - 30) < 15)
        a1 = np.where(bp[..., None], hexc('#2c5ca8'), a1); h1 = np.where(bp, 1.05, h1)
        ln = bp & ((np.abs((xx - 12) % 8) < 0.5) | (np.abs((yy - 16) % 8) < 0.5)); a1 = np.where(ln[..., None], hexc('#4c7cc8'), a1)
        draw = bp & ((np.abs(yy - 38) < 0.7) & (np.abs(xx - 31.5) < 14) | (np.abs(xx - 20) < 0.7) & (yy > 22) & (yy < 38) | (np.abs(xx - 43) < 0.7) & (yy > 22) & (yy < 38) | (np.abs(yy - 22 - np.abs(xx - 31.5) * 0.4 + 5) < 0.7) & (np.abs(xx - 31.5) < 12))
        a1 = np.where(draw[..., None], hexc('#ecf0fc'), a1)
        for px, py in ((13, 17), (50, 17), (13, 43), (50, 43)): d = np.hypot(xx - px, yy - py); m = d < 1.6; h1 = np.where(m, 1.3, h1); a1 = np.where(m[..., None], hexc('#d83c3c'), a1)
        save('bau_w1', shade(h1, a1))
        dh, da = plank_door(hexc('#a87838'), hexc('#5c5c64'), seed + 7)
        zb = (np.abs(yy - 12) < 3) | (np.abs(yy - 52) < 3) | (np.abs((xx - (64 - (yy - 12) * 64 / 40))) < 3.5) & (yy > 12) & (yy < 52)
        dh = np.where(zb, 0.95, dh); da = np.where(zb[..., None], hexc('#8c5c28'), da)
        save('bau_d', shade(dh, da)); kh, ka = lock_plate(dh, da); save('bau_k', shade(kh, ka, spec=0.35, rough=0.3))
        fh = np.zeros((N, N), np.float32); fa = np.zeros((N, N, 3), np.float32); ph = 64 / 4
        for i in range(4):
            m = (yy >= i * ph) & (yy < (i + 1) * ph); ex = np.minimum(yy - i * ph, (i + 1) * ph - 1 - yy); fh = np.where(m, np.where(ex < 1, 0.15, 0.5 + 0.3 * np.clip(ex / 2, 0, 1)), fh)
            fa = np.where(m[..., None], hexc('#9c6c38') * (0.75 + 0.3 * r.random()), fa)
        fa *= (0.86 + 0.14 * np.sin(yy * 1.6 + noise(seed + 2, 8, 2) * 5))[..., None]
        save('bau_f', shade(fh, fa, amb=0.55))
    elif name == 'garten':  # Hecke, Rosen, Gartentor, Wiese mit Trittsteinen
        h = np.zeros((N, N), np.float32); alb = np.zeros((N, N, 3), np.float32); r2 = rng(seed)
        leaves = []
        for i in range(520):
            px, py, rr = r2.random() * N, r2.random() * N, 2.0 + r2.random() * 2.4; leaves.append((px, py, rr))
        base = hexc('#2c6c34')
        for px, py, rr in leaves:
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    d = np.hypot((xx - px - ox) / 1.4, yy - py - oy); m = d < rr
                    if not m.any(): continue
                    hv = (1 - d / rr) * 0.6 + r2.random() * 0.5; upd = m & (hv > h); h = np.where(upd, hv, h)
                    alb = np.where(upd[..., None], base * (0.7 + 0.6 * r2.random()), alb)
        save('garten_w0', shade(h, alb, amb=0.35, ao=0.8)); save('garten_w2', shade(crack(h, seed + 5) - 0.0, alb * np.where((np.abs(xx - 32) < 3)[..., None], 0.6, 1.0), amb=0.35, ao=0.8))
        h1 = h.copy(); a1 = alb.copy()
        for px, py, c in ((14, 14, '#e84c6c'), (44, 10, '#fcfcf0'), (28, 30, '#e84c6c'), (52, 38, '#fca8c8'), (12, 46, '#fcfcf0'), (36, 52, '#e84c6c')):
            d = np.hypot(xx - px, yy - py); m = d < 4.2; sw = np.cos(np.arctan2(yy - py, xx - px) * 5 + d) * 0.15
            h1 = np.where(m, 1.2 - d * 0.06 + sw, h1); a1 = np.where(m[..., None], hexc(c) * (0.8 + 0.2 * np.cos(d * 1.8))[..., None], a1)
        save('garten_w1', shade(h1, a1, amb=0.38, ao=0.7))
        dh = np.zeros((N, N), np.float32); da = np.zeros((N, N, 3), np.float32) + hexc('#2c4c2c')   # grünes Holztor mit Latten und Bogen
        for i in range(7):
            m = np.abs(xx - (4.5 + i * 9.2)) < 3.2; dh = np.where(m, 0.8, dh); da = np.where(m[..., None], hexc('#3c7c4c') * (0.85 + 0.25 * r.random()), da)
        for by in (16, 46): m = np.abs(yy - by) < 2.6; dh = np.where(m, 1.0, dh); da = np.where(m[..., None], hexc('#2c6c3c'), da)
        arc = np.abs(np.hypot(xx - 31.5, yy - 30) - 30) < 2.4; dh = np.where(arc & (yy < 30), 1.05, dh); da = np.where((arc & (yy < 30))[..., None], hexc('#7c6c5c'), da)
        top = (yy < 30) & (np.hypot(xx - 31.5, yy - 30) > 31); dh = np.where(top, h * 0.9, dh); da = np.where(top[..., None], alb, da)
        save('garten_d', shade(dh, da)); kh, ka = lock_plate(dh, da); save('garten_k', shade(kh, ka, spec=0.35, rough=0.3))
        g = noise(seed + 3, 4, 4); fa = hexc('#3c6c2c')[None, None, :] * (0.6 + 0.6 * g)[..., None]; fh = g * 0.4
        st = (np.hypot(xx - 20, yy - 22) < 11) | (np.hypot(xx - 46, yy - 46) < 10); fh = np.where(st, 0.8 + noise(seed + 4, 8, 2) * 0.2, fh)
        fa = np.where(st[..., None], hexc('#8c8c84') * (0.85 + 0.25 * noise(seed + 5, 8, 2))[..., None], fa)
        save('garten_f', shade(fh, fa, amb=0.5))

for i, t in enumerate(['turm', 'brunnen', 'bild', 'bau', 'garten']): theme(t, 100 + i * 17)
print('ok', len([f for f in os.listdir(OUT) if f.startswith('t_')]))
