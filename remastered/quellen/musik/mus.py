import base64,os,time,subprocess
from playwright.sync_api import sync_playwright
SP=os.path.dirname(os.path.abspath(__file__))
with sync_playwright() as p:
    pg=p.chromium.launch().new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:300])); pg.goto('about:blank'); pg.add_script_tag(content=open(SP+'/orchester_synth.js').read()); pg.set_default_timeout(0)
    for n in('halle','sturm','boss'):
        t=time.time(); r=pg.evaluate("""async n=>{const m=await orchestra(n),q=new Int16Array(m.n*2);for(let j=0;j<m.n;j++){q[j*2]=m.loop[0][j]*32000;q[j*2+1]=m.loop[1][j]*32000}const u=new Uint8Array(q.buffer);let s='';for(let j=0;j<u.length;j+=32768)s+=String.fromCharCode(...u.subarray(j,j+32768));return btoa(s)}""",n); open(f'{SP}/{n}.raw','wb').write(base64.b64decode(r)); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar','44100','-ac','2','-i',f'{SP}/{n}.raw',f'{SP}/{n}.wav'],check=True); print(n,round(time.time()-t),'s',er,flush=True)
