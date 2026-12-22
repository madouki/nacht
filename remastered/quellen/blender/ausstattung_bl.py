# Ausstattung der Grossen Halle und die Riesenfledermaus. Gruppen: <name>__<teil>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hd_lib import *
OUT = sys.argv[-1] if sys.argv[-1].endswith('/') else './'
reset()
stone, gold, iron, wax, velvet, wood, skin, dark = mat('stone','a89c9c',.8), mat('gold','d8a040',.3,1), mat('iron','38343e',.42,1), mat('wax','efe2c0',.5), mat('velvet','7a0c1c',.75), mat('wood','4a2814',.5), mat('pale','b8aeb4',.6), mat('dark','161018',.6)
beard, fur, wing, claw, eye, red = mat('beard','8a868e',.8), mat('fur','2a1c2a',.9), mat('wing','4a1a30',.55), mat('claw','d8caa8',.4), mat('eye','ff5a18',.4,0,1), mat('mouth','5a0a14',.4)
# --- Saeule: Sockel, kannelierter Schaft, Blattkapitell (Hoehe 8)
c = 'column__'
for z, h, w in ((.15,.3,1.7), (.42,.24,1.46)): box(c+'b', (0,0,z), (w,w,h), stone, .04)
loft(c+'b', [(.54,.66,.66), (.6,.7,.7), (.68,.68,.68), (.73,.58,.58), (.8,.56,.56), (.86,.62,.62), (.93,.61,.61), (.98,.52,.52)], stone, 32)
loft(c+'s', [(.96,.49,.49), (1.1,.47,.47), (3.8,.455,.455), (6.5,.43,.43), (6.62,.43,.43)], stone, 80, False, shape=lambda a, k: 1 - .075*max(0, math.sin(a*20/2)**2)*(0 < k < 4), sub=0)
for z in (3.55, 6.6): loft(c+'r', [(z,.45,.45), (z+.03,.51,.51), (z+.1,.51,.51), (z+.13,.45,.45)], gold if z > 5 else stone, 32, False)
loft(c+'k', [(6.7,.42,.42), (7.0,.44,.44), (7.3,.56,.56), (7.5,.74,.74)], stone, 24, False)
for row, (z, r, n, l) in enumerate(((6.72,.45,8,.5), (6.95,.5,8,.55))):
    for i in range(n):
        a = 2*math.pi*(i + row*.5)/n; q = Vector((math.cos(a), math.sin(a), 0)); t = Vector((-q.y, q.x, 0)); v = []
        for k in range(6):
            u = k/5; w = .17*math.sin(math.pi*(.15 + .8*u))**.8; o = q*(r + .04 + .3*u**2.6) + Vector((0,0,z + l*math.sin(u*1.9)/math.sin(1.57)))
            v += [o + t*w, o + q*.045, o - t*w]
        obj(c+'k', v, [(3*k+j, 3*k+j+1, 3*k+j+4, 3*k+j+3) for k in range(5) for j in range(2)], stone, 1, .03, boxuv)
for z, w, h in ((7.58,1.6,.14), (7.72,1.74,.14), (7.9,1.6,.22)): box(c+'k', (0,0,z), (w,w,h), stone, .03)
# --- Spitzbogen zwischen zwei Saeulen (Spannweite 8, Fusspunkt z=0)
def pointed(hw, k, n=22): # halbe Weite, Ueberhoehung
    R = hw*(1 + k); cx = R - hw; a1 = math.acos(cx/R); L = [(-(cx) * -1 - R*math.cos(a1*i/n), R*math.sin(a1*i/n)) for i in range(n + 1)]
    return L + [(-x, z) for x, z in L[-2::-1]]
