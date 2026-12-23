# "Der Uhrturm": d-Moll, 140 BPM. Celesta und Pizzicato laufen wie ein Raederwerk, Holzblock tickt, Celli und Hoerner tragen eine lange Melodie, Glocken schlagen die Stunde
BPM=140; q=60/BPM; bar=4*q; e8=q/2
CH={'Dm':[50,53,57],'Bb':[46,50,53],'C':[48,52,55],'Gm':[43,46,50],'A7':[45,49,55],'F':[41,45,48],'Eo':[40,46,55],'Am':[45,48,52]}
A='''62 . . 65 69 . . 67|65 . 64 . 62 . . .|65 . . 67 70 . . 69|67 . 64 . 67 . . .|70 . . 69 67 . 62 .|69 . . 67 65 . 62 .|64 . 65 67 69 . 73 .|69 . . . 64 . 61 .'''.split('|')
A2=A[:6]+['61 . 64 67 70 . 69 67','62 . . . 69 . . .']
B='''72 . . 77 76 . 74 72|74 . 72 . 67 . . .|70 . . 74 79 . 77 74|77 . 74 . 69 . . .|74 . . 77 82 . 81 79|81 . 77 . 72 . . .|76 . 79 82 81 . 79 76|77 76 73 . 69 . . .'''.split('|')
C='''82 . . 81 82 . 77 .|79 . . 77 79 . 84 .|81 . . 79 76 . 72 .|77 . 81 . 86 . . .|82 . . 81 79 . 74 .|79 . . 81 82 . 79 .|81 . 84 . 81 . 77 .|81 . 79 . 76 . 73 .'''.split('|')
T_='''74 . . . . . . .|69 . . . . . . .|77 . . . . . . .|76 . . . 69 . . .|74 . . . 77 . . .|81 . . . 79 . . .|77 . . . 76 . . .|73 . . . 76 . 81 .'''.split('|')
PA='Dm Dm Bb C Gm Dm A7 A7'.split(); PA2='Dm Dm Bb C Gm Dm A7 Dm'.split(); PB='F C Gm Dm Bb F Eo A7'.split(); PC='Bb C Am Dm Gm C F A7'.split(); PT='Dm Am Bb A7 Gm Dm Bb A7'.split()
SECT=[(A,PA,0),(A2,PA2,1),(B,PB,2),(C,PC,3),(T_,PT,4),(A2,PA2,5),(C,PC,6)]
M=[];P=[];S=[]
for m,p,s in SECT: M+=m;P+=p;S+=[s]*8
assert len(M)==len(P)==56
EVENTS=[]; add=lambda b,a,m,t,d,v:EVENTS.append((b,a,m,t,d,v)); L=[];cur=None
for b,s in enumerate(M):
    T=s.split(); assert len(T)==8,(b,s)
    for k,x in enumerate(T):
        t=b*bar+k*e8
        if x=='.':
            if cur: cur[1]=t+e8-cur[0]
        else: cur=[t,e8,int(x),b]; L.append(cur)
for t,d,m,b in L:
    s=S[b]
    if s==0: add('vc','sing',m,t,d,1.2); add('kl','sing',m,t,d,.5)
    elif s==1: add('ob','sing',m+12,t,d,1); add('vc','sing',m,t,d,1); add('hn','sing',m,t,d,.6)
    elif s==2: add('vl','sing',m,t,d,1.15); add('hn','sing',m-12,t,d,.9)
    elif s==3: add('vl','sing',m,t,d,1.2); add('tp','sing',m-12,t,d,1); add('ch','sing',m-12,t,d,.8)
    elif s==4: add('be','spi',m-12,t,d,1.2); add('ob','sing',m,t,d,.8); add('ch','sing',m-12,t,d,.55)
    elif s==5: add('vl','sing',m+12,t,d,1.2); add('hn','sing',m,t,d,1.1); add('tp','sing',m,t,d,.8); add('vc','sing',m,t,d,.8)
    else: add('vl','sing',m,t,d,1.35); add('tp','sing',m-12,t,d,1.2); add('hn','sing',m-12,t,d,1); add('ch','sing',m,t,d,1); add('ce','spi',m+12,t,.3,1)
vo=[57,62,65]
for b,c in enumerate(P):
    t=b*bar; X=CH[c]; r=X[0]; r=r-12 if r>45 else r; s=S[b]; five=r+(6 if c=='Eo' else 7)
    vo=min((sorted(n+x+(12 if i<v else 0) for i,n in enumerate(X)) for v in range(3) for x in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-62))
    up=vo+[vo[0]+12]; gross=s in(3,5,6)
    # Raederwerk: Celesta in Achteln gegen Pizzicato, versetzt wie zwei Zahnkraenze
    for k in range(8):
        add('ce','spi',up[(0,2,1,3,2,1,3,1)[k]]+12,t+k*e8,.3,.9 if k%4==0 else .6)
        if s!=4 or k%2==0: add('pz','spi',(r+12 if k in(0,5) else five+12 if k in(3,) else vo[k%3]),t+k*e8,.2,1 if k in(0,3,5) else .5)
    if s in(2,3,5,6):
        for k in range(8): [add('va','spi',n,t+k*e8,.16,1 if k in(0,3,6) else .6) for n in vo[:2]]
    if s!=4:
        for k,n in((0,r),(3,r),(4,five),(6,r)) if gross else ((0,r),(4,five)): add('vc','spi',n,t+k*e8,.24 if gross else .4,1)
    else: add('vc','leg',r+12,t,bar,.8); [add('va','leg',n,t,bar,.6) for n in vo]
    if gross: [add('lb','mar',n,t+k*e8,q*.7,1) for k,n in((0,r),(3,r),(6,five))]; [add('hn','mar',n,t+k*e8,.18,.6) for k in(2,5) for n in vo[1:]]; [add('ch','leg',n,t,bar,.5) for n in vo]
    # Ticken und Schlagwerk
    for k in range(8):
        if k%2==0 or s in(2,3,5,6): add('dr','spi',76 if k%4==0 else 77,t+k*e8,.08,.62 if k%2==0 else .3)
    if s in(1,2,3,5,6):
        for k in((0,3,4) if not gross else (0,3,4,6)): add('dr','spi',36,t+k*e8,.2,.8 if k in(0,4) else .45)
        [add('dr','spi',38,t+k*q,.2,.34 if not gross else .62) for k in(1,3)]
        for k in range(8): add('dr','spi',42,t+k*e8,.1,.24 if k%2 else .34)
    if gross: [add('tk','spi',n,t+k*e8,.3,.9) for k,n in((0,38),(3,38),(4,45),(6,38))]
    if b%8==7: [add('ti','spi',(45 if c=='A7' else 38),t+2*q+k*q/4,.2,.4+.08*k) for k in range(8)]; [add('dr','spi',38,t+3*q+k*q/4,.1,.3+.15*k) for k in range(4)]
    if b%8==0: add('ti','spi',38,t,.8,1); add('be','spi',62 if s!=2 else 65,t,2,1); (add('cy','spi',0,t,1,.16 if gross or s==2 else .08))
    if b%4==0 and s in(0,1): add('be','spi',50,t,2,.5)
LINE=[tuple(l[:3]) for l in L]
D=lambda x:10**(x/20)
TARGET={'vc':D(-20.5),'kl':D(-26),'ob':D(-20.2),'hn':D(-23),'vl':D(-19),'tp':D(-23.5),'ch':D(-24),'be':D(-27),'ce':D(-24),'pz':D(-25.5),'va':D(-26),'lb':D(-24.5),'dr':D(-22),'tk':D(-25),'ti':D(-26),'cy':D(-32)}
