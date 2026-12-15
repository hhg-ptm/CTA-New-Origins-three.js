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
    specular = shader.inputs.get('Specular IOR Level')
    if specular:
        specular.default_value = 0.22
    return material

materials = [
    make_material('Worn blue grey jacket', (0.075, 0.095, 0.105)),
    make_material('Charcoal trousers', (0.045, 0.052, 0.06)),
    make_material('Dark leather boots', (0.035, 0.03, 0.025), 0.72),
    make_material('Skin', (0.55, 0.37, 0.24), 0.82),
    make_material('Dark brown hair', (0.022, 0.013, 0.009)),
    make_material('Eye white', (0.43, 0.38, 0.31), 0.78),
    make_material('Worn dark olive gloves', (0.045, 0.055, 0.043), 0.9),
    make_material('Dark beard', (0.022, 0.013, 0.011)),
    make_material('Worn field vest', (0.095, 0.12, 0.115)),
    make_material('Vest webbing', (0.07, 0.085, 0.07)),
    make_material('Forest knee pads', (0.055, 0.095, 0.07)),
    make_material('Field camo ash', (0.14, 0.15, 0.13)),
    make_material('Field camo olive', (0.095, 0.115, 0.082)),
    make_material('Field camo charcoal', (0.06, 0.07, 0.06)),
    make_material('Field camo stone', (0.18, 0.17, 0.13)),
]
JACKET, TROUSERS, BOOTS, SKIN, HAIR, EYE, GLOVE, BEARD, VEST, WEBBING, KNEEPAD, CAMO_ASH, CAMO_OLIVE, CAMO_CHARCOAL, CAMO_STONE = range(len(materials))
CAMO_PALETTE = (CAMO_ASH, CAMO_OLIVE, CAMO_CHARCOAL, CAMO_STONE)

root = bpy.data.objects.new('SurvivorRoot', None)
bpy.context.collection.objects.link(root)

# Mesh data is assembled into a single skinned body. The arm and leg lofts
# each cross their joint as one surface; weights blend across the hinge zones.
vertices = []
faces = []
face_materials = []
vertex_weights = []

def camo_material(x, y, z):
    # Deterministic pixel-like fabric patches, built from original colors.
    gx, gy, gz = math.floor(x * 38), math.floor(y * 38), math.floor(z * 68)
    value = ((gx * 73856093) ^ (gy * 19349663) ^ (gz * 83492791)) & 0xFFFFFFFF
    value /= 0xFFFFFFFF
    return CAMO_CHARCOAL if value < 0.18 else CAMO_OLIVE if value < 0.5 else CAMO_ASH if value < 0.82 else CAMO_STONE

def add_loft(profile, material_index, weight_function, segments=18, camo=False):
    if camo:
        dense_profile = [profile[0]]
        for start_ring, end_ring in zip(profile, profile[1:]):
            steps = max(1, math.ceil(abs(end_ring[0] - start_ring[0]) / 0.022))
            for step in range(1, steps):
                t = step / steps
                dense_profile.append(tuple(a + (b - a) * t for a, b in zip(start_ring, end_ring)))
            dense_profile.append(end_ring)
        profile = dense_profile
        segments = 28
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
            face = (a, d, c, b) if reverse else (a, b, c, d)
            faces.append(face)
            if camo:
                center = tuple(sum(vertices[index][axis] for index in face) / 4 for axis in range(3))
                face_materials.append(camo_material(*center))
            else:
                face_materials.append(material_index)
    faces.append(tuple(start + i for i in (range(segments) if reverse else reversed(range(segments)))))
    face_materials.append(material_index)
    top = start + (len(profile) - 1) * segments
    faces.append(tuple(top + i for i in (range(segments) if not reverse else reversed(range(segments)))))
    face_materials.append(material_index)

def add_ellipsoid(center, scale, material_index, weight_function, segments=16, rings=10, rotation_y=0.0):
    start = len(vertices)
    cx, cy, cz = center
    sx, sy, sz = scale
    for row in range(rings + 1):
        theta = math.pi * row / rings
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            local_x = sx * math.sin(theta) * math.cos(phi)
            local_z = sz * math.cos(theta)
            x = cx + local_x * math.cos(rotation_y) + local_z * math.sin(rotation_y)
            y = cy + sy * math.sin(theta) * math.sin(phi)
            z = cz - local_x * math.sin(rotation_y) + local_z * math.cos(rotation_y)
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