for hw, y, r, m in ((3.72,0,.3,stone), (3.46,-.12,.12,stone), (3.32,-.22,.05,gold), (3.98,-.1,.1,stone)): tube('arch__a', [(x, y, z) for x, z in pointed(hw, .15)], r, m, 10)
# --- Fensterrahmen: lichte Weite 2.2, Hoehe der geraden Seite 3.4, Spitzbogen
prof = lambda hw: [(-hw, 0), (-hw, 1.2), (-hw, 2.3)] + [(x, z + 3.4) for x, z in pointed(hw, .62)] + [(hw, 2.3), (hw, 1.2), (hw, 0)]
for hw, y, r, m in ((1.42,0,.2,stone), (1.22,-.05,.09,stone), (1.64,-.1,.08,stone), (1.12,.0,.035,iron)): tube('window__a', [(x, y, z) for x, z in prof(hw)], r, m, 10)
box('window__b', (0,-.12,-.1), (3.7,.62,.24), stone, .05); box('window__b', (0,-.06,-.32), (3.3,.42,.22), stone, .05)
for s in (1,-1): loft('window__b', [(-.95,.05,.05,s*1.3,-.05), (-.7,.14,.12,s*1.3,-.08), (-.42,.2,.2,s*1.3,-.1)], stone, 12)
# --- Vorhang: Stange, Kopfstueck, geraffte Bahnen
c = 'curtain__'
tube(c+'r', [(-2.7,-.42,5.95), (0,-.42,5.95), (2.7,-.42,5.95)], .055, gold, 12, 0)
for s in (1,-1):
    ball(c+'r', (s*2.78,-.42,5.95), (.13,.13,.13), gold, 12); v, f = [], []; nx, nz = 40, 16
    for k in range(nz):
        u = k/(nz-1); z = 5.9 - 6.2*u; tie = math.exp(-((u - .62)/.13)**2); w0 = 1.42 - .35*u; w = w0*(1 - .72*tie); xo = 2.55
        for i in range(nx): q = i/(nx-1); fo = math.sin(q*math.pi*11 + math.sin(u*3)*.6); v.append((s*(xo - q*w), -.36 - .085*fo*(1 - .45*tie) - .10*tie, z + .05*fo*(u > .95)))
        for i in range(nx-1):
            if k < nz-1: f.append((k*nx+i, k*nx+i+1, (k+1)*nx+i+1, (k+1)*nx+i))
    obj(c+'v', v, f, velvet, 1, .02)
    tube(c+'t', [(s*2.62,-.3,2.12), (s*2.35,-.56,2.02), (s*2.12,-.5,2.06), (s*2.06,-.3,2.14)], .05, gold, 8); loft(c+'t', [(1.55,.1,.1,s*2.3,-.6), (1.8,.07,.07,s*2.3,-.6), (1.85,.05,.05,s*2.3,-.6), (1.98,.075,.075,s*2.3,-.6)], gold, 12)
v = []; nx = 60
for k in range(5):
    for i in range(nx): q = i/(nx-1)*2 - 1; sw = abs(math.sin(q*math.pi*1.5)); v.append((q*2.62, -.5 - .05*math.sin(i*1.3)*(k/4) - .06*math.sin(k*.8), 6.02 - k/4*(.34 + .42*sw)))
obj(c+'p', v, [(k*nx+i, k*nx+i+1, (k+1)*nx+i+1, (k+1)*nx+i) for k in range(4) for i in range(nx-1)], velvet, 1, .02); tube(c+'p', [(p[0], p[1]-.015, p[2]) for p in v[4*nx:]], .03, gold, 6, 0)
# --- Kandelaber (Boden bis Flamme 1.72) mit drei Kerzen
c = 'candelabra__'
loft(c+'a', [(0,.27,.27), (.04,.27,.27), (.07,.2,.2), (.12,.08,.08), (.2,.045,.045), (.42,.035,.035), (.46,.07,.07), (.52,.07,.07), (.56,.032,.032), (.95,.028,.028), (1.0,.06,.06), (1.07,.06,.06), (1.1,.03,.03), (1.3,.026,.026)], gold, 18)
for i in range(3): a = i*2.094 + .5; tube(c+'a', [(.1*math.cos(a),.1*math.sin(a),.1), (.24*math.cos(a),.24*math.sin(a),.09), (.33*math.cos(a),.33*math.sin(a),.02)], .035, gold, 8)
for x, h in ((0,1.34), (-.3,1.2), (.3,1.2)):
    if x: tube(c+'a', [(0,0,1.02), (x*.5,0,.92), (x*.95,0,1.0), (x,0,h-.05)], .02, gold, 8)
    loft(c+'a', [(h-.05,.03,.03,x), (h,.095,.095,x), (h+.03,.105,.105,x), (h+.03,.05,.05,x)], gold, 14); loft(c+'w', [(h+.02,.042,.042,x), (h+.2,.04,.04,x), (h+.3,.043,.043,x), (h+.29,.02,.02,x)], wax, 12)
    tube(c+'w', [(x+.036,-.02,h+.29), (x+.044,-.026,h+.2), (x+.046,-.026,h+.1)], .012, wax, 6)
