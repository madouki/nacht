# Ragnor, Barbar aus dem Norden: eigener Entwurf. Kupferroter Flechtbart, seitlich geschorener Schaedel mit langem Zopf, blaue Runenbemalung,
# Baerenfell ueber einer Schulter, Lederkilt mit Plaid, Runen-Breitschwert (eigene Gruppe, haengt an Hand oder Ruecken)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figuren_bl.py')).read(); exec(src[:src.index('# =================== HENRIK')])
reset(); RR = random.Random(77)
skin, paint, hair, hair2, fur, fur2, leather, strap, wool, wool2, iron, bronze, dark, white, iris, lip, bone = (mat('skin','c08a68',.52), mat('paint','245a9c',.5), mat('hair','8e2c0c',.5), mat('hair2','b8481a',.5), mat('fur','4a3a30',.95), mat('fur2','7a6450',.95), mat('leather','4a2c1a',.5), mat('strap','2a1a12',.5),
    mat('wool','2f4a44',.9), mat('wool2','8a7a44',.9), mat('iron','8c94a4',.3,1), mat('bronze','c08a3c',.3,1), mat('dark','120d12',.35), mat('white','e8dcc8',.7), mat('iris','4a86b8',.3), mat('lip','9a5a48',.5), mat('bone','d8caa8',.5))
def tuft(part, p, d, L, r, m, bend=.35):
    p, d = Vector(p), Vector(d).normalized(); tube(part, [p, p + d*L*.5, p + (d*(1-bend) + Vector((0,0,-1))*bend)*L], lambda t: r*(1-t)**.8 + .002, m, 5, 0)
# Rumpf: breiter Brustkorb, Bauchmuskeln
mus = lambda a, k: 1 + .018*math.cos(a*2)
loft('body', [(.90,.128,.165), (.98,.130,.170), (1.06,.126,.163,.004), (1.16,.136,.176,.010), (1.28,.158,.206,.016), (1.38,.176,.232,.018), (1.46,.172,.240,.008), (1.54,.136,.215,-.006), (1.60,.092,.150,-.012), (1.65,.072,.082,-.008)], skin, 24, shape=mus)
for s in (1, -1):
    ball('body', (.128,s*.088,1.415), (.066,.092,.062), skin, 14); ball('body', (-.115,s*.10,1.40), (.07,.10,.11), skin, 12); tube('body', [(.0,s*.06,1.64), (-.02,s*.13,1.60), (-.01,s*.20,1.565)], lambda t: .062 - .012*t, skin, 10)
    for i in range(3): ball('body', (.124 + .006*i,s*.040,1.09 + i*.075), (.030,.036,.034), skin, 9)
    tube('body', [(.168,s*.02,1.445), (.192,s*.09,1.44), (.150,s*.175,1.455)], .0045, paint, 5, 0)
# Runenbemalung: Spiralen und Striche links ueber Brust und Rippen
def proj(y, z): # Punkt auf der Brust
    k = max(0, 1 - (y/.235)**2)**.5; return (.186*k + .012, y, z)
