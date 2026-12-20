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

    def cap(self, row, center, weights_fn, rect, ring_v=0.0, center_uv=(0.5, 0.5)):
        c = self.vert(center, weights_fn(*center))
        ring = [self.vert(p, weights_fn(*p)) for p in row]
        n = len(ring)
        cu = uv(rect, *center_uv)
        for j in range(n):
            self.face((c, ring[j], ring[(j + 1) % n]),
                      (cu, uv(rect, j / n, ring_v), uv(rect, (j + 1) / n, ring_v)))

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
    # z, cy, rx, ry_front, ry_back  (Fase 1C: shorter and wider, cheekbone-led with a
    # tapered jaw instead of the tall 1B box; beard and hair add the outer silhouette)
    (1.558, 0.018, 0.044, 0.072, 0.030),
    (1.578, 0.012, 0.064, 0.090, 0.050),
    (1.604, 0.004, 0.080, 0.100, 0.074),
    (1.634, 0.000, 0.094, 0.105, 0.096),
    (1.664, -0.003, 0.102, 0.107, 0.114),
    (1.696, -0.004, 0.104, 0.107, 0.122),
    (1.728, -0.005, 0.101, 0.104, 0.125),
    (1.760, -0.006, 0.093, 0.097, 0.120),
    (1.790, -0.008, 0.068, 0.077, 0.096),
    (1.808, -0.009, 0.022, 0.028, 0.036),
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


FLAT_FRONT = 28.0  # degrees: forward of this the face is one flat vertical plane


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
head.cap(rows[0], (0, 0.018, 1.554), one('HeadPivot'), TILES['skin'])
head.cap(rows[-1], (0, -0.009, 1.812), one('HeadPivot'), TILES['skin'])
parts.append(head)

# Face decal: 64x64 painted face mapped across the front of the skull. Four columns
# (-50, -28, +28, +50 deg): the flat front quad between +/-28 stays parallel to the
# flat-front skull (normal straight +Y, so eyes/brows vanish edge-on in profile) and
# covers tile x 21.5..42.5; the outer columns wrap the tapered cheeks.
FACE_A = [-50, -28, 28, 50]
FACE_Z = [1.568, 1.598, 1.628, 1.660, 1.692, 1.716, 1.740, 1.762]
FACE_OFF = 0.0025
face = Part('Face', core=lambda _c: (0, 0.0, 1.66))
face.grid([[head_point(z, a, FACE_OFF) for a in FACE_A] for z in FACE_Z],
          one('HeadPivot'), TILES['face'])
parts.append(face)

ears = Part('Ears', core=lambda _c: (0, -0.006, 1.686))
for s in (-1, 1):
    start = len(ears.verts)
    ellipsoid(ears, (s * 0.103, -0.006, 1.676), (0.012, 0.020, 0.033),
              one('HeadPivot'), TILES['skin'], 6, 4)
    # Lean the ear back at the top / forward at the lobe so more than an oval sliver shows.
    for i in range(start, len(ears.verts)):
        x, y, z = ears.verts[i]
        ears.verts[i] = (x, y - (z - 1.676) * 0.25, z)
parts.append(ears)

nose = Part('Nose', core=lambda _c: (0, 0.0, 1.684))
# Cara 3B restaurada desde ae2f2b8: cuña larga original (puente desde la línea de
# cejas hasta z_glTF -0,131 m, ~2,4 cm por delante del decal de cara), sobre el cráneo 1C.
NOSE = [(1.722, 0.100, 0.007, 0.004), (1.704, 0.103, 0.010, 0.009),
        (1.688, 0.106, 0.012, 0.013), (1.672, 0.109, 0.014, 0.017),
        (1.658, 0.112, 0.019, 0.019), (1.646, 0.108, 0.020, 0.012)]
nrows = [[(rx * math.sin(2 * math.pi * k / 6), cy + ry * math.cos(2 * math.pi * k / 6), z)
          for k in range(6)] for z, cy, rx, ry in NOSE]
nose.grid(nrows, one('HeadPivot'), TILES['skin'], wrap=True)
nose.cap(nrows[0], (0, 0.100, 1.724), one('HeadPivot'), TILES['skin'])
# Fase 3B restaurada: la tapa inferior va plana a 1.646 (antes centro a 1.644) para
# no cruzar la fila superior del bigote (max 1.645); la punta sigue en z_glTF -0,131 m.
nose.cap(nrows[-1], (0, 0.108, 1.646), one('HeadPivot'), TILES['skin'])
parts.append(nose)

