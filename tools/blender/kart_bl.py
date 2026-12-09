# Kesselrennen (js/kart.js): Dampfkarts der sechs Fahrer aus 16 Blickwinkeln und die Dinge am Streckenrand, in Blender gebaut.
#   kart_<fahrer>_<k>  48×36  k = 0..15: 0 = von hinten, dann je 22,5° weiter im Uhrzeigersinn (von oben gesehen)
#   Fahrer: held (rot), ritter (silbern, Helm mit Federbusch), wirtin (grün, Kopftuch), amt (blau, Zylinder),
#           knochen (knochenweiß, Schädel), gaukler (lila, Narrenkappe mit Glöckchen)
#   Rand: tanne 48×80, baum (kahl) 56×80, laterne 20×64, grab 28×30, palme 56×84, fels 40×28, kuerbis 24×20,
#         wunder (Wunderlaterne) 24×30, kohle 14×10, kugel 14×14, fass 18×22, fleder0/1 28×16, fahne 96×56 (Start-Tor)
# Aufruf: python bl.py kart_bl.py '{"dir": "<bltools>", "out": ".../r_kart", "ss": 4, "what": [...]}'   danach pack_kart.py
import bpy, bmesh, math, os
from mathutils import Euler, Vector
_src = open(os.path.join(CFG['dir'], 'count_bl.py'), encoding='utf-8').read()
exec(compile(_src[:_src.index('def count(')], 'helpers', 'exec'))   # reset, setup, M, MESH, meshes, MATS, lin
SS = CFG.get('ss', 4)
PARTS = []

def frame(w, h, elev=24.0, zc=None, ortho=None):  # Bildfeld w×h Spielpixel, Kamera schaut um elev° von oben auf den Ursprung
    global FW, FH
    FW, FH = w, h
    MATS.clear(); MESH.clear(); PARTS.clear()
    reset(); setup(); meshes()
    sc = bpy.context.scene; sc.render.resolution_x = w * SS; sc.render.resolution_y = h * SS
    cam = bpy.data.cameras['NMCam']; cam.ortho_scale = ortho or max(w, h)
    co = bpy.data.objects['NMCam']; e = math.radians(elev); z = h / 2 if zc is None else zc
    co.location = (0, -300 * math.cos(e), z + 300 * math.sin(e)); co.rotation_euler = (math.radians(90) - e, 0, 0)

def put(o, mat):
    if not o.data.materials: o.data.materials.append(mat)
    else: o.data.materials[0] = mat
    PARTS.append(o); return o
def mesh_obj(bm, name='m', smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def box3(c, s, mat, bev=0.6, rot=(0, 0, 0)):  # Quader: Mitte c, Größe s (x vorn, y links, z hoch)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    o = mesh_obj(bm, 'b'); o.location = c; o.rotation_euler = rot
    if bev: m = o.modifiers.new('bv', 'BEVEL'); m.width = bev; m.segments = 2; m.limit_method = 'ANGLE'
    return put(o, mat)
def cyl3(c, r, d, mat, axis='z', r2=None, seg=28, rot=None):  # Zylinder/Kegelstumpf, Achse x/y/z
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d)
    o = mesh_obj(bm, 'c', True); o.location = c
    o.rotation_euler = rot or {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axis]
    return put(o, mat)
def sph3(c, r, mat, s=(1, 1, 1)):
    o = bpy.data.objects.new('s', MESH['s']); bpy.context.scene.collection.objects.link(o); o.location = c; o.scale = (r * s[0], r * s[1], r * s[2])
    o.data.materials.clear() if False else None
    if not o.material_slots: o.data.materials.append(None)
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat; PARTS.append(o); return o
def cone3(c, r, h, mat, s=(1, 1)):
    o = bpy.data.objects.new('k', MESH['k']); bpy.context.scene.collection.objects.link(o); o.location = (c[0], c[1], c[2] + h / 2); o.scale = (r * s[0], r * s[1], h / 2)
    if not o.material_slots: o.data.materials.append(None)
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat; PARTS.append(o); return o
def torus3(c, R, r, mat, axis='y'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=32, minor_segments=10, location=c)
    o = bpy.context.object; bpy.ops.object.shade_smooth()
    o.rotation_euler = {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axis]
    return put(o, mat)