# --- Kronleuchter: Radius 1.1 (klein); der XXL-Leuchter wird im Spiel skaliert und bekommt eine Standplatte
c = 'chandelier__'
ring = lambda r, z, n=36: [(r*math.cos(2*math.pi*i/n), r*math.sin(2*math.pi*i/n), z) for i in range(n)]
for r, z, t in ((1.1,0,.045), (1.1,.1,.02), (.55,.42,.03)): tube(c+'a', ring(r,z), t, gold, 8, 1, True)
loft(c+'a', [(-.3,.02,.02), (-.24,.09,.09), (-.12,.13,.13), (0,.06,.06), (.3,.05,.05), (.42,.12,.12), (.55,.05,.05), (1.0,.035,.035), (1.1,.08,.08), (1.2,.03,.03)], gold, 14)
for i in range(8):
    a = 2*math.pi*i/8; q = (math.cos(a), math.sin(a)); tube(c+'a', [(q[0]*r, q[1]*r, z) for r, z in ((.05,.05), (.4,-.12), (.8,-.1), (1.1,0))], .025, gold, 8)
    tube(c+'a', [(q[0]*r, q[1]*r, z) for r, z in ((1.1,.05), (.85,.42), (.45,.8), (.04,1.12))], .012, iron, 6, 0)
    x, y = q[0]*1.1, q[1]*1.1; loft(c+'a', [(.04,.03,.03,x,y), (.1,.09,.09,x,y), (.13,.095,.095,x,y), (.13,.04,.04,x,y)], gold, 12); loft(c+'w', [(.12,.04,.04,x,y), (.38,.04,.04,x,y), (.37,.02,.02,x,y)], wax, 10)
    loft(c+'a', [(-.24,.004,.004,x,y), (-.18,.03,.03,x,y), (-.1,.012,.012,x,y), (-.03,.01,.01,x,y)], gold, 8)
# --- Gemaelde: GRAF OTTO I. (3.4 x 5), Bueste als Relief
c = 'portrait__'
box(c+'l', (0,.06,2.5), (3.2,.06,4.8), dark, .01)
for (x, z, w, h) in ((0,.12,3.6,.34), (0,4.9,3.6,.34), (-1.64,2.5,.34,5.0), (1.64,2.5,.34,5.0)):
    box(c+'f', (x,-.03,z), (w,.22,h), gold, .06); box(c+'f', (x*.9,-.1,2.5+(z-2.5)*.93), (max(.06,w*.88 if w>1 else .06),.1,max(.06,h*.9 if h>1 else .06)), gold, .02)
    for i in range(11 if w > 1 else 15): t = (i+.5)/(11 if w > 1 else 15) - .5; ball(c+'f', (x + (t*3.0 if w > 1 else 0), -.15, z + (0 if w > 1 else t*4.3)), (.06,.05,.06), gold, 8)
for x in (-1.64,1.64):
    for z in (.12,4.9): ball(c+'f', (x,-.12,z), (.26,.12,.26), gold, 14); [tube(c+'f', [(x,-.18,z), (x+.2*math.cos(a),-.2,z+.2*math.sin(a)), (x+.36*math.cos(a+.3),-.12,z+.36*math.sin(a+.3))], lambda t: .05*(1-t)+.012, gold, 6) for a in (0,1.57,3.14,4.71)]
# Bueste neu modelliert: Gesicht als Relief aus weichen Formen, Haar und Bart aus einzelnen Straehnen
import numpy as np
def relief(name, sdf, x0, x1, z0, z1, nx, nz, m, y0=-1.1, y1=.12):
    X, Z = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(z0, z1, nz)); Y = np.full_like(X, y0); hit = np.zeros(X.shape, bool)
    for _ in range(110): d = sdf(X, Y, Z); hit |= d < .0015; Y = np.where(hit, Y, Y + np.maximum(d, .0008) * .75)
    ok = hit & (Y < y1); idx = -np.ones(X.shape, int); idx[ok] = np.arange(ok.sum()); v = np.stack([X[ok], Y[ok], Z[ok]], 1).tolist(); f = []
    for j in range(nz - 1):
        for i in range(nx - 1):
            q = (idx[j, i], idx[j, i+1], idx[j+1, i+1], idx[j+1, i])
            if min(q) >= 0: f.append(tuple(int(k) for k in q))
    return obj(name, v, f, m, 0)
def ell(X, Y, Z, c, r): q = np.sqrt(((X-c[0])/r[0])**2 + ((Y-c[1])/r[1])**2 + ((Z-c[2])/r[2])**2); return (q - 1) * min(r)
def cap(X, Y, Z, a, b, r0, r1):
    a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((X-a[0])*d[0] + (Y-a[1])*d[1] + (Z-a[2])*d[2]) / d.dot(d), 0, 1); return np.sqrt((X-a[0]-t*d[0])**2 + (Y-a[1]-t*d[1])**2 + (Z-a[2]-t*d[2])**2) - (r0 + (r1-r0)*t)