def add_front_panel(outline, material_index, weight_function, surface_fn):
    """Low-profile fabric panel mapped to the front surface of the torso."""
    start = len(vertices)
    for x, z in outline:
        y = surface_fn(x, z) + 0.006
        vertices.append((x, y, z))
        vertex_weights.append(weight_function(x, y, z))
    # Reverse the x/z winding so the visible side faces Blender +Y.
    faces.append(tuple(start + i for i in reversed(range(len(outline)))))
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
    (0.68, 0, 0, 0.12, 0.082), (0.72, 0, 0, 0.155, 0.105),
    (0.80, 0, 0, 0.18, 0.112), (0.89, 0, 0, 0.175, 0.112),
    (0.96, 0, 0, 0.17, 0.115),
], TROUSERS, one_bone('Hips'), camo=True)
add_loft([
    (0.90, 0, 0, 0.16, 0.11), (0.97, 0, 0, 0.19, 0.125),
    (1.07, 0, 0, 0.19, 0.125), (1.23, 0, 0, 0.205, 0.138),
    (1.39, 0, 0, 0.25, 0.15), (1.47, 0, 0, 0.235, 0.14),
], JACKET, torso_weights)

# Neck and a tapered face. The narrow chin and broader cheek line keep the
# head from reading as a featureless sphere at the game's isometric scale.
add_loft([
    (1.39, 0, 0, 0.066, 0.064), (1.43, 0, 0, 0.074, 0.07),
    (1.49, 0, 0, 0.069, 0.066),
], SKIN, neck_weights, 14)
head_weight = one_bone('HeadPivot')
add_loft([
    (1.425, 0, 0.002, 0.058, 0.069),
    (1.465, 0, 0.002, 0.082, 0.086),
    (1.515, 0, 0.002, 0.105, 0.098),
    (1.575, 0, 0.002, 0.117, 0.103),
    (1.635, 0, 0.001, 0.11, 0.097),
    (1.687, 0, 0, 0.094, 0.082),
    (1.724, 0, -0.002, 0.06, 0.057),
    (1.739, 0, -0.002, 0.026, 0.03),
], SKIN, head_weight, 24)

def add_scalp_cap():
    segments = 28
    latitudes = (0.01, 0.20, 0.39, 0.58, 0.77, 1.0)
    start = len(vertices)
    for theta_fraction in latitudes:
        for col in range(segments):
            phi = 2 * math.pi * col / segments
            front = max(0.0, math.sin(phi))
            back = max(0.0, -math.sin(phi))
            # The front hairline sits above the brows; the sides and nape dip
            # lower into the shoulder-length locks. The fitted radii avoid the
            # oversized shell silhouette that read as a hood.
            theta = theta_fraction * (0.90 + 0.52 * (1 - front) - 0.10 * back)
            x = 0.12 * math.sin(theta) * math.cos(phi)
            y = 0.102 * math.sin(theta) * math.sin(phi)
            z = 1.59 + 0.172 * math.cos(theta) - 0.006 * back ** 2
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

# Long individual locks fall from the temples to the shoulders. Narrower
# overlapping strands leave visible gaps and avoid the solid hood silhouette.
for sign in (-1, 1):
    add_loft([
        (1.365, sign * 0.151, -0.034, 0.017, 0.027),
        (1.405, sign * 0.143, -0.028, 0.023, 0.034),
        (1.475, sign * 0.132, -0.02, 0.026, 0.037),
        (1.555, sign * 0.121, -0.016, 0.024, 0.038),
        (1.63, sign * 0.111, -0.014, 0.021, 0.035),
        (1.69, sign * 0.083, -0.016, 0.017, 0.027),
    ], HAIR, neck_weights, 14)
    add_loft([
        (1.39, sign * 0.119, 0.048, 0.011, 0.02),
        (1.435, sign * 0.119, 0.053, 0.017, 0.025),
        (1.505, sign * 0.116, 0.053, 0.018, 0.026),
        (1.58, sign * 0.109, 0.045, 0.015, 0.023),
        (1.65, sign * 0.092, 0.028, 0.012, 0.019),
        (1.695, sign * 0.063, 0.012, 0.009, 0.015),
    ], HAIR, neck_weights, 12)

# Face points toward +Y in Blender (local -Z after glTF export).
for side in (-1, 1):
    add_ellipsoid((side * 0.119, 0.004, 1.575), (0.019, 0.022, 0.032), SKIN, head_weight, 12, 8)
    add_ellipsoid((side * 0.045, 0.09, 1.626), (0.015, 0.007, 0.007), EYE, head_weight, 12, 8)
    add_ellipsoid((side * 0.045, 0.097, 1.626), (0.005, 0.0035, 0.0055), HAIR, head_weight, 10, 6)
    add_ellipsoid((side * 0.045, 0.099, 1.646), (0.029, 0.006, 0.0055), HAIR, head_weight, 14, 8, side * 0.08)

