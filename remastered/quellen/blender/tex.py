import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT
from scipy.spatial import cKDTree
rng=np.random.default_rng(1691)
def fbm(n,beta=2.0,lo=1,seed=0):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1
    a=np.where(k<lo,0,k**(-beta/2)); s=np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*a).real
    return (s-s.mean())/s.std()
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    l=np.sqrt(dx*dx+dy*dy+1); return np.stack([-dx/l,dy/l,1/l],-1)*.5+.5   # Bild-y nach unten, OpenGL-Normalen
def save(a,name,q=86): Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(name,quality=q,method=6)
def col(*c): return np.array(c)/255.
def cells(n,rows,widths,gap,rnd):
    """Quadermauer: Abstand zur Fuge und Stein-Nummer je Pixel, kachelbar"""
    d=np.zeros((n,n)); idx=np.zeros((n,n),int); rh=n//rows; k=0
    yy,xx=np.mgrid[0:rh,0:n]
    for r in range(rows):
        w=np.array(widths[r%len(widths)],float); w=w/w.sum()*n; e=np.r_[0,np.cumsum(w)]; off=int(rnd.integers(0,n))
        X=(xx+off)%n; i=np.clip(np.searchsorted(e,X,side='right')-1,0,len(w)-1)
        dx=np.minimum(X-e[i],e[i+1]-X); dy=np.minimum(yy,rh-1-yy)
        c=14.; a,b=np.maximum(c-dx,0),np.maximum(c-dy,0); dd=np.where((dx<c)&(dy<c),c-np.hypot(a,b),np.minimum(dx,dy))
        d[r*rh:(r+1)*rh]=dd; idx[r*rh:(r+1)*rh]=k+i; k+=len(w)
    return d-gap,idx,k
