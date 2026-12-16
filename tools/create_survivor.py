"""Generate the low-poly, pixel-textured, rigged survivor for CTA."""
import bpy
import math
from mathutils import Vector
from pathlib import Path

MODEL_DIR = Path.cwd() / 'public' / 'models'
MODEL_DIR.mkdir(parents=True, exist_ok=True)
GLB_PATH = MODEL_DIR / 'survivor.glb'
FBX_PATH = MODEL_DIR / 'survivor.fbx'
PNG_PATH = MODEL_DIR / 'survivor-atlas.png'
ATLAS_SIZE = 128

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


# One 128x128 atlas: each named 32x32 island is painted in code and sampled
# with nearest filtering in Blender and Three.js.
TILES = {
    'face': (0, 0, 32, 32),
    'hair': (32, 0, 64, 32),
    'beard': (64, 0, 96, 32),
    'jacket': (96, 0, 128, 32),
    'pants': (0, 32, 32, 64),
    'shirt': (32, 32, 64, 64),
    'boots': (64, 32, 96, 64),
    'hands': (96, 32, 128, 64),
    'skin': (0, 64, 32, 96),
    'sole': (32, 64, 64, 96),
    'jacket_dark': (64, 64, 96, 96),
    'pants_worn': (96, 64, 128, 96),
    'spare_a': (0, 96, 32, 128),
    'spare_b': (32, 96, 64, 128),
    'spare_c': (64, 96, 96, 128),
    'spare_d': (96, 96, 128, 128),
}

atlas_image = bpy.data.images.new(
    'Survivor pixel atlas 128', width=ATLAS_SIZE, height=ATLAS_SIZE, alpha=True,
)
atlas_pixels = [0.0] * (ATLAS_SIZE * ATLAS_SIZE * 4)


def put_pixel(x, y, color):
    offset = (y * ATLAS_SIZE + x) * 4
    atlas_pixels[offset:offset + 4] = (*color, 1.0)


def block(rect, x0, y0, x1, y1, color):
    rx0, ry0, _rx1, _ry1 = rect
    for y in range(y0, y1):
        for x in range(x0, x1):
            put_pixel(rx0 + x, ry0 + y, color)


def fill_tile(name, base, shades, seed, patch=3):
    rect = TILES[name]
    x0, y0, x1, y1 = rect
    for y in range(y1 - y0):
        for x in range(x1 - x0):
            gx, gy = x // patch, y // patch
            value = ((gx * 92837111) ^ (gy * 689287499) ^ (seed * 283923481)) & 0xFFFFFFFF
            value %= 23
            index = 0 if value < 13 else 1 if value < 19 else 2 if value < 22 else 3
            col = shades[min(index, len(shades) - 1)]
            put_pixel(x0 + x, y0 + y, col)
    return rect


FACE = fill_tile('face', (0.57, 0.39, 0.28), [
    (0.57, 0.39, 0.28), (0.50, 0.33, 0.24), (0.66, 0.48, 0.35), (0.72, 0.55, 0.42),
], 1, 2)
# Face shadows, forehead light, eye sockets, tired eyelids, pupils, nose,
# moustache and mouth. These are texture pixels, not separate eye meshes.
block(FACE, 0, 3, 5, 29, (0.43, 0.28, 0.21))
block(FACE, 27, 3, 32, 29, (0.43, 0.28, 0.21))
block(FACE, 8, 24, 24, 27, (0.68, 0.49, 0.35))
for x0, y0, x1, y1 in ((6, 22, 14, 24), (18, 22, 26, 24)):
    block(FACE, x0, y0, x1, y1, (0.20, 0.12, 0.09))
