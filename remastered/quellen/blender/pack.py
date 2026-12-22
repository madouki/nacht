# GLBs -> ein kompaktes, quantisiertes Paket: Farbe, Rauheit, Metall und Knochengewichte stecken im Eckpunkt
import json, struct, numpy as np, gzip, base64, re
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)
BONES=['hips','spine','chest','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR','tail','tail2']
B={b:i for i,b in enumerate(BONES)}
def load(fn):
    d=open(fn,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); b=d[28+n:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; c=NC[a['type']]
        x=np.frombuffer(b,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
        return x/np.iinfo(t).max if a.get('normalized') else x
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        for p in j['meshes'][nd['mesh']]['primitives']:
            A=p['attributes']; m=j['materials'][p['material']]; r=m['pbrMetallicRoughness']
            yield nd['name'],m,r,acc(A['POSITION']),acc(A['NORMAL']),acc(A['TEXCOORD_0']) if 'TEXCOORD_0' in A else None,acc(A['COLOR_0'])[:,0] if 'COLOR_0' in A else np.ones(j['accessors'][A['POSITION']]['count']),acc(p['indices']).ravel()
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def weights(rule,p):
    n=len(p); W=np.zeros((n,len(BONES))); x,y,z=p.T
    def chain(names,cuts):  # von oben nach unten, cuts = (obere, untere) Uebergangshoehe
        rest=np.ones(n)
        for k,b in enumerate(names):
            if k<len(cuts): hi,lo=cuts[k]; t=1-S(lo,hi,y); W[:,B[b]]+=rest*(1-t); rest=rest*t
            else: W[:,B[b]]+=rest
    if rule=='body': chain(['chest','spine','hips'],[(1.38,1.24),(1.14,1.0)])
    elif rule=='hips': W[:,B['hips']]=1
    elif rule=='head': chain(['head','chest'],[(1.7,1.6)])
    elif rule=='hairtail': chain(['head','tail','tail2'],[(1.8,1.72),(1.62,1.5)])
    elif rule[:-1]=='shoulder': s=rule[-1]; W[:,B['chest']]=.55; W[:,B['arm'+s]]=.45
    elif rule[:-1]=='arm': 
        s=rule[-1]; chain(['arm'+s,'fore'+s],[(1.31,1.19)]); k=1-S(.17,.24,np.abs(z)); k=k*S(1.45,1.52,y); W*=(1-k)[:,None]; W[:,B['chest']]+=k
    elif rule[:-1]=='hand': W[:,B['hand'+rule[-1]]]=1
    elif rule[:-1]=='leg': s=rule[-1]; chain(['hips','leg'+s,'shin'+s,'foot'+s],[(.98,.88),(.57,.42),(.13,.07)])
    elif rule[:-1]=='foot': W[:,B['foot'+rule[-1]]]=1
    elif rule=='skirt':
        k=S(1.0,.45,y)*.72; l=S(-.1,.1,-z); W[:,B['legL']]=k*l; W[:,B['legR']]=k*(1-l); W[:,B['hips']]=1-k
    else: raise Exception(rule)
    o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); return o,w/w.sum(1,keepdims=True)
def batw(part,p):  # Knochen: 0 Rumpf, 1 Kopf, 2/3 Schulter/Hand links, 4/5 rechts. Hand-Anteil waechst faecherfoermig um das Handgelenk
    n=len(p); W=np.zeros((n,6)); x,y=np.abs(p[:,0]),p[:,1]
    if part=='body': W[:,0]=1
    elif part=='head': W[:,1]=1
    else:
        k=2 if part[-1]=='L' else 4; a=np.degrees(np.arctan2(y-1.25,x-2.15)); th=(a+145)%360; th=np.where(th>300,0,th); r=np.hypot(x-2.15,y-1.25)
        h=S(4,112,th); s=S(.30,.80,x); W[:,k+1]=h*s; W[:,k]=(1-h)*s; W[:,0]=1-s
    o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); return o,w
G={}
for fn,pre in (('henrik.glb','henrik'),('magier.glb','magier'),('falk.glb','falk'),('ghul.glb','ghul'),('halle.glb',None),('mahr.glb',None),('bat.glb','bat'),('flatter.glb','flatter'),('ragnor.glb','ragnor'),('schwert.glb',None),('portal.glb',None)):
    for name,m,r,P,N,U,C,I in load(fn):
        if pre: g=pre; rule=re.match('[A-Za-z]+',name)[0]
        else:
            a,b=name.split('__')
            if a=='bat': continue
            b=re.sub(r'[._0-9]','',b); g=a+'_'+b if a=='bat' else a; rule=None
        st=m['name'].split('.')[0]=='stone'; c=np.array(r.get('baseColorFactor',[1,1,1,1])[:3]); em=1. if max(m.get('emissiveFactor',[0]))>0 else 0.
        ao=np.maximum(C,.05)[:,None]; col=np.sqrt(np.clip((np.ones(3) if st else c)*ao,0,1)) if not em else np.repeat(np.sqrt(c)[None],len(P),0)
        orm=np.repeat([[r.get('roughnessFactor',1),r.get('metallicFactor',1),em]],len(P),0)
        e=G.setdefault(g+('#s' if st else ''),dict(P=[],N=[],C=[],O=[],U=[],J=[],W=[],I=[],n=0)); e['P'].append(P); e['N'].append(N); e['C'].append(col); e['O'].append(orm)
        if st: e['U'].append(U)
        if rule: j,w=batw(name.split('__')[0],P) if pre in('bat','flatter') else weights(rule,P); e['J'].append(j); e['W'].append(w)
        e['I'].append(I.astype(np.uint32)+e['n']); e['n']+=len(P)
H={}; out=bytearray()
def put(a):
    global out
    while len(out)%4: out+=b'\0'
    o=len(out); out+=a.tobytes(); return o
u8=lambda a:np.clip(np.round(a*255),0,255).astype(np.uint8)
for g,e in G.items():
    P=np.concatenate(e['P']); lo=P.min(0); sc=(P.max(0)-lo).max()/65535; I=np.concatenate(e['I'])
    h=dict(n=len(P),i=len(I),lo=[round(float(v),5) for v in lo],sc=float(sc)); f=lambda a,k:np.concatenate([a,np.zeros((len(a),k),a.dtype)],1)
    h['P']=put(f(np.round((P-lo)/sc).astype(np.uint16),1)); h['N']=put(f(np.round(np.concatenate(e['N'])*127).astype(np.int8),1)); h['C']=put(f(u8(np.concatenate(e['C'])),1)); h['O']=put(f(u8(np.concatenate(e['O'])),1))
    if e['U']: h['U']=put(np.concatenate(e['U']).astype(np.float16))
    if e['J']: h['J']=put(np.concatenate(e['J']).astype(np.uint8)); h['W']=put(u8(np.concatenate(e['W'])))
    h['b']=2 if len(P)<65536 else 4; h['I']=put(I.astype(np.uint16 if h['b']==2 else np.uint32)); H[g]=h
hd=json.dumps(H,separators=(',',':')).encode(); hd+=b' '*(-len(hd)%4)
z=gzip.compress(struct.pack('<I',len(hd))+hd+bytes(out),9); open('assets.b64','w').write(base64.b64encode(z).decode())
print({g:h['n'] for g,h in H.items()}); print('roh',len(out),'gepackt',len(z))
