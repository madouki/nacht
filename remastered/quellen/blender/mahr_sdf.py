# Der Nachtmahr: Schaedel, Kiefer, Hand als weiche Formen (Abstandsfunktionen), per Marching Cubes in Netze
import numpy as np, os
from skimage.measure import marching_cubes
SP=os.path.dirname(os.path.abspath(__file__))
def ell(p,c,r): q=np.sqrt(sum(((p[i]-c[i])/r[i])**2 for i in range(3))); return (q-1)*min(r)
def cap(p,a,b,r0,r1):
    a,b=np.array(a,float),np.array(b,float); d=b-a; t=np.clip(sum((p[i]-a[i])*d[i] for i in range(3))/d.dot(d),0,1); return np.sqrt(sum((p[i]-a[i]-t*d[i])**2 for i in range(3)))-(r0+(r1-r0)*t)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def ssub(a,b,k): return -smin(-a,b,k)
def rausch(p,f): return np.sin(p[0]*f+1.3*np.sin(p[1]*f*.7))*np.sin(p[1]*f*1.1+p[2]*f*.6)*np.sin(p[2]*f+p[0]*f*.4)
def netz(fn,lo,hi,h):
    ax=[np.arange(lo[i],hi[i]+h,h) for i in range(3)]; P=np.meshgrid(*ax,indexing='ij'); D=fn(P); v,f,_,_=marching_cubes(D.astype(np.float32),0,spacing=(h,h,h)); return (v+np.array(lo)).astype(np.float32),f[:,::-1].astype(np.int32)
def schaedel(P):
    p=[np.abs(P[0]),P[1],P[2]]; d=ell(p,(0,.12,.28),(.56,.72,.52)); q=[p[0]/.82,p[1],p[2]]; m=cap(q,(0,-.35,.16),(0,-2.25,-.06),.44,.25)*.85; d=smin(d,m,.22)
    d=smin(d,cap(p,(0,-.5,.62),(0,-1.75,.27),.10,.07),.14); d=smin(d,cap(p,(.24,-.66,.62),(.60,-.10,.50),.13,.10),.10); d=smin(d,cap(p,(.52,-.12,-.02),(.30,-1.35,-.10),.12,.05),.08)
    d=smin(d,cap(p,(.13,-2.15,.0),(.10,-2.52,-.13),.15,.09),.08)
    d=ssub(d,ell(p,(.50,-.46,.27),(.25,.30,.21)),.05); d=ssub(d,ell(p,(.66,.20,.30),(.20,.36,.26)),.10); d=ssub(d,cap(p,(.10,-2.36,.16),(.13,-1.75,.20),.085,.05),.05); d=ssub(d,ell(p,(0,-1.15,-.42),(.21,1.05,.22)),.07); d=ssub(d,ell(p,(.40,-1.15,.10),(.09,.50,.07)),.09)
    d=smin(d,cap(p,(.36,-.70,.14),(.60,-.44,.07),.055,.07),.04)
    for k in range(4): d=ssub(d,cap(p,(.16+.05*k,-.05+.2*k,.85-.02*k),(.05+.10*k,-.55-.2*k,.75-.09*k),.018,.006),.03) # Risse
    return d+.012*rausch(P,9)+.006*rausch(P,21)
def kiefer(P):
    p=[np.abs(P[0]),P[1],P[2]]; d=cap(p,(.46,.05,.12),(.42,-.22,-.28),.13,.15); d=smin(d,cap(p,(.42,-.22,-.28),(.13,-2.05,-.34),.13,.09),.08); d=smin(d,cap(p,(0,-1.95,-.35),(0,-2.3,-.30),.13,.12),.10); return ssub(d,ell(p,(.40,-.05,-.05),(.07,.12,.10)),.05)+.010*rausch(P,10)
FI=[]
for i,(x,l,s) in enumerate(((-.52,.82,-.24),(-.18,1.02,-.08),(.18,1.06,.07),(.52,.88,.24))): a=(x,-.05,-1.0); b=(x+s*.9,-.42,-1.0-l*.72); c=(x+s*1.5,-.66,-1.0-l*1.30); FI.append((a,b,c))
FI.append(((.62,-.05,-.35),(1.02,-.38,-.80),(1.12,-.68,-1.22)))
def hand(P):
    d=ell(P,(0,.0,-.55),(.50,.20,.62)); 
    for i,(a,b,c) in enumerate(FI):
        w=(a[0]*.45,.02,-.10); d=smin(d,cap(P,w,a,.10,.09),.10); d=smin(d,ell(P,a,(.155,.15,.155)),.05); d=smin(d,cap(P,a,b,.095,.080),.05); d=smin(d,ell(P,b,(.125,.12,.125)),.04); d=smin(d,cap(P,b,c,.080,.065),.04); d=smin(d,ell(P,c,(.10,.10,.10)),.03)
    for x in(-.34,0,.34): d=ssub(d,cap(P,(x*.5,-.16,-.25),(x,-.20,-.95),.04,.05),.05)
    return smin(d,ell(P,(0,.02,.0),(.26,.22,.20)),.08)+.008*rausch(P,13)