def rig():  # alle Teile an ein Gestell hängen, das sich drehen lässt
    e = bpy.data.objects.new('K', None); bpy.context.scene.collection.objects.link(e)
    for o in PARTS: o.parent = e
    return e
def shot(name):
    bpy.context.scene.render.filepath = os.path.join(CFG['out'], name + '.png'); bpy.ops.render.render(write_still=True)

DRIVERS = {  # Lack, Lack dunkel, Kleidung, Besonderheit
    'held': ('#c8282c', '#7c1018', '#5c3420', 'held'),
    'ritter': ('#a8b0c0', '#5c6474', '#7c8494', 'ritter'),
    'wirtin': ('#3c9c4c', '#1c5c28', '#b8504c', 'wirtin'),
    'amt': ('#3058b8', '#142c6c', '#2c2c34', 'amt'),
    'knochen': ('#e8e0c8', '#a89c7c', '#3c3440', 'knochen'),
    'gaukler': ('#8c40c0', '#4c1c74', '#e8c030', 'gaukler'),
}

def kart(who):
    paint, paintd, cloth, kind = DRIVERS[who]
    P, PD, CL = M(paint, 0.3, 0.15), M(paintd, 0.4, 0.1), M(cloth, 0.75)
    BR, BRD, IRON, TIRE, WOOD = M('#e0b040', 0.25, 0.9), M('#9c7020', 0.35, 0.9), M('#3c3848', 0.4, 0.8), M('#1c1a20', 0.85), M('#8c5430', 0.55)
    SKIN, EYE, PUP = M('#f0c8a8', 0.55), M('#fcfcfc', 0.25), M('#141420', 0.15)
    # Fahrgestell: Wanne in Lackfarbe, Bug spitz zulaufend, Holzplanken an den Seiten
    box3((1, 0, 5.2), (20, 13, 4.2), P, 1.2)
    box3((12.2, 0, 4.6), (5, 10, 3.2), P, 1.4)
    box3((15.2, 0, 4.0), (2.2, 14, 2.0), BR, 0.6)                                    # Stoßstange
    for s in (-1, 1): box3((1, s * 6.9, 5.6), (17, 0.9, 2.2), WOOD, 0.3)
    box3((-9.6, 0, 5.4), (3, 12, 3.6), PD, 0.8)                                        # Heck
    # Räder: dicke Reifen, Messingnaben mit Speichen
    for x, rr in ((9.6, 3.6), (-7.4, 4.4)):
        for s in (-1, 1):
            cyl3((x, s * 8.6, rr), rr, 3.2, TIRE, 'y'); cyl3((x, s * 10.3, rr), rr * 0.55, 0.6, BR, 'y')
            for k in range(4):
                a = k * math.pi / 4; box3((x, s * 10.5, rr), (rr * 1.6, 0.35, 0.5), BRD, 0, (a, 0, 0) if False else (0, a, 0))
    # Kessel hinter dem Sitz, Schornstein, Manometer
    cyl3((-6.2, 0, 10.2), 3.9, 8.5, BR, 'y'); cyl3((-6.2, 0, 10.2), 4.1, 0.7, BRD, 'y', seg=28)
    for s in (-1, 1): cyl3((-6.2, s * 4.3, 10.2), 4.0, 0.5, BRD, 'y')
    cyl3((-8.4, 0, 17.4), 1.3, 7.5, IRON, 'z', r2=1.6); cyl3((-8.4, 0, 21.4), 2.1, 1.2, IRON, 'z')
    cyl3((-2.6, 3.6, 12.6), 1.2, 0.6, M('#f4ecd0', 0.5), 'x'); sph3((-6.2, 0, 14.4), 0.9, BR)
    # Sitz, Lenkrad
    box3((-1.8, 0, 8.2), (4, 8, 2), M('#5c2c1c', 0.7), 0.8); box3((-3.4, 0, 11.0), (1.4, 8, 5), M('#5c2c1c', 0.7), 0.6)
    cyl3((4.4, 0, 11.6), 2.6, 0.5, IRON, 'x', rot=(0, math.radians(60), 0)); cyl3((5.6, 0, 9.4), 0.4, 4.6, IRON, 'z', rot=(0, math.radians(30), 0))
    # Karbidlampe vorn
    cyl3((13.8, 0, 8.0), 1.6, 2.2, BR, 'x'); sph3((15.0, 0, 8.0), 1.3, M('#fff0b0', 0.2, 0, 3.0))
    # Fahrer: Rumpf, Arme zum Lenkrad, Kopf
    box3((0.4, 0, 12.6), (4.6, 7, 6.4), CL, 1.4)
    for s in (-1, 1):
        cyl3((2.6, s * 3.0, 13.2), 1.0, 5.0, CL, 'x', rot=(0, math.radians(70), s * math.radians(-12))); sph3((4.6, s * 1.8, 12.2), 1.1, SKIN if kind != 'knochen' else M('#f0e8d0', 0.6))
    hz = 18.6
    if kind == 'knochen':
        BONE = M('#f0e8d0', 0.55); sph3((0.8, 0, hz), 3.6, BONE, (1, 0.92, 1)); box3((2.4, 0, hz - 2.6), (2.6, 4.4, 2), BONE, 0.6)
        for s in (-1, 1): sph3((3.2, s * 1.4, hz + 0.4), 1.0, M('#141018', 0.9))
        sph3((3.8, 0, hz - 0.9), 0.5, M('#141018', 0.9))
    else:
        sph3((0.8, 0, hz), 3.5, SKIN)
        for s in (-1, 1): sph3((3.6, s * 1.3, hz + 0.5), 0.8, EYE); sph3((4.2, s * 1.3, hz + 0.5), 0.42, PUP)
        sph3((4.3, 0, hz - 0.5), 0.7, M('#e0a088', 0.6))
    if kind == 'held':
        HAIR = M('#5c3018', 0.7); sph3((0.2, 0, hz + 1.4), 3.6, HAIR, (1, 1, 0.75)); sph3((-1.4, 0, hz - 0.4), 3.2, HAIR, (0.8, 1, 1))
        box3((-0.8, 0, hz - 4.0), (5.2, 6.6, 1.6), M('#d83030', 0.6), 0.6); box3((-4.6, 1.8, hz - 4.8), (5, 1.6, 1.0), M('#d83030', 0.6), 0.4, (0, math.radians(-25), 0))  # Schal flattert
        for s in (-1, 1): torus3((2.4, s * 1.3, hz + 1.6), 1.1, 0.25, M('#3c3c48', 0.3, 0.8), 'x')  # Fahrerbrille
    elif kind == 'ritter':
        STEEL = M('#c8ccd8', 0.22, 0.95); sph3((0.6, 0, hz + 0.4), 3.9, STEEL, (1, 1, 1.08)); box3((3.9, 0, hz + 0.4), (0.6, 4.6, 1.0), M('#141018', 0.9), 0)
        for k in range(5): sph3((-0.4 - k * 1.1, 0, hz + 4.0 + math.sin(k * 0.7) * 1.2), 1.4 - k * 0.12, M('#d82c3c', 0.8))   # Federbusch
    elif kind == 'wirtin':
        SCARF = M('#e8e0d0', 0.8); sph3((0.2, 0, hz + 0.8), 3.9, SCARF, (1.05, 1.05, 0.9)); sph3((-3.2, 0, hz - 1.8), 1.6, SCARF)
        for s in (-1, 1): sph3((2.0, s * 3.0, hz - 1.0), 0.9, M('#f0a0a0', 0.7))
        box3((1.6, 0, hz - 4.6), (3, 6.6, 1.4), M('#fcfcfc', 0.8), 0.5)   # Schürzenkragen
    elif kind == 'amt':
        HAT = M('#18161c', 0.5); cyl3((0.6, 0, hz + 3.0), 4.6, 0.7, HAT, 'z'); cyl3((0.6, 0, hz + 6.2), 3.0, 6.0, HAT, 'z'); cyl3((0.6, 0, hz + 4.0), 3.05, 1.0, M('#8c1c24', 0.5), 'z')
        torus3((3.6, 1.3, hz + 0.6), 0.9, 0.2, BR, 'x'); box3((1.6, 0, hz - 4.4), (2.2, 1.6, 2.4), M('#fcfcfc', 0.6), 0.2)   # Monokel, Kragen
        box3((2.4, 0, hz - 1.9), (1.0, 3.6, 0.7), M('#3c2c24', 0.7), 0.3)   # Schnurrbart
    elif kind == 'gaukler':
        A, B = M('#8c40c0', 0.7), M('#e8c030', 0.6)
        for s, m in ((-1, A), (1, B)):
            sph3((0.4, s * 1.6, hz + 2.8), 2.6, m, (1, 0.9, 0.9)); cone3((0.4, s * 4.6, hz + 3.0), 1.6, 5, m)
            sph3((0.4, s * 5.6, hz + 8.4), 1.0, BR)
        box3((1.4, 0, hz - 4.6), (3.4, 7.6, 1.4), B, 0.5)
        sph3((4.0, 0, hz - 0.6), 0.9, M('#e83040', 0.6))   # rote Nase
    e = rig()
    for k in range(16):
        e.rotation_euler = (0, 0, math.radians(90 - k * 22.5))   # k = 0: Bug zeigt von der Kamera weg (Heck sichtbar)
        shot('kart_%s_%d' % (who, k))

