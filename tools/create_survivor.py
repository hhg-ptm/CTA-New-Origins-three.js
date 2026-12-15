"""Generate the original, skinned survivor model used by the Three.js build."""
import bpy
import bmesh
import math
from pathlib import Path

OUT = Path.cwd() / 'public' / 'models' / 'survivor.glb'
OUT.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def make_material(name, color, roughness=0.88):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return material

materials = [
    make_material('Worn blue jacket', (0.055, 0.13, 0.17)),
    make_material('Charcoal trousers', (0.045, 0.052, 0.06)),
    make_material('Dark leather boots', (0.035, 0.03, 0.025), 0.72),
    make_material('Skin', (0.55, 0.37, 0.24), 0.82),
    make_material('Dark brown hair', (0.045, 0.026, 0.016)),
    make_material('Eye white', (0.74, 0.66, 0.53), 0.72),
]
JACKET, TROUSERS, BOOTS, SKIN, HAIR, EYE = range(len(materials))

root = bpy.data.objects.new('SurvivorRoot', None)
bpy.context.collection.objects.link(root)

# Mesh data is assembled into a single skinned body. The arm and leg lofts
# each cross their joint as one surface; weights blend across the hinge zones.
vertices = []
faces = []
face_materials = []
vertex_weights = []

def add_loft(profile, material_index, weight_function, segments=18):
    reverse = profile[-1][0] < profile[0][0]
    start = len(vertices)
    for z, cx, cy, rx, ry in profile:
        for i in range(segments):
            angle = 2 * math.pi * i / segments
            x = cx + rx * math.cos(angle)
            y = cy + ry * math.sin(angle)
            vertices.append((x, y, z))
            vertex_weights.append(weight_function(x, y, z))
    for ring in range(len(profile) - 1):
        for i in range(segments):
            a = start + ring * segments + i
            b = start + ring * segments + (i + 1) % segments
            c = start + (ring + 1) * segments + (i + 1) % segments
            d = start + (ring + 1) * segments + i
            faces.append((a, d, c, b) if reverse else (a, b, c, d))
            face_materials.append(material_index)
    faces.append(tuple(start + i for i in (range(segments) if reverse else reversed(range(segments)))))
    face_materials.append(material_index)
    top = start + (len(profile) - 1) * segments
    faces.append(tuple(top + i for i in (range(segments) if not reverse else reversed(range(segments)))))
    face_materials.append(material_index)

def add_ellipsoid(center, scale, material_index, weight_function, segments=16, rings=10):
    start = len(vertices)
    cx, cy, cz = center
    sx, sy, sz = scale
    for row in range(rings + 1):
        theta = math.pi * row / rings
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            x = cx + sx * math.sin(theta) * math.cos(phi)
            y = cy + sy * math.sin(theta) * math.sin(phi)
            z = cz + sz * math.cos(theta)
            vertices.append((x, y, z))
            vertex_weights.append(weight_function(x, y, z))
    for row in range(rings):
        for col in range(segments):
            a = start + row * segments + col
            b = start + row * segments + (col + 1) % segments
            c = start + (row + 1) * segments + (col + 1) % segments
            d = start + (row + 1) * segments + col
            faces.append((a, d, c, b))
            face_materials.append(material_index)

def smooth_blend(z, lower_z, upper_z):
    t = max(0.0, min(1.0, (z - lower_z) / (upper_z - lower_z)))
    return t * t * (3 - 2 * t)

def torso_weights(_x, _y, z):
    spine = smooth_blend(z, 0.84, 1.02)
    return {'Hips': 1 - spine, 'TorsoPivot': spine}

def neck_weights(_x, _y, z):
    head = smooth_blend(z, 1.40, 1.49)
    return {'TorsoPivot': 1 - head, 'HeadPivot': head}

def arm_weights(side):
    upper_name, lower_name = f'Arm{side}', f'Elbow{side}'
    def weight(_x, _y, z):
        lower = smooth_blend(1.12 - z, 0.0, 0.16)
        return {upper_name: 1 - lower, lower_name: lower}
    return weight

