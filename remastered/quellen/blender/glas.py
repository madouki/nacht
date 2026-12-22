# Gotische Buntglasfenster: Vektorzeichnung (SVG) -> Farbe + Bleiruten -> gemaltes Glas
import math, random, io, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT
from playwright.sync_api import sync_playwright
W,H=1024,2048; PW,PH=1.17,5.1; HW,SY=1.14,3.43; RC,RR=(0,3.86),.88; LX,LW,LS=.565,.475,2.45
B='#1d46c8'; D='#0d1f74'; C='#2f9fd8'; R='#cc1526'; K='#7d0c1c'; Go='#f2ae2c'; Oc='#b8741c'; V='#6d2bb4'; Vd='#3b1470'; Gr='#1f9360'; Gd='#0d5238'; Wt='#cdbd94'; Sk='#c08258'; Pa='#a3b2c8'; Gy='#7f8ea8'
def arch(hw,sy,k=.62,n=16,cx=0):
    r=hw*(1+k); o=r-hw; a=math.acos(o/r); L=[(cx+o-r*math.cos(a*i/n),sy+r*math.sin(a*i/n)) for i in range(n+1)]
    return L+[(2*cx-x,y) for x,y in L[-2::-1]]
class Win:
    def __init__(s,seed): s.r=random.Random(seed); s.o=[]; s.t=(0,0,1,1); s.lw=.013
    def p(s,x,y): a,b,k,m=s.t; return a+x*k*m,b+y*k
    def jit(s,c,j):
        v=[int(c[i:i+2],16) for i in (1,3,5)]; f=1+s.r.uniform(-j,j); h=s.r.uniform(-j,j)*.35
        return '#%02x%02x%02x'%tuple(max(0,min(255,int(q*f*(1+h*(i-1))))) for i,q in enumerate(v))
    def path(s,d,c,lw=None,j=.2,paint=0,sw=0,op=1):
        # d: Liste aus Punkten oder ('Q',c,p) / ('C',c1,c2,p) / 'Z'
        o=''; 
        for i,q in enumerate(d):
            if q=='Z': o+='Z'; continue
            f=lambda q:'%.4f %.4f'%((lambda x,y:(x,PH-y))(*s.p(*q)))
            if isinstance(q[0],str): o+=q[0]+' '.join(f(z) for z in q[1:])
            else: o+=('M' if i==0 else 'L')+f(q)
        s.o.append((o,s.jit(c,j) if c else None,(s.lw if lw is None else lw),paint,sw*s.t[2],op))
    def poly(s,P,c,**k): s.path(list(P)+['Z'],c,**k)
    def circ(s,x,y,r,c,n=28,a0=0,a1=2*math.pi,r0=0,**k):
        A=[a0+(a1-a0)*i/n for i in range(n+1)]; P=[(x+r*math.cos(a),y+r*math.sin(a)) for a in A]
        if r0: P+=[(x+r0*math.cos(a),y+r0*math.sin(a)) for a in A[::-1]]
        elif a1-a0<6.2: P+=[(x,y)]
        s.poly(P,c,**k)
    def ink(s,d,w=.008,c='#1a0a08',op=.8): s.path(d,None,paint=1,sw=w,op=op); s.o[-1]=s.o[-1][:1]+(c,)+s.o[-1][2:]
    def dot(s,x,y,r,c='#1a0a08',op=.85): 
        a,b=s.p(x,y); s.o.append((('dot',a,PH-b,r*s.t[2]),c,0,2,0,op))
def border(w,cx,cols):
    out=[(cx-LW,.03)]+[(cx-LW,.03+i*.151) for i in range(1,17)]+arch(LW,LS,cx=cx)+[(cx+LW,LS-i*.151) for i in range(1,17)]
    O=np.array(out); Lk=np.r_[0,np.cumsum(np.hypot(*np.diff(O,axis=0).T))]; n=58; T=np.linspace(0,Lk[-1],n*4+1); Q=np.stack([np.interp(T,Lk,O[:,i]) for i in (0,1)],1)
    d=np.gradient(Q,axis=0); d/=np.hypot(*d.T)[:,None]; N=np.stack([d[:,1],-d[:,0]],1); I=Q+N*.082
    for i in range(n):
        a,b=i*4,i*4+4; w.poly([tuple(q) for q in Q[a:b+1]]+[tuple(q) for q in I[a:b+1][::-1]],cols[i%len(cols)])
        m=(Q[a+2]+I[a+2])/2
        if i%2==0: w.circ(m[0],m[1],.021,Wt,n=12,lw=.007)
        else: w.ink([tuple(Q[a+1]*.7+I[a+1]*.3),('Q',tuple(m+ (I[a+2]-Q[a+2])*.3),tuple(Q[b-1]*.7+I[b-1]*.3))],.008)
