"""Blender -b -P tools/blender/ankerring_bl.py — GLB und transparentes Sprite des Ankerrings."""
import math
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def metal(name, rgb, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = .64
    shader.inputs["Roughness"].default_value = roughness
    return mat


brass = metal("Hammered brass", (.58, .25, .043), .37)
rim = metal("Worn brass bevel", (.92, .57, .19), .28)
iron = metal("Forged iron", (.064, .071, .09), .56)
patina = metal("Aged bronze", (.19, .095, .031), .48)

# Geschlossener Querschnitt von der Rückseite über den blanken Rand in die Bohrung.
# Die Kanten jeder Facette sind Teil des Körpers und bleiben auch im GLB erkennbar.
profile = [
    (.170, .018), (.180, .008), (.180, -.007), (.161, -.029),
    (.130, -.030), (.102, -.012), (.099, .010), (.118, .028), (.158, .028),
]
sectors = 16
vertices, faces, slots = [], [], []
for i in range(sectors):
    angle = math.tau * (i + .5) / sectors
    for radius, depth in profile:
        vertices.append((radius * math.cos(angle), depth, .92 * radius * math.sin(angle)))
    for j, slot in enumerate([3, 3, 1, 0, 1, 3, 2, 2, 2]):
        nxt = (j + 1) % len(profile)
        a = i * len(profile)
        b = ((i + 1) % sectors) * len(profile)
        faces.append((a + j, b + j, b + nxt, a + nxt))
        slots.append(slot)
mesh = bpy.data.meshes.new("Faceted brass eye")
mesh.from_pydata(vertices, [], faces)
mesh.update()
eye = bpy.data.objects.new("Ankerring", mesh)
scene.collection.objects.link(eye)
for mat in (brass, rim, iron, patina):
    mesh.materials.append(mat)
for face, slot in zip(mesh.polygons, slots):
    face.material_index = slot

# Eine geschmiedete Hülse verbindet den Ring mit der Kette oder dem Uhrzeiger.
for z, radius, depth, mat in [(.166, .036, .064, iron), (.195, .039, .015, rim)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=radius, depth=depth, location=(0, 0, z))
    bpy.context.object.data.materials.append(mat)
for obj in scene.objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = eye
bpy.ops.object.join()
# Vollständige UV-Inseln für die Tangentenbasis der facettierten Metallflächen in Unreal.
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.005)
# Die achteckigen Deckel der Hülse benötigen Dreiecke für den glTF-Tangentenexport.
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.mesh.select_face_by_sides(number=4, type="GREATER")
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.gltf(filepath=str(ROOT / "tools/blender/ankerring.glb"), export_format="GLB",
                          use_selection=True, export_animations=False, export_texcoords=True, export_tangents=True)

scene.world = bpy.data.worlds.new("Cool tower fill")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.31, .37, .49, 1)
for direction, color, strength in [
    ((-3, -4, 5), (1, .90, .70), 4.3),
    ((3, -2, 1), (.64, .78, 1), 1.8),
    ((0, 2, 4), (1, .85, .53), 2.3),
]:
    bpy.ops.object.light_add(type="SUN")
    light = bpy.context.object
    light.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()
    light.data.energy, light.data.color, light.data.angle = strength, color, .22

direction = Vector((.24, -2, .14))
bpy.ops.object.camera_add(location=direction)
scene.camera = bpy.context.object
scene.camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = .44
scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 15
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(ROOT / "img/ankerring.png")
bpy.ops.render.render(write_still=True)