tube('body', [proj(.10 + .045*(1 - i/26)*math.cos(i*.62), 1.42 + .045*(1 - i/26)*math.sin(i*.62)) for i in range(27)], .0065, paint, 5, 0)
# Guertel, Schnalle mit Wolfskopf, Kilt aus Lederstreifen ueber Wollstoff
loft('body', [(.955,.150,.186), (.975,.160,.196), (1.045,.158,.194), (1.065,.146,.182)], leather, 24, False, sub=1, solid=.014)
for i in range(14): a = i*.4488 + .22; ball('body', (.163*math.cos(a),.199*math.sin(a),1.01), (.010,.010,.010), bronze, 7, 0)
loft('body', [(.965,.010,.042,.168), (.99,.018,.056,.170), (1.02,.020,.060,.170), (1.05,.012,.044,.168)], bronze, 14); ball('body', (.190,0,1.005), (.014,.020,.024), iron, 10)
fold = lambda a, k: 1 + .05*(k/4)*math.sin(a*13)
KR = [(1.0,.150,.186,0), (.90,.172,.206,-.004), (.78,.196,.230,-.008), (.66,.214,.246,-.012), (.60,.220,.252,-.014)]
loft('skirt', KR, wool, 52, False, shape=fold, solid=.012)
for q in (.84,.70): f = lambda t: None; loft('skirt', [(q,.187 + (.84 - q)*.17,.221 + (.84 - q)*.14,-.007), (q - .022,.191 + (.84 - q)*.17,.225 + (.84 - q)*.14,-.007)], wool2, 52, False, shape=lambda a, k: fold(a, 2.6), solid=.006)
for i in range(9):
    a = i*.698 + .35; c, d = math.cos(a), math.sin(a); v = []
    for k in range(5): t = k/4; z = 1.0 - .34*t; r = 1 + .30*t; w = .036 + .010*t; v += [(.166*r*c - d*w, .204*r*d + c*w, z), (.176*r*c, .214*r*d, z), (.166*r*c + d*w, .204*r*d - c*w, z)]
    obj('skirt', v, [(3*k+j, 3*k+j+1, 3*k+j+4, 3*k+j+3) for k in range(4) for j in range(2)], leather, 1, .012)
    for z, r in ((.90,1.09), (.78,1.19), (.70,1.27)): ball('skirt', (.180*r*c,.218*r*d,z), (.010,.010,.010), bronze, 7, 0)
# Baerenfell ueber linker Schulter, Schaedelspange, Kreuzgurt
loft('body', [(1.42,.196,.262,-.028), (1.50,.190,.266,-.028), (1.58,.148,.216,-.030), (1.645,.106,.150,-.030)], fur, 26, False, 1.5, 1, .03, lambda a, k: 1 + .05*math.sin(a*11 + k*2))
for i in range(210):
    a = .85 + RR.random()*4.6; h = RR.random(); z = 1.44 + .20*h; rx, ry = .200 - .085*h, .272 - .11*h; c, d = math.cos(a), math.sin(a); tuft('body', (-.028 + rx*c, ry*d, z), (c, d, -.75), .085 + .06*RR.random(), .015, fur if RR.random() < .55 else fur2)
tube('body', [(-.155,-.10,1.52), (-.02,-.17,1.56), (.13,-.13,1.50), (.198,.0,1.34), (.170,.12,1.14), (.10,.165,1.05)], .017, strap, 7); tube('body', [(-.155,-.10,1.52), (-.200,.02,1.32), (-.150,.13,1.12), (-.06,.18,1.04)], .017, strap, 7)
loft('body', [(1.445,.010,.030,.168,-.075), (1.48,.018,.040,.172,-.075), (1.515,.010,.030,.160,-.075)], bronze, 12)
for i in range(7): a = -.9 + i*.3; p = (.165*math.cos(a) + .03, .12*math.sin(a), 1.505 - .05*math.cos(a)); loft('body', [(p[2],.008,.008,p[0],p[1]), (p[2] - .042,.0015,.0015,p[0] + .012,p[1])], bone, 6, sub=0)
tube('body', [(.10,-.14,1.545), (.175,-.06,1.475), (.195,0,1.455), (.175,.06,1.475), (.10,.14,1.545)], .005, strap, 5)
# Seilrolle an der Huefte (Wurfseil), Trinkhorn
for i in range(4): tube('hips', [(-.02 + .070*math.cos(q*.5236),-.222 - .010*i,.885 + .080*math.sin(q*.5236)) for q in range(12)], .0105, bone, 6, 0, True)
tube('hips', [(.02,.215,.98), (.05,.236,.92), (.03,.240,.85), (-.03,.236,.80)], lambda t: .032*(1 - t) + .006, bone, 9); loft('hips', [(.965,.034,.034,.02,.215), (.985,.034,.034,.02,.215)], bronze, 10, False, solid=.006)
# Kopf: kantiger Kiefer, Narbe, Bemalung
loft('head', [(1.585,.075,.078,-.012), (1.65,.068,.070,-.004), (1.72,.064,.067,.002)], skin, 14)
loft('head', [(1.69,.036,.040,.056), (1.70,.064,.060,.042), (1.735,.092,.082,.028), (1.775,.106,.090,.020), (1.82,.110,.095,.014), (1.86,.108,.099,.010), (1.885,.107,.100,.008), (1.93,.114,.103,.002), (1.98,.102,.096,-.004), (2.02,.062,.062,-.006)], skin, 20)
loft('head', [(1.800,.017,.024,.126), (1.812,.030,.024,.131), (1.84,.021,.015,.126), (1.885,.014,.012,.114), (1.90,.011,.014,.106)], skin, 10)
for s in (1, -1):
    ball('head', (.100,s*.038,1.868), (.013,.0165,.0105), white, 10); ball('head', (.1105,s*.039,1.868), (.0055,.0085,.009), iris, 8); ball('head', (.1145,s*.039,1.868), (.0022,.0045,.005), dark, 6)
    tube('head', [(.120,s*.012,1.890), (.121,s*.036,1.898), (.104,s*.066,1.893)], lambda t: .0115*(1.1 - t*.6), hair, 7); tube('head', [(.112,s*.018,1.879), (.114,s*.039,1.882), (.097,s*.060,1.873)], .005, skin, 6)
    tube('head', [(.012,s*.101,1.89), (-.012,s*.115,1.895), (-.02,s*.113,1.86), (.002,s*.102,1.83)], lambda t: .013 - t*.004, skin, 6); tube('head', [(-.004 + .010*math.cos(q),s*.116,1.838 + .010*math.sin(q)) for q in (0,1.05,2.09,3.14,4.19,5.24)], .003, bronze, 5, 0, True)
    for z, l in ((1.845,.034), (1.828,.028)): tube('head', [(.108,s*.046,z), (.096,s*(.046 + l*.7),z - .003), (.080,s*(.046 + l*1.2),z - .008)], .0038, paint, 5, 0)
