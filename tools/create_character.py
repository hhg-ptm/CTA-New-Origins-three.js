"""Personas del juego: malla sencilla de anillos con todo el detalle pintado.

  blender -b -P tools/create_character.py -- [vista_previa.png]

Cada pieza se construye anillo a anillo (de arriba abajo) y su textura se pinta
según la posición: pliegues, sombras, costuras y cara. La ropa se subdivide y se
arruga de verdad con los mismos pliegues que lleva pintados; no hay mapa de relieve. La
ropa y el pelo van en gris claro y el juego los tiñe (src/render/outfit.ts). El
modelo lleva todas las prendas y dos torsos, masculino y femenino (sufijo F).
Genera public/models/person.glb. Ejes de Blender: +Y es el frente, +Z arriba.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'models' / 'person.glb'
PREVIEW = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
ATLAS = 2048
bpy.ops.wm.read_factory_settings(use_empty=True)

V = lambda *a: np.array(a, float)
SHOULDER, ELBOW, WRIST = V(0.172, 0.0, 1.335), V(0.224, -0.010, 1.105), V(0.254, 0.018, 0.870)
HIP, KNEE, ANKLE = V(0.095, 0.0, 0.87), V(0.103, 0.002, 0.49), V(0.106, -0.012, 0.11)


# ------------------------------------------------------------------ ruido
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(x, c, w):
    return np.exp(-((x - c) / w) ** 2)


def value_noise(p, seed):
    """Ruido de valor 3D suave en [-1, 1]."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[..., 0] + dx) * 73856093 ^ (i[..., 1] + dy) * 19349663 ^ (i[..., 2] + dz) * 83492791 ^ seed * 2654435
                n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
                n = n ^ (n >> 16)
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * ((n & 0xFFFF) / 32767.5 - 1)
    return out


def fbm(p, seed, octaves=3):
    return sum(value_noise(p * 2 ** o, seed + o) / 2 ** o for o in range(octaves)) / 1.6


def srgb(h):
    return V(h >> 16 & 255, h >> 8 & 255, h & 255) / 255


def mix(c, other, t):
    t = np.clip(np.asarray(t, float), 0, 1)[:, None]
    return c * (1 - t) + np.asarray(other) * t


# ------------------------------------------------------------------ malla
class Part:
    """Vértices con sus pesos y rejillas de caras; cada rejilla es una isla de textura."""

    def __init__(self, name, paint, detail=1.0):
        self.name, self.paint, self.detail = name, paint, detail
        self.verts, self.weights, self.faces, self.uvs, self.tags, self.islands = [], [], [], [], [], []

    def add(self, points, weights):
        start = len(self.verts)
        for p in np.atleast_2d(points):
            self.verts.append(np.array(p, float))
            self.weights.append(weights(p) if callable(weights) else weights)
        return list(range(start, len(self.verts)))

    def pole(self, point, weights, count):
        return self.add(point, weights) * count

    def skin(self, rows, closed=True, flip=False, skip=(), tag=''):
        """Une filas de índices, de arriba abajo y del frente hacia +X."""
        cols = len(rows[0])
        at = [[self.verts[i] for i in row] for row in rows]
        u = []
        for row in at:
            s = [0.0]
            for c in range(1, cols + (1 if closed else 0)):
                s.append(s[-1] + np.linalg.norm(row[c % cols] - row[c - 1]))
            u.append(np.array(s) - s[-1] / 2)
        v = [0.0]
        for r in range(1, len(rows)):
            v.append(v[-1] + max(0.004, np.mean([np.linalg.norm(a - b) for a, b in zip(at[r], at[r - 1])])))
        wide = max(x[-1] for x in u)
        island = len(self.islands)
        first = len(self.faces)
        self.islands.append((2 * wide, v[-1]))
        for r in range(len(rows) - 1):
            for c in range(cols if closed else cols - 1):
                if (r, c) in skip:
                    continue
                d = (c + 1) % cols
                quad = [(rows[r][c], u[r][c], v[r]), (rows[r][d], u[r][c + 1], v[r]),
                        (rows[r + 1][d], u[r + 1][c + 1], v[r + 1]), (rows[r + 1][c], u[r + 1][c], v[r + 1])]
                face, seen = [], set()
                for corner in quad:
                    if corner[0] not in seen:
                        seen.add(corner[0])
                        face.append(corner)
                if len(face) < 3:
                    continue
                if flip is True:
                    face.reverse()
                self.faces.append([f[0] for f in face])
                self.uvs.append([(island, f[1] + wide, f[2]) for f in face])
                self.tags.append(tag)
        if flip == 'auto':
            # Pieza cerrada: hacia fuera, que es donde el volumen sale positivo.
            middle = np.mean([self.verts[i] for f in self.faces[first:] for i in f], axis=0)
            volume = sum((self.verts[f[0]] - middle) @ np.cross(self.verts[f[k]] - middle, self.verts[f[k + 1]] - middle) for f in self.faces[first:] for k in range(1, len(f) - 1))
            if volume < 0:
                for n in range(first, len(self.faces)):
                    self.faces[n].reverse()
                    self.uvs[n].reverse()


def refine(part):
    """Una vuelta de Catmull-Clark: redondea la pieza y le da vértices para los pliegues."""
    verts = [np.array(v, float) for v in part.verts]
    centers = [np.mean([verts[i] for i in f], axis=0) for f in part.faces]
    edges, around, touching = {}, [[] for _ in verts], [[] for _ in verts]
    for n, f in enumerate(part.faces):
        for k, a in enumerate(f):
            edges.setdefault(tuple(sorted((a, f[(k + 1) % len(f)]))), []).append(n)
            touching[a].append(n)
    rim = [[] for _ in verts]
    for (a, b), own in edges.items():
        around[a].append(b)
        around[b].append(a)
        if len(own) != 2:
            rim[a].append(b)
            rim[b].append(a)
    out, weights = [], list(part.weights)
    for i, v in enumerate(verts):
        if rim[i]:
            out.append(v * 0.75 + 0.125 * (verts[rim[i][0]] + verts[rim[i][-1]]) if len(rim[i]) == 2 else v)
        elif touching[i]:
            n = len(around[i])
            out.append((np.mean([centers[f] for f in touching[i]], axis=0) + 2 * np.mean([(v + verts[j]) / 2 for j in around[i]], axis=0) + (n - 3) * v) / n)
        else:
            out.append(v)

    def blend(ids):
        total = {}
        for i in ids:
            for name, value in part.weights[i].items():
                total[name] = total.get(name, 0) + value / len(ids)
        return total
    half = {}
    for (a, b), own in edges.items():
        half[a, b] = len(out)
        out.append((verts[a] + verts[b] + centers[own[0]] + centers[own[1]]) / 4 if len(own) == 2 else (verts[a] + verts[b]) / 2)
        weights.append(blend((a, b)))
    faces, uvs, tags = [], [], []
    for n, (f, uv, tag) in enumerate(zip(part.faces, part.uvs, part.tags)):
        middle = len(out)
        out.append(centers[n])
        weights.append(blend(f))
        mean = lambda list_: (uv[0][0], float(np.mean([c[1] for c in list_])), float(np.mean([c[2] for c in list_])))
        for k in range(len(f)):
            a, b, z = f[k], f[(k + 1) % len(f)], f[k - 1]
            faces.append([a, half[tuple(sorted((a, b)))], middle, half[tuple(sorted((z, a)))]])
            uvs.append([uv[k], mean([uv[k], uv[(k + 1) % len(f)]]), mean(uv), mean([uv[k - 1], uv[k]])])
            tags.append(tag)
    part.verts, part.weights, part.faces, part.uvs, part.tags = out, weights, faces, uvs, tags


def crease(part, depth):
    """Arruga la tela: `depth(p, tag)` son los metros que sale cada punto."""
    p = np.array(part.verts)
    normal = np.zeros_like(p)
    tag = np.array([''] * len(p), dtype=object)
    for f, name in zip(part.faces, part.tags):
        a, b, c = p[f[0]], p[f[1]], p[f[2]]
        n = np.cross(b - a, c - a)
        for i in f:
            normal[i] += n
            tag[i] = name
    normal /= np.linalg.norm(normal, axis=1)[:, None] + 1e-12
    part.verts = list(p + normal * depth(p, tag)[:, None])


def superellipse(theta, a, b, power):
    s, c = np.sin(theta), np.cos(theta)
    return np.sign(s) * np.abs(s) ** (2 / power) * a, np.sign(c) * np.abs(c) ** (2 / power) * b


def limb_ring(center, direction, a, b, angles):
    """Anillo perpendicular a la extremidad: 0° al frente, 90° hacia fuera."""
    d = direction / np.linalg.norm(direction)
    front = V(0, 1, 0) - d * d[1]
    front /= np.linalg.norm(front)
    out = np.cross(front, d) * (1 if np.cross(front, d) @ V(-d[2], 0, d[0]) > 0 else -1)
    return np.array([center + math.sin(t) * out * a + math.cos(t) * front * b for t in angles])


def flipped(points):
    return np.array(points) * V(-1, 1, 1)


# ------------------------------------------------------------------- torso
HALF = [0, 28, 52, 72, 90, 108, 128, 152, 180]
AROUND = np.radians(HALF + [360 - a for a in HALF[-2:0:-1]])
# z, medio ancho, medio fondo, centro en y
MALE = [(1.432, 0.066, 0.058, -0.010), (1.408, 0.092, 0.070, -0.012), (1.390, 0.132, 0.080, -0.012), (1.368, 0.164, 0.090, -0.010),
        (1.325, 0.176, 0.102, -0.004), (1.275, 0.176, 0.110, 0.000), (1.230, 0.170, 0.110, 0.000), (1.140, 0.156, 0.103, 0.002),
        (1.050, 0.147, 0.101, 0.002), (0.980, 0.146, 0.102, 0.000), (0.930, 0.150, 0.106, -0.004)]
FEMALE = [(1.432, 0.058, 0.052, -0.010), (1.408, 0.080, 0.062, -0.012), (1.390, 0.114, 0.072, -0.012), (1.368, 0.142, 0.080, -0.010),
          (1.325, 0.152, 0.092, -0.002), (1.275, 0.150, 0.106, 0.006), (1.230, 0.145, 0.106, 0.008), (1.140, 0.124, 0.088, 0.002),
          (1.050, 0.122, 0.086, 0.000), (0.980, 0.141, 0.100, -0.004), (0.930, 0.150, 0.106, -0.006)]


def table_at(table, z):
    t = np.array(table)[::-1]
    return [np.interp(z, t[:, 0], t[:, k]) for k in (1, 2, 3)]


def torso_weight(p):
    # La cintura va con la pelvis: si no, al inclinarse la camisa se saldría del cinturón.
    low = float(step(1.11, 0.99, p[2]))
    leg = 0.35 * float(step(0.90, 0.78, p[2])) * float(step(0.03, 0.10, abs(p[0])))
    w = {'TorsoPivot': 1 - low, 'Hips': low * (1 - leg)}
    if leg:
        w['LegRight' if p[0] > 0 else 'LegLeft'] = low * leg
    return w


