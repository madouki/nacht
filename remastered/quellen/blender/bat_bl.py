# Riesenfledermaus: ein durchgehendes Modell (Koerper, Kopf, Schwingen). Die Flughaut spannt sich ohne Naht vom Rumpf bis zur Fingerspitze;
# Gewichte fuer Schulter und Handgelenk kommen aus pack.py. Blickt nach -y, Spannweite ~8.6
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hd_lib import *
SP = os.path.dirname(os.path.abspath(__file__)); reset(); R = random.Random(1691); LOW = 'klein' in sys.argv
fur, fur2, wing, vein, arm, claw, eye, red, dark, belly, ear, tooth = mat('fur','2c1a26',.92), mat('fur2','4a2a34',.9), mat('membran','6a1a2c',.42), mat('ader','3a0c1a',.5), mat('arm','34161f',.6), mat('claw','d8caa8',.35), mat('eye','ff5a18',.4,0,1), mat('mouth','6a0a16',.35), mat('dark','161018',.5), mat('belly','5a3844',.9), mat('ear','7a2c3a',.55), mat('tooth','eadfc4',.25)
V3 = Vector; shag = lambda a, k: 1 + .05*math.sin(a*13 + k*2.1) + .03*math.sin(a*29 + k*4.7)
def lock(n, p, d, L, r, m=fur, bend=.3):
    if LOW: return
    d = d.normalized(); g = V3((0, .0, -1)); tube(n, [p, p + d*L*.5, p + (d*(1-bend) + g*bend)*L], lambda t: r*(1-t)**.8 + .003, m, 5, 0)
# --- Rumpf mit Fellbuescheln, Brustkrause
c = 'body__'
loft(c, [(-1.0,.12,.12,0,.05), (-.8,.3,.28,0,.03), (-.45,.44,.4), (0,.52,.46), (.35,.5,.44), (.6,.38,.36,0,-.05), (.78,.28,.28,0,-.1)], fur, 30, shape=shag)
loft(c, [(-.62,.2,.1,0,-.30), (-.2,.32,.14,0,-.36), (.25,.31,.13,0,-.36), (.45,.2,.1,0,-.36)], belly, 20, shape=shag)
def surf(a, z):
    q = max(.1, 1 - ((z + .05)/1.05)**2)**.5; return V3((.52*q*math.cos(a), .46*q*math.sin(a), z))
for i in range(190):
    a = R.random()*6.283; z = -.85 + R.random()*1.35; p = surf(a, z)*.97; fr = math.sin(a) < -.75 and z < .3
    if fr: continue
    lock(c, p, V3((math.cos(a)*.55, math.sin(a)*.55, -.75)), .20 + R.random()*.12, .034, fur if R.random() < .7 else fur2)
for i in range(46): # Krause
    a = -math.pi/2 + (i/45 - .5)*4.6; j = i % 2; lock(c, V3((.30*math.cos(a), -.07 + .30*math.sin(a), .66 - .08*j)), V3((math.cos(a), math.sin(a)*1.1, -.5 - .2*j)), .30 + .10*R.random(), .046, fur2 if j else fur, .5)
# Beine und Krallen
for s in (1,-1):
    tube(c, [(s*.2,-.02,-.72), (s*.27,-.12,-.92), (s*.23,-.2,-1.08)], lambda t: .085 - .035*t, arm, 8)
    for j in range(4):
        x = s*(.15 + j*.055); tube(c, [(s*.23,-.2,-1.07), (x,-.30,-1.13), (x,-.34,-1.21)], lambda t: .032 - .008*t, arm, 6); tube(c, [(x,-.34,-1.20), (x,-.39,-1.30), (x,-.35,-1.40)], lambda t: .024*(1-t) + .002, claw, 6)
