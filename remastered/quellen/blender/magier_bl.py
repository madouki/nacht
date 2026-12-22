# Quirin, der Sterndeuter: eigener Entwurf. Tintenblauer Mantel mit Sternstickerei, Eulenfederkragen, Messingbrille, Astrolabium auf dem Ruecken
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figuren_bl.py')).read(); exec(src[:src.index('# =================== HENRIK')])
reset()
coat, lining, leather, boot, pants, skin, hair, brass, silver, cream, feath, feath2, dark, glas, streak, star = (mat('coat','123a4c',.6), mat('lining','c08a3a',.7), mat('leather','3c3444',.5), mat('boot','241c2c',.42), mat('pants','3a3a4a',.85), mat('skin','c98f6a',.5),
    mat('hair','17131c',.45), mat('brass','c89040',.26,1), mat('silver','c4d4e4',.25,1), mat('cream','d8d2c0',.85), mat('feath','cfc2a6',.8), mat('feath2','6a5a4a',.85), mat('dark','0c0a12',.35), mat('glas','2ab8b0',.1,.2), mat('streak','d8dce4',.5), mat('star','8fe8ff',.3,0,1))
# Rumpf: Hemd, Wams mit Mittelnaht, langer Mantel
loft('body', [(.90,.115,.15), (1.0,.12,.158), (1.1,.112,.145,.005), (1.24,.128,.162,.012), (1.38,.142,.186,.018), (1.5,.124,.19,.005), (1.58,.086,.145), (1.64,.058,.073)], cream, 16)
loft('body', [(1.0,.136,.17), (1.1,.127,.158,.005), (1.24,.143,.176,.012), (1.38,.156,.198,.018), (1.47,.145,.196,.012)], leather, 16, False, sub=1, solid=.012)
loft('body', [(1.0,.16,.194,-.012), (1.1,.147,.178,-.01), (1.25,.163,.2,-.004), (1.4,.173,.226), (1.52,.146,.23,-.008), (1.6,.1,.162,-.015), (1.635,.084,.118,-.02)], coat, 22, False, 1.0, 1, .02)
for s in (1, -1):
    tube('body', [(.150 + .012*math.sin(i*.5), s*(.078 + .003*i), 1.02 + i*.075) for i in range(8)], .0065, silver, 6)
    for i in range(4): ball('body', (.156 - .001*i, s*.022, 1.08 + i*.085), (.007,.009,.009), brass, 8, 0)
def stern(name, p, r, m, nx=1, ny=0, n=4, t=.004):  # kleiner Stern auf dem Stoff, Flaeche zeigt nach (nx, ny)
    c = Vector(p); u = Vector((-ny, nx, 0)).normalized(); w = Vector((0, 0, 1)); o = Vector((nx, ny, 0)).normalized()*t
    v = [c + o*1.5] + [c + o + (u*math.cos(math.pi*k/n) + w*math.sin(math.pi*k/n))*(r if k % 2 == 0 else r*.32) for k in range(2*n)]; obj(name, v, [(0, k + 1, (k + 1) % (2*n) + 1) for k in range(2*n)], m, 0, .002)
# Schaerpe mit Astrolabium
loft('body', [(.985,.156,.19,-.005), (1.0,.165,.2,-.005), (1.05,.163,.197,-.005), (1.07,.152,.184,-.005)], lining, 20, False, sub=1, solid=.01)
tube('body', [(.168,.05,1.03), (.185,.075,.93), (.195,.07,.82)], .009, lining, 6); tube('body', [(.168,.06,1.03), (.18,.11,.95), (.185,.12,.87)], .009, lining, 6)
def ringe(name, c, r, m, ax, k=.006, n=26): 
    a, b = Vector(ax[0]).normalized(), Vector(ax[1]).normalized(); tube(name, [Vector(c) + (a*math.cos(i*2*math.pi/n) + b*math.sin(i*2*math.pi/n))*r for i in range(n)], k, m, 6, 0, True)