def quarry(w,cx,y0,y1,c1,c2,s=.13,star=Go):
    for j in range(int((y1-y0)/(s*.62))+3):
        for i in range(-5,6):
            x=cx+(i+(j%2)*.5)*s; y=y0+j*s*.62; w.poly([(x-s/2,y),(x,y+s*.62),(x+s/2,y),(x,y-s*.62)],c1 if (i*2+j)%3 else c2,lw=.008,j=.3)
            if (i+j)%2==0: 
                for a in range(4): w.ink([(x,y),(x+.022*math.cos(a*math.pi/2),y+.022*math.sin(a*math.pi/2))],.006,'#9fc4ff',.5)
def canopy(w,cx,c):
    w.t=(cx,0,1,1)
    for s in (-1,1):
        w.poly([(s*.40,2.02),(s*.33,2.02),(s*.33,2.42),(s*.365,2.62),(s*.40,2.42)],Go); w.poly([(s*.40,.92),(s*.345,.92),(s*.345,2.02),(s*.40,2.02)],Pa,j=.1)
        for y in (1.1,1.35,1.6,1.85): w.ink([(s*.35,y),(s*.395,y)],.01)
        w.circ(s*.365,2.03,.045,Go,n=12)
    A=arch(.33,2.22,.25,10); w.poly([(-.36,2.2),(-.36,2.30),(0,2.86),(.36,2.30),(.36,2.2)]+A[::-1],Wt,j=.05); 
    for s in (-1,1):
        for i in range(5): t=(i+.5)/5; w.circ(s*(.36-.36*t)+s*.018,2.30+.56*t+.012,.028,Go,n=9,lw=.008)
        w.poly([(s*.36,2.30),(0,2.86),(0,2.79),(s*.33,2.27)],Go)
    w.circ(0,2.655,.062,c); 
    for a in range(3): w.circ(.026*math.cos(a*2.094+1.57),2.655+.026*math.sin(a*2.094+1.57),.024,Go,n=9,lw=.005)
    w.poly([(-.02,2.84),(.02,2.84),(.012,2.98),(-.012,2.98)],Go); w.poly([(0,2.93),(.035,2.965),(0,3.0),(-.035,2.965)],R)
def base(w,cx,ground,emblem,text):
    w.t=(cx,0,1,1); quarry(w,0,.05,.74,ground,K if ground==R else D,.11); w.t=(cx,.415,1,1)
    for a in range(4): w.circ(.12*math.cos(a*math.pi/2),.12*math.sin(a*math.pi/2),.17,Go,n=24)
    w.circ(0,0,.205,D,n=30,lw=0); 
    for a in range(4): w.circ(.12*math.cos(a*math.pi/2),.12*math.sin(a*math.pi/2),.135,D if a%2 else B,n=24,lw=.0)
    w.circ(0,0,.15,D,n=24,lw=0); emblem(w); w.t=(cx,0,1,1)
    w.poly([(-.40,.745),(.40,.745),(.40,.885),(-.40,.885)],Go,j=.05); w.o.append((('txt',cx,PH-.782,text),'#2a1006',0,3,0,1))
def rose(w,k=1,c=R,c2=K):
    for r,n,o in ((.115,7,0),(.08,5,.4),(.045,4,.2)):
        for i in range(n):
            a=i*6.283/n+o; w.circ(r*k*.72*math.cos(a),r*k*.72*math.sin(a),r*k*.5,c if (i+n)%2 else c2,n=12,lw=.006)
    w.circ(0,0,.022*k,Go,n=10,lw=.005)
