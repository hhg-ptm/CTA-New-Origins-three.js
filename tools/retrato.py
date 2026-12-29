"""Hoja de contacto de un coche en un plató, para revisarlo antes de llevarlo al juego."""
import math

import bpy
import numpy as np

from modelado import bl


def portrait(path, color='b01c18', size=(960, 600), shots=None):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'AgX'
    paint = bpy.data.materials['Paint'].node_tree.nodes['Principled BSDF']
    rgb = [int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    paint.inputs['Base Color'].default_value = (*[c / 12.92 if c < 0.04 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb], 1)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    tree = world.node_tree
    # Cielo claro con horizonte oscuro: los reflejos enseñan si la chapa ondula.
    coord, sep, ramp = (tree.nodes.new(n) for n in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB'))
    tree.links.new(coord.outputs['Generated'], sep.inputs[0])
    tree.links.new(sep.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (0.10, 0.10, 0.11, 1)
    ramp.color_ramp.elements[1].color = (0.55, 0.68, 0.90, 1)
    for at, c in ((0.49, (0.10, 0.10, 0.10, 1)), (0.52, (0.30, 0.32, 0.34, 1)), (0.60, (0.95, 0.96, 1.0, 1)), (0.68, (0.25, 0.33, 0.48, 1)), (0.85, (0.30, 0.42, 0.65, 1))):
        ramp.color_ramp.elements.new(at).color = c
    tree.links.new(ramp.outputs[0], tree.nodes['Background'].inputs[0])
    tree.nodes['Background'].inputs[1].default_value = 0.9
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.0, 0.05, (0.75, 0.25, 0.5)
    scene.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=60)
    ground = bpy.data.materials.new('ground')
    ground.use_nodes = True
    ground.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.16, 0.165, 1)
    ground.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
    bpy.context.active_object.data.materials.append(ground)
    scene.render.resolution_x, scene.render.resolution_y = size
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    shots = shots or [((3.6, 1.35, 6.1), (0, 0.62, 0.1), 50), ((-3.8, 1.9, -5.9), (0, 0.62, -0.1), 50), ((9.5, 1.0, 0), (0, 0.68, 0), 62), ((0.9, 1.15, 8.0), (0, 0.65, 0), 85)]
    tiles = []
    # Los largos, desde más lejos, para que salgan enteros y a la vez se comparen.
    long = max((o.matrix_world @ v.co).y for o in scene.objects if o.type == 'MESH' and o.name.startswith('CarBody') for v in o.data.vertices) - min((o.matrix_world @ v.co).y for o in scene.objects if o.type == 'MESH' and o.name.startswith('CarBody') for v in o.data.vertices)
    back = 1.12 * max(1, long / 4.8)
    for i, (at, to, lens) in enumerate(shots):
        cam.data.lens = lens
        cam.location = bl([v * back for v in at])
        cam.rotation_euler = (bl(to) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = path.replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(scene.render.filepath)
        tiles.append(np.array(img.pixels[:], dtype=np.float32).reshape(size[1], size[0], 4))
    cols = 2
    rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)][::-1]
    sheet = np.vstack(rows)
    out = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0])
    out.pixels[:] = sheet.ravel()
    out.filepath_raw, out.file_format = path, 'PNG'
    out.save()