tube('head', [(.119,.030,1.925), (.114,.043,1.895)], .0032, lip, 5, 0); tube('head', [(.108,.056,1.852), (.102,.062,1.825)], .0032, lip, 5, 0)
# Bart: Schnauzer, Vollbart, drei Zoepfe mit Bronzeringen
loft('head', [(1.665,.036,.050,.070), (1.70,.070,.076,.050), (1.74,.092,.090,.034), (1.775,.098,.094,.022), (1.80,.080,.096,.014)], hair, 22, False, sub=1, solid=.016, shape=lambda a, k: 1 + .035*math.sin(a*14 + k*1.3))
for s in (1, -1): tube('head', [(.128,s*.006,1.792), (.126,s*.034,1.784), (.112,s*.060,1.758), (.106,s*.068,1.715)], lambda t: .0155*(1 - t)**.6 + .003, hair2, 7)
tube('head', [(.118,-.020,1.768), (.1235,0,1.7665), (.118,.020,1.768)], .006, lip, 6)
def zopf(part, P, r, m1, m2, n=9):
    P = [Vector(p) for p in P]
    for w in range(3):
        L = []
        for i in range(n*3 + 1):
            t = i/(n*3); x = t*(len(P) - 1); k = min(int(x), len(P) - 2); c = P[k].lerp(P[k+1], x - k); q = t*n*2.1 + w*2.094; L.append(c + Vector((math.cos(q)*r*.55*(1 - t*.5), math.sin(q)*r*.8*(1 - t*.5), 0)))
        tube(part, L, lambda t: r*.62*(1 - t*.5), m1 if w else m2, 6, 0)