def torso(part, table, grow=0.0, hem=None, sleeves=True, bust=0.0, short=False, roomy=0.0):
    rows = list(table)
    if hem is not None:
        rows = [r for r in rows if r[0] > hem[0][0] + 0.02] + [tuple(h) for h in hem]
    index = []
    for z, a, b, cy in rows:
        x, y = superellipse(AROUND, a + grow, b + grow, 2.25)
        # Espalda más plana que el pecho.
        y = np.where(y < 0, y * (0.94 if z > 1.06 else 1), y) + cy
        y = y + bust * bump(z, 1.262, 0.050) * bump(np.abs(x), 0.066, 0.042) * (y > 0)
        index.append(part.add(np.stack([x, y, np.full(len(x), z + (grow * 0.6 if z > 1.38 else 0))], 1), torso_weight))
    holes = {(r, c) for r in (3, 4, 5) for c in (3, 4, 11, 12)}
    # La costura de la textura va por la espalda: delante cortaría la tira de botones.
    part.skin([row[8:] + row[:8] for row in index], skip={(r, (c + 8) % 16) for r, c in holes}, tag='torso')
    # Canto inferior: vuelve hacia dentro para que no se vea hueco.
    inner = [part.verts[i] * V(0.86, 0.86, 1) + V(0, 0, 0.012) for i in index[-1]]
    part.skin([index[-1], part.add(inner, torso_weight)], tag='inside')
    loop = [index[4][3], index[3][3], index[3][4], index[3][5], index[4][5], index[5][5], index[6][5], index[6][4], index[6][3], index[5][3]]
    mirrored = {c: (16 - c) % 16 for c in range(16)}
    loop_l = [index[r][mirrored[c]] for r, c in ((4, 3), (3, 3), (3, 4), (3, 5), (4, 5), (5, 5), (6, 5), (6, 4), (6, 3), (5, 3))]
    angles = np.radians([18, 52, 90, 128, 162, 196, 232, 270, 308, 344])
    scale = table[4][1] / MALE[4][1]
    shift = V((scale - 1) * 0.176 * 0.8, 0, 0)
    for side, hole in ((1, loop), (-1, loop_l)):
        s = 'Right' if side > 0 else 'Left'
        put = (lambda pts: pts) if side > 0 else flipped
        rings = [hole]
        if not sleeves:
            # Sisa: un reborde corto hacia dentro.
            rim = np.array([part.verts[i] for i in hole])
            c = rim.mean(0)
            rings.append(part.add((rim - c) * V(1, 0.86, 0.86) + c - V(side * 0.030, 0, 0), {'TorsoPivot': 1}))
            part.skin(rings, flip=side < 0, tag='inside')
            continue
        down, fore = ELBOW - SHOULDER, WRIST - ELBOW
        g = grow
        k = 0.84 + 0.16 * (scale if scale == 1 else scale - 0.12)
        top = [
            (SHOULDER + (-0.004, 0, -0.016), V(0.55, 0, -0.83), 0.052, 0.066, {'TorsoPivot': 0.35, 'Arm' + s: 0.65}),
            (SHOULDER + down * 0.22, down, 0.058, 0.063, {'TorsoPivot': 0.08, 'Arm' + s: 0.92}),
        ]
        only = {'Arm' + s: 1}
        if short:
            # Media manga con vuelo: se ve el hueco entre la tela y el brazo.
            plan = top + [
                (SHOULDER + down * 0.42, down, 0.059, 0.066, only), (SHOULDER + down * 0.60, down, 0.060, 0.068, only),
                (SHOULDER + down * 0.665, down, 0.061, 0.069, only), (SHOULDER + down * 0.67, down, 0.056, 0.064, only), (SHOULDER + down * 0.50, down, 0.046, 0.052, only),
            ]
        else:
            fold = {'Arm' + s: 0.25, 'Elbow' + s: 0.75}
            fores = {'Elbow' + s: 1}
            plan = top + [
                (SHOULDER + down * 0.45, down, 0.055, 0.060, only), (SHOULDER + down * 0.68, down, 0.053, 0.058, only),
                (SHOULDER + down * 0.90, down, 0.050, 0.056, {'Arm' + s: 0.8, 'Elbow' + s: 0.2}), (ELBOW + fore * 0.08, down + fore, 0.050, 0.056, fold),
                (ELBOW + fore * 0.26, fore, 0.049, 0.054, fores), (ELBOW + fore * 0.46, fore, 0.047, 0.052, fores), (ELBOW + fore * 0.66, fore, 0.045, 0.049, fores),
                # La tela se amontona sobre el puño, que aprieta.
                (ELBOW + fore * 0.83, fore, 0.043, 0.048, fores), (ELBOW + fore * 0.875, fore, 0.035, 0.040, fores), (ELBOW + fore * 0.975, fore, 0.034, 0.039, fores),
                (ELBOW + fore * 0.985, fore, 0.030, 0.035, fores), (ELBOW + fore * 0.90, fore, 0.024, 0.029, fores),
            ]
        for i, (c, d, a, b, w) in enumerate(plan):
            wide = roomy * min(1, i / 2)
            # El hombro más estrecho se va perdiendo hacia la mano, que no cambia de sitio.
            near = float(np.clip((c[2] - WRIST[2]) / (SHOULDER[2] - WRIST[2]), 0, 1))
            ring = limb_ring(c + shift * near, d, a * k + g + wide, b * k + g + wide, angles)
            rings.append(part.add(put(ring), w))
        part.skin(rings, flip=side < 0, tag='sleeve')
    return index


# ---------------------------------------------------------------- pantalón
PELVIS = [(1.000, 0.150, 0.107, -0.004), (0.962, 0.158, 0.113, -0.006), (0.900, 0.176, 0.124, -0.010), (0.845, 0.180, 0.126, -0.014)]
LEG_ANGLES = np.radians([-30, 10, 50, 90, 130, 165, 198, 232, 270, 300])
# z, medio ancho, medio fondo, centro
LEG = [(0.765, 0.091, 0.108, 0.093, -0.008), (0.640, 0.083, 0.094, 0.098, -0.002), (0.535, 0.076, 0.083, 0.102, 0.004), (0.470, 0.075, 0.080, 0.103, 0.004),
       (0.340, 0.074, 0.084, 0.105, -0.008), (0.180, 0.074, 0.090, 0.107, -0.006), (0.085, 0.077, 0.104, 0.108, 0.000), (0.034, 0.079, 0.112, 0.109, 0.002)]


def pants_part(part, short=False):
    def hips(p):
        return {'Hips': 1.0}
    index = []
    around = np.radians([0, 26, 52, 90, 128, 154, 180, 206, 232, 270, 308, 334])
    for z, a, b, cy in PELVIS:
        x, y = superellipse(around, a, b, 2.2)
        index.append(part.add(np.stack([x, y + cy, np.full(12, z)], 1), hips))
    lid = [part.verts[i] * V(0.88, 0.88, 1) - V(0, 0, 0.004) for i in index[0]]
    part.skin([part.add(lid, hips), index[0]], tag='belt')
    part.skin(index, tag='pelvis')
    last = index[-1]
    crotch = part.add([(0, -0.075, 0.800), (0, -0.010, 0.785), (0, 0.060, 0.800)], hips)
    for side in (1, -1):
        s = 'Right' if side > 0 else 'Left'
        put = (lambda pts: pts) if side > 0 else flipped
        half = [last[i % 12] for i in (range(0, 7) if side > 0 else range(12, 5, -1))]
        rings = [half + crotch]
        legs = [(0.765, 0.096, 0.110, 0.094, -0.008), (0.660, 0.097, 0.107, 0.100, -0.002), (0.560, 0.098, 0.107, 0.104, 0.002), (0.545, 0.098, 0.107, 0.104, 0.002)] if short else LEG
        for z, a, b, cx, cy in legs:
            ring = np.stack([cx + np.sin(LEG_ANGLES) * a, cy + np.cos(LEG_ANGLES) * b, np.full(10, z)], 1)
            ring[:, 0] = np.maximum(ring[:, 0], 0.004)
            knee = float(step(0.56, 0.44, z))
            hip = 0.30 if z > 0.7 else 0.0
            foot = 0.15 if z < 0.06 else 0.0
            w = {'Hips': hip, 'Leg' + s: (1 - hip) * (1 - knee), 'Knee' + s: (1 - hip) * knee * (1 - foot), 'Foot' + s: foot}
            rings.append(part.add(put(ring), w))
        end = np.array([part.verts[i] for i in rings[-1]])
        c = end.mean(0)
        rings.append(part.add((end - c) * 0.74 + c + V(0, 0, 0.035), {'Leg' + s: 1} if short else {'Knee' + s: 1}))
        part.skin(rings, flip=side < 0, tag='leg')


def tube(part, stations, count, tag, turn=0.0):
    """Extremidad desnuda a los dos lados: estaciones (centro, dirección, medio ancho, medio fondo, pesos por lado)."""
    angles = np.radians(np.arange(count) * 360 / count) + turn
    for side in (1, -1):
        s = 'Right' if side > 0 else 'Left'
        put = (lambda pts: pts) if side > 0 else flipped
        rows = [part.add(put(limb_ring(c, d, a, b, angles)), {name + s: v for name, v in w.items()}) for c, d, a, b, w in stations]
        part.skin(rows, flip='auto', tag=tag)


def arms_part(part):
    """Brazos al aire, bajo la media manga."""
    down, fore = ELBOW - SHOULDER, WRIST - ELBOW
    tube(part, [
        (SHOULDER + down * 0.44 - (0.009, 0, 0), down, 0.036, 0.042, {'Arm': 1}), (SHOULDER + down * 0.60 - (0.005, 0, 0), down, 0.039, 0.045, {'Arm': 1}), (SHOULDER + down * 0.80, down, 0.036, 0.041, {'Arm': 1}),
        (SHOULDER + down * 0.95, down, 0.034, 0.038, {'Arm': 0.7, 'Elbow': 0.3}), (ELBOW + fore * 0.06, down + fore, 0.035, 0.039, {'Arm': 0.2, 'Elbow': 0.8}),
        (ELBOW + fore * 0.24, fore, 0.037, 0.041, {'Elbow': 1}), (ELBOW + fore * 0.50, fore, 0.033, 0.037, {'Elbow': 1}), (ELBOW + fore * 0.78, fore, 0.026, 0.031, {'Elbow': 1}),
        (ELBOW + fore * 0.93, fore, 0.0225, 0.0285, {'Elbow': 1}), (ELBOW + fore * 1.0, fore, 0.0205, 0.0275, {'Elbow': 1}),
    ], 10, 'arm')


def legs_part(part):
    """Piernas al aire, bajo el pantalón corto."""
    at = lambda z, a, b, x, y, w: (V(x, y, z), V(0, 0, -1), a, b, w)
    tube(part, [
        at(0.640, 0.070, 0.077, 0.099, -0.004, {'Leg': 1}), at(0.570, 0.063, 0.069, 0.101, -0.002, {'Leg': 1}), at(0.515, 0.054, 0.060, 0.102, 0.002, {'Leg': 0.7, 'Knee': 0.3}),
        at(0.470, 0.050, 0.057, 0.103, 0.004, {'Leg': 0.3, 'Knee': 0.7}), at(0.420, 0.048, 0.054, 0.104, -0.004, {'Knee': 1}), at(0.340, 0.052, 0.061, 0.105, -0.016, {'Knee': 1}),
        at(0.250, 0.044, 0.051, 0.106, -0.018, {'Knee': 1}), at(0.170, 0.034, 0.041, 0.107, -0.016, {'Knee': 1}), at(0.090, 0.033, 0.039, 0.108, -0.016, {'Knee': 0.6, 'Foot': 0.4}),
    ], 12, 'leg')


