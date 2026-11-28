"""Create the game's four-frame candle atlas and three Unreal-ready meshes.

blender -b --factory-startup -P tools/blender/vigillichter_bl.py
"""
import math
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
WIDTH, HEIGHT = 64, 96
TILE = 1.3
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metal=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = .33 if metal else .52
    if emission:
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = emission
    return mat


iron = material("Blued iron", (.095, .17, .25), .6)
gilt = material("Burnished brass", (.84, .40, .08), .65)
silver = material("Moon silver", (.65, .77, .85), .62)
wax = material("Beeswax", (.98, .80, .47))
redwax = material("Carmine wax", (.66, .018, .041))
garnet = material("Blood garnet", (.49, .006, .025), .3)
ember = material("Pitch embers", (.9, .086, .008), .12, .55)
flame_gold = material("Flame amber", (1, .29, .012), 0, 1.85)
flame_red = material("Flame vermilion", (1, .016, .027), 0, 1.5)
flame_light = material("Hot wick", (1, .86, .39), 0, 2.65)
flame_pink = material("Hot garnet", (1, .48, .48), 0, 2.3)


class Model:
    def __init__(self):
        self.verts, self.faces, self.colors, self.materials = [], [], [], []

    def solid(self, rings, mat):
        """Connect stacked counterclockwise rings to form a capped solid."""
        start = len(self.verts)
        size = len(rings[0])
        self.verts.extend(vertex for ring in rings for vertex in ring)
        faces = [tuple(start + i for i in reversed(range(size)))]
        for r in range(len(rings) - 1):
            base = start + r * size
            for i in range(size):
                a, b = base + i, base + (i + 1) % size
                faces.append((a, b, b + size, a + size))
        top = start + (len(rings) - 1) * size
        faces.append(tuple(top + i for i in range(size)))
        if mat not in self.materials:
            self.materials.append(mat)
        self.faces.extend(faces)
        self.colors.extend([self.materials.index(mat)] * len(faces))

    def lathe(self, profile, mat, sides=12, x=0, y=0, depth=1):
        rings = []
        for z, radius in profile:
            ring = [(x + radius * math.cos(i * math.tau / sides),
                     y + depth * radius * math.sin(i * math.tau / sides), z) for i in range(sides)]
            rings.append(ring)
        self.solid(rings, mat)

    def oval(self, x, y, z, rx, rz, mat):
        self.lathe([(z-rz, rx*.14), (z-rz*.52, rx*.86), (z, rx),
                    (z+rz*.57, rx*.79), (z+rz, rx*.18)], mat, 8, x, y, .67)

    def horn(self, side, mat):
        # Hammered silver prongs bend out, then back towards the flame.
        rings = []
        for x, z, width in [(.12, .40, .115), (.30, .54, .095), (.43, .77, .079),
                             (.45, 1.02, .063), (.38, 1.24, .042), (.28, 1.37, .009)]:
            rings.append([(side*x + width*math.cos(i*math.tau/6),
                           -.035 + width*.86*math.sin(i*math.tau/6), z) for i in range(6)])
        self.solid(rings, mat)

    def flame(self, z, width, height, phase, outer, core):
        lean = (-.055, -.13, .06, .11)[phase]
        height *= (1, .88, 1.07, .95)[phase]
        def tongue(y, w, h, mat):
            rings = []
            for u, r in [(0, .19), (.19, .83), (.42, 1), (.69, .63), (.86, .26), (1, .025)]:
                rings.append([(lean*u*u + w*r*math.cos(i*math.tau/10),
                               y + w*.65*r*math.sin(i*math.tau/10), z+u*h) for i in range(10)])
            self.solid(rings, mat)
        tongue(0, width, height, outer)
        tongue(-width*.58, width*.48, height*.65, core)

    def object(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        for mat in self.materials:
            mesh.materials.append(mat)
        for face, idx in zip(mesh.polygons, self.colors):
            face.material_index = idx
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        return obj


def candle(style, phase):
    m = Model()
    if style == 0:
        m.lathe([(0, .23), (.04, .32), (.10, .29), (.15, .15), (.24, .105),
                 (.34, .11), (.39, .25), (.44, .31), (.48, .29)], gilt)
        m.lathe([(.44, .19), (.50, .15), (1.15, .15), (1.21, .135)], wax)
        for x, y, z, h in [(-.09,-.099, .98,.19), (.075,-.131,1.045,.14), (.14,-.04,1.12,.08)]:
            m.oval(x, y, z, .048, h, wax)
        m.flame(1.185, .12, .48, phase, flame_gold, flame_light)
    elif style == 1:
        m.lathe([(0,.075), (.08,.13), (.19,.11), (.34,.09), (.56,.135), (.69,.12),
                 (.75,.23), (.82,.25), (1.04,.35), (1.13,.36)], iron, 8)
        m.lathe([(.19,.113), (.23,.12), (.26,.108)], gilt, 8)
        m.lathe([(.76,.249), (.82,.265), (.86,.262)], gilt, 8)
        m.lathe([(1.08,.366), (1.13,.375), (1.16,.34)], silver, 8)
        m.lathe([(1.12,.30), (1.18,.27), (1.21,.16)], ember)
        m.flame(1.13, .23, .60, phase, flame_gold, flame_light)
    else:
        m.lathe([(0,.19), (.05,.31), (.12,.29), (.18,.15), (.30,.145),
                 (.37,.21), (.42,.28), (.48,.25)], gilt, 10)
        m.lathe([(.43,.20), (.48,.16), (1.09,.151), (1.17,.14)], redwax)
        for side in (-1, 1):
            m.horn(side, silver)
        m.oval(0,-.14,.42,.115,.139,garnet)
        m.flame(1.145, .15, .51, phase, flame_red, flame_pink)
    return m.object(("Wachskelch", "Hoffackel", "Blutmondsichel")[style])


models = [[candle(row, col) for col in range(4)] for row in range(3)]
for i, row in enumerate(models):
    row[0].location.x = (i-1)*1.55
    row[0].select_set(True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/"tools/blender/vigillichter.glb"), export_format="GLB",
                          use_selection=True, export_texcoords=False, export_animations=False)

direction = Vector((.48, -5.4, 1.30)).normalized()
rotation = (-direction).to_track_quat("-Z", "Y")
right = rotation @ Vector((1, 0, 0))
up = rotation @ Vector((0, 1, 0))
for row, frames in enumerate(models):
    for col, obj in enumerate(frames):
        obj.location = right*((col-1.5)*TILE) + up*((1-row)*TILE*1.5 - .90)

scene.world = bpy.data.worlds.new("Blue night fill")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.32, .37, .50, 1)
for location, color, energy in [((-3,-5,6), (1,.88,.70), 3.4), ((3,-2,3), (.57,.74,1), 1.8),
                                ((2,3,3), (1,.72,.41), 2.8)]:
    bpy.ops.object.light_add(type="SUN")
    light = bpy.context.object
    light.rotation_euler = (-Vector(location)).to_track_quat("-Z","Y").to_euler()
    light.data.energy, light.data.color, light.data.angle = energy, color, .21
bpy.ops.object.camera_add(location=direction*16)
scene.camera = bpy.context.object
scene.camera.rotation_euler = rotation.to_euler()
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = TILE*4.5  # portrait atlas: height spans three 1.5:1 cells
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = WIDTH*4, HEIGHT*3
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(ROOT/"img/vigillichter.png")
bpy.ops.render.render(write_still=True)