tube('body', [(.09,-.12,1.56), (.165,-.05,1.44), (.172,0,1.38), (.165,.05,1.44), (.09,.12,1.56)], .005, brass, 5)
ringe('body', (.182,0,1.345), .036, brass, ((0,1,0),(0,0,1)), .006); ringe('body', (.184,0,1.345), .024, silver, ((0,1,.3),(0,-.3,1)), .004); ball('body', (.186,0,1.345), (.008,.012,.012), star, 8)
# Himmelsringe hinter den Schultern
ringe('body', (-.245,0,1.60), .235, brass, ((0,1,0),(0,0,1)), .011, 40); ringe('body', (-.245,0,1.60), .175, silver, ((.35,1,0),(0,0,1)), .007, 36); ringe('body', (-.245,0,1.60), .115, brass, ((0,.8,.6),(.4,-.6,.8)), .006, 30)
for i in range(12): a = i*math.pi/6; ball('body', (-.245, .235*math.cos(a), 1.60 + .235*math.sin(a)), (.012,.014,.014), star if i % 3 == 0 else brass, 7, 0)
tube('body', [(-.245,-.235,1.60), (-.245,.235,1.60)], .005, brass, 5); tube('body', [(-.245,0,1.365), (-.13,0,1.36)], .010, brass, 6); tube('body', [(-.245,0,1.835), (-.24,0,1.365)], .005, brass, 5)
# Eulenfederkragen: drei Lagen
for lay, (z0, r0, L, n, tilt) in enumerate([(1.575,.150,.150,17,.9), (1.605,.128,.135,15,.62), (1.63,.102,.12,13,.34)]):
    for i in range(n):
        a = .55 + (2*math.pi - 1.1)*i/(n - 1); d = Vector((math.cos(a), math.sin(a)*1.28, 0)); q = Vector((-math.sin(a), math.cos(a), 0)); b = Vector((-.015, 0, z0)) + d*r0*.72; e = b + d*L*math.sin(tilt) + Vector((0,0,L*math.cos(tilt)*(.75 if lay else .15) - (.05 if lay == 0 else 0)))
        m = b.lerp(e, .55) + d*.02; w = .030; obj('body', [b - q*w*.5, m - q*w, e, m + q*w, b + q*w*.5, m + d*.008], [(0,1,5), (1,2,5), (2,3,5), (3,4,5), (4,0,5)], feath if (i + lay) % 3 else feath2, 1, .005); tube('body', [b + d*.006, m + d*.012, e], lambda t: .0035*(1 - t*.6), feath2, 4, 0)
# Mantelschoesse: lang, vorn offen, Futter ocker, Sternsaum
fold = lambda a, k: 1 + .045*k/6*math.sin(a*6 + .6)
Rr = [(1.03,.155,.19,-.01), (.93,.185,.22,-.025), (.8,.22,.252,-.045), (.66,.26,.284,-.07), (.50,.30,.315,-.105), (.34,.335,.34,-.14), (.26,.35,.35,-.155)]
loft('skirt', Rr, coat, 30, False, 1.1, 1, .016, fold); loft('skirt', [(r[0]+.002, r[1]*.965, r[2]*.965, r[3]) for r in Rr], lining, 30, False, 1.1, 1, 0, fold); loft('skirt', [(.262,.355,.355,-.155), (.285,.35,.351,-.150)], silver, 30, False, 1.1, 1, .012, lambda a, k: fold(a, 6))
for i in range(22):
    a = .75 + 4.8*((i*.618) % 1); z = .36 + .55*((i*.377) % 1); k = min(5, max(0, int((1.03 - z)/.13))); r = Rr[k]; r2 = Rr[k+1]; t = (r[0]-z)/(r[0]-r2[0]); X, Y, ox = (r[j]*(1-t) + r2[j]*t for j in (1,2,3)); q = fold(a, k + t); stern('skirt', (ox + X*q*math.cos(a)*1.035, Y*q*math.sin(a)*1.035, z), .022 + .012*((i*7) % 3)/2, star if i % 5 == 0 else silver, math.cos(a), math.sin(a), 4 if i % 2 else 5)