def socks_part(part):
    at = lambda z, a, b, w: (V(0.107, -0.016, z), V(0, 0, -1), a, b, w)
    tube(part, [at(0.186, 0.034, 0.041, {'Knee': 1}), at(0.188, 0.040, 0.047, {'Knee': 1}), at(0.172, 0.041, 0.048, {'Knee': 1}), at(0.130, 0.039, 0.046, {'Knee': 1}), at(0.070, 0.040, 0.050, {'Knee': 0.5, 'Foot': 0.5})], 10, 'sock')


# ----------------------------------------------------------------- calzado
def boots_part(part):
    # y, medio ancho, altura
    plan = [(-0.092, 0.026, 0.060), (-0.074, 0.039, 0.098), (-0.010, 0.043, 0.108), (0.050, 0.047, 0.088), (0.110, 0.050, 0.064), (0.150, 0.042, 0.050), (0.172, 0.022, 0.034)]
    for side in (1, -1):
        s = 'Right' if side > 0 else 'Left'
        rows = []
        for y, w, h in plan:
            cx = 0.108 + 0.10 * max(0, y)
            ring = [(cx, y, h), (cx + w * 0.78, y, h * 0.82), (cx + w, y, 0.026), (cx + w * 0.96, y, 0.0), (cx - w * 0.92, y, 0.0), (cx - w * 0.95, y, 0.026), (cx - w * 0.75, y, h * 0.82)]
            pts = np.array(ring) * V(side, 1, 1)
            rows.append(part.add(pts, {'Foot' + s: 1}))
        first = part.pole(np.array([part.verts[i] for i in rows[0]]).mean(0) - V(0, 0.004, 0), {'Foot' + s: 1}, 7)
        last = part.pole(np.array([part.verts[i] for i in rows[-1]]).mean(0) + V(0, 0.006, 0), {'Foot' + s: 1}, 7)
        part.skin([first] + rows + [last], flip=side < 0, tag='boot')


# ------------------------------------------------------------------- manos
def hands_part(part):
    """Palma con cuatro dedos sueltos, algo recogidos, y el pulgar delante."""
    axis = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
    axis = axis * 0.6 + V(-0.05, 0.02, -0.4)
    axis /= np.linalg.norm(axis)
    # Hacia el muslo, que es adonde mira la palma, y hacia el índice.
    palm = V(-1, 0, 0) - axis * -axis[0]
    palm /= np.linalg.norm(palm)
    fore = np.cross(palm, axis) * (1 if np.cross(palm, axis)[1] > 0 else -1)
    spot = lambda t, h, w: WRIST + axis * t + palm * h + fore * w
    for side in (1, -1):
        s = 'Right' if side > 0 else 'Left'
        put = (lambda pts: pts) if side > 0 else flipped
        w = {'Elbow' + s: 1}
        around = np.radians(np.arange(10) * 36)
        rows = []
        # t, grueso, ancho, desvío hacia la palma y hacia el índice
        for t, a, b, h, y in ((-0.046, 0.0165, 0.022, 0, 0), (-0.006, 0.0190, 0.0265, 0, 0), (0.014, 0.0185, 0.032, 0.001, 0.003), (0.040, 0.0180, 0.0395, 0.002, 0.006), (0.066, 0.0160, 0.0415, 0.002, 0.006), (0.084, 0.0115, 0.0385, 0.002, 0.005)):
            x, y2 = superellipse(around, b, a, 2.6)
            rows.append(part.add(put(np.array([spot(t, h - v, y + u) for u, v in zip(x, y2)])), w))
        rows.append(part.pole(put([spot(0.088, 0.003, 0.005)]), w, 10))
        part.skin(rows, flip='auto', tag='hand')
        six = np.radians(np.arange(6) * 60)
        # Desvío, arranque, largo, grueso y cuánto se recoge cada dedo; el último es el meñique.
        for n, (y, t0, long, thick, bend) in enumerate(((0.0345, 0.074, 0.070, 0.0098, 0.20), (0.0135, 0.077, 0.078, 0.0102, 0.26), (-0.0075, 0.075, 0.072, 0.0098, 0.33), (-0.0265, 0.069, 0.057, 0.0084, 0.42))):
            at, turn, rows = V(t0, 0.001, y), 0.02, []
            spread = (y - 0.004) * 0.9
            for k, (share, fat) in enumerate(((0, 0.96), (0.34, 1.04), (0.10, 0.98), (0.26, 0.94), (0.08, 0.92), (0.17, 0.80))):
                d = V(math.cos(turn), math.sin(turn), spread)
                at = at + d * long * share
                up = V(-math.sin(turn), math.cos(turn), 0)
                rows.append(part.add(put(np.array([spot(*(at + up * math.cos(q) * thick * fat + V(0, 0, 1) * math.sin(q) * thick * fat * 0.96)) for q in six])), w))
                # Dobla en los nudillos, no a lo largo.
                turn += bend * (0.5 if k in (0,) else 0.75 if k in (1, 2) else 0.35)
            rows.append(part.pole(put([spot(*(at + V(math.cos(turn), math.sin(turn), 0) * thick * 0.55))]), w, 6))
            part.skin(rows, flip='auto', tag='finger')
        # Pulgar: nace del canto de la palma y cae hacia delante.
        at, rows = V(0.004, 0.005, 0.017), []
        for d, long, fat in ((V(0.72, 0.18, 0.67), 0, 0.0100), (V(0.72, 0.18, 0.67), 0.038, 0.0124), (V(0.82, 0.24, 0.50), 0.020, 0.0098), (V(0.93, 0.26, 0.26), 0.013, 0.0098), (V(0.95, 0.24, 0.20), 0.012, 0.0078)):
            d = d / np.linalg.norm(d)
            at = at + d * long
            u = np.cross(d, V(0, 1, 0))
            u /= np.linalg.norm(u)
            v = np.cross(d, u)
            rows.append(part.add(put(np.array([spot(*(at + u * math.cos(q) * fat + v * math.sin(q) * fat)) for q in six])), w))
        rows.append(part.pole(put([spot(*(at + d * 0.006))]), w, 6))
        part.skin(rows, flip='auto', tag='finger')


# ------------------------------------------------------------------ cabeza
FACE_HALF = [0, 13, 30, 52, 80, 110, 142, 180]
FACE = np.radians(FACE_HALF + [360 - a for a in FACE_HALF[-2:0:-1]])
# z delante, z detrás, medio ancho, y delante, y detrás, saliente de la nariz
SKULL = [
    (1.711, 1.713, 0.036, 0.032, -0.048, 0), (1.698, 1.699, 0.064, 0.062, -0.078, 0), (1.673, 1.672, 0.082, 0.087, -0.097, 0),
    (1.640, 1.638, 0.088, 0.097, -0.104, 0), (1.606, 1.605, 0.088, 0.102, -0.103, 0.003), (1.584, 1.588, 0.085, 0.094, -0.100, 0.010),
    (1.556, 1.566, 0.083, 0.095, -0.094, 0.020), (1.531, 1.553, 0.081, 0.097, -0.088, 0.031), (1.519, 1.545, 0.079, 0.096, -0.084, 0.012),
    (1.490, 1.530, 0.072, 0.098, -0.076, 0), (1.462, 1.512, 0.060, 0.096, -0.068, 0), (1.444, 1.494, 0.044, 0.080, -0.062, 0),
    (1.436, 1.470, 0.050, 0.040, -0.060, 0), (1.365, 1.385, 0.058, 0.042, -0.068, 0),
]
HEAD_BASE, HEAD_SCALE = V(0, -0.010, 1.42), 1.09


def head_ring(row, grow=0.0):
    zf, zb, a, yf, yb, nose = row
    x, y = superellipse(FACE, a + grow, 1, 2.25)
    t = (1 - y) / 2
    y = np.where(y > 0, y * (yf + grow), -y * (yb - grow))
    z = zf + (zb - zf) * step(0, 1, t)
    y = y + nose * np.array([1 if i == 0 else 0.10 if i in (1, 13) else 0 for i in range(14)])
    return np.stack([x, y, z], 1)


def big(points):
    """Agranda la cabeza alrededor del cuello."""
    p = np.atleast_2d(points)
    k = 1 + (HEAD_SCALE - 1) * step(1.40, 1.46, p[:, 2])[:, None]
    return (p - HEAD_BASE) * k + HEAD_BASE


def small(p):
    k = 1 + (HEAD_SCALE - 1) * step(1.40, 1.464, p[:, 2])[:, None]
    return (p - HEAD_BASE) / k + HEAD_BASE


def head_weight(p):
    t = float(step(1.39, 1.46, p[2]))
    return {'HeadPivot': t, 'TorsoPivot': 1 - t}


ONLY_HEAD = {'HeadPivot': 1.0}


def head_part(part):
    rows = [part.pole(big([(0, -0.008, 1.716)]), head_weight, 14)]
    rows += [part.add(big(head_ring(r)), head_weight) for r in SKULL]
    part.skin(rows, tag='head')
    for side in (1, -1):
        rim = [(0.084, 0.010, 1.590), (0.100, -0.006, 1.600), (0.102, -0.022, 1.590), (0.095, -0.020, 1.556), (0.084, -0.004, 1.538), (0.082, 0.006, 1.560)]
        rim = part.add(big(np.array(rim) * V(side, 1, 1)), ONLY_HEAD)
        back = part.add(big(np.array([(0.080, 0.000, 1.590), (0.080, -0.012, 1.596), (0.080, -0.024, 1.586), (0.080, -0.022, 1.560), (0.080, -0.008, 1.546), (0.080, 0.000, 1.560)]) * V(side, 1, 1)), ONLY_HEAD)
        center = part.pole(big([(side * 0.090, -0.006, 1.572)]), ONLY_HEAD, 6)
        part.skin([center, rim, back], flip=side > 0, tag='ear')


def scalp(theta, z, grow):
    """Punto de la superficie de la cabeza (sin nariz) a un ángulo y altura."""
    rows = np.array([[*map(float, r)] for r in SKULL[:-2]])
    t = (1 - np.cos(theta)) / 2
    zs = rows[:, 0] + (rows[:, 1] - rows[:, 0]) * step(0, 1, t)
    a, yf, yb = (np.interp(z, zs[::-1], rows[::-1, k]) for k in (2, 3, 4))
    x, y = superellipse(np.array([theta]), a + grow, 1, 2.25)
    return V(x[0], y[0] * (yf + grow) if y[0] > 0 else -y[0] * (yb - grow), z)


HAIR_DEG = np.array([0, 18, 36, 54, 72, 90, 108, 126, 144, 162, 180])
HAIR_ALL = np.radians(np.concatenate([HAIR_DEG, 360 - HAIR_DEG[-2:0:-1]]))


