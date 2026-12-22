# Spannungsbogen: sanfte Pegelfahrt je Formteil (dB), auf die fertige Schleife
import subprocess,sys,numpy as np,wave
A={'halle':[-3,-1.2,-.4,.4,-3.6,-2.6,.2,.6,1],'sturm':[-1.4,.2,.4,.8,-3.2,-.4,-.4,1],'boss':[-2,.2,.5,1,-3,-.4,.4,1.2],'turm':[-3,-2.2,-.6,0,.4,.8,1.2],'mahr':[-3,-.5,.3,-3,1,-2.8,-.3,1.2]}
for n,g in A.items():
    if sys.argv[1:] and n not in sys.argv[1:]: continue
    w=wave.open(n+'.wav'); x=np.frombuffer(w.readframes(-1),'<i2').reshape(-1,2)/32768.; N=len(x); S=N/len(g); t=np.arange(N); e=np.zeros(N); f=44100*.9
    for i,v in enumerate(g): e+=v*np.clip((t-i*S)/f+1,0,1)*np.clip(((i+1)*S-t)/f,0,1)
    if g[0]!=g[-1]: pass
    # Uebergang ueber die Schleifennaht stetig halten
    r=int(f); e[-r:]=g[-1]+(g[0]-g[-1])*np.linspace(0,1,r); y=x*10**(e[:,None]/20); y=np.clip(y*.92,-1,1)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar','44100','-ac','2','-i','-',n+'_b.wav'],input=(y*32000).astype('<i2').tobytes(),check=True)