# Hair: short thick chestnut hair swept up into a rounded top; tight on the sides and
# back. Rim drops into a sideburn right in front of the ear; the ear itself stays exposed.
# Fase final: sideburn moved to 78.75 deg (hugs the ear front edge) and lowered to the
# lobe (1.646) so it joins the beard top; the column list stays at 16 (no extra tris).
ANG_H = [0, 22.5, 45, 78.75, 90, 112.5, 135, 157.5, 180, 202.5, 225, 247.5, 270,
         281.25, 315, 337.5]
RIM = [(0, 1.750), (22.5, 1.754), (45, 1.752), (78.75, 1.646), (90, 1.704),
       # Nuca (100-260 deg): borde inferior del pelo 3 cm mas bajo por detras, sin
       # tocar patilla (78.75/281.25), oreja (90/270) ni columnas frontales.
       (112.5, 1.650), (135, 1.634), (157.5, 1.628), (180, 1.624)]
HAIR_TOP = 1.836
DOME_Z = 1.782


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
    front = max(0.0, math.cos(ar))
    if z <= DOME_Z:
        # Sides/back hug the skull (55 % shell); the front gets the full thickness.
        return head_point(z, a_deg, off * (0.55 + 0.45 * front))
    # Rounded crown above DOME_Z: scale the ring to a single top point with a full
    # profile (s stays near 1 for longer) and push the front forward (+Y) at mid-height
    # so the top reads as swept-up volume instead of a flat helmet dome.
    cy, rx, rf, rb = head_at(DOME_Z)
    k = max(0.0, min(1.0, (z - DOME_Z) / (HAIR_TOP - DOME_Z)))
    s = (1.0 - k ** 2.2) ** 0.55
    x0, y0, _z0 = head_point(DOME_Z, a_deg, 0.0)
    dx0, dy0, _dz0 = head_point(DOME_Z, a_deg, off)
    grow = (0.55 + 0.45 * front) * (0.45 + 0.55 * s)
    bul = 4.0 * s * (1.0 - s)
    x = x0 * s + (dx0 - x0) * grow + 0.003 * bul * front
    y = cy + (y0 - cy) * s + (dy0 - y0) * grow + 0.012 * bul * front ** 2
    return (x, y, z)


hair = Part('Hair', core=lambda _c: (0, -0.012, 1.69))
hrows = []
for t in (0.0, 0.11, 0.24, 0.37, 0.5, 0.62, 0.72, 0.81, 0.89, 0.95, 1.0):
    off = 0.005 + 0.007 * math.sin(math.pi * t) ** 0.75
    row = []
    for a in ANG_H:
        rz = rim_z(a)
        z = rz + (HAIR_TOP - 0.004 - rz) * t
        row.append(hair_point(a, z, off))
    hrows.append(row)
hair.grid(hrows, one('HeadPivot'), TILES['hair'], wrap=True)
hair.cap(hrows[-1], (0, -0.008, HAIR_TOP), one('HeadPivot'), TILES['hair'],
         ring_v=0.88, center_uv=(0.5, 0.94))
parts.append(hair)

# Beard: thick shell around the jaw and lower cheeks, with a diagonal top border that
# runs from the sideburn/ear line down to the mouth corner. Behind the ear the top
# drops below the lobe so the ear stays exposed (1B/early 1C swallowed it). A separate
# low profile lets the chin mass hang broad and rounded instead of pinching into the
# narrow skull-bottom ring. The top row tucks 4 mm inside the skull (beard_off) so
# the border is sealed against the cheek with no open slit; the underside is capped.
# Fase 1C cierre: bottom edge raised ~14 mm and the lower back corner (80-100 deg)
# tapered inward toward the neck (chamfer), so the side reads as a wedge under the
# jaw instead of a flat slab with a protruding corner.
# Fase final: arranque trasero del borde superior subido hasta el lobulo de la oreja
# (~1.643) para que la barba nazca a la altura de la patilla, sin cuña/pico por debajo
# de la oreja; la esquina trasera se afina hacia la oreja con el chaflan de abajo.
BEARD_A = [-100 + 20 * k for k in range(11)]
BTOP = [(0, 1.607), (20, 1.616), (40, 1.642), (60, 1.668), (80, 1.654), (100, 1.652)]
# Fase 1C cierre: recortada ~14 mm (antes 1.532-1.606): en A la barba cuelga menos
# respecto al cuello y deja ver una franja de piel sobre el cuello de la camiseta.
# Fase final: la esquina trasera sube hacia el lobulo (1.630 en 100 grados), de modo
# que el borde trasero se afina hacia la oreja en vez de acabar en pico bajo ella.
BBOT = [(0, 1.547), (20, 1.549), (40, 1.559), (60, 1.575), (80, 1.596), (100, 1.630)]
BEARD_LOW = [(1.546, 0.014, 0.054, 0.072, 0.030),
             (1.568, 0.012, 0.064, 0.083, 0.048),
             (1.590, 0.008, 0.074, 0.094, 0.062),
             (1.606, 0.004, 0.080, 0.100, 0.074)]