def hair_shell(part, edge, thick, seed, ragged=0.007):
    """Casquete de pelo con mechones: filas entre la coronilla y el borde."""
    count = len(HAIR_ALL)
    rng = np.random.default_rng(seed)
    jitter = rng.uniform(-1, 1, (6, count))
    rows = [part.pole(big([(0, -0.012, 1.718 + thick * 0.7)]), ONLY_HEAD, count)]
    for r, t in enumerate((0.04, 0.28, 0.60, 0.84, 1.0)):
        ring = []
        for c, th in enumerate(HAIR_ALL):
            deg = math.degrees(min(th, 2 * math.pi - th))
            low = np.interp(deg, *edge)
            z = 1.708 + (low - 1.708) * t + (jitter[r, c] * ragged if t == 1 else 0)
            grow = thick * (1 + 0.35 * jitter[r, c]) * (0.55 if t == 1 else 1)
            p = scalp(th, z, grow)
            ring.append(p + V(0, 0, thick * (1 - t) * 0.8))
        rows.append(part.add(big(ring), ONLY_HEAD))
    under = [scalp(th, part_z, -0.004) for th, part_z in zip(HAIR_ALL, small(np.array([part.verts[i] for i in rows[-1]]))[:, 2])]
    rows.append(part.add(big(under), ONLY_HEAD))
    part.skin(rows, tag='hair')


def dome(x, y, grow):
    """Punto de lo alto de la cabeza sobre una posición en planta."""
    theta = math.atan2(x, y)
    # Fuera de la cabeza no hay dónde apoyar: se queda en la orilla.
    edge = scalp(theta, 1.632, 0)
    k = min(1, math.hypot(edge[0], edge[1]) * 0.985 / (math.hypot(x, y) + 1e-9))
    x, y = x * k, y * k
    lo, hi = 1.60, 1.7105
    for _ in range(18):
        z = (lo + hi) / 2
        q = scalp(theta, z, 0)
        if math.hypot(q[0], q[1]) > math.hypot(x, y):
            lo = z
        else:
            hi = z
    return V(x, y, lo) + outward(V(x, y, lo)) * grow


def outward(p):
    d = (p - V(0, -0.012, 1.585)) / V(0.088, 0.100, 0.128)
    d = d / V(0.088, 0.100, 0.128)
    return d / (np.linalg.norm(d) + 1e-9)


LOCKS = [0]


def lock(part, path, width, ridge=0.006, weights=ONLY_HEAD):
    """Mechón: tira en punta, abombada, con las orillas pegadas a lo que tiene debajo."""
    path = np.array(path)
    LOCKS[0] += 1
    rows = []
    for i, p in enumerate(path):
        t = i / (len(path) - 1)
        along = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        along = along / (np.linalg.norm(along) + 1e-9)
        up = outward(p)
        across = np.cross(along, up)
        across /= np.linalg.norm(across) + 1e-9
        up = np.cross(across, along)
        w = width * (0.40 + 0.60 * math.sin(math.pi * min(0.5, t * 1.4)) if t < 0.6 else ((1 - t) / 0.4) ** 0.6 * 0.94 + 0.06) / 2
        rows.append(part.add(big([p + across * w - up * 0.003, p + up * ridge * min(1, 0.15 + 2.6 * t) * (1 - 0.6 * t), p - across * w - up * 0.003]), weights))
    # La cara buena, hacia fuera.
    a, b, c = (part.verts[k] for k in (rows[0][0], rows[0][1], rows[1][1]))
    if np.cross(b - a, c - a) @ outward(small(a[None])[0]) < 0:
        rows = [row[::-1] for row in rows]
    part.skin(rows, closed=False, tag=f'lock{LOCKS[0] % 5}')


def shed(part, rng, tiers, edge, width=0.034, span=(48, 312), lift=0.010, long=1.0):
    """Lados y nuca: mechones que caen hacia el borde, unos encima de otros."""
    for start, end, count in tiers:
        for deg in np.linspace(*span, count):
            deg += rng.uniform(-4, 4)
            low = np.interp(min(deg, 360 - deg), *edge)
            a, b = 1.700 + (low - 1.700) * start, 1.700 + (low - 1.700) * end * long
            slant = rng.uniform(-6, 6) + (8 if deg < 180 else -8)
            path = [scalp(math.radians(deg + slant * t), a + (b - a) * t, lift * (0.75 + 0.5 * math.sin(math.pi * t) + rng.uniform(-0.1, 0.1)) * (1 - 0.35 * t)) for t in (0, 0.33, 0.68, 1.0)]
            lock(part, path, width * rng.uniform(0.85, 1.2))


SHORT = ([0, 30, 50, 66, 80, 96, 112, 130, 180], [1.655, 1.650, 1.636, 1.612, 1.574, 1.594, 1.562, 1.522, 1.505])


def hair_part(part):
    """Corto con raya al lado: lo de arriba cruza hacia la derecha y el flequillo se levanta."""
    hair_shell(part, SHORT, 0.008, 5, 0.004)
    rng = np.random.default_rng(21)
    shed(part, rng, ((0.62, 1.03, 19), (0.30, 0.74, 15)), SHORT)
    for y in np.linspace(-0.080, 0.078, 10):
        front = max(0, y) / 0.078
        reach = math.sqrt(max(0.1, 1 - (y / 0.108) ** 2)) * 0.084
        j = rng.uniform(-0.006, 0.006)
        way = lambda x, t: dome(x, y + j + 0.012 * front * math.sin(math.pi * t), 0.011 + 0.016 * math.sin(math.pi * min(1, t * 1.15)) * (0.6 + 0.6 * front))
        lock(part, [way(-0.036 + (reach + 0.034) * t, t) for t in (0, 0.25, 0.5, 0.75, 1.0)], 0.036 * rng.uniform(0.9, 1.2), 0.007)
        lock(part, [way(-0.032 - (reach - 0.034) * t, t * 0.8) for t in (0, 0.5, 1.0)], 0.032, 0.005)
    # Flequillo.
    for x in np.linspace(-0.030, 0.062, 6):
        top = dome(x, 0.070, 0.016)
        lock(part, [top, V(x + 0.010, 0.094, top[2] - 0.004), V(x + 0.022, 0.103, 1.668), V(x + 0.030, 0.100, 1.646 + rng.uniform(-0.004, 0.006))], 0.032, 0.007)


def crop_part(part):
    """Rapado: casi pegado, solo cambia el perfil."""
    hair_shell(part, ([0, 30, 50, 66, 80, 96, 112, 130, 180], [1.664, 1.658, 1.640, 1.616, 1.584, 1.600, 1.572, 1.534, 1.518]), 0.0055, 7, 0.0015)


def quiff_part(part):
    """Tupé: rapado de lados y lo de arriba peinado hacia delante y hacia arriba."""
    edge = ([0, 30, 50, 66, 80, 96, 112, 130, 180], [1.664, 1.658, 1.640, 1.614, 1.580, 1.598, 1.568, 1.530, 1.512])
    hair_shell(part, edge, 0.0060, 9, 0.002)
    rng = np.random.default_rng(31)
    for y0, y1, up, count in ((-0.095, -0.030, 0.012, 7), (-0.055, 0.020, 0.020, 7), (-0.010, 0.066, 0.034, 8), (0.030, 0.092, 0.046, 8)):
        for x in np.linspace(-0.054, 0.054, count):
            x += rng.uniform(-0.004, 0.004)
            wide = 1 - 0.25 * (x / 0.054) ** 2
            path = []
            for t in (0, 0.35, 0.7, 1.0):
                y = y0 + (y1 - y0) * min(t, 0.8) / 0.8 - (0.018 * (t - 0.8) / 0.2 if t > 0.8 else 0)
                q = dome(x * 0.96, min(y, 0.084), 0.004)
                path.append(V(q[0] + 0.012 * t * (1 if x > -0.02 else -1), y, q[2] + up * wide * t ** 1.3))
            lock(part, path, 0.030, 0.008)


def curls_part(part):
    """Rizos: bolas achatadas de varios tamaños sobre el casquete."""
    hair_shell(part, SHORT, 0.014, 13, 0.004)
    rng = np.random.default_rng(41)
    spots = [(math.radians(d + rng.uniform(-5, 5)), t) for t, n, lo in ((0.95, 15, 52), (0.72, 17, 40), (0.48, 15, 12), (0.27, 12, 0), (0.12, 7, 0)) for d in np.linspace(lo, 360 - lo - (0 if lo > 30 else 360 / n), n)]
    for theta, t in spots + [(n * math.pi / 4, -1) for n in range(8)] + [(0.0, 0.0)]:
        deg = math.degrees(min(theta % (2 * math.pi), 2 * math.pi - theta % (2 * math.pi)))
        low = np.interp(deg, *SHORT)
        c = scalp(theta, 1.704 + (low - 1.704) * t, 0.013) if t > 0 else dome(math.sin(theta) * 0.036 * -t, math.cos(theta) * 0.040 * -t - 0.010, 0.012 if t else 0.016)
        up = outward(c)
        size = rng.uniform(0.016, 0.022)
        side = np.cross(up, V(0.3, 0.5, 0.8) if abs(up[2]) > 0.8 else V(0, 0, 1))
        side /= np.linalg.norm(side)
        other = np.cross(up, side)
        turn = rng.uniform(0, 1)
        LOCKS[0] += 1
        ring = lambda h, k: part.add(big([c + up * size * h + (side * math.cos(a) + other * math.sin(a)) * size * k for a in (turn + np.arange(6) * math.pi / 3)]), ONLY_HEAD)
        rows = [part.pole(big([c + up * size * 0.95]), ONLY_HEAD, 6), ring(0.62, 0.70), ring(-0.10, 1.0), ring(-0.75, 0.62)]
        part.skin(rows, flip='auto', tag=f'lock{LOCKS[0] % 5}')


PARTED = ([0, 14, 34, 54, 70, 96, 130, 180], [1.664, 1.655, 1.630, 1.600, 1.572, 1.560, 1.540, 1.530])


def loose_hair(part, seed, tips, curve, count):
    """Raya al medio y melena: de la raya caen mechones por delante y por detrás de los hombros."""
    hair_shell(part, PARTED, 0.010, seed)
    rng = np.random.default_rng(seed + 50)
    for y in np.linspace(-0.070, 0.074, 8):
        for side in (-1, 1):
            reach = math.sqrt(max(0.1, 1 - (y / 0.108) ** 2)) * 0.086
            back = -0.030 * max(0, y) / 0.074
            lock(part, [dome(side * (0.002 + (reach - 0.004) * t), y + back * t, 0.010 + 0.010 * math.sin(math.pi * min(1, t * 0.9 + 0.1))) for t in (0, 0.3, 0.65, 1.0)], 0.036, 0.006)
    for layer, (n, out) in enumerate(((count, 0.0), (count - 3, 0.007))):
        for deg in np.linspace(58 + layer * 9, 302 - layer * 9, n):
            th = math.radians(deg + rng.uniform(-3, 3))
            sx, cy = math.sin(th), math.cos(th)
            tip = tips + rng.uniform(-0.022, 0.018) + layer * 0.030
            start = scalp(th, 1.690 - 0.012 * layer, 0.009 + out * 0.5)
            ear = scalp(th, 1.600, 0.014 + out)
            wave = rng.uniform(-0.005, 0.005)
            jaw = V(sx * (0.092 + out) + wave, cy * 0.088 - 0.016, 1.490)
            low = V(sx * (0.097 + out + 0.012 * curve) - wave, cy * 0.092 - 0.028, (1.490 + tip) / 2)
            end = V(sx * (0.098 + out - 0.018 * curve + rng.uniform(-0.006, 0.006)), cy * 0.088 - 0.032 + rng.uniform(-0.006, 0.006), tip)
            # La punta sigue al tronco: si no, atraviesa el hombro al girar la cabeza.
            weights = lambda p: (lambda k: {'HeadPivot': 1 - k, 'TorsoPivot': k})(0.5 * float(step(1.52, 1.34, p[2])))
            lock(part, [start, ear, jaw, low, end], 0.036, 0.007, weights)