block(FACE, 7, 19, 14, 21, (0.35, 0.23, 0.18))
block(FACE, 18, 19, 25, 21, (0.35, 0.23, 0.18))
block(FACE, 8, 19, 13, 20, (0.76, 0.64, 0.49))
block(FACE, 19, 19, 24, 20, (0.76, 0.64, 0.49))
block(FACE, 10, 19, 12, 21, (0.12, 0.09, 0.075))
block(FACE, 20, 19, 22, 21, (0.12, 0.09, 0.075))
block(FACE, 15, 13, 17, 20, (0.71, 0.51, 0.36))
block(FACE, 16, 13, 18, 18, (0.44, 0.28, 0.20))
block(FACE, 14, 12, 18, 14, (0.40, 0.25, 0.19))
block(FACE, 11, 8, 21, 10, (0.16, 0.10, 0.08))
block(FACE, 14, 7, 19, 9, (0.30, 0.17, 0.13))

HAIR = fill_tile('hair', (0.095, 0.055, 0.035), [
    (0.075, 0.043, 0.03), (0.12, 0.071, 0.045), (0.16, 0.095, 0.06),
], 2, 2)
for x in (4, 12, 21, 28):
    for y in range(5, 29):
        if (y + x) % 4 != 0:
            block(HAIR, x, y, x + 1, y + 2, (0.15, 0.087, 0.052))

BEARD = fill_tile('beard', (0.075, 0.043, 0.03), [
    (0.055, 0.031, 0.025), (0.10, 0.058, 0.038), (0.14, 0.08, 0.052),
], 3, 2)
for y in (5, 10, 15, 20, 25):
    block(BEARD, 3 + (y % 4), y, 5 + (y % 4), y + 4, (0.15, 0.085, 0.052))

JACKET = fill_tile('jacket', (0.105, 0.115, 0.12), [
    (0.075, 0.082, 0.088), (0.14, 0.15, 0.155), (0.19, 0.195, 0.19),
], 4, 2)
block(JACKET, 2, 2, 4, 30, (0.06, 0.065, 0.07))
block(JACKET, 28, 2, 30, 30, (0.06, 0.065, 0.07))
block(JACKET, 15, 2, 16, 29, (0.18, 0.18, 0.17))
for y in (5, 12, 20, 27):
    block(JACKET, 14, y, 18, y + 1, (0.27, 0.27, 0.25))

PANTS = fill_tile('pants', (0.11, 0.115, 0.12), [
    (0.075, 0.08, 0.085), (0.15, 0.15, 0.15), (0.19, 0.185, 0.17),
], 5, 3)
block(PANTS, 3, 2, 4, 30, (0.055, 0.06, 0.065))
block(PANTS, 27, 2, 28, 30, (0.055, 0.06, 0.065))
block(PANTS, 6, 8, 12, 9, (0.21, 0.20, 0.18))
block(PANTS, 20, 8, 26, 9, (0.21, 0.20, 0.18))

SHIRT = fill_tile('shirt', (0.36, 0.37, 0.36), [
    (0.29, 0.30, 0.30), (0.42, 0.42, 0.40), (0.50, 0.49, 0.46),
], 6, 2)
block(SHIRT, 14, 0, 18, 31, (0.26, 0.27, 0.27))
block(SHIRT, 4, 26, 28, 27, (0.49, 0.48, 0.45))

BOOTS = fill_tile('boots', (0.07, 0.06, 0.05), [
    (0.045, 0.04, 0.035), (0.11, 0.085, 0.062), (0.17, 0.13, 0.09),
], 7, 2)
block(BOOTS, 3, 3, 29, 6, (0.025, 0.025, 0.024))
block(BOOTS, 5, 22, 27, 24, (0.19, 0.14, 0.10))

HANDS = fill_tile('hands', (0.50, 0.34, 0.24), [
    (0.43, 0.28, 0.21), (0.58, 0.40, 0.29), (0.68, 0.49, 0.36),
], 8, 2)
SKIN = fill_tile('skin', (0.52, 0.36, 0.26), [
    (0.44, 0.29, 0.22), (0.61, 0.43, 0.31), (0.69, 0.51, 0.37),
], 9, 2)
SOLE = fill_tile('sole', (0.035, 0.032, 0.03), [
    (0.025, 0.024, 0.023), (0.07, 0.06, 0.05), (0.12, 0.10, 0.08),
], 10, 2)
JACKET_DARK = fill_tile('jacket_dark', (0.07, 0.075, 0.08), [
    (0.045, 0.05, 0.055), (0.11, 0.115, 0.12), (0.16, 0.16, 0.155),
], 11, 2)
PANTS_WORN = fill_tile('pants_worn', (0.12, 0.125, 0.12), [
    (0.075, 0.08, 0.08), (0.18, 0.17, 0.15), (0.22, 0.20, 0.17),
], 12, 2)
for _name in ('spare_a', 'spare_b', 'spare_c', 'spare_d'):
    fill_tile(_name, (0.18, 0.18, 0.17), [(0.13, 0.13, 0.13), (0.23, 0.22, 0.20)], 13, 4)