def smin(a, b, k): h = np.clip(.5 + .5*(b-a)/k, 0, 1); return b*(1-h) + a*h - k*h*(1-h)
def ssub(a, b, k): return -smin(-a, b, k)
def kopf(X0, Y, Z):
    X = np.abs(X0); d = ell(X, Y, Z, (0,.02,3.14), (.455,.42,.60)); d = smin(d, ell(X, Y, Z, (0,-.05,2.72), (.31,.34,.34)), .16); d = smin(d, ell(X, Y, Z, (0,-.27,2.52), (.13,.12,.10)), .10)
    d = smin(d, ell(X, Y, Z, (.27,-.25,2.93), (.12,.10,.075)), .09); d = ssub(d, ell(X, Y, Z, (.33,-.37,2.71), (.075,.07,.15)), .12); d = ssub(d, ell(X, Y, Z, (.43,-.24,3.24), (.06,.12,.12)), .10)
    d = smin(d, cap(X, Y, Z, (.055,-.375,3.135), (.33,-.26,3.225), .058, .038), .045); d = ssub(d, ell(X, Y, Z, (.195,-.46,3.045), (.115,.115,.068)), .035)
    d = smin(d, ell(X, Y, Z, (.195,-.29,3.045), (.092,.092,.082)), .012)
    for k in range(6): # Lider
        t0, t1 = k/6, (k+1)/6; g = lambda t, s: (.195 + .098*np.cos(np.pi*(1-t)), -.345 - .045*np.sin(np.pi*t), 3.043 + s*np.sin(np.pi*t))
        d = smin(d, cap(X, Y, Z, g(t0,.040), g(t1,.040), .020, .020), .012); d = smin(d, cap(X, Y, Z, g(t0,-.038), g(t1,-.038), .013, .013), .012)
    d = smin(d, cap(X, Y, Z, (.12,-.37,2.955), (.27,-.32,2.965), .020, .012), .03) # Traenensack
    d = smin(d, cap(X, Y, Z, (0,-.385,3.15), (0,-.475,3.00), .040, .052), .035); d = smin(d, cap(X, Y, Z, (0,-.475,3.00), (0,-.545,2.865), .046, .056), .03); d = smin(d, ell(X, Y, Z, (.062,-.468,2.850), (.040,.055,.036)), .025); d = ssub(d, ell(X, Y, Z, (.034,-.505,2.808), (.020,.035,.018)), .012)
    d = ssub(d, cap(X, Y, Z, (.105,-.445,2.88), (.20,-.385,2.70), .016, .020), .035); d = ssub(d, cap(X, Y, Z, (0,-.42,2.78), (0,-.435,2.70), .012, .012), .02)
    d = smin(d, ell(X, Y, Z, (.035,-.375,2.668), (.095,.058,.024)), .022); d = smin(d, ell(X, Y, Z, (0,-.37,2.617), (.088,.060,.030)), .022); d = ssub(d, cap(X, Y, Z, (0,-.440,2.645), (.13,-.375,2.632), .008, .006), .010)
    d = ssub(d, cap(X, Y, Z, (.022,-.415,3.20), (.028,-.40,3.13), .009, .006), .014) # Zornesfalte
    d = ssub(d, cap(X, Y, Z, (.30,-.30,3.03), (.40,-.18,3.01), .008, .004), .015)
    fz = np.exp(-((Z-3.36)/.10)**2) * np.exp(-(X/.27)**4); d = d + .0065 * fz * np.sin((Z + .10*X**2) * 105)
    return smin(d, ell(X, Y, Z, (0,.02,2.32), (.25,.24,.42)), .08)
relief(c+'h', kopf, -.50, .50, 2.12, 3.74, 104, 158, mat('haut','b9a49c',.52))
for s in (1,-1): ball(c+'e', (s*.195,-.376,3.045), (.040,.016,.040), eye, 14); ball(c+'h', (s*.195,-.383,3.045), (.014,.014,.022), dark, 10); ball(c+'h', (s*.195,-.366,3.045), (.062,.016,.052), mat('augweiss','8a5a50',.25), 14)
haar, haar2, haar3 = mat('haar','8f8a92',.42), mat('haar2','c2bcc0',.4), mat('haar3','5e5862',.5); H3 = (haar, haar2, haar, haar3); rr = random.Random(1691)
def straehne(P, r, m, n=6): tube(c+'h', P, lambda t: r*(.55 + .9*math.sin(math.pi*min(1, t*1.15 + .12)))*(1 - t**5*.85), m, n, 0)
def kurve(P, n):
    from mathutils import Vector as V3; Q = [V3(p) for p in P]; out = []
    for i in range(n):
        t = i/(n-1)*(len(Q)-1); k = min(int(t), len(Q)-2); u = t-k; a, b, d, e = Q[max(0,k-1)], Q[k], Q[k+1], Q[min(len(Q)-1,k+2)]; out.append(.5*((2*b) + (d-a)*u + (2*a-5*b+4*d-e)*u*u + (3*b-a-3*d+e)*u**3))
    return out
