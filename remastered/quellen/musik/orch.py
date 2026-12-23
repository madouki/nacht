# Schritt 2: Orchester mit echten Samples (FluidR3 GM, MIT-Lizenz) und Mischung. Aufruf: python3 orch.py halle|sturm|boss|turm
import json,os,sys,subprocess,random,numpy as np
import mido
from scipy.signal import lfilter,fftconvolve,butter,sosfilt
SP=os.path.dirname(os.path.abspath(__file__)); SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR=44100; name=sys.argv[1]; R=random.Random(7)
META={'halle':(132,288),'sturm':(150,256),'boss':(172,256),'turm':(120,224),'mahr':(156,256),'villa':(138,192),'insel':(116,160),'uhr':(140,224),'gasse':(156,192),'sonne':(80,96)}; bpm,beats=META[name]; LEN=beats*60/bpm; TAIL=5
# (Bus, Artikulation) -> [(GM-Programm, Transposition, Anteil, Vorlauf s)]
LAY={('mb','spi'):[(12,0,1,0),(11,0,.2,0)],('sd','spi'):[(114,0,1,0)],('fl','sing'):[(73,0,1,.03)],('ak','leg'):[(21,0,1,.03)],('ak','spi'):[(21,0,1,.01),(23,0,.4,.01)],('ba','spi'):[(32,0,1,0),(35,0,.4,0)],('gi','spi'):[(24,0,1,0),(25,0,.4,0)],('fg','sing'):[(70,0,1,.02)],('kl','sing'):[(71,0,1,.02)],('th','sing'):[(78,0,.7,.03),(54,0,.6,.04),(82,0,.35,.01)],('xy','spi'):[(13,0,1,0),(12,0,.35,0)],('tb','mar'):[(58,0,1,.01),(43,0,.3,.01)],('hn','mar2'):[(60,0,1,.02)],('vl','sing'):[(48,0,1,.05),(40,0,.55,.02),(49,0,.5,.08)],('vl','leg'):[(48,0,1,.06)],('vl','spi'):[(45,0,.35,0),(48,0,1,.03)],
('va','leg'):[(48,0,1,.06),(41,0,.4,.02)],('va','spi'):[(45,0,.5,0),(48,0,.9,.03)],('va','sing'):[(41,0,.7,.02),(48,0,1,.05)],
('vc','leg'):[(48,0,1,.06),(42,0,.6,.02)],('vc','sing'):[(42,0,1,.03),(48,0,.7,.06)],('vc','spi'):[(42,0,.8,.01),(48,0,1,.03),(43,-12,.3,.01)],
('hn','mar'):[(60,0,1,.02),(61,0,.4,.01)],('hn','sing'):[(60,0,1,.03)],('tp','sing'):[(56,0,.9,.01),(61,0,.7,.01),(57,0,.5,.02)],
('ch','leg'):[(52,0,1,.08),(53,0,.4,.05)],('ch','spi'):[(52,0,1,.05)],('ch','sing'):[(52,0,1,.07),(53,0,.6,.05)],
('hp','spi'):[(46,0,1,0)],('ob','sing'):[(68,0,1,.02),(73,0,.45,.03)],('cb','spi'):[(6,0,1,0)],('or','leg'):[(19,0,1,.02)],('so','sing'):[(40,0,1,.03),(68 if name!='boss' else 56,0,.55,.02),(73,0,.35,.02)] if name in('halle','turm') else [(40,0,1,.02),(48,0,.7,.05),(56,0,.35,.01)],
('lb','mar'):[(57,0,1,.01),(58,-0,.8,.01),(61,0,.5,.01)],('ti','spi'):[(47,0,1,0)],('be','spi'):[(14,0,1,0)],('ce','spi'):[(8,0,1,0),(9,0,.25,0)],('pz','spi'):[(45,0,1,0)],('cy','spi'):[('kit',0,1,0)],('cy','swell'):[('kit',0,.8,0)],('dr','spi'):[('k16',0,1,0)],('tk','spi'):[(116,0,1,.01),(47,-12,.5,0)],('gt','spi'):[(30,0,1,.005),(29,0,.6,.005)]}
PAN={'mb':-.25,'sd':.3,'fl':.1,'ak':-.15,'ba':0,'gi':.4,'fg':.25,'kl':-.25,'th':.05,'xy':-.4,'tb':.1,'vl':-.42,'va':.12,'vc':.42,'hn':-.28,'tp':.3,'ch':0,'hp':-.55,'or':0,'so':-.1,'lb':.2,'ti':.12,'be':0,'ce':-.3,'pz':.35,'cy':.1,'dr':0,'tk':-.1,'gt':0,'ob':-.15,'cb':-.2}
REV={'mb':.25,'sd':.4,'fl':.45,'ak':.25,'ba':.1,'gi':.25,'fg':.28,'kl':.3,'th':.6,'xy':.3,'tb':.2,'vl':.42,'va':.42,'vc':.34,'hn':.6,'tp':.5,'ch':.8,'hp':.55,'or':.6,'so':.42,'lb':.42,'ti':.4,'be':.8,'ce':.6,'pz':.45,'cy':.4,'dr':.16,'tk':.4,'gt':.08,'ob':.6,'cb':.3}
def kw(x): # grobe Gehoerbewertung: Hochpass 90 Hz plus Praesenzanhebung
    s=butter(2,90,'high',fs=SR,output='sos'); return sosfilt(s,x,axis=0)
