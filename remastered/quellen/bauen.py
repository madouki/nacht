import tempfile, base64, json, os, re, subprocess, sys
SP=os.path.dirname(os.path.abspath(__file__)); rd=lambda p:open(p,encoding='utf-8').read()
room=json.load(open(SP+'/daten/rooms.json'))['1/3']; js='\n'.join(rd(f'{SP}/src/{n}.js') for n in ('1_kern','2_raum','3_figuren','4_ton','5_spiel','6_ideen','7_sturm','8_humor','9_drama','10_ringe','11_zonen','12_tiefe','13_sturmweg','14_quirin','15_wirbel','16_turm','17_titel','18_galerie','19_thea','20_tunnel','21_hinweise','22_nachtmahr','23_ragnor','24_fleder','25_geraet','26_spielstand','27_aussen','28_schloss','29_villa','30_kampf')).replace('/*ROOM*/null',json.dumps({k:room[k] for k in ('id','w','rows','ents','zones')},separators=(',',':')))
open(os.path.join(tempfile.gettempdir(),'nachtmahr_game.js'),'w',encoding='utf-8').write(js); subprocess.run(['node','--check',os.path.join(tempfile.gettempdir(),'nachtmahr_game.js')],check=True)
h=rd(SP+'/src/a.html')+f'<script type="text/plain" id="assets">{rd(SP+"/daten/assets.b64")}</script>\n'
for t in ('wall_c','wall_n','floor_c','floor_n','floor_r','trim_c','trim_n','carpet_c','glass','glass2','glass3'): h+=f'<script type="text/plain" data-tex id="{t}">'+base64.b64encode(open(f'{SP}/daten/{t}.webp','rb').read()).decode()+'</script>\n'
for t in ('halle','sturm','boss','turm','mahr','villa'): h+=f'<script type="text/plain" id="mus_{t}">'+base64.b64encode(open(f'{SP}/musik/{t}.mp3','rb').read()).decode()+'</script>\n'
open(SP+'/../index.html','w',encoding='utf-8').write(h+'<script>\n'+js+'\n</script></body></html>\n'); print(round(os.path.getsize(SP+'/../index.html')/1e6,2),'MB')