for s in (1,-1):
    for i in range(34): # wallendes Haar bis auf die Schultern
        q = i/33; dep = rr.random(); x0 = .22 + .25*q; w = rr.uniform(-1,1); y = -.30 + .30*q - .05*dep; ph = rr.random()*6; am = .028 + .03*q
        P = [(s*x0, y+.03, 3.60 - .10*q), (s*(.44+.05*q+.02*w), y-.02, 3.32), (s*(.51+.08*q+.02*w), y-.04, 2.98), (s*(.50+.15*q+.03*w), y-.06, 2.62), (s*(.52+.24*q+.04*w), y-.10, 2.28), (s*(.56+.34*q+.05*w), y-.16, 1.96+.10*dep), (s*(.50+.40*q+.09*w), y-.20, 1.74+.16*dep)]
        K = kurve(P, 20); K = [(p[0] + s*am*math.sin(j*.75+ph)*min(1,j/5), p[1] + .6*am*math.cos(j*.75+ph)*min(1,j/5), p[2]) for j, p in enumerate(K)]; straehne(K, .024 + .012*rr.random(), H3[(i*7+rr.randrange(3))%4])
    for i in range(34): # Bart
        q = i/33; x0 = .012 + .315*q; z0 = 2.565 + .30*q**1.7 - .02*rr.random(); y0 = -.40 + .16*q; tip = (s*(.02 + .17*q + .03*rr.random()), -.50 + .06*q, 1.86 + .42*q**1.3 + .08*rr.random()); ph = rr.random()*6
        K = kurve([(s*x0, y0+.05, z0+.02), (s*(x0*1.02), y0-.05, z0-.10), (s*(x0*.90+.01), y0-.10, (z0+tip[2])/2), tip], 14); K = [(p[0] + .013*math.sin(j*.9+ph)*min(1,j/4), p[1], p[2]) for j, p in enumerate(K)]; straehne(K, .023 + .010*rr.random(), H3[(i*5+rr.randrange(4))%4])
    for i in range(13): # Schnurrbart, an den Enden aufgezwirbelt
        q = i/12; o = (q-.5); K = kurve([(s*(.012+.02*q), -.455+.02*q, 2.735-.045*q), (s*(.12+.01*o), -.462, 2.700-.050*q), (s*(.24+.02*o), -.410, 2.610+.02*o), (s*(.35+.02*o), -.345, 2.565+.045*o), (s*(.43-.02*abs(o)), -.30, 2.62+.05*o)], 14); straehne(K, .015, H3[i%4])
    for i in range(15): # buschige Brauen
        q = i/14; x0 = .045 + .27*q; z0 = 3.140 + .085*q; straehne(kurve([(s*x0, -.435+.12*q**1.4, z0), (s*(x0+.05), -.460+.13*q**1.2, z0+.030+.012*rr.random()), (s*(x0+.115), -.415+.15*q, z0+.040-.02*rr.random())], 6), .0115, H3[(i+1)%4], 5)
# Mantel mit schweren Falten, Hermelinkragen mit Schwaenzchen
def falten(a, k): return 1 + .030*math.sin(a*17 + 1.3*math.sin(a*3)) + .018*math.sin(a*31 + k*.5)
def stoff(p, R, m, n, shape): loft(c+p, [(z, rx, ry*.55, x, -.02+y) for z, rx, ry, x, y in R], m, n, shape=shape, sub=0)
def fein(R, n): return [tuple(p) for p in [tuple(np.interp(i/(n-1)*(len(R)-1), range(len(R)), [r[k] for r in R]) for k in range(5)) for i in range(n)]]
stoff('b', fein([(.3,1.36,.34,0,0), (.8,1.34,.46,0,0), (1.3,1.26,.55,0,0), (1.62,1.10,.54,0,0), (1.86,.80,.46,0,0), (2.05,.42,.36,0,0)], 20), velvet, 150, falten)
herm = mat('hermelin','d9d1c8',.95); stoff('b', fein([(1.28,1.17,.68,0,-.03), (1.40,1.22,.76,0,-.05), (1.62,1.13,.77,0,-.06), (1.84,.88,.71,0,-.06), (2.02,.60,.60,0,-.05), (2.13,.40,.48,0,-.03)], 16), herm, 170, lambda a, k: 1 + .012*math.sin(a*61 + k*2.1) + .010*math.sin(a*37 - k*1.7))
for k, (z, rx, ry) in enumerate(((1.46,1.20,.77), (1.66,1.09,.76), (1.85,.86,.70))):
    for i in range(11 - k*2): a = -math.pi/2 + (i - (10-k*2)/2 + (k%2)*.5)*.235; X = rx*math.cos(a); Yy = -.075 + ry*.55*math.sin(a); tube(c+'b', [(X, Yy-.012, z), (X*1.01, Yy-.030, z-.05), (X*1.015, Yy-.022, z-.115)], lambda t: .017*(1-t*.75), dark, 6, 0)
