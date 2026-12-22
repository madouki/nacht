# "Der Nachtmahr": Endkampf, d-phrygisch, 156 BPM. Das Leitthema d-e-f erscheint verdunkelt als d-es-d
BPM=156; q=60/BPM; bar=4*q; e8=q/2; s16=q/4
CH={'Dm':[50,53,57],'Bb':[46,50,53],'Gm':[43,46,50],'A':[45,49,52],'F':[41,45,48],'C':[48,52,55],'Eb':[51,55,58],'E0':[40,43,46],'Am':[45,48,52]}
P=('Dm Dm Eb Dm Dm Bb Eb A '+'Dm Bb Gm A Dm Bb Gm A Dm F C Gm Eb Dm E0 A '+'Bb C Am Dm Gm Dm E0 A '+'Dm Bb Gm A Dm Eb E0 A '+'Gm Dm Eb Bb Gm Am Bb A Dm Eb Dm C Bb Eb E0 A Dm Bb Eb A Gm Eb E0 A').split()
M='''62 . . 63 62 . 57 .|. . . . 57 . 60 .|63 . . 62 60 . 58 .|57 . . . . . . .|62 . . 63 62 . 65 .|. . . . 65 . 67 .|70 . . 67 65 . 63 .|61 . 64 . 67 . 69 .
|74 . . 75 74 . 69 .|77 . . 76 74 . 70 .|79 . . 77 75 . 74 .|73 . . 76 81 . . .|81 . . 82 81 . 77 .|86 . . 84 82 . 77 .|82 . 81 . 79 . 77 .|76 . 73 . 69 . 73 76
|74 . . 75 74 . 81 .|84 . . 82 81 . 77 .|79 . . 81 82 . 84 .|86 . . 84 82 . 79 .|87 . . 86 82 . 79 .|86 . . 81 77 . 74 .|76 . 79 . 82 . 85 .|81 . . 79 76 . 73 .
|74 . . . 77 . . .|76 . . . 79 . . .|81 . . . 79 . 76 .|77 . . . . . 76 74|82 . . . 81 . 79 .|81 . . . 86 . . .|88 . . . 85 . 82 .|81 . . . . . 81 82
|86 . . 87 86 . 81 .|89 . . 88 86 . 82 .|91 . . 89 87 . 86 .|85 . . 88 93 . . .|93 . . 91 89 . 86 .|87 . 86 . 82 . 79 .|82 . 85 . 88 . 91 .|93 . . 88 85 . 81 .
|79 . . . 82 . 81 .|77 . . . 74 . . .|75 . . . 79 . 82 .|82 . . . 77 . . .|79 . . . 86 . 84 .|84 . . . 81 . 76 .|82 . . . 81 . 79 .|76 . . . 73 . . .
|74 . 77 . 81 . 80 81|82 . . 81 79 . 75 .|77 . 81 . 86 . 84 .|84 . . 82 79 . 76 .|77 . 82 . 86 . 82 .|87 . . 86 82 . 79 .|85 . 82 . 79 . 76 .|73 . 76 . 81 . 85 .
|86 . . 87 86 . 81 .|82 . 86 . 89 . 86 .|91 . . 89 87 . 82 .|85 . 88 . 93 . 88 .|91 . 89 . 86 . 82 .|87 . . 91 94 . 91 .|88 . 85 . 82 . 79 .|81 . 85 . 88 . 85 .'''.replace('\n','').split('|')
assert len(P)==64 and len(M)==64,(len(P),len(M))
EVENTS=[]; add=lambda b,a,m,t,d,v:EVENTS.append((b,a,m,t,d,v)); LINE=[]; cur=None
for b,s in enumerate(M):
    T=s.split(); assert len(T)==8,(b,s)
    for k,x in enumerate(T):
        if x=='.':
            if cur: cur[1]+=e8
        else: cur=[b*bar+k*e8,e8,int(x),b]; LINE.append(cur)
SEC=lambda b:0 if b<8 else 1 if b<16 else 2 if b<24 else 3 if b<32 else 4 if b<40 else 3 if b<48 else 1 if b<56 else 4
for t,d,m,b in LINE:
    s=SEC(b)
    if s==0: add('hn','sing',m-12 if m>60 else m,t,d,1.1); add('lb','mar',m-12,t,d,1); add('ch','sing',m,t,d,.6)
    elif s in(1,2): add('hn','sing',m-12,t,d,1); add('tp','sing',m,t,d,1 if s==2 else .7); add('vl','sing',m+(0 if s==1 else 0),t,d,1.1); add('ch','sing',m-12,t,d,.8)
    elif s==3: add('so','sing',m,t,d,1); add('vl','sing',m,t,d,.9); add('ch','sing',m-12,t,d,1.1)
    else: add('vl','sing',m,t,d,1.35); add('so','sing',m,t,d,.9); add('tp','sing',m-12,t,d,1.3); add('hn','sing',m-12,t,d,1.1); add('ch','sing',m-12,t,d,1.1)
