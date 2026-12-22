# Schritt 1: Partitur mitschreiben, Pegel der Einzelstimmen messen, Rhythmusgruppe rendern
import base64,os,sys,json,time
from playwright.sync_api import sync_playwright
SP=os.path.dirname(os.path.abspath(__file__)); n=sys.argv[1]
with sync_playwright() as p:
    pg=p.chromium.launch().new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:300])); pg.goto('about:blank'); pg.add_script_tag(content=open(SP+'/orchester_synth.js').read()); pg.set_default_timeout(0); t=time.time()
    r=pg.evaluate("async n=>await orchestra(n,44100,'stems')",n); json.dump(r,open(f'{SP}/{n}_ev.json','w')); print(n,{k:round(v,4) for k,v in r['rms'].items()},len(r['ev']),round(time.time()-t),er,flush=True)
    r=pg.evaluate("""async n=>{const m=await orchestra(n,44100,'rest'),q=new Float32Array(m.n*2);for(let j=0;j<m.n;j++){q[j*2]=m.loop[0][j];q[j*2+1]=m.loop[1][j]}const u=new Uint8Array(q.buffer);let s='';for(let j=0;j<u.length;j+=32768)s+=String.fromCharCode(...u.subarray(j,j+32768));return btoa(s)}""",n); open(f'{SP}/{n}_rest.f32','wb').write(base64.b64decode(r)); print(n,'fertig',round(time.time()-t),er,flush=True)