def long_hair_part(part):
    loose_hair(part, 8, 1.330, 0.2, 21)


def bob_part(part):
    loose_hair(part, 17, 1.425, 1.0, 21)


TIE = V(0, -0.116, 1.655)


def tied_part(part):
    """Recogido: todo el pelo va hacia atrás, a un mismo punto."""
    hair_shell(part, ([0, 14, 34, 54, 70, 96, 130, 180], [1.668, 1.662, 1.640, 1.610, 1.582, 1.576, 1.552, 1.538]), 0.0075, 19, 0.003)
    rng = np.random.default_rng(61)
    for x in np.linspace(-0.070, 0.070, 11):
        front = math.sqrt(max(0.05, 1 - (x / 0.088) ** 2)) * 0.090
        lock(part, [dome(x + (TIE[0] - x) * t ** 2 * 0.8, front + (-0.094 - front) * t, 0.010) for t in (0, 0.3, 0.62, 1.0)], 0.030, 0.006)
    for deg in np.concatenate([np.linspace(66, 168, 8), np.linspace(192, 294, 8)]):
        th = math.radians(deg)
        low = np.interp(min(deg, 360 - deg), [66, 96, 130, 180], [1.600, 1.588, 1.560, 1.548])
        a = scalp(th, low, 0.004)
        b = TIE + V(math.sin(th) * 0.014, 0.014, (low - 1.655) * 0.15)
        path = []
        for t in (0, 0.35, 0.7, 1.0):
            q = a + (b - a) * t
            # Por encima del cráneo, no a través.
            skull = scalp(math.atan2(q[0], q[1]), q[2], 0.009)
            path.append(skull if math.hypot(q[0], q[1]) < math.hypot(skull[0], skull[1]) else q)
        lock(part, path, 0.030 * rng.uniform(0.9, 1.15), 0.005)


def bun_part(part):
    c = TIE + V(0, -0.022, 0.012)
    for n in range(9):
        a = n * 2 * math.pi / 9
        path = [c + V(math.cos(a + t * 2.0) * 0.040 * math.sin(0.35 + t * 2.0), -0.034 * math.cos(0.35 + t * 2.0) - 0.004, math.sin(a + t * 2.0) * 0.040 * math.sin(0.35 + t * 2.0)) for t in (0, 0.33, 0.66, 1.0)]
        rows = []
        LOCKS[0] += 1
        for i, p in enumerate(path):
            along = path[min(i + 1, 3)] - path[max(i - 1, 0)]
            along /= np.linalg.norm(along)
            up = p - c
            up /= np.linalg.norm(up)
            across = np.cross(along, up)
            rows.append(part.add(big([p + across * 0.015 - up * 0.004, p + up * 0.007, p - across * 0.015 - up * 0.004]), ONLY_HEAD))
        a_, b_, d_ = (part.verts[k] for k in (rows[1][0], rows[1][1], rows[2][1]))
        if np.cross(b_ - a_, d_ - a_) @ (b_ - big(c[None])[0]) < 0:
            rows = [row[::-1] for row in rows]
        part.skin(rows, closed=False, tag=f'lock{LOCKS[0] % 5}')


def ponytail_part(part):
    # Goma y mechones que caen en curva.
    around = np.arange(8) * math.pi / 4
    ring = lambda y, k: part.add(big([TIE + V(math.cos(a) * k, y, math.sin(a) * k) for a in around]), ONLY_HEAD)
    part.skin([ring(0.010, 0.017), ring(-0.002, 0.022), ring(-0.014, 0.018)], flip='auto', tag='band')
    rng = np.random.default_rng(71)
    for n in range(10):
        a = n * math.pi / 5
        u, v = math.cos(a), math.sin(a)
        spread = lambda k: V(u * 0.021 * k, v * 0.013 * k, 0)
        path = [TIE + V(u * 0.012, -0.008, v * 0.012), TIE + spread(1.2) + V(0, -0.040, -0.012), TIE + spread(1.55) + V(0, -0.052, -0.085), TIE + spread(1.35) + V(0, -0.046, -0.160), TIE + spread(0.6) + V(0, -0.036, -0.225 + rng.uniform(-0.012, 0.012))]
        rows = []
        LOCKS[0] += 1
        for i, p in enumerate(path):
            t = i / 4
            w = 0.014 * (0.7 + 0.5 * math.sin(math.pi * min(1, t * 1.2))) * (1 if t < 0.8 else 0.35)
            out = V(u, v * 0.8, 0) if i else V(u, 0, v)
            out /= np.linalg.norm(out)
            along = path[min(i + 1, 4)] - path[max(i - 1, 0)]
            along /= np.linalg.norm(along)
            across = np.cross(along, out)
            across /= np.linalg.norm(across)
            rows.append(part.add(big([p + across * w - out * 0.002, p + out * 0.005, p - across * w - out * 0.002]), ONLY_HEAD))
        a_, b_, d_ = (part.verts[k] for k in (rows[2][0], rows[2][1], rows[3][1]))
        if np.cross(b_ - a_, d_ - a_) @ V(u, v, 0) < 0:
            rows = [row[::-1] for row in rows]
        part.skin(rows, closed=False, tag=f'lock{LOCKS[0] % 5}')


def beard_part(part):
    # De patilla a patilla, pegada a la mandíbula: los bordes se hunden en la piel para que no floten.
    degs = np.array([-88, -78, -66, -54, -42, -30, -20, -10, 0, 10, 20, 30, 42, 54, 66, 78, 88])
    d = np.abs(degs)
    high = np.interp(d, [0, 14, 24, 36, 50, 66, 78, 88], [1.480, 1.481, 1.489, 1.505, 1.520, 1.538, 1.560, 1.584])
    low = np.interp(d, [0, 32, 50, 66, 78, 88], [1.440, 1.443, 1.452, 1.472, 1.500, 1.532])
    ends = np.interp(d, [66, 88], [1, 0.45])
    rows = []
    for t, grow in ((0, -0.004), (0.10, 0.005), (0.40, 0.011), (0.75, 0.012), (0.94, 0.007), (1.0, -0.006)):
        z = high + (low - high) * t
        rows.append(part.add(big([scalp(math.radians(a % 360), k, grow * (e if grow > 0 else 1)) for a, k, e in zip(degs, z, ends)]), ONLY_HEAD))
    # Bajo la barbilla se cierra hacia el cuello.
    under = [p * V(0.80, 0.80, 1) + V(0, 0, 0.004) for p in small(np.array([part.verts[i] for i in rows[-1]]))]
    rows.append(part.add(big(under), ONLY_HEAD))
    part.skin(rows, closed=False, tag='hair')
    degs = np.array([-32, -24, -14, -6, 0, 6, 14, 24, 32])
    rows = [part.add(big([scalp(math.radians(a % 360), z - fall * (abs(a) / 32) ** 1.5, g) for a in degs]), ONLY_HEAD) for z, fall, g in ((1.5185, 0.012, -0.002), (1.5150, 0.014, 0.006), (1.5080, 0.018, 0.008), (1.5015, 0.022, -0.002))]
    part.skin(rows, closed=False, tag='hair')


# --------------------------------------------------------------- sombreros
# Los sombreros se dibujan para una cabeza más alta y se bajan hasta la frente.
HAT_DROP = 0.024


def lathe(part, rows, tag, tilt=0.07, top=None, count=14):
    """Filas (z, medio ancho, medio fondo, centro_y) para la cabeza."""
    th = np.radians(np.arange(count) * 360 / count)
    lean = lambda p: p - V(0, 0, 1) * (p[:, 1:2] * tilt + HAT_DROP)
    index = []
    if top is not None:
        index.append(part.pole(big(lean(np.array([top], float))), ONLY_HEAD, count))
    for z, a, b, cy in rows:
        index.append(part.add(big(lean(np.stack([np.sin(th) * a, np.cos(th) * b + cy, np.full(count, z)], 1))), ONLY_HEAD))
    part.skin(index, tag=tag)


def hat_part(part):
    lathe(part, [(1.768, 0.060, 0.075, -0.004), (1.756, 0.096, 0.112, -0.004), (1.690, 0.106, 0.123, -0.004), (1.664, 0.107, 0.125, -0.004),
                 (1.658, 0.165, 0.180, 0), (1.655, 0.172, 0.188, 0), (1.650, 0.165, 0.180, 0), (1.652, 0.098, 0.115, -0.004)], 'hat', top=(0, -0.004, 1.756))


def beanie_part(part):
    lathe(part, [(1.768, 0.044, 0.052, -0.010), (1.744, 0.078, 0.090, -0.008), (1.704, 0.096, 0.111, -0.006), (1.676, 0.099, 0.114, -0.004),
                 (1.674, 0.106, 0.121, -0.004), (1.630, 0.106, 0.121, -0.004), (1.628, 0.090, 0.104, -0.004)], 'beanie', tilt=0.10, top=(0, -0.010, 1.778))


def cap_part(part):
    lathe(part, [(1.766, 0.120, 0.128, 0.004), (1.752, 0.136, 0.146, 0.004), (1.738, 0.130, 0.140, 0.004), (1.708, 0.106, 0.123, -0.004),
                 (1.662, 0.105, 0.122, -0.004), (1.660, 0.088, 0.102, -0.004)], 'cap', tilt=0.10, top=(0, 0.004, 1.772))
    degs = np.radians([-62, -40, -20, 0, 20, 40, 62])
    rows = []
    for a, b, cy, z in ((0.104, 0.121, -0.004, 1.670), (0.110, 0.166, -0.002, 1.648), (0.109, 0.164, -0.002, 1.643), (0.102, 0.119, -0.004, 1.662)):
        rows.append(part.add(big([(math.sin(t) * a, math.cos(t) * b + cy, z - HAT_DROP - 0.1 * math.cos(t) * b) for t in degs]), ONLY_HEAD))
    part.skin(rows, closed=False, tag='visor')


# ------------------------------------------------------------------ prendas
def collar(part, a, b, cy, z, high, tag='collar'):
    """Cuello doblado, abierto por delante."""
    degs = np.radians([14, 40, 70, 110, 150, 180, 210, 250, 290, 320, 346])
    ring = lambda k, dz, drop: [(math.sin(t) * a * k, math.cos(t) * b * k + cy, z + dz - drop * (math.cos(t) > 0.7)) for t in degs]
    rows = [ring(0.92, 0.0, 0.01), ring(0.98, high, 0.012), ring(1.12, high - 0.004, 0.012), ring(1.30, 0.002, 0.016), ring(1.22, -0.006, 0.020)]
    part.skin([part.add(r, {'TorsoPivot': 1}) for r in rows], closed=False, tag=tag)