# A single tapered beard surface follows the cheeks into the chin so it reads
# as facial hair rather than separate round pads. The moustache sits above it.
add_loft([
    (1.355, 0, 0.155, 0.018, 0.025),
    (1.38, 0, 0.142, 0.039, 0.045),
    (1.415, 0, 0.128, 0.063, 0.06),
    (1.455, 0, 0.105, 0.083, 0.061),
    (1.495, 0, 0.09, 0.089, 0.057),
    (1.525, 0, 0.075, 0.078, 0.048),
    (1.548, 0, 0.061, 0.052, 0.034),
], BEARD, head_weight, 20)
add_ellipsoid((0, 0.113, 1.555), (0.052, 0.022, 0.015), BEARD, head_weight, 16, 8)
add_loft([
    (1.57, 0, 0.11, 0.012, 0.012),
    (1.585, 0, 0.112, 0.018, 0.023),
    (1.61, 0, 0.099, 0.012, 0.019),
    (1.635, 0, 0.08, 0.006, 0.011),
], SKIN, head_weight, 12)

def torso_front(x, z):
    profile = [
        (0.97, 0.19, 0.125), (1.07, 0.19, 0.125), (1.23, 0.205, 0.138),
        (1.39, 0.25, 0.15), (1.47, 0.235, 0.14),
    ]
    for (z0, rx0, ry0), (z1, rx1, ry1) in zip(profile, profile[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx = rx0 + (rx1 - rx0) * t
            ry = ry0 + (ry1 - ry0) * t
            return ry * math.sqrt(max(0.05, 1 - (x / rx) ** 2))
    return 0.13

# A fitted field vest and diagonal webbing add the layered silhouette of the
# reference without hard cubes or a weapon prop.
for sign in (-1, 1):
    add_front_panel([
        (sign * 0.018, 1.04), (sign * 0.135, 1.04), (sign * 0.132, 1.285),
        (sign * 0.075, 1.33), (sign * 0.018, 1.29),
    ], VEST, torso_weights, torso_front)
    add_front_panel([
        (sign * 0.045, 1.095), (sign * 0.12, 1.095),
        (sign * 0.12, 1.145), (sign * 0.045, 1.145),
    ], WEBBING, torso_weights, torso_front)

strap_a = (-0.15, 1.38)
strap_b = (0.16, 0.97)
dx, dz = strap_b[0] - strap_a[0], strap_b[1] - strap_a[1]
length = math.hypot(dx, dz)
nx, nz = -dz / length * 0.018, dx / length * 0.018
add_front_panel([
    (strap_a[0] + nx, strap_a[1] + nz), (strap_a[0] - nx, strap_a[1] - nz),
    (strap_b[0] - nx, strap_b[1] - nz), (strap_b[0] + nx, strap_b[1] + nz),
], WEBBING, torso_weights, torso_front)

add_front_panel([
    (-0.17, 0.925), (0.17, 0.925), (0.17, 0.965), (-0.17, 0.965),
], WEBBING, one_bone('Hips'), lambda _x, _z: 0.12)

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
    ], JACKET, arm_weights(side), 20, camo=True)
    hand_bone = one_bone(f'Elbow{side}')
    hand_x = arm_x + sign * 0.015
    # Cuffed work gloves, with a shaped palm, a thumb that breaks away from
    # the palm silhouette, and four distinct fingers rather than a round nub.
    add_ellipsoid((hand_x, 0.018, 0.808), (0.041, 0.046, 0.024), GLOVE, hand_bone, 14, 8)
    add_ellipsoid((hand_x, 0.028, 0.758), (0.045, 0.035, 0.045), GLOVE, hand_bone, 16, 10)
    add_ellipsoid((hand_x, 0.059, 0.758), (0.031, 0.008, 0.014), WEBBING, hand_bone, 12, 8)
    add_ellipsoid((hand_x + sign * 0.037, 0.047, 0.754), (0.018, 0.022, 0.034), GLOVE, hand_bone, 12, 8, -sign * 0.42)
    for finger_index, (offset, length, spread) in enumerate(((-0.027, 0.031, 0.0), (-0.009, 0.038, 0.0), (0.009, 0.036, 0.002), (0.026, 0.030, 0.006))):
        add_ellipsoid((hand_x + offset, 0.045, 0.713 - spread), (0.009, 0.014, length), GLOVE, hand_bone, 10, 8)

# One trouser surface runs from the pelvis, across each knee, to the ankle.
for side, sign in (('Left', -1), ('Right', 1)):
    leg_x = sign * 0.11
    add_loft([
        (0.84, leg_x, 0, 0.096, 0.105), (0.74, leg_x, 0, 0.12, 0.122),
        (0.62, leg_x, 0, 0.116, 0.116), (0.51, leg_x, 0, 0.095, 0.10),
        (0.43, leg_x, 0.004, 0.086, 0.09), (0.35, leg_x, 0.004, 0.084, 0.09),
        (0.23, leg_x, 0, 0.074, 0.078), (0.12, leg_x, 0, 0.062, 0.067),
    ], TROUSERS, leg_weights(side), 20, camo=True)
    add_ellipsoid((leg_x, 0.083, 0.43), (0.074, 0.012, 0.082), KNEEPAD, leg_weights(side), 16, 10)
    add_ellipsoid((leg_x, 0.035, 0.07), (0.075, 0.14, 0.072), BOOTS, one_bone(f'Foot{side}'), 14, 8)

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