def leg_weights(side):
    upper_name, lower_name = f'Leg{side}', f'Knee{side}'
    def weight(_x, _y, z):
        lower = smooth_blend(0.50 - z, 0.0, 0.12)
        return {upper_name: 1 - lower, lower_name: lower}
    return weight

def one_bone(name):
    return lambda _x, _y, _z: {name: 1.0}

# Distinct hips and waist sit between the two legs and the jacket.
add_loft([
    (0.68, 0, 0, 0.13, 0.09), (0.72, 0, 0, 0.18, 0.12),
    (0.80, 0, 0, 0.22, 0.135), (0.89, 0, 0, 0.21, 0.13),
    (0.96, 0, 0, 0.17, 0.115),
], TROUSERS, one_bone('Hips'))
add_loft([
    (0.90, 0, 0, 0.16, 0.11), (0.97, 0, 0, 0.19, 0.125),
    (1.07, 0, 0, 0.18, 0.12), (1.23, 0, 0, 0.195, 0.13),
    (1.39, 0, 0, 0.235, 0.145), (1.47, 0, 0, 0.22, 0.135),
], JACKET, torso_weights)

# Neck, skull, and a fitted scalp shell.
add_loft([
    (1.39, 0, 0, 0.066, 0.064), (1.43, 0, 0, 0.074, 0.07),
    (1.49, 0, 0, 0.069, 0.066),
], SKIN, neck_weights, 14)
head_weight = one_bone('HeadPivot')
add_ellipsoid((0, 0, 1.59), (0.125, 0.12, 0.165), SKIN, head_weight, 20, 14)

def add_scalp_cap():
    segments = 28
    latitudes = (0.01, 0.22, 0.44, 0.66, 0.88, 1.10, 1.30, 1.48)
    start = len(vertices)
    for theta in latitudes:
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            front = max(0.0, math.sin(phi))
            back = max(0.0, -math.sin(phi))
            x = 0.136 * math.sin(theta) * math.cos(phi)
            y = 0.131 * math.sin(theta) * math.sin(phi)
            z = 1.59 + 0.173 * math.cos(theta) + 0.02 * front ** 2 - 0.012 * back ** 2
            vertices.append((x, y, z + 0.004))
            vertex_weights.append({'HeadPivot': 1.0})
    for row in range(len(latitudes) - 1):
        for col in range(segments):
            a = start + row * segments + col
            b = start + row * segments + (col + 1) % segments
            c = start + (row + 1) * segments + (col + 1) % segments
            d = start + (row + 1) * segments + col
            faces.append((a, d, c, b))
            face_materials.append(HAIR)
    faces.append(tuple(start + i for i in range(segments)))
    face_materials.append(HAIR)

add_scalp_cap()

# Face points toward +Y in Blender (local -Z after glTF export).
for side in (-1, 1):
    add_ellipsoid((side * 0.12, 0, 1.585), (0.023, 0.027, 0.036), SKIN, head_weight, 12, 8)
    add_ellipsoid((side * 0.044, 0.11, 1.625), (0.015, 0.011, 0.012), EYE, head_weight, 12, 8)
    add_ellipsoid((side * 0.044, 0.12, 1.625), (0.006, 0.005, 0.007), HAIR, head_weight, 10, 6)
    add_ellipsoid((side * 0.044, 0.108, 1.646), (0.023, 0.007, 0.007), HAIR, head_weight, 12, 6)
add_ellipsoid((0, 0.119, 1.586), (0.018, 0.026, 0.028), SKIN, head_weight, 12, 8)
add_ellipsoid((0, 0.111, 1.547), (0.022, 0.006, 0.005), HAIR, head_weight, 12, 6)

# Continuous sleeves: each profile crosses the elbow, with blended weights.
for side, sign in (('Left', -1), ('Right', 1)):
    arm_x = sign * 0.25
    add_loft([
        (1.45, sign * 0.205, 0, 0.073, 0.078),
        (1.39, sign * 0.24, 0, 0.086, 0.086),
        (1.25, sign * 0.265, 0, 0.074, 0.076),
        (1.12, sign * 0.275, 0, 0.064, 0.068),
        (1.03, sign * 0.275, 0, 0.059, 0.062),
        (0.93, sign * 0.27, 0.012, 0.058, 0.062),
        (0.83, sign * 0.265, 0.02, 0.047, 0.052),
    ], JACKET, arm_weights(side), 16)
    add_ellipsoid((arm_x + sign * 0.015, 0.025, 0.785), (0.042, 0.047, 0.052), SKIN, one_bone(f'Elbow{side}'), 12, 8)