# Las camisas caen por fuera del pantalón, sueltas: el talle no se marca.
LOOSE_M = MALE[:7] + [(1.140, 0.164, 0.110, 0.002), (1.060, 0.163, 0.112, 0.001), (0.990, 0.170, 0.120, -0.002), (0.935, 0.181, 0.130, -0.006), (0.905, 0.185, 0.133, -0.008)]
LOOSE_F = FEMALE[:7] + [(1.140, 0.138, 0.100, 0.002), (1.060, 0.140, 0.101, 0.000), (0.990, 0.160, 0.115, -0.004), (0.935, 0.178, 0.128, -0.008), (0.905, 0.184, 0.132, -0.009)]


def wrinkled(part, seed, body=0.0075, sleeve=0.0065):
    """Subdivide y arruga con los mismos pliegues que se pintan: donde va la sombra se hunde."""
    refine(part)

    def depth(p, tag):
        z, t = p[:, 2], arm_t(p)
        torso_ = folds(p, (9, 9, 17), seed, 1.6) * step(1.34, 1.12, z) * body
        arm = folds(p, (14, 14, 26), seed + 3) * (0.35 + 0.8 * bump(t, 1.0, 0.32) + 0.9 * bump(t, 1.70, 0.22)) * sleeve
        return np.where(tag == 'sleeve', arm, np.where(tag == 'torso', torso_, 0.0))
    crease(part, depth)


def shirt_part(table, bust):
    def build(part):
        torso(part, table, bust=bust)
        wrinkled(part, 11)
        collar(part, table[0][1], table[0][2], table[0][3], 1.426, 0.026)
    return build


def tee_part(table, bust):
    """Camiseta: media manga con vuelo y cuello redondo."""
    def build(part):
        torso(part, table, bust=bust, short=True)
        wrinkled(part, 11)
        a, b, cy = table[0][1:4]
        round_ = lambda k, dz: part.add(np.stack([np.sin(AROUND) * a * k, np.cos(AROUND) * b * k + cy, np.full(16, 1.426 + dz) - 0.012 * (np.cos(AROUND) > 0.6)], 1), {'TorsoPivot': 1})
        part.skin([round_(0.86, 0.004), round_(0.97, 0.014), round_(1.10, 0.004), round_(1.16, -0.012)], tag='band')
    return build


def jacket_part(table, bust):
    def build(part):
        torso(part, table, grow=0.022, bust=bust, roomy=0.003, hem=[(0.930, 0.166, 0.118, -0.004), (0.885, 0.172, 0.124, -0.008), (0.868, 0.166, 0.118, -0.008)])
        wrinkled(part, 31, 0.0085, 0.0075)
        collar(part, table[0][1] + 0.014, table[0][2] + 0.014, table[0][3], 1.430, 0.046)
    return build


def hood_part(part):
    """Capucha caída a la espalda."""
    degs = np.radians([62, 86, 112, 146, 180, 214, 248, 274, 298])
    rows = []
    for k, out, z in ((0.90, 0.0, 1.452), (1.06, 0.010, 1.470), (1.30, 0.026, 1.462), (1.42, 0.050, 1.420), (1.38, 0.060, 1.362), (1.18, 0.050, 1.312), (0.92, 0.026, 1.300)):
        rows.append(part.add([(math.sin(t) * 0.092 * k, math.cos(t) * 0.066 * k - 0.012 - out * max(0, -math.cos(t)), z - 0.030 * max(0, math.cos(t) + 0.4) + 0.012 * (abs(math.sin(t)) - 0.5) * (z < 1.4)) for t in degs], {'TorsoPivot': 1}))
    part.skin(rows, closed=False, tag='hood')
    refine(part)
    crease(part, lambda p, tag: 0.004 * folds(p, (16, 16, 14), 41))


def vest_part(part):
    torso(part, MALE, grow=0.026, sleeves=False, hem=[(0.985, 0.158, 0.112, 0.0), (0.945, 0.164, 0.116, -0.004)])
    refine(part)
    crease(part, lambda p, tag: np.where(tag == 'torso', folds(p, (9, 9, 17), 51, 1.6) * step(1.34, 1.12, p[:, 2]) * 0.004, 0))


def baggy(short):
    def build(part):
        pants_part(part, short)
        refine(part)

        def depth(p, tag):
            z = p[:, 2]
            amp = 0.35 + 1.0 * bump(z, 0.49, 0.10) + 1.3 * bump(z, 0.12, 0.10) + 0.8 * bump(z, 0.83, 0.05)
            return folds(p, (13, 13, 24), 71, 0.6) * amp * 0.0050 * (tag == 'leg')
        crease(part, depth)
    return build


def shoes_part(part):
    boots_part(part)
    refine(part)


def apron_part(part):
    degs = np.radians([-62, -40, -18, 0, 18, 40, 62])
    rows = []
    for z, k in ((1.300, 0.55), (1.200, 0.62), (1.130, 0.9), (1.050, 1), (0.950, 1), (0.840, 1), (0.660, 0.96)):
        a, b, cy = table_at(MALE, max(z, 0.93))
        if z < 0.95:
            a, b, cy = 0.186, 0.136, -0.006
        x, y = superellipse(degs * k, a + 0.017, b + 0.022, 2.25)
        w = torso_weight if z > 0.8 else (lambda p: {'Hips': 0.6, 'LegRight': 0.2 + float(np.clip(p[0] * 2, -0.2, 0.2)), 'LegLeft': 0.2 - float(np.clip(p[0] * 2, -0.2, 0.2))})
        rows.append(part.add(np.stack([x, y + cy, np.full(7, z)], 1), w))
    part.skin(rows, closed=False, tag='apron')
    for side in (1, -1):
        at = [(0.082, 0.118, 1.298), (0.090, 0.096, 1.390), (0.086, 0.010, 1.425), (0.080, -0.080, 1.392), (0.060, -0.112, 1.320)]
        rows = [part.add([(side * (x - 0.013), y, z), (side * (x + 0.013), y, z)], {'TorsoPivot': 1}) for x, y, z in at]
        part.skin(rows, closed=False, flip=side < 0, tag='strap')


# ------------------------------------------------------------------ pintura
def light(n, p):
    """Luz pintada, suave y de arriba; el juego añade la suya."""
    return 0.90 + 0.10 * n[:, 2] + 0.05 * n[:, 1]


def folds(p, scale, seed, slant=0.0):
    """Pliegues pintados: manchas alargadas de borde blando, que caen hacia un lado u otro según la altura."""
    lean = 0.35 * np.sin(p[:, 2] * 17 + seed) + 0.25 * np.sin(p[:, 2] * 7.3)
    q = np.stack([p[:, 0], p[:, 1], p[:, 2] + slant * (lean * p[:, 0] + 0.25 * p[:, 1])], 1) * np.array(scale)
    n = fbm(q + 0.5 * fbm(q * 0.6, seed + 9)[:, None], seed, 3)
    return np.clip(n * 1.8, -1, 1)


def line(d, w=0.0050):
    return step(w, w * 0.3, np.abs(d))


def arm_t(p):
    """0 en el hombro, 1 en el codo, 2 en la muñeca."""
    z = p[:, 2]
    return np.where(z > ELBOW[2], (SHOULDER[2] - z) / (SHOULDER[2] - ELBOW[2]), 1 + (ELBOW[2] - z) / (ELBOW[2] - WRIST[2]))


def gray(k, base=0xe2e2e2):
    return srgb(base)[None] * k[:, None]


def cloth(p, n, tag, seed):
    """Tela de cuerpo y mangas, con las sombras propias de cada zona."""
    x, z = np.abs(p[:, 0]), p[:, 2]
    k = light(n, p) * (1 + 0.035 * fbm(p * 70, seed + 5))
    body = k * (1 + 0.13 * folds(p, (9, 9, 17), seed, 1.6) * step(1.36, 1.24, z))
    body = body * (1 - 0.20 * bump(z, 1.0, 0.05)) * (1 - 0.26 * step(0.090, 0.150, x) * step(1.27, 1.20, z))
    # Hueco bajo el pecho y entre los omóplatos.
    body = body * (1 - 0.10 * bump(z, 1.185, 0.030) * (p[:, 1] > 0.02)) * (1 + 0.07 * bump(z, 1.30, 0.05))
    t = arm_t(p)
    arm = k * (1 + 0.17 * folds(p, (14, 14, 26), seed + 3) * (0.35 + bump(t, 1.0, 0.30) + 0.8 * bump(t, 1.85, 0.25)))
    arm = arm * (1 - 0.24 * step(0.1, -0.8, n[:, 0] * np.sign(p[:, 0])) * step(0.1, 0.4, t)) * (1 - 0.12 * bump(t, 1.0, 0.08))
    k = np.where(tag == 'sleeve', arm, body)
    return np.where(tag == 'inside', k * 0.45, k), t


def paint_shirt(p, n, tag):
    k, t = cloth(p, n, tag, 11)
    x, z, front = p[:, 0], p[:, 2], p[:, 1] > 0
    k = k * (1 - 0.35 * np.where(tag == 'sleeve', line(t - 1.86, 0.016), 0))
    k = k * (1 - 0.30 * np.where(tag == 'torso', line(np.abs(x) - 0.012) * front * (z < 1.40), 0))
    c = gray(k)
    button = np.hypot(x, ((z - 0.95) % 0.076) - 0.038)
    c = mix(c, srgb(0x5a5248), (tag == 'torso') * front * (z < 1.39) * step(0.0065, 0.004, button))
    return mix(c, c * 0.80, (tag == 'collar') * step(1.425, 1.412, z))


def paint_tee(p, n, tag):
    k, t = cloth(p, n, tag, 11)
    k = k * (1 - 0.30 * np.where(tag == 'sleeve', line(t - 0.625, 0.010), 0)) * (1 - 0.28 * np.where(tag == 'torso', line(p[:, 2] - 0.925, 0.004), 0))
    # Cuello acanalado.
    rib = 0.5 + 0.5 * np.cos(np.arctan2(p[:, 0], p[:, 1]) * 70)
    return gray(np.where(tag == 'band', k * (0.84 + 0.10 * rib), k))


def paint_hood(p, n, tag):
    k = light(n, p) * (1 + 0.16 * folds(p, (16, 16, 14), 41)) * (1 - 0.35 * step(1.44, 1.458, p[:, 2]) * (p[:, 1] < -0.03) * step(0.10, 0.06, np.abs(p[:, 0])))
    return gray(k)


def paint_socks(p, n, tag):
    return gray(light(n, p) * (0.90 + 0.08 * np.cos(np.arctan2(np.abs(p[:, 0]) - 0.107, p[:, 1] + 0.016) * 26)), 0xf0eee8)


def paint_skin(p, n, tag):
    """Brazos y piernas: piel con codo y rodilla marcados."""
    z = p[:, 2]
    k = light(n, p) * (1 + 0.03 * fbm(p * 45, 95))
    c = srgb(0xe2bb9c)[None] * k[:, None]
    joint = np.where(tag == 'leg', bump(z, 0.485, 0.030) * (p[:, 1] > 0), bump(z, ELBOW[2], 0.022) * (p[:, 1] < -0.01))
    c = mix(c, srgb(0xb06a50), 0.30 * joint)
    # La sombra de la tela que le cae encima.
    return mix(c, srgb(0x6a3a2c), 0.55 * np.where(tag == 'leg', step(0.52, 0.56, z), step(1.165, 1.20, z)))