def bat(w,k=1,c='#2b1038',eye=1):
    P=[(0,.05),(.03,.095),(.045,.05),(.10,.075),(.21,.10),(.245,.0),(.20,-.02),(.165,-.05),(.13,-.02),(.09,-.055),(.05,-.03),(0,-.10)]
    w.poly([(x*k,y*k) for x,y in P]+[(-x*k,y*k) for x,y in P[-2:0:-1]],c,j=0,lw=.006)
    if eye: w.dot(-.014*k,.035*k,.008*k,'#ff5040',1); w.dot(.014*k,.035*k,.008*k,'#ff5040',1)
def moon(w,k=1): w.circ(0,0,.13*k,Wt,n=30); w.circ(.055*k,.03*k,.105*k,D,n=26,lw=.008); w.ink([(-.09*k,.05*k),('Q',(-.075*k,.0),(-.095*k,-.05*k))],.007)
def sun(w,k=1):
    for i in range(12): a=i*.5236; w.poly([(.075*k*math.cos(a-.2),.075*k*math.sin(a-.2)),(.15*k*math.cos(a),.15*k*math.sin(a)),(.075*k*math.cos(a+.2),.075*k*math.sin(a+.2))],Go if i%2 else R,lw=.006)
    w.circ(0,0,.08*k,Go,n=20)
def skull(w,k=1):
    w.path([(-.05*k,-.09*k),(-.055*k,-.045*k),('C',(-.13*k,-.03*k),(-.12*k,.12*k),(0,.12*k)),('C',(.12*k,.12*k),(.13*k,-.03*k),(.055*k,-.045*k)),(.05*k,-.09*k),'Z'],Wt,j=0); w.dot(-.042*k,.02*k,.027*k); w.dot(.042*k,.02*k,.027*k); w.poly([(0,-.005*k),(-.014*k,-.035*k),(.014*k,-.035*k)],'#1a0a08',lw=0,j=0)
    for i in (-1,0,1): w.ink([(i*.025*k,-.085*k),(i*.025*k,-.055*k)],.006)
def crown(w,k=1): 
    w.poly([(-.12*k,-.07*k),(-.14*k,.07*k),(-.07*k,.01*k),(0,.11*k),(.07*k,.01*k),(.14*k,.07*k),(.12*k,-.07*k)],Go); w.circ(0,-.03*k,.02*k,R,n=10,lw=.005); w.circ(-.065*k,-.03*k,.015*k,B,n=10,lw=.005); w.circ(.065*k,-.03*k,.015*k,B,n=10,lw=.005)
def chalice(w,k=1): 
    w.path([(-.09*k,.11*k),('C',(-.09*k,0),(-.03*k,-.01*k),(-.018*k,-.02*k)),(-.018*k,-.07*k),(-.065*k,-.105*k),(.065*k,-.105*k),(.018*k,-.07*k),(.018*k,-.02*k),('C',(.03*k,-.01*k),(.09*k,0),(.09*k,.11*k)),'Z'],Go,j=0); w.circ(0,.11*k,.03*k,R,n=10,lw=.005)
