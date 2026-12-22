"""Coches del prototipo: compacto, berlina, furgoneta, todoterreno y patrulla. Diseño propio, sin marca.

  blender -b -P tools/create_car.py -- compact-car|sedan|van|offroad|patrol [vista_previa.png]

Se modela en ejes de Three.js (Y arriba, morro hacia +Z) y se convierte al
escribir la malla. Genera public/models/<modelo>.glb. Todos comparten batalla,
nombres de nodos y materiales y puesto de conducción, así que el juego los trata
igual; `SPECS` recoge en qué se distinguen.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, noise

ROOT = Path(__file__).resolve().parent.parent
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
KIND = ARGS[0] if ARGS else 'compact-car'
OUT = ROOT / 'public' / 'models' / f'{KIND}.glb'
PREVIEW = ARGS[1] if len(ARGS) > 1 else None

BASE = {
    'rear': -1.99,          # final de la carrocería
    'roof': 1.425,
    'lift': 0.0,            # altura extra sobre las ruedas
    'radius': 0.31,
    'wheel_x': 0.735,
    'tyre': 1.0,            # anchura relativa del neumático
    'half': (0.775, 0.60),  # media anchura de la cabina abajo y arriba
    'front': (0.98, 0.30),  # base y remate del parabrisas
    'back': (-1.86, -1.50),
    'pillar': (0.62, 0.42),
    'cargo': False,         # sin lunas ni asientos detrás
    'bench': 0.0,
    'bumper': 'Trim',
    'spokes': 6,
    'top': None,
    'beacons': False,       # puente de luces y mampara
    'rough': False,
}
SPECS = {
    'compact-car': {},
    'sedan': {'rear': -2.17, 'front': (0.98, 0.20), 'back': (-1.52, -1.04), 'pillar': (0.50, 0.34), 'half': (0.775, 0.585), 'roof': 1.41,
              'bench': 0.16, 'bumper': 'Paint', 'spokes': 9},
    'van': {'rear': -2.06, 'roof': 1.80, 'front': (0.98, 0.36), 'back': (-1.95, -1.91), 'half': (0.79, 0.715), 'cargo': True, 'spokes': 0},
    'offroad': {'rear': -1.99, 'roof': 1.52, 'lift': 0.12, 'radius': 0.37, 'wheel_x': 0.755, 'tyre': 1.15, 'half': (0.79, 0.69), 'front': (0.98, 0.58),
                'back': (-1.93, -1.87), 'pillar': (0.36, 0.32), 'spokes': 5, 'rough': True,
                'top': [(-1.99, 0.82), (-1.94, 0.885), (-1.82, 0.915), (-1.4, 0.92), (0.6, 0.91), (0.98, 0.915), (1.45, 0.90), (1.78, 0.875), (1.93, 0.83), (1.99, 0.76)]},
    # Crossover alto; la rotulación la pone el juego (src/render/livery.ts).
    'patrol': {'roof': 1.52, 'lift': 0.05, 'radius': 0.335, 'half': (0.785, 0.635), 'front': (0.98, 0.32), 'back': (-1.90, -1.60), 'spokes': 5,
               'beacons': True},
}
S = {**BASE, **SPECS[KIND]}
REAR = S['rear'] + 1.99
LIFT = S['lift']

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


def curve(points, x):
    """Interpolación suave de Hermite por puntos (x, y) crecientes."""
    if x <= points[0][0]:
        return points[0][1]
    for i in range(len(points) - 1):
        (x0, y0), (x1, y1) = points[i], points[i + 1]
        if x <= x1:
            def slope(k):
                if k <= 0 or k >= len(points) - 1:
                    return 0.0
                return (points[k + 1][1] - points[k - 1][1]) / (points[k + 1][0] - points[k - 1][0])
            h = x1 - x0
            t = (x - x0) / h
            m0, m1 = slope(i) * h, slope(i + 1) * h
            return ((2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * m0
                    + (-2 * t ** 3 + 3 * t ** 2) * y1 + (t ** 3 - t ** 2) * m1)
    return points[-1][1]


def chaikin(points, n):
    for _ in range(n):
        out = [points[0]]
        for a, b in zip(points, points[1:]):
            out.append(tuple(lerp(u, v, 0.25) for u, v in zip(a, b)))
            out.append(tuple(lerp(u, v, 0.75) for u, v in zip(a, b)))
        out.append(points[-1])
        points = out
    return points


# ---------------------------------------------------------------- carrocería
WIDTH = [(-1.99, 0.66), (-1.93, 0.735), (-1.78, 0.79), (-1.3, 0.835), (0, 0.845), (1.25, 0.835), (1.65, 0.785), (1.88, 0.71), (1.99, 0.62)]
TOP = [(-1.99, 0.80), (-1.94, 0.865), (-1.82, 0.915), (-1.4, 0.93), (0.6, 0.905), (0.98, 0.895), (1.45, 0.835), (1.78, 0.765), (1.93, 0.70), (1.99, 0.645)]
BOTTOM = [(-1.99, 0.40), (-1.93, 0.33), (-1.7, 0.25), (-1.2, 0.2), (1.2, 0.2), (1.7, 0.24), (1.93, 0.30), (1.99, 0.37)]


if S['top']:
    TOP = S['top']


def section(z):
    # La trasera se estira o encoge sin tocar las curvas.
    if z < -1.3:
        z = -1.3 + (z + 1.3) * 0.69 / (-S['rear'] - 1.3)
    w, t, b = curve(WIDTH, z), curve(TOP, z), curve(BOTTOM, z)
    side = lambda k: b + (t - b) * k
    pts = [(0, b), (w * 0.62, b), (w * 0.93, b), (w * 0.965, side(0.12)), (w * 0.995, side(0.38)), (w * 1.0, side(0.52)),
           (w * 1.0, side(0.66)), (w * 0.985, side(0.70)), (w * 0.965, side(0.86)), (w * 0.93, side(0.985)), (w * 0.8, t + 0.004),
           (w * 0.45, t + 0.016), (0, t + 0.022)]
    return chaikin(pts, 1)


stations = [z + REAR for z in (-1.99, -1.975, -1.94, -1.89, -1.82, -1.72)] + [lerp(-1.62 + REAR, 1.53, i / 24) for i in range(25)] \
    + [1.62, 1.72, 1.82, 1.89, 1.94, 1.975, 1.99]
rings = []
for z in stations:
    half = section(z)
    rings.append([(x, y, z) for x, y in half] + [(-x, y, z) for x, y in reversed(half[1:-1])])
n = len(rings[0])
verts = [v for r in rings for v in r]
faces = []
for i in range(len(rings) - 1):
    for k in range(n):
        a, b = i * n + k, i * n + (k + 1) % n
        faces.append((a, b, b + n, a + n))
faces.append(tuple(range(n)))
faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
body = make('Body', verts, faces, 'Paint', 30)

WHEEL_X, WHEEL_Z, RADIUS = S['wheel_x'], 1.25, S['radius']
ARCH_Y, ARCH_R = RADIUS - LIFT + 0.03, RADIUS + 0.068
# Pasos de rueda: se vacían con un cilindro que deja el interior en negro.
body.data.materials.append(MAT['Gap'])
for wz in (-WHEEL_Z, WHEEL_Z):
    for s in (-1, 1):
        ring = []
        for x in (s * 0.5, s * 1.1):
            ring.append([(x, ARCH_Y + math.sin(a) * ARCH_R, wz + math.cos(a) * ARCH_R) for a in [i / 32 * math.tau for i in range(32)]])
        v = ring[0] + ring[1]
        f = [(i, (i + 1) % 32, 32 + (i + 1) % 32, 32 + i) for i in range(32)] + [tuple(range(32)), tuple(range(32, 64))]
        cutter = make('cutter', v, f, 'Gap')
        mod = body.modifiers.new('arch', 'BOOLEAN')
        mod.object = cutter
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.material_mode = 'TRANSFER'
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter)
# Habitáculo vaciado: delante, entre los pasos de rueda traseros y por encima de ellos.
body.data.materials.append(MAT['Interior'])
hold = max(-1.60, S['back'][0] + 0.10)
rooms = ((0.70, 0.235, 1.05, -0.80, 0.80),) if S['cargo'] else (
    (0.70, 0.235, 1.05, -0.80 if S['rough'] else -0.855, 0.80), (0.485, 0.30, 1.05, hold + 0.02, -0.78), (0.68, 0.76, 1.05, hold, -0.76))
for (x, y0, y1, z0, z1) in rooms:
    v = [(sx * x, y, z) for y in (y0, y1) for sx, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))]
    cutter = make('cutter', v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'Interior', smooth=False)
    mod = body.modifiers.new('cabin', 'BOOLEAN')
    mod.object = cutter
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter)
finish(body, 30, recalc=False)


def side_x(z, y):
    """Medio ancho de la carrocería a una altura dada."""
    pts = section(z)
    best = 0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if min(y0, y1) <= y <= max(y0, y1) and abs(y1 - y0) > 1e-6:
            best = max(best, lerp(x0, x1, (y - y0) / (y1 - y0)))
    return best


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


# Labio de los pasos de rueda y juntas de las puertas.
for s in (-1, 1):
    for wz in (-WHEEL_Z, WHEEL_Z):
        path = []
        for i in range(21):
            a = lerp(-0.22, math.pi + 0.22, i / 20)
            y, z = ARCH_Y + math.sin(a) * (ARCH_R + 0.007), wz + math.cos(a) * (ARCH_R + 0.007)
            path.append((s * (side_x(z, y) + 0.001), y, z))
        tube('lip', path, 0.034 if S['rough'] else 0.017, 'Trim' if S['rough'] else 'Paint')

    def seam(points, r=0.0045, mat='Gap'):
        path = []
        for (z0, y0), (z1, y1) in zip(points, points[1:]):
            for i in range(5):
                z, y = lerp(z0, z1, i / 4), lerp(y0, y1, i / 4)
                path.append((s * (side_x(z, y) + 0.0005), y, z))
        tube('seam', path, r, mat, sides=4)
    seam([(0.80, 0.88), (0.80, 0.46), (0.72, 0.30), (-0.30, 0.30)])
    seam([(-0.30, 0.89), (-0.30, 0.30), (-0.74, 0.30), (-0.82, 0.42)])
    if S['cargo']:
        # Puerta corredera: junta hasta el techo y carril.
        def wall(z, v):
            return S['half'][0] + (S['half'][1] - S['half'][0]) * v ** 1.12
        for z in (-0.34, -1.20):
            tube('seam', [(s * (wall(z, v) + 0.004), 0.905 + (S['roof'] - 0.96) * v, z) for v in (0, 0.25, 0.5, 0.75, 0.95)], 0.0045, 'Gap', sides=4)
        tube('rail', [(s * (wall(0, 0.18) + 0.008), 1.06, z) for z in (-1.24, -1.80)], 0.012, 'Trim')
    seam([(-0.98, 0.72), (-1.06, 0.80), (-1.10, 0.90)])
    # Moldura de goma a media altura y taloneras.
    for z0, z1 in ((-0.26, 0.76), (-0.80, -0.34)):
        path = [(s * (side_x(lerp(z0, z1, i / 12), 0.55) + 0.004), 0.55, lerp(z0, z1, i / 12)) for i in range(13)]
        tube('moulding', path, 0.019, 'Trim')
    path = [(s * (side_x(lerp(-0.82, 0.82, i / 12), 0.26) - 0.004), 0.25, lerp(-0.82, 0.82, i / 12)) for i in range(13)]
    tube('sill', path, 0.032, 'Trim')
    for z in (-0.18, -0.68):
        rbox('handle', (0.03, 0.028, 0.15), (s * (side_x(z, 0.79) + 0.008), 0.79, z), 'Trim', 0.012)
    # Retrovisor.
    rbox('mirror-arm', (0.12, 0.03, 0.05), (s * 0.80, 0.955, 0.60), 'Trim', 0.012)
    rbox('mirror', (0.17, 0.115, 0.09), (s * 0.905, 0.985, 0.60), 'Paint', 0.04, (0, s * 0.15, 0), 4)
    rbox('mirror-glass', (0.135, 0.085, 0.01), (s * 0.90, 0.985, 0.553), 'Chrome', 0.004, (0, s * 0.15, 0))

# ------------------------------------------------------------------- cabina
BELT, ROOF = 0.905, S['roof']


def outline(v):
    """Media planta de la cabina a la altura relativa v, de delante a atrás."""
    e = v ** 1.12
    w = lerp(*S['half'], e)
    zf, zr = lerp(*S['front'], v), lerp(*S['back'], v ** 1.3)
    out = []
    def run(a, b, count, tag):
        for i in range(count):
            t = i / count
            out.append((lerp(a[0], b[0], t), lerp(a[1], b[1], t), tag))
    front = lambda x: zf - 0.12 * (x / w) ** 2
    for i in range(8):
        x = w * 0.86 * i / 8
        out.append((x, front(x), 'screen'))
    a0 = (w * 0.86, front(w * 0.86))
    a1 = (w * 0.985, zf - 0.22)
    mid = (w * 0.955, zf - 0.135)
    run(a0, mid, 2, 'pillar')
    run(mid, a1, 2, 'pillar')
    zb = lerp(-0.27, -0.36, v)
    zc = zr + lerp(*S['pillar'], v)
    bow = lambda z: w * (1.0 - 0.02 * abs(z - zb))
    def side(z0, z1, count, tag):
        for i in range(count):
            z = lerp(z0, z1, i / count)
            out.append((a1[0] if (i == 0 and tag == 'front') else bow(z), z, tag))
    side(a1[1], zb + 0.035, 7, 'front')
    side(zb + 0.035, zb - 0.035, 1, 'pillar')
    side(zb - 0.035, zc, 5, 'pillar' if S['cargo'] else 'rear')
    c0, c1, c2 = (bow(zc), zc), (w * 0.93, zr + 0.10), (w * 0.80, zr + 0.03)
    run(c0, c1, 4, 'pillar')
    run(c1, c2, 3, 'pillar')
    for i in range(7):
        t = i / 6
        x = w * 0.80 * (1 - t)
        out.append((x, zr + 0.03 * (x / (w * 0.8)) ** 2, 'pillar' if S['cargo'] else 'back'))
    return out


rows = [0, 0.05, 0.10, 0.25, 0.4, 0.55, 0.7, 0.82, 0.885, 0.94, 0.975, 1.0]
grid, tags = [], None
for r, v in enumerate(rows):
    half = outline(min(v, 1))
    tags = [p[2] for p in half]
    y = lerp(BELT, ROOF - 0.055, v)
    pts = [(x, y, z) for x, z, _ in half]
    # Lateral abombado.
    bulge = 0.012 * math.sin(math.pi * v)
    pts = [(x * (1 + bulge), y, z) for x, y, z in pts]
    grid.append(pts + [(-x, y, z) for x, y, z in reversed(pts[1:-1])])
m = len(grid[0])
half_n = len(tags)
full_tags = tags[:-1] + list(reversed(tags[:-1]))
G0, G1 = 2, 8  # filas acristaladas
shell_f, shell_v = [], [p for row in grid for p in row]
glass_f = []
for r in range(len(rows) - 1):
    for k in range(m):
        quad = (r * m + k, r * m + (k + 1) % m, (r + 1) * m + (k + 1) % m, (r + 1) * m + k)
        window = full_tags[k] != 'pillar' and G0 <= r < G1
        (glass_f if window else shell_f).append(quad)
# Techo: anillos que se cierran hacia el centro con una ligera bóveda.
top = grid[-1]
cz = sum(p[2] for p in top) / m
base = len(shell_v)
prev = (len(rows) - 1) * m
levels = [(0.975, 0.020), (0.93, 0.034), (0.8, 0.044), (0.6, 0.051), (0.35, 0.055), (0.12, 0.056)]
for s, up in levels:
    start = len(shell_v)
    shell_v += [(x * s, y + up, cz + (z - cz) * s) for x, y, z in top]
    for k in range(m):
        shell_f.append((prev + k, prev + (k + 1) % m, start + (k + 1) % m, start + k))
    prev = start
shell_f.append(tuple(prev + k for k in range(m)))
cabin = make('Cabin', shell_v, shell_f, 'Paint', 40)
# Grosor de los montantes, para que el hueco del cristal tenga canto.
mod = cabin.modifiers.new('t', 'SOLIDIFY')
mod.thickness = 0.028
mod.offset = -1
bpy.context.view_layer.objects.active = cabin
bpy.ops.object.modifier_apply(modifier='t')
finish(cabin, 40, recalc=False)
centre = Vector((0, 1.0, -0.6))
glass_v = []
for x, y, z in shell_v[:len(rows) * m]:
    d = Vector((x, 0, z + 0.55)).normalized() * 0.012
    glass_v.append((x - d.x, y, z - d.z))
# Cada luna es una pieza propia, para que se rompa sola.
SEPARATE = []
panes = {}
for quad in glass_f:
    k = quad[0] % m
    tag = full_tags[k]
    side = '' if tag in ('screen', 'back') else ('L' if shell_v[quad[0]][0] > 0 else 'R')
    panes.setdefault({'screen': 'Front', 'back': 'Back', 'front': 'Door', 'rear': 'Rear'}[tag] + side, []).append(quad)
for label, quads in panes.items():
    used = sorted({i for q in quads for i in q})
    at = {i: k for k, i in enumerate(used)}
    SEPARATE.append(make('Glass' + label, [glass_v[i] for i in used], [tuple(at[i] for i in q) for q in quads], 'Glass', 60))
# Goma alrededor de cada luna.
k = 0
while k < m:
    if full_tags[k] == 'pillar':
        k += 1
        continue
    start = k
    while k < m and full_tags[k] == full_tags[start]:
        k += 1
    if start == 0:
        continue  # el parabrisas envuelve el índice 0: se cierra al final
    cols = list(range(start, k + 1))
    if full_tags[start] == 'screen':
        cols = [c % m for c in range(start, m + 9)]
    loop = [grid[G0][c % m] for c in cols] + [grid[r][cols[-1] % m] for r in range(G0 + 1, G1)] \
        + [grid[G1][c % m] for c in reversed(cols)] + [grid[r][cols[0] % m] for r in range(G1 - 1, G0, -1)]
    tube('rubber', loop, 0.0105, 'Trim', True)

# Interior: salpicadero, asientos, puertas y mandos. El conductor va en +X.
rbox('dash', (1.40, 0.17, 0.30), (0, 0.845, 0.69), 'Interior', 0.05, (0.12, 0, 0), 4)
rbox('dash-low', (1.36, 0.22, 0.16), (0, 0.66, 0.76), 'Interior', 0.03)
rbox('cowl', (0.42, 0.075, 0.18), (0.34, 0.945, 0.63), 'Interior', 0.03)
for x in (0.27, 0.41):
    dial = [(x + math.cos(a) * 0.044, 0.93 + math.sin(a) * 0.030, 0.536) for a in [i / 14 * math.tau for i in range(14)]]
    make('dial', dial, [tuple(range(14))], 'Dial')
rbox('radio', (0.19, 0.06, 0.02), (0, 0.80, 0.545), 'Trim', 0.008)
rbox('radio-face', (0.12, 0.022, 0.01), (0, 0.81, 0.534), 'Dial', 0.003)
for x in (-0.58, -0.06, 0.06, 0.60):
    rbox('vent', (0.085, 0.04, 0.02), (x, 0.885, 0.548), 'Trim', 0.008)
rbox('glovebox', (0.36, 0.10, 0.015), (-0.40, 0.77, 0.553), 'Trim', 0.01)
rbox('tunnel', (0.17, 0.14, 1.35), (0, 0.30, 0.0), 'Interior', 0.04)
tube('gear', [(0, 0.36, 0.30), (0, 0.55, 0.25)], 0.009, 'Chrome')
rbox('gear-knob', (0.045, 0.055, 0.045), (0, 0.565, 0.246), 'Trim', 0.02)
rbox('handbrake', (0.03, 0.035, 0.22), (0, 0.42, -0.08), 'Trim', 0.012, (0.25, 0, 0))
for x in (0.26, 0.35, 0.45):
    rbox('pedal', (0.055, 0.075, 0.02), (x, 0.33, 0.70), 'Trim', 0.008, (-0.5, 0, 0))
for x in (-0.34, 0.34):
    rbox('seat-base', (0.46, 0.17, 0.50), (x, 0.355, -0.10), 'Seat', 0.06, (-0.10, 0, 0), 4)
    for e in (-1, 1):
        rbox('seat-side', (0.07, 0.20, 0.46), (x + e * 0.215, 0.375, -0.10), 'Interior', 0.03, (-0.10, 0, 0), 4)
        rbox('back-side', (0.07, 0.50, 0.14), (x + e * 0.205, 0.68, -0.395), 'Interior', 0.03, (-0.22, 0, 0), 4)
    rbox('seat-back', (0.44, 0.60, 0.13), (x, 0.72, -0.42), 'Seat', 0.05, (-0.22, 0, 0), 4)
    rbox('headrest', (0.25, 0.15, 0.09), (x, 1.11, -0.505), 'Seat', 0.04, (-0.15, 0, 0), 4)
    for e in (-0.05, 0.05):
        tube('post', [(x + e, 1.0, -0.48), (x + e, 1.07, -0.497)], 0.006, 'Chrome')
if S['cargo']:
    rbox('bulkhead', (1.36, S['roof'] - 0.42, 0.03), (0, (S['roof'] + 0.22) / 2, -0.76), 'Interior', 0.01)
else:
    b = S['bench']
    rbox('bench', (0.95, 0.20, 0.46), (0, 0.42, -1.05 + b), 'Seat', 0.06, (-0.08, 0, 0), 4)
    rbox('bench-back', (1.26, 0.42, 0.13), (0, 0.80, -1.40 + b), 'Seat', 0.05, (-0.25, 0, 0), 4)
    for x in (-0.38, 0.38):
        rbox('bench-rest', (0.24, 0.12, 0.07), (x, 1.05, -1.47 + b), 'Seat', 0.03, (-0.2, 0, 0), 4)
    if not b:
        rbox('shelf', (1.30, 0.02, 0.32), (0, 0.925, -1.66), 'Interior', 0.006)
# Paneles de puerta, con su apoyabrazos y su tirador.
for s in (-1, 1):
    for z0, z1 in ((-0.24, 0.62),) if S['cargo'] else ((-0.24, 0.62), (-0.80, -0.36)):
        mid, long = (z0 + z1) / 2, z1 - z0
        rbox('card', (0.025, 0.26, long), (s * 0.693, 0.70, mid), 'Seat', 0.012)
        rbox('rest', (0.06, 0.05, long * 0.62), (s * 0.67, 0.60, mid - 0.04), 'Interior', 0.02)
        rbox('pull', (0.02, 0.025, 0.09), (s * 0.675, 0.77, z1 - 0.12), 'Chrome', 0.008)
rbox('mirror-in', (0.20, 0.055, 0.025), (0, 1.315, lerp(*S['front'], (1.315 - BELT) / (ROOF - 0.055 - BELT)) - 0.06), 'Trim', 0.015)
# El volante va a la izquierda del sentido de la marcha (+X en Three.js).
AXIS = Vector((0, 0.42, -0.91))
RIGHT = Vector((1, 0, 0))
UPWARD = AXIS.cross(RIGHT) * -1 if AXIS.cross(RIGHT).y < 0 else AXIS.cross(RIGHT)
HUB = Vector((0.34, 0.905, 0.31))
wheel_path = [tuple(HUB + (RIGHT * math.cos(i / 24 * math.tau) + UPWARD * math.sin(i / 24 * math.tau)) * 0.175) for i in range(24)]
steering = [tube('steering', wheel_path, 0.014, 'Trim', True, 8)]
for a in (0.1, math.pi - 0.1, -math.pi / 2):
    steering.append(tube('spoke', [tuple(HUB), tuple(HUB + (RIGHT * math.cos(a) + UPWARD * math.sin(a)) * 0.17)], 0.012, 'Trim'))
steering.append(rbox('hub', (0.10, 0.075, 0.05), tuple(HUB), 'Trim', 0.02, (-0.43, 0, 0), 3))
tube('column', [tuple(HUB), tuple(HUB - AXIS * -0.26)], 0.024, 'Interior')
bpy.ops.object.select_all(action='DESELECT')
for o in steering:
    o.select_set(True)
bpy.context.view_layer.objects.active = steering[0]
bpy.ops.object.join()
steering = steering[0]
steering.name = 'Steering'
# El origen, en el centro del aro y con su eje, para poder girarlo.
turn = (bl(HUB + AXIS) - bl(HUB)).to_track_quat('Z', 'Y')
steering.data.transform((Matrix.Translation(bl(HUB)) @ turn.to_matrix().to_4x4()).inverted())
steering.matrix_world = Matrix.Translation(bl(HUB)) @ turn.to_matrix().to_4x4()
SEPARATE.append(steering)

# ------------------------------------------------------- frontal y trasera
def bumper(sign, y, height):
    path = []
    for i in range(33):
        a = (i / 32 * 2 - 1) * math.pi / 2
        x = math.copysign(abs(math.sin(a)) ** 0.5 * 0.75, a)
        z = 1.62 + 0.385 * max(0, math.cos(a)) ** 0.42
        path.append((x, z * sign + (REAR if sign < 0 else 0)))
    prof = [(0.0, -0.5), (0.038, -0.46), (0.052, -0.2), (0.052, 0.2), (0.035, 0.46), (0.0, 0.5)]
    v, f = [], []
    for i, (x, z) in enumerate(path):
        x0, z0 = path[max(0, i - 1)]
        x1, z1 = path[min(32, i + 1)]
        t = Vector((x1 - x0, 0, z1 - z0)).normalized()
        out = Vector((t.z, 0, -t.x))
        if out.dot(Vector((x, 0, z))) < 0:
            out = -out
        for o, h in prof:
            v.append((x + out.x * o, y + h * height, z + out.z * o))
    for i in range(32):
        for k in range(5):
            f.append((i * 6 + k, i * 6 + k + 1, i * 6 + 7 + k, i * 6 + 6 + k))
        f.append((i * 6 + 5, i * 6, i * 6 + 6, i * 6 + 11))
    f += [tuple(range(6)), tuple(range(32 * 6, 33 * 6))]
    make('bumper', v, f, S['bumper'], 35)


bumper(1, 0.425, 0.19)
bumper(-1, 0.44, 0.19)
FACE_Y = 0.67 if S['rough'] else 0.60
if S['rough']:
    # Parrilla vertical, defensa y faros redondos.
    rbox('grille', (0.56, 0.17, 0.03), (0, FACE_Y, 1.985), 'Gap', 0.02)
    for i in range(7):
        rbox('slat', (0.022, 0.15, 0.03), (-0.225 + i * 0.075, FACE_Y, 1.997), 'Paint', 0.006, seg=1)
    tube('guard', [(-0.36, 0.40, 2.07), (-0.36, 0.76, 2.06), (-0.30, 0.82, 2.06), (0.30, 0.82, 2.06), (0.36, 0.76, 2.06), (0.36, 0.40, 2.07)], 0.02, 'Trim', sides=8)
elif KIND == 'sedan':
    rbox('grille', (0.50, 0.12, 0.03), (0, FACE_Y, 1.985), 'Gap', 0.03)
    tube('frame', [(-0.25, 0.54, 2.0), (-0.27, 0.60, 2.0), (-0.25, 0.66, 2.0), (0.25, 0.66, 2.0), (0.27, 0.60, 2.0), (0.25, 0.54, 2.0)], 0.009, 'Chrome', True)
    for i in range(4):
        rbox('slat', (0.48, 0.007, 0.03), (0, 0.567 + i * 0.022, 1.995), 'Chrome', 0.002, seg=1)
    rbox('badge', (0.075, 0.05, 0.02), (0, 0.60, 2.012), 'Chrome', 0.02)
else:
    rbox('grille', (0.66, 0.085, 0.03), (0, 0.60, 1.985), 'Gap', 0.02)
    for i in range(3):
        rbox('slat', (0.62, 0.008, 0.03), (0, 0.575 + i * 0.024, 1.995), 'Trim', 0.003, seg=1)
    rbox('badge', (0.075, 0.05, 0.02), (0, 0.60, 2.008), 'Chrome', 0.02)
rbox('intake', (0.9, 0.05, 0.03), (0, 0.325, 1.955), 'Gap', 0.015)
for s in (-1, 1):
    lw, lh, lr = {'sedan': (0.32, 0.085, 0.035), 'van': (0.25, 0.165, 0.05), 'offroad': (0.175, 0.175, 0.086)}.get(KIND, (0.27, 0.12, 0.04))
    rbox('lamp-bed', (lw + 0.04, lh + 0.035, 0.10), (s * 0.49, FACE_Y + 0.01, 1.952), 'Trim', lr + 0.01, (0, s * 0.10, 0), 4)
    lamp = rbox('lamp', (lw, lh, 0.10), (s * 0.49, FACE_Y + 0.012, 1.963), 'Headlight', min(lr, 0.049), (0, s * 0.10, 0), 4)
    rbox('indicator', (0.05, min(0.11, lh), 0.12), (s * 0.672, FACE_Y + 0.01, 1.90), 'Indicator', 0.02, (0, s * 0.55, 0), 4)
    tall = 0.42 if S['cargo'] else 0.235
    tail = rbox('tail', (0.13, tall, 0.12), (s * 0.645, 0.70, -1.925 + REAR), 'TailLight', 0.03, (0, -s * 0.35, 0), 4)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
    rbox('tail-ind', (0.115, 0.055, 0.125), (s * 0.647, 0.70, -1.929 + REAR), 'Indicator', 0.012, (0, -s * 0.35, 0), 3)
    rbox('fog', (0.13, 0.05, 0.03), (s * 0.5, 0.425, 2.025), 'Headlight', 0.018, (0, s * 0.12, 0))
rbox('plate-f', (0.46, 0.10, 0.012), (0, 0.425, 2.052), 'Plate', 0.004)
rbox('plate-r', (0.46, 0.10, 0.012), (0, 0.63, -2.0 + REAR), 'Plate', 0.004)
for z, y in ((2.0595, 0.425), (-2.0075 + REAR, 0.63)):
    rbox('plate-eu', (0.04, 0.094, 0.004), (0.205 if z > 0 else -0.205, y, z), 'Indicator', 0.001).data.materials[0] = material('PlateBlue', (0.02, 0.06, 0.35), 0.5)
    # Matrícula inventada, en barras: no imita ninguna real.
    for i, w in enumerate((0.03, 0.022, 0.03, 0.026, 0, 0.028, 0.024, 0.03)):
        if w:
            rbox('char', (w, 0.058, 0.004), (-0.145 + i * 0.044, y, z), 'Gap', 0.001, seg=1)
rbox('hatch-handle', (0.32, 0.03, 0.03), (0, 0.765, -1.995 + REAR), 'Trim', 0.012)
if S['cargo']:
    # Portones traseros.
    tube('seam', [(0, 0.45, -2.0 + REAR), (0, 0.88, -1.965 + REAR), (0, 0.95, S['back'][0] - 0.004), (0, S['roof'] - 0.10, S['back'][1] - 0.004)], 0.006, 'Gap', sides=4)
if S['rough']:
    # Rueda de repuesto, baca y aletines.
    spare = [(0.21, 0.0), (0.33, 0.0), (0.36, 0.05), (0.36, 0.15), (0.33, 0.20), (0.21, 0.20), (0.20, 0.15), (0.0005, 0.14)]
    v = [(math.cos(i / 24 * math.tau) * r, 0.80 + math.sin(i / 24 * math.tau) * r, -1.99 - x) for r, x in spare for i in range(24)]
    f = [(j * 24 + i, j * 24 + (i + 1) % 24, (j + 1) * 24 + (i + 1) % 24, (j + 1) * 24 + i) for j in range(len(spare) - 1) for i in range(24)]
    make('spare', v, f, 'Trim', 40)
    for x in (-0.52, 0.52):
        tube('rack', [(x, ROOF + 0.02, 0.34), (x, ROOF + 0.075, 0.28), (x, ROOF + 0.075, -1.62), (x, ROOF + 0.02, -1.68)], 0.014, 'Trim')
    for z in (0.10, -0.45, -1.0, -1.5):
        tube('rack-bar', [(-0.52, ROOF + 0.075, z), (0.52, ROOF + 0.075, z)], 0.011, 'Trim')
if S['beacons']:
    # Puente de luces azules, con altavoz en medio, y mampara de detenidos.
    top = ROOF + 0.012
    rbox('bar', (1.12, 0.035, 0.25), (0, top + 0.03, -0.30), 'Trim', 0.015)
    for s in (-1, 1):
        rbox('foot', (0.05, 0.05, 0.16), (s * 0.44, top + 0.005, -0.30), 'Trim', 0.012)
        rbox('beacon', (0.40, 0.075, 0.23), (s * 0.355, top + 0.083, -0.30), 'BeaconL' if s > 0 else 'BeaconR', 0.035, seg=3)
        rbox('strobe', (0.09, 0.022, 0.02), (s * 0.20, FACE_Y, 2.004), 'BeaconL' if s > 0 else 'BeaconR', 0.006, seg=1)
    rbox('speaker', (0.27, 0.07, 0.19), (0, top + 0.078, -0.30), 'Trim', 0.02)
    rbox('lens', (0.20, 0.03, 0.01), (0, top + 0.078, -0.203), 'Headlight', 0.004)
    rbox('screen-bar', (1.18, 0.03, 0.03), (0, 1.02, -0.62), 'Trim', 0.01)
    rbox('screen-top', (1.10, 0.03, 0.03), (0, 1.36, -0.66), 'Trim', 0.01)
    for x in (-0.52, -0.26, 0, 0.26, 0.52):
        tube('screen-post', [(x, 0.70, -0.60), (x, 1.36, -0.66)], 0.008, 'Trim', sides=4)
tube('exhaust', [(-0.42, 0.27, -1.7 + REAR), (-0.42, 0.265, -2.02 + REAR)], 0.026, 'Chrome', sides=12)
# Limpiaparabrisas, capó y portón.
for x in (-0.12, 0.42):
    a, b = Vector((x, 0.925, 0.985 - 0.02)), Vector((x - 0.46, 1.03, 0.862))
    tube('wiper', [tuple(a), tuple(b)], 0.007, 'Trim')
hood = []
for i in range(21):
    t = i / 20 * 2 - 1
    x = t * 0.66
    z = 1.80 - 0.10 * abs(t) ** 3
    hood.append((x, z))
def top_y(x, z):
    pts = section(z)
    for (x0, y0), (x1, y1) in reversed(list(zip(pts, pts[1:]))):
        if min(x0, x1) <= abs(x) <= max(x0, x1) and abs(x1 - x0) > 1e-6:
            return lerp(y0, y1, (abs(x) - x0) / (x1 - x0))
    return curve(TOP, z)
tube('hood-front', [(x, top_y(x, z) + 0.0005, z) for x, z in hood], 0.0045, 'Gap', sides=4)
for s in (-1, 1):
    tube('hood-side', [(s * lerp(0.66, 0.735, i / 12), top_y(lerp(0.66, 0.735, i / 12), lerp(1.70, 0.92, i / 12)) + 0.0005, lerp(1.70, 0.92, i / 12)) for i in range(13)], 0.0045, 'Gap', sides=4)
tube('antenna', [(-0.42, ROOF + 0.015, 0.02), (-0.42, ROOF + 0.195, -0.22)], 0.005, 'Trim', sides=4)
if KIND == 'sedan':
    tube('trunk', [(x, top_y(x, -1.62) + 0.0005, -1.62 + 0.05 * (x / 0.66) ** 2) for x in [-0.66 + i * 0.11 for i in range(13)]], 0.0045, 'Gap', sides=4)

# Todo lo fijo, en una sola malla por material.
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    o.select_set(o not in SEPARATE)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = 'CarBody'


# ------------------------------------------------------------------- ruedas
def lathe(name, profile, mat, seg=28, angle=35):
    v, f = [], []
    for r, x in profile:
        r, x = r * RADIUS / 0.31, x * S['tyre']
        for i in range(seg):
            a = i / seg * math.tau
            v.append((x, math.sin(a) * r, math.cos(a) * r))
    for j in range(len(profile) - 1):
        for i in range(seg):
            f.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    return make(name, v, f, mat, angle)


for label, wx, wz in (('FL', 1, 1), ('FR', -1, 1), ('RL', 1, -1), ('RR', -1, -1)):
    parts = [
        lathe('tyre', [(0.205, -0.085), (0.25, -0.098), (0.29, -0.092), (0.306, -0.07), (0.31, -0.03), (0.303, -0.027), (0.303, -0.021),
                       (0.31, -0.018), (0.31, 0.018), (0.303, 0.021), (0.303, 0.027), (0.31, 0.03), (0.306, 0.07), (0.29, 0.092),
                       (0.25, 0.098), (0.205, 0.085), (0.205, -0.085)], 'Tyre'),
        lathe('rim', [(0.212, 0.088), (0.205, 0.092), (0.195, 0.078), (0.185, 0.05), (0.0005, 0.045)], 'Gap'),
        lathe('lip', [(0.214, 0.084), (0.208, 0.096), (0.198, 0.09), (0.188, 0.066)], 'Rim'),
        lathe('hub', [(0.066, 0.05), (0.062, 0.084), (0.05, 0.092), (0.0005, 0.094)], 'Rim'),
        lathe('inner', [(0.2, -0.08), (0.0005, -0.075)], 'Gap'),
    ]
    if not S['spokes']:
        # Llanta de chapa.
        parts.append(lathe('disc', [(0.19, 0.06), (0.15, 0.078), (0.09, 0.066), (0.064, 0.07)], 'Rim'))
    for i in range(S['spokes']):
        a = i / S['spokes'] * math.tau
        k = RADIUS / 0.31
        spoke = rbox('spoke', (0.024, 0.155 * k, 0.052 if S['spokes'] < 8 else 0.026), (0.074 * S['tyre'], 0.125 * k, 0), 'Rim', 0.01, seg=1)
        for v in spoke.data.vertices:
            y, z = v.co.z, v.co.y
            v.co.z, v.co.y = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
        parts.append(spoke)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    wheel = parts[0]
    wheel.name = f'Wheel{label}'
    if wx < 0:
        for v in wheel.data.vertices:
            v.co.x *= -1
        wheel.data.flip_normals()
    wheel.location = bl((wx * WHEEL_X, RADIUS, wz * WHEEL_Z))

# Más alto sobre las ruedas, si toca.
if LIFT:
    for o in bpy.context.scene.objects:
        if o is steering or o.name == 'Steering':
            o.location.z += LIFT
        elif not o.name.startswith('Wheel'):
            o.data.transform(Matrix.Translation((0, 0, LIFT)))

# Polvo en los bajos y desgaste suave, en color por vértice.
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
for m_ in bpy.data.materials:
    pass

bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_apply=True, export_vertex_color='ACTIVE',
                          export_yup=True, export_texcoords=False)
print('triangles', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects for p in o.data.polygons))


if PREVIEW:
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
        cam.location = bl(p)
        cam.rotation_euler = (bl((0, 0.65, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = PREVIEW.replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