# One trouser surface runs from the pelvis, across each knee, to the ankle.
for side, sign in (('Left', -1), ('Right', 1)):
    leg_x = sign * 0.11
    add_loft([
        (0.84, leg_x, 0, 0.086, 0.096), (0.74, leg_x, 0, 0.103, 0.11),
        (0.62, leg_x, 0, 0.101, 0.105), (0.51, leg_x, 0, 0.083, 0.09),
        (0.43, leg_x, 0.004, 0.073, 0.08), (0.35, leg_x, 0.004, 0.075, 0.081),
        (0.23, leg_x, 0, 0.062, 0.068), (0.12, leg_x, 0, 0.056, 0.06),
    ], TROUSERS, leg_weights(side), 16)
    add_ellipsoid((leg_x, 0.035, 0.07), (0.069, 0.13, 0.065), BOOTS, one_bone(f'Foot{side}'), 14, 8)

# Build the armature in the same rest-pose coordinates as the mesh.
arm_data = bpy.data.armatures.new('Survivor skeleton')
armature = bpy.data.objects.new('SurvivorRig', arm_data)
bpy.context.collection.objects.link(armature)
armature.parent = root
bpy.context.view_layer.objects.active = armature
armature.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
edit = arm_data.edit_bones

def bone(name, head, tail, parent=None, connected=False):
    item = edit.new(name)
    item.head = head
    item.tail = tail
    if parent:
        item.parent = edit[parent]
        item.use_connect = connected
    return item

bone('Hips', (0, 0, 0.68), (0, 0, 0.94))
bone('TorsoPivot', (0, 0, 0.94), (0, 0, 1.43), 'Hips', True)
bone('HeadPivot', (0, 0, 1.43), (0, 0, 1.74), 'TorsoPivot', True)
for side, sign in (('Left', -1), ('Right', 1)):
    shoulder = (sign * 0.205, 0, 1.42)
    elbow = (sign * 0.275, 0, 1.03)
    wrist = (sign * 0.265, 0.02, 0.82)
    bone(f'Arm{side}', shoulder, elbow, 'TorsoPivot')
    bone(f'Elbow{side}', elbow, wrist, f'Arm{side}', True)
    hip = (sign * 0.11, 0, 0.82)
    knee = (sign * 0.11, 0, 0.43)
    ankle = (sign * 0.11, 0, 0.12)
    toe = (sign * 0.11, 0.13, 0.07)
    bone(f'Leg{side}', hip, knee, 'Hips')
    bone(f'Knee{side}', knee, ankle, f'Leg{side}', True)
    bone(f'Foot{side}', ankle, toe, f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')
armature.select_set(False)

mesh = bpy.data.meshes.new('Survivor continuous body mesh')
mesh.from_pydata(vertices, [], faces)
for material in materials:
    mesh.materials.append(material)
mesh.update()
for polygon, material_index in zip(mesh.polygons, face_materials):
    polygon.material_index = material_index
    polygon.use_smooth = True

body = bpy.data.objects.new('Survivor continuous body', mesh)
bpy.context.collection.objects.link(body)
body.parent = root
for bone_name in [item.name for item in arm_data.bones]:
    body.vertex_groups.new(name=bone_name)
for index, weights in enumerate(vertex_weights):
    total = sum(max(0.0, weight) for weight in weights.values())
    for group_name, weight in weights.items():
        if weight > 0.001:
            body.vertex_groups[group_name].add([index], max(0.0, weight) / total, 'REPLACE')
modifier = body.modifiers.new('Survivor skin', 'ARMATURE')
modifier.object = armature
body.parent = armature
body.matrix_parent_inverse = armature.matrix_world.inverted()
body['source'] = 'Generated by tools/create_survivor.py; original project asset.'
armature.show_in_front = True

root.select_set(True)
armature.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = armature
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True)
print(f'Exported {OUT}')