def paint_jacket(p, n, tag):
    k, t = cloth(p, n, tag, 31)
    x, z, front = p[:, 0], p[:, 2], p[:, 1] > 0
    on = tag == 'torso'
    seams = np.where(on, np.maximum(line(z - 0.925), front * np.maximum(line(np.abs(np.abs(x) - 0.095) - 0.034) * (np.abs(z - 1.02) < 0.045), line(np.abs(z - 1.02) - 0.045) * (np.abs(np.abs(x) - 0.095) < 0.034))), 0)
    seams = np.maximum(seams, np.where(tag == 'sleeve', line(t - 1.80, 0.018), 0))
    c = gray(k * (1 - 0.42 * seams) * (1 + 0.10 * np.where(on, step(0.93, 0.92, z), 0)))
    zipper = on & front
    c = mix(c, c * 0.45, zipper * step(0.0085, 0.0065, np.abs(x)))
    return mix(c, srgb(0xffffff) * 0.85, zipper * step(0.0030, 0.0018, np.abs(x)) * (z * 160 % 1 > 0.35))


def paint_vest(p, n, tag):
    k, _ = cloth(p, n, tag, 51)
    x, z, front = np.abs(p[:, 0]), p[:, 2], p[:, 1] > 0
    pocket = np.maximum(np.abs(x - 0.085) - 0.036, np.abs(z - 1.045) - 0.038)
    chest = np.maximum(np.abs(x - 0.082) - 0.030, np.abs(z - 1.245) - 0.030)
    d = np.minimum(np.abs(pocket), np.abs(chest))
    k = k * (1 - 0.42 * front * np.maximum(line(d), line(x, 0.005))) * (1 + 0.10 * front * step(0.002, -0.002, np.minimum(pocket, chest)))
    return gray(k * (1 - 0.35 * line(z - 0.955)))


def paint_apron(p, n, tag):
    x, z = np.abs(p[:, 0]), p[:, 2]
    pocket = np.maximum(x - 0.080, np.abs(z - 0.93) - 0.048)
    k = light(n, p) * (1 + 0.12 * folds(p, (12, 8, 6), 61) * step(1.1, 0.9, z)) * (1 - 0.38 * np.maximum(line(pocket), line(x, 0.002) * (pocket < 0)))
    return gray(k * (1 - 0.25 * line(z - 1.075, 0.012)))


def paint_pants(p, n, tag):
    q = np.abs(p[:, 0])
    y, z = p[:, 1], p[:, 2]
    front = step(-0.02, 0.05, y)
    k = light(n, p) * 0.92 * (1 + 0.05 * fbm(p * 60, 74))
    amp = 0.35 + 1.0 * bump(z, 0.49, 0.09) + 1.1 * bump(z, 0.11, 0.09) + 0.9 * bump(z, 0.83, 0.05)
    k = k * (1 + 0.16 * folds(p, (13, 13, 24), 71, 0.6) * amp)
    # Muslo y rodilla lavados; entrepierna y cara interior en sombra.
    k = k * (1 + 0.22 * front * bump(q, 0.100, 0.045) * (bump(z, 0.67, 0.13) + 0.7 * bump(z, 0.49, 0.06)))
    k = k * (1 - 0.34 * step(0.060, 0.010, q) * step(0.86, 0.76, z)) * (1 - 0.16 * bump(z, 0.80, 0.03) * front)
    k = k * (1 - 0.22 * step(0.13, 0.03, z))
    d = np.minimum(np.where(z < 0.92, np.abs(y + 0.004), 9), np.where((y > 0) & (z > 0.835), np.abs(p[:, 0] - 0.003), 9))
    d = np.minimum(d, np.where(y > 0, np.abs(np.hypot(q - 0.165, z - 0.945) - 0.062), 9))
    back = np.maximum(np.abs(q - 0.082) - 0.040, np.abs(z - 0.865 + 0.2 * np.abs(q - 0.082)) - 0.046)
    d = np.where(y < -0.02, np.minimum(d, np.abs(back)), d)
    c = gray(k * (1 - 0.40 * line(d)))
    belt = np.maximum(step(0.966, 0.970, z), tag == 'belt')
    c = mix(c, srgb(0x2b221b) * 1.0, belt)
    c = mix(c, srgb(0xb8a070), (y > 0) * step(0.020, 0.017, q) * step(0.0165, 0.014, np.abs(z - 0.984)) * (z > 0.966))
    return c


def paint_boots(p, n, tag):
    y, z = p[:, 1], p[:, 2]
    x = np.abs(p[:, 0]) - 0.108 - 0.10 * np.maximum(0, y)
    k = light(n, p) * (1 + 0.16 * fbm(p * 26, 81)) * (1 - 0.35 * line(y - 0.100, 0.004))
    c = srgb(0x4a3b30)[None] * k[:, None]
    c = mix(c, srgb(0x9a8c74), 0.9 * (y > 0.02) * (y < 0.09) * step(0.022, 0.018, np.abs(x)) * (np.abs((y * 55) % 1 - 0.5) < 0.17) * (z > 0.05))
    return mix(c, srgb(0x1f1b19), step(0.022, 0.017, z))


def paint_head(p, n, tag):
    q = small(p)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    m = np.abs(x)
    face = step(0.02, 0.055, y)
    k = light(n, p) * (1 + 0.03 * fbm(q * 45, 91))
    c = srgb(0xe2bb9c)[None] * k[:, None]
    c = mix(c, srgb(0xc07a5c), 0.34 * face * np.exp(-(((m - 0.050) / 0.024) ** 2 + ((z - 1.535) / 0.022) ** 2)))
    # Mandíbula, cuello, sienes y cuencas en sombra.
    c = mix(c, srgb(0x7c4c38), 0.55 * step(1.450, 1.425, z) + 0.20 * step(0.045, 0.080, m) * step(1.55, 1.47, z))
    c = mix(c, srgb(0x7a4a38), 0.50 * face * np.exp(-(((m - 0.034) / 0.024) ** 2 + ((z - 1.588) / 0.012) ** 2)))
    side = step(0.004, 0.009, m) * step(0.024, 0.012, m) * step(1.520, 1.530, z) * step(1.605, 1.575, z)
    c = mix(c, srgb(0x9a6248), 0.45 * face * side)
    c = mix(c, srgb(0xf0c9a4), 0.45 * face * step(0.007, 0.002, m) * step(1.527, 1.540, z) * step(1.60, 1.58, z))
    c = mix(c, srgb(0x6a3a2c), 0.75 * face * step(0.018, 0.012, m) * bump(z, 1.5185, 0.0048))
    # Ojos, cejas y boca los pinta el juego, que los mueve (FACE_PAINT en outfit.ts).
    c = mix(c, srgb(0x8f5a44), 0.35 * face * step(0.018, 0.010, m) * bump(z, 1.482, 0.0045))
    return mix(c, srgb(0xa8664c), 0.40 * (tag == 'ear'))


def paint_hands(p, n, tag):
    k = light(n, p) * (1 + 0.03 * fbm(p * 45, 95))
    c = srgb(0xe2bb9c)[None] * k[:, None]
    down = WRIST[2] - p[:, 2]
    x = np.abs(p[:, 0])
    # Nudillos y yemas más rojos, y pliegue en la palma.
    c = mix(c, srgb(0xb8694e), 0.22 * bump(down, 0.082, 0.012) + 0.16 * bump(down, 0.112, 0.008) * (tag == 'finger') + 0.20 * step(0.135, 0.165, down))
    c = mix(c, srgb(0x9c6248), 0.35 * (n[:, 0] * np.sign(p[:, 0]) < -0.6) * bump(down, 0.050, 0.010) * (tag == 'hand'))
    # Entre dedo y dedo, sombra.
    c = mix(c, srgb(0x7a4634), 0.50 * (tag == 'finger') * step(0.55, 0.95, np.abs(n[:, 1])) * step(0.150, 0.100, down))
    return c


def paint_hair(p, n, tag):
    q = small(p)
    a = np.arctan2(q[:, 0], q[:, 1] + 0.01)
    strands = fbm(np.stack([a * 9, q[:, 2] * 7, np.zeros(len(a))], 1), 101, 3)
    fine = fbm(np.stack([q[:, 0] * 420 * np.abs(np.cos(a)) + q[:, 1] * 420 * np.abs(np.sin(a)), q[:, 2] * 60, np.ones(len(a))], 1), 105, 2)
    k = light(n, p) * (0.88 + 0.30 * strands + 0.20 * fine) * (1 + 0.16 * bump(q[:, 2], 1.672, 0.03))
    # Cada mechón tiene su tono; el casquete de debajo, en sombra.
    tone = np.select([tag == f'lock{i}' for i in range(5)] + [tag == 'band'], [1.0, 0.86, 1.08, 0.93, 1.16, 0.45], 0.84)
    return gray(np.clip(k * tone, 0.25, 1.12) * (1 - 0.20 * step(1.46, 1.36, q[:, 2])))


def paint_hat(p, n, tag):
    q = small(p)
    z = q[:, 2] + HAT_DROP + 0.07 * q[:, 1]
    r = np.hypot(q[:, 0], q[:, 1])
    k = light(n, p) * (1 + 0.10 * fbm(q * 20, 111)) * (1 - 0.65 * step(1.690, 1.686, z) * step(0.130, 0.126, r) * (z > 1.659))
    return gray(k * (1 - 0.35 * step(1.6545, 1.6515, z)))


def paint_beanie(p, n, tag):
    q = small(p)
    z = q[:, 2] + HAT_DROP + 0.10 * q[:, 1]
    a = np.arctan2(q[:, 0], q[:, 1])
    rib = 0.5 + 0.5 * np.cos(a * 44)
    return gray(light(n, p) * (1 + 0.08 * fbm(q * 40, 121)) * (0.88 + 0.16 * rib) * (1 - 0.40 * line(z - 1.677, 0.006)))


def paint_cap(p, n, tag):
    q = small(p)
    z = q[:, 2] + HAT_DROP + 0.10 * q[:, 1]
    c = gray(light(n, p) * (1 + 0.06 * fbm(q * 22, 131)))
    band = np.maximum(step(1.700, 1.697, z), tag == 'visor')
    c = mix(c, srgb(0x33343a), band)
    badge = (q[:, 1] > 0.08) * step(1.15, 0.9, (q[:, 0] / 0.013) ** 2 + ((z - 1.712) / 0.017) ** 2)
    return mix(c, srgb(0xf2f0e6), np.maximum(badge, (tag == 'cap') * line(z - 1.697, 0.003)))