# --- Kopf: Schnauze, Nasenblatt, Rachen, Ohren mit Rippen
c = 'head__'
loft(c, [(.62,.2,.22,0,-.25), (.75,.34,.36,0,-.24), (.95,.42,.42,0,-.2), (1.15,.38,.38,0,-.16), (1.3,.2,.22,0,-.12)], fur, 26, shape=shag)
loft(c, [(.80,.17,.14,0,-.56), (.87,.24,.24,0,-.58), (.94,.23,.25,0,-.57), (1.02,.14,.17,0,-.5)], belly, 18); loft(c, [(.60,.10,.10,0,-.50), (.64,.18,.18,0,-.52), (.70,.17,.17,0,-.52)], belly, 16)
ball(c, (0,-.55,.755), (.17,.15,.07), red, 14); tube(c, [(0,-.5,.71), (0,-.64,.715), (0,-.72,.69)], lambda t: .06*(1-t*.6), red, 8)
loft(c, [(.90,.075,.05,0,-.82), (.95,.13,.06,0,-.81), (1.02,.07,.05,0,-.75), (1.12,.05,.03,0,-.67), (1.24,.004,.004,0,-.60)], ear, 14)
for s in (1,-1):
    ball(c, (s*.045,-.865,.945), (.022,.014,.022), dark, 8); ball(c, (s*.18,-.545,1.055), (.066,.045,.042), eye, 14); ball(c, (s*.185,-.588,1.058), (.012,.010,.036), dark, 8, 0)
    tube(c, [(s*.05,-.64,1.075), (s*.18,-.63,1.125), (s*.36,-.47,1.21)], lambda t: .058 - .02*t, fur, 8); tube(c, [(s*.07,-.60,1.0), (s*.2,-.58,.985), (s*.33,-.46,1.05)], .026, fur2, 6)
    loft(c, [(.82,.032,.032,s*.115,-.74), (.70,.024,.024,s*.118,-.77), (.50,.002,.002,s*.105,-.75)], tooth, 8)
    for j in range(5): loft(c, [(.83,.014,.014,s*(.03 + (j > 0)*.12 + j*.018),-.78 + j*.045), (.745,.002,.002,s*(.03 + (j > 0)*.12 + j*.018),-.785 + j*.045)], tooth, 6, sub=0)
    for j in range(4): loft(c, [(.68,.014,.014,s*(.05 + j*.034),-.68 + j*.05), (.755,.002,.002,s*(.05 + j*.034),-.69 + j*.05)], tooth, 6, sub=0)
    E = lambda t: V3((s*(.25 + .56*t + .05*math.sin(t*3)), -.10 + .10*t, 1.10 + .72*t)); W = lambda t: .28*math.sin(math.pi*(.22 + .775*t))**.75; v = []; n = 9; K = 12
    for k in range(K):
        t = k/(K-1); o = E(t); ax = V3((.78*s, 0, -.62))
        for i in range(n): u = i/(n-1)*2 - 1; v.append(o + ax*(u*W(t)*(1.0 if u < 0 else .85))*1 + V3((0, .13*(1 - u*u)*(1 - .5*t) - .06, 0)))
    obj(c, v, [(n*k+i, n*k+i+1, n*k+i+n+1, n*k+i+n) for k in range(K-1) for i in range(n-1)], ear, 1, .024)
    for q in (0, n-1): tube(c, [v[n*k+q] for k in range(0, K)], lambda t: .026*(1-t) + .006, fur, 6)
    for k in range(2, K-2): tube(c, [v[n*k+i] + V3((0,-.018,0)) for i in range(1, n-1)], .007, arm, 4, 0)
    for i in range(12): t = R.random()*.35; lock(c, E(t) + V3((s*-.12,-.02,0)), V3((s*.3,-.5,.8)), .22, .022, fur2, .1)
for i in range(70):
    a = R.random()*6.283; z = .75 + R.random()*.5; q = .42*(1 - ((z - .97)/.42)**2)**.5 if abs(z - .97) < .41 else .1
    if math.sin(a) < -.45: continue
    lock(c, V3((q*math.cos(a), -.2 + q*math.sin(a), z)), V3((math.cos(a)*.6, math.sin(a)*.6 + .3, -.4)), .2, .03, fur if R.random() < .6 else fur2)
