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
B = lambda part, R, m, **k: loft(c+part, [(z, rx, ry*.55, x, -.02 + y) for z, rx, ry, x, y in R], m, **k)
B('b', [(.3,1.3,.3,0,0), (.8,1.28,.42,0,0), (1.4,1.18,.5,0,0), (1.75,.95,.46,0,0), (2.0,.5,.4,0,0), (2.2,.3,.34,0,0)], velvet, n=24)
B('b', [(1.55,1.12,.62,0,-.02), (1.8,1.02,.66,0,-.04), (2.0,.6,.6,0,-.04), (2.08,.42,.5,0,-.02)], mat('ermine','d8d2cc',.9), n=28, shape=lambda a, k: 1 + .03*math.sin(a*14 + k*2))
B('h', [(2.1,.24,.4,0,-.02), (2.3,.3,.5,0,-.08), (2.5,.42,.62,0,-.1), (2.8,.5,.7,0,-.1), (3.1,.53,.72,0,-.08), (3.4,.5,.68,0,-.05), (3.6,.36,.5,0,-.02)], skin, n=24)
B('h', [(2.74,.1,.2,0,-.52), (2.82,.13,.26,0,-.54), (2.95,.08,.2,0,-.5), (3.12,.06,.12,0,-.45)], skin, n=12)
for s in (1,-1):
    ball(c+'h', (s*.21,-.415,3.05), (.13,.05,.085), dark, 12); ball(c+'e', (s*.21,-.445,3.05), (.085,.035,.055), eye, 12)
    tube(c+'h', [(s*.06,-.47,3.13), (s*.22,-.47,3.24), (s*.42,-.36,3.2)], lambda t: .055*(1.1-t*.8), beard, 8); tube(c+'h', [(s*.03,-.49,2.66), (s*.2,-.47,2.62), (s*.36,-.38,2.42), (s*.4,-.36,2.25)], lambda t: .07*(1.1-t*.9), beard, 8)
    for i in range(5): tube(c+'h', [(s*(.46+i*.02),-.12-i*.02,3.35-i*.05), (s*(.62+i*.015),-.1-i*.03,2.9), (s*(.6+i*.03),-.1-i*.05,2.4), (s*(.66+i*.05),-.14-i*.04,1.95)], lambda t: .07*(1-t*.5), beard, 8)
    tube(c+'h', [(s*.5,-.1,2.9), (s*.62,-.12,3.05), (s*.66,-.1,3.3)], lambda t: .06*(1-t)+.01, skin, 8)
B('h', [(1.9,.05,.1,0,-.36), (2.1,.17,.3,0,-.34), (2.35,.24,.4,0,-.3), (2.52,.2,.36,0,-.28)], beard, n=16, shape=lambda a, k: 1 + .06*math.sin(a*8 + k)); tube(c+'h', [(-.16,-.49,2.56), (0,-.5,2.54), (.16,-.49,2.56)], .03, red, 8)
B('c', [(3.42,.56,.76,0,-.05), (3.58,.58,.78,0,-.05)], gold, n=28, cap=False, solid=.04)
for i in range(9): a = math.pi*(1 + (i+.5)/9); x, y = .57*math.cos(a), -.05 + .42*math.sin(a); loft(c+'c', [(3.56,.07,.04,x,y), (3.72,.05,.03,x,y), (3.86,.01,.01,x*1.04,y*1.04)], gold, 8); ball(c+'c', (x*1.03,y*1.05-.01,3.5), (.035,.03,.035), red if i%2 else eye, 8)
tube(c+'c', [(-.75,-.36,1.75), (-.45,-.42,1.3), (0,-.44,1.08), (.45,-.42,1.3), (.75,-.36,1.75)], .035, gold, 8); ball(c+'c', (0,-.46,.95), (.13,.06,.15), gold, 12); ball(c+'c', (0,-.51,.95), (.07,.04,.09), red, 10)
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