def beard_at(z):
    if z >= BEARD_LOW[-1][0]:
        return head_at(z)
    if z <= BEARD_LOW[0][0]:
        return BEARD_LOW[0][1:]
    for lo, hi in zip(BEARD_LOW, BEARD_LOW[1:]):
        if lo[0] <= z <= hi[0]:
            t = (z - lo[0]) / (hi[0] - lo[0])
            return tuple(a + (b - a) * t for a, b in zip(lo[1:], hi[1:]))
    return BEARD_LOW[-1][1:]


def beard_point(z, a_deg, off=0.0):
    cy, rx, rf, rb = beard_at(z)
    ar = math.radians(a_deg)
    if abs(a_deg) <= FLAT_FRONT + 1e-6:
        return ((rx + off) * math.sin(ar), cy + rf + off, z)
    ry = rf if math.cos(ar) >= 0 else rb
    return ((rx + off) * math.sin(ar), cy + (ry + off) * math.cos(ar), z)


def interp(table, x):
    x = abs(x)
    for (x0, y0), (x1, y1) in zip(table, table[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return table[-1][1]


def beard_pt(a, t, off):
    zb, zt = interp(BBOT, a), interp(BTOP, a)
    z = zb + (zt - zb) * t
    x, y, _z = beard_point(z, a, off)
    # Fase final: afina el borde trasero hacia la oreja. En 80-100 grados los extremos
    # (fila inferior y fila superior) entran hacia el cuello/oreja; el centro conserva
    # volumen, asi que la esquina superior queda bajo el lobulo y no sobresale en pico.
    back = max(0.0, (abs(a) - 60.0) / 40.0)
    pull = back * (0.40 * (1.0 - t) ** 1.3 + 0.22 * t ** 1.4)
    if pull > 0.0:
        cy = beard_at(z)[0]
        x *= 1.0 - pull
        y = cy + (y - cy) * (1.0 - pull)
    return (x, y, z)


def beard_off(t):
    # Fase 1C cierre: la fila superior (t=1) se mete 4 mm dentro del craneo para
    # cerrar la rendija abierta entre el borde de la barba y la mejilla; el centro
    # conserva el grosor (15 mm).
    return 0.004 * (1.0 - t) - 0.004 * t + 0.015 * math.sin(math.pi * t) ** 0.65


beard = Part('Beard', core=lambda _c: (0, -0.01, 1.66))
BEARD_ROWS = (0.0, 0.14, 0.34, 0.55, 0.76, 0.9, 1.0)
brows = [[beard_pt(a, t, beard_off(t)) for a in BEARD_A]
         for t in BEARD_ROWS]
beard.grid(brows, one('HeadPivot'), TILES['beard'])
beard.cap(brows[0], (0, 0.014, 1.542), one('HeadPivot'), TILES['beard'],
          ring_v=0.05, center_uv=(0.5, 0.09))
parts.append(beard)

# Moustache: compact rounded ribbon, flush with the lip/beard mass (the old 2 cm
# offset made a duck-bill beak in 3/4). Its ends overlap the cheek beard and its UVs
# use the dedicated lit window of the beard tile, not the whole tile per face.
MOUSTACHE_RECT = (TILES['beard'][0] + 9, TILES['beard'][1] + 17,
                  TILES['beard'][0] + 23, TILES['beard'][1] + 29)
mustache = Part('Mustache', core=lambda _c: (0, 0.05, 1.630))
M_ANG = [-34.0, -17.0, 0.0, 17.0, 34.0]


def mouth_z(a, top):
    f = (abs(a) / 34.0) ** 1.4
    if top:
        return 1.645 - 0.020 * f
    return 1.618 - 0.020 * f


mrows = []
for r, off_base in ((0.0, 0.004), (0.5, 0.011), (1.0, 0.004)):
    row = []
    for a in M_ANG:
        zb, zt = mouth_z(a, False), mouth_z(a, True)
        z = zb + (zt - zb) * r
        off = off_base * (1.0 - 0.30 * (abs(a) / 34.0) ** 2)
        row.append(beard_point(z, a, off))
    mrows.append(row)
mustache.grid(mrows, one('HeadPivot'), MOUSTACHE_RECT)
parts.append(mustache)

# ------------------------------------------------------------------- neck
# Short, thick trapezius: narrow under the jaw, flaring towards the shoulders and
# tucked inside the shirt collar (no visible rectangular column).
def neck_weights(_x, _y, z):
    t = smooth(1.47, 1.56, z)
    return {'TorsoPivot': 1 - t, 'HeadPivot': t}


neck = Part('Neck', core=lambda c: (0, 0.004, c.z))
nrows = [ring(z, 0, cy, rx, ry, 10, 18) for z, cy, rx, ry in
         ((1.470, 0.000, 0.096, 0.084), (1.495, 0.002, 0.086, 0.077),
          (1.515, 0.003, 0.074, 0.071), (1.526, 0.003, 0.070, 0.068),
          (1.548, 0.004, 0.065, 0.065), (1.575, 0.004, 0.060, 0.063),
          (1.600, 0.004, 0.058, 0.061), (1.618, 0.004, 0.057, 0.060))]
neck.grid(nrows, neck_weights, TILES['skin'], wrap=True)
neck.cap(nrows[0], (0, 0.000, 1.468), neck_weights, TILES['skin'])
neck.cap(nrows[-1], (0, 0.004, 1.620), neck_weights, TILES['skin'])
parts.append(neck)

# ------------------------------------------------------------------- torso
# Closed field jacket: the hem sits just outside the hips, the front is zipped from
# the belt up to a small V at the collar (12 cm deep, ~1/4 of the torso). Torso top
# rings narrow into a tight neck hole that the jacket collar grows out of.
TORSO = [(1.05, 0.166, 0.106), (1.12, 0.169, 0.109), (1.22, 0.178, 0.114),
         (1.32, 0.191, 0.119), (1.40, 0.202, 0.120), (1.46, 0.196, 0.106),
         (1.495, 0.150, 0.086), (1.515, 0.080, 0.066)]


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


V_BOTTOM = 1.40
V_TOP = 1.515
V_ANGLE = 18.0


def open_at(z):
    """Half-angle of the front opening: 0 = zipped shut, V_ANGLE at the collar."""
    if z <= V_BOTTOM:
        return 0.0
    t = (z - V_BOTTOM) / (V_TOP - V_BOTTOM)
    return V_ANGLE * t ** 1.25


jacket = Part('Jacket', core=lambda c: (0, 0, c.z))
jrows = []
for z, _, _ in TORSO:
    o = open_at(z)
    jrows.append([torso_pt(z, o + (360 - 2 * o) * k / 13) for k in range(14)])
jacket.grid(jrows, torso_weights, TILES['jacket'])
parts.append(jacket)

# Zipper: a narrow proud strip down the centre front, from the hem to the V. It hides
# the seam where the two jacket edges meet and reads as a closed zip at game distance.
zipper = Part('Zipper', core=lambda c: (0, 0, c.z))
zrows = [[torso_pt(z, a, 0.004) for a in (-5.0, 0.0, 5.0)]
         for z in (1.055, 1.12, 1.22, 1.32, 1.40)]
zipper.grid(zrows, torso_weights, TILES['zip'])
parts.append(zipper)

shirt = Part('Shirt', core=lambda c: (0, 0, c.z))
# Grey tee only needs to exist inside the V; its sides stay tucked behind the jacket.
bib = [[torso_pt(z, a, -0.006) for a in (-24.0, -12.0, 0.0, 12.0, 24.0)]
       for z in (1.34, 1.395, 1.44, 1.48, 1.51)]
shirt.grid(bib, torso_weights, TILES['shirt'])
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

# High jacket collar: open at the front V, flaring out of the neck hole and riding up
# at the back of the nape. It sits outside the grey tee collar, which peeks only in the V.
def jacket_collar_ring(z, rx, ry, lift, gap):
    pts = []
    for k in range(9):
        a = math.radians(gap + (360.0 - 2.0 * gap) * k / 8.0)
        pts.append((rx * math.sin(a), 0.004 + ry * math.cos(a),
                    z + lift * max(0.0, -math.cos(a)) ** 1.5))
    return pts


jacket_collar = Part('JacketCollar', core=lambda c: (0, 0.004, c.z))
# Fase 1C: hug the thicker neck instead of flaring 2-3 cm away. The old open band let
# the unlit inside show through the front gap as a black "bow tie" under the chin.
crow = [jacket_collar_ring(z, rx, ry, lift, 28.0) for z, rx, ry, lift in
        ((1.490, 0.090, 0.084, 0.0), (1.514, 0.079, 0.074, 0.018),
         (1.534, 0.072, 0.068, 0.050))]
jacket_collar.grid(crow, torso_weights, TILES['jacket'])
parts.append(jacket_collar)

# Flat painted hand-warmer pockets, flush with the jacket (no protruding boxes).
pockets = Part('JacketPockets', core=lambda c: (0, 0, c.z))
for s in (-1, 1):
    # Slanted hand-warmer patches: the inner (front) column sits higher than the outer.
    angs = (42.0, 48.0, 54.0) if s > 0 else (-54.0, -48.0, -42.0)
    dz = (0.018, 0.009, 0.0) if s > 0 else (0.0, -0.009, -0.018)
    prow = [[torso_pt(z + dz[k], angs[k], 0.0025) for k in range(3)] for z in (1.07, 1.12, 1.17)]
    pockets.grid(prow, torso_weights, TILES['pocket'])
parts.append(pockets)

# ------------------------------------------------------------------- arms
# One continuous sleeve per arm: the shoulder ring is buried inside the torso (no
# shoulder pad), the elbow is a single tube with a weight blend instead of two shells,
# so there is no step or seam at the joint.
ARM = {'Left': ((-0.150, 0.004, 1.448), (-0.215, -0.004, 1.110), (-0.232, 0.030, 0.872)),
       'Right': ((0.150, 0.004, 1.448), (0.215, -0.004, 1.110), (0.232, 0.030, 0.872))}
SLEEVE = ((0.00, 0.036), (0.12, 0.048), (0.30, 0.054), (0.52, 0.052), (0.74, 0.049),
          (0.90, 0.047), (1.00, 0.046))
FOREARM = ((0.10, 0.046), (0.32, 0.048), (0.56, 0.046), (0.80, 0.043), (0.94, 0.041),
           (1.00, 0.043))


def sleeve_weights(side):
    def fn(_x, _y, z):
        t = smooth(1.055, 1.165, z)
        return {f'Arm{side}': t, f'Elbow{side}': 1 - t}
    return fn


def sleeve_rows(a, b, profile):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    u = axis.cross(ref).normalized()
    v = axis.cross(u).normalized()
    rows = []
    for t, r in profile:
        c = a.lerp(b, t)
        rows.append([tuple(c + u * (r * math.cos(2 * math.pi * k / 8))
                           + v * (r * math.sin(2 * math.pi * k / 8))) for k in range(8)])
    return rows


for side in ('Left', 'Right'):
    sh, el, wr = ARM[side]
    rows = sleeve_rows(sh, el, SLEEVE) + sleeve_rows(el, wr, FOREARM)
    # Mesh name must not collide with a bone name: glTF/Three.js would hand the plain
    # name to only one of the two and Player.attachModel() could bind a mesh as a bone.
    sleeve = Part(f'Sleeve{side}', core=lambda _c, m=Vector(el): m)
    sleeve.grid(rows, sleeve_weights(side), TILES['jacket'], wrap=True)
    sleeve.cap(rows[0], sh, sleeve_weights(side), TILES['jacket'])
    sleeve.cap(rows[-1], wr, sleeve_weights(side), TILES['jacket'])
    parts.append(sleeve)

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
    # Fase 1C: hands are the lightest thing on the dark body at game distance, so shrink
    # them 10 % around the cuff and leave the finger construction untouched.
    wx, wy, wz = hx, hc, hz + 0.012
    hand.verts = [(wx + (x - wx) * 0.90, wy + (y - wy) * 0.90, wz + (z - wz) * 0.90)
                  for x, y, z in hand.verts]
    parts.append(hand)

# ------------------------------------------------------------------- legs
# Shaped trousers: heavy thigh, pinched knee, calf at the back, then the hem flares
# over the boot shaft. Rings are (z, centre x offset from sign*0.086, centre y, rx, ry);
# the two thighs meet at the centre so the pelvis only bridges the crotch briefly.
LEG = [(0.96, 0.002, 0.000, 0.078, 0.096), (0.90, 0.004, 0.000, 0.085, 0.101),
       (0.82, 0.004, -0.002, 0.081, 0.097), (0.72, 0.003, -0.004, 0.075, 0.090),
       (0.62, 0.002, -0.006, 0.068, 0.082), (0.55, 0.002, -0.005, 0.063, 0.076),
       (0.50, 0.001, -0.008, 0.061, 0.075), (0.44, 0.001, -0.012, 0.062, 0.078),
       (0.36, 0.000, -0.012, 0.060, 0.074), (0.28, -0.001, -0.008, 0.056, 0.066),
       (0.22, -0.001, -0.004, 0.054, 0.062), (0.185, -0.001, -0.002, 0.061, 0.072)]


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


# Chunky work boots (~40% more mass: taller shaft/foot, wider, longer) with a rounded
# octagonal toe and a separate proud sole slab. Rows are (z, centre y, rx, ry).
BOOT = [(0.235, 0.000, 0.050, 0.060), (0.195, 0.004, 0.055, 0.068),
        (0.150, 0.010, 0.060, 0.080), (0.110, 0.024, 0.066, 0.104),
        (0.078, 0.046, 0.070, 0.140), (0.048, 0.050, 0.072, 0.152)]
SOLE = [(0.000, 0.076, 0.158), (0.048, 0.074, 0.155)]

for side, sign in (('Left', -1), ('Right', 1)):
    lx = sign * 0.086
    leg = Part(f'Pants{side}', core=lambda c, x=lx: (x, -0.005, c.z))
    lrows = [ring(z, lx + dx, cy, rx, ry, 8, 0) for z, dx, cy, rx, ry in LEG]
    leg.grid(lrows, leg_weights(side), TILES['pants'], wrap=True)
    leg.cap(lrows[0], (lx, 0.0, 0.964), leg_weights(side), TILES['pants'])
    leg.cap(lrows[-1], (lx, -0.002, 0.182), leg_weights(side), TILES['pants'])
    parts.append(leg)

    boot = Part(f'Boot{side}', core=lambda c, x=lx: (x, 0.035, c.z))
    fw = foot_weights(side)
    brows = [ring(z, lx, cy, rx, ry, 8, 0) for z, cy, rx, ry in BOOT]
    boot.grid(brows, fw, TILES['boots'], wrap=True)
    boot.cap(brows[0], (lx, 0.0, 0.238), fw, TILES['boots'])
    parts.append(boot)

    # The sole is slightly wider than the boot upper; its top cap forms the visible welt.
    sole = Part(f'Sole{side}', core=lambda _c, x=lx: (x, 0.050, 0.022))
    srows = [ring(z, lx, 0.050, rx, ry, 8, 0) for z, rx, ry in SOLE]
    sole.grid(srows, fw, TILES['sole'], wrap=True)
    sole.cap(srows[0], (lx, 0.050, 0.0), fw, TILES['sole'])
    sole.cap(srows[-1], (lx, 0.050, 0.048), fw, TILES['sole'])
    parts.append(sole)

# Hips: a short bridge tucked inside the thighs that tapers down between them to the
# crotch (no flat skirt hem: the front narrows to a V-seam between the thighs).
pelvis = Part('Pelvis', core=lambda c: (0, 0, c.z))
prows = [ring(z, 0, 0, rx, ry, 10, 18) for z, rx, ry in
         ((0.820, 0.055, 0.060), (0.840, 0.105, 0.075), (0.875, 0.140, 0.086),
          (0.92, 0.158, 0.092), (0.98, 0.166, 0.100), (1.04, 0.164, 0.103),
          (1.07, 0.158, 0.100))]
pelvis.grid(prows, one('Hips'), TILES['pants_hips'], wrap=True)
pelvis.cap(prows[0], (0, 0, 0.818), one('Hips'), TILES['pants_hips'])
pelvis.cap(prows[-1], (0, 0, 1.072), one('Hips'), TILES['pants_hips'])
parts.append(pelvis)

# Thin belt on the trousers, below the jacket hem. The ring starts at the back so the
# front centre (where the painted buckle sits) lands at the middle of the band.
belt = Part('Belt', core=lambda c: (0, 0, c.z))
brows = [ring(z, 0, 0, rx, ry, 10, 162) for z, rx, ry in ((1.005, 0.168, 0.107), (1.032, 0.169, 0.108))]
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
    hip = (sign * 0.090, 0, 0.87)
    knee = (sign * 0.087, -0.008, 0.50)
    ankle, toe = (sign * 0.086, 0.006, 0.12), (sign * 0.086, 0.19, 0.05)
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