zopf('head', [(.108,0,1.70), (.150,0,1.62), (.186,0,1.50), (.196,0,1.40)], .026, hair, hair2); loft('head', [(1.40,.020,.020,.196), (1.42,.022,.022,.194)], bronze, 9, False, solid=.006); tuft('head', (.196,0,1.405), (.1,0,-1), .06, .016, hair2)
for s in (1, -1): zopf('head', [(.090,s*.052,1.70), (.128,s*.068,1.62), (.160,s*.070,1.53)], .017, hair, hair2, 7); loft('head', [(1.525,.014,.014,.160,s*.070), (1.542,.015,.015,.158,s*.070)], bronze, 8, False, solid=.005)
# Haar: Mittelkamm nach hinten geflochten, Seiten kurz geschoren, Stirnband aus Leder
loft('head', [(1.78,.072,.103,-.040), (1.86,.102,.108,-.022), (1.94,.112,.108,-.010), (2.0,.098,.094,-.006)], mat('kurz','6a2e18',.85), 18, True)
for i in range(9):
    y = -.036 + i*.009; tube('head', [(.090,y*.8,1.985), (.055,y,2.052), (-.02,y*1.1,2.070), (-.085,y,2.030), (-.122,y*.6,1.955)], lambda t: .017*(.7 + .5*math.sin(t*3.1)), hair if i % 3 else hair2, 7)
zopf('hairtail', [(-.115,0,1.97), (-.165,0,1.88), (-.185,0,1.74), (-.200,0,1.56), (-.205,0,1.38)], .034, hair, hair2, 12); loft('hairtail', [(1.38,.024,.024,-.205), (1.41,.027,.027,-.204)], bronze, 10, False, solid=.008); tuft('hairtail', (-.205,0,1.385), (-.1,0,-1), .10, .022, hair2)
loft('hairtail', [(1.90,.036,.040,-.145), (1.93,.036,.040,-.138)], bronze, 10, False, solid=.008)
# Arme: kraeftig, Fellmanschetten, Bronzereif, Bemalung
for side, s in (('L',1), ('R',-1)):
    limb('arm', side, s, [(1.605,.056,.056,-.006,.170), (1.600,.086,.080,-.005,.220), (1.56,.098,.088,-.002,.268), (1.47,.086,.080,.002,.292), (1.39,.080,.076,.006,.298), (1.29,.062,.060,.0,.298), (1.24,.064,.061,.0,.300), (1.16,.070,.066,.003,.300), (1.06,.052,.050,.003,.300), (.955,.038,.037,.003,.300)], skin, n=16)
    ball(f'arm{side}', (.040,s*.296,1.43), (.044,.050,.074), skin, 11); limb('arm', side, s, [(1.352,.076,.074,.003,.298), (1.335,.080,.078,.003,.298), (1.31,.076,.074,.002,.298)], bronze, n=18, cap=False, solid=.010)
    limb('arm', side, s, [(1.17,.078,.074,.003,.300), (1.08,.066,.062,.003,.300), (.985,.050,.048,.003,.300)], leather, n=16, cap=False, solid=.012)
    for i in range(4): z = 1.15 - i*.045; limb('arm', side, s, [(z,.079 - i*.007,.075 - i*.007,.003,.300), (z - .010,.078 - i*.007,.074 - i*.007,.003,.300)], strap, n=14, cap=False, sub=0, solid=.006)
    for i in range(26): a = i*.2417; tuft(f'arm{side}', (.003 + .078*math.cos(a), s*.300 + .074*math.sin(a), 1.175), (math.cos(a),math.sin(a),.35), .045 + .02*RR.random(), .011, fur2 if i % 2 else fur, .3)
    hand(side, s, skin, k=1.12)
    limb('leg', side, s, [(.96,.098,.084,0,.078), (.88,.112,.096,0,.094), (.76,.104,.092,.004,.100), (.62,.086,.080,.006,.100), (.50,.074,.071,.006,.100), (.42,.080,.076,-.006,.100), (.34,.074,.070,-.012,.100)], skin, n=16)
    limb('leg', side, s, [(.43,.086,.083,-.004,.1), (.38,.090,.086,-.008,.1), (.28,.082,.078,-.013,.1), (.18,.066,.064,-.012,.1), (.10,.056,.054,-.006,.1), (.06,.058,.054,0,.1)], leather, n=18)
    for i in range(34): a = i*.1848*2; tuft(f'leg{side}', (-.004 + .088*math.cos(a), s*.1 + .084*math.sin(a), .425 - .012*(i % 2)), (math.cos(a),math.sin(a),-.4), .070 + .03*RR.random(), .013, fur2 if i % 3 else fur)
    for i in range(4): z = .31 - i*.055; tube(f'leg{side}', [(.066 - i*.006,s*.055,z), (.074 - i*.007,s*.1,z - .022), (.066 - i*.006,s*.145,z)], .0065, strap, 5, 0); tube(f'leg{side}', [(.066 - i*.006,s*.145,z), (.074 - i*.007,s*.1,z - .022), (.064 - i*.006,s*.055,z - .046)], .0055, bone, 5, 0)
    limb('foot', side, s, [(.0,.122,.054,.045,.1), (.03,.126,.058,.045,.1), (.060,.106,.054,.03,.1), (.095,.070,.050,.003,.1), (.12,.056,.050,-.004,.1)], leather, n=16); box(f'foot{side}', (.03, s*.1, .006), (.215,.100,.020), dark, .006); tube(f'foot{side}', [(.090,s*.052,.045), (.100,s*.1,.082), (.090,s*.148,.045)], .007, strap, 5, 0)