def figure(w,cx,f):
    """Stehende Figur, 0 = Fuesse, Kopf bei 1.17; Mantel, Kleid, Aermel, Haupt, Attribut"""
    w.t=(cx,.93,1,f.get('m',1)); a,a2,b,b2=f['a'],f['a2'],f['b'],f['b2']
    w.poly([(-.34,-.035),(.34,-.035),(.30,.05),(-.30,.05)],Gd); 
    for i in range(-3,4): w.poly([(i*.09-.045,-.035),(i*.09+.045,-.035),(i*.085+.04,.05),(i*.085-.04,.05)],Gr if i%2 else Gd,lw=.008)
    if f.get('wing'):
        for s in (-1,1):
            for i in range(7): t=i/6; x0,y0=s*.10,.98-.03*i; w.path([(x0,y0),('Q',(s*(.30-.02*i),1.24-.13*i),(s*(.335-.012*i),1.10-.135*i)),('Q',(s*(.27-.02*i),.80-.09*i),(x0,y0-.10)),'Z'],[Wt,C,Go][i%3] if f['wing']==1 else [Vd,'#4a1030',V][i%3],lw=.01)
            for i in range(4): w.path([(s*.09,1.0-.05*i),('Q',(s*.20,1.12-.05*i),(s*.25,1.04-.07*i)),('Q',(s*.18,.95-.05*i),(s*.09,.94-.05*i)),'Z'],R if f['wing']==1 else K,lw=.008)
    # Heiligenschein
    n=16
    for i in range(n): w.circ(0,1.165,.185,(f['halo'],f.get('halo2',Oc))[i%2],n=5,a0=i*6.2832/n,a1=(i+1)*6.2832/n,r0=.12,lw=.008,j=.12)
    w.circ(0,1.165,.125,f.get('halo2',Oc),n=26,j=.05)
    # Mantel: Bahnen mit Schwung
    for s in (-1,1):
        w.path([(s*.045,1.02),('Q',(s*.17,1.0),(s*.185,.86)),('C',(s*.25,.60),(s*.235,.30),(s*.295,.035)),(s*.19,.02),('C',(s*.16,.3),(s*.13,.6),(s*.06,.95)),'Z'],a)
        w.path([(s*.185,.86),('C',(s*.25,.60),(s*.235,.30),(s*.295,.035)),(s*.235,.028),('C',(s*.19,.30),(s*.20,.60),(s*.155,.93)),'Z'],a2)
        w.path([(s*.12,.62),('C',(s*.15,.40),(s*.13,.2),(s*.19,.02)),(s*.135,.016),('C',(s*.09,.2),(s*.10,.42),(s*.075,.6)),'Z'],a2)
        for q in range(3): w.ink([(s*(.10+.03*q),.88-.05*q),('Q',(s*(.17+.02*q),.45),(s*(.17+.035*q),.06))],.007)
        w.path([(s*.19,.02),(s*.295,.035),(s*.287,.075),(s*.182,.06),'Z'],Go,lw=.008)
    # Kleid
    w.path([(-.095,.98),('Q',(-.10,.75),(-.085,.62)),(.085,.62),('Q',(.10,.75),(.095,.98)),'Z'],b)
    for i,(x0,x1,y0,y1) in enumerate([(-.085,-.032,-.145,-.055),(-.032,.028,-.055,.04),(.028,.085,.04,.145)]): w.path([(x0,.60),('Q',(x0*1.1,.3),(y0,.02)),(y1,.012),('Q',(x1*1.2,.3),(x1,.60)),'Z'],[b2,b,b2][i])
    for x in (-.09,-.02,.055): w.ink([(x*.6,.56),('Q',(x*.8,.3),(x*1.25,.08))],.008)
    w.path([(-.148,.018),(.148,.018),(.142,.065),(-.142,.065),'Z'],Go,lw=.008); w.poly([(-.09,.60),(.09,.60),(.088,.645),(-.088,.645)],Go,lw=.009); w.circ(0,.622,.024,R if b!=R else B,n=10,lw=.006); w.poly([(-.016,.60),(.016,.60),(.022,.40),(0,.375),(-.022,.40)],Go,lw=.008)
    for y in (.72,.80,.88): w.ink([(-.05,y+.02),('Q',(0,y-.02),(.05,y+.02))],.007)
    for x in (-.04,.04): w.path([(x-.035,.0),(x+.035,.0),(x+.02,.045),(x-.02,.045),'Z'],K,lw=.007)
    f['att'](w,0) # hinter den Haenden
    # Arme
    hy=f.get('hy',.76); hx=f.get('hx',.06)
    for s,h in ((-1,(-hx,hy)),(1,f.get('h2',(hx,hy)))):
        w.path([(s*.155,.955),('Q',(s*.225,.80),(s*.19,.66)),('Q',(s*.16,.60),(h[0]+s*.035,h[1]-.055)),(h[0]+s*.012,h[1]+.035),('Q',(s*.12,.76),(s*.09,.90)),'Z'],a); w.path([(s*.19,.66),('Q',(s*.17,.50),(s*.12,.52)),('Q',(s*.09,.60),(h[0]+s*.03,h[1]-.055)),'Z'],a2,lw=.009)
        w.ink([(s*.165,.86),('Q',(s*.175,.72),(s*.10,h[1]-.02))],.008); w.poly([(h[0]+s*.04,h[1]-.055),(h[0]+s*.012,h[1]+.038),(h[0]-s*.002,h[1]+.03),(h[0]+s*.022,h[1]-.055)],Go,lw=.006); w.circ(h[0]-s*.008,h[1]-.006,.034,f.get('sk',Sk),n=12,lw=.007,j=.05)
        for q in (-.012,.002,.016): w.ink([(h[0]-s*.03,h[1]+q-.004),(h[0]+s*.008,h[1]+q)],.004)
    f['att'](w,1)
    # Kragen, Hals, Kopf
    sk=f.get('sk',Sk); w.poly([(-.035,.99),(.035,.99),(.032,1.08),(-.032,1.08)],sk,lw=.006,j=0); w.path([(-.125,.985),('Q',(0,.90),(.125,.985)),('Q',(.08,1.035),(.035,1.02)),('Q',(0,.98),(-.035,1.02)),('Q',(-.08,1.035),(-.125,.985)),'Z'],Go,lw=.009); w.circ(0,.965,.02,f['a'],n=10,lw=.006)
    hd=f['head']; hc=f.get('hair','#5a2c12')
    if hd=='hood': w.path([(-.115,1.0),('C',(-.13,1.18),(-.09,1.31),(0,1.325)),('C',(.09,1.31),(.13,1.18),(.115,1.0)),('Q',(0,.95),(-.115,1.0)),'Z'],a); w.path([(-.07,1.05),('C',(-.085,1.2),(-.05,1.265),(0,1.27)),('C',(.05,1.265),(.085,1.2),(.07,1.05)),('Q',(0,1.0),(-.07,1.05)),'Z'],'#14081c',j=0)
    if hd in('long','crown'): w.path([(-.09,.99),('C',(-.13,1.1),(-.10,1.29),(0,1.285)),('C',(.10,1.29),(.13,1.1),(.09,.99)),(.05,1.02),(-.05,1.02),'Z'],hc,lw=.009)
    if hd=='skull': pass
    if f.get('face')=='skull':
        t=w.t; w.t=(t[0],t[1]+1.155,.66,t[3]); skull(w); w.t=t
    else:
        w.path([(-.062,1.18),('C',(-.066,1.10),(-.03,1.055),(0,1.053)),('C',(.03,1.055),(.066,1.10),(.062,1.18)),('C',(.06,1.265),(-.06,1.265),(-.062,1.18)),'Z'],sk,lw=.008,j=0)
        for s in (-1,1): w.ink([(s*.012,1.185),('Q',(s*.03,1.198),(s*.047,1.183))],.006); w.ink([(s*.014,1.168),('Q',(s*.029,1.177),(s*.043,1.166))],.005); w.dot(s*.028,1.166,.0062); w.ink([(s*.05,1.12),('Q',(s*.035,1.085),(s*.02,1.075))],.006,op=.35)
        w.ink([(.006,1.18),(.011,1.135),(-.005,1.131)],.005); w.ink([(-.017,1.106),('Q',(0,1.099),(.017,1.106))],.006,'#7a1418'); w.ink([(-.008,1.09),(.008,1.09)],.004,op=.5)
    if hd in('short','long','crown','helm'): w.path([(-.069,1.15),('C',(-.085,1.30),(.085,1.30),(.069,1.15)),('C',(.055,1.235),(.02,1.225),(0,1.232)),('C',(-.02,1.225),(-.055,1.235),(-.069,1.15)),'Z'],hc if hd!='helm' else Pa,lw=.008)
    if hd=='crown':
        t=w.t; w.t=(t[0],t[1]+1.29,.55,t[3]); crown(w); w.t=t
    if hd=='helm': w.poly([(-.012,1.12),(.012,1.12),(.012,1.27),(-.012,1.27)],Gy,lw=.006); w.path([(0,1.265),('Q',(.06,1.36),(.13,1.27)),('Q',(.07,1.29),(.02,1.25)),'Z'],R,lw=.008)
    if f.get('beard'): w.path([(-.058,1.13),('Q',(-.03,1.10),(0,1.118)),('Q',(.03,1.10),(.058,1.13)),('Q',(.05,1.0),(0,.965)),('Q',(-.05,1.0),(-.058,1.13)),'Z'],hc,lw=.007); w.ink([(-.016,1.092),(.016,1.092)],.006)