# ------------------------------------------------------------------- piezas
PARTS = []
for name, build, paint, detail in (
    ('Shirt', shirt_part(LOOSE_M, 0.0), paint_shirt, 1.0), ('ShirtF', shirt_part(LOOSE_F, 0.020), paint_shirt, 1.0),
    ('Tee', tee_part(LOOSE_M, 0.0), paint_tee, 1.0), ('TeeF', tee_part(LOOSE_F, 0.020), paint_tee, 1.0), ('Arms', arms_part, paint_skin, 0.9),
    ('Jacket', jacket_part(MALE, 0.0), paint_jacket, 1.0), ('JacketF', jacket_part(FEMALE, 0.016), paint_jacket, 1.0), ('Hood', hood_part, paint_hood, 0.9),
    ('Vest', vest_part, paint_vest, 1.0), ('Apron', apron_part, paint_apron, 1.0), ('Pants', baggy(False), paint_pants, 1.0),
    ('Shorts', baggy(True), paint_pants, 0.9), ('Legs', legs_part, paint_skin, 0.8), ('Socks', socks_part, paint_socks, 0.8),
    ('Boots', shoes_part, paint_boots, 1.0), ('Head', head_part, paint_head, 2.3), ('Hair', hair_part, paint_hair, 0.9), ('Crop', crop_part, paint_hair, 1.0),
    ('Quiff', quiff_part, paint_hair, 0.9), ('Curls', curls_part, paint_hair, 0.7), ('LongHair', long_hair_part, paint_hair, 0.8), ('Bob', bob_part, paint_hair, 0.8),
    ('Tied', tied_part, paint_hair, 0.9), ('Bun', bun_part, paint_hair, 0.9), ('Ponytail', ponytail_part, paint_hair, 0.8),
    ('Beard', beard_part, paint_hair, 1.3), ('Hand', hands_part, paint_hands, 1.5),
    ('Hat', hat_part, paint_hat, 0.9), ('Beanie', beanie_part, paint_beanie, 1.1), ('Cap', cap_part, paint_cap, 1.0),
):
    part = Part(name, paint, detail)
    build(part)
    PARTS.append(part)


def pack(scale, margin=5):
    """Estantes por altura; devuelve la posición de cada isla o None si no caben."""
    boxes = sorted(((h * part.detail * scale, w * part.detail * scale, part, i) for part in PARTS for i, (w, h) in enumerate(part.islands)), key=lambda b: -b[0])
    at, x, y, shelf = {}, margin, margin, 0
    for h, w, part, i in boxes:
        if x + w + margin > ATLAS:
            x, y, shelf = margin, y + shelf + margin, 0
        if x + w + margin > ATLAS or y + h + margin > ATLAS:
            return None
        at[part.name, i] = (x, y)
        x += w + margin
        shelf = max(shelf, h)
    return at


low_, high_ = 50.0, 1500.0
while high_ - low_ > 1:
    mid = (low_ + high_) / 2
    if pack(mid):
        low_ = mid
    else:
        high_ = mid
PIXELS = low_
PLACE = pack(PIXELS)
print('texel', round(1000 / PIXELS, 2), 'mm')

# ---------------------------------------------------------- malla y textura
image = np.zeros((ATLAS, ATLAS, 3))
filled = np.zeros((ATLAS, ATLAS), bool)
image_block = bpy.data.images.new('person-color', ATLAS, ATLAS, alpha=False)
objects = []
total = 0
for part in PARTS:
    mesh = bpy.data.meshes.new(part.name + 'Geometry')
    mesh.from_pydata([tuple(v) for v in part.verts], [], part.faces)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(part.name, mesh)
    bpy.context.collection.objects.link(obj)
    normals = np.array([v.normal for v in mesh.vertices])
    # Las caras deben mirar hacia fuera: el volumen con signo de cada mitad es positivo.
    for sign in (1, -1):
        volume = 0.0
        middle = np.mean([v for v in part.verts if v[0] * sign > 0] or [V(0, 0, 0)], axis=0)
        for face in part.faces:
            a, *rest = (part.verts[i] - middle for i in face)
            if (part.verts[face[0]][0] + part.verts[face[-1]][0]) * sign > 0:
                volume += sum(a @ np.cross(b, c) for b, c in zip(rest, rest[1:]))
        if part.name in ('Boots', 'Hand', 'Arms', 'Legs') and volume <= 0:
            raise SystemExit(f'{part.name}: caras del revés')
    where, ps, ns, ts = [], [], [], []
    flat = []
    for face, uvs, tag in zip(part.faces, part.uvs, part.tags):
        px = [np.array(PLACE[part.name, i]) + np.array([u, v]) * part.detail * PIXELS for i, u, v in uvs]
        flat += [(a[0] / ATLAS, 1 - a[1] / ATLAS) for a in px]
        for k in range(1, len(face) - 1):
            tri = [0, k, k + 1]
            a, b, c = (px[t] for t in tri)
            lo = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int)
            hi = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int)
            gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
            s = np.stack([gx.ravel(), gy.ravel()], 1)
            det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-9:
                continue
            d = s + 0.5 - a
            w1 = (d[:, 0] * (c[1] - a[1]) - (c[0] - a[0]) * d[:, 1]) / det
            w2 = ((b[0] - a[0]) * d[:, 1] - d[:, 0] * (b[1] - a[1])) / det
            w = np.stack([1 - w1 - w2, w1, w2], 1)
            keep = (w > -1e-6).all(1) & (s >= 0).all(1) & (s < ATLAS).all(1)
            if not keep.any():
                continue
            ids = [face[t] for t in tri]
            where.append(s[keep])
            ps.append(w[keep] @ np.array([part.verts[i] for i in ids]))
            ns.append(w[keep] @ normals[ids])
            ts += [tag] * int(keep.sum())
    where, ps, ns = np.concatenate(where), np.concatenate(ps), np.concatenate(ns)
    ns /= np.linalg.norm(ns, axis=1)[:, None] + 1e-9
    image[where[:, 1], where[:, 0]] = np.clip(part.paint(ps, ns, np.array(ts)), 0, 1)
    filled[where[:, 1], where[:, 0]] = True
    layer = mesh.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', np.array(flat).ravel())
    material = bpy.data.materials.new(part.name)
    material.use_nodes = True
    # Pelo y prendas sueltas se ven por las dos caras.
    material.use_backface_culling = part.name not in ('LongHair', 'Bob', 'Tied', 'Bun', 'Ponytail', 'Curls', 'Quiff', 'Crop', 'Beard', 'Hair', 'Shirt', 'ShirtF', 'Tee', 'TeeF', 'Jacket', 'JacketF', 'Hood', 'Shorts', 'Apron')
    tree = material.node_tree
    bsdf = tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.94
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = image_block
    tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    mesh.materials.append(material)
    for i, weights in enumerate(part.weights):
        for bone_name, value in weights.items():
            if value > 0.004:
                group = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
                group.add([i], value, 'REPLACE')
    count = sum(len(f) - 2 for f in part.faces)
    total += count
    print('part', part.name, count)
    objects.append(obj)

# Extiende los bordes para que el filtrado no traiga el fondo.
for _ in range(6):
    near = np.zeros_like(image)
    count = np.zeros((ATLAS, ATLAS))
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        f = np.roll(filled, (dy, dx), (0, 1))
        near += np.roll(image, (dy, dx), (0, 1)) * f[..., None]
        count += f
    grow = ~filled & (count > 0)
    image[grow] = near[grow] / count[grow][:, None]
    filled |= grow
image_block.pixels.foreach_set(np.concatenate([image[::-1], np.ones((ATLAS, ATLAS, 1))], 2).astype(np.float32).ravel())
image_block.pack()

# ----------------------------------------------------------------- esqueleto
rig_data = bpy.data.armatures.new('PersonSkeleton')
rig = bpy.data.objects.new('PersonRig', rig_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')


def bone(name, a, b, parent=None, connected=False):
    e = rig_data.edit_bones.new(name)
    e.head, e.tail = a, b
    if parent:
        e.parent = rig_data.edit_bones[parent]
        e.use_connect = connected


bone('Hips', (0, 0, 0.69), (0, 0, 0.94))
bone('TorsoPivot', (0, 0, 0.94), (0, 0, 1.42), 'Hips', True)
bone('HeadPivot', (0, 0, 1.42), (0, 0, 1.74), 'TorsoPivot', True)
for side, s in (('Left', -1), ('Right', 1)):
    f = V(s, 1, 1)
    bone(f'Arm{side}', SHOULDER * f, ELBOW * f, 'TorsoPivot')
    bone(f'Elbow{side}', ELBOW * f, WRIST * f, f'Arm{side}', True)
    bone(f'Leg{side}', HIP * f, KNEE * f, 'Hips')
    bone(f'Knee{side}', KNEE * f, ANKLE * f, f'Leg{side}', True)
    bone(f'Foot{side}', ANKLE * f, (s * 0.12, 0.16, 0.04), f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')
for obj in objects:
    obj.modifiers.new('rig', 'ARMATURE').object = rig
    obj.parent = rig

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True, export_apply=False, export_animations=False, export_image_format='WEBP', export_image_quality=92)
print('triangles', total)

# ------------------------------------------------------------- vista previa
if PREVIEW:
    from mathutils import Vector
    tints = [
        dict(Tee=0x8d9aa0, Arms=0xffffff, Pants=0x474b52, Hair=0x4a3527, Beard=0x4a3527),
        dict(ShirtF=0x9a5a4c, Pants=0x4d5a70, LongHair=0x5a3d2a),
        dict(Jacket=0x77704e, Hood=0x77704e, Shorts=0x5a4c3e, Legs=0xffffff, Socks=0xffffff, Quiff=0x5a3a22),
        dict(ShirtF=0x4a7a6c, Pants=0x39415a, Curls=0x2a201a),
        dict(TeeF=0xb0647a, Arms=0xffffff, Pants=0x39415a, Tied=0x8a5a30, Ponytail=0x8a5a30),
        dict(TeeF=0xd0a848, Arms=0xffffff, Shorts=0x39415a, Legs=0xffffff, Socks=0xffffff, Bob=0x2a201a),
        dict(Vest=0x3a4258, Shirt=0x6a7ba0, Pants=0x39415a, Hair=0x2a201a, Cap=0x3a4258),
    ]
    scene = bpy.context.scene
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    for obj in objects:
        obj.hide_render = True
    for i, look in enumerate(tints):
        for obj in objects:
            if obj.name not in look and obj.name not in ('Head', 'Hand', 'Boots'):
                continue
            copy = bpy.data.objects.new(f'{obj.name}-{i}', obj.data.copy())
            scene.collection.objects.link(copy)
            copy.location.x = i * 0.95
            copy.rotation_euler.z = 0
            m = obj.data.materials[0].copy()
            copy.data.materials[0] = m
            t = m.node_tree
            mult = t.nodes.new('ShaderNodeMix')
            mult.data_type, mult.blend_type = 'RGBA', 'MULTIPLY'
            mult.inputs[0].default_value = 1
            t.links.new(next(n for n in t.nodes if n.type == 'TEX_IMAGE').outputs['Color'], mult.inputs[6])
            mult.inputs[7].default_value = (*lin(srgb(look.get(obj.name, 0xffffff))), 1)
            t.links.new(mult.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color'])
    scene.render.engine = 'BLENDER_EEVEE'
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.64, 0.72, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.8
    scene.collection.objects.link(sun)
    scene.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    for i, (at, to, lens, size) in enumerate((((3.4, 8.6, 2.1), (2.85, 0, 0.88), 44, (1600, 640)), ((2.0, -8.6, 2.4), (2.85, 0, 0.88), 44, (1600, 640)), ((1.6, 3.4, 1.80), (1.42, 0, 1.50), 40, (1500, 560)), ((4.6, 3.4, 1.80), (4.27, 0, 1.50), 40, (1500, 560)), ((1.35, 0.25, 0.95), (0.27, 0.02, 0.80), 95, (700, 560)))):
        cam.location, cam.data.lens = at, lens
        cam.rotation_euler = (Vector(to) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sun.rotation_euler = (-0.75 if at[1] > 0 else 0.75, 0.35, 0.0)
        scene.render.resolution_x, scene.render.resolution_y = size
        scene.render.filepath = PREVIEW.replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
