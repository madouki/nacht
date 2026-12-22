# "Turm aus Licht": Walzer in d-Moll fuer Glasturm und Leuchtersaal, Leitthema d-e-f, steigt im Schlussteil nach e-Moll
BPM=138; q=60/BPM; bar=3*q; e8=q/2
CH={'Dm':[50,53,57],'A':[45,49,52],'A7':[45,49,52,55],'F':[41,45,48],'C':[48,52,55],'Gm':[43,46,50],'Bb':[46,50,53],'E0':[40,43,46],'B':[47,51,54],'Em':[40,43,47],'G':[43,47,50],'D':[50,54,57],'Am':[45,48,52],'F#0':[42,45,48]}
P='Dm A F C Gm Dm E0 A Dm A F C Gm Dm A7 Dm Bb F Gm Dm Bb F C A Dm Bb F C Gm Dm A7 B Em B G D Am Em F#0 B C G Am Em F C A7 A7'.split()
M='''74 . 76 . 77 .|76 . . . 73 .|77 . 79 . 81 .|79 . . . 76 .|82 . 81 . 79 .|81 . . . 77 .|79 . 77 . 76 .|73 . . 69 71 73|74 . 76 . 77 .|81 . . 79 76 73|77 . 79 . 81 .|84 . . . 79 .|82 . 86 . 82 .|81 . 77 . 74 .|76 . 79 . 73 .|74 . . . . .
|86 . . 84 82 .|81 . . 82 84 .|82 . . 81 79 .|77 . . 79 81 .|86 . . 88 89 .|89 . . 88 84 .|88 . . 86 84 .|85 . . 88 85 .|89 . 88 86 . 81|86 . 84 82 . 77|84 . 82 81 . 77|79 . 81 . 84 .|86 . 87 86 84 82|81 . 86 . 89 .|88 . 86 . 85 .|87 . . . 83 .
|88 . 90 . 91 .|90 . . . 87 .|91 . 93 . 95 .|93 . . . 90 .|96 . 95 . 93 .|95 . . . 91 .|93 . 91 . 90 .|87 . . 83 85 87|88 . . 86 84 .|86 . . 83 79 .|84 . . 83 81 .|83 . . 79 76 .|81 . . 84 89 .|88 . . 84 79 .|85 . 88 . 91 .|88 . 85 81 79 76'''.replace('\n','').split('|')
assert len(P)==48 and len(M)==48
EVENTS=[]; add=lambda b,a,m,t,d,v:EVENTS.append((b,a,m,t,d,v)); LINE=[]
for b,s in enumerate(M):
    T=s.split(); assert len(T)==6,(b,s)
    for k,x in enumerate(T):
        if x=='.': LINE[-1][1]+=e8
        else: LINE.append([b*bar+k*e8,e8,int(x),b])
for t,d,m,b in LINE:
    if b<8: add('so','sing',m,t,d,.8); add('ce','spi',m+12,t,1,.7)
    elif b<16: add('so','sing',m,t,d,1); add('vl','sing',m-12 if m>79 else m,t,d,.55); add('ce','spi',m+12,t,1,.5)
    elif b<32: add('vl','sing',m,t,d,1.25); add('so','sing',m,t,d,.8); add('ch','sing',m-12,t,d,.35)
    else: add('vl','sing',m,t,d,1.25); add('so','sing',m-12,t,d,.9); add('tp','sing',m-12,t,d,1); add('ch','sing',m-12,t,d,.8)
vo=[62,65,69]
for b,c in enumerate(P):
    t=b*bar; C=CH[c]; R0=C[0]; R0=R0-12 if R0>45 else R0; sec=0 if b<16 else 1 if b<32 else 2; full=b>=8
    best=min((sorted(n+s+(12 if i<v else 0) for i,n in enumerate(C[:3])) for v in range(3) for s in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-65)); vo=best
    # Harfe und Celesta: aufsteigende Glasperlen, jede Stufe wie eine Stufe der Treppe
    ar=[R0+12]+best+[best[0]+12,best[1]+12]; [add('hp','spi',n,t+k*e8,1.2,.9 if k==0 else .6) for k,n in enumerate(ar)]
    if sec: [add('ce','spi',best[(k*2)%3]+12+12*(k//3),t+k*e8+e8/2,.8,.28) for k in range(6)]
    # Walzerbegleitung: Bass auf eins, Nachschlag auf zwei und drei
    add('pz','spi',R0,t,.6,1); [add('pz','spi',n,t+k*q,.4,.42) for k in (1,2) for n in best]
    if full: add('vc','leg',R0 if R0>=36 else R0+12,t,bar*.98,.8); [add('va','leg',n,t,bar,.5) for n in best]
    if full: nxt=CH[P[(b+1)%48]][0]; add('va','sing',best[2] if b%2 else best[0],t,q*2,.7); add('va','sing',best[1],t+2*q,q,.6)
    if b>=12 : [add('ch','leg',n,t,bar,.5 if sec<2 else .75) for n in best]
    if sec==1 and b%2==0: add('hn','sing',best[0]-12 if best[0]>60 else best[0],t,bar*1.9,.7)
    if sec==2: [add('or','leg',n,t,bar*.97,.7) for n in [R0+12]+best]; [add('hn','mar',n-12,t+k*q,q*.5,.5) for k in (1,2) for n in best]; add('lb','mar',R0,t,q*1.6,1); add('lb','mar',R0+7 if b%2 else R0,t+2*q,q*.7,.6); [add('vc','spi',R0+12 if k%2 else R0+0,t+k*e8,.16,.8 if k==0 else .45) for k in range(6)]
    if sec>0: add('ti','spi',R0 if R0>=38 else R0+12,t,.8,.7 if sec==1 else 1)
    if sec==2: add('ti','spi',R0 if R0>=38 else R0+12,t+2*q,.8,.6)
    if b in (7,15,31,39,47): [add('ti','spi',45,t+bar*.33+k*e8/3,.3,.2+.7*k/12) for k in range(12)]; add('cy','swell',49,t+bar,bar*.66,.5)
    if b in (0,16,32,40): add('cy','spi',49,t,2,.22 if b else .10); 
    if b%4==0: add('be','spi',best[0]+12,t,2,.8)
D=lambda x:10**(x/20)
TARGET={'so':D(-19.5),'vl':D(-17.5),'va':D(-27),'vc':D(-25),'hn':D(-27),'tp':D(-25),'ch':D(-24),'hp':D(-24),'or':D(-28),'lb':D(-25),'ti':D(-26),'be':D(-32),'ce':D(-27),'pz':D(-25),'cy':D(-33)}
