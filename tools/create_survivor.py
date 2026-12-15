import bpy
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

# Torso pivot and smooth, layered jacket/backpack silhouette.
torso = pivot('TorsoPivot', 0.76)
ellipsoid('Pelvis', torso, (0, 0, 0.06), (0.22, 0.145, 0.17), pants)
ellipsoid('JacketBody', torso, (0, 0, 0.37), (0.245, 0.16, 0.34), coat, 16, 10)
ellipsoid('Shoulders', torso, (0, 0, 0.56), (0.285, 0.15, 0.14), coat, 14, 8)
ellipsoid('Backpack', torso, (0, -0.17, 0.32), (0.16, 0.075, 0.24), pack)
for sx in (-1, 1):
    ellipsoid('Backpack strap', torso, (sx * 0.17, -0.12, 0.36), (0.035, 0.035, 0.25), coat_light)
    ellipsoid('Jacket cuff', torso, (sx * 0.26, 0, 0.1), (0.075, 0.09, 0.08), coat_light)

head = pivot('HeadPivot', 1.43)
ellipsoid('Neck', torso, (0, 0, 0.63), (0.09, 0.085, 0.12), skin)
ellipsoid('Head', head, (0, 0, 0.16), (0.135, 0.13, 0.17), skin, 14, 10)
ellipsoid('Hair', head, (0, -0.008, 0.27), (0.142, 0.14, 0.095), hair, 14, 8)
# Face points toward local +Y in Blender, exported as local -Z in Three.js.
ellipsoid('Nose', head, (0, 0.128, 0.13), (0.026, 0.035, 0.04), skin, 8, 6)
for sx in (-1, 1):
    ellipsoid('Ear', head, (sx * 0.135, 0, 0.14), (0.03, 0.035, 0.045), skin, 8, 6)

for sx, name in ((-1, 'ArmLeft'), (1, 'ArmRight')):
    arm = pivot(name, 1.27, sx * 0.27)
    ellipsoid('Sleeve', arm, (0, 0, -0.16), (0.085, 0.09, 0.2), coat)
    ellipsoid('Forearm', arm, (0, 0.012, -0.36), (0.065, 0.07, 0.17), coat_light)
    ellipsoid('Hand', arm, (0, 0.025, -0.51), (0.055, 0.055, 0.065), skin, 8, 6)

for sx, name in ((-1, 'LegLeft'), (1, 'LegRight')):
    leg = pivot(name, 0.78, sx * 0.11)
    ellipsoid('Thigh', leg, (0, 0, -0.21), (0.105, 0.11, 0.24), pants)
    ellipsoid('Knee', leg, (0, 0.015, -0.4), (0.082, 0.09, 0.085), pants)
    ellipsoid('Shin', leg, (0, 0, -0.54), (0.074, 0.085, 0.18), pants)
    ellipsoid('Boot', leg, (0, 0.055, -0.72), (0.095, 0.16, 0.085), boots)

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type == 'MESH' or o == root or o.parent == root:
        o.select_set(True)
bpy.context.view_layer.objects.active = root
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True)
print(f'Exported {out}')