atlas_image.colorspace_settings.name = 'sRGB'
atlas_image.pixels.foreach_set(atlas_pixels)
atlas_image.filepath_raw = str(PNG_PATH)
atlas_image.file_format = 'PNG'
atlas_image.save()

atlas_material = bpy.data.materials.new('Survivor 128px nearest pixel atlas')
atlas_material.use_nodes = True
atlas_shader = atlas_material.node_tree.nodes.get('Principled BSDF')
atlas_shader.inputs['Base Color'].default_value = (1, 1, 1, 1)
atlas_shader.inputs['Roughness'].default_value = 0.94
atlas_texture = atlas_material.node_tree.nodes.new('ShaderNodeTexImage')
atlas_texture.name = '128x128 nearest pixel atlas'
atlas_texture.image = atlas_image
atlas_texture.interpolation = 'Closest'
atlas_material.node_tree.links.new(atlas_texture.outputs['Color'], atlas_shader.inputs['Base Color'])


def atlas_uv(rect, u, v):
    x0, y0, x1, y1 = rect
    return ((x0 + 1 + u * (x1 - x0 - 2)) / ATLAS_SIZE,
            (y0 + 1 + v * (y1 - y0 - 2)) / ATLAS_SIZE)


class MeshPart:
    def __init__(self, name):
        self.name = name
        self.vertices = []
        self.faces = []
        self.loop_uvs = []
        self.weights = []

    def vertex(self, point, weights):
        self.vertices.append(tuple(point))
        self.weights.append(weights)
        return len(self.vertices) - 1

    def face(self, indices, uvs):
        self.faces.append(tuple(indices))
        self.loop_uvs.append(tuple(uvs))

    def loft(self, profile, weights_fn, rect, segments=12):
        z_min, z_max = profile[0][0], profile[-1][0]
        start = len(self.vertices)
        for z, cx, cy, rx, ry in profile:
            v = (z - z_min) / max(0.0001, z_max - z_min)
            for col in range(segments):
                angle = 2 * math.pi * col / segments
                x, y = cx + rx * math.cos(angle), cy + ry * math.sin(angle)
                self.vertex((x, y, z), weights_fn(x, y, z))
        for row in range(len(profile) - 1):
            z0 = (profile[row][0] - z_min) / max(0.0001, z_max - z_min)
            z1 = (profile[row + 1][0] - z_min) / max(0.0001, z_max - z_min)
            for col in range(segments):
                nxt = col + 1
                u0, u1 = col / segments, nxt / segments
                a = start + row * segments + col
                b = start + row * segments + nxt % segments
                c = start + (row + 1) * segments + nxt % segments
                d = start + (row + 1) * segments + col
                self.face((a, b, c, d), (
                    atlas_uv(rect, u0, z0), atlas_uv(rect, u1, z0),
                    atlas_uv(rect, u1, z1), atlas_uv(rect, u0, z1),
                ))
        for row, ring_z in ((0, 0.0), (len(profile) - 1, 1.0)):
            ring = [start + row * segments + i for i in range(segments)]
            cx, cy = profile[row][1], profile[row][2]
            cap = self.vertex((cx, cy, profile[row][0]), weights_fn(cx, cy, profile[row][0]))
            center_uv = atlas_uv(rect, 0.5, ring_z)
            self.face(tuple(ring), tuple(center_uv for _ in ring))

    def ellipsoid(self, center, scale, weights_fn, rect, segments=10, rings=7):
        start = len(self.vertices)
        cx, cy, cz = center
        sx, sy, sz = scale
        for row in range(rings + 1):
            theta = math.pi * row / rings
            for col in range(segments):
                phi = 2 * math.pi * col / segments
                point = (
                    cx + sx * math.sin(theta) * math.cos(phi),
                    cy + sy * math.sin(theta) * math.sin(phi),
                    cz + sz * math.cos(theta),
                )
                self.vertex(point, weights_fn(*point))
        for row in range(rings):
            v0, v1 = 1 - row / rings, 1 - (row + 1) / rings
            for col in range(segments):
                u0, u1 = col / segments, (col + 1) / segments
                a = start + row * segments + col
                b = start + row * segments + (col + 1) % segments
                c = start + (row + 1) * segments + (col + 1) % segments
                d = start + (row + 1) * segments + col
                self.face((a, d, c, b), (
                    atlas_uv(rect, u0, v0), atlas_uv(rect, u0, v1),
                    atlas_uv(rect, u1, v1), atlas_uv(rect, u1, v0),
                ))

    def capsule(self, start_point, end_point, radius_x, radius_y, weights_fn, rect, segments=7):
        start_vec, end_vec = Vector(start_point), Vector(end_point)
        axis = (end_vec - start_vec).normalized()
        depth_axis = Vector((0, 1, 0))
        side_axis = depth_axis.cross(axis).normalized()
        rings = ((0.0, 0.4), (0.16, 0.88), (0.50, 1.0), (0.84, 0.88), (1.0, 0.4))
        first = len(self.vertices)
        for t, taper in rings:
            center = start_vec.lerp(end_vec, t)
            for col in range(segments):
                phi = 2 * math.pi * col / segments
                point = center + side_axis * (math.cos(phi) * radius_x * taper) \
                    + depth_axis * (math.sin(phi) * radius_y * taper)
                self.vertex(point, weights_fn(t, point))
        for row in range(len(rings) - 1):
            t0, t1 = rings[row][0], rings[row + 1][0]
            for col in range(segments):
                a = first + row * segments + col
                b = first + row * segments + (col + 1) % segments
                c = first + (row + 1) * segments + (col + 1) % segments
                d = first + (row + 1) * segments + col
                u0, u1 = col / segments, (col + 1) / segments
                self.face((a, b, c, d), (
                    atlas_uv(rect, u0, t0), atlas_uv(rect, u1, t0),
                    atlas_uv(rect, u1, t1), atlas_uv(rect, u0, t1),
                ))
        for row, t in ((0, 0.0), (len(rings) - 1, 1.0)):
            ring = tuple(first + row * segments + col for col in range(segments))
            center = start_vec.lerp(end_vec, t)
            cap = self.vertex(center, weights_fn(t, center))
            cap_uv = atlas_uv(rect, 0.5, t)
            self.face(ring, tuple(cap_uv for _ in ring))

    def surface_grid(self, xs, zs, surface_fn, weights_fn, rect, offset=0.01):
        start = len(self.vertices)
        for row, z in enumerate(zs):
            v = row / (len(zs) - 1)
            for col, x in enumerate(xs):
                u = col / (len(xs) - 1)
                y = surface_fn(x, z) + offset
                self.vertex((x, y, z), weights_fn(x, y, z))
        for row in range(len(zs) - 1):
            v0, v1 = row / (len(zs) - 1), (row + 1) / (len(zs) - 1)
            for col in range(len(xs) - 1):
                u0, u1 = col / (len(xs) - 1), (col + 1) / (len(xs) - 1)
                a = start + row * len(xs) + col
                b = a + 1
                d = start + (row + 1) * len(xs) + col
                c = d + 1
                self.face((a, d, c, b), (
                    atlas_uv(rect, u0, v0), atlas_uv(rect, u0, v1),
                    atlas_uv(rect, u1, v1), atlas_uv(rect, u1, v0),
                ))

    def face_grid(self, xs, zs, surface_fn, weights_fn, rect, offset=0.014):
        self.surface_grid(xs, zs, surface_fn, weights_fn, rect, offset)

    def jaw_surface(self, profile, front_fn, weights_fn, rect, segments=8):
        """Low-poly front beard panel shaped to the chin and lower cheeks."""
        start = len(self.vertices)
        z_min, z_max = profile[0][0], profile[-1][0]
        for row, (z, width) in enumerate(profile):
            v = (z - z_min) / max(0.0001, z_max - z_min)
            for col in range(segments + 1):
                u = col / segments
                x = -width + 2 * width * u
                self.vertex((x, front_fn(x, z), z), weights_fn(x, z))
        stride = segments + 1
        for row in range(len(profile) - 1):
            v0 = (profile[row][0] - z_min) / max(0.0001, z_max - z_min)
            v1 = (profile[row + 1][0] - z_min) / max(0.0001, z_max - z_min)
            for col in range(segments):
                u0, u1 = col / segments, (col + 1) / segments
                a = start + row * stride + col
                b = a + 1
                d = start + (row + 1) * stride + col
                c = d + 1
                self.face((a, d, c, b), (
                    atlas_uv(rect, u0, v0), atlas_uv(rect, u0, v1),
                    atlas_uv(rect, u1, v1), atlas_uv(rect, u1, v0),
                ))

    def hair_cap(self, rect):
        segments = 14
        fractions = (0.01, 0.20, 0.40, 0.60, 0.80, 1.0)
        start = len(self.vertices)
        for row, fraction in enumerate(fractions):
            v = 1 - row / (len(fractions) - 1)
            for col in range(segments):
                phi = 2 * math.pi * col / segments
                front, back = max(0, math.sin(phi)), max(0, -math.sin(phi))
                # Short close-cropped silhouette: sides stop above the ears and
                # the nape stays clear instead of reading as a hood/helmet.
                theta = fraction * (0.78 + 0.38 * (1 - front) + 0.20 * back)
                x = 0.128 * math.sin(theta) * math.cos(phi)
                y = 0.112 * math.sin(theta) * math.sin(phi)
                z = 1.65 + 0.13 * math.cos(theta)
                self.vertex((x, y, z), {'HeadPivot': 1.0})
        for row in range(len(fractions) - 1):
            v0, v1 = 1 - row / (len(fractions) - 1), 1 - (row + 1) / (len(fractions) - 1)
            for col in range(segments):
                u0, u1 = col / segments, (col + 1) / segments
                a = start + row * segments + col
                b = start + row * segments + (col + 1) % segments
                c = start + (row + 1) * segments + (col + 1) % segments
                d = start + (row + 1) * segments + col
                self.face((a, d, c, b), (
                    atlas_uv(rect, u0, v0), atlas_uv(rect, u0, v1),
                    atlas_uv(rect, u1, v1), atlas_uv(rect, u1, v0),
                ))


