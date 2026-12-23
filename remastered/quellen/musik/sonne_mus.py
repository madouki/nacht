# "Die Goldene Stadt": h-Moll / D-Dur, 80 BPM. Harfe und einsames Horn, dann singen die Streicher, zuletzt Chor, Orgel und Blech
BPM=80; q=60/BPM; bar=4*q; e8=q/2
CH={'Bm':[47,50,54],'G':[43,47,50],'D':[50,54,57],'A':[45,49,52],'Em':[52,55,59],'F#7':[42,46,52],'F#m':[42,49,54]}
A='66 . . . 71 . 73 .|74 . . . 73 . 71 .|69 . . . 66 . 69 .|64 . . . . . 66 67|66 . . . 71 . 73 .|74 . . 76 78 . 74 .|76 . . 74 73 . 71 .|70 . . . . . 73 .'.split('|')
B='78 . . . 76 . 74 .|76 . . 73 69 . . .|74 . . . 73 . 71 .|73 . . . 66 . . .|71 . 74 . 79 . 78 .|78 . . . 74 . 69 .|67 . 71 . 76 . 74 .|73 . . . . . 76 .'.split('|')
C='83 . . . 81 . 78 .|79 . . . 78 . 74 .|81 . . . 78 . 74 .|76 . . . 73 . 76 .|79 . 78 . 79 . 83 .|81 . . . 76 . 81 .|83 . . . 78 . . .|71 . . . . . . .'.split('|')
P=('Bm G D A Bm G Em F#7 '+'D A Bm F#m G D Em A '+'Bm G D A G A Bm Bm').split(); M=A+B+C; S=[0]*8+[1]*8+[2]*8; assert len(M)==len(P)==24
EVENTS=[]; add=lambda b,a,m,t,d,v:EVENTS.append((b,a,m,t,d,v)); L=[];cur=None
for b,s in enumerate(M):
    T=s.split(); assert len(T)==8,(b,s)
    for k,x in enumerate(T):
        t=b*bar+k*e8
        if x=='.': cur[1]=t+e8-cur[0]
        else: cur=[t,e8,int(x),b]; L.append(cur)
for t,d,m,b in L:
    s=S[b]
    if s==0: add('hn','sing',m-12,t,d,1.2); (b>3 and add('ob','sing',m,t,d,.8))
    elif s==1: add('vl','sing',m,t,d,1.2); add('vc','sing',m-12,t,d,.8); (b>11 and add('ob','sing',m,t,d,.6))
    else: add('vl','sing',m,t,d,1.25); add('ch','sing',m-12 if m>78 else m,t,d,1.25); add('hn','sing',m-12,t,d,1); add('tp','sing',m-12,t,d,1.1)
vo=[54,59,62]
for b,c in enumerate(P):
    t=b*bar; X=CH[c]; r=X[0]; r=r-12 if r>45 else r; s=S[b]
    vo=min((sorted(n+x+(12 if i<v else 0) for i,n in enumerate(X)) for v in range(3) for x in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-60))
    up=[r+12]+vo+[vo[0]+12,vo[1]+12]
    for k in range(8): add('hp','spi',up[(0,1,2,3,4,3,2,1)[k]]+(12 if s==0 else 0),t+k*e8,.8,.75 if s<2 else .6)
    if s==0: [add('va','leg',n,t,bar,.6) for n in vo]; (b%2==0 and add('ce','spi',vo[2]+24,t+q*2,1,.5)); [add('ch','leg',n,t,bar,.35) for n in vo if b>3]
    else: [add('va','leg',n,t,bar,.9) for n in vo]; [add('ch','leg',n,t,bar,.6 if s==1 else .9) for n in vo]; add('cb','spi',r,t,bar*.9,1); add('vc','spi',r,t+q*2,.6,.8)
    if s==2:
        [add('or','leg',n,t,bar,.8) for n in [r]+vo]; add('ti','spi',38 if c in('D','Bm','G') else 45,t,.8,1.1); add('ti','spi',45,t+3*q,.4,.7); add('dr','spi',36,t,.3,.8); add('dr','spi',38,t+2*q,.3,.45)
        for k in range(16): add('va','spi',vo[(0,1,2,1)[k%4]]+(12 if k%8>3 else 0),t+k*q/4,.12,.55)
    elif s==1: add('ti','spi',38,t,.6,.6)
    if b%8==7: [add('ti','spi',45,t+2*q+k*q/4,.2,.3+.09*k) for k in range(8)]; add('cy','swell',0,t+2*q,2*q,.4)
    if b%4==0: add('be','spi',59 if s!=1 else 62,t,3,.9)
    if b in(8,16): add('cy','spi',0,t,2,.35)
LINE=[tuple(l[:3]) for l in L]
D=lambda x:10**(x/20)
TARGET={'hn':D(-19.5),'ob':D(-22),'vl':D(-18.5),'vc':D(-21),'ch':D(-20.5),'tp':D(-23),'hp':D(-22),'va':D(-23.5),'ce':D(-27),'cb':D(-23),'or':D(-24),'ti':D(-25),'dr':D(-26),'cy':D(-31),'be':D(-26)}
