# Gemeinsame Bausteine fuer die HD-Modelle von NACHTMAHR (Blender 5.0, auch als Python-Modul bpy)
import bpy, bmesh, math, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
random.seed(1691)
MATS = {}
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
def mat(n, hexc, rough=.7, metal=0, emit=0):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    c = [((int(hexc[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4)]
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    MATS[n] = m; return m
def obj(name, v, f, m, sub=1, solid=0, uv=None, flat=False, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.materials.append(m)
    if uv:
        l = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = uv(p, vi, me.vertices[vi].co)
    for p in me.polygons: p.use_smooth = not flat
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    if bevel: s = o.modifiers.new('b', 'BEVEL'); s.width = bevel; s.segments = 2; s.harden_normals = False
    if sub: s = o.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = sub
    return o
def boxuv(p, vi, c):  # Wuerfelprojektion, 1 UV = 2 Einheiten
    n = p.normal; a = max(range(3), key=lambda i: abs(n[i])); q = [c[i] / 2 for i in range(3) if i != a]; return q
def loft(name, rings, m, n=12, cap=True, gap=0, sub=1, solid=0, shape=None, turn=0):
    """rings: (z, rx, ry, x, y); gap: Oeffnung nach +x; shape(a, k): Radiusfaktor"""
    v, f = [], []; w = n + (1 if gap else 0)
    for k, r in enumerate(rings):
        z, rx, ry = r[:3]; x = r[3] if len(r) > 3 else 0; y = r[4] if len(r) > 4 else 0
        for i in range(w):
            a = gap / 2 + turn + (2 * math.pi - gap) * i / n; q = shape(a, k) if shape else 1
            v.append((x + rx * q * math.cos(a), y + ry * q * math.sin(a), z))
    for k in range(len(rings) - 1):
        for i in range(n):
            a, b = k * w + i, k * w + (i + 1) % w; f.append((a, b, b + w, a + w))
    if cap:
        for k in (0, len(rings) - 1):
            c = len(v); r = rings[k]; v.append((r[3] if len(r) > 3 else 0, r[4] if len(r) > 4 else 0, r[0]))
            for i in range(n): f.append((c, k * w + (i + 1) % w, k * w + i) if k == 0 else (c, k * w + i, k * w + (i + 1) % w))
    R = max(r[1] for r in rings)
    def uv(p, vi, co):
        ids = [q for q in p.vertices]; i = vi % w if vi < len(rings) * w else 0; i0 = [q % w for q in ids if q < len(rings) * w]
        if i == 0 and max(i0) > n / 2 + 1: i = n
        return (i / n * 2 * math.pi * R / 2, co[2] / 2)
    return obj(name, v, f, m, sub, solid, uv)
def tube(name, pts, rad, m, n=8, sub=1, closed=False):
    P = [Vector(p) for p in pts]; v, f = [], []; up = Vector((0, .13, 1)).normalized(); L = len(P)
    for k, p in enumerate(P):
        t = ((P[(k + 1) % L] - P[k - 1]) if closed else (P[min(k + 1, L - 1)] - P[max(k - 1, 0)])).normalized()
        s = t.cross(up); s = s.normalized() if s.length > .05 else t.cross(Vector((1, 0, 0))).normalized(); u = s.cross(t); up = u
        r = rad(k / (L - 1)) if callable(rad) else rad
        for i in range(n): a = 2 * math.pi * i / n; v.append(p + (s * math.cos(a) + u * math.sin(a)) * r)
    for k in range(L if closed else L - 1):
        for i in range(n): a, b, c = k * n + i, k * n + (i + 1) % n, ((k + 1) % L) * n; f.append((a, b, c + (i + 1) % n, c + i))
    if not closed: f += [tuple(range(n))[::-1], tuple((L - 1) * n + i for i in range(n))]
    return obj(name, v, f, m, sub, uv=boxuv)
def ball(name, p, s, m, n=10, sub=1): return loft(name, [(p[2] + s[2] * math.sin(t), s[0] * math.cos(t), s[1] * math.cos(t), p[0], p[1]) for t in (-1.3, -.65, 0, .65, 1.3)], m, n, sub=sub)
def box(name, c, s, m, bevel=.03, sub=0):
    x, y, z = (q / 2 for q in s); v = [(c[0] + a * x, c[1] + b * y, c[2] + d * z) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
    return obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, sub, uv=boxuv, flat=True, bevel=bevel)
def finish(path, dist=.5, rays=28, floor=None, strength=1.0):
    """Modifikatoren anwenden, Umgebungsverdeckung je Gruppe in die Eckpunktfarben rechnen, als GLB schreiben"""
    dg = bpy.context.evaluated_depsgraph_get(); objs = [o for o in bpy.data.objects if o.type == 'MESH']; groups = {}
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        groups.setdefault(o.name.split('__')[0] if '__' in o.name else '', []).append(o)
    dirs = []
    for i in range(rays): z = 1 - (i + .5) / rays; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    tot = 0
    for g, os in groups.items():
        V, F = [], []
        for o in os:
            b = len(V); V += [v.co.copy() for v in o.data.vertices]; F += [tuple(b + i for i in p.vertices) for p in o.data.polygons]
        t = BVHTree.FromPolygons(V, F)
        for o in os:
            me = o.data; tot += len(me.vertices); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            for v in me.vertices:
                n = v.normal; q = Vector((0, 0, 1)).rotation_difference(n); occ = 0
                for d in dirs:
                    h = t.ray_cast(v.co + n * .006, q @ d, dist)
                    if h[0] is not None: occ += (1 - h[3] / dist) ** .5
                a = 1 - strength * occ / rays; a = max(.12, a) ** 1.25; ca.data[v.index].color = (a, a, a, 1)
            me.color_attributes.active_color = ca
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=False, export_vertex_color='ACTIVE', export_animations=False, export_skins=False)
    print(path, len(objs), 'Objekte', tot, 'Punkte')