# Kopf
loft('head', [(1.585,.058,.06,-.012), (1.65,.052,.054,-.004), (1.72,.053,.056,.004)], skin, 14)
loft('head', [(1.69,.028,.026,.062), (1.7,.054,.046,.046), (1.735,.085,.068,.03), (1.775,.1,.081,.02), (1.82,.105,.091,.014), (1.86,.104,.096,.01), (1.885,.102,.097,.008), (1.93,.11,.1,.002), (1.98,.098,.093,-.004), (2.02,.06,.06,-.006)], skin, 20, sub=1)
loft('head', [(1.800,.015,.018,.126), (1.812,.030,.018,.132), (1.84,.022,.0125,.127), (1.885,.013,.010,.112), (1.9,.01,.011,.103)], skin, 10)
for s in (1, -1):
    ball('head', (.096, s*.036, 1.868), (.014,.0175,.0125), cream, 10); ball('head', (.1068, s*.037, 1.868), (.0055,.009,.010), glas, 8); ball('head', (.1105, s*.037, 1.868), (.0025,.0045,.005), dark, 6)
    tube('head', [(.113,s*.013,1.893), (.114,s*.033,1.907), (.1,s*.058,1.906), (.086,s*.073,1.893)], lambda t: .0072*(1.1-t*.75), hair, 6); tube('head', [(.107,s*.017,1.880), (.110,s*.036,1.8855), (.094,s*.057,1.876)], .004, skin, 6)
    tube('head', [(.012,s*.098,1.89), (-.012,s*.112,1.895), (-.02,s*.11,1.86), (.002,s*.099,1.83)], lambda t: .013 - t*.004, skin, 6); ball('head', (-.004, s*.111, 1.835), (.006,.006,.010), brass, 7, 0)
lip = mat('lip','9a5444',.5); tube('head', [(.105,-.027,1.771), (.1135,0,1.7725), (.105,.027,1.774)], .0064, lip, 6); tube('head', [(.098,-.02,1.761), (.109,0,1.762), (.098,.02,1.762)], .007, lip, 6)
tube('head', [(.094,0,1.735), (.100,0,1.71), (.088,0,1.672)], lambda t: .017*(1 - t)**.7 + .003, hair, 7)  # Kinnbart
# Haar: kurzer, windzerzauster Schopf mit weisser Straehne
loft('head', [(1.80,.066,.09,-.055), (1.86,.1,.112,-.032), (1.94,.116,.118,-.014), (2.0,.108,.106,-.008), (2.035,.07,.07,-.01)], hair, 16, True, shape=lambda a, k: 1 + .04*math.sin(a*8 + k*1.3))
rr = random.Random(7)
for i in range(40):
    a = rr.uniform(0, 6.283); h = rr.uniform(0, 1); d = Vector((math.cos(a), math.sin(a), 0)); b = Vector((-.01, 0, 1.93)) + d*(.10*(1 - h*.72)) + Vector((0,0,.09*h)); L = rr.uniform(.055,.10); front = max(0, math.cos(a)); e = b + d*L*(.55 + .2*front) + Vector((-.05, rr.uniform(-.02,.02), L*(.15 + .85*h) - .05*(1 - h)))
    tube('head', [b, b.lerp(e, .5) + d*.018 + Vector((0,0,.016)), e], lambda t: .021*(1 - t)**.6 + .002, streak if -.1 < a - .35 < .35 else hair, 6)