N=1024
# ---- Mauer: 4 x 4 Einheiten
warp=fbm(N,2.4,3,5)*2.2
d,i,k=cells(N,8,[[3,2,2.6,2.2],[2,2.8,2.2,3],[2.6,2.2,3.1,2]],3,rng)
yy,xx=np.mgrid[0:N,0:N]; sy=(yy+warp).astype(int)%N; sx=(xx+np.roll(warp,300,0)).astype(int)%N
d,i=d[sy,sx],i[sy,sx]
bev=np.clip(d/9,0,1); bev=bev*bev*(3-2*bev)
big,fine,pit=fbm(N,2.6,2,1),fbm(N,1.5,12,2),fbm(N,1.1,40,3)
tilt=rng.normal(size=k)[i]; chips=np.clip(fbm(N,1.9,10,8)-1.35,0,1)
crack=np.exp(-(fbm(N,2.7,2,9)/.018)**2)*(fbm(N,2.4,2,10)>.5)
h=bev*(1+.12*tilt)+.09*big*bev+.05*fine+.02*pit-.45*chips*bev-.35*G(crack,.7)*bev
ao=np.clip(.35+.65*np.clip((h-G(h,14))*1.6+.75,0,1),0,1)
tone=(.86+.17*rng.normal(size=k)[i]+.10*big+.07*fine)[...,None]
hue=(rng.random(k)[i])[...,None]
base=col(118,110,122)*(1-hue)+col(128,112,100)*hue
soot=np.clip(fbm(N,2.8,2,21)*.5+.3,0,1)[...,None]
c=base*tone*(1-.35*soot); c=c*bev[...,None]+col(38,34,40)*(1-bev[...,None])
save(c*ao[...,None],'wall_c.webp'); save(normal(h,5.5),'wall_n.webp',90)
# ---- Boden: polierter Marmor, 4 x 4 Platten auf 4 Einheiten
n=N//4; fx,fy=xx%n,yy%n; d=np.minimum(np.minimum(fx,n-1-fx),np.minimum(fy,n-1-fy)).astype(float); ch=((xx//n+yy//n)%2)
bev=np.clip((d-1.5)/4,0,1)
v=np.abs(fbm(N,3.0,2,31)+.25*fbm(N,2.0,8,32)); vein=np.exp(-(v/.05)**2)*.8+np.exp(-(v/.25)**2)*.2
v2=np.abs(fbm(N,2.8,3,33)); vein2=np.exp(-(v2/.035)**2)
cl=fbm(N,2.6,3,34)
A=col(46,40,54)*(1+.16*cl[...,None])+col(150,130,120)*(vein*.35)[...,None]
B=col(112,98,100)*(1+.10*cl[...,None])-col(60,50,46)*(vein2*.55)[...,None]
c=np.where(ch[...,None]==1,A,B)*(.9+.1*rng.normal(size=16)[(xx//n)+(yy//n)*4])[...,None]
med=np.hypot(fx-n/2,fy-n/2)/n
gold=((np.abs(d-16)<2.2))[...,None]; c=np.where(gold&(ch[...,None]==1),col(150,112,56),c)
c=c*bev[...,None]+col(16,13,18)*(1-bev[...,None])
wear=np.clip(fbm(N,2.2,3,35)*.22+.35,0,1); scr=np.clip(fbm(N,1.2,30,36)-1.6,0,1)
save(c,'floor_c.webp'); save(np.repeat(np.clip(.16+.32*wear+.25*scr+(1-bev)*.6,0,1)[...,None],3,-1),'floor_r.webp',80)
save(normal(bev*1.0+.05*cl+.015*pit-.06*scr,2.2),'floor_n.webp',90)
# ---- behauener Sandstein fuer Saeulen, Simse, Figuren
M=512; f1,f2,f3=fbm(M,2.2,2,41),fbm(M,1.4,10,42),fbm(M,1.0,40,43); pits=np.clip(fbm(M,1.7,14,44)-1.7,0,1)
c=col(150,138,138)*(1+.12*f1+.09*f2)[...,None]*(1-.6*pits)[...,None]
save(c,'trim_c.webp'); save(normal(.25*f1+.10*f2+.05*f3-.6*pits,2.2),'trim_n.webp',88)
# ---- Teppich
yy,xx=np.mgrid[0:512,0:512]; u=(xx/512)*2-1; vv=yy/512
weave=.86+.10*np.sin(xx*1.9)*np.sin(yy*1.9)+.06*fbm(512,1.0,30,51)
s=np.abs(((xx/128)%1)*2-1)+np.abs(((yy/128)%1)*2-1); orn=((np.abs(s-1)<.07)|(s<.22)|(np.abs(s-.45)<.05))
c=np.where(orn[...,None],col(120,74,30),col(104,12,20)); 
e=np.minimum(yy,511-yy); c=np.where(((e>18)&(e<34))[...,None],col(186,134,54),c); c=np.where((e<=18)[...,None],col(58,6,14),c)
save(c*weave[...,None],'carpet_c.webp')
# ---- Buntglasfenster 512 x 1024: Rosette, Mond und Strahlen, bleigefasst
W,H=512,1024; yy,xx=np.mgrid[0:H,0:W]; X=(xx-W/2)/(W/2); Y=(yy-W/2)/(W/2)
def arch(X,Y): r=1.62; return np.where(Y>0,1-np.abs(X),np.minimum(r-np.hypot(X-(1-r)*-1*-1,Y),r-np.hypot(X+(1-r),Y)))
inside=np.where(Y>0,1-np.abs(X),r_ if (r_:=None) else np.minimum(1.62-np.hypot(X+.62,Y),1.62-np.hypot(X-.62,Y)))
P=[]; C=[]
pal=dict(b=(30,70,200),c=(40,150,210),r=(205,24,40),g=(240,178,50),v=(110,40,180),w=(240,226,190),e=(24,130,90),d=(14,26,96))
def ring(cx,cy,r,n,k,ph=0): 
    for j in range(n): a=2*np.pi*(j+ph)/n; P.append((cx+r*np.cos(a),cy+r*np.sin(a))); C.append(pal[k if isinstance(k,str) and len(k)==1 else k[j%len(k)]])
ring(0,-.18,0,1,'g'); ring(0,-.18,.24,8,'r'); ring(0,-.18,.44,12,'gb',.5); ring(0,-.18,.66,16,'vc')
for r in range(24):
    for q in range(7):
        x=(q-3+(r%2)*.5)*.29; y=.62+r*.108
        dia=(np.abs(x)/.62+np.abs(((y-.7)%1.15)-.575)/.5)
        k='w' if dia<.28 else 'r' if dia<.62 else 'g' if dia<.8 else ('b' if (r+q)%3 else 'c') if abs(x)<.72 else ('d' if r%2 else 'v')
        P.append((x+rng.normal()*.012,y+rng.normal()*.012)); C.append(pal[k])
for x in np.linspace(-.8,.8,6):
    for y in np.linspace(-1.2,-.85,3): P.append((x,y)); C.append(pal['d'])
D,I=cKDTree(P).query(np.stack([X.ravel(),Y.ravel()],-1),k=2)
edge=(D[:,1]-D[:,0]).reshape(H,W); I=I[:,0].reshape(H,W); C=np.array(C)/255.
g=np.zeros((H,W)); nn=fbm(1024,1.8,6,61)[:, :512]; n2=fbm(1024,2.6,2,62)[:, :512]
c=C[I]*(.82+.16*nn+.16*n2+.12*rng.normal(size=len(C))[I])[...,None]
lead=np.clip((edge-.018)/.014,0,1)*np.clip((inside-.05)/.02,0,1)
bars=(np.abs(X)>.012)&(np.abs(((Y-.62)%.62))>.012)
c=c*(lead*np.where(Y>.5,bars,True))[...,None]
save(c,'glass.webp',88)