parts = []


def new_part(name):
    part = MeshPart(name)
    parts.append(part)
    return part


def torso_weights(_x, _y, z):
    t = max(0.0, min(1.0, (z - 0.83) / 0.17))
    t = t * t * (3 - 2 * t)
    return {'Hips': 1 - t, 'TorsoPivot': t}


def neck_weights(_x, _y, z):
    t = max(0.0, min(1.0, (z - 1.43) / 0.08))
    t = t * t * (3 - 2 * t)
    return {'TorsoPivot': 1 - t, 'HeadPivot': t}


def one_bone(name):
    return lambda *_args: {name: 1.0}


# 1.80 m overall, 0.24 m head = 7.5 heads tall. Shoulder width and chest
# depth are reduced from the cartoon base while the profile stays substantial.
TORSO = [
    (0.91, 0, 0, 0.15, 0.125), (0.98, 0, 0, 0.17, 0.14),
    (1.08, 0, 0, 0.165, 0.135), (1.20, 0, 0, 0.185, 0.15),
    (1.32, 0, 0, 0.21, 0.16), (1.43, 0, 0, 0.215, 0.15),
]
PELVIS = [
    (0.70, 0, 0, 0.12, 0.105), (0.76, 0, 0, 0.15, 0.13),
    (0.85, 0, 0, 0.16, 0.135), (0.94, 0, 0, 0.15, 0.12),
]