for y in (.035,.058): tube('head', [(.06,y,2.005), (.112,y*1.1,1.985), (.128,y*1.35,1.945), (.118,y*1.7,1.915)], lambda t: .017*(1 - t)**.6 + .002, streak, 6)
# Messingbrille, auf die Stirn geschoben
for s in (1, -1): ringe('head', (.113, s*.040, 1.945), .030, brass, ((-.30*0,1,0),(-.35,0,1)), .008, 20); loft('head', [(1.945 - .001,.004,.026,.112, s*.040), (1.945 + .001,.004,.026,.112, s*.040)], glas, 14, True, sub=0); ball('head', (.113, s*.040, 1.945), (.007,.025,.025), glas, 12)
tube('head', [(.119,-.012,1.95), (.124,0,1.953), (.119,.012,1.95)], .006, brass, 6)
for s in (1, -1): tube('head', [(.108,s*.068,1.945), (.06,s*.108,1.943), (-.03,s*.124,1.938), (-.11,s*.07,1.932), (-.125,0,1.93)], .008, leather, 6)
# Arme mit weiten Aermeln, Beine, Stiefel
for side, s in (('L',1), ('R',-1)):
    limb('arm', side, s, [(1.6,.05,.05,-.005,.17), (1.6,.073,.068,-.004,.213), (1.565,.085,.073,-.002,.26), (1.47,.076,.068,0,.285), (1.36,.066,.06,0,.292), (1.27,.064,.06,0,.297), (1.2,.072,.068,.0,.3), (1.1,.092,.086,-.008,.3), (1.0,.118,.106,-.02,.3), (.955,.128,.114,-.026,.3)], coat, n=16, cap=False, solid=.012)
    limb('arm', side, s, [(1.12,.082,.076,-.008,.3), (1.0,.112,.1,-.02,.3), (.958,.122,.108,-.026,.3)], lining, n=16, cap=False); limb('arm', side, s, [(.972,.130,.116,-.025,.3), (.95,.132,.118,-.027,.3)], silver, n=16, cap=False, solid=.012)
    limb('arm', side, s, [(1.15,.046,.044,.0,.3), (1.03,.043,.042,.003,.3), (.955,.04,.04,.003,.3)], cream, n=12); limb('arm', side, s, [(1.04,.049,.047,.003,.3), (.975,.047,.045,.003,.3)], leather, n=14, cap=False, solid=.01)
    for i in range(3): stern(f'arm{side}', (.002 + .02*i, s*.372, 1.36 - .11*i + .02*i), .02, silver if i else star, .1, s)
    hand(side, s, skin); tube(f'hand{side}', [(.043,s*.27,.872), (.045,s*.30,.868), (.03,s*.33,.872)], .006, brass, 5)
    limb('leg', side, s, [(.96,.088,.073,0,.075), (.88,.097,.085,0,.09), (.76,.09,.08,.004,.098), (.62,.076,.07,.006,.1), (.5,.064,.062,.006,.1), (.42,.06,.058,-.002,.1), (.36,.058,.056,-.006,.1)], pants, n=16)
    limb('leg', side, s, [(.43,.082,.08,0,.1), (.41,.08,.078,0,.1), (.34,.073,.069,-.012,.1), (.22,.06,.056,-.012,.1), (.12,.049,.047,-.006,.1), (.07,.054,.049,0,.1)], boot, n=16); limb('leg', side, s, [(.445,.088,.086,0,.1), (.40,.085,.083,-.002,.1)], feath2, n=16, cap=False, solid=.014)
    for i in range(4): tube(f'leg{side}', [(.045,s*.06,.37 - i*.065), (.068,s*.1,.365 - i*.065), (.045,s*.14,.37 - i*.065)], .005, brass, 5, 0)
    limb('foot', side, s, [(.0,.118,.046,.05,.1), (.03,.122,.05,.05,.1), (.055,.1,.046,.033,.1), (.085,.065,.045,.005,.1), (.11,.052,.044,-.002,.1)], boot, n=16); box(f'foot{side}', (-.045, s*.1, .012), (.07,.075,.028), dark, .008)
finish(OUT + 'magier.glb', .22)
