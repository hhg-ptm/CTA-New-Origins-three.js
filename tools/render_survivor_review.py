"""Render repeatable neutral review views of the current survivor GLB."""
import bpy
import os
from mathutils import Vector
from pathlib import Path

ROOT = Path.cwd()
MODEL = ROOT / 'public' / 'models' / 'survivor.glb'
OUT = ROOT / 'docs' / 'evidence'
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(MODEL))

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = False
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = 0
scene.view_settings.gamma = 1

# sRGB #808080 corresponds approximately to linear 0.214 in Blender.
world = bpy.data.worlds.new('Neutral gray review environment')
world.use_nodes = True
background = world.node_tree.nodes.get('Background')
background.inputs['Color'].default_value = (0.214, 0.214, 0.214, 1)
background.inputs['Strength'].default_value = 0.7
scene.world = world

def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()

sun_data = bpy.data.lights.new('Neutral soft directional key', 'SUN')
sun_data.energy = 1.4
sun_data.angle = 0.28
sun = bpy.data.objects.new('Neutral soft directional key', sun_data)
scene.collection.objects.link(sun)
sun.location = (3.5, 4.5, 5)
point_at(sun, (0, 0, 0.9))

fill_data = bpy.data.lights.new('Neutral ambient fill', 'AREA')
fill_data.energy = 180
fill_data.shape = 'DISK'
fill_data.size = 4.5
fill = bpy.data.objects.new('Neutral ambient fill', fill_data)
scene.collection.objects.link(fill)
fill.location = (-3.5, 2.0, 2.7)
point_at(fill, (0, 0, 1))

camera_data = bpy.data.cameras.new('Review camera')
camera = bpy.data.objects.new('Review camera', camera_data)
scene.collection.objects.link(camera)
camera_data.type = 'ORTHO'
scene.camera = camera

# Neutral ground only for the game-distance view (hidden for the studio views).
ground_mesh = bpy.data.meshes.new('Review ground')
ground_mesh.from_pydata([(-15, -15, 0), (15, -15, 0), (15, 15, 0), (-15, 15, 0)], [], [(0, 1, 2, 3)])
ground_mat = bpy.data.materials.new('Neutral ground')
ground_mat.use_nodes = True
ground_bsdf = ground_mat.node_tree.nodes.get('Principled BSDF')
ground_bsdf.inputs['Base Color'].default_value = (0.21, 0.21, 0.21, 1)
ground_bsdf.inputs['Roughness'].default_value = 1.0
ground_mesh.materials.append(ground_mat)
ground = bpy.data.objects.new('Review ground', ground_mesh)
scene.collection.objects.link(ground)
ground.hide_render = True

phase = os.environ.get('SURVIVOR_REVIEW_PHASE', 'fase0')
views = (
    (f'{phase}-frente.png', (0, 4.2, 0.90), (0, 0, 0.90), 2.05, (1000, 1200)),
    (f'{phase}-lado.png', (4.2, 0, 0.90), (0, 0, 0.90), 2.05, (1000, 1200)),
    (f'{phase}-cabeza.png', (0, 2.2, 1.675), (0, 0, 1.675), 0.48, (1000, 1000)),
    (f'{phase}-cabeza-lado.png', (2.2, 0, 1.675), (0, 0, 1.675), 0.48, (1000, 1000)),
    (f'{phase}-cabeza-tres.png', (1.35, 2.1, 1.76), (0, 0, 1.675), 0.48, (1000, 1000)),
    (f'{phase}-cuerpo.png', (0, 4.2, 1.17), (0, 0, 1.17), 0.92, (1000, 1000)),
    (f'{phase}-cuerpo-tres.png', (2.1, 3.6, 1.32), (0, 0, 1.14), 0.98, (1000, 1000)),
    (f'{phase}-piernas.png', (0.9, 4.2, 0.46), (0, 0, 0.44), 1.06, (1000, 1000)),
    # Same framing as reference A (3/4 head and neck, 572x578 aspect): camera on the
    # character's left-front so the nose points to the viewer's left as in the photo.
    (f'{phase}-cabeza-A.png', (-1.55, 2.25, 1.85), (-0.005, 0, 1.62), 0.56, (800, 808)),
    # Game-distance view: same isometric direction as the game camera (azimuth 45 deg,
    # elevation 30 deg) with a neutral floor. A 1.8 m figure is ~160 px tall here; the
    # game's default zoom 0.68 (90.5 px/m * 0.68) shows it ~96 px tall on a 1080p canvas.
    (f'{phase}-juego.png', (8.0, 8.0, 7.45), (0, 0, 0.92), 12.5, (1280, 720), True),
)

for filename, location, target, scale, resolution, *ground_flag in views:
    with_ground = bool(ground_flag and ground_flag[0])
    ground.hide_render = not with_ground
    # The big disk fill makes a bright hotspot on the floor; the game view relies on the
    # sky + sun and the floor bounce instead.
    fill.hide_render = with_ground
    camera.location = location
    point_at(camera, target)
    camera_data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.filepath = str(OUT / filename)
    bpy.ops.render.render(write_still=True)
    print(f'Rendered {OUT / filename}')
