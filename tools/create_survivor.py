"""Generate the low-poly, hand-painted survivor for CTA (rewritten from scratch)."""
import bpy
import math
import sys
from mathutils import Vector
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from survivor_atlas import ATLAS_SIZE, TILES, build_pixels, uv

MODEL_DIR = Path.cwd() / 'public' / 'models'
MODEL_DIR.mkdir(parents=True, exist_ok=True)
GLB_PATH = MODEL_DIR / 'survivor.glb'
FBX_PATH = MODEL_DIR / 'survivor.fbx'
PNG_PATH = MODEL_DIR / 'survivor-atlas.png'

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

atlas_image = bpy.data.images.new('Survivor atlas 128', width=ATLAS_SIZE, height=ATLAS_SIZE, alpha=True)
atlas_image.colorspace_settings.name = 'sRGB'
atlas_image.pixels.foreach_set(build_pixels())
atlas_image.filepath_raw = str(PNG_PATH)
atlas_image.file_format = 'PNG'
atlas_image.save()

atlas_material = bpy.data.materials.new('Survivor hand-painted atlas')
atlas_material.use_nodes = True
shader = atlas_material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (1, 1, 1, 1)
shader.inputs['Roughness'].default_value = 0.95
if 'Specular IOR Level' in shader.inputs:
    shader.inputs['Specular IOR Level'].default_value = 0.2
tex_node = atlas_material.node_tree.nodes.new('ShaderNodeTexImage')
tex_node.image = atlas_image
tex_node.interpolation = 'Closest'
atlas_material.node_tree.links.new(tex_node.outputs['Color'], shader.inputs['Base Color'])


# ------------------------------------------------------------------ helpers
def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def one(name):
    return lambda *_args: {name: 1.0}


class Part:
    def __init__(self, name, core=None):
        self.name = name
        self.core = core
        self.verts = []
        self.faces = []
        self.uvs = []
        self.weights = []

    def vert(self, p, w):
        self.verts.append(tuple(p))
        self.weights.append(w)
        return len(self.verts) - 1

    def face(self, idx, uvs):
        self.faces.append(tuple(idx))
        self.uvs.append(tuple(uvs))

    def grid(self, rows, weights_fn, rect, wrap=False):
        nr, nc = len(rows), len(rows[0])
        base = len(self.verts)
        for i, row in enumerate(rows):
            for p in row:
                self.vert(p, weights_fn(*p))
        cols = nc if wrap else nc - 1
        du = 1.0 / (nc if wrap else nc - 1)
        for i in range(nr - 1):
            v0, v1 = i / (nr - 1), (i + 1) / (nr - 1)
            for j in range(cols):
                j1 = (j + 1) % nc
                u0, u1 = j * du, (j + 1) * du
                a = base + i * nc + j
                b = base + i * nc + j1
                c = base + (i + 1) * nc + j1
                d = base + (i + 1) * nc + j
                self.face((a, b, c, d), (uv(rect, u0, v0), uv(rect, u1, v0),
                                         uv(rect, u1, v1), uv(rect, u0, v1)))

    def cap(self, row, center, weights_fn, rect):
        c = self.vert(center, weights_fn(*center))
        ring = [self.vert(p, weights_fn(*p)) for p in row]
        n = len(ring)
        cu = uv(rect, 0.5, 0.5)
        for j in range(n):
            self.face((c, ring[j], ring[(j + 1) % n]),
                      (cu, uv(rect, j / n, 0.0), uv(rect, (j + 1) / n, 0.0)))

    def orient(self):
        if self.core is None:
            return
        inward = 0
        for idx in self.faces:
            pts = [Vector(self.verts[i]) for i in idx]
            n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            c = sum(pts, Vector()) / len(pts)
            if n.dot(c - Vector(self.core(c))) < 0:
                inward += 1
        if inward > len(self.faces) / 2:
            self.faces = [tuple(reversed(f)) for f in self.faces]
            self.uvs = [tuple(reversed(u)) for u in self.uvs]
            print(f'{self.name}: winding flipped')
        elif inward:
            print(f'{self.name}: {inward} inward-ish faces kept (hidden/concave)')