def decor(name):
    if name == 'tanne':
        frame(48, 80, 8, 40)
        cyl3((0, 0, 6), 2.6, 12, M('#4c2c18', 0.8), 'z')
        for k, (z, r) in enumerate(((14, 19), (26, 16), (37, 12.5), (47, 9.5), (56, 6.5))):
            cone3((0, 0, z), r, 18 - k * 1.5, M('#1c3c2c' if k % 2 else '#24483a', 0.75))
        for k in range(10): sph3((math.cos(k * 2.3) * 9, -abs(math.sin(k * 2.3)) * 9 - 2, 16 + k * 3.8), 1.1, M('#e8f0f8', 0.6))  # Raureif
        shot('tanne')
    elif name == 'baum':
        frame(56, 80, 8, 40); BK = M('#3c3034', 0.85)
        cyl3((0, 0, 14), 3.6, 28, BK, 'z', r2=2.2)
        for a, l, z in ((40, 16, 26), (-35, 18, 30), (75, 12, 36), (-80, 14, 22), (10, 14, 40)):
            r = math.radians(a); cyl3((math.sin(r) * l / 2, 0, z + math.cos(r) * l / 2), 1.3, l, BK, rot=(0, r, 0), r2=0.5)
        sph3((6, -3, 38), 2.2, M('#f08020', 0.5, 0, 0.6))   # Kürbislaterne im Ast
        shot('baum')
    elif name == 'laterne':
        frame(20, 64, 6, 32); IRON = M('#2c2c38', 0.4, 0.8)
        cyl3((0, 0, 26), 1.1, 50, IRON, 'z'); cyl3((0, 0, 2), 3.2, 4, IRON, 'z', r2=2.0)
        box3((0, 0, 54), (6, 6, 8), M('#ffe8a0', 0.2, 0, 4.0), 0.4); cone3((0, 0, 58), 5, 4, IRON)
        for s in (-1, 1): box3((s * 3.1, 0, 54), (0.6, 6.4, 8.4), IRON, 0)
        shot('laterne')
    elif name == 'grab':
        frame(28, 30, 12, 15); ST = M('#8c8c9c', 0.8)
        box3((0, 0, 11), (18, 6, 20), ST, 1.6); cyl3((0, 0, 21), 9, 6, ST, 'y')
        box3((0, -3.4, 15), (2, 0.6, 10), M('#5c5c6c', 0.8), 0); box3((0, -3.4, 17), (7, 0.6, 2), M('#5c5c6c', 0.8), 0)
        box3((0, 0, 1), (24, 10, 2), M('#3c4c2c', 0.9), 0.6)
        shot('grab')
    elif name == 'palme':
        frame(56, 84, 8, 42); TR = M('#8c6c3c', 0.8)
        for k in range(10): cyl3((math.sin(k * 0.25) * 4, 0, 3 + k * 5.6), 3.0 - k * 0.12, 5.4, TR if k % 2 else M('#6c5028', 0.8), 'z')
        top = (math.sin(2.5) * 4 + 1, 0, 58)
        for k in range(8):   # Wedel: Kette gestreckter, entlang der Richtung gedrehter Blätter, die nach außen herabhängen
            a = k * 2 * math.pi / 8 + 0.2
            for j in range(7):
                t = j / 6; d = 2 + t * 21; z = top[2] + 3.5 * math.sin(t * 2.4) - t * t * 13
                o = sph3((top[0] + math.cos(a) * d, math.sin(a) * d, z), 3.4 - t * 1.9, M('#2c7c3c' if k % 2 else '#3c9c48', 0.6), (1.6, 0.9, 0.3))
                o.rotation_euler = (0, -math.atan2(3.5 * 2.4 * math.cos(t * 2.4) - 26 * t, 21) * 0.8, a)
                for sd in (-1, 1):   # Fiederblättchen
                    if j > 0: sph3((top[0] + math.cos(a) * d - math.sin(a) * sd * 2.2, math.sin(a) * d + math.cos(a) * sd * 2.2, z - 1.4 - t), 1.5 - t * 0.6, M('#245c2c' if k % 2 else '#2c8c3c', 0.6), (1.4, 0.5, 0.4)).rotation_euler = (0, 0, a + sd * 0.9)
        for s in (-1, 1): sph3((top[0] + s * 2, -2, top[2] - 2), 2.0, M('#5c3c1c', 0.6))
        shot('palme')
    elif name == 'fels':
        frame(40, 28, 14, 12); R = M('#6c6478', 0.85)
        sph3((0, 0, 10), 14, R, (1.3, 1, 0.75)); sph3((-9, -4, 6), 7, M('#5c5468', 0.85)); sph3((10, -3, 5), 6, M('#7c7488', 0.85))
        shot('fels')
    elif name == 'kuerbis':
        frame(24, 20, 14, 9); PU = M('#e87420', 0.5)
        for k in range(6): sph3((math.cos(k * math.pi / 3) * 3.5, math.sin(k * math.pi / 3) * 3.5, 8), 6.2, PU, (0.75, 0.75, 1))
        cyl3((0, 0, 15), 1, 3, M('#3c5c24', 0.7), 'z')
        for s in (-1, 1): box3((s * 3, -8.4, 9.5), (2.4, 1, 2.2), M('#ffd040', 0.3, 0, 4.0), 0.2)
        box3((0, -8.4, 5.5), (6, 1, 1.4), M('#ffd040', 0.3, 0, 4.0), 0.2)
        shot('kuerbis')
    elif name == 'wunder':   # Wunderlaterne: schwebende Messinglaterne mit leuchtendem Stern
        frame(24, 30, 10, 15); BR = M('#e0b040', 0.25, 0.9)
        box3((0, 0, 15), (14, 14, 16), M('#7c4cc8', 0.15, 0, 0.35), 0.8)
        for sx in (-1, 1):
            for sy in (-1, 1): box3((sx * 7, sy * 7, 15), (1.4, 1.4, 17), BR, 0.3)
        box3((0, 0, 24), (17, 17, 2), BR, 0.6); box3((0, 0, 6), (17, 17, 2), BR, 0.6); torus3((0, 0, 27.4), 2.2, 0.6, BR, 'y')
        st = [(math.cos(a) * (5 if i % 2 == 0 else 2.2), math.sin(a) * (5 if i % 2 == 0 else 2.2)) for i, a in enumerate([math.pi / 2 + k * math.pi / 5 for k in range(10)])]
        for yy in (-7.6, 7.6):
            bm = bmesh.new(); vs = [bm.verts.new((x, yy, 15 + z)) for x, z in st]; bm.faces.new(vs)
            o = mesh_obj(bm, 'st'); put(o, M('#ffe060', 0.2, 0, 3.0))
        sph3((0, 0, 15), 3.2, M('#fff0c0', 0.2, 0, 2.0))
        shot('wunder')
    elif name == 'kohle':
        frame(14, 10, 20, 4)
        for x, y, r in ((0, 0, 4), (-3.4, 1.4, 2.6), (3.2, -1, 2.8)): sph3((x, y, r * 0.8), r, M('#24222a', 0.35, 0.3), (1, 1, 0.8))
        sph3((0.8, -2.6, 2.4), 0.9, M('#ff8040', 0.3, 0, 3.0))
        shot('kohle')
    elif name == 'kugel':
        frame(14, 14, 10, 7); sph3((0, 0, 7), 6.4, M('#2c2c34', 0.25, 0.8)); cyl3((0, 0, 13.4), 0.8, 2.4, M('#c89040', 0.6), 'z'); sph3((0, 0, 14.8), 1.0, M('#ffc040', 0.2, 0, 5.0))
        shot('kugel')
    elif name == 'fass':
        frame(18, 22, 12, 11); WD = M('#8c5430', 0.6)
        cyl3((0, 0, 10), 7.4, 19, WD, 'z'); cyl3((0, 0, 10), 8.0, 13, WD, 'z')
        for z in (2.5, 7, 13, 17.5): cyl3((0, 0, z), 8.1 if 5 < z < 15 else 7.6, 1, M('#3c3848', 0.4, 0.8), 'z')
        box3((0, -8, 10), (8, 0.6, 5), M('#e8e0c8', 0.6), 0.2)   # Etikett „ÖL“
        shot('fass')
    elif name in ('fleder0', 'fleder1'):
        frame(28, 16, 4, 8); BT = M('#2c2034', 0.7); up = name == 'fleder1'
        sph3((0, 0, 8), 3.4, BT, (0.9, 0.9, 1.1)); sph3((0, -2.4, 9), 1.0, M('#ff3040', 0.3, 0, 3.0)) if False else None
        for s in (-1, 1):
            sph3((s * 1.2, -3.0, 9.4), 0.7, M('#ff4050', 0.3, 0, 3.0)); cone3((s * 1.8, 0, 10.6), 1.0, 2.6, BT)
            for j in range(4):
                t = j / 3; sph3((s * (4 + t * 8), 0, 8 + (5 - t * 4 if up else -2 - t * 2)), 2.6 - t * 1.2, BT, (1.6, 0.25, 1))
        shot(name)
    elif name == 'fahne':   # Start-Tor über der Strecke
        frame(96, 56, 4, 28); WD = M('#5c3420', 0.6)
        for s in (-1, 1): cyl3((s * 44, 0, 26), 1.8, 52, WD, 'z')
        box3((0, 0, 50), (92, 2, 9), M('#1c1820', 0.6), 0.4)
        for k in range(16):
            for j in range(2): box3((-42 + k * 5.6, -1.3, 47.8 + j * 4.4), (5.4, 0.4, 4.2), M('#f4f0e8' if (k + j) % 2 else '#1c1820', 0.6), 0)
        for k in range(9): sph3((-40 + k * 10, -1.6, 42.8), 1.3, M(['#d83030', '#e8c030', '#3c9c4c'][k % 3], 0.3, 0, 1.5))   # Lichterkette
        shot('fahne')

W = CFG.get('what') or (['kart:' + d for d in DRIVERS] + ['tanne', 'baum', 'laterne', 'grab', 'palme', 'fels', 'kuerbis', 'wunder', 'kohle', 'kugel', 'fass', 'fleder0', 'fleder1', 'fahne'])
os.makedirs(CFG['out'], exist_ok=True)
for w in W:
    if w.startswith('kart:'):
        frame(48, 36, 22, 9, 40); kart(w[5:])
    else:
        decor(w)
result = 'ok ' + ','.join(W)
