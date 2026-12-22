# Gotisches Stufenportal: gestaffeltes Gewaende mit Saeulchen, Masswerk-Schleier, Wimperg mit Krabben, Fialen, Gang mit Rippengewoelbe und Laterne. +x rechts, -y nach vorn, z hoch
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hd_lib import *
SP = os.path.dirname(os.path.abspath(__file__)); reset(); stone, gold, iron, lamp = mat('stone','ffffff',.9), mat('gold','c08a3c',.3,1), mat('iron','2c2c36',.4,1), mat('lampe','ffb050',.4,0,1)
A, G = 'portal__', 'portalgang__'
def bogen(hw, sy, n=12):
    r = hw*1.62; o = r - hw; a = math.acos(o/r); L = [(o - r*math.cos(a*i/n), sy + r*math.sin(a*i/n)) for i in range(n+1)]; return L + [(-x, z) for x, z in L[:-1][::-1]]
def rahmen(hw, sy, y, u=.0): return [(-hw, y, u)] + [(x, y, z) for x, z in bogen(hw, sy)] + [(hw, y, u)]
def platte(n, aussen, innen, y0, y1, m):  # Flaeche zwischen zwei gleich langen Umrissen, mit Tiefe
    k = len(aussen); v = [(x, y, z) for y in (y0, y1) for L in (aussen, innen) for x, z in L]; f = []
    for i in range(k-1): f += [(i, i+1, k+i+1, k+i), (2*k+i, 3*k+i, 3*k+i+1, 2*k+i+1), (k+i, k+i+1, 3*k+i+1, 3*k+i), (i, 2*k+i, 2*k+i+1, i+1)]
    obj(n, v, f, m, 0, uv=boxuv, flat=True)
SY = 2.35; Y0 = 1.62
# vier Gewaendestufen, nach innen zuruecktretend: Kantenstab, Saeulchen mit Basis, Schaftring, Kapitell, Archivolte
for i in range(4):
    hw = 2.02 - i*.19; y = Y0 + i*.20; out = [(-hw-.12, 0)] + bogen(hw+.12, SY) + [(hw+.12, 0)]; inn = [(-hw+.10, 0)] + bogen(hw-.10, SY) + [(hw-.10, 0)]; platte(A, out, inn, y + .10, y + .34, stone)
    tube(A, [(x, y + .06, z) for x, _, z in [(p[0], 0, p[1]) for p in bogen(hw, SY)]], .072 if i % 2 else .088, stone, 8, 0); tube(A, [(x*(hw-.085)/hw, y + .10, SY + (z - SY)*(hw-.085)/hw) for x, z in bogen(hw, SY)], .030, gold if i == 3 else stone, 6, 0)
    for s in (1, -1):
        x = s*hw; loft(A, [(0,.135,.135,x,y+.05), (.14,.135,.135,x,y+.05), (.17,.105,.105,x,y+.05), (.21,.115,.115,x,y+.05), (.25,.080,.080,x,y+.05)], stone, 8, sub=0); tube(A, [(x, y+.05, .24), (x, y+.05, 2.08)], .062, stone, 10, 0)
        tube(A, [(x + .078*math.cos(q*.785), y + .05 + .078*math.sin(q*.785), 1.14) for q in range(8)], .020, stone, 5, 0, True)
        loft(A, [(2.05,.070,.070,x,y+.05), (2.09,.088,.088,x,y+.05), (2.12,.072,.072,x,y+.05), (2.28,.130,.130,x,y+.05), (2.30,.150,.150,x,y+.05), (2.37,.150,.150,x,y+.05)], stone, 8, sub=0, shape=lambda a, k: 1 + (.12*math.cos(a*4) if k == 3 else 0))
        for q in range(4): a = q*1.571 + .4; tube(A, [(x + .07*math.cos(a), y + .05 + .07*math.sin(a), 2.12), (x + .11*math.cos(a), y + .05 + .11*math.sin(a), 2.21), (x + .155*math.cos(a), y + .05 + .155*math.sin(a), 2.235)], lambda t: .026 - .010*t, stone, 5, 0)
# Schleier aus Nasen am innersten Bogen
HI = 1.35; B = bogen(HI, SY, 40); Yc = Y0 + .78
for s in (1, -1):
    for i in range(5):
        k = 3 + i*8 - i; P = [B[min(k + j, 40)] for j in (0, 7)]; (xa, za), (xb, zb) = P; mx, mz = (xa+xb)/2, (za+zb)/2; d = Vector((-mx, 0, 2.0 - mz)).normalized(); q = []
        for t in range(9): u = t/8; h = math.sin(math.pi*u)*.10 - (.0 if 1 < t < 7 else 0); q.append((s*(xa + (xb-xa)*u + d.x*(.20 - h)), Yc, za + (zb-za)*u + d.z*(.20 - h)))
        q = [(s*xa, Yc, za)] + q + [(s*xb, Yc, zb)]; tube(A, q, .026, stone, 5, 0); ball(A, (s*(xa + d.x*.20), Yc, za + d.z*.20), (.042,.042,.042), gold, 6, 0)