def ring(z, cx, cy, rx, ry, n=12, start=15.0, rb=None):
    pts = []
    for k in range(n):
        a = math.radians(start + 360.0 * k / n)
        ry_k = ry if (rb is None or math.cos(a) >= 0) else rb
        pts.append((cx + rx * math.sin(a), cy + ry_k * math.cos(a), z))
    return pts


def ellipsoid(part, center, scale, weights_fn, rect, segments=6, rings=4):
    cx, cy, cz = center
    sx, sy, sz = scale
    rows = []
    for r in range(1, rings):
        th = math.pi * r / rings
        rows.append([(cx + sx * math.sin(th) * math.cos(2 * math.pi * k / segments),
                      cy + sy * math.sin(th) * math.sin(2 * math.pi * k / segments),
                      cz + sz * math.cos(th)) for k in range(segments)])
    part.grid(rows, weights_fn, rect, wrap=True)
    part.cap(rows[0], (cx, cy, cz + sz), weights_fn, rect)
    part.cap(rows[-1], (cx, cy, cz - sz), weights_fn, rect)


def tube(part, a, b, profile, weights_fn, rect, segments=8):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    u = axis.cross(ref).normalized()
    v = axis.cross(u).normalized()
    rows = []
    for t, rx, ry in profile:
        c = a.lerp(b, t)
        rows.append([tuple(c + u * (rx * math.cos(2 * math.pi * k / segments))
                           + v * (ry * math.sin(2 * math.pi * k / segments)))
                     for k in range(segments)])
    part.grid(rows, weights_fn, rect, wrap=True)
    part.cap(rows[0], tuple(a), weights_fn, rect)
    part.cap(rows[-1], tuple(b), weights_fn, rect)


def prism(part, c_top, c_bot, rx0, ry0, rx1, ry1, weights_fn, rect, sides=4):
    rot = math.pi / sides
    rows = []
    for c, rx, ry in ((c_top, rx0, ry0), (c_bot, rx1, ry1)):
        rows.append([(c[0] + rx * math.cos(rot + 2 * math.pi * k / sides),
                      c[1] + ry * math.sin(rot + 2 * math.pi * k / sides), c[2])
                     for k in range(sides)])
    part.grid(rows, weights_fn, rect, wrap=True)
    part.cap(rows[0], c_top, weights_fn, rect)
    part.cap(rows[1], c_bot, weights_fn, rect)


# ------------------------------------------------------------------- head
HEAD_RINGS = [
    # z, cy, rx, ry_front, ry_back  (Fase 1B: +12 % overall, wide square jaw)
    (1.545, 0.020, 0.050, 0.082, 0.034),
    (1.570, 0.012, 0.070, 0.097, 0.052),
    (1.598, 0.002, 0.080, 0.103, 0.070),
    (1.632, -0.002, 0.088, 0.105, 0.090),
    (1.668, -0.004, 0.091, 0.108, 0.110),
    (1.702, -0.005, 0.093, 0.108, 0.121),
    (1.736, -0.006, 0.091, 0.106, 0.127),
    (1.770, -0.007, 0.084, 0.100, 0.122),
    (1.798, -0.009, 0.060, 0.076, 0.094),
    (1.816, -0.010, 0.018, 0.026, 0.032),
]


def head_at(z):
    rings = HEAD_RINGS
    if z <= rings[0][0]:
        return rings[0][1:]
    if z >= rings[-1][0]:
        return rings[-1][1:]
    for lo, hi in zip(rings, rings[1:]):
        if lo[0] <= z <= hi[0]:
            t = (z - lo[0]) / (hi[0] - lo[0])
            return tuple(a + (b - a) * t for a, b in zip(lo[1:], hi[1:]))


FLAT_FRONT = 30.0  # degrees: forward of this the face is one flat vertical plane


def head_point(z, a_deg, off=0.0):
    """Skull surface. Between -30 and +30 deg the front is a flat vertical plane at
    y = cy + ry_front (one facet wide enough for a single straight-facing face decal
    whose eyes/brows vanish edge-on in a pure profile)."""
    cy, rx, rf, rb = head_at(z)
    ar = math.radians(a_deg)
    if abs(a_deg) <= FLAT_FRONT + 1e-6:
        return ((rx + off) * math.sin(ar), cy + rf + off, z)
    ry = rf if math.cos(ar) >= 0 else rb
    return ((rx + off) * math.sin(ar), cy + (ry + off) * math.cos(ar), z)