def at(fn,x,y,k=1,when=1):
    def g(w,ph):
        if ph!=when: return
        t=w.t; w.t=(t[0]+x*t[3],t[1]+y,k,t[3]); fn(w); w.t=t
    return g
def sword(w,ph):
    if ph: return
    w.poly([(-.02,.70),(.02,.70),(.016,.12),(0,.06),(-.016,.12)],Pa,j=.05); w.ink([(0,.68),(0,.14)],.006); w.poly([(-.085,.70),(.085,.70),(.085,.728),(-.085,.728)],Go); w.poly([(-.013,.728),(.013,.728),(.013,.86),(-.013,.86)],K); w.circ(0,.875,.026,Go,n=12)
def scythe(w,ph):
    if ph: return
    w.poly([(-.245,.0),(-.222,.0),(-.205,1.33),(-.228,1.33)],Oc,j=.05); w.path([(-.23,1.30),('C',(-.10,1.44),(.18,1.42),(.30,1.20)),('C',(.17,1.34),(-.05,1.35),(-.215,1.24)),'Z'],Pa,j=.05)
def staff(w,ph):
    if ph: return
    w.poly([(.222,.0),(.245,.0),(.245,1.18),(.222,1.18)],Oc,j=.05); t=w.t; w.t=(t[0]+.2335*t[3],t[1]+1.25,.62,t[3]); sun(w); w.t=t