def brust(P):
    p=[np.abs(P[0]),P[1],P[2]]; d=cap(p,(0,.35,2.1),(0,.62,.6),.22,.24); d=smin(d,cap(p,(0,.62,.6),(0,.30,-2.6),.24,.17),.1)
    for k in range(13): z=2.1-.37*k; y=.35+.27*np.clip((2.1-z)/1.5,0,1)-.32*np.clip((.6-z)/3.2,0,1); d=smin(d,ell(p,(0,y,z),(.30,.27,.13)),.05); d=smin(d,cap(p,(0,y+.1,z),(0,y+.62,z-.16),.09,.04),.05)
    for k in range(6): # Rippen: vorn offen, darin schlaegt das Herz
        z=1.55-.44*k; w=1.22+.26*np.sin((k+.8)/6.2*np.pi)-.05*k; pts=[(.15,.50,z+.12),(w*.72,.52,z+.10),(w,.02,z-.06),(w*.90,-.62,z-.26),(w*.50,-.96,z-.42),(.30+.05*k,-.98,z-.40)]
        Q=[np.array(q) for q in pts]; C=[]
        for i in range(5):
            a,b,c,e=Q[max(0,i-1)],Q[i],Q[i+1],Q[min(5,i+2)]
            for u in (0,.33,.66): C.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-e)*u*u+(3*b-a-3*c+e)*u**3))
        C.append(Q[-1])
        for i in range(len(C)-1): d=smin(d,cap(p,C[i],C[i+1],.105-.045*i/len(C),.105-.045*(i+1)/len(C)),.03)
    d=smin(d,cap(p,(.20,-.72,1.72),(1.55,-.15,2.02),.12,.15),.08); d=smin(d,cap(p,(.18,-.80,1.70),(.20,-1.0,.95),.10,.05),.06); d=smin(d,ell(p,(1.72,.10,1.95),(.42,.40,.36)),.10); d=smin(d,cap(p,(.4,.55,1.9),(1.6,.2,2.0),.16,.18),.12)
    return d+.012*rausch(P,8)
def knochen(l,r0,r1,kn):
    def f(P): d=cap(P,(0,0,0),(0,0,-l),r0,r1); d=smin(d,ell(P,(0,0,0),(kn,kn,kn)),.12); d=smin(d,ell(P,(.12,0,-l),(kn*.72,kn*.72,kn*.72)),.10); d=smin(d,ell(P,(-.12,0,-l),(kn*.72,kn*.72,kn*.72)),.10); return d+.012*rausch(P,9)
    return f
def unterarm(P): d=cap(P,(-.13,0,0),(-.16,0,-3.1),.14,.10); d=smin(d,cap(P,(.13,.02,0),(.17,-.02,-3.1),.12,.13),.03); d=smin(d,ell(P,(0,.10,.05),(.28,.26,.30)),.08); d=smin(d,ell(P,(0,0,-3.15),(.27,.18,.18)),.08); return d+.010*rausch(P,10)
O={}
for n,f,lo,hi,h in(('schaedel',schaedel,(-.85,-2.75,-.55),(.85,1.0,1.05),.036),('kiefer',kiefer,(-.72,-2.55,-.62),(.72,.35,.40),.040),('hand',hand,(-1.1,-1.0,-2.75),(1.4,.4,.35),.040),('brust',brust,(-2.3,-1.25,-2.9),(2.3,1.55,2.55),.054),('ober',knochen(3.0,.17,.15,.30),(-.5,-.5,-3.4),(.5,.5,.45),.052),('unter',unterarm,(-.5,-.4,-3.5),(.5,.5,.5),.050)):
    v,t=netz(f,lo,hi,h); O[n+'_v'],O[n+'_f']=v,t; print(n,len(v))
O['fi']=np.array(FI); np.savez(SP+'/mahr.npz',**O)