def head_y(x, z, off=0.0):
    cy, rx, rf, rb = head_at(z)
    if abs(x) <= (rx + off) * math.sin(math.radians(FLAT_FRONT)):
        return cy + rf + off
    s = max(-0.98, min(0.98, x / max(rx, 1e-4)))
    ar = math.asin(s)
    ry = rf if math.cos(ar) >= 0 else rb
    return cy + (ry + off) * math.cos(ar)


parts = []
ANGLES12 = [30 * k for k in range(12)]

head = Part('Head', core=lambda _c: (0, -0.006, 1.68))
rows = [[head_point(z, a) for a in ANGLES12] for z, *_ in HEAD_RINGS]
head.grid(rows, one('HeadPivot'), TILES['skin'], wrap=True)
head.cap(rows[0], (0, 0.020, 1.541), one('HeadPivot'), TILES['skin'])
head.cap(rows[-1], (0, -0.010, 1.820), one('HeadPivot'), TILES['skin'])
parts.append(head)

# Face decal: 64x64 painted face mapped across the front of the skull. Four columns
# (-48, -30, +30, +48 deg) put one flat front quad between the +/-30 columns; it is
# parallel to the flat-front skull, normal straight +Y, so everything painted on it
# (eyes, brows) is edge-on and invisible in a pure side view. That quad covers tile
# x 21.5..42.5 (u 1/3..2/3); the outer columns wrap the chamfered cheeks.
FACE_A = [-48, -30, 30, 48]
FACE_Z = [1.556, 1.588, 1.620, 1.652, 1.684, 1.714, 1.740, 1.764]
FACE_OFF = 0.0025
face = Part('Face', core=lambda _c: (0, 0.0, 1.66))
face.grid([[head_point(z, a, FACE_OFF) for a in FACE_A] for z in FACE_Z],
          one('HeadPivot'), TILES['face'])
parts.append(face)

ears = Part('Ears', core=lambda _c: (0, -0.006, 1.686))
for s in (-1, 1):
    ellipsoid(ears, (s * 0.097, -0.004, 1.686), (0.014, 0.023, 0.034),
              one('HeadPivot'), TILES['skin'], 6, 4)
parts.append(ears)

nose = Part('Nose', core=lambda _c: (0, 0.0, 1.684))
NOSE = [(1.722, 0.100, 0.007, 0.004), (1.704, 0.103, 0.010, 0.009),
        (1.688, 0.106, 0.012, 0.013), (1.672, 0.109, 0.014, 0.017),
        (1.658, 0.112, 0.019, 0.019), (1.646, 0.108, 0.020, 0.012)]
nrows = [[(rx * math.sin(2 * math.pi * k / 6), cy + ry * math.cos(2 * math.pi * k / 6), z)
          for k in range(6)] for z, cy, rx, ry in NOSE]
nose.grid(nrows, one('HeadPivot'), TILES['skin'], wrap=True)
nose.cap(nrows[0], (0, 0.100, 1.724), one('HeadPivot'), TILES['skin'])
nose.cap(nrows[-1], (0, 0.108, 1.644), one('HeadPivot'), TILES['skin'])
parts.append(nose)

# Hair: a tight skull cap. Columns start at 0 deg (front centre). The rim drops into a
# sideburn in front of the ear and runs straight and short around the nape at ear height.
ANG_H = [22.5 * k for k in range(16)]
RIM = [(0, 1.748), (22.5, 1.754), (45, 1.748), (67.5, 1.638), (90, 1.714),
       (112.5, 1.664), (135, 1.660), (157.5, 1.660), (180, 1.660)]
HAIR_TOP = 1.826
DOME_Z = 1.798


def rim_z(a):
    af = abs(((a + 180) % 360) - 180)
    for (a0, z0), (a1, z1) in zip(RIM, RIM[1:]):
        if af <= a0:
            return z0
        if a0 <= af <= a1:
            return z0 + (z1 - z0) * (af - a0) / (a1 - a0)
    return RIM[-1][1]


