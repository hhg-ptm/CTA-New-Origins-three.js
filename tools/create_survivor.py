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

def child_pivot(name, parent, x, z):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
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
head = child_pivot('HeadPivot', torso, 0, 0.67)
ellipsoid('Neck', torso, (0, 0, 0.62), (0.075, 0.07, 0.11), skin)
loft('Head', head, [
    (0.02, 0, 0, 0.078, 0.082), (0.07, 0, 0, 0.105, 0.105),
    (0.17, 0, -0.004, 0.125, 0.12), (0.25, 0, -0.01, 0.11, 0.11),
    (0.31, 0, -0.012, 0.075, 0.08),
], skin, 14)
def scalp_cap(parent):
    segments = 24
    # Follow the head's crown rings closely, covering its flat top while the
    # front hairline stays high and the back falls toward the nape.
    rings = [(0.316, 0.079, 0.083), (0.305, 0.091, 0.093), (0.285, 0.103, 0.105),
             (0.26, 0.115, 0.116), (0.235, 0.12, 0.12), (0.215, 0.119, 0.118)]
    verts = []
    faces = []
    for z, rx, ry in rings:
        for i in range(segments):
            a = 2 * math.pi * i / segments
            front = max(0, math.sin(a))
            back = max(0, -math.sin(a))
            hairline_z = z + 0.035 * front ** 2 - 0.018 * back ** 2
            # Offset slightly beyond the skull to prevent z-fighting.
            verts.append((rx * math.cos(a), -0.006 + ry * math.sin(a), hairline_z + 0.003))
    # Ring order runs from the crown down. Keep the lower hairline open so it
    # sits directly against the skull instead of making a dark forehead flap.
    for r in range(len(rings) - 1):
        for i in range(segments):
            a = r * segments + i
            b = r * segments + (i + 1) % segments
            c = (r + 1) * segments + (i + 1) % segments
            d = (r + 1) * segments + i
            faces.append((a, d, c, b))
    faces.append(tuple(range(segments)))
    mesh = bpy.data.meshes.new('Scalp cap mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(hair)
    mesh.update()
    obj = bpy.data.objects.new('Scalp cap', mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    for poly in mesh.polygons: poly.use_smooth = True

scalp_cap(head)
# Face points toward local +Y in Blender. Add separate, low-profile features
# so the face reads from the front without turning into a toy-like mask.
for sx in (-1, 1):
    ellipsoid('Ear', head, (sx * 0.119, 0.002, 0.145), (0.022, 0.026, 0.038), skin, 10, 7)
    ellipsoid('Eye', head, (sx * 0.044, 0.111, 0.184), (0.014, 0.009, 0.011), hair, 10, 6)
    ellipsoid('Brow', head, (sx * 0.044, 0.108, 0.207), (0.024, 0.007, 0.008), hair, 10, 6)
ellipsoid('Nose', head, (0, 0.121, 0.146), (0.019, 0.025, 0.032), skin, 10, 7)
ellipsoid('Mouth', head, (0, 0.104, 0.104), (0.022, 0.006, 0.006), hair, 10, 6)

for sx, name in ((-1, 'ArmLeft'), (1, 'ArmRight')):
    side = 'Left' if sx < 0 else 'Right'
    arm = child_pivot(name, torso, sx * 0.25, 0.51)
    loft('Upper sleeve', arm, [
        (0.025, 0, 0, 0.077, 0.079), (-0.08, 0, 0.003, 0.087, 0.087),
        (-0.20, 0, 0.008, 0.071, 0.073), (-0.245, 0, 0.01, 0.062, 0.064),
    ], coat, 14)
    elbow = child_pivot('Elbow' + side, arm, 0, -0.235)
    ellipsoid('Elbow joint', elbow, (0, 0.008, 0), (0.061, 0.064, 0.061), coat, 12, 8)
    loft('Forearm sleeve', elbow, [
        (0.015, 0, 0.008, 0.061, 0.064), (-0.08, 0, 0.014, 0.066, 0.067),
        (-0.20, 0, 0.02, 0.052, 0.055), (-0.245, 0, 0.02, 0.045, 0.049),
    ], coat_light, 14)
    ellipsoid('Hand', elbow, (0, 0.025, -0.285), (0.043, 0.05, 0.054), skin, 10, 7)

for sx, name in ((-1, 'LegLeft'), (1, 'LegRight')):
    side = 'Left' if sx < 0 else 'Right'
    leg = pivot(name, 0.78, sx * 0.11)
    loft('Thigh trouser', leg, [
        (0.02, 0, 0, 0.095, 0.105), (-0.12, 0, 0, 0.105, 0.11),
        (-0.27, 0, 0.004, 0.084, 0.09), (-0.34, 0, 0.004, 0.071, 0.077),
    ], pants, 14)
    knee = child_pivot('Knee' + side, leg, 0, -0.33)
    ellipsoid('Knee joint', knee, (0, 0.004, 0), (0.073, 0.079, 0.073), pants, 12, 8)
    loft('Calf trouser', knee, [
        (0.015, 0, 0.004, 0.071, 0.077), (-0.11, 0, 0.004, 0.076, 0.079),
        (-0.24, 0, 0, 0.062, 0.068), (-0.34, 0, 0, 0.058, 0.064),
    ], pants, 14)
    loft('Boot', knee, [
        (-0.44, 0, 0.055, 0.055, 0.105), (-0.42, 0, 0.055, 0.075, 0.14),
        (-0.37, 0, 0.025, 0.074, 0.125), (-0.33, 0, 0, 0.062, 0.08),
    ], boots, 12)

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type == 'MESH' or o == root or o.parent == root:
        o.select_set(True)
bpy.context.view_layer.objects.active = root
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True)
print(f'Exported {out}')
