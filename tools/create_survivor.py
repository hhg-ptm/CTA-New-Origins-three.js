import bpy
import math
from pathlib import Path

out = Path.cwd() / 'public' / 'models' / 'survivor.glb'
out.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def mat(name, color, rough=0.82):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    return m

coat = mat('Worn blue jacket', (0.055, 0.13, 0.17))
coat_light = mat('Jacket seams', (0.09, 0.19, 0.22))
pants = mat('Charcoal trousers', (0.045, 0.052, 0.06))
boots = mat('Dark leather boots', (0.035, 0.03, 0.025), 0.58)
skin = mat('Skin', (0.55, 0.37, 0.24))
hair = mat('Dark hair', (0.055, 0.035, 0.025))
pack = mat('Canvas backpack', (0.16, 0.13, 0.09))

root = bpy.data.objects.new('SurvivorRoot', None)
bpy.context.collection.objects.link(root)

def pivot(name, z, x=0):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = root
    o.location = (x, 0, z)
    return o

def ellipsoid(name, parent, loc, scale, material, segments=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=(0, 0, 0))
    o = bpy.context.object
    o.name = name
    o.parent = parent
    o.location = loc
    o.scale = scale
    o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth = True
    return o

def loft(name, parent, profile, material, segments=12):
    """One continuous tapered surface. Profile: (z, cx, cy, rx, ry)."""
    reverse = profile[-1][0] < profile[0][0]
    verts = []
    faces = []
    for z, cx, cy, rx, ry in profile:
        for i in range(segments):
            a = 2 * 3.14159265 * i / segments
            verts.append((cx + rx * math.cos(a), cy + ry * math.sin(a), z))
    for r in range(len(profile) - 1):
        for i in range(segments):
            a = r * segments + i
            b = r * segments + (i + 1) % segments
            c = (r + 1) * segments + (i + 1) % segments
            d = (r + 1) * segments + i
            faces.append((a, d, c, b) if reverse else (a, b, c, d))
    faces.append(tuple(range(segments)) if reverse else tuple(reversed(range(segments))))
    top = (len(profile) - 1) * segments
    faces.append(tuple(top + i for i in range(segments)) if not reverse else tuple(reversed(range(top, top + segments))))
    mesh = bpy.data.meshes.new(name + ' mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    # Continuous normals remove the stacked-ring look while retaining one
    # shaped mesh per garment section.
    for p in mesh.polygons: p.use_smooth = True
    return obj

# Torso pivot and smooth, layered jacket/backpack silhouette.
torso = pivot('TorsoPivot', 0.76)
loft('Jacket and pelvis', torso, [
    (0.02, 0, 0, 0.17, 0.12), (0.12, 0, 0, 0.20, 0.135),
    (0.25, 0, 0, 0.175, 0.125), (0.38, 0, 0, 0.20, 0.135),
    (0.53, 0, 0, 0.245, 0.15), (0.63, 0, 0, 0.23, 0.14),
], coat, 16)
head = pivot('HeadPivot', 1.43)
ellipsoid('Neck', torso, (0, 0, 0.62), (0.075, 0.07, 0.11), skin)
loft('Head', head, [
    (0.02, 0, 0, 0.078, 0.082), (0.07, 0, 0, 0.105, 0.105),
    (0.17, 0, -0.004, 0.125, 0.12), (0.25, 0, -0.01, 0.11, 0.11),
    (0.31, 0, -0.012, 0.075, 0.08),
], skin, 14)
loft('Hair cap', head, [(0.235, 0, -0.005, 0.112, 0.11), (0.28, 0, -0.005, 0.12, 0.115), (0.34, 0, -0.005, 0.09, 0.09), (0.365, 0, -0.005, 0.025, 0.025)], hair, 14)
# Face points toward local +Y in Blender; facial details stay small and subtle.
ellipsoid('Nose', head, (0, 0.106, 0.14), (0.018, 0.025, 0.025), skin, 8, 6)

for sx, name in ((-1, 'ArmLeft'), (1, 'ArmRight')):
    arm = pivot(name, 1.27, sx * 0.25)
    loft('Sleeve and forearm', arm, [
        (0.02, 0, 0, 0.075, 0.078), (-0.12, 0, 0.005, 0.086, 0.085),
        (-0.28, 0, 0.012, 0.067, 0.068), (-0.43, 0, 0.02, 0.052, 0.055),
    ], coat, 10)
    ellipsoid('Hand', arm, (0, 0.025, -0.48), (0.047, 0.05, 0.06), skin, 10, 6)

for sx, name in ((-1, 'LegLeft'), (1, 'LegRight')):
    leg = pivot(name, 0.78, sx * 0.11)
    loft('Trouser leg', leg, [
        (0.02, 0, 0, 0.095, 0.105), (-0.16, 0, 0, 0.105, 0.11),
        (-0.34, 0, 0.005, 0.083, 0.09), (-0.51, 0, 0, 0.068, 0.075),
        (-0.66, 0, 0, 0.065, 0.072),
    ], pants, 10)
    loft('Boot', leg, [
        (-0.77, 0, 0.055, 0.055, 0.105), (-0.75, 0, 0.055, 0.075, 0.14),
        (-0.70, 0, 0.025, 0.074, 0.125), (-0.65, 0, 0, 0.064, 0.085),
    ], boots, 10)

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type == 'MESH' or o == root or o.parent == root:
        o.select_set(True)
bpy.context.view_layer.objects.active = root
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True)
print(f'Exported {out}')