def book(w): w.poly([(-.09,-.06),(0,-.08),(.09,-.06),(.09,.06),(0,.04),(-.09,.06)],Wt,j=0); w.ink([(0,-.08),(0,.04)],.008); [w.ink([(s*.02,q-.012*0),(s*.075,q+.012)],.005) for s in (-1,1) for q in (-.04,-.015,.01)]
both=lambda *a:(lambda w,ph:[q(w,ph) for q in a])
def rosette(w,cols,emb):
    w.t=(*RC,1,1); n=16; w.circ(0,0,RR+.02,D,n=60)
    for i in range(32): w.circ(0,0,.885,cols[0] if i%2 else cols[1],n=4,a0=i*6.2832/32,a1=(i+1)*6.2832/32,r0=.80)
    for i in range(16):
        a=(i+.5)*6.2832/16; w.circ(0,0,.80,cols[2],n=6,a0=i*6.2832/16,a1=(i+1)*6.2832/16,r0=.54,j=.28); x,y=.675*math.cos(a),.675*math.sin(a); w.circ(x,y,.098,Go if i%2 else cols[3],n=20); w.circ(x,y,.062,cols[1] if i%2 else Wt,n=16,lw=.008)
        for q in range(4): b=a+q*1.5708; w.ink([(x,y),(x+.05*math.cos(b),y+.05*math.sin(b))],.007)
    for i in range(8):
        a=(i+.5)*.7854; f=lambda r,t:(r*math.cos(a+t),r*math.sin(a+t)); w.circ(0,0,.54,cols[4],n=8,a0=i*.7854,a1=(i+1)*.7854,r0=.17,j=.2)
        w.path([f(.17,0),('C',f(.27,-.42),f(.42,-.42),f(.525,0)),('C',f(.42,.42),f(.27,.42),f(.17,0)),'Z'],cols[5]); w.path([f(.22,0),('C',f(.29,-.24),f(.38,-.26),f(.47,0)),('C',f(.38,.26),f(.29,.24),f(.22,0)),'Z'],cols[6]); w.circ(*f(.385,0),.038,Wt,n=12,lw=.008); w.ink([f(.23,0),f(.34,0)],.008)
        for s in (-1,1): w.circ(*f(.49,s*.3),.026,Go,n=10,lw=.007)
    w.circ(0,0,.205,Go,n=30); w.circ(0,0,.165,D,n=26); emb(w)
