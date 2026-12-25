"""Motos del juego. Diseño propio, sin marca.

  blender -b -P tools/create_bike.py -- scooter|naked|racer|trail|cruiser|retro|cafe|tourer [vista_previa.png]

Mismos ejes y materiales que tools/create_car.py. El `.glb` lleva el cuerpo
(`BikeBody`), lo que gira con el manillar (`Steering`, con el origen en el eje
delantero y el suyo propio inclinado), la pata de cabra (`Stand`) y las dos
ruedas. Dónde van manos, pies y asiento está en src/game/carModels.ts.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from modelado import MAT, bl, dust, lerp, make, material, rbox, save, tube  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
KIND = ARGS[0] if ARGS else 'naked'
PREVIEW = ARGS[1] if len(ARGS) > 1 else None
MAT['Engine'] = material('Engine', (0.17, 0.17, 0.175), 0.45, 0.7)

# Batalla, radio de cada rueda, anchura del neumático, lanzamiento de la horquilla, radios y altura de las tijas.
SPECS = {
    'scooter': {'base': 1.32, 'front': 0.235, 'rear': 0.235, 'tyre': 0.075, 'rake': 0.44, 'spokes': 5, 'head': 0.95},
    'naked': {'base': 1.40, 'front': 0.30, 'rear': 0.30, 'tyre': 0.085, 'rake': 0.42, 'spokes': 5, 'head': 0.98},
    'racer': {'base': 1.38, 'front': 0.30, 'rear': 0.30, 'tyre': 0.09, 'rake': 0.40, 'spokes': 7, 'head': 0.92},
    'trail': {'base': 1.50, 'front': 0.345, 'rear': 0.325, 'tyre': 0.075, 'rake': 0.46, 'spokes': 20, 'head': 1.08},
    'cruiser': {'base': 1.64, 'front': 0.32, 'rear': 0.31, 'tyre': 0.095, 'rake': 0.60, 'spokes': 20, 'head': 0.96},
    # Escúter clásico de chapa, con las aletas redondas.
    'retro': {'form': 'scooter', 'base': 1.26, 'front': 0.225, 'rear': 0.225, 'tyre': 0.08, 'rake': 0.46, 'spokes': 0, 'head': 0.96},
    # Clásica de carreras: semimanillares, colín y asiento de cuero.
    'cafe': {'form': 'naked', 'base': 1.42, 'front': 0.315, 'rear': 0.315, 'tyre': 0.078, 'rake': 0.44, 'spokes': 20, 'head': 0.96},
    # Gran turismo de lujo: carenado, maletas y sillón para dos.
    'tourer': {'form': 'cruiser', 'base': 1.68, 'front': 0.32, 'rear': 0.31, 'tyre': 0.10, 'rake': 0.52, 'spokes': 9, 'head': 0.98},
}
S = SPECS[KIND]
FORM = S.get('form', KIND)
MAT['Leather'] = material('Leather', (0.16, 0.065, 0.028), 0.6)
HIDE = {'cafe': 'Leather', 'tourer': 'Leather', 'retro': 'Leather'}.get(KIND, 'Trim')
B, RF, RR, RAKE = S['base'] / 2, S['front'], S['rear'], S['rake']
UP = Vector((0, math.cos(RAKE), -math.sin(RAKE)))
AXLE = Vector((0, RF, B))


def loft(name, rings, mat, sides=20, power=2.4, tilt=0.0):
    """Volumen por secciones (z, y, media anchura, media altura); `tilt` tumba cada sección hacia atrás."""
    v, f = [], []
    for z, y, w, h in rings:
        for i in range(sides):
            a = i / sides * math.tau
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / power), c) * w
            u = math.copysign(abs(s) ** (2 / power), s) * h
            v.append((x, y + u * math.cos(tilt), z - u * math.sin(tilt)))
    for r in range(len(rings) - 1):
        for i in range(sides):
            f.append((r * sides + i, r * sides + (i + 1) % sides, (r + 1) * sides + (i + 1) % sides, (r + 1) * sides + i))
    f += [tuple(range(sides)), tuple(range((len(rings) - 1) * sides, len(rings) * sides))]
    return make(name, v, f, mat, 55)


def smooth(rings, n=4):
    """Intercala secciones siguiendo una curva de Catmull-Rom."""
    out = []
    for i in range(len(rings) - 1):
        p = [rings[max(0, i - 1)], rings[i], rings[i + 1], rings[min(len(rings) - 1, i + 2)]]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*p)))
    return out + [rings[-1]]


def fender(name, centre, r, a0, a1, half, mat, drop=0.03):
    """Guardabarros: arco alrededor de una rueda, de `a0` a `a1` (0 delante, 90 arriba)."""
    prof = [(-1, -drop), (-0.8, -drop * 0.3), (0, 0), (0.8, -drop * 0.3), (1, -drop)]
    v, f = [], []
    n = 18
    for shell in (0, -0.008):
        for i in range(n + 1):
            a = math.radians(lerp(a0, a1, i / n))
            for x, d in prof:
                k = r + d + shell
                v.append((x * half, centre[1] + math.sin(a) * k, centre[2] + math.cos(a) * k))
    m = 5 * (n + 1)
    for s in (0, m):
        for i in range(n):
            for k in range(4):
                q = (s + i * 5 + k, s + i * 5 + k + 1, s + i * 5 + 6 + k, s + i * 5 + 5 + k)
                f.append(q)
    for i in range(n):
        f += [(i * 5, i * 5 + 5, m + i * 5 + 5, m + i * 5), (i * 5 + 4, i * 5 + 9, m + i * 5 + 9, m + i * 5 + 4)]
    for i in (0, n):
        f += [(i * 5 + k, i * 5 + k + 1, m + i * 5 + k + 1, m + i * 5 + k) for k in range(4)]
    return make(name, v, f, mat, 45)


def disc(name, at, r, depth, mat, sides=24, facing='x'):
    """Cilindro corto mirando a un lado o al frente."""
    v = []
    for d, k in ((-0.5, 0.92), (-0.36, 1.0), (0.36, 1.0), (0.5, 0.92)):
        for i in range(sides):
            c, s = math.cos(i / sides * math.tau) * r * k, math.sin(i / sides * math.tau) * r * k
            v.append((at[0] + d * depth, at[1] + s, at[2] + c) if facing == 'x' else (at[0] + c, at[1] + s, at[2] + d * depth))
    f = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i) for j in range(3) for i in range(sides)]
    f += [tuple(range(sides)), tuple(range(3 * sides, 4 * sides))]
    return make(name, v, f, mat, 40)


def along(k, x=0.0, ahead=0.0):
    """Punto de la horquilla a `k` metros del eje; `ahead` lo adelanta en perpendicular."""
    p = AXLE + UP * k + Vector((0, math.sin(RAKE), math.cos(RAKE))) * ahead
    return (x, p.y, p.z)


def join(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    parts[0].name = name
    return parts[0]


def fresh(before):
    return [o for o in bpy.context.scene.objects if o not in before]


HEAD = (S['head'] - RF) / math.cos(RAKE)


def lamp_round(at, r, back='Trim'):
    disc('lamp-pot', (at[0], at[1], at[2] - 0.05), r * 1.06, 0.11, back, facing='z')
    disc('lamp-ring', (at[0], at[1], at[2] + 0.006), r * 1.05, 0.02, 'Chrome', facing='z')
    disc('lamp', (at[0], at[1], at[2] + 0.016), r * 0.93, 0.026, 'Headlight', facing='z')


def mirror(x, y, z, mat='Trim', out=0.10):
    s = 1 if x > 0 else -1
    tube('stem', [(x, y, z), (x + s * out * 0.5, y + 0.09, z + 0.01), (x + s * out, y + 0.14, z - 0.01)], 0.006, 'Trim')
    rbox('mirror', (0.12, 0.07, 0.025), (x + s * (out + 0.02), y + 0.16, z - 0.01), mat, 0.012, (0, s * 0.12, 0), 3)
    rbox('mirror-glass', (0.10, 0.052, 0.006), (x + s * (out + 0.02), y + 0.16, z - 0.026), 'Chrome', 0.003, (0, s * 0.12, 0))


def bars(path, grip=0.12):
    """Manillar simétrico: `path` va del centro a la punta izquierda."""
    whole = [(-x, y, z) for x, y, z in reversed(path)] + path[(1 if path[0][0] == 0 else 0):]
    tube('bar', whole, 0.011, 'Chrome' if FORM == 'cruiser' else 'Trim', sides=8)
    for s in (-1, 1):
        a, b = Vector(path[-2]), Vector(path[-1])
        d = (b - a).normalized()
        q = b - d * grip
        tube('grip', [(s * p.x, p.y, p.z) for p in (q, b + d * 0.006)], 0.017, 'Trim', sides=10)
        rbox('switch', (0.045, 0.035, 0.035), (s * (q.x - 0.03), q.y, q.z), 'Trim', 0.008)
        tube('lever', [(s * (q.x - 0.02), q.y - 0.008, q.z + 0.035), (s * (q.x + 0.05), q.y - 0.012, q.z + 0.055), (s * (b.x - 0.005), b.y - 0.012, b.z + 0.045)], 0.005, 'Chrome')


def fork(half, top, r=0.02, low='Engine'):
    for s in (-1, 1):
        tube('fork-low', [along(-0.02, s * half, 0.02), along(top * 0.52, s * half, 0.02)], r * 1.35, low, sides=12)
        tube('fork', [along(top * 0.5, s * half, 0.02), along(top, s * half, 0.02)], r, 'Chrome', sides=10)
        disc('caliper', (s * (half - 0.015), RF + 0.07, B - 0.10), 0.032, 0.035, 'Trim', 12)
    for k in (top * 0.72, top - 0.03):
        p = along(k, 0, 0.02)
        rbox('yoke', (half * 2 + 0.07, 0.03, 0.07), p, 'Trim', 0.012, (-RAKE, 0, 0))
    tube('axle', [along(0, -half, 0), along(0, half, 0)], 0.012, 'Chrome')


def winker(x, y, z, sign=1):
    tube('winker-arm', [(x * 0.55, y, z - 0.01 * sign), (x, y, z)], 0.006, 'Trim')
    disc('winker', (x, y, z + 0.012 * sign), 0.022, 0.035, 'Indicator', 12, 'z')


def tail(y, z, w=0.12, plate=True):
    rbox('tail', (w, 0.045, 0.035), (0, y, z), 'TailLight', 0.014, (0, 0, 0), 3)
    for s in (-1, 1):
        winker(s * 0.13, y - 0.05, z + 0.02, -1)
    if not plate:
        return
    tube('plate-arm', [(0, y - 0.02, z + 0.04), (0, y - 0.16, z - 0.015)], 0.012, 'Trim')
    rbox('plate', (0.19, 0.15, 0.008), (0, y - 0.20, z - 0.03), 'Plate', 0.004, (0.25, 0, 0))
    for row, dy in ((3, 0.035), (4, -0.025)):
        for i in range(row):
            rbox('char', (0.024, 0.042, 0.004), ((i - (row - 1) / 2) * 0.042, y - 0.20 + dy, z - 0.036 - dy * 0.25), 'Gap', 0.001, (0.25, 0, 0), 1)


def engine(y=0.42, z=0.02, tilt=0.35, twin=False, scale=1.0):
    rbox('crank', (0.32 * scale, 0.22, 0.38), (0, y, z - 0.04), 'Engine', 0.05, (0, 0, 0), 4)
    for s in (-1, 1):
        disc('cover', (s * 0.17 * scale, y, z + 0.04), 0.085, 0.045, 'Engine')
        disc('cover', (s * 0.165 * scale, y + 0.01, z - 0.14), 0.065, 0.04, 'Chrome' if FORM == 'cruiser' else 'Engine')
    for t in ((tilt, -tilt) if twin else (tilt,)):
        for i in range(8):
            d = 0.10 + i * 0.026
            w = 0.24 if twin else 0.30 * scale
            rbox('fin', (w, 0.012, 0.19), (0, y + math.cos(t) * d, z + math.sin(t) * d), 'Engine', 0.004, (t, 0, 0), 1)
        rbox('barrel', (0.20, 0.24, 0.14), (0, y + math.cos(t) * 0.19, z + math.sin(t) * 0.19), 'Engine', 0.02, (t, 0, 0))
        rbox('cap', (0.26, 0.055, 0.17), (0, y + math.cos(t) * 0.325, z + math.sin(t) * 0.325), 'Chrome' if twin else 'Engine', 0.02, (t, 0, 0), 3)


def swingarm(y=0.40, z=-0.20):
    for s in (-1, 1):
        tube('arm', [(s * 0.10, y, z), (s * 0.115, lerp(y, RR, 0.6) + 0.02, lerp(z, -B, 0.6)), (s * 0.11, RR, -B)], 0.024, 'Engine', sides=8)
    tube('rear-axle', [(-0.12, RR, -B), (0.12, RR, -B)], 0.013, 'Chrome')
    # Cadena.
    for dy in (-0.045, 0.045):
        tube('chain', [(0.09, y + dy * 0.7, z - 0.02), (0.09, RR + dy * 1.5, -B)], 0.007, 'Gap', sides=4)
    disc('sprocket', (0.09, RR, -B), 0.075, 0.012, 'Engine')


def pipe(path, r, muffler, mr, mat='Chrome'):
    tube('pipe', path, r, 'Chrome', sides=10)
    a, b = Vector(muffler[0]), Vector(muffler[1])
    tube('muffler', [tuple(a), tuple(lerp(a, b, 0.1)), tuple(lerp(a, b, 0.92)), tuple(b)], mr, mat, sides=14)
    tube('tip', [tuple(lerp(a, b, 0.95)), tuple(b + (b - a).normalized() * 0.015)], mr * 0.6, 'Gap', sides=10)


def pegs(y, z, x=0.27):
    for s in (-1, 1):
        tube('peg', [(s * 0.12, y, z), (s * x, y, z)], 0.012, 'Trim', sides=8)
        tube('pedal', [(s * 0.16, y, z), (s * 0.17, y - 0.01, z + 0.09), (s * 0.21, y - 0.005, z + 0.13)], 0.007, 'Chrome')


# -------------------------------------------------------- lo que gira
start = set(bpy.context.scene.objects)
if FORM == 'scooter':
    for s in (-1, 1):
        tube('fork', [along(0, s * 0.065, 0), along(0.16, s * 0.065, 0.0), along(0.20, s * 0.03, 0)], 0.02, 'Engine', sides=10)
    tube('column', [along(0.18), along(HEAD)], 0.026, 'Trim', sides=10)
    fender('mud', AXLE, RF + 0.028, 25, 165, 0.062, 'Paint', 0.045)
    p = along(HEAD)
    loft('cowl', smooth([(p[2] - 0.05, p[1] + 0.02, 0.09, 0.03), (p[2], p[1] + 0.03, 0.15, 0.055), (p[2] + 0.07, p[1] + 0.02, 0.13, 0.06), (p[2] + 0.12, p[1], 0.07, 0.035)]), 'Paint')
    if KIND == 'retro':
        lamp_round((0, p[1] + 0.03, p[2] + 0.12), 0.075, 'Paint')
    else:
        rbox('lamp', (0.16, 0.075, 0.05), (0, p[1] + 0.012, p[2] + 0.11), 'Headlight', 0.03, (0.25, 0, 0), 4)
    rbox('dash', (0.14, 0.012, 0.06), (0, p[1] + 0.075, p[2] - 0.01), 'Dial', 0.005, (0.3, 0, 0))
    bars([(0, p[1] + 0.02, p[2]), (0.16, p[1] + 0.03, p[2] - 0.01), (0.33, p[1] + 0.04, p[2] - 0.11)])
    for s in (-1, 1):
        mirror(s * 0.17, p[1] + 0.05, p[2], out=0.08)
else:
    half = {'cruiser': 0.105}.get(FORM, 0.095)
    fork(half, HEAD, 0.019, 'Chrome' if FORM == 'cruiser' else 'Engine')
    p = along(HEAD, 0, 0.02)
    if FORM == 'trail':
        # Aleta alta, a palmo y medio de la rueda.
        loft('beak', smooth([(B - 0.24, 0.80, 0.10, 0.014), (B, 0.835, 0.085, 0.016), (B + 0.20, 0.80, 0.055, 0.012), (B + 0.30, 0.765, 0.02, 0.006)]), 'Paint')
        fender('mud', AXLE, RF + 0.02, 50, 140, 0.055, 'Trim', 0.02)
    else:
        a0, a1 = (-10, 190) if FORM == 'cruiser' else (45, 165)
        fender('mud', AXLE, RF + 0.02, a0, a1, 0.072 if FORM == 'cruiser' else 0.06, 'Paint', 0.04)
    for s in (-1, 1):
        tube('mud-stay', [(s * 0.06, RF + RF * 0.75, B - 0.12), along(0.13, s * half, 0.02)], 0.007, 'Trim')
    if FORM == 'naked':
        lamp_round((0, 0.86, B - 0.10), 0.088)
        rbox('clocks', (0.17, 0.07, 0.03), (0, p[1] + 0.055, p[2] + 0.06), 'Trim', 0.015, (-0.7, 0, 0), 3)
        rbox('dial', (0.14, 0.045, 0.006), (0, p[1] + 0.063, p[2] + 0.043), 'Dial', 0.003, (-0.7, 0, 0))
        if KIND == 'cafe':
            bars([(0.09, p[1] - 0.02, p[2] + 0.01), (0.20, p[1] - 0.025, p[2] - 0.01), (0.34, p[1] - 0.035, p[2] - 0.12)])
        else:
            bars([(0, p[1] + 0.03, p[2]), (0.10, p[1] + 0.035, p[2]), (0.20, p[1] + 0.075, p[2] - 0.01), (0.37, p[1] + 0.07, p[2] - 0.13)])
        for s in (-1, 1):
            if KIND == 'cafe':
                # Espejos en la punta de los puños.
                tube('stem', [(s * 0.34, p[1] - 0.035, p[2] - 0.12), (s * 0.39, p[1] + 0.02, p[2] - 0.10)], 0.006, 'Chrome')
                disc('mirror', (s * 0.40, p[1] + 0.05, p[2] - 0.10), 0.04, 0.02, 'Chrome', 20, 'z')
            else:
                mirror(s * 0.23, p[1] + 0.08, p[2] - 0.01)
            winker(s * 0.15, 0.84, B - 0.12)
    elif FORM == 'racer':
        bars([(0.10, p[1] - 0.05, p[2] + 0.02), (0.20, p[1] - 0.055, p[2] + 0.0), (0.33, p[1] - 0.07, p[2] - 0.13)])
    elif FORM == 'trail':
        bars([(0, p[1] + 0.04, p[2]), (0.10, p[1] + 0.045, p[2]), (0.22, p[1] + 0.11, p[2] - 0.01), (0.41, p[1] + 0.105, p[2] - 0.14)])
        for s in (-1, 1):
            mirror(s * 0.25, p[1] + 0.115, p[2] - 0.02)
            # Cubremanos.
            rbox('guard', (0.17, 0.09, 0.022), (s * 0.34, p[1] + 0.105, p[2] + 0.02), 'Trim', 0.01, (0, s * 0.35, 0), 3)
    else:
        if KIND != 'tourer':
            lamp_round((0, 0.84, B - 0.20), 0.10, 'Chrome')
        bars([(0, p[1] + 0.02, p[2]), (0.09, p[1] + 0.03, p[2]), (0.19, p[1] + 0.20, p[2] - 0.04), (0.29, p[1] + 0.21, p[2] - 0.20), (0.41, p[1] + 0.17, p[2] - 0.41)])
        for s in (-1, 1):
            if KIND == 'tourer':
                continue
            mirror(s * 0.27, p[1] + 0.22, p[2] - 0.13, 'Chrome')
            winker(s * 0.17, 0.80, B - 0.22)
steering = join('Steering', fresh(start))
turn = Matrix.Translation(bl(AXLE)) @ Matrix.Rotation(-RAKE, 4, 'X')
steering.data.transform(turn.inverted())
steering.matrix_world = turn

# ------------------------------------------------------------- cuerpo
start = set(bpy.context.scene.objects)
if FORM == 'scooter':
    loft('back', smooth([(-0.97, 0.63, 0.05, 0.04), (-0.86, 0.62, 0.13, 0.095), (-0.60, 0.585, 0.175, 0.14), (-0.30, 0.52, 0.175, 0.17), (-0.13, 0.46, 0.15, 0.20), (-0.05, 0.44, 0.13, 0.185)]), 'Paint')
    loft('seat', smooth([(-0.82, 0.745, 0.07, 0.03), (-0.72, 0.755, 0.13, 0.045), (-0.52, 0.76, 0.155, 0.05), (-0.36, 0.735, 0.155, 0.045), (-0.16, 0.72, 0.14, 0.045), (-0.05, 0.70, 0.09, 0.03)]), HIDE, power=2.8)
    loft('floor', smooth([(-0.12, 0.265, 0.15, 0.05), (0.10, 0.265, 0.17, 0.035), (0.30, 0.28, 0.17, 0.04), (0.40, 0.33, 0.13, 0.05)]), 'Paint', power=4)
    rbox('mat', (0.29, 0.012, 0.34), (0, 0.305, 0.12), 'Trim', 0.005)
    for x in (-0.10, -0.05, 0, 0.05, 0.10):
        rbox('rib', (0.012, 0.008, 0.31), (x, 0.313, 0.12), 'Gap', 0.003, seg=1)
    # Escudo: secciones tumbadas, de abajo arriba.
    loft('shield', smooth([(0.36, 0.27, 0.14, 0.03), (0.445, 0.42, 0.19, 0.035), (0.46, 0.60, 0.205, 0.04), (0.41, 0.78, 0.185, 0.045), (0.36, 0.90, 0.11, 0.045)]), 'Paint', tilt=math.pi / 2)
    loft('inner', smooth([(0.335, 0.34, 0.13, 0.025), (0.405, 0.48, 0.165, 0.03), (0.40, 0.66, 0.165, 0.035), (0.35, 0.80, 0.14, 0.035)]), 'Trim', tilt=math.pi / 2)
    for s in (-1, 1):
        rbox('winker', (0.075, 0.03, 0.03), (s * 0.13, 0.72, 0.475), 'Indicator', 0.012, (0, s * 0.35, s * 0.25), 3)
        rbox('stripe', (0.004, 0.035, 0.34), (s * 0.176, 0.56, -0.47), 'Chrome', 0.0015, (0.12, 0, 0), 1)
        tube('handle', [(s * 0.13, 0.735, -0.70), (s * 0.15, 0.80, -0.80), (s * 0.11, 0.81, -0.94)], 0.012, 'Trim')
    rbox('nose', (0.05, 0.03, 0.02), (0, 0.80, 0.455), 'Chrome', 0.008)
    # Motor en la rueda, y escape a la derecha.
    loft('drive', smooth([(-0.10, 0.31, 0.05, 0.07), (-0.35, 0.30, 0.06, 0.085), (-0.66, 0.245, 0.05, 0.075), (-0.74, 0.24, 0.03, 0.04)]), 'Engine')
    pipe([(-0.08, 0.24, -0.10), (-0.13, 0.21, -0.25), (-0.15, 0.23, -0.42)], 0.018, ((-0.155, 0.235, -0.42), (-0.16, 0.29, -0.86)), 0.055, 'Trim')
    tube('shock', [(0.10, 0.27, -0.68), (0.11, 0.55, -0.72)], 0.024, 'Chrome', sides=10)
    fender('hugger', (0, RR, -B), RR + 0.03, 60, 190, 0.07, 'Trim', 0.03)
    if KIND == 'retro':
        # Aletas abombadas con su moldura, y portabultos cromado.
        for s in (-1, 1):
            loft('wing', smooth([(-0.96, 0.44, 0.02, 0.04), (-0.84, 0.44, 0.08, 0.14), (-0.62, 0.45, 0.115, 0.18), (-0.40, 0.46, 0.09, 0.15), (-0.24, 0.47, 0.03, 0.06)]), 'Paint').data.transform(Matrix.Translation(bl((s * 0.145, 0, 0))))
            tube('wing-line', [(s * 0.245, 0.52, -0.82), (s * 0.268, 0.545, -0.62), (s * 0.245, 0.53, -0.40)], 0.006, 'Chrome')
            tube('shield-edge', [(s * 0.145, 0.28, 0.375), (s * 0.20, 0.42, 0.45), (s * 0.215, 0.60, 0.465), (s * 0.195, 0.78, 0.415), (s * 0.11, 0.92, 0.36)], 0.009, 'Chrome')
        for y, z0, z1 in ((0.80, -0.80, -1.10),):
            for x in (-0.10, 0, 0.10):
                tube('rack', [(x, y, z0), (x, y, z1)], 0.008, 'Chrome')
            tube('rack-bar', [(-0.13, y, z1), (0.13, y, z1)], 0.009, 'Chrome')
            tube('rack-leg', [(0, y, z1 + 0.04), (0, 0.66, -0.93)], 0.010, 'Chrome')
    else:
        # Cofre.
        rbox('case', (0.38, 0.20, 0.34), (0, 0.93, -0.90), 'Trim', 0.05, (0, 0, 0), 4)
        rbox('case-lid', (0.39, 0.09, 0.35), (0, 1.055, -0.90), 'Paint', 0.04, (0, 0, 0), 4)
        rbox('case-light', (0.16, 0.03, 0.02), (0, 0.98, -1.072), 'TailLight', 0.008)
    tail(0.66, -0.965, 0.16)
elif FORM in ('naked', 'racer'):
    engine(0.42, 0.04, 0.45)
    swingarm()
    for s in (-1, 1):
        tube('frame', [(s * 0.03, 0.88, 0.40), (s * 0.13, 0.74, 0.20), (s * 0.145, 0.60, -0.05), (s * 0.13, 0.42, -0.20)], 0.026, 'Paint' if FORM == 'naked' else 'Engine', sides=8)
        tube('cradle', [(s * 0.03, 0.80, 0.42), (s * 0.10, 0.50, 0.30), (s * 0.11, 0.30, 0.18), (s * 0.11, 0.29, -0.10)], 0.016, 'Trim', sides=8)
        tube('subframe', [(s * 0.13, 0.62, -0.10), (s * 0.10, 0.74, -0.48), (s * 0.06, 0.80, -0.74)], 0.014, 'Trim', sides=8)
    tube('mono', [(0, 0.42, -0.24), (0, 0.70, -0.26)], 0.034, 'Chrome', sides=10)
    rbox('radiator', (0.26, 0.22, 0.03), (0, 0.55, 0.33), 'Gap', 0.008, (0.25, 0, 0))
    loft('tank', smooth([(0.40, 0.84, 0.07, 0.045), (0.30, 0.875, 0.15, 0.095), (0.14, 0.895, 0.175, 0.115), (-0.03, 0.865, 0.15, 0.095), (-0.14, 0.815, 0.10, 0.05)]), 'Paint')
    disc('filler', (0, 1.005, 0.14), 0.035, 0.012, 'Chrome', 16)
    fender('hugger', (0, RR, -B), RR + 0.025, 60, 130, 0.06, 'Trim', 0.02)
    if FORM == 'naked':
        loft('seat', smooth([(-0.10, 0.815, 0.09, 0.035), (-0.22, 0.805, 0.14, 0.045), (-0.42, 0.815, 0.145, 0.045), (-0.60, 0.86, 0.12, 0.045), (-0.80, 0.885, 0.07, 0.03)]), HIDE, power=2.8)
        loft('cowl', smooth([(-0.20, 0.72, 0.13, 0.05), (-0.45, 0.76, 0.12, 0.05), (-0.70, 0.82, 0.09, 0.04), (-0.86, 0.86, 0.05, 0.025)]), 'Paint')
        if KIND == 'cafe':
            loft('hump', smooth([(-0.50, 0.84, 0.10, 0.03), (-0.60, 0.88, 0.125, 0.075), (-0.76, 0.875, 0.10, 0.06), (-0.88, 0.86, 0.05, 0.025)]), 'Paint')
        for s in (-1, 1) if KIND == 'naked' else ():
            loft('scoop', [(x[0], x[1], x[2], x[3]) for x in smooth([(0.36, 0.72, 0.012, 0.03), (0.22, 0.73, 0.02, 0.07), (0.05, 0.70, 0.015, 0.05)])], 'Paint').data.transform(Matrix.Translation(bl((s * 0.155, 0, 0))))
        pipe([(-0.08, 0.62, 0.22), (-0.11, 0.42, 0.33), (-0.12, 0.24, 0.20), (-0.13, 0.24, -0.15), (-0.15, 0.32, -0.34)], 0.022, ((-0.16, 0.34, -0.36), (-0.19, 0.50, -0.78)), 0.05)
        pegs(0.36, -0.20)
        tail(0.84, -0.88)
    else:
        loft('seat', smooth([(-0.10, 0.80, 0.09, 0.03), (-0.24, 0.79, 0.14, 0.04), (-0.40, 0.815, 0.13, 0.04), (-0.47, 0.84, 0.10, 0.03)]), HIDE, power=2.8)
        loft('cowl', smooth([(-0.18, 0.71, 0.13, 0.05), (-0.42, 0.79, 0.13, 0.065), (-0.56, 0.87, 0.115, 0.075), (-0.74, 0.92, 0.08, 0.05), (-0.88, 0.945, 0.04, 0.018)]), 'Paint')
        rbox('pillion', (0.12, 0.03, 0.18), (0, 0.945, -0.60), 'Trim', 0.012, (0.25, 0, 0), 3)
        # Carenado: morro, costados y quilla.
        loft('fairing', smooth([(0.80, 0.76, 0.035, 0.03), (0.74, 0.78, 0.11, 0.08), (0.60, 0.79, 0.175, 0.13), (0.44, 0.77, 0.20, 0.13), (0.34, 0.74, 0.19, 0.10)]), 'Paint')
        for s in (-1, 1):
            side = loft('flank', smooth([(0.56, 0.72, 0.012, 0.06), (0.40, 0.62, 0.022, 0.17), (0.20, 0.52, 0.026, 0.24), (0.02, 0.45, 0.024, 0.20), (-0.16, 0.40, 0.012, 0.10)]), 'Paint')
            side.data.transform(Matrix.Translation(bl((s * 0.185, 0, 0))))
            rbox('vent', (0.012, 0.03, 0.16), (s * 0.212, 0.58, 0.20), 'Gap', 0.005, (0.5, 0, 0), 1)
            rbox('vent', (0.012, 0.03, 0.14), (s * 0.212, 0.52, 0.17), 'Gap', 0.005, (0.5, 0, 0), 1)
            rbox('lamp', (0.105, 0.045, 0.06), (s * 0.08, 0.785, 0.765), 'Headlight', 0.018, (0.2, s * 0.55, s * 0.18), 4)
            mirror(s * 0.17, 0.87, 0.56, 'Paint', 0.10)
            rbox('winker', (0.02, 0.022, 0.06), (s * 0.19, 0.80, 0.54), 'Indicator', 0.008, (0, 0, 0), 2)
        loft('keel', smooth([(0.40, 0.33, 0.08, 0.05), (0.22, 0.26, 0.17, 0.08), (-0.02, 0.24, 0.16, 0.07), (-0.20, 0.25, 0.08, 0.04)]), 'Paint')
        rbox('dash', (0.17, 0.08, 0.02), (0, 0.92, 0.50), 'Dial', 0.008, (-0.7, 0, 0))
        glass = loft('GlassFront', smooth([(0.70, 0.87, 0.05, 0.012), (0.60, 0.935, 0.12, 0.018), (0.50, 0.995, 0.13, 0.016), (0.44, 1.03, 0.09, 0.008)]), 'Glass')
        pipe([(-0.12, 0.24, 0.05), (-0.13, 0.25, -0.15), (-0.15, 0.36, -0.30)], 0.024, ((-0.16, 0.38, -0.32), (-0.20, 0.60, -0.72)), 0.052, 'Engine')
        pegs(0.42, -0.30)
        tail(0.915, -0.87, 0.10)
elif FORM == 'trail':
    engine(0.50, 0.04, 0.35, scale=1.0)
    swingarm(0.47, -0.20)
    for s in (-1, 1):
        tube('frame', [(s * 0.03, 0.99, 0.38), (s * 0.13, 0.84, 0.18), (s * 0.14, 0.66, -0.08), (s * 0.12, 0.47, -0.20)], 0.024, 'Trim', sides=8)
        tube('subframe', [(s * 0.12, 0.70, -0.10), (s * 0.12, 0.84, -0.50), (s * 0.10, 0.90, -0.88)], 0.014, 'Trim', sides=8)
        # Defensas del motor y maletas.
        tube('crash', [(s * 0.10, 0.74, 0.28), (s * 0.24, 0.66, 0.26), (s * 0.25, 0.48, 0.22), (s * 0.12, 0.36, 0.12)], 0.014, 'Chrome', sides=8)
        rbox('case', (0.17, 0.30, 0.40), (s * 0.30, 0.70, -0.72), 'Engine', 0.03, (0, 0, 0), 3)
        rbox('case-lid', (0.18, 0.05, 0.41), (s * 0.30, 0.845, -0.72), 'Trim', 0.02, (0, 0, 0), 3)
        for z in (-0.60, -0.84):
            rbox('latch', (0.012, 0.06, 0.03), (s * 0.392, 0.81, z), 'Chrome', 0.004, seg=1)
        loft('panel', smooth([(0.44, 0.86, 0.012, 0.04), (0.28, 0.86, 0.022, 0.10), (0.08, 0.82, 0.018, 0.08), (-0.04, 0.80, 0.010, 0.04)]), 'Paint').data.transform(Matrix.Translation(bl((s * 0.165, 0, 0))))
        winker(s * 0.20, 0.93, 0.46)
    tube('mono', [(0, 0.50, -0.24), (0, 0.78, -0.27)], 0.034, 'Chrome', sides=10)
    rbox('skid', (0.26, 0.03, 0.42), (0, 0.345, 0.03), 'Chrome', 0.012, (-0.08, 0, 0))
    rbox('skid', (0.24, 0.03, 0.16), (0, 0.40, 0.28), 'Chrome', 0.012, (-0.9, 0, 0))
    loft('tank', smooth([(0.42, 0.93, 0.08, 0.05), (0.30, 0.975, 0.16, 0.11), (0.12, 0.985, 0.18, 0.125), (-0.04, 0.935, 0.14, 0.09), (-0.14, 0.885, 0.10, 0.045)]), 'Paint')
    disc('filler', (0, 1.105, 0.13), 0.035, 0.012, 'Chrome', 16)
    loft('seat', smooth([(-0.10, 0.885, 0.09, 0.035), (-0.24, 0.88, 0.14, 0.05), (-0.46, 0.89, 0.15, 0.05), (-0.58, 0.935, 0.145, 0.05), (-0.84, 0.94, 0.11, 0.04)]), HIDE, power=2.8)
    loft('mask', smooth([(0.66, 0.95, 0.04, 0.03), (0.60, 0.965, 0.12, 0.08), (0.48, 0.98, 0.14, 0.10), (0.38, 0.97, 0.12, 0.06)]), 'Paint')
    rbox('lamp', (0.17, 0.10, 0.07), (0, 0.955, 0.655), 'Headlight', 0.03, (-0.2, 0, 0), 4)
    loft('GlassFront', smooth([(0.56, 1.05, 0.10, 0.010), (0.50, 1.15, 0.13, 0.010), (0.42, 1.27, 0.125, 0.009), (0.37, 1.34, 0.09, 0.006)]), 'Glass')
    rbox('dash', (0.16, 0.08, 0.02), (0, 1.07, 0.42), 'Dial', 0.008, (-0.7, 0, 0))
    for y0, y1, z0, z1, x in ((0.985, 0.985, -0.66, -0.98, 0.11), (0.985, 0.985, -0.66, -0.98, 0.0), (0.985, 0.985, -0.66, -0.98, -0.11)):
        tube('rack', [(x, y0, z0), (x, y1, z1)], 0.010, 'Trim')
    tube('rack-bar', [(-0.13, 0.985, -0.98), (0.13, 0.985, -0.98)], 0.010, 'Trim')
    pipe([(-0.08, 0.68, 0.20), (-0.13, 0.52, 0.31), (-0.15, 0.42, 0.18), (-0.16, 0.48, -0.15), (-0.165, 0.58, -0.30)], 0.021, ((-0.165, 0.60, -0.32), (-0.17, 0.76, -0.50)), 0.045)
    pegs(0.40, -0.16)
    tail(0.90, -0.92)
else:
    engine(0.40, 0.06, 0.42, twin=True)
    swingarm(0.36, -0.28)
    for s in (-1, 1):
        tube('frame', [(s * 0.03, 0.84, 0.40), (s * 0.07, 0.72, 0.10), (s * 0.11, 0.56, -0.36), (s * 0.11, 0.36, -0.42)], 0.022, 'Paint', sides=8)
        tube('cradle', [(s * 0.03, 0.80, 0.43), (s * 0.10, 0.44, 0.44), (s * 0.12, 0.24, 0.32), (s * 0.12, 0.23, -0.22), (s * 0.11, 0.36, -0.42)], 0.019, 'Paint', sides=8)
        tube('shock', [(s * 0.15, 0.34, -0.76), (s * 0.15, 0.62, -0.56)], 0.026, 'Chrome', sides=10)
        tube('strut', [(s * 0.105, 0.60, -0.50), (s * 0.105, 0.70, -0.96)], 0.012, 'Chrome', sides=8)
        if KIND == 'tourer':
            # Maletas rígidas, carenado lateral y estriberas del pasajero.
            loft('case', smooth([(-1.16, 0.52, 0.05, 0.09), (-1.08, 0.51, 0.105, 0.15), (-0.82, 0.50, 0.12, 0.165), (-0.60, 0.50, 0.085, 0.13), (-0.54, 0.50, 0.04, 0.08)]), 'Paint', power=3.4).data.transform(Matrix.Translation(bl((s * 0.24, 0, 0))))
            tube('case-line', [(s * 0.35, 0.56, -1.05), (s * 0.366, 0.56, -0.82), (s * 0.335, 0.56, -0.62)], 0.006, 'Chrome')
            rbox('case-light', (0.02, 0.05, 0.06), (s * 0.30, 0.52, -1.135), 'TailLight', 0.008)
            loft('flank', smooth([(0.62, 0.70, 0.015, 0.08), (0.48, 0.62, 0.035, 0.19), (0.32, 0.54, 0.035, 0.22), (0.18, 0.48, 0.015, 0.12)]), 'Paint').data.transform(Matrix.Translation(bl((s * 0.22, 0, 0))))
            tube('guard', [(s * 0.14, 0.34, 0.40), (s * 0.31, 0.32, 0.38), (s * 0.33, 0.44, 0.40), (s * 0.23, 0.54, 0.42)], 0.014, 'Chrome', sides=8)
            mirror(s * 0.21, 0.96, 0.52, 'Paint', 0.11)
            rbox('winker', (0.06, 0.03, 0.03), (s * 0.20, 0.80, 0.70), 'Indicator', 0.01, (0, s * 0.5, 0), 3)
            rbox('speaker', (0.09, 0.09, 0.015), (s * 0.15, 0.95, 0.40), 'Gap', 0.03, (-0.4, 0, 0), 3)
            continue
        # Alforjas.
        rbox('bag', (0.12, 0.24, 0.36), (s * 0.20, 0.50, -0.86), 'Interior', 0.05, (0, 0, 0), 4)
        rbox('flap', (0.13, 0.13, 0.37), (s * 0.203, 0.575, -0.86), 'Interior', 0.05, (0, 0, 0), 4)
        for z in (-0.77, -0.95):
            rbox('strap', (0.012, 0.16, 0.025), (s * 0.266, 0.52, z), 'Trim', 0.004, seg=1)
            rbox('buckle', (0.008, 0.03, 0.032), (s * 0.275, 0.49, z), 'Chrome', 0.003, seg=1)
    fender('rear', (0, RR, -B), RR + 0.035, 45, 185, 0.095, 'Paint', 0.05)
    loft('tank', smooth([(0.40, 0.81, 0.06, 0.04), (0.28, 0.825, 0.14, 0.09), (0.12, 0.81, 0.17, 0.11), (-0.06, 0.755, 0.12, 0.075), (-0.20, 0.70, 0.05, 0.03)]), 'Paint')
    disc('filler', (0, 0.915, 0.14), 0.035, 0.012, 'Chrome', 16)
    loft('seat', smooth([(-0.12, 0.665, 0.08, 0.03), (-0.28, 0.63, 0.16, 0.05), (-0.46, 0.63, 0.175, 0.05), (-0.58, 0.68, 0.14, 0.05), (-0.62, 0.72, 0.09, 0.03)]), HIDE, power=2.8)
    loft('pillion', smooth([(-0.62, 0.70, 0.08, 0.03), (-0.72, 0.725, 0.12, 0.035), (-0.90, 0.70, 0.10, 0.03)]), HIDE, power=2.8)
    if KIND == 'tourer':
        # Carenado con dos faros, pantalla, cofre y respaldo.
        loft('fairing', smooth([(0.80, 0.80, 0.06, 0.05), (0.74, 0.83, 0.18, 0.12), (0.62, 0.86, 0.25, 0.17), (0.48, 0.88, 0.255, 0.17), (0.42, 0.88, 0.22, 0.13)]), 'Paint')
        for s in (-1, 1):
            rbox('lamp', (0.13, 0.075, 0.06), (s * 0.085, 0.84, 0.765), 'Headlight', 0.025, (0.15, s * 0.35, 0), 4)
        rbox('grille', (0.24, 0.03, 0.02), (0, 0.745, 0.765), 'Chrome', 0.008)
        rbox('dash', (0.30, 0.09, 0.02), (0, 1.0, 0.44), 'Dial', 0.01, (-0.7, 0, 0))
        loft('GlassFront', smooth([(0.66, 1.0, 0.16, 0.012), (0.58, 1.12, 0.21, 0.010), (0.49, 1.27, 0.20, 0.009), (0.43, 1.37, 0.14, 0.006)]), 'Glass')
        loft('trunk', smooth([(-1.24, 0.86, 0.16, 0.08), (-1.16, 0.87, 0.24, 0.135), (-1.0, 0.875, 0.265, 0.15), (-0.86, 0.87, 0.24, 0.13), (-0.82, 0.86, 0.19, 0.09)]), 'Paint', power=3.6)
        for s in (-1, 1):
            tube('trunk-rack', [(s * 0.105, 0.62, -0.62), (s * 0.12, 0.74, -0.86), (s * 0.12, 0.74, -1.14)], 0.014, 'Chrome', sides=8)
            tube('trunk-leg', [(s * 0.12, 0.74, -1.08), (s * 0.13, 0.55, -1.02)], 0.014, 'Chrome', sides=8)
        rbox('trunk-light', (0.30, 0.03, 0.02), (0, 0.86, -1.235), 'TailLight', 0.008)
        rbox('backrest', (0.34, 0.20, 0.07), (0, 0.93, -0.80), HIDE, 0.03, (-0.15, 0, 0), 4)
    if KIND != 'tourer':
        tube('sissy', [(-0.10, 0.66, -0.96), (-0.085, 0.96, -1.02), (0.085, 0.96, -1.02), (0.10, 0.66, -0.96)], 0.011, 'Chrome', sides=8)
    disc('air', (-0.17, 0.60, 0.06), 0.075, 0.07, 'Chrome')
    for dy, z in ((0, 0.22), (0.075, -0.06)):
        pipe([(-0.10, 0.60, z), (-0.16, 0.50, z + 0.04), (-0.17, 0.28 + dy, z - 0.02), (-0.17, 0.25 + dy, z - 0.16)], 0.021, ((-0.172, 0.25 + dy, z - 0.16), (-0.18, 0.27 + dy, -0.98 + dy)), 0.034)
    pegs(0.32, 0.30, 0.30)
    tail(0.60, -B - 0.33, 0.13)

SEPARATE = [o for o in bpy.context.scene.objects if o.name.startswith('Glass')]
join('BikeBody', [o for o in fresh(start) if o not in SEPARATE])

# ------------------------------------------------------- pata de cabra
start = set(bpy.context.scene.objects)
FOOT = {'scooter': (0.10, 0.25, -0.12), 'cruiser': (0.13, 0.26, 0.0), 'trail': (0.12, 0.37, -0.08)}.get(FORM, (0.12, 0.30, -0.10))
# Con la moto inclinada la punta toca el suelo.
reach = FOOT[1] + 0.03
tube('leg', [FOOT, (FOOT[0] + 0.10, 0.05, FOOT[2] + 0.03)], 0.012, 'Trim', sides=8)
rbox('shoe', (0.05, 0.012, 0.07), (FOOT[0] + 0.115, 0.045, FOOT[2] + 0.035), 'Trim', 0.005)
stand = join('Stand', fresh(start))
stand.data.transform(Matrix.Translation(-bl(FOOT)))
stand.location = bl(FOOT)


# ------------------------------------------------------------- ruedas
def lathe(name, profile, mat, seg=28, angle=35):
    v = [(x, math.sin(i / seg * math.tau) * r, math.cos(i / seg * math.tau) * r) for r, x in profile for i in range(seg)]
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(profile) - 1) for i in range(seg)]
    return make(name, v, f, mat, angle)


for label, R, z, wide in (('F', RF, B, S['tyre'] * (0.85 if FORM in ('naked', 'racer') else 1)), ('R', RR, -B, S['tyre'] * (1.25 if FORM in ('naked', 'racer', 'cruiser') else 1))):
    w = wide / 2 * 1.25
    fat = 0.085 if FORM in ('scooter', 'cruiser') else 0.07
    rim = R - fat
    parts = [
        lathe('tyre', [(rim, -w * 0.7), (R - fat * 0.45, -w), (R - fat * 0.12, -w * 0.72), (R, -w * 0.2), (R, w * 0.2), (R - fat * 0.12, w * 0.72), (R - fat * 0.45, w), (rim, w * 0.7), (rim, -w * 0.7)], 'Tyre'),
        lathe('rim', [(rim + 0.004, -w * 0.72), (rim - 0.022, -w * 0.62), (rim - 0.026, 0), (rim - 0.022, w * 0.62), (rim + 0.004, w * 0.72)], 'Rim'),
        lathe('hub', [(0.0005, -0.055), (0.036, -0.055), (0.042, -0.02), (0.042, 0.02), (0.036, 0.055), (0.0005, 0.055)], 'Rim', 16),
        lathe('brake', [(0.05, 0.064), (min(0.14, rim * 0.62), 0.064), (min(0.14, rim * 0.62), 0.07), (0.05, 0.07), (0.05, 0.064)], 'Chrome', 24),
    ]
    if KIND == 'retro':
        parts.append(lathe('disc', [(rim - 0.02, 0.02), (rim * 0.6, 0.045), (0.04, 0.05)], 'Paint'))
        parts.append(lathe('disc', [(rim - 0.02, -0.02), (rim * 0.6, -0.045), (0.04, -0.05)], 'Paint'))
    if FORM == 'trail':
        # Tacos.
        for i in range(26):
            a = i / 26 * math.tau
            block = rbox('knob', (w * 1.1, 0.012, 0.03), (0, R + 0.002, 0), 'Tyre', 0.003, seg=1)
            block.data.transform(Matrix.Rotation(a, 4, 'X'))
            parts.append(block)
    n = S['spokes']
    for i in range(n):
        a = i / n * math.tau
        if n > 10:
            s = 1 if i % 2 else -1
            b = a + (0.35 if i % 4 < 2 else -0.35)
            parts.append(tube('wire', [(s * 0.04, math.sin(b) * 0.035, math.cos(b) * 0.035), (0, math.sin(a) * (rim - 0.02), math.cos(a) * (rim - 0.02))], 0.0035, 'Chrome', sides=4))
        else:
            spoke = rbox('spoke', (0.03, rim - 0.05, 0.034 if n < 7 else 0.022), (0, (rim + 0.02) / 2, 0), 'Rim', 0.008, seg=1)
            spoke.data.transform(Matrix.Rotation(a, 4, 'X'))
            parts.append(spoke)
    wheel = join(f'Wheel{label}', parts)
    wheel.location = bl((0, R, z))

dust()
save(ROOT / 'public' / 'models' / f'{KIND}.glb', PREVIEW, 0.55)