for s in (1,-1): tube(c+'c', kurve([(s*.05,-.42,2.02), (s*.075,-.45,1.5), (s*.06,-.36,.9), (s*.09,-.28,.36)], 14), .022, gold, 8, 0)
# Amtskette aus Gliedern, Anhaenger mit Fledermaus
KP = kurve([(-.98,-.30,1.78), (-.62,-.46,1.42), (0,-.52,1.20), (.62,-.46,1.42), (.98,-.30,1.78)], 24)
for i, p in enumerate(KP):
    r = .046 if i%2 else .034; tube(c+'c', [(p[0]+r*1.25*math.cos(a), p[1]-.012, p[2]+r*math.sin(a)) for a in [q*math.pi/5 for q in range(10)]], .012, gold, 5, 0, closed=True)
    if i%2: ball(c+'c', (p[0],p[1]-.012,p[2]), (.020,.018,.020), red, 8, 0)
ball(c+'c', (0,-.535,1.03), (.165,.045,.19), gold, 20); ball(c+'c', (0,-.570,1.03), (.125,.028,.15), red, 18)
for s in (1,-1): obj(c+'c', [(0,-.606,1.05),(s*.03,-.606,1.085),(s*.06,-.60,1.065),(s*.105,-.594,1.085),(s*.10,-.594,1.02),(s*.075,-.60,1.035),(s*.055,-.602,1.0),(s*.03,-.606,1.02),(0,-.606,.97)], [(0,7,8),(0,1,7),(1,2,7),(2,6,7),(2,5,6),(2,3,5),(3,4,5)], gold, 0, .010)
for i in range(16): a = i*math.pi/8; ball(c+'c', (.175*math.cos(a),-.545,1.03+.20*math.sin(a)), (.017,.017,.017), herm, 6, 0)
# Krone: Reif mit Perlen und Steinen, Lilien und Kreuze, Buegel, Samthaube
stoff('b', [(3.56,.47,.74,0,-.03), (3.74,.49,.76,0,-.03), (3.90,.40,.62,0,-.03), (3.98,.20,.32,0,-.03)], velvet, 40, lambda a, k: 1 + .05*math.sin(a*12)*(k > 0))
for z, w in ((3.46,.022), (3.62,.022)): tube(c+'c', [(.53*math.cos(a), -.05+.41*math.sin(a), z-.02) for a in [i*math.pi/28 for i in range(56)]], w, gold, 6, 0, closed=True)
loft(c+'c', [(3.42,.515,.395,0,-.05), (3.60,.535,.41,0,-.05)], gold, 56, cap=False, solid=.02, sub=0)
for i in range(23): a = math.pi*(1 + i/22); X, Yy = .57*math.cos(a), -.05+.437*math.sin(a); (ball(c+'c', (X,Yy,3.54), (.036,.024,.044), red if i != 10 else eye, 10, 0) if i%2 == 0 else [ball(c+'c', (X,Yy,3.54+q), (.014,.014,.014), herm, 6, 0) for q in (-.035,0,.035)])
for i in range(9):
    a = math.pi*(1 + (i+.5)/9); X, Yy = .558*math.cos(a), -.05+.425*math.sin(a); tx, ty = -math.sin(a), math.cos(a)*.76; g = i%2 == 0; h = .30 if g else .20
    tube(c+'c', [(X,Yy,3.62), (X*1.01,Yy*1.01,3.62+h*.55), (X*1.03,Yy*1.02,3.62+h)], lambda t: .030*(1-t)+.008, gold, 7, 0); ball(c+'c', (X*1.03,Yy*1.02,3.63+h), (.020,.020,.020), herm, 7, 0)
    for s in (1,-1): tube(c+'c', [(X,Yy,3.65), (X+s*tx*.055,Yy+s*ty*.055,3.62+h*.42), (X+s*tx*.092,Yy+s*ty*.092,3.62+h*.58), (X+s*tx*.082,Yy+s*ty*.082,3.62+h*.36)], lambda t: .022*(1-t)+.008, gold, 6, 0)