# Wandscheibe hinter dem Gewaende mit Blendarkaden, seitlich Strebepfeiler mit Fialen
W = 2.72; T = 4.95; ob = bogen(2.10, SY); n = len(ob); au = []
for i, (x, z) in enumerate(ob): t = i/(n-1); au.append((-W + 2*W*t if .22 < t < .78 else (-W if t <= .22 else W), T + 1.25*(1 - abs(2*t - 1)/.56) if .22 < t < .78 else 1.2 + (T - 1.2)*(t/.22 if t <= .22 else (1-t)/.22)))
platte(A, [(-W, 0)] + au + [(W, 0)], [(-2.10, 0)] + ob + [(2.10, 0)], 1.98, 2.75, stone)
def krabbe(p, d, r=.10, m=stone):  # Kriechblume
    p, d = Vector(p), Vector(d).normalized(); u = Vector((0, 0, 1)); s_ = d.cross(u); s_ = s_.normalized() if s_.length > .1 else Vector((0, 1, 0))
    tube(A, [p - d*r*.3, p + d*r*.6, p + d*r*1.05 + u*r*.45, p + d*r*.95 + u*r*.95], lambda t: r*(.62 - .18*t), m, 6, 0); ball(A, p + d*r*.92 + u*r*1.02, (r*.52, r*.52, r*.42), m, 6, 0)
    for q in (1, -1): ball(A, p + d*r*.75 + u*r*.55 + s_*q*r*.48, (r*.34, r*.34, r*.28), m, 5, 0)
def kreuzblume(x, y, z, k=1): tube(A, [(x, y, z - .1), (x, y, z + .42*k)], lambda t: .045*k*(1 - .3*t), stone, 6, 0); [krabbe((x, y, z + h*k), (math.cos(a), math.sin(a), 0), r*k) for h, r in ((.10,.085), (.27,.060)) for a in (0, 1.571, 3.142, 4.712)]; ball(A, (x, y, z + .46*k), (.055*k,.055*k,.08*k), gold, 8, 0)
# Wimperg: steiler Giebel vor der Wand, innen durchbrochen
top = 7.35; fz = 3.55
for s in (1, -1):
    e0, e1 = Vector((s*2.42, 1.62, fz)), Vector((0, 1.62, top)); d = e1 - e0; nn = Vector((s*d.z, 0, abs(d.x))).normalized()
    for off, r in ((0,.105), (-.15,.055), (.10,.045)): tube(A, [e0 + nn*off*1.0, e1 + nn*off*1.0], r, stone, 8, 0)
    for i in range(8): krabbe(e0 + d*(.06 + i*.113) + nn*.09, nn + Vector((s*.2, 0, 0)), .13)
    tube(A, [(s*1.02, 1.66, 5.10), (s*.62, 1.66, 5.42), (0, 1.66, 5.62)], .035, stone, 5, 0)