def window(v):
    w=Win(1691+v['s']); g1,g2=v['sp']; w.t=(0,0,1,1)
    # Zwickel: Sterne auf Nachtblau
    quarry(w,0,-.1,5.3,g1,g2,.22)
    for x,y in [(0,4.93),(-.80,3.12),(.80,3.12),(-1.02,3.32),(1.02,3.32),(0,2.80),(-.97,4.42),(.97,4.42)]:
        P=[]; 
        for i in range(12): r=.075 if i%2==0 else .03; P.append((x+r*math.sin(i*.5236),y+r*math.cos(i*.5236)))
        w.poly(P,Go,lw=.008)
    for s in (-1,1): w.poly([(s*1.17,0),(s*1.055,0),(s*1.055,3.43),(s*1.17,3.43)],g1)
    for i,cx in enumerate((-LX,LX)):
        w.t=(0,0,1,1); w.o.append(('clip',i)); f=v['f'][i]; w.poly([(cx-LW,0),(cx+LW,0),(cx+LW,3.3),(cx-LW,3.3)],D); quarry(w,cx,.8,3.2,*f['bg']); base(w,cx,f['gr'],f['emb'],f['txt']); canopy(w,cx,f['a']); figure(w,cx,f); w.t=(0,0,1,1); border(w,cx,v['bo']); w.o.append(('end',))
    rosette(w,v['ro'],v['re']); w.t=(0,0,1,1); return w
VS=[dict(s=1,sp=(D,B),bo=(R,B,R,Go),ro=(R,Go,B,R,D,R,Go),re=lambda w:rose(w,1.15),f=[
     dict(a=R,a2=K,b=Pa,b2=Gy,bg=(B,D),gr=R,halo=Go,head='helm',hair='#6b3a18',att=sword,hy=.79,hx=.022,emb=crown,txt='VIRTVS'),
     dict(a=B,a2=D,b=Wt,b2=C,bg=(K,R),gr=B,halo=Go,head='long',hair='#c9822a',att=both(at(lambda w:(w.poly([(-.008,-.24),(.008,-.24),(.008,0),(-.008,0)],Gr,lw=.006),w.path([(0,-.12),('Q',(.05,-.06),(.07,-.10)),('Q',(.04,-.15),(0,-.12)),'Z'],Gr,lw=.006),rose(w,.85)),.0,.90)),hy=.76,emb=lambda w:rose(w,1.1),txt='ROSA MEA')]),
    dict(s=2,sp=(Vd,D),bo=(V,Go,C,Go),ro=(V,Go,D,C,Vd,C,Wt),re=lambda w:moon(w,.95),f=[
     dict(a=V,a2=Vd,b=Go,b2=Oc,bg=(D,B),gr=V,halo=Wt,halo2=C,head='crown',hair='#1c1220',att=at(moon,0,.84,.75),hy=.75,wing=1,emb=sun,txt='LVNA'),
     dict(a=Gr,a2=Gd,b=Wt,b2=Pa,bg=(Vd,V),gr=Gd,halo=Go,head='short',hair='#c8c2b8',beard=1,att=both(staff,at(book,-.03,.79)),hy=.74,h2=(.225,.80),emb=lambda w:chalice(w,1.15),txt='SAPIENTIA')]),
    dict(s=3,sp=('#4a0a1a',D),bo=(K,Go,K,V),ro=(K,Go,Vd,R,'#30061a',Vd,R),re=lambda w:bat(w,.68,'#7d2bd0'),f=[
     dict(a='#3a1a66',a2='#1d0b3a',b=K,b2='#4a0612',bg=(R,K),gr=Vd,halo=Pa,halo2=Gy,head='hood',face='skull',sk=Wt,att=both(scythe),hy=.80,hx=.06,h2=(.07,.70),emb=lambda w:skull(w,1.2),txt='MORS VENIT'),
     dict(a=K,a2='#40060f',b='#2a2036',b2='#181022',bg=(V,Vd),gr=R,halo=R,halo2=K,head='crown',hair='#0e0a14',sk='#93a294',wing=2,att=at(chalice,0,.86,.8),hy=.80,hx=.05,emb=lambda w:bat(w,1.0,'#a01830'),txt='NOX ATRA')])]
