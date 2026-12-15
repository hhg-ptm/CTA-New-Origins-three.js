"""Build the original low-poly survivor and export its skinned GLB."""
import bpy
import math
from pathlib import Path

OUT = Path.cwd() / 'public' / 'models' / 'survivor.glb'
OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def material(name, color, roughness=0.9):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    specular = shader.inputs.get('Specular IOR Level')
    if specular:
        specular.default_value = 0.2
    return result


materials = [
    material('Olive field jacket', (0.12, 0.14, 0.10)),
    material('Olive field trousers', (0.105, 0.12, 0.083)),
    material('Dark worn boots', (0.035, 0.031, 0.025), 0.82),
    material('Warm skin', (0.48, 0.32, 0.22)),
    material('Short dark brown hair', (0.026, 0.016, 0.011)),
    material('Hair facets', (0.035, 0.021, 0.014)),
    material('Eyes and brows', (0.045, 0.03, 0.023)),
    material('Muted lips', (0.20, 0.105, 0.075)),
    material('Olive field vest', (0.075, 0.095, 0.071)),
    material('Vest pouches', (0.055, 0.071, 0.054)),
    material('Webbing', (0.09, 0.095, 0.061)),
    material('Forest knee pads', (0.055, 0.078, 0.049)),
    material('Dark olive gloves', (0.043, 0.052, 0.038)),
    material('Camo ash', (0.14, 0.15, 0.12)),
    material('Camo olive', (0.095, 0.12, 0.078)),
    material('Camo charcoal', (0.055, 0.066, 0.052)),
    material('Camo stone', (0.18, 0.16, 0.12)),
]
(
    JACKET, TROUSERS, BOOTS, SKIN, HAIR, HAIR_FACET, FACE_DARK, LIP,
    VEST, POUCH, WEBBING, KNEEPAD, GLOVE, CAMO_ASH, CAMO_OLIVE,
    CAMO_CHARCOAL, CAMO_STONE,
) = range(len(materials))

root = bpy.data.objects.new('SurvivorRoot', None)
bpy.context.collection.objects.link(root)
vertices, faces, face_materials, vertex_weights = [], [], [], []


def camo_material(x, y, z):
    gx, gy, gz = math.floor(x * 31), math.floor(y * 31), math.floor(z * 58)
    value = ((gx * 73856093) ^ (gy * 19349663) ^ (gz * 83492791)) & 0xFFFFFFFF
    value /= 0xFFFFFFFF
    if value < 0.18:
        return CAMO_CHARCOAL
    if value < 0.50:
        return CAMO_OLIVE
    if value < 0.82:
        return CAMO_ASH
    return CAMO_STONE


def add_loft(profile, material_index, weight_fn, segments=12, camo=False):
    if camo:
        dense = [profile[0]]
        for lower, upper in zip(profile, profile[1:]):
            steps = max(1, math.ceil(abs(upper[0] - lower[0]) / 0.026))
            for step in range(1, steps):
                t = step / steps
                dense.append(tuple(a + (b - a) * t for a, b in zip(lower, upper)))
            dense.append(upper)
        profile, segments = dense, 20
    reverse = profile[-1][0] < profile[0][0]
    start = len(vertices)
    for z, cx, cy, rx, ry in profile:
        for index in range(segments):
            angle = 2 * math.pi * index / segments
            x, y = cx + rx * math.cos(angle), cy + ry * math.sin(angle)
            vertices.append((x, y, z))
            vertex_weights.append(weight_fn(x, y, z))
    for ring in range(len(profile) - 1):
        for index in range(segments):
            a = start + ring * segments + index
            b = start + ring * segments + (index + 1) % segments
            c = start + (ring + 1) * segments + (index + 1) % segments
            d = start + (ring + 1) * segments + index
            face = (a, d, c, b) if reverse else (a, b, c, d)
            faces.append(face)
            if camo:
                center = tuple(sum(vertices[item][axis] for item in face) / 4 for axis in range(3))
                face_materials.append(camo_material(*center))
            else:
                face_materials.append(material_index)
    faces.append(tuple(start + i for i in (range(segments) if reverse else reversed(range(segments)))))
    face_materials.append(material_index)
    top = start + (len(profile) - 1) * segments
    faces.append(tuple(top + i for i in (range(segments) if not reverse else reversed(range(segments)))))
    face_materials.append(material_index)