def hair_point(a_deg, z, off):
    ar = math.radians(a_deg)
    if z <= DOME_Z:
        return head_point(z, a_deg, off)
    # Dome above the crown: scaled from the top head ring so it always clears the skull.
    cy, rx, rf, rb = head_at(DOME_Z)
    k = max(0.0, (HAIR_TOP - z) / (HAIR_TOP - DOME_Z))
    s = k ** 0.8
    grow = 0.35 + 0.65 * s
    ry = rf if math.cos(ar) >= 0 else rb
    return ((rx * s + off * grow) * math.sin(ar),
            cy + (ry * s + off * grow) * math.cos(ar), z)


hair = Part('Hair', core=lambda _c: (0, -0.012, 1.69))
hrows = []
for t in (0.0, 0.1, 0.22, 0.35, 0.48, 0.6, 0.71, 0.8, 0.88, 0.95, 1.0):
    off = 0.009 + 0.005 * math.sin(math.pi * t) ** 0.8
    row = []
    for a in ANG_H:
        rz = rim_z(a)
        z = rz + (HAIR_TOP - 0.004 - rz) * t
        row.append(hair_point(a, z, off))
    hrows.append(row)
hair.grid(hrows, one('HeadPivot'), TILES['hair'], wrap=True)
hair.cap(hrows[-1], (0, -0.010, HAIR_TOP), one('HeadPivot'), TILES['hair'])
parts.append(hair)

# Beard: welded to the jaw contour (head_point), broad and flat at the chin. Its top
# edge sits under the lower lip in the centre and climbs to meet the sideburn at 100 deg;
# its bottom stays ~15 mm under the chin (well within a quarter of the face height).
BEARD_A = [-100 + 20 * k for k in range(11)]
BTOP = [(0, 1.600), (20, 1.610), (40, 1.642), (60, 1.674), (80, 1.704), (100, 1.722)]
BBOT = [(0, 1.530), (20, 1.532), (40, 1.542), (60, 1.560), (80, 1.585), (100, 1.615)]