OST=[0,0,1,0,3,0,1,-1]; vo=[62,65,69]
for b,c in enumerate(P):
    t=b*bar; C=CH[c]; r=C[0]; r=r-12 if r>46 else r; s=SEC(b); half=s==3
    vo=min((sorted(n+x+(12 if i<v else 0) for i,n in enumerate(C)) for v in range(3) for x in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-65))
    # Ostinato der tiefen Streicher in Achteln mit Sechzehnteln, bricht im Mittelteil weg
    if not half:
        for k in range(8): n=r+12+(OST[k] if c in('Dm',) else (0,0,7,0,12,7,0,7)[k]); add('vc','spi',n,t+k*e8,.15,1 if k%4==0 else .6); add('vc','spi',n-12 if n-12>=33 else n,t+k*e8,.15,.6); (add('va','spi',n+12,t+k*e8+s16,.12,.45) if s else None)
        for k in range(16 if s in(2,4) else 0): add('vl','spi',(vo+[vo[0]+12])[(k*3)%4]+12,t+k*s16,.1,.5 if k%4 else .8)
    else:
        [add('va','leg',n,t,bar,.8) for n in vo]; add('vc','leg',r+12 if r<36 else r,t,bar,1); [add('hp','spi',(vo+[x+12 for x in vo]+[vo[0]+24,vo[1]+24])[k],t+k*e8,1,.8) for k in range(8)]
    if s: [add('or','leg',n,t,bar*.98,.9 if s==4 or half else .6) for n in [r+12]+vo]; [add('ch','leg',n,t,bar,.55 if s<3 else .8) for n in vo]
    if s in(0,2,4): [add('ch','spi',n+(12 if s else 0),t+k*q,.18,1.1) for k in ((0,1.5,3) if b%2==0 else (0,2,2.5,3)) for n in vo]
    if s: add('lb','mar',r,t,q*1.4,1.1); add('lb','mar',r,t+1.5*q,q*.45,.9); add('lb','mar',r+(7 if c!='E0' else 6),t+3*q,q*.8,.9)
    if not half: [add('gt','spi',r+12,t+k*e8,.13 if k%4 else .3,1 if k%4==0 else .7) for k in range(8)] ; [add('gt','spi',r+19 if c!='E0' else r+18,t+k*e8,.13 if k%4 else .3,.8) for k in (0,3,4,6)]
    # Schlagwerk
    add('ti','spi',r if r>=38 else r+12,t,.8,1); add('ti','spi',r if r>=38 else r+12,t+2.5*q,.8,.7)
    for k in ((0,1.5,2,3.5) if not half else (0,)): add('tk','spi',45 if k in(0,2) else 50,t+k*q,.7,1.1 if k==0 else .8)
    if s in(0,): [add('dr','spi',36,t+k*q,.2,1) for k in (0,2)]; (add('dr','spi',38,t+3*q,.2,.6) if b>3 else None)
    elif not half:
        for k in range(16): (add('dr','spi',36,t+k*s16,.1,1 if k%4==0 else .8) if k in((0,3,6,8,10,11,14) if s==1 else (0,2,3,6,8,10,11,14)) else None)
        [add('dr','spi',38,t+k*q,.2,1.1) for k in (1,3)]; [add('dr','spi',42 if s==1 else 51,t+k*e8,.1,.5) for k in range(8)]
    else: add('dr','spi',36,t,.3,1); add('dr','spi',38,t+2*q,.3,.9)
    if b%8==7: [add('dr','spi',(50,48,47,45,43)[k//2] if k<10 else 38,t+2*q+k*s16*.8,.1,.7+.04*k) for k in range(10)]; add('cy','swell',49,t+bar,bar*.5,.6); [add('ti','spi',45,t+2*q+k*s16,.2,.4+.08*k) for k in range(8)]
    if b%8==0: add('cy','spi',49,t,2,.3); add('dr','spi',49,t,2,1)
    if half or b%8==0: add('be','spi',74,t,2,.9)
D=lambda x:10**(x/20)
TARGET={'so':D(-22),'vl':D(-18),'va':D(-26),'vc':D(-21),'hn':D(-22),'tp':D(-21),'ch':D(-20),'hp':D(-28),'or':D(-26),'lb':D(-22),'ti':D(-23),'be':D(-32),'cy':D(-29),'gt':D(-21),'tk':D(-21),'dr':D(-18)}