# Schwerer Vorhang als Hintergrund, Kordel und Quaste
obj(c+'l', [(-1.52 + 3.04*i/90, -.005 - .035*(.5+.5*math.sin(i*.62 + 1.6*math.sin(i*.11))) , .28 + 4.5*j/6) for j in range(7) for i in range(91)], [(j*91+i, j*91+i+1, (j+1)*91+i+1, (j+1)*91+i) for j in range(6) for i in range(90)], mat('vorhang','1d3440',.8), 0)
for k in range(5): z = 4.62 - k*.16; tube(c+'l', kurve([(-1.5,-.05,z-.05), (-.8,-.10,z-.36-.05*k), (.2,-.13,z-.52-.03*k), (1.0,-.10,z-.30), (1.5,-.05,z+.05)], 22), .060 - .006*k, mat('vorhang','1d3440',.8), 7, 0)
tube(c+'c', kurve([(-1.45,-.14,4.30), (-1.32,-.16,3.6), (-1.36,-.16,3.0)], 10), .018, gold, 6, 0); ball(c+'c', (-1.36,-.17,2.96), (.055,.05,.06), gold, 10, 0)
for i in range(9): a = i*.7; tube(c+'c', [(-1.36+.03*math.cos(a),-.17+.03*math.sin(a),2.93), (-1.36+.055*math.cos(a),-.17+.05*math.sin(a),2.66)], .011, gold, 5, 0)
box(c+'f', (0,-.2,.14), (1.5,.08,.24), gold, .03)
# --- Engelsstatue (Speicherpunkt)
c = 'statue__'
for z, h, w in ((.12,.24,1.3), (.33,.18,1.1), (.62,.4,.92), (.87,.12,1.06)): box(c+'p', (0,0,z), (w,w,h), stone, .03)
loft(c+'b', [(.92,.36,.32), (1.1,.31,.28), (1.5,.24,.22), (1.8,.18,.17), (1.98,.2,.15), (2.15,.21,.15), (2.27,.14,.1), (2.33,.06,.06), (2.4,.06,.06)], stone, 32, shape=lambda a, k: 1 + .07*max(0, 1 - k/4)*math.sin(a*11 + k*.5))
loft(c+'b', [(2.37,.05,.05,0,-.02), (2.43,.085,.095,0,-.02), (2.52,.1,.115,0,-.01), (2.62,.09,.1), (2.67,.04,.04)], stone, 16); loft(c+'b', [(2.36,.08,.06,0,.05), (2.5,.12,.1,0,.04), (2.64,.11,.1,0,.02), (2.7,.05,.05,0,.01)], stone, 16, shape=lambda a, k: 1 + .05*math.sin(a*9))
for s in (1,-1):
    tube(c+'b', [(s*.19,0,2.2), (s*.29,-.05,1.98), (s*.2,-.24,1.92), (s*.03,-.3,2.08)], lambda t: .065 - t*.03, stone, 10)
    for i in range(9):
        a = 1.15 - i*.23; L = 1.25 - abs(i - 2.5)*.1; o = Vector((s*(.1 + i*.012), .14 + i*.012, 2.12 - i*.045)); d = Vector((s*math.cos(a), .12, math.sin(a))); u = Vector((-d.z*s, 0, abs(d.x))); v = []
        for k in range(6): t = k/5; w = .09*math.sin(math.pi*(.12 + .86*t))**.6; p = o + d*L*t; v += [p + u*w, p + Vector((0,-.03,0)), p - u*w]
        obj(c+'w', v, [(3*k+j, 3*k+j+1, 3*k+j+4, 3*k+j+3) for k in range(5) for j in range(2)], stone, 1, .03, boxuv)
tube(c+'h', [(x*.17, y*.17+.02, 2.8) for x, y, z in ring(1,0,24)], .014, gold, 6, 1, True)
# --- Balustrade (1 Einheit breit) und Treppe (4 x 4, steigt nach +x)
for x in (-.25,.25): loft('balus__a', [(0,.09,.09,x), (.06,.09,.09,x), (.1,.05,.05,x), (.24,.1,.1,x), (.36,.085,.085,x), (.55,.045,.045,x), (.62,.075,.075,x), (.68,.08,.08,x)], stone, 12)
box('balus__a', (0,0,.75), (1.0,.24,.13), stone, .03); box('balus__a', (0,0,-.02), (1.0,.26,.08), stone, .02)
N = 12
for i in range(N):
    x, z = (i+.5)/N*4, (i+1)/N*4; box('stairs__a', (x + .02,0,z - .06), (4/N + .1,2.3,.12), stone, .02); box('stairs__a', (x,0,z - .28), (4/N,2.1,.4), stone, .0)
for y in (-1.12,1.12):
    obj('stairs__b', [(-.1,y-.07,-.42), (4.1,y-.07,3.5), (4.1,y-.07,4.02), (-.1,y-.07,.12), (-.1,y+.07,-.42), (4.1,y+.07,3.5), (4.1,y+.07,4.02), (-.1,y+.07,.12)], [(0,1,2,3), (7,6,5,4), (0,4,5,1), (3,2,6,7), (1,5,6,2), (0,3,7,4)], stone, 0, uv=boxuv, flat=True, bevel=.03)
