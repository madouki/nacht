# "Die Puppengasse": a-Moll-Walzer, 156 BPM. Spieluhr allein, dann Strassenorchester, zuletzt der ganze Ballsaal ausser Rand und Band
BPM=156; q=60/BPM; bar=3*q; e8=q/2
CH={'Am':[45,48,52],'E7':[40,47,50,56],'Dm':[50,53,57],'Bo':[47,50,53],'C':[48,52,55],'G':[43,47,50],'F':[41,45,48],'D7':[50,54,60],'E':[40,47,56]}
A='69 . 72 . 76 .|81 . . . 76 .|80 . 76 . 71 .|74 . . . 71 .|77 . 74 . 69 .|72 . . . 76 .|74 . 71 . 65 .|64 . . . 68 .|69 . 72 . 76 .|81 . 83 . 84 .|79 . 76 . 72 .|74 . . . 79 .|81 . 77 . 72 .|74 . 77 . 81 .|80 . 76 . 71 .|69 . . . . .'.split('|')
B='76 . . 77 79 .|77 . 74 . 71 .|72 . . 74 76 .|71 . 68 . 64 .|69 . . 72 77 .|76 . 72 . 67 .|78 . 74 . 69 .|79 . . . . .|84 . . 83 84 .|83 . 79 . 77 .|76 . . 77 76 .|76 . 71 . 68 .|81 . . 79 77 .|74 . 77 . 81 .|83 . 80 . 76 .|81 . . . . .'.split('|')
C='81 . 80 81 84 .|81 . . . 77 .|86 . 84 . 81 .|80 . . . 76 .|88 . 86 84 83 .|84 . . . 81 .|83 . 81 . 77 .|80 . 83 . 88 .|81 . 80 81 84 .|89 . . . 84 .|86 . 84 . 81 .|88 . . . 80 .|84 . 83 . 81 .|77 . 81 . 86 .|83 . 80 . 76 .|81 . . . . .'.split('|')
PA='Am Am E7 E7 Dm Am Bo E7 Am Am C G F Dm E7 Am'.split(); PB='C G Am E F C D7 G C G Am E F Dm E7 Am'.split(); PC='Am F Dm E7 Am F Bo E7 Am F Dm E7 Am Dm E7 Am'.split()
SECT=[(A,PA,0),(B,PB,1),(A,PA,2),(C,PC,3)]
M=[];P=[];S=[]
for m,p,s in SECT: assert len(m)==len(p)==16; M+=m;P+=p;S+=[s]*16
EVENTS=[]; add=lambda b,a,m,t,d,v:EVENTS.append((b,a,m,t,d,v)); L=[];cur=None
for b,s in enumerate(M):
    T=s.split(); assert len(T)==6,(b,s)
    for k,x in enumerate(T):
        t=b*bar+k*e8
        if x=='.':
            if cur: cur[1]=t+e8-cur[0]
        else: cur=[t,e8,int(x),b]; L.append(cur)
for t,d,m,b in L:
    s=S[b]; h=b%16
    if s==0: add('ce','spi',m+12,t,.5,1.5); add('ce','spi',m,t,.4,.7); (h>7 and add('kl','sing',m,t,d,.8))
    elif s==1: add('vl','sing',m,t,d,1.15); add('ob','sing',m,t,d,.7); (h>7 and add('hn','sing',m-12,t,d,.8))
    elif s==2: add('vc','sing',m-12,t,d,1.25); add('kl','sing',m,t,d,.8); add('ce','spi',m+12,t,.4,.8); (h>7 and add('vl','sing',m+12,t,d,1))
    else: add('vl','sing',m,t,d,1.35); add('tp','sing',m-12,t,d,1.15); add('hn','sing',m-12,t,d,.9); add('ch','sing',m-12,t,d,.9); add('ce','spi',m+12,t,.3,.8)
vo=[57,60,64]
for b,c in enumerate(P):
    t=b*bar; X=CH[c]; r=X[0]; r=r-12 if r>45 else r; five=r+(6 if c=='Bo' else 7); s=S[b]; h=b%16; Y=X[-3:]
    vo=min((sorted(n+x+(12 if i<v else 0) for i,n in enumerate(Y)) for v in range(3) for x in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-61))
    up=vo+[vo[0]+12]; bass=r if b%2==0 else five
    if s==0:
        add('pz','spi',bass+12,t,.3,.8); [add('pz','spi',n,t+k*q,.2,.55) for k in(1,2) for n in vo]
        for k in range(6): add('ce','spi',up[(0,2,1,3,1,2)[k]]+12,t+k*e8,.3,.45)
        add('dr','spi',76,t,.08,.5); [add('dr','spi',77,t+k*q,.08,.28) for k in(1,2)]
    else:
        add('vc','spi',bass,t,.3,1.1); add('lb','mar',bass,t,q*.8,.9 if s!=3 else 1.15); [add('va','spi',n,t+k*q,.2,.85) for k in(1,2) for n in vo]; [add('pz','spi',n+12,t+k*q,.2,.5) for k in(1,2) for n in vo[1:]]
        add('dr','spi',36,t,.2,.7 if s!=3 else .95); [add('dr','spi',38,t+k*q,.15,.30 if s!=3 else .5) for k in(1,2)]; [add('dr','spi',42,t+k*e8,.1,.26 if k%2==0 else .14) for k in range(6)]
        add('dr','spi',76,t+q,.08,.25); add('dr','spi',77,t+2*q,.08,.2)
    if s in(1,2): 
        for k in range(6): add('ce' if s==1 else 'pz','spi',up[(0,1,2,3,2,1)[k]]+12,t+k*e8,.25,.5)
    if s==3:
        [add('hn','mar',n,t+k*q,.18,.8) for k in(1,2) for n in vo]; [add('ch','leg',n,t,bar,.5) for n in vo]; add('tk','spi',38 if c!='E7' else 40,t,.4,1); (b%2 and add('tk','spi',45,t+2*q,.3,.7))
        for k in range(6): add('va','spi',up[(0,1,2,3,2,1)[k]],t+k*e8,.14,.7)
    if s==2 and h>7: [add('va','leg',n+12,t,bar,.5) for n in vo]; [add('ch','leg',n,t,bar,.35) for n in vo]
    if h==15: [add('ti','spi',45,t+q+k*q/4,.2,.35+.08*k) for k in range(8)]; [add('dr','spi',38,t+2*q+k*q/4,.1,.3+.12*k) for k in range(4)]
    if h in(0,8): add('be','spi',57 if s in(0,2,3) else 60,t,2,.8); (s and add('cy','spi',0,t,1,.12 if s!=3 else .2)); (s and add('ti','spi',45,t,.6,.9))
LINE=[tuple(l[:3]) for l in L]
D=lambda x:10**(x/20)
TARGET={'vc':D(-20.5),'kl':D(-24),'ob':D(-22),'hn':D(-23),'vl':D(-19),'tp':D(-23.5),'ch':D(-24),'be':D(-28),'ce':D(-21.5),'pz':D(-24.5),'va':D(-25),'lb':D(-24),'dr':D(-23),'tk':D(-25),'ti':D(-27),'cy':D(-33)}