def torso_front(x, z):
    for (z0, _a, _b, rx0, ry0), (z1, _c, _d, rx1, ry1) in zip(TORSO, TORSO[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t
            return ry * math.sqrt(max(0.04, 1 - (x / rx) ** 2))
    return 0.12


def head_front(x, z):
    for (z0, _a, cy0, rx0, ry0), (z1, _b, cy1, rx1, ry1) in zip(HEAD, HEAD[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry, cy = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t, cy0 + (cy1 - cy0) * t
            return cy + ry * math.sqrt(max(0.03, 1 - (x / rx) ** 2))
    return 0.08


torso = new_part('Torso')
torso.loft(TORSO, torso_weights, JACKET, 10)

pelvis = new_part('Pelvis')
pelvis.loft(PELVIS, one_bone('Hips'), PANTS, 10)

shirt = new_part('TShirt')
shirt.surface_grid(
    (-0.09, -0.045, 0.0, 0.045, 0.09),
    (0.98, 1.06, 1.15, 1.24, 1.34, 1.405),
    torso_front, torso_weights, SHIRT, 0.018,
)

jacket_front = new_part('JacketFront')
for xs in ((-0.205, -0.155, -0.09), (0.09, 0.155, 0.205)):
    jacket_front.surface_grid(
        xs, (0.97, 1.07, 1.18, 1.29, 1.37),
        torso_front, torso_weights, JACKET, 0.03,
    )
# Folded lapel triangles, pocket flaps, and a short collar use the jacket atlas.
for sign in (-1, 1):
    jacket_front.surface_grid(
        (sign * 0.17, sign * 0.12, sign * 0.075),
        (1.27, 1.33, 1.405),
        torso_front, torso_weights, JACKET_DARK, 0.045,
    )
    jacket_front.surface_grid(
        (sign * 0.155, sign * 0.105), (1.12, 1.15, 1.20),
        torso_front, torso_weights, JACKET, 0.047,
    )

# Neck is visible above the collar and blended into the shoulder line.
neck = new_part('Neck')
neck.loft([
    (1.405, 0, 0, 0.047, 0.05), (1.45, 0, 0, 0.05, 0.054),
    (1.51, 0, 0, 0.047, 0.05), (1.55, 0, 0, 0.041, 0.045),
], neck_weights, SKIN, 10)

HEAD = [
    (1.535, 0, 0.002, 0.043, 0.056), (1.56, 0, 0.002, 0.066, 0.076),
    (1.60, 0, 0.001, 0.082, 0.092), (1.65, 0, 0, 0.092, 0.10),
    (1.70, 0, -0.002, 0.088, 0.096), (1.745, 0, -0.004, 0.062, 0.071),
    (1.775, 0, -0.004, 0.025, 0.034), (1.78, 0, -0.004, 0.004, 0.008),
]
head = new_part('Head')
head.loft(HEAD, one_bone('HeadPivot'), SKIN, 10)

face = new_part('Face')
face.face_grid(
    (-0.076, -0.051, -0.025, 0.0, 0.025, 0.051, 0.076),
    (1.555, 1.585, 1.615, 1.645, 1.675, 1.705, 1.735),
    head_front, one_bone('HeadPivot'), FACE, 0.012,
)

hair = new_part('Hair')
hair.hair_cap(HAIR)

beard = new_part('Beard')
def beard_front(x, z):
    # Continue the chin plane below the head mesh and keep the beard just proud
    # of the face texture so it reads as a jawline, not a floating goatee.
    head_z = min(1.59, max(1.55, z))
    jaw_front = head_front(x, head_z)
    if z < 1.55:
        jaw_front += (1.55 - z) * 0.50
    return jaw_front + 0.022


beard.jaw_surface([
    (1.535, 0.02), (1.545, 0.043), (1.56, 0.061),
    (1.575, 0.058), (1.59, 0.031),
], beard_front, one_bone('HeadPivot'), BEARD, 8)
for sign in (-1, 1):
    beard.ellipsoid((sign * 0.048, 0.055, 1.565), (0.024, 0.031, 0.042),
                    one_bone('HeadPivot'), BEARD, 6, 4)

nose = new_part('Nose')
nose.ellipsoid(
    (0, head_front(0, 1.615) + 0.008, 1.615),
    (0.019, 0.027, 0.026), one_bone('HeadPivot'), SKIN, 8, 5,
)

ears = new_part('Ears')
for sign in (-1, 1):
    ears.ellipsoid((sign * 0.092, 0, 1.635), (0.021, 0.028, 0.032),
                   one_bone('HeadPivot'), SKIN, 8, 5)

# Arms are separated into upper/lower objects and rest in a modest A-pose.
ARM_REST = {}
for side, sign in (('Left', -1), ('Right', 1)):
    shoulder = (sign * 0.19, 0, 1.43)
    elbow = (sign * 0.39, 0, 1.275)
    wrist = (sign * 0.555, 0.015, 1.095)
    ARM_REST[side] = (shoulder, elbow, wrist)

    upper = new_part(f'Arm{side}')
    upper.capsule(shoulder, elbow, 0.056, 0.063, one_bone(f'Arm{side}'), JACKET)
    forearm = new_part(f'Forearm{side}')
    forearm.capsule(elbow, wrist, 0.045, 0.052, one_bone(f'Elbow{side}'), JACKET)
    elbow_joint = new_part(f'ElbowJoint{side}')
    elbow_joint.ellipsoid(elbow, (0.047, 0.053, 0.047), one_bone(f'Elbow{side}'), JACKET, 8, 5)

    hand = new_part(f'Hand{side}')
    palm_center = (wrist[0], wrist[1] + 0.018, wrist[2] - 0.035)
    hand.ellipsoid(palm_center, (0.041, 0.028, 0.043), one_bone(f'Elbow{side}'), HANDS, 8, 5)
    for finger_index, (spread, length) in enumerate(((-0.027, 0.044), (-0.009, 0.052), (0.009, 0.049), (0.027, 0.041))):
        start = (wrist[0] + spread, wrist[1] + 0.03, wrist[2] - 0.062)
        end = (wrist[0] + spread + sign * 0.006, wrist[1] + 0.035, wrist[2] - 0.062 - length)
        hand.capsule(start, end, 0.009, 0.011, one_bone(f'Elbow{side}'), HANDS, 6)
    thumb_start = (wrist[0] - sign * 0.025, wrist[1] + 0.02, wrist[2] - 0.025)
    thumb_end = (wrist[0] - sign * 0.065, wrist[1] + 0.032, wrist[2] - 0.065)
    hand.capsule(thumb_start, thumb_end, 0.012, 0.012, one_bone(f'Elbow{side}'), HANDS, 6)

# Work trousers have shaped thighs, knees, and calves, all kept separate by leg.
for side, sign in (('Left', -1), ('Right', 1)):
    leg_x = sign * 0.105
    leg = new_part(f'Leg{side}')
    leg.loft([
        (0.105, leg_x, 0, 0.056, 0.072), (0.19, leg_x, 0, 0.069, 0.084),
        (0.31, leg_x, 0, 0.076, 0.09), (0.43, leg_x, 0, 0.082, 0.096),
        (0.50, leg_x, 0, 0.086, 0.103), (0.62, leg_x, 0, 0.095, 0.116),
        (0.75, leg_x, 0, 0.103, 0.125), (0.86, leg_x, 0, 0.096, 0.112),
    ], one_bone(f'Leg{side}'), PANTS, 10)

    # Boot upper, forward toe box and distinct outsole.
    boot = new_part(f'Boot{side}')
    boot.loft([
        (0.025, leg_x, 0.045, 0.072, 0.15),
        (0.05, leg_x, 0.045, 0.078, 0.158),
        (0.085, leg_x, 0.025, 0.071, 0.13),
        (0.13, leg_x, 0.0, 0.059, 0.085),
        (0.17, leg_x, 0.0, 0.055, 0.07),
    ], one_bone(f'Foot{side}'), BOOTS, 8)
    boot.loft([
        (0.005, leg_x, 0.045, 0.078, 0.16),
        (0.022, leg_x, 0.045, 0.08, 0.162),
        (0.032, leg_x, 0.045, 0.074, 0.15),
    ], one_bone(f'Foot{side}'), SOLE, 8)


# Build the shared armature with the exact bone names the Three.js player uses.
root = bpy.data.objects.new('SurvivorRoot', None)
bpy.context.collection.objects.link(root)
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


bone('Hips', (0, 0, 0.69), (0, 0, 0.94))
bone('TorsoPivot', (0, 0, 0.94), (0, 0, 1.45), 'Hips', True)
bone('HeadPivot', (0, 0, 1.45), (0, 0, 1.74), 'TorsoPivot', True)
for side, sign in (('Left', -1), ('Right', 1)):
    shoulder, elbow, wrist = ARM_REST[side]
    bone(f'Arm{side}', shoulder, elbow, 'TorsoPivot')
    bone(f'Elbow{side}', elbow, wrist, f'Arm{side}', True)
    hip = (sign * 0.105, 0, 0.84)
    knee = (sign * 0.105, 0, 0.44)
    ankle, toe = (sign * 0.105, 0, 0.12), (sign * 0.105, 0.15, 0.06)
    bone(f'Leg{side}', hip, knee, 'Hips')
    bone(f'Knee{side}', knee, ankle, f'Leg{side}', True)
    bone(f'Foot{side}', ankle, toe, f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')
armature.select_set(False)


def make_mesh_object(part):
    mesh = bpy.data.meshes.new(f'{part.name} low-poly mesh')
    mesh.from_pydata(part.vertices, [], part.faces)
    mesh.materials.append(atlas_material)
    mesh.update()
    uv_layer = mesh.uv_layers.new(name='SurvivorAtlasUV')
    for polygon, uvs in zip(mesh.polygons, part.loop_uvs):
        polygon.use_smooth = False
        for loop_index, uv in zip(polygon.loop_indices, uvs):
            uv_layer.data[loop_index].uv = uv

    obj = bpy.data.objects.new(part.name, mesh)
    bpy.context.collection.objects.link(obj)
    for arm_bone in arm_data.bones:
        obj.vertex_groups.new(name=arm_bone.name)
    for index, weights in enumerate(part.weights):
        total = sum(max(0.0, value) for value in weights.values())
        if total <= 0:
            continue
        for name, value in weights.items():
            if value > 0.001:
                obj.vertex_groups[name].add([index], max(0.0, value) / total, 'REPLACE')
    modifier = obj.modifiers.new('Survivor skin', 'ARMATURE')
    modifier.object = armature
    obj.parent = armature
    obj.matrix_parent_inverse = armature.matrix_world.inverted()
    obj['part'] = part.name
    obj['source'] = 'Generated by tools/create_survivor.py'
    return obj


objects = [make_mesh_object(part) for part in parts]
armature.show_in_front = True
bpy.ops.file.pack_all()

# Export both runtime GLB and an editable interchange FBX; all mesh parts share
# the same compact atlas and are weighted to the same named skeleton.
bpy.ops.object.select_all(action='DESELECT')
root.select_set(True)
armature.select_set(True)
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = armature
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(
    filepath=str(GLB_PATH), export_format='GLB', use_selection=True,
    export_apply=False,
)
bpy.ops.export_scene.fbx(
    filepath=str(FBX_PATH), use_selection=True, add_leaf_bones=False,
    bake_anim=False, path_mode='COPY', embed_textures=True,
)

triangle_count = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in objects)
print(f'Exported {GLB_PATH}')
print(f'Exported {FBX_PATH}')
print(f'Exported {PNG_PATH}')
print(f'Parts: {len(objects)}; triangles: {triangle_count}; atlas: {ATLAS_SIZE}x{ATLAS_SIZE}')