kreuzblume(0, 1.62, top + .02, 1.35)
def ring(cx, cz, r, t, y=1.66, m=stone): tube(A, [(cx + r*math.cos(q*.3142), y, cz + r*math.sin(q*.3142)) for q in range(20)], t, m, 6, 0, True)
ring(0, 5.42, .56, .055); ring(0, 5.42, .47, .025, 1.64, gold)
for i in range(6): a = i*1.0472 + .5236; ring(.27*math.cos(a), 5.42 + .27*math.sin(a), .155, .024)
ring(0, 5.42, .105, .024); [ring(s*.98, 4.78, .19, .030) for s in (1, -1)]; ring(0, 6.30, .17, .030)
for s in (1, -1): # Strebepfeiler
    x = s*2.72; box(A, (x, 1.98, .28), (.86, 1.10, .56), stone, .04); box(A, (x, 1.98, 1.75), (.62, .84, 2.5), stone, .03); box(A, (x, 1.96, 3.05), (.78, 1.0, .16), stone, .03); box(A, (x, 2.0, 3.95), (.50, .66, 1.7), stone, .03); box(A, (x, 1.98, 4.82), (.64, .80, .14), stone, .03)
    for h0, h1, w, yy in ((.75,2.85,.17,1.545), (3.3,4.6,.13,1.655)): tube(A, [(x - w, yy, h0), (x - w, yy, h1 - .35), (x - w*.7, yy, h1 - .13), (x, yy, h1), (x + w*.7, yy, h1 - .13), (x + w, yy, h1 - .35), (x + w, yy, h0)], .026, stone, 5, 0)
    for z, w, h, k in ((3.12,.34,.62,.5), (4.88,.29,1.75,.75)): # Dachreiter-Pyramide mit Krabben
        yy = 1.72 if z < 4 else 1.98; v = [(x-w, yy-w, z), (x+w, yy-w, z), (x+w, yy+w, z), (x-w, yy+w, z), (x, yy, z+h)]; obj(A, v, [(0,1,4), (1,2,4), (2,3,4), (3,0,4), (3,2,1,0)], stone, 0, uv=boxuv, flat=True)
        for i in range(int(h*3.4)): t = (i + .6)/(h*3.4); [krabbe((x + a*w*(1-t), yy - w*(1-t), z + h*t), (a, -1, 0), .07) for a in (1, -1)]
        kreuzblume(x, yy, z + h - .04, k)
    # Wasserspeier: geduckte Fledermausgestalt auf dem Pfeilerabsatz
    g = Vector((x, 1.36, 3.13)); loft(A, [(g.z,.13,.15,g.x,g.y), (g.z+.14,.16,.17,g.x,g.y), (g.z+.30,.12,.12,g.x,g.y-.04)], stone, 8, sub=1); ball(A, (g.x, g.y-.15, g.z+.38), (.10,.12,.09), stone, 8); tube(A, [(g.x, g.y-.24, g.z+.36), (g.x, g.y-.34, g.z+.34)], lambda t: .05 - .02*t, stone, 6)
    for a in (1, -1): loft(A, [(g.z+.42,.030,.022,g.x+a*.06,g.y-.12), (g.z+.60,.004,.004,g.x+a*.10,g.y-.10)], stone, 5, sub=0); obj(A, [(g.x+a*.08,g.y+.04,g.z+.28), (g.x+a*.20,g.y+.06,g.z+.62), (g.x+a*.34,g.y+.02,g.z+.44), (g.x+a*.30,g.y+.02,g.z+.12), (g.x+a*.14,g.y+.04,g.z+.02)], [(0,1,2,3,4)], stone, 0, .025, uv=boxuv); ball(A, (g.x+a*.035, g.y-.255, g.z+.41), (.014,.012,.014), lamp, 6, 0)
# Stufen mit abgerundeter Kante
for i in range(4): box(A, (0, 2.05 + i*.42, .10 + i*.20), (2.72 - i*.04, .62, .20), stone, .03)
# --- Gang: Rippenjoche, Waende, Gewoelbekappen, Laterne
zf = .8
for k in range(4):
    y = 2.75 + k*.62; hw = 1.30 - k*.05; P = [(x, y, z + .12) for x, z in bogen(hw, SY - .1)]; tube(G, [(-hw, y, zf - .6)] + P + [(hw, y, zf - .6)], .085, stone, 8, 0); tube(G, [(x*.94, y - .06, z - .04) for x, _, z in P], .030, stone, 5, 0)
    if k < 3:
        y2 = y + .62; L = [(-hw, zf - .8)] + [(x, z + .12) for x, z in bogen(hw, SY - .1)] + [(hw, zf - .8)]; m = len(L); obj(G, [(x*1.03, yy, z + .03) for yy in (y, y2) for x, z in L], [(i, i+1, m+i+1, m+i) for i in range(m-1)], stone, 0, uv=boxuv)
        ap = bogen(hw, SY - .1)[12][1] + .10; [tube(G, [(s*hw*.98, y, SY + .1), (s*hw*.55, y + .20, ap - .42), (0, y + .31, ap - .02), (-s*hw*.55, y + .42, ap - .42), (-s*hw*.98, y2, SY + .1)], .040, stone, 6, 0) for s in (1, -1)]; ball(G, (0, y + .31, ap - .05), (.10,.10,.07), gold, 8, 0)
box(G, (0, 3.8, zf - .06), (2.7, 2.3, .12), stone, .01)
yl = 3.06; tube(G, [(0, yl, 4.18), (0, yl, 3.56)], .014, iron, 5, 0); loft(G, [(3.56,.02,.02,0,yl), (3.48,.15,.15,0,yl), (3.45,.16,.16,0,yl)], iron, 6, sub=0); loft(G, [(3.02,.12,.12,0,yl), (3.06,.15,.15,0,yl), (3.09,.13,.13,0,yl)], iron, 6, sub=0); loft(G, [(3.10,.085,.085,0,yl), (3.26,.11,.11,0,yl), (3.44,.085,.085,0,yl)], lamp, 8, sub=0); loft(G, [(2.90,.004,.004,0,yl), (3.02,.05,.05,0,yl)], gold, 6, sub=0)
for i in range(6): a = i*1.047; tube(G, [(.13*math.cos(a), yl + .13*math.sin(a), 3.06), (.15*math.cos(a), yl + .15*math.sin(a), 3.27), (.13*math.cos(a), yl + .13*math.sin(a), 3.47)], .012, iron, 4, 0)
finish(SP + '/portal.glb', .6, 22)
