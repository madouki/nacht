# Lange Stuecke ohne schnelle Wiederholung: Halle (g-Moll, 72 Takte) und Sturm (d-Moll, 64 Takte). Aufruf ueber orch.py
import sys
CH={'Dm':[50,53,57],'Bb':[46,50,53],'Gm':[43,46,50],'A':[45,49,52],'F':[41,45,48],'C':[48,52,55],'Eb':[51,55,58],'E0':[40,43,46],'Am':[45,48,52],'D':[50,54,57],'Cm':[48,51,55],'Ab':[44,48,51],'A0':[45,48,51],'E':[40,44,47],'G':[43,47,50],'Fm':[41,44,48],'Db':[49,53,56],'D0':[50,53,56],'Em':[40,43,47],'B':[47,51,54],'Bm':[47,50,54],'F#0':[42,45,48]}
W={}
# Halle: gerades 3+3+2, Quartspruenge statt Triolenwiegen. Vorspiel, Thema, Steigerung, stiller Teil in Dur, Orgeltoccata, Thema in a-Moll
W['halle']=dict(bpm=132,P='Gm Gm Eb F Gm Gm Eb D  Gm F Eb D Gm Bb F D Cm Gm Eb Bb Cm D Gm D  Eb F Dm Gm Cm F Bb D  Bb F Gm Dm Eb Bb Cm F Gm Dm Eb F Ab Eb Cm D  Gm Cm F Bb Eb A0 D E  Am G F E Am C G E Dm Am F C Dm Cm Eb D',
 S=[(8,'vor'),(16,'thema'),(8,'steig'),(16,'still'),(8,'orgel'),(16,'voll')],M='''67 . . 67 70 . 69 .|67 . 62 . . . . .|63 . . 63 67 . 65 .|65 . 69 . 72 . . .|67 . . 67 70 . 74 .|74 . 72 . 70 . 67 .|75 . . 74 72 . 70 .|69 . . 66 62 . . .
|74 . 79 . . 78 79 .|81 . . 77 72 . . .|70 . 75 . . 74 75 .|78 . . 74 69 . 74 .|82 . . 81 79 . 74 .|77 . . 74 70 . 77 .|81 . 79 . 77 . 72 .|74 . . . 78 . 81 .|84 . . 82 84 . 79 .|82 . . 79 74 . . .|79 . . 77 79 . 75 .|77 . . 74 70 . 74 .|72 . 75 . 79 . 84 .|81 . . 78 74 . 78 81|82 . 81 . 79 . . .|78 . . . 74 . 75 77
|79 . . . . . 77 75|77 . . . . . 75 74|74 . . 77 81 . . .|82 . . 81 79 . 74 .|84 . . . 82 . 79 .|81 . . 84 89 . . .|86 . . 82 77 . 82 .|81 . . . 78 . . .
|74 . . . 77 . 82 .|81 . . . 77 . . .|79 . . 77 74 . 70 .|69 . . . . . . .|70 . . . 75 . 79 .|77 . . . 74 . . .|75 . . 74 72 . 75 .|77 . . . . . . .|82 . . . 81 . 79 .|77 . . 74 69 . . .|79 . . 77 75 . 70 .|72 . . . 77 . 81 .|84 . . . 80 . 75 .|82 . . 79 75 . . .|79 . 75 . 72 . 67 .|69 . . . 66 . 69 72
|74 . . . . . . .|75 . . . 79 . . .|77 . . . 81 . . .|82 . . . . . . .|79 . 82 . 87 . . .|84 . . . 81 . . .|86 . . . . . . .|83 . . . 80 . 76 .
|76 . 81 . . 80 81 .|83 . . 79 74 . . .|72 . 77 . . 76 77 .|80 . . 83 88 . . .|84 . . 88 93 . 88 .|91 . . 88 84 . 88 .|86 . 83 . 79 . 86 .|88 . . . 92 . . .|93 . . 89 86 . 89 .|88 . . 84 81 . . .|89 . . 88 89 . 84 .|88 . . 84 79 . 84 .|86 . . 84 81 . 77 .|79 . . 75 72 . 75 .|79 . . 82 87 . . .|86 . 84 . 81 . 78 .''')
W['sturm']=dict(bpm=150,P='Dm C Bb A Dm C Bb A Gm Dm A Dm Gm Dm Eb A F C Gm Dm Bb F Gm A Dm C Bb F Gm Dm A A  Bb F Gm Dm Eb Bb C A Dm Am Bb F Gm Dm E0 A Gm C F Bb E0 A Dm D Gm Dm Eb Bb Gm C A A',
 S=[(8,'thema'),(8,'steig'),(16,'voll'),(8,'still'),(8,'orgel'),(8,'thema'),(8,'voll')],M='''74 . . 76 77 . 81 .|79 . . 77 76 . 72 .|74 . . 77 82 . 81 .|81 . 79 . 76 . 73 .|74 . . 76 77 . 81 .|84 . . 82 79 . 76 .|77 . . 79 82 . 86 .|85 . . . 81 . 76 .|86 . . 82 79 . 82 .|81 . . 77 74 . 77 .|76 . . 77 79 . 76 .|77 . . . 74 . . .|82 . . 84 86 . 91 .|89 . . 88 86 . 81 .|87 . . 86 82 . 79 .|81 . . . 85 . 88 .
|89 . . . . . 88 86|88 . . . 84 . 79 .|86 . . . . . 84 82|81 . . . 77 . 81 .|82 . . . . 84 86 .|84 . . . 81 . 77 .|79 . . . 82 . 86 .|85 . . . 88 . 91 .|93 . . 91 89 . 86 .|88 . . 86 84 . 79 .|86 . . 84 82 . 77 .|81 . . . 84 . . .|82 . . 84 86 . 82 .|81 . . 79 77 . 74 .|76 . . 77 79 . 82 .|81 . . . 73 . 76 .
|82 . . . . . 81 82|84 . . . 81 . 77 .|79 . . . . . 77 79|81 . . . 74 . . .|79 . . 82 87 . . .|86 . . . 82 . 77 .|79 . . 76 84 . . .|81 . . . 73 . 76 .|74 . 81 . . 79 77 .|76 . 72 . 69 . . .|74 . 82 . . 81 79 .|77 . 81 . 84 . . .|86 . 82 . 79 . 82 .|81 . . 77 74 . . .|76 . 79 . 82 . 85 .|88 . . . 85 . 81 .
|82 82 . 82 81 . 79 .|84 84 . 84 82 . 79 .|81 81 . 81 84 . 89 .|86 . . 82 77 . . .|79 79 . 79 82 . 88 .|85 . . 88 91 . 88 .|89 . 88 . 86 . 81 .|78 . 81 . 84 . 86 .|91 . . . 89 . 86 .|89 . . 86 81 . . .|87 . . . 86 . 82 .|86 . . 82 77 . . .|82 . 81 . 79 . 74 .|76 . 79 . 84 . 88 .|85 . . . . . . .|81 . 73 . 76 . 79 .''')
# Fledermauskampf: c-Moll, 172 BPM
W['boss']=dict(bpm=172,P='Cm Cm Ab G Cm Cm Db G Cm Ab Fm G Cm Eb Db G Ab Bb Gm Cm Fm Db D0 G Cm Bb Ab G Cm Fm Db G Ab Eb Fm Cm Db Ab D0 G Cm Fm Bb Eb Ab D0 G G Cm Ab Fm G Cm Eb Db G Ab Bb Cm Gm Ab Fm G G',
 S=[(8,'vor'),(8,'thema'),(8,'steig'),(8,'voll'),(8,'still'),(8,'orgel'),(8,'thema'),(8,'voll')],M='''60 . 60 63 . 60 66 .|67 . . 63 60 . . .|68 . 68 67 . 63 60 .|59 . 62 . 65 . . .|60 . 60 63 . 60 66 .|67 . 70 . 72 . . .|73 . . 72 70 . 68 .|67 . 71 . 74 . . .
|72 . 75 . 79 78 79 .|80 . . 79 75 . . .|77 . 80 . 84 . 80 .|79 . 78 . 79 . 74 .|84 . 82 . 79 . 75 .|79 . . 82 87 . . .|85 . 84 . 80 . 77 .|79 . . 78 79 . 83 .
|84 . . . 87 . 84 .|86 . . . 82 . 77 .|79 . . . 82 . 79 .|75 . . 74 72 . . .|77 . 80 . 84 . 89 .|85 . . 84 80 . 77 .|80 . 77 . 74 . 80 .|79 . 83 . 86 . 89 .
|87 . 84 87 . 84 91 .|89 . 86 89 . 82 86 .|84 . 80 84 . 87 84 .|83 . . 86 91 . . .|87 . 86 84 . 79 75 .|77 . 80 84 . 89 . .|85 . 89 92 . 89 85 .|83 . 86 . 91 . 89 .
|84 . . . . . 82 80|79 . . . 75 . . .|80 . . . . . 79 77|75 . . . 72 . . .|77 . . . 80 . 85 .|84 . . . 80 . 75 .|74 . 77 . 80 . 83 .|86 . . . 83 . 79 .
|84 . . . . . . .|80 . . . 84 . . .|82 . . . 86 . . .|87 . . . . . . .|84 . . . 80 . . .|86 . . . 80 . . .|83 . . . . . . .|79 . 83 . 86 . 89 .
|84 . 87 . 91 90 91 .|92 . . 91 87 . 84 .|89 . 84 . 80 . 84 .|83 . 82 . 83 . 79 .|87 . 86 . 84 . 79 .|82 . . 87 91 . . .|89 . 85 . 80 . 85 .|86 . . 85 86 . 83 .
|84 . 84 87 . 84 80 .|86 . 86 89 . 86 82 .|87 . 91 . 90 . 91 .|86 . . 82 79 . . .|84 . 87 92 . 91 87 .|89 . . 84 80 . . .|83 . . 86 91 . . .|79 . 77 . 74 . 71 .''')
# Glasturm: e-Moll, 120 BPM, Harfe und Cembalo steigen mit der Treppe. Keine Celesta, kein Walzer
W['turm']=dict(bpm=120,P='Em D C B Em G Am B C G Am Em F#0 B Em Em Em C G D Em Am F#0 B Em C G D C Am B Em C D Bm Em Am D G B Em D C G Am Em F#0 B Em G D Am C D B B',
 S=[(16,'still'),(16,'thema'),(8,'steig'),(16,'voll')],M='''76 . . . 83 . . .|81 . . 78 74 . . .|76 . . . 79 . 84 .|83 . . . . . . .|79 . . . 83 . 88 .|86 . . 83 79 . . .|81 . . 83 84 . 81 .|83 . . . 75 . 78 .|84 . . . 88 . 86 .|83 . . 79 74 . . .|76 . . . 81 . 84 .|83 . . . 79 . . .|81 . 78 . 84 . 81 .|78 . . . 83 . . .|79 . . . . . 78 76|76 . . . . . . .
|71 . 76 . 79 . 83 .|84 . . 83 79 . . .|83 . . 81 79 . 74 .|78 . 81 . 86 . . .|88 . . 86 83 . 79 .|81 . 84 . 88 . . .|84 . . 81 78 . 84 .|83 . . . 78 . 75 .|76 . 79 . 83 . 88 .|88 . . 86 84 . 79 .|86 . . 83 79 . 83 .|81 . 78 . 74 . 78 .|79 . 84 . 88 . 91 .|88 . . 84 81 . . .|83 . 87 . 90 . 87 .|88 . . . . . . .
|91 . . . . . 90 88|90 . . . . . 86 81|86 . . 83 78 . . .|79 . . 83 88 . . .|84 . . . 88 . 84 .|86 . . 90 93 . . .|91 . . 86 83 . 79 .|87 . . . 83 . 78 .
|83 . 88 . . 87 88 .|90 . . 86 81 . . .|79 . 84 . . 83 84 .|86 . . 83 79 . 83 .|84 . 88 . 93 . 88 .|91 . . 88 83 . . .|84 . 90 . 88 . 84 .|87 . . . 90 . . .|91 . . 90 88 . 83 .|86 . 91 . 95 . 91 .|90 . . 86 81 . 86 .|88 . . 84 81 . . .|91 . 88 . 84 . 88 .|90 . 86 . 81 . 86 .|83 . 87 . 90 . 93 .|95 . . . 87 . 83 .''')
def bau(name):
    w=W[name]; BPM=w['bpm']; q=60/BPM; bar=4*q; e8=q/2; s16=q/4; P=w['P'].split(); M=w['M'].replace('\n','').split('|'); NB=len(P); assert len(M)==NB==sum(n for n,_ in w['S']),(NB,len(M))
    SEC=[s for n,s in w['S'] for _ in range(n)]; IDX=[i for n,s in w['S'] for i in range(n)]; EV=[]; add=lambda b,a,m,t,d,v:EV.append((b,a,m,t,d,v)); L=[]; cur=None
    for b,s in enumerate(M):
        T=s.split(); assert len(T)==8,(b,s)
        for k,x in enumerate(T):
            if x=='.': cur[1]+=e8
            else: cur=[b*bar+k*e8,e8,int(x),b]; L.append(cur)
    sturm=name in('sturm','boss')
    for t,d,m,b in L:
        s=SEC[b]; hi=IDX[b]>=8; d=min(d,2*bar)
        if s=='vor': add('vc','sing',m-12,t,d,1.2); add('hn','sing',m-12,t,d,.7); (add('va','sing',m,t,d,.9) if IDX[b]>3 else None)
        elif s=='thema': add('vl','sing',m,t,d,1.25); add('so','sing',m,t,d,.8); (add('hn','sing',m-12,t,d,.9) if hi or sturm else add('va','sing',m-12,t,d,.7))
        elif s=='steig': add('vl','sing',m,t,d,1.2); add('tp','sing',m-12 if m>84 else m,t,d,.8); add('ch','sing',m-12,t,d,1); add('hn','sing',m-12,t,d,1)
        elif s=='still': add('ob' if not hi else 'vl','sing',m,t,d,1.2 if not hi else 1.1); add('vc','sing',m-12,t,d,.7) if hi else None
        elif s=='orgel': add('tp','sing',m-12 if m>82 else m,t,d,1.1); add('hn','sing',m-12,t,d,1); add('ch','sing',m-12,t,d,.9)
        else: add('vl','sing',m,t,d,1.35); add('so','sing',m,t,d,.9); add('tp','sing',m-12,t,d,1.1); add('ch','sing',m-12,t,d,1.1); (add('hn','sing',m-12,t,d,1) if hi else None)
    vo=[62,65,69]
    for b,c in enumerate(P):
        t=b*bar; C=CH[c]; r=C[0]; r=r-12 if r>46 else r; s=SEC[b]; i=IDX[b]; still=s=='still'; org=s=='orgel'; full=s in('voll','steig'); five=6 if c in('E0','A0','D0','F#0') else 7
        vo=min((sorted(n+x+(12 if j<v else 0) for j,n in enumerate(C)) for v in range(3) for x in (0,12,24)),key=lambda v:sum(abs(x-y) for x,y in zip(v,vo))+.3*abs(v[1]-65)); arp=vo+[x+12 for x in vo]+[vo[0]+24]
        if still:
            [add('va','leg',n,t,bar,.8) for n in vo]; add('vc','leg',r+12 if r<36 else r,t,bar,1); [add('hp','spi',arp[(0,2,3,5,6,5,3,2)[k]],t+k*e8,1,.9) for k in range(8)]
            if i>=8: [add('ch','leg',n,t,bar,.7) for n in vo]; [add('cb','spi',arp[(0,3,1,4,2,5,3,4)[k%8]],t+k*s16,.2,.6) for k in range(16)]
            if i>=4: add('ti','spi',r if r>=38 else r+12,t,.8,.7)
            if i>=8: add('dr','spi',36,t,.3,.8); add('dr','spi',38,t+2*q,.3,.6)
            if i%8==7: add('cy','swell',49,t+bar,bar*.6,.6); [add('ti','spi',45,t+2*q+k*s16,.2,.3+.08*k) for k in range(8)]
            continue
        # Cembalo in Sechzehnteln traegt die Halle, Streicher-Ostinato 3+3+2
        if org:
            seq=[0,2,1,3,2,4,3,5,4,6,5,4,3,2,1,2]; [add('or','leg',arp[seq[k]]+(12 if arp[seq[k]]<66 else 0),t+k*s16,s16*1.05,1.2) for k in range(16)]; add('or','leg',r,t,bar*.98,1); add('or','leg',r+12,t,bar*.98,.8)
            [add('vc','spi',r+12,t+k*q,.2,1) for k in range(4)]; [add('va','spi',n,t+k*e8,.13,.7) for k in (0,3,6) for n in vo[:2]]
        else:
            for k in range(16): add('cb','spi',arp[(0,2,3,1,3,5,2,3,4,3,5,2,3,1,2,1)[k]],t+k*s16,.2,.9 if k%4==0 else .55)
            for k in range(8): n=r+12+(0,0,12,0,five,0,12,five)[k]; acc=k in(0,3,6); add('vc','spi',n,t+k*e8,.15,1.1 if acc else .55); (add('vc','spi',n-12,t+k*e8,.15,.7) if n-12>=33 and acc else None); (add('va','spi',n+12,t+k*e8+s16,.12,.4) if s!='vor' else None)
            if full or (s=='thema' and i>=8): [add('vl','spi',arp[(k*3)%6]+(12 if arp[(k*3)%6]<67 else 0),t+k*s16,.1,.45 if k%4 else .7) for k in range(16)]
        if s!='vor' and not org: [add('ch','leg',n,t,bar,.45 if s=='thema' else .8) for n in vo]
        if full: [add('or','leg',n,t,bar*.98,.6) for n in [r+12]+vo]
        if full or org or (s=='thema' and i%4==3): add('lb','mar',r,t,q*1.4,1.1); add('lb','mar',r,t+1.5*q,q*.45,.9); add('lb','mar',r+five,t+3*q,q*.8,.9)
        # Rhythmusgruppe
        if s!='vor' or i>=4:
            [add('gt','spi',r+12,t+k*e8,.13 if k not in(0,3,6) else .26,1 if k in(0,3,6) else .55) for k in range(8)]; [add('gt','spi',r+12+five,t+k*e8,.26,.75) for k in (0,3,6)]
            kd=(0,3,6,8,11,14) if not sturm else (0,2,3,6,8,10,11,14); [add('dr','spi',36,t+k*s16,.1,1 if k%8==0 else .8) for k in kd]; [add('dr','spi',38,t+k*q,.2,1.1) for k in (1,3)]; [add('dr','spi',51 if full else 42,t+k*e8,.1,.5 if k%2 else .65) for k in range(8)]
        else: add('dr','spi',36,t,.3,.9); add('tk','spi',45,t,.7,1); add('tk','spi',50,t+1.5*q,.7,.7); add('tk','spi',50,t+3*q,.7,.8)
        add('ti','spi',r if r>=38 else r+12,t,.8,1)
        if full or org: add('ti','spi',r if r>=38 else r+12,t+1.5*q,.8,.7); [add('tk','spi',45 if k in(0,2) else 50,t+k*q,.7,.9) for k in (0,1.5,3)]
        if i==0: add('cy','spi',49,t,2,.3); add('dr','spi',49,t,2,1); add('be','spi',r+36 if r+36<80 else r+24,t,2,.9)
        if b+1<NB and SEC[b+1]!=s or i%8==7: [add('dr','spi',(50,48,47,45,43)[k//2] if k<8 else 38,t+2*q+k*s16,.1,.7+.04*k) for k in range(8)]; add('cy','swell',49,t+bar,bar*.5,.6)
    return EV,NB*4
D=lambda x:10**(x/20)
def ziel(name): return {'so':D(-22),'ob':D(-19),'vl':D(-17),'va':D(-26),'vc':D(-21),'hn':D(-23),'tp':D(-23),'ch':D(-22),'hp':D(-27 if name!='turm' else -22),'or':D(-24),'cb':D(-25 if name in('halle','turm') else -30),'lb':D(-24),'ti':D(-24),'be':D(-32),'cy':D(-30),'gt':D({'halle':-24,'turm':-29}.get(name,-21.5)),'tk':D(-23),'dr':D(-19 if name!='turm' else -23)}