def rms(x): return float(np.sqrt((x.astype(np.float64)**2).mean())+1e-12)
def fluid(ev,prog,tr,lead,sing):
    # Zwei Kanaele im Wechsel, damit gebundene Noten sich ueberlappen; Ausdruck (CC11) schwillt auf langen Toenen
    mid=mido.MidiFile(ticks_per_beat=960); tk=mido.MidiTrack(); mid.tracks.append(tk); tk.append(mido.MetaMessage('set_tempo',tempo=1000000,time=0)); L=[]
    kd=isinstance(prog,str) and prog[0]=='k' and prog!='kit'; kit=prog=='kit' or kd; chs=[9] if kit else [0,1]
    for c in chs: L.append((0,0,mido.Message('program_change',channel=c,program=int(prog[1:]) if kd else 48 if kit else prog))); L.append((0,0,mido.Message('control_change',channel=c,control=7,value=110))); L.append((0,0,mido.Message('control_change',channel=c,control=11,value=112)))
    vm=max(e[5] for e in ev); k=0
    for b,a,m,t,d,v in sorted(ev,key=lambda e:e[3]):
        c=chs[k%len(chs)]; k+=1 if sing else 0
        if a!='sing' and not kit: c=0
        vel=int(max(28,min(124,(118 if a in('spi','mar') else 108)*(v/vm)**.55*(.93+.14*R.random())))); on=max(0,t-lead+(R.random()-.5)*(.008 if a=='spi' else .014)); du=max(.09,d+lead*.6+(.05 if a=='sing' else 0)); n=int(m)+tr
        if kd: L.append((max(0,t+(R.random()-.5)*.004),1,mido.Message('note_on',channel=9,note=int(m),velocity=int(min(124,62+56*v))))); continue
        if kit:
            if a=='swell':
                for q in range(int(d/.07)): L.append((max(0,t-d+q*.07),1,mido.Message('note_on',channel=9,note=59,velocity=int(10+70*(q*.07/d)**2))))
            else: L.append((t,1,mido.Message('note_on',channel=9,note=57 if v<.13 else 49,velocity=min(120,int(60+300*v)))))
            continue
        while n<21: n+=12
        while n>103: n-=12
        L.append((on,2,mido.Message('note_on',channel=c,note=n,velocity=vel))); L.append((on+du,1,mido.Message('note_off',channel=c,note=n,velocity=40)))
        if a in('sing','leg') and d>.5:
            for q in range(9): u=q/8; L.append((on+u*du,1,mido.Message('control_change',channel=c,control=11,value=int(86+36*np.sin(np.pi*min(1,u*1.15))**.8))))
        elif a=='sing': L.append((on,1,mido.Message('control_change',channel=c,control=11,value=112)))
    L.sort(key=lambda q:(q[0],q[1])); pt=0
    for t,_,m in L: tt=int(t*960); tk.append(m.copy(time=tt-pt)); pt=tt
    tk.append(mido.MetaMessage('end_of_track',time=960)); f=f'{SP}/_{name}.mid'; w=f'{SP}/_{name}.wav'; mid.save(f)
    subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','.5','-r',str(SR),'-O','float','-T','wav','-F',w,SF,f],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    p=subprocess.run(['ffmpeg','-loglevel','error','-i',w,'-f','f32le','-ac','2','-'],capture_output=True,check=True).stdout; x=np.frombuffer(p,'<f4').reshape(-1,2); N=int((LEN+TAIL)*SR); y=np.zeros((N,2),np.float32); y[:min(N,len(x))]=x[:N]; return y
