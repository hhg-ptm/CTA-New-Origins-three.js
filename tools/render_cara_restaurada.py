"""Render the same face shots for ae2f2b8, 3c3f01e and the restored worktree GLB.

Run from the repository root:
    blender --background --python tools/render_cara_restaurada.py

The two historical GLBs are extracted from git into a temporary directory; the
third model is the current working-tree public/models/survivor.glb, so the
comparison can be regenerated before or after committing.
"""
import math
import os
import subprocess
import tempfile
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path.cwd()
OUT = ROOT / 'docs' / 'evidence'
OUT.mkdir(parents=True, exist_ok=True)
TMP = Path(tempfile.mkdtemp(prefix='cara-restaurada-'))

MODELS = [
    ('ae2f2b8', 'ae2f2b8'),
    ('3c3f01e', '3c3f01e'),
    ('head', None),
]

SHOTS = [
    ('frente', (0.0, 2.4, 1.675), (0.0, 0.0, 1.675), 0.40, 0.0),
    ('3-4', (-1.35, 2.2, 1.78), (0.0, 0.0, 1.665), 0.42, 0.0),
    ('perfil', (2.4, 0.0, 1.675), (0.0, 0.0, 1.675), 0.42, 0.0),
    ('giro-menos54', (0.0, 2.4, 1.675), (0.0, 0.0, 1.675), 0.44, -0.95),
    ('giro-mas54', (0.0, 2.4, 1.675), (0.0, 0.0, 1.675), 0.44, 0.95),
]


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def extract(rev, path):
    data = subprocess.check_output(['git', 'show', f'{rev}:public/models/survivor.glb'])
    path.write_bytes(data)


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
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

    world = bpy.data.worlds.new('Neutral gray review environment')
    world.use_nodes = True
    background = world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (0.214, 0.214, 0.214, 1)
    background.inputs['Strength'].default_value = 0.7
    scene.world = world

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
    camera_data.type = 'ORTHO'
    camera = bpy.data.objects.new('Review camera', camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene, camera


def clear_head_pose(armature):
    pb = armature.pose.bones.get('HeadPivot')
    if pb is not None:
        pb.matrix_basis.identity()
        bpy.context.view_layer.update()


def yaw_head(armature, angle):
    pb = armature.pose.bones.get('HeadPivot')
    pivot = pb.head.copy()
    rot = (Matrix.Translation(pivot) @ Matrix.Rotation(angle, 4, 'Z') @
           Matrix.Translation(-pivot))
    pb.matrix = rot @ pb.matrix
    bpy.context.view_layer.update()


for label, rev in MODELS:
    if rev is None:
        glb = ROOT / 'public' / 'models' / 'survivor.glb'
    else:
        glb = TMP / f'{label}.glb'
        extract(rev, glb)
    scene, camera = setup_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb))
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE':
                node.interpolation = 'Closest'
                node.extension = 'CLIP'
    armature = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    for shot, location, target, scale, yaw in SHOTS:
        clear_head_pose(armature)
        if abs(yaw) > 1e-9:
            yaw_head(armature, yaw)
        camera.location = location
        point_at(camera, target)
        camera.data.ortho_scale = scale
        scene.render.resolution_x = 800
        scene.render.resolution_y = 800
        path = OUT / f'fase3B-cara-restaurada-{label}-{shot}.png'
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        print(f'Rendered {path}')