def add_ellipsoid(center, scale, material_index, weight_fn, segments=10, rings=7, rotation_y=0.0):
    start = len(vertices)
    cx, cy, cz = center
    sx, sy, sz = scale
    for row in range(rings + 1):
        theta = math.pi * row / rings
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            lx, lz = sx * math.sin(theta) * math.cos(phi), sz * math.cos(theta)
            x = cx + lx * math.cos(rotation_y) + lz * math.sin(rotation_y)
            y = cy + sy * math.sin(theta) * math.sin(phi)
            z = cz - lx * math.sin(rotation_y) + lz * math.cos(rotation_y)
            vertices.append((x, y, z))
            vertex_weights.append(weight_fn(x, y, z))
    for row in range(rings):
        for col in range(segments):
            a = start + row * segments + col
            b = start + row * segments + (col + 1) % segments
            c = start + (row + 1) * segments + (col + 1) % segments
            d = start + (row + 1) * segments + col
            faces.append((a, d, c, b))
            face_materials.append(material_index)


def add_panel(outline, mat_index, weight_fn, surface_fn, offset=0.012):
    start = len(vertices)
    for x, z in outline:
        y = surface_fn(x, z) + offset
        vertices.append((x, y, z))
        vertex_weights.append(weight_fn(x, y, z))
    center_x = sum(x for x, _z in outline) / len(outline)
    center_z = sum(z for _x, z in outline) / len(outline)
    center_y = surface_fn(center_x, center_z) + offset
    center = len(vertices)
    vertices.append((center_x, center_y, center_z))
    vertex_weights.append(weight_fn(center_x, center_y, center_z))
    for index in range(len(outline)):
        faces.append((center, start + (index + 1) % len(outline), start + index))
        face_materials.append(mat_index)