def halle():
    n=int(3.4*SR); g=np.random.default_rng(5); ir=np.zeros((n,2),np.float32); t=np.arange(n)/SR
    for c in range(2):
        lo=sosfilt(butter(1,2600,'low',fs=SR,output='sos'),g.standard_normal(n)); hi=sosfilt(butter(1,[300,6500],'band',fs=SR,output='sos'),g.standard_normal(n)); ir[:,c]=(lo*np.exp(-t*2.0)+.5*hi*np.exp(-t*4.2))*np.clip((t-.018)*45,0,1)
        for s,a in((.013,.5),(.021,.42),(.034,.35),(.047,.27)): ir[int((s+c*.004)*SR),c]+=a*9
    return ir/np.sqrt((ir**2).sum(0).mean())
def main():
    if name in('halle','sturm','boss','turm'):
        import werk; ev,_=werk.bau(name); tgt,rest=werk.ziel(name),None
    elif name in('turm','mahr','villa','insel','uhr','gasse','sonne'):
        import importlib; Q=importlib.import_module({'turm':'turm','mahr':'mahr_mus','villa':'villa_mus','insel':'insel_mus','uhr':'uhr_mus','gasse':'gasse_mus','sonne':'sonne_mus'}[name]); ev,tgt,rest=Q.EVENTS,Q.TARGET,None
    else:
        J=json.load(open(f'{SP}/{name}_ev.json')); ev=[tuple(e) for e in J['ev']]; tgt=J['rms']; N=int(round(LEN*SR)); rest=np.fromfile(f'{SP}/{name}_rest.f32','<f4').reshape(-1,2)
        tgt.update({'ti':tgt['vc']*.9,'be':tgt['ch']*.25,'cy':tgt['vl']*.5})
    N=int(round(LEN*SR)); dry=np.zeros((int((LEN+TAIL)*SR),2),np.float64); wet=dry.copy()
    BIAS={'halle':{},'sturm':{},'boss':{},'turm':{},'mahr':{},'villa':{},'insel':{},'uhr':{},'gasse':{},'sonne':{}}[name]
    for b in sorted({e[0] for e in ev}):
        st=np.zeros_like(dry)
        arts=sorted({e[1] for e in ev if e[0]==b})
        for a in arts:
            E=[e for e in ev if e[0]==b and e[1]==a and e[3]<LEN-.01]
            if not E: continue
            s=np.zeros_like(dry); r0=None
            for prog,tr,g,lead in LAY[(b,a)]:
                x=fluid(E,prog,tr,lead,a=='sing'); r=rms(kw(x)); r0=r0 or r; s+=x*(g*r0/r)
            w=sum(e[5]**2*max(.1,e[4]) for e in E)**.5; st+=s*(w/rms(kw(s)))
        k=tgt[b]*BIAS.get(b,1.15)/rms(kw(st)); st*=k; p=(PAN[b]+1)*np.pi/4; gl,gr=np.cos(p)*1.414,np.sin(p)*1.414; mid=st.mean(1,keepdims=True); st=(st-mid)*.8+mid*np.array([gl,gr]); dry+=st*.92; wet+=st*REV[b]; print(name,b,arts,round(20*np.log10(tgt[b]),1),flush=True)
    ir=halle(); W=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(dry)] for c in (0,1)],1); m=dry+W*.55; loop=m[:N].copy(); q=m[N:]; loop[:len(q)]+=q
    if rest is not None: loop+=rest[:N]*.80
    loop*=.17/rms(loop); loop=np.tanh(loop); i=(np.clip(loop,-1,1)*32000).astype('<i2'); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-',f'{SP}/{name}.wav'],input=i.tobytes(),check=True); print(name,'ok',round(LEN,2),flush=True)
if __name__=='__main__': main()