for i in range(9): x = .25 + i*.44; loft('stairs__c', [(x + z, r, r, x, 1.12) for z, r in ((.0,.07), (.1,.04), (.25,.075), (.4,.04), (.62,.06), (.7,.07))], stone, 10)
tube('stairs__c', [(-.05,1.12,.74), (2,1.12,2.76), (4.05,1.12,4.78)], .09, stone, 10, 0)
# --- Riesenfledermaus (blickt nach -y, Spannweite ~8)
c = 'bat__body_'
shag = lambda a, k: 1 + .05*math.sin(a*13 + k*2.1)
loft(c, [(-1.0,.12,.12,0,.05), (-.8,.3,.28,0,.03), (-.45,.44,.4), (0,.52,.46), (.35,.5,.44), (.6,.36,.34,0,-.05), (.75,.26,.26,0,-.1)], fur, 28, shape=shag)
loft(c, [(-.55,.25,.1,0,-.32), (-.1,.34,.14,0,-.36), (.3,.3,.12,0,-.36)], mat('belly','4a3040',.9), 20, shape=shag)
c = 'bat__head_'
loft(c, [(.62,.2,.22,0,-.25), (.75,.34,.36,0,-.24), (.95,.42,.42,0,-.2), (1.15,.38,.38,0,-.16), (1.3,.2,.22,0,-.12)], fur, 24, shape=shag)
loft(c, [(.68,.17,.16,0,-.52), (.76,.25,.24,0,-.58), (.88,.23,.25,0,-.58), (.98,.13,.16,0,-.5)], mat('belly','4a3040',.9), 16); loft(c, [(.86,.05,.05,0,-.82), (.92,.12,.07,0,-.8), (.99,.05,.07,0,-.72), (1.04,.02,.03,0,-.66)], dark, 10); ball(c, (0,-.6,.7), (.16,.1,.09), red, 12)
for s in (1,-1):
    ball(c, (s*.17,-.545,1.02), (.062,.04,.036), eye, 12); tube(c, [(s*.03,-.62,1.035), (s*.17,-.62,1.085), (s*.34,-.47,1.17)], .058, fur, 8)
    loft(c, [(.76,.028,.028,s*.09,-.74), (.66,.02,.02,s*.09,-.76), (.48,.002,.002,s*.085,-.75)], claw, 8); loft(c, [(.62,.018,.018,s*.05,-.66), (.71,.002,.002,s*.05,-.67)], claw, 8, sub=0)
    v = []
    for k in range(6): t = k/5; w = .25*math.sin(math.pi*(.25 + .73*t))**.7; o = Vector((s*(.27 + .42*t), -.12 + .05*t, 1.08 + .52*t)); v += [o + Vector((-w*.8,-.05,0)), o + Vector((0,.07,0)), o + Vector((w*.8,-.05,0))]
    obj(c, v, [(3*k+j, 3*k+j+1, 3*k+j+4, 3*k+j+3) for k in range(5) for j in range(2)], wing, 1, .03)
    for j in range(3): tube('bat__body_', [(s*.2,-.1,-.85), (s*(.18+j*.07),-.2,-1.05), (s*(.16+j*.09),-.3,-1.12), (s*(.15+j*.1),-.34,-1.28)], lambda t: .045*(1-t)+.006, claw, 8)
for side, s in (('L',-1), ('R',1)):
    V = lambda x, y, z: Vector((s*x, y, z)); sh, el, wr, at = V(.38,.05,.3), V(1.3,.12,.95), V(2.15,0,1.25), V(.4,.08,-.65); tips = [V(4.3,-.1,1.35), V(4.1,0,-.25), V(3.1,0,-1.2), V(1.75,0,-1.25)]
    def panel(n, o, a, b, dip=.24, na=12, nb=10):
        v = []
        for k in range(nb+1):
            t = k/nb
            for i in range(na+1): u = i/na; q = t*(1 - dip*math.sin(math.pi*u)); p = o + (a - o)*(1-u)*q + (b - o)*u*q; v.append(p + Vector((0,.2*math.sin(math.pi*u)*t,0)))
        obj(n, v, [(k*(na+1)+i, k*(na+1)+i+1, (k+1)*(na+1)+i+1, (k+1)*(na+1)+i) for k in range(nb) for i in range(na)], wing, 0, .015)
    i, o = f'bat__in{side}_', f'bat__out{side}_'
    tube(i, [sh, (sh+el)/2 + V(0,.05,.03), el], lambda t: .14*(1-t*.45), fur, 10); tube(i, [el, (el+wr)/2, wr], lambda t: .08*(1-t*.3), wing, 10); panel(i, el, sh, at, 0); panel(i, el, at, tips[3], .2); panel(i, el, tips[3], wr, .06)
    for k, t in enumerate(tips): tube(i if k == 3 else o, [wr, (wr+t)/2 + V(.06,-.02,.1), t], lambda q: .045*(1-q)+.008, claw if k == 9 else wing, 8)
    for k in range(3): panel(o, wr, tips[k], tips[k+1])
    tube(o, [wr, wr + V(.05,-.1,.2), wr + V(-.03,-.2,.34)], lambda t: .05*(1-t)+.004, claw, 8)
for o in bpy.data.objects:
    if o.type == 'MESH' and (o.name.startswith(('chandelier__', 'curtain__', 'portrait__f')) or (o.name.startswith('portrait__') and len(o.data.vertices) > 90)):
        for m in list(o.modifiers):
            if m.type == 'SUBSURF': o.modifiers.remove(m)
finish(OUT + 'halle.glb', .7, 24)
