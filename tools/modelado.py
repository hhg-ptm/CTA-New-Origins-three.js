"""Piezas comunes de tools/create_car.py y tools/create_bike.py.

Se modela en ejes de Three.js (Y arriba, morro hacia +Z) y se convierte al
escribir la malla.
"""
import math

import bpy
from mathutils import Matrix, Vector, noise

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough, metal=0.0, alpha=1.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    return m


MAT = {
    'Paint': material('Paint', (0.33, 0.085, 0.06), 0.32, 0.15),
    'Glass': material('Glass', (0.16, 0.21, 0.22), 0.06, 0.0, 0.2),
    'Trim': material('Trim', (0.022, 0.023, 0.025), 0.62),
    'Gap': material('Gap', (0.008, 0.008, 0.009), 0.95),
    'Chrome': material('Chrome', (0.62, 0.63, 0.64), 0.22, 0.95),
    'Headlight': material('Headlight', (0.86, 0.84, 0.76), 0.12, 0.1),
    'Indicator': material('Indicator', (0.8, 0.28, 0.03), 0.2),
    'TailLight': material('TailLight', (0.42, 0.012, 0.012), 0.18),
    'BeaconL': material('BeaconL', (0.02, 0.09, 0.62), 0.12),
    'BeaconR': material('BeaconR', (0.02, 0.09, 0.62), 0.12),
    'Tyre': material('Tyre', (0.02, 0.02, 0.021), 0.9),
    'Rim': material('Rim', (0.42, 0.43, 0.44), 0.35, 0.8),
    'Interior': material('Interior', (0.115, 0.11, 0.105), 0.9),
    'Seat': material('Seat', (0.27, 0.24, 0.2), 0.95),
    'Dial': material('Dial', (0.5, 0.52, 0.5), 0.4),
    'Plate': material('Plate', (0.78, 0.78, 0.74), 0.5),
}


def bl(p):
    return Vector((p[0], -p[2], p[1]))


def make(name, verts, faces, mat, angle=38, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([bl(v) for v in verts], [], faces)
    mesh.materials.append(MAT[mat])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    finish(obj, angle, smooth)
    return obj


def finish(obj, angle=38, smooth=True, recalc=True):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if recalc:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=0.0004)
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    obj.data.polygons.foreach_set('use_smooth', [smooth] * len(obj.data.polygons))
    obj.data.set_sharp_from_angle(angle=math.radians(angle))


def lerp(a, b, t):
    return a + (b - a) * t


def tube(name, path, r, mat, closed=False, sides=6):
    v, f = [], []
    m = len(path)
    for i, p in enumerate(path):
        p = Vector(p)
        a = Vector(path[(i - 1) % m if closed else max(0, i - 1)])
        b = Vector(path[(i + 1) % m if closed else min(m - 1, i + 1)])
        t = (b - a).normalized()
        up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        w = u.cross(t)
        for k in range(sides):
            c = k / sides * math.tau
            v.append(tuple(p + (u * math.cos(c) + w * math.sin(c)) * r))
    for i in range(m if closed else m - 1):
        j = (i + 1) % m
        for k in range(sides):
            f.append((i * sides + k, i * sides + (k + 1) % sides, j * sides + (k + 1) % sides, j * sides + k))
    if not closed:
        f += [tuple(range(sides)), tuple(range((m - 1) * sides, m * sides))]
    return make(name, v, f, mat, 60)


def rbox(name, size, at, mat, r=0.02, rot=(0, 0, 0), seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new('b', 'BEVEL')
    m.width = min(r, min(size) * 0.49)
    m.segments = min(seg, 3)
    bpy.ops.object.modifier_apply(modifier='b')
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    o.location = bl(at)
    bpy.ops.object.transform_apply(location=True, rotation=True)
    o.data.materials.append(MAT[mat])
    finish(o, 40, recalc=False)
    return o


def dust():
    """Polvo en los bajos y desgaste suave, en color por vértice."""
    for o in bpy.context.scene.objects:
        mesh = o.data
        layer = mesh.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        mesh.color_attributes.active_color = layer
        for poly in mesh.polygons:
            painted = mesh.materials[poly.material_index].name in ('Paint', 'Trim', 'Tyre', 'Rim')
            for li in poly.loop_indices:
                co = mesh.vertices[mesh.loops[li].vertex_index].co + (o.location if o.name.startswith('Wheel') else Vector())
                k = 1.0
                if painted:
                    k = 0.93 + 0.07 * noise.noise(co * 2.3)
                    k *= 1 - 0.38 * max(0, min(1, (0.50 - co.z) / 0.32)) * (0.8 + 0.35 * noise.noise(co * 6))
                layer.data[li].color_srgb = (k, k * 0.995, k * 0.98, 1)


def save(out, preview=None, near=1.0):
    """Escribe el `.glb` y, si se pide, cuatro vistas; `near` acerca la cámara."""
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True, export_vertex_color='ACTIVE',
                              export_yup=True, export_texcoords=False)
    print('triangles', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects for p in o.data.polygons))

    if preview:
        scene = bpy.context.scene
        scene.render.engine = 'BLENDER_EEVEE'
        world = bpy.data.worlds.new('w')
        world.use_nodes = True
        world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.65, 0.8, 1)
        world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
        scene.world = world
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy = 3.5
        sun.rotation_euler = (0.7, 0.3, 0.4)
        scene.collection.objects.link(sun)
        bpy.ops.mesh.primitive_plane_add(size=30)
        scene.render.resolution_x, scene.render.resolution_y = 900, 560
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        cam.data.lens = 50
        scene.collection.objects.link(cam)
        scene.camera = cam
        for i, p in enumerate(((3.9, 2.4, 5.0), (-4.4, 3.0, -4.6), (6.4, 1.3, 0.0), (3.4, 4.2, 1.2))):
            cam.location = bl([v * near for v in p])
            cam.rotation_euler = (bl((0, 0.65, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
            scene.render.filepath = preview.replace('.png', f'-{i}.png')
            bpy.ops.render.render(write_still=True)