def svg(w,mask):
    cl=lambda P:'M'+'L'.join('%.4f %.4f'%(x,PH-y) for x,y in P)+'Z'
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="{-PW} 0 {2*PW} {PH}" preserveAspectRatio="none"><defs>']
    for i,c in enumerate((-LX,LX)): o.append(f'<clipPath id="c{i}"><path d="{cl([(c-LW,0)]+arch(LW,LS,cx=c)+[(c+LW,0)])}"/></clipPath>')
    o.append(f'</defs><rect x="-2" width="4" height="6" fill="{"#fff" if mask else "#0d1f74"}"/>')
    for q in w.o:
        if q[0]=='clip': o.append(f'<g clip-path="url(#c{q[1]})">'); continue
        if q[0]=='end': o.append('</g>'); continue
        d,c,lw,pt,sw,op=q
        if pt==2:
            if not mask: o.append(f'<circle cx="{d[1]:.4f}" cy="{d[2]:.4f}" r="{d[3]:.4f}" fill="{c}" opacity="{op}"/>')
        elif pt==3:
            if not mask: o.append(f'<text x="{d[1]}" y="{d[2]}" font-family="serif" font-weight="700" font-size=".105" text-anchor="middle" textLength="{min(.70,.085*len(d[3])):.3f}" lengthAdjust="spacingAndGlyphs" fill="{c}">{d[3]}</text>')
        elif pt==1:
            if not mask: o.append(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw:.4f}" stroke-linecap="round" opacity="{op}"/>')
        else: o.append(f'<path d="{d}" fill="{"#fff" if mask else c}" stroke="{"#000" if mask else c}" stroke-width="{lw if mask else .002}" stroke-linejoin="round"/>')
    # Maßwerk: hinter dem Stein ist es dunkel
    if mask: o.append('<g fill="none" stroke="#000">'+''.join(f'<path d="{cl([(c-LW,-.1)]+arch(LW,LS,cx=c)+[(c+LW,-.1)])}" stroke-width=".05"/>' for c in (-LX,LX))+f'<circle cx="0" cy="{PH-RC[1]}" r="{RR}" stroke-width=".05"/></g>')
    return ''.join(o)+'</svg>'
def fbm(h,w_,b,seed,ax=1): 
    r=np.random.default_rng(seed); fy,fx=np.fft.fftfreq(h)*h,np.fft.fftfreq(w_)*w_*ax; k=np.hypot(fx[None],fy[:,None]); k[0,0]=1; a=k**(-b/2); a[k<3]=0; s=np.fft.ifft2(np.fft.fft2(r.normal(size=(h,w_)))*a).real; return s/s.std()
if __name__=='__main__':
    X,Y=np.meshgrid((np.arange(W)+.5)/W*2*PW-PW,PH-(np.arange(H)+.5)/H*PH); r=HW*1.62; ins=np.where(Y<SY,HW-np.abs(X),r-np.hypot(np.abs(X)+r-HW,Y-SY))
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=W,height=H)); sh=[]
        for n,v in enumerate(VS):
            w=window(v); im=[]
            for m in (0,1): pg.set_content('<style>body{margin:0}svg{display:block}</style>'+svg(w,m)); im.append(np.asarray(Image.open(io.BytesIO(pg.screenshot())).convert('RGB'))/255.)
            c,l=im[0],im[1][...,0]; d=EDT(l>.5); body=1-np.exp(-d/7.); wide=1-np.exp(-d/26.)
            st=fbm(H,W,2.2,10+n,.35); fi=fbm(H,W,1.6,20+n); se=G(np.random.default_rng(n).normal(size=(H,W)),1.3); se/=se.std()
            g=(.50+.36*body+.30*wide)*(1+.10*st+.05*fi)*(1+.35*np.clip(se-3.0,0,1)); lum=c.mean(-1,keepdims=True); c=np.clip(lum+(c-lum)*1.08,0,1)
            hot=np.clip(d/40.,0,1)[...,None]*.10*(1+.5*st[...,None]); c=c*g[...,None]+hot*c; c=c*np.clip(l,0,1)[...,None]
            c+=(1-l[...,None])*np.array([.012,.012,.02]); c*=np.clip((ins-.005)/.02,0,1)[...,None]
            I=Image.fromarray((np.clip(c,0,1)*255).astype('uint8')); I.save('glass.webp' if n==0 else f'glass{n+1}.webp',quality=84,method=6); sh.append(I.resize((702,1530)))
        s=Image.new('RGB',(2106,1530)); [s.paste(q,(i*702,0)) for i,q in enumerate(sh)]; s.save('glas.png'); b.close()