def interp(table, x):
    x = abs(x)
    for (x0, y0), (x1, y1) in zip(table, table[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return table[-1][1]


def beard_pt(a, t, off):
    zb, zt = interp(BBOT, a), interp(BTOP, a)
    return head_point(zb + (zt - zb) * t, a, off)


beard = Part('Beard', core=lambda _c: (0, -0.01, 1.66))
BEARD_ROWS = (0.0, 0.14, 0.34, 0.55, 0.76, 0.9, 1.0)
brows = [[beard_pt(a, t, 0.002 + 0.011 * math.sin(math.pi * t) ** 0.7) for a in BEARD_A]
         for t in BEARD_ROWS]
beard.grid(brows, one('HeadPivot'), TILES['beard'])
beard.cap(brows[-1], (0, 0.026, 1.527), one('HeadPivot'), TILES['beard'])
parts.append(beard)

mustache = Part('Mustache', core=lambda _c: (0, 0.05, 1.630))
for s in (-1, 1):
    xt = s * 0.044
    top_in = (0.0, head_y(0.0, 1.646, 0.014), 1.646)
    bot_in = (0.0, head_y(0.0, 1.622, 0.016), 1.622)
    top_out = (xt, head_y(xt, 1.630, 0.007), 1.630)
    bot_out = (xt, head_y(xt, 1.604, 0.007), 1.604)
    pts = [bot_in, bot_out, (xt, bot_out[1] - 0.014, bot_out[2]), (0.0, bot_in[1] - 0.014, bot_in[2]),
           top_in, top_out, (xt, top_out[1] - 0.014, top_out[2]), (0.0, top_in[1] - 0.014, top_in[2])]
    idx = [mustache.vert(p, {'HeadPivot': 1.0}) for p in pts]
    for a, b, c, d in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        mustache.face((idx[a], idx[b], idx[c], idx[d]),
                      (uv(TILES['beard'], 0, 0), uv(TILES['beard'], 1, 0),
                       uv(TILES['beard'], 1, 1), uv(TILES['beard'], 0, 1)))
parts.append(mustache)

# ------------------------------------------------------------------- neck
# Short, thick trapezius: narrow under the jaw, flaring towards the shoulders and
# tucked inside the shirt collar (no visible rectangular column).
def neck_weights(_x, _y, z):
    t = smooth(1.47, 1.56, z)
    return {'TorsoPivot': 1 - t, 'HeadPivot': t}


neck = Part('Neck', core=lambda c: (0, 0.004, c.z))
nrows = [ring(z, 0, cy, rx, ry, 10, 18) for z, cy, rx, ry in
         ((1.470, 0.000, 0.096, 0.084), (1.495, 0.002, 0.084, 0.076),
          (1.515, 0.003, 0.071, 0.069), (1.526, 0.003, 0.067, 0.066),
          (1.548, 0.004, 0.061, 0.063), (1.575, 0.004, 0.056, 0.061),
          (1.600, 0.004, 0.054, 0.059), (1.618, 0.004, 0.053, 0.058))]
neck.grid(nrows, neck_weights, TILES['skin'], wrap=True)
neck.cap(nrows[0], (0, 0.000, 1.468), neck_weights, TILES['skin'])
neck.cap(nrows[-1], (0, 0.004, 1.620), neck_weights, TILES['skin'])
parts.append(neck)

# ------------------------------------------------------------------- torso
TORSO = [(1.04, 0.150, 0.098), (1.12, 0.158, 0.104), (1.22, 0.174, 0.112),
         (1.32, 0.190, 0.120), (1.40, 0.204, 0.120), (1.46, 0.198, 0.106),
         (1.495, 0.152, 0.086), (1.515, 0.080, 0.066)]


def torso_at(z):
    if z <= TORSO[0][0]:
        return TORSO[0][1:]
    if z >= TORSO[-1][0]:
        return TORSO[-1][1:]
    for lo, hi in zip(TORSO, TORSO[1:]):
        if lo[0] <= z <= hi[0]:
            t = (z - lo[0]) / (hi[0] - lo[0])
            return lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t


def torso_pt(z, a_deg, off=0.0):
    rx, ry = torso_at(z)
    ar = math.radians(a_deg)
    return ((rx + off) * math.sin(ar), (ry + off) * math.cos(ar), z)


def torso_weights(_x, _y, z):
    t = smooth(0.88, 1.05, z)
    return {'Hips': 1 - t, 'TorsoPivot': t}


OPEN = [(1.04, 4), (1.12, 7), (1.22, 12), (1.32, 17), (1.40, 21), (1.46, 24), (1.495, 27), (1.515, 30)]


def open_at(z):
    if z <= OPEN[0][0]:
        return OPEN[0][1]
    if z >= OPEN[-1][0]:
        return OPEN[-1][1]
    for lo, hi in zip(OPEN, OPEN[1:]):
        if lo[0] <= z <= hi[0]:
            return lo[1] + (hi[1] - lo[1]) * (z - lo[0]) / (hi[0] - lo[0])


jacket = Part('Jacket', core=lambda c: (0, 0, c.z))
jrows = []
for z, _, _ in TORSO:
    o = open_at(z)
    jrows.append([torso_pt(z, o + (360 - 2 * o) * k / 13) for k in range(14)])
jacket.grid(jrows, torso_weights, TILES['jacket'])
parts.append(jacket)

shirt = Part('Shirt', core=lambda c: (0, 0, c.z))
srows = []
for z, _, _ in TORSO:
    o = open_at(z) + 3
    srows.append([torso_pt(z, -o + 2 * o * k / 6, -0.004) for k in range(7)])
shirt.grid(srows, torso_weights, TILES['shirt'])
def collar_ring(z, rx, ry, lift):
    """Shirt collar tube; the back edge rides up under the hairline (nape stays short)."""
    pts = []
    for k in range(10):
        a = math.radians(15 + 36 * k)
        pts.append((rx * math.sin(a), 0.004 + ry * math.cos(a),
                    z + lift * max(0.0, -math.cos(a)) ** 1.5))
    return pts


collar_rows = [collar_ring(z, rx, ry, lift) for z, rx, ry, lift in
               ((1.492, 0.084, 0.082, 0.0), (1.512, 0.076, 0.076, 0.028),
                (1.524, 0.070, 0.069, 0.055))]
shirt.grid(collar_rows, torso_weights, TILES['shirt'], wrap=True)
parts.append(shirt)

lapels = Part('Lapels', core=lambda c: (0, 0, c.z))
for s in (-1, 1):
    lrows = []
    steps = ((1, 0.008), (7, 0.012), (14, 0.005)) if s > 0 else ((14, 0.005), (7, 0.012), (1, 0.008))
    for z in (1.30, 1.36, 1.42, 1.47, 1.51):
        o = open_at(z)
        lrows.append([torso_pt(z, s * (o + da), off) for da, off in steps])
    lapels.grid(lrows, torso_weights, TILES['jacket_lt'])
parts.append(lapels)

pockets = Part('JacketPockets', core=lambda c: (0, 0, c.z))
for s in (-1, 1):
    # Keep the column order = increasing angle on both sides so every patch faces outwards.
    angs = (44.0, 53.0, 62.0) if s > 0 else (-62.0, -53.0, -44.0)
    offs = (0.007, 0.008, 0.007) if s > 0 else (0.007, 0.008, 0.007)
    prow = []
    for z in (1.075, 1.105, 1.165, 1.195):
        prow.append([torso_pt(z, a, off) for a, off in zip(angs, offs)])
    pockets.grid(prow, torso_weights, TILES['pocket'])
parts.append(pockets)

# ------------------------------------------------------------------- arms
ARM = {'Left': ((-0.196, 0.0, 1.438), (-0.236, -0.008, 1.120), (-0.256, 0.030, 0.872)),
       'Right': ((0.196, 0.0, 1.438), (0.236, -0.008, 1.120), (0.256, 0.030, 0.872))}
for side, sign in (('Left', -1), ('Right', 1)):
    sh, el, wr = ARM[side]
    mid = tuple((Vector(sh) + Vector(el)) / 2)
    upper = Part(f'Arm{side}', core=lambda _c, m=mid: m)
    tube(upper, sh, el, [(0.0, 0.030, 0.034), (0.05, 0.058, 0.062), (0.14, 0.066, 0.070),
                         (0.5, 0.057, 0.061), (0.85, 0.052, 0.055), (1.0, 0.050, 0.053)],
         one(f'Arm{side}'), TILES['jacket'])
    parts.append(upper)
    fing = tuple((Vector(el) + Vector(wr)) / 2)
    fore = Part(f'Forearm{side}', core=lambda _c, m=fing: m)
    tube(fore, el, wr, [(0.0, 0.051, 0.054), (0.3, 0.053, 0.056), (0.7, 0.047, 0.049),
                        (0.9, 0.042, 0.044), (0.96, 0.045, 0.047), (1.0, 0.045, 0.047)],
         one(f'Elbow{side}'), TILES['jacket'])
    parts.append(fore)

# ------------------------------------------------------------------- hands
for side, sign in (('Left', -1), ('Right', 1)):
    hx, hy, hz = ARM[side][2]
    hc = hy + 0.006
    hand = Part(f'Hand{side}', core=lambda _c, x=hx, y=hy, z=hz: (x, y + 0.012, z - 0.06))
    wfn = one(f'Elbow{side}')
    # The palm faces the thigh but is turned ~38 degrees so the finger fan is visible from the front.
    phi = math.radians(-sign * 38.0)
    cp, sp = math.cos(phi), math.sin(phi)

    def hrot(dx, dy):
        return dx * cp - dy * sp, dx * sp + dy * cp

    palm = []
    for z, rx, ry, cy in ((hz + 0.012, 0.021, 0.032, hc), (hz - 0.012, 0.026, 0.040, hc),
                          (hz - 0.045, 0.028, 0.045, hc), (hz - 0.078, 0.025, 0.044, hc),
                          (hz - 0.092, 0.020, 0.041, hc)):
        row = []
        for k in range(8):
            a = 2 * math.pi * k / 8
            ox, oy = hrot(rx * math.sin(a), ry * math.cos(a))
            row.append((hx + ox, cy + oy, z))
        palm.append(row)
    hand.grid(palm, wfn, TILES['hands'], wrap=True)
    hand.cap(palm[0], (hx, hc, hz + 0.014), wfn, TILES['hands'])
    hand.cap(palm[-1], (hx, hc, hz - 0.094), wfn, TILES['hands'])
    knuckle = hz - 0.086
    # Index (front, +Y) to little finger (back, -Y); each finger has its own length and curl.
    for off, length in ((0.031, 0.066), (0.010, 0.078), (-0.011, 0.072), (-0.032, 0.056)):
        bx, by = hrot(sign * 0.002, 0.004 + off)
        tx, ty = hrot(sign * 0.004, off - 0.002)
        prism(hand, (hx + bx, hc + by, knuckle + 0.010), (hx + tx, hc + ty, knuckle - length),
              0.0122, 0.0120, 0.0100, 0.0102, wfn, TILES['hands'])
    # Thumb: starts on the front edge of the palm and angles forward-down.
    btx, bty = hrot(-sign * 0.006, 0.036)
    ttx, tty = hrot(-sign * 0.020, 0.062)
    prism(hand, (hx + btx, hc + bty, hz - 0.028), (hx + ttx, hc + tty, hz - 0.088),
          0.0135, 0.0130, 0.0105, 0.0100, wfn, TILES['hands'])
    parts.append(hand)

# ------------------------------------------------------------------- legs
LEG = [(0.90, 0.082, 0.094, 0.000), (0.80, 0.083, 0.094, 0.000), (0.66, 0.077, 0.086, 0.002),
       (0.52, 0.066, 0.073, 0.004), (0.40, 0.066, 0.073, 0.000), (0.27, 0.059, 0.065, 0.000),
       (0.17, 0.052, 0.058, 0.000)]


def leg_weights(side):
    def fn(_x, _y, z):
        t = smooth(0.44, 0.56, z)
        return {f'Leg{side}': t, f'Knee{side}': 1 - t}
    return fn


def foot_weights(side):
    def fn(_x, _y, z):
        t = smooth(0.10, 0.17, z)
        return {f'Foot{side}': 1 - t, f'Knee{side}': t}
    return fn


for side, sign in (('Left', -1), ('Right', 1)):
    lx = sign * 0.090
    leg = Part(f'Leg{side}', core=lambda c, x=lx: (x, 0.0, c.z))
    lrows = [ring(z, lx, cy, rx, ry, 8, 0) for z, rx, ry, cy in LEG]
    leg.grid(lrows, leg_weights(side), TILES['pants'], wrap=True)
    leg.cap(lrows[0], (lx, 0, 0.905), leg_weights(side), TILES['pants'])
    leg.cap(lrows[-1], (lx, 0, 0.168), leg_weights(side), TILES['pants'])
    parts.append(leg)

    boot = Part(f'Boot{side}', core=lambda c, x=lx: (x, 0.02, 0.09))
    fw = foot_weights(side)
    BOOT = [(0.170, 0.049, 0.057, 0.002), (0.130, 0.055, 0.067, 0.008), (0.085, 0.058, 0.095, 0.030),
            (0.045, 0.060, 0.135, 0.055), (0.030, 0.058, 0.132, 0.055)]
    brows = [ring(z, lx, cy, rx, ry, 8, 0) for z, rx, ry, cy in BOOT]
    boot.grid(brows, fw, TILES['boots'], wrap=True)
    boot.cap(brows[0], (lx, 0.002, 0.172), fw, TILES['boots'])
    boot.cap(brows[-1], (lx, 0.055, 0.028), fw, TILES['boots'])
    parts.append(boot)

    sole = Part(f'Sole{side}', core=lambda _c, x=lx: (x, 0.055, 0.016))
    srows = [ring(z, lx, cy, rx, ry, 8, 0) for z, rx, ry, cy in
             ((0.0, 0.062, 0.142, 0.055), (0.032, 0.060, 0.138, 0.055))]
    sole.grid(srows, fw, TILES['sole'], wrap=True)
    sole.cap(srows[0], (lx, 0.055, 0.0), fw, TILES['sole'])
    sole.cap(srows[-1], (lx, 0.055, 0.032), fw, TILES['sole'])
    parts.append(sole)

    toe = Part(f'Toe{side}', core=lambda _c, x=lx: (x, 0.170, 0.052))
    t_lo = [(lx - 0.050, 0.140, 0.030), (lx + 0.050, 0.140, 0.030),
            (lx + 0.046, 0.196, 0.030), (lx - 0.046, 0.196, 0.030)]
    t_hi = [(lx - 0.046, 0.145, 0.074), (lx + 0.046, 0.145, 0.074),
            (lx + 0.040, 0.188, 0.066), (lx - 0.040, 0.188, 0.066)]
    tidx = [toe.vert(p, fw(*p)) for p in t_lo + t_hi]
    # The toe cap samples the plain leather band at the bottom of the boots tile (v 0.84..0.96).
    toe_uv = (uv(TILES['boots'], 0.05, 0.84), uv(TILES['boots'], 0.95, 0.84),
              uv(TILES['boots'], 0.95, 0.96), uv(TILES['boots'], 0.05, 0.96))
    for a, b, c, d in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        toe.face((tidx[a], tidx[b], tidx[c], tidx[d]),
                 (toe_uv[0], toe_uv[1], toe_uv[2], toe_uv[3]))
    parts.append(toe)

pelvis = Part('Pelvis', core=lambda c: (0, 0, c.z))
prows = [ring(z, 0, 0, rx, ry, 10, 18) for z, rx, ry in
         ((0.815, 0.128, 0.090), (0.845, 0.158, 0.100), (0.90, 0.168, 0.107),
          (0.98, 0.166, 0.105), (1.05, 0.156, 0.100))]
pelvis.grid(prows, one('Hips'), TILES['pants'], wrap=True)
pelvis.cap(prows[0], (0, 0, 0.805), one('Hips'), TILES['pants'])
pelvis.cap(prows[-1], (0, 0, 1.055), one('Hips'), TILES['pants'])
parts.append(pelvis)

belt = Part('Belt', core=lambda c: (0, 0, c.z))
brows = [ring(z, 0, 0, rx, ry, 10, 18) for z, rx, ry in ((1.035, 0.160, 0.104), (1.070, 0.160, 0.104))]
belt.grid(brows, one('Hips'), TILES['jacket_dk'], wrap=True)
parts.append(belt)

# ------------------------------------------------------------- orientation
for part in parts:
    part.orient()

# --------------------------------------------------------------- armature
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
    sh, el, wr = ARM[side]
    bone(f'Arm{side}', sh, el, 'TorsoPivot')
    bone(f'Elbow{side}', el, wr, f'Arm{side}', True)
    hip = (sign * 0.095, 0, 0.86)
    knee = (sign * 0.095, 0.004, 0.50)
    ankle, toe = (sign * 0.095, 0.008, 0.12), (sign * 0.095, 0.19, 0.04)
    bone(f'Leg{side}', hip, knee, 'Hips')
    bone(f'Knee{side}', knee, ankle, f'Leg{side}', True)
    bone(f'Foot{side}', ankle, toe, f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')
armature.select_set(False)


def make_mesh_object(part):
    mesh = bpy.data.meshes.new(f'{part.name} low-poly mesh')
    mesh.from_pydata(part.verts, [], part.faces)
    mesh.materials.append(atlas_material)
    mesh.update()
    uv_layer = mesh.uv_layers.new(name='SurvivorAtlasUV')
    for polygon, uvs in zip(mesh.polygons, part.uvs):
        polygon.use_smooth = False
        for loop_index, puv in zip(polygon.loop_indices, uvs):
            uv_layer.data[loop_index].uv = puv
    obj = bpy.data.objects.new(part.name, mesh)
    bpy.context.collection.objects.link(obj)
    for arm_bone in arm_data.bones:
        obj.vertex_groups.new(name=arm_bone.name)
    for index, weights in enumerate(part.weights):
        total = sum(max(0.0, v) for v in weights.values())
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

bpy.ops.object.select_all(action='DESELECT')
root.select_set(True)
armature.select_set(True)
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = armature
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(GLB_PATH), export_format='GLB', use_selection=True, export_apply=False)
bpy.ops.export_scene.fbx(filepath=str(FBX_PATH), use_selection=True, add_leaf_bones=False,
                         bake_anim=False, path_mode='COPY', embed_textures=True)

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in objects)
print(f'Exported {GLB_PATH}')
print(f'Exported {FBX_PATH}')
print(f'Exported {PNG_PATH}')
print(f'Parts: {len(objects)}; triangles: {triangles}; atlas: {ATLAS_SIZE}x{ATLAS_SIZE}')
assert 1500 <= triangles <= 3000, f'triangle budget exceeded: {triangles}'