def smooth_blend(value, low, high):
    t = max(0.0, min(1.0, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def torso_weights(_x, _y, z):
    t = smooth_blend(z, 0.82, 1.02)
    return {'Hips': 1 - t, 'TorsoPivot': t}


def neck_weights(_x, _y, z):
    t = smooth_blend(z, 1.40, 1.49)
    return {'TorsoPivot': 1 - t, 'HeadPivot': t}


def arm_weights(side):
    def weight(_x, _y, z):
        lower = smooth_blend(1.10 - z, 0.0, 0.17)
        return {f'Arm{side}': 1 - lower, f'Elbow{side}': lower}
    return weight


def leg_weights(side):
    def weight(_x, _y, z):
        lower = smooth_blend(0.50 - z, 0.0, 0.12)
        return {f'Leg{side}': 1 - lower, f'Knee{side}': lower}
    return weight


def one_bone(name):
    return lambda _x, _y, _z: {name: 1.0}


# Rebuilt body proportions: a wide pelvis, a visibly tapered waist and a deep
# chest. The greater depth is concentrated in the torso and limbs, not a global
# stretch, so the head and hands keep their natural size.
add_loft([
    (0.67, 0, 0, 0.125, 0.115), (0.72, 0, 0, 0.16, 0.145),
    (0.80, 0, 0, 0.19, 0.16), (0.88, 0, 0, 0.185, 0.155),
    (0.96, 0, 0, 0.17, 0.14),
], TROUSERS, one_bone('Hips'), camo=True)

TORSO = [
    (0.90, 0, 0, 0.16, 0.14), (0.98, 0, 0, 0.18, 0.155),
    (1.07, 0, 0, 0.18, 0.16), (1.20, 0, 0, 0.205, 0.175),
    (1.32, 0, 0, 0.232, 0.19), (1.40, 0, 0, 0.245, 0.18),
]
add_loft(TORSO, JACKET, torso_weights, camo=True)


def torso_front(x, z):
    for (z0, _cx0, _cy0, rx0, ry0), (z1, _cx1, _cy1, rx1, ry1) in zip(TORSO, TORSO[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t
            return ry * math.sqrt(max(0.04, 1 - (x / rx) ** 2))
    return 0.14


# One continuous vest follows the chest contour; two smaller pouches sit over it.
add_panel([
    (-0.17, 1.04), (0.17, 1.04), (0.18, 1.25), (0.145, 1.345),
    (0.09, 1.375), (-0.09, 1.375), (-0.145, 1.345), (-0.18, 1.25),
], VEST, torso_weights, torso_front, 0.042)
for sign in (-1, 1):
    add_panel([
        (sign * 0.125, 1.105), (sign * 0.052, 1.105),
        (sign * 0.052, 1.205), (sign * 0.125, 1.205),
    ], POUCH, torso_weights, torso_front, 0.056)

strap_a, strap_b = (-0.17, 1.40), (0.17, 0.96)
dx, dz = strap_b[0] - strap_a[0], strap_b[1] - strap_a[1]
length = math.hypot(dx, dz)
nx, nz = -dz / length * 0.016, dx / length * 0.016
add_panel([
    (strap_a[0] + nx, strap_a[1] + nz), (strap_a[0] - nx, strap_a[1] - nz),
    (strap_b[0] - nx, strap_b[1] - nz), (strap_b[0] + nx, strap_b[1] + nz),
], WEBBING, torso_weights, torso_front, 0.067)
add_panel([(-0.17, 0.935), (0.17, 0.935), (0.17, 0.965), (-0.17, 0.965)],
          WEBBING, one_bone('Hips'), lambda _x, _z: 0.15, 0.04)

# Head rebuilt with a broad jaw, short cropped hair and a clean-shaven face.
add_loft([
    (1.39, 0, 0, 0.062, 0.07), (1.43, 0, 0, 0.074, 0.082),
    (1.49, 0, 0, 0.072, 0.083),
], SKIN, neck_weights, 10)
head_weight = one_bone('HeadPivot')
HEAD = [
    (1.435, 0, 0.004, 0.052, 0.068), (1.47, 0, 0.004, 0.078, 0.091),
    (1.52, 0, 0.003, 0.099, 0.112), (1.58, 0, 0.002, 0.108, 0.12),
    (1.64, 0, 0, 0.105, 0.116), (1.69, 0, -0.002, 0.091, 0.1),
    (1.73, 0, -0.004, 0.054, 0.066), (1.745, 0, -0.004, 0.018, 0.025),
]
add_loft(HEAD, SKIN, head_weight, 12)


def head_front(x, z):
    for (z0, _a, cy0, rx0, ry0), (z1, _b, cy1, rx1, ry1) in zip(HEAD, HEAD[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry, cy = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t, cy0 + (cy1 - cy0) * t
            return cy + ry * math.sqrt(max(0.03, 1 - (x / rx) ** 2))
    return 0.1


def add_short_hair():
    segments, fractions = 12, (0.01, 0.22, 0.43, 0.64, 0.83, 1.0)
    start = len(vertices)
    for fraction in fractions:
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            front, back = max(0.0, math.sin(phi)), max(0.0, -math.sin(phi))
            angle = fraction * (0.92 + 1.05 * (1 - front) + 0.15 * back)
            x = 0.155 * math.sin(angle) * math.cos(phi)
            y = 0.128 * math.sin(angle) * math.sin(phi)
            z = 1.59 + 0.166 * math.cos(angle) - 0.004 * back
            vertices.append((x, y, z))
            vertex_weights.append({'HeadPivot': 1.0})
    for row in range(len(fractions) - 1):
        for col in range(segments):
            a = start + row * segments + col
            b = start + row * segments + (col + 1) % segments
            c = start + (row + 1) * segments + (col + 1) % segments
            d = start + (row + 1) * segments + col
            faces.append((a, d, c, b))
            face_materials.append(HAIR_FACET if col in (2, 3, 8) and row > 1 else HAIR)
    faces.append(tuple(start + i for i in range(segments)))
    face_materials.append(HAIR)


add_short_hair()
for sign in (-1, 1):
    add_loft([
        (1.535, sign * 0.108, -0.003, 0.008, 0.018),
        (1.56, sign * 0.112, -0.003, 0.012, 0.022),
        (1.60, sign * 0.109, -0.006, 0.013, 0.022),
        (1.645, sign * 0.094, -0.009, 0.009, 0.017),
    ], HAIR, head_weight, 10)

for sign in (-1, 1):
    ear = (sign * 0.116, 0.003, 1.575)
    add_ellipsoid(ear, (0.024, 0.029, 0.034), SKIN, head_weight, 10, 7)
    eye_x = sign * 0.041
    eye_y = head_front(eye_x, 1.631) + 0.004
    add_ellipsoid((eye_x, eye_y, 1.631), (0.014, 0.008, 0.007), FACE_DARK, head_weight, 10, 6)
    add_ellipsoid((eye_x + sign * 0.002, eye_y + 0.007, 1.631),
                  (0.004, 0.003, 0.0045), HAIR, head_weight, 8, 5)
    brow_y = head_front(sign * 0.044, 1.653) + 0.007
    add_ellipsoid((sign * 0.044, brow_y, 1.653), (0.027, 0.006, 0.005),
                  FACE_DARK, head_weight, 10, 5, sign * 0.09)
nose_y = head_front(0, 1.59)
add_ellipsoid((0, nose_y + 0.013, 1.588), (0.018, 0.032, 0.031), SKIN, head_weight, 10, 7)
mouth_y = head_front(0, 1.548) + 0.005
add_ellipsoid((0, mouth_y, 1.548), (0.021, 0.005, 0.003), LIP, head_weight, 10, 5)

# Broad, continuous sleeves; their deepest section is at the bicep and elbow.
for side, sign in (('Left', -1), ('Right', 1)):
    arm_x = sign * 0.255
    add_loft([
        (0.82, sign * 0.277, 0.012, 0.052, 0.078),
        (0.90, sign * 0.278, 0.008, 0.061, 0.086),
        (1.02, sign * 0.276, 0.003, 0.071, 0.096),
        (1.12, sign * 0.272, 0, 0.076, 0.10),
        (1.25, sign * 0.263, 0, 0.082, 0.108),
        (1.36, sign * 0.238, 0, 0.092, 0.108),
        (1.44, sign * 0.211, 0, 0.085, 0.094),
    ], JACKET, arm_weights(side), 12, camo=True)
    hand_bone, hand_x = one_bone(f'Elbow{side}'), arm_x + sign * 0.015
    add_ellipsoid((hand_x, 0.02, 0.805), (0.041, 0.06, 0.025), GLOVE, hand_bone, 10, 7)
    add_ellipsoid((hand_x, 0.033, 0.755), (0.045, 0.049, 0.045), GLOVE, hand_bone, 12, 8)
    add_ellipsoid((hand_x, 0.078, 0.756), (0.03, 0.009, 0.013), WEBBING, hand_bone, 10, 6)
    add_ellipsoid((hand_x + sign * 0.036, 0.054, 0.754),
                  (0.017, 0.025, 0.032), GLOVE, hand_bone, 10, 7, -sign * 0.38)
    for offset, length, drop in ((-0.026, 0.031, 0), (-0.009, 0.038, 0),
                                  (0.009, 0.036, 0.002), (0.026, 0.03, 0.005)):
        add_ellipsoid((hand_x + offset, 0.066, 0.711 - drop),
                      (0.01, 0.018, length), GLOVE, hand_bone, 8, 6)

# One weighted cloth surface per leg gives a single readable thigh-knee-calf
# silhouette, with a fitted knee panel and a boot that projects forward.
LEG = [
    (0.12, 0, 0, 0.061, 0.082), (0.22, 0, 0, 0.071, 0.099),
    (0.34, 0, 0, 0.081, 0.108), (0.43, 0, 0, 0.088, 0.113),
    (0.51, 0, 0, 0.094, 0.118), (0.63, 0, 0, 0.109, 0.133),
    (0.75, 0, 0, 0.119, 0.146), (0.84, 0, 0, 0.109, 0.135),
]


def leg_front(x, z, center_x):
    local_x = x - center_x
    for (z0, _a, _b, rx0, ry0), (z1, _c, _d, rx1, ry1) in zip(LEG, LEG[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t
            return ry * math.sqrt(max(0.04, 1 - (local_x / rx) ** 2))
    return 0.09


for side, sign in (('Left', -1), ('Right', 1)):
    leg_x = sign * 0.11
    profile = [(z, leg_x + cx, cy, rx, ry) for z, cx, cy, rx, ry in LEG]
    add_loft(profile, TROUSERS, leg_weights(side), 12, camo=True)
    add_panel([
        (leg_x - 0.056, 0.39), (leg_x + 0.056, 0.39),
        (leg_x + 0.069, 0.47), (leg_x + 0.043, 0.505),
        (leg_x - 0.043, 0.505), (leg_x - 0.069, 0.47),
    ], KNEEPAD, leg_weights(side), lambda x, z, cx=leg_x: leg_front(x, z, cx), 0.04)
    add_ellipsoid((leg_x, 0.045, 0.07), (0.074, 0.155, 0.067),
                  BOOTS, one_bone(f'Foot{side}'), 10, 7)

# The animation code expects these exact bone names and rest positions.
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
    item.head, item.tail = head, tail
    if parent:
        item.parent = edit[parent]
        item.use_connect = connected
    return item


bone('Hips', (0, 0, 0.67), (0, 0, 0.94))
bone('TorsoPivot', (0, 0, 0.94), (0, 0, 1.43), 'Hips', True)
bone('HeadPivot', (0, 0, 1.43), (0, 0, 1.74), 'TorsoPivot', True)
for side, sign in (('Left', -1), ('Right', 1)):
    shoulder = (sign * 0.21, 0, 1.41)
    elbow = (sign * 0.276, 0, 1.03)
    wrist = (sign * 0.277, 0.012, 0.82)
    bone(f'Arm{side}', shoulder, elbow, 'TorsoPivot')
    bone(f'Elbow{side}', elbow, wrist, f'Arm{side}', True)
    hip, knee = (sign * 0.11, 0, 0.84), (sign * 0.11, 0, 0.43)
    ankle, toe = (sign * 0.11, 0, 0.12), (sign * 0.11, 0.15, 0.07)
    bone(f'Leg{side}', hip, knee, 'Hips')
    bone(f'Knee{side}', knee, ankle, f'Leg{side}', True)
    bone(f'Foot{side}', ankle, toe, f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')
armature.select_set(False)

mesh = bpy.data.meshes.new('Survivor low-poly body')
mesh.from_pydata(vertices, [], faces)
for item in materials:
    mesh.materials.append(item)
mesh.update()
for polygon, index in zip(mesh.polygons, face_materials):
    polygon.material_index = index
    polygon.use_smooth = index not in (SKIN, HAIR, HAIR_FACET, FACE_DARK)

body = bpy.data.objects.new('Survivor body and outfit', mesh)
bpy.context.collection.objects.link(body)
body.parent = armature
for name in [item.name for item in arm_data.bones]:
    body.vertex_groups.new(name=name)
for index, weights in enumerate(vertex_weights):
    total = sum(max(0.0, weight) for weight in weights.values())
    for group_name, weight in weights.items():
        if weight > 0.001:
            body.vertex_groups[group_name].add([index], max(0.0, weight) / total, 'REPLACE')
modifier = body.modifiers.new('Survivor skin', 'ARMATURE')
modifier.object = armature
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
