# Der Nachtmahr: Netze aus mahr_sdf.py, dazu Zaehne, Hoerner, Krallen, Krone und Schulterkristalle. Gruppen mahr<teil>__x
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hd_lib import *
import numpy as np
SP = os.path.dirname(os.path.abspath(__file__)); D = np.load(SP + '/mahr.npz'); reset(); R = random.Random(1691)
bone, bone2, horn, dark, gold, tooth, glut, kris = mat('mbein','b4a6a8',.50), mat('mbein2','7c6c80',.6), mat('mhorn','2c2230',.38), mat('mdunkel','140d1a',.6), mat('gold','d8a040',.28,1), mat('mzahn','e4d6ba',.35), mat('mglut','ff3a14',.4,0,1), mat('mkristall','2a1638',.12,.35)
def netz(g, n, m): obj(g, D[n+'_v'].tolist(), D[n+'_f'].tolist(), m, 0)
def spitz(g, a, b, r, m, bend=(0,0,0), n=7): a, b = Vector(a), Vector(b); tube(g, [a, (a+b)/2 + Vector(bend), b], lambda t: r*(1-t)**.8 + .004, m, n, 0)
K, J, B, H = 'mahrkopf__a', 'mahrkiefer__a', 'mahrbrust__a', 'mahrhand__a'
netz(K, 'schaedel', bone); netz(J, 'kiefer', bone); netz(H, 'hand', bone2); netz(B, 'brust', bone2); netz('mahrober__a', 'ober', bone2); netz('mahrunter__a', 'unter', bone2)
for s in (1,-1):
    for i in range(10): t = i/9; y = -.72 - 1.42*t; x = .335 - .16*t; l = .20 + .07*math.sin(t*3.1); spitz(K, (s*x, y, -.13-.06*t), (s*(x-.01), y+.02, -.13-.06*t-l), .062, tooth)
    for i in range(9): t = i/8; y = -.78 - 1.30*t; x = .335 - .17*t; spitz(J, (s*x, y, -.24-.03*t), (s*(x+.01), y+.02, -.24-.03*t+.19), .055, tooth)
    spitz(K, (s*.15,-2.38,-.17), (s*.17,-2.46,-.72), .085, tooth, (0,-.06,0)); spitz(J, (s*.11,-2.25,-.24), (s*.14,-2.42,.10), .07, tooth); spitz(K, (s*.05,-2.50,-.18), (s*.05,-2.56,-.40), .05, tooth)
    ball(K, (s*.47,-.42,.27), (.105,.10,.105), glut, 16, 0)
    P = [(s*.36,.05,.66), (s*.78,.42,1.10), (s*1.42,.62,1.55), (s*1.95,.30,2.10), (s*1.98,-.32,2.62), (s*1.62,-.72,3.0)]; Q = []
    for i in range(40):
        t = i/39*(len(P)-1); k = min(int(t), len(P)-2); u = t-k; a, b, c, e = [Vector(P[max(0,min(len(P)-1,k+q))]) for q in (-1,0,1,2)]; Q.append(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-e)*u*u+(3*b-a-3*c+e)*u**3))
    tube(K, Q, lambda t: (.235*(1-t)**.75+.008)*(1+.13*abs(math.sin(t*46))**.6), horn, 14, 0); spitz(K, (s*.50,.28,.55), (s*1.05,.95,.72), .12, horn, (0,0,.22), 9); spitz(K, (s*.42,.45,.30), (s*.80,1.15,.10), .09, horn, (0,0,.12), 8)
    for h in (.10,.30): tube(K, [Q[int(h*39)] + Vector((math.cos(a)*.0, 0, 0)) + (Vector((0,math.cos(a),math.sin(a))) if h > .2 else Vector((math.cos(a)*.8,math.sin(a)*.6,-math.cos(a)*.6))) * .225 for a in [q*math.pi/9 for q in range(18)]], .028, gold, 6, 0, closed=True)
    for i in range(7): # Schulterkristalle
        a = i*.9; q = Vector((s*1.80,.12,2.05)); d = Vector((s*(.55+.4*R.random()), .5*math.cos(a), .75+.5*R.random())).normalized(); l = .7+.8*R.random(); spitz(B, q - d*.1, q + d*l, .20+.05*R.random(), kris, n=5)
for i in range(9): a = math.pi*(.08+.84*i/8); x, z = -.50*math.cos(a), .42+.42*math.sin(a); h = .55 if i == 4 else .30+.12*(i%2); spitz(K, (x,-.22,z), (x*1.45,-.36,z+h*math.sin(a)+.1), .055, gold)
tube(K, [(-.52*math.cos(a), -.20, .40+.44*math.sin(a)) for a in [math.pi*(-.05+1.1*i/22) for i in range(23)]], .052, gold, 8, 0); ball(K, (0,-.30,.88), (.10,.06,.13), glut, 12, 0)
for i in range(7): a = math.pi*2*i/7; spitz(K, (.18*math.cos(a), .55+.1*R.random(), .5+.25*math.sin(a)), (.5*math.cos(a), 1.35+.4*R.random(), .8+.55*math.sin(a)), .10, dark)
for a, b, c in D['fi']: b, c = Vector(b), Vector(c); d = (c-b).normalized(); spitz(H, c, c + d*.62 + Vector((0,-.10,-.06)), .085, horn, (0,-.06,0), 9)
for k in range(5): z = 2.0 - .5*k; spitz(B, (0,.75,z), (0,1.55-.1*k,z+.25), .10, horn)
tube('mahrober__a', [(.21*math.cos(a), .21*math.sin(a), -.75) for a in [q*math.pi/8 for q in range(16)]], .045, gold, 7, 0, closed=True)
for z in (-.55,-2.65): tube('mahrunter__a', [(.30*math.cos(a), .20*math.sin(a), z) for a in [q*math.pi/9 for q in range(18)]], .045, gold, 7, 0, closed=True)
finish(SP + '/mahr.glb', .55, 24)