tube('armL', [(.07 + .012*i,.262 + .030*math.sin(i*1.2) + .012*i,1.52 - i*.028) for i in range(7)], .0055, paint, 5, 0)
finish(OUT + 'ragnor.glb', .22)
# --- Runenschwert: Griff im Ursprung, Klinge zeigt nach -z (haengt an der Hand nach vorn gedreht)
reset(); stahl, bronze, strap, rune = mat('stahl','aab4c8',.22,1), mat('bronze','c08a3c',.3,1), mat('strap','3a2216',.6), mat('rune','58b8ff',.4,0,1)
def klinge(zs):
    v, f = [], []
    for z, w, d in zs: v += [(w,0,z), (w*.72,d,z), (w*.22,d*.55,z), (-w*.22,d*.55,z), (-w*.72,d,z), (-w,0,z), (-w*.72,-d,z), (-w*.22,-d*.55,z), (w*.22,-d*.55,z), (w*.72,-d,z)]
    for k in range(len(zs)-1): f += [(k*10+i, k*10+(i+1)%10, (k+1)*10+(i+1)%10, (k+1)*10+i) for i in range(10)]
    return v, f + [tuple(range(10)), tuple((len(zs)-1)*10 + i for i in range(9,-1,-1))]
v, f = klinge([(.12,.060,.013), (.40,.056,.012), (.80,.050,.011), (1.02,.043,.009), (1.13,.024,.005), (1.19,.002,.001)]); obj('schwert__a', v, f, stahl, 0, flat=True)
tube('schwert__a', [(-.165,0,.135), (-.09,0,.105), (0,0,.095), (.09,0,.105), (.165,0,.135)], lambda t: .024 + .010*abs(t - .5)*2, bronze, 9)
for s in (1,-1): ball('schwert__a', (s*.172,0,.138), (.032,.028,.032), bronze, 10)
tube('schwert__a', [(0,0,.09), (0,0,-.16)], .0205, strap, 10)
for i in range(9): z = .07 - i*.026; tube('schwert__a', [(.022*math.cos(q),.022*math.sin(q),z + .008*q/6.28) for q in (0,1.05,2.09,3.14,4.19,5.24,6.28)], .0045, bronze if i % 4 == 0 else strap, 5, 0)
ball('schwert__a', (0,0,-.185), (.040,.030,.036), bronze, 12)
RU = [[((-1,-1),(-1,1)),((-1,1),(.8,.2))], [((0,-1),(0,1)),((0,1),(-1,.2)),((0,1),(1,.2))], [((-1,-1),(-1,1)),((1,-1),(1,1)),((-1,.3),(1,-.3))], [((0,-1),(0,1)),((0,.2),(1,1))], [((-1,1),(1,-1)),((-1,-1),(1,1))], [((-1,-1),(-1,1)),((-1,1),(1,0)),((1,0),(-1,-1))]]
for i, r in enumerate(RU):
    for (a, b), (c, d) in r:
        for s in (1,-1): tube('schwert__a', [(a*.010, s*.0085, .26 + i*.10 + b*.028), (c*.010, s*.0085, .26 + i*.10 + d*.028)], .0030, rune, 5, 0)
finish(OUT + 'schwert.glb', .2, 16)