# --- Schwingen
def smooth(P, n):  # Catmull-Rom
    o = []; Q = [P[0]*2 - P[1]] + P + [P[-1]*2 - P[-2]]
    for i in range(n+1):
        x = i/n*(len(P)-1); k = min(int(x), len(P)-2); t = x - k; a, b, c_, d = Q[k:k+4]; o.append(.5*((2*b) + (c_-a)*t + (2*a - 5*b + 4*c_ - d)*t*t + (3*b - a - 3*c_ + d)*t**3))
    return o
for side, s in (('L',-1), ('R',1)):
    n_ = f'wing{side}__'; V = lambda x, y, z: V3((s*x, y, z)); sh, el, wr = V(.38,.05,.3), V(1.22,.14,.60), V(2.15,0,1.25)
    F = [smooth(p, 16) for p in ([wr, V(3.0,-.02,1.78), V(3.85,-.08,1.72), V(4.5,-.14,1.15)], [wr, V(2.98,.0,1.02), V(3.75,-.04,.45), V(4.15,-.08,-.35)], [wr, V(2.62,.03,.50), V(3.05,.0,-.35), V(3.15,-.03,-1.35)], [wr, V(2.02,.06,.45), V(1.95,.05,-.45), V(1.78,.02,-1.45)])]
    UPP = [sh + (el - sh)*(k/8) for k in range(9)] + [el + (wr - el)*(k/8) for k in range(1, 9)]
    # Haut zwischen zwei Randkurven A(t), B(t) vom Gelenk zum Hinterrand; na quer, nb laengs. Hinterrand bogenfoermig eingezogen, Bauch nach hinten
    def haut(A, B, dip, bauch, na=16):
        nb = len(A) - 1; f = lambda u, t: lerp3(at_(A, t*(1 - dip*math.sin(math.pi*u)**.8)), at_(B, t*(1 - dip*math.sin(math.pi*u)**.8)), u) + V3((0, bauch*math.sin(math.pi*u)*math.sin(math.pi*min(1, .15 + t*.75)), 0)); v = [f(i/na, k/nb) for k in range(nb+1) for i in range(na+1)]
        obj(n_, v, [(k*(na+1)+i, k*(na+1)+i+1, (k+1)*(na+1)+i+1, (k+1)*(na+1)+i) for k in range(nb) for i in range(na)], wing, 0, .012); tube(n_, [f(i/20, 1) for i in range(21)], .011, vein, 5, 0); return f
    def at_(P, t): x = min(max(t, 0), 1)*(len(P)-1); k = min(int(x), len(P)-2); return P[k].lerp(P[k+1], x - k)
    lerp3 = lambda a, b, u: a.lerp(b, u)
    def adern(f, k, r=.0085):  # sich verzweigendes Geaeder auf der Haut
        if LOW: return
        for q in range(k):
            u = (q + .5)/k + R.uniform(-.05,.05); t0 = R.uniform(.05,.3); P = []; w = u
            for j in range(9): t = t0 + (.98 - t0)*j/8; w = min(.97, max(.03, w + R.uniform(-.022,.022))); P.append(f(w, t) + V3((0,-.012,0)))
            tube(n_, P, lambda t: r*(1 - .6*t) + .001, vein, 4, 0)
            for z in range(3):
                j = 2 + z*2; t = t0 + (.98 - t0)*j/8; w0 = u; d = (-1)**(z + q); PP = [P[j]] + [f(min(.98, max(.02, w0 + d*.045*e)), min(1, t + .06*e)) + V3((0,-.012,0)) for e in range(1, 5)]; tube(n_, PP, lambda t: r*.7*(1 - .7*t) + .001, vein, 4, 0)
    for k in range(3): adern(haut(F[k], F[k+1], (.20,.24,.22)[k], .22), (4, 4, 3)[k])
    # Arm-Haut: von Finger 4 bis an die Flanke, oben am Arm entlang: eine einzige Flaeche
    body = [V(.30,.06,.42), V(.36,.08,.1), V(.34,.08,-.3), V(.20,.06,-.78)]; bd = smooth(body, 16); f4 = F[3]; na = 26; nb = 16
    def fa(u, t):  # u=0 Finger 4, u=1 Rumpf
        top = at_(UPP, 1 - u); bot = f4[-1].lerp(bd[-1], u); d = 1 - .26*math.sin(math.pi*u)**.8*t; g0 = at_(f4, t); g1 = at_(bd, t); lin = f4[0].lerp(bd[0], u).lerp(bot, t)
        p = (top + (bot - top)*t) + (g0 - f4[0].lerp(f4[-1], t))*(1-u) + (g1 - bd[0].lerp(bd[-1], t))*u; p = top + (p - top)*d; return p + V3((0, .24*math.sin(math.pi*u)*math.sin(math.pi*min(1, t*.8)), 0))
    v = [fa(i/na, k/nb) for k in range(nb+1) for i in range(na+1)]; obj(n_, v, [(k*(na+1)+i, k*(na+1)+i+1, (k+1)*(na+1)+i+1, (k+1)*(na+1)+i) for k in range(nb) for i in range(na)], wing, 0, .012); tube(n_, [fa(i/24, 1) for i in range(25)], .011, vein, 5, 0); adern(fa, 7)
    # Vorderhaut zwischen Schulter, Ellbogen und Handgelenk
    lead = smooth([V(.30,.0,.62), V(.95,.04,.98), V(1.55,.02,1.12), wr], 16); v = []
    for k in range(17):
        for i in range(7): v.append(UPP[k].lerp(lead[k], i/6) + V3((0, .06*math.sin(math.pi*i/6), 0)))
    obj(n_, v, [(k*7+i, k*7+i+1, (k+1)*7+i+1, (k+1)*7+i) for k in range(16) for i in range(6)], wing, 0, .012); tube(n_, lead, lambda t: .018 + .01*t, arm, 6, 0)
    # Knochen: Oberarm, Unterarm, Finger mit Gelenkknoten, Daumenkralle, Fingerkrallen
    tube(n_, [sh, (sh+el)/2 + V(0,.03,.04), el], lambda t: .15 - .07*t, fur, 12); tube(n_, [el, (el+wr)/2 + V(0,.02,-.02), wr], lambda t: .082 - .02*t + .02*math.sin(math.pi*t), arm, 10)
    for p, r in ((el,.095), (wr,.10)): ball(n_, p, (r,r,r), arm, 10)
    for q, f in enumerate(F):
        tube(n_, f, lambda t: .046*(1-t) + .012, arm, 7, 0)
        for j in (6, 11): ball(n_, f[j], (.040-.0012*j,)*3, arm, 8, 0)
        e = f[-1]; d = (f[-1] - f[-3]).normalized(); tube(n_, [e - d*.03, e + d*.10, e + d*.17 + V3((0,-.04,-.03))], lambda t: .022*(1-t) + .002, claw, 6)
    tube(n_, [wr, wr + V(.06,-.10,.18), wr + V(.02,-.20,.30)], lambda t: .052 - .02*t, arm, 8); tube(n_, [wr + V(.02,-.20,.29), wr + V(-.03,-.30,.40), wr + V(-.12,-.40,.42)], lambda t: .036*(1-t) + .003, claw, 8)
    for i in range(26): t = R.random(); p = sh.lerp(el, t); a = R.random()*6.28; lock(n_, p + V3((0, math.cos(a), math.sin(a)))*(.12 - .05*t), V3((s*.8, math.cos(a)*.6, math.sin(a)*.5 - .3)), .16, .026, fur if R.random() < .6 else fur2, .4)
if LOW:  # kleine Fledermaeuse: gleiches Modell, stark vereinfacht
    for o in bpy.data.objects:
        for m in list(o.modifiers): o.modifiers.remove(m)
        if len(o.data.polygons) > 30: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .34
finish(SP + ('/flatter.glb' if LOW else '/bat.glb'), .5, 20)
