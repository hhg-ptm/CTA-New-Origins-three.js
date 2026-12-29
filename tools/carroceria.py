"""Carrocerías de superficie continua para tools/create_premium.py.

Un coche se describe con las mismas líneas que se dibujan en un estudio de
diseño: suelo, faldón, costado, hombro, cintura, montante y techo. Cada una es
una curva a lo largo del eje Z. La piel que las une se afina después (abombados
del capó, aletas) y los huecos —lunas, parrillas, faros, pasos de rueda— se
recortan de verdad, con su fondo y sus paredes.

Ejes de Three.js: Y arriba, morro hacia +Z, conductor en +X.
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

from modelado import MAT, bl, finish, lerp, material, rbox, tube


# ----------------------------------------------------------------- curvas
class Curve:
    """Curva monótona a trozos por unos puntos (z, valor): no se pasa de ninguno."""

    def __init__(self, pts):
        pts = sorted(pts)
        self.x = np.array([p[0] for p in pts], float)
        self.y = np.array([p[1] for p in pts], float)
        h, d = np.diff(self.x), np.diff(self.y) / np.maximum(np.diff(self.x), 1e-9)
        m = np.zeros(len(pts))
        if len(pts) > 1:
            m[0], m[-1] = d[0], d[-1]
        for i in range(1, len(pts) - 1):
            if d[i - 1] * d[i] > 0:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        self.m = m

    def __call__(self, z):
        x, y, m = self.x, self.y, self.m
        if len(x) == 1 or z <= x[0]:
            return float(y[0])
        if z >= x[-1]:
            return float(y[-1])
        i = int(np.searchsorted(x, z, 'right')) - 1
        h = x[i + 1] - x[i]
        t = (z - x[i]) / h
        return float((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h * m[i + 1])


def curve(v):
    return v if callable(v) else Curve(v) if isinstance(v, (list, tuple)) else (lambda _z, k=v: k)


def smooth(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------- polígonos 2D
def area(poly):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) / 2


def rounded(poly, r, n=5):
    """Esquinas con radio; `r` puede ser uno o uno por vértice."""
    out, m = [], len(poly)
    for i, p in enumerate(poly):
        rad = r[i] if isinstance(r, (list, tuple)) else r
        p, a, b = Vector(p), Vector(poly[i - 1]), Vector(poly[(i + 1) % m])
        la, lb = (a - p).length, (b - p).length
        cut = min(rad, la * 0.48, lb * 0.48)
        if cut < 1e-4:
            out.append(tuple(p))
            continue
        s, e = p + (a - p) / la * cut, p + (b - p) / lb * cut
        for k in range(n + 1):
            t = k / n
            out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t))
    return out


def flowing(pts, n=6, closed=True):
    """Línea suave que pasa por todos los puntos."""
    out, m = [], len(pts)
    for i in range(m if closed else m - 1):
        p0, p1, p2, p3 = (Vector(pts[(i + k) % m] if closed else pts[max(0, min(m - 1, i + k))]) for k in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)))
    if not closed:
        out.append(tuple(pts[-1]))
    return out


def grow(poly, d):
    """Agranda (o encoge) un contorno."""
    k = 1 if area(poly) > 0 else -1
    out, m = [], len(poly)
    for i in range(m):
        a, p, b = Vector(poly[i - 1]), Vector(poly[i]), Vector(poly[(i + 1) % m])
        u, v = (p - a), (b - p)
        if u.length < 1e-7 or v.length < 1e-7:
            out.append(tuple(p))
            continue
        u.normalize(), v.normalize()
        nu, nv = Vector((u.y, -u.x)), Vector((v.y, -v.x))
        n = nu + nv
        if n.length < 1e-4:
            n = nu
        n.normalize()
        out.append(tuple(p + n * (k * d / max(0.5, n.dot(nu)))))
    return out


def clip(poly, a, b, c):
    """Lo que queda del lado a·x + b·y ≤ c."""
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        dp, dq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if dp <= 0:
            out.append(tuple(p))
        if dp * dq < 0:
            t = dp / (dp - dq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def within(poly, x, y):
    odd = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            odd = not odd
    return odd


def ribbon(pts, w):
    """Franja de ancho `w` (número, o función de 0 a 1) a lo largo de una línea."""
    wide = w if callable(w) else (lambda _t: w)
    left, right, m = [], [], len(pts)
    for i, p in enumerate(pts):
        d = Vector(pts[min(m - 1, i + 1)]) - Vector(pts[max(0, i - 1)])
        n = Vector((-d.y, d.x)).normalized() * (wide(i / (m - 1)) / 2)
        left.append(tuple(Vector(p) + n))
        right.append(tuple(Vector(p) - n))
    return left + right[::-1]


def dense(poly, step):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        n = max(1, math.ceil(math.dist(p, q) / step))
        out += [(lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)) for k in range(n)]
    clean = []
    for p in out:
        if not clean or math.dist(p, clean[-1]) > 5e-4:
            clean.append(p)
    return clean[:-1] if len(clean) > 1 and math.dist(clean[0], clean[-1]) < 5e-4 else clean


def triangulate(outline, holes, step):
    """Triángulos de un contorno con agujeros, con puntos dentro para que siga la curva."""
    loops = [dense(outline, step)] + [dense(h, step) for h in holes]
    pts, edges, rims = [], [], []
    for loop in loops:
        k = len(pts)
        pts += loop
        ring = [(k + i, k + (i + 1) % len(loop)) for i in range(len(loop))]
        edges += ring
    xs, ys = [p[0] for p in loops[0]], [p[1] for p in loops[0]]
    if not holes or len(holes) < 6:
        x = min(xs) + step * 0.5
        row = 0
        while x < max(xs):
            y = min(ys) + step * (0.5 if row % 2 else 0.25)
            while y < max(ys):
                if within(loops[0], x, y) and not any(within(h, x, y) for h in loops[1:]) and all(math.dist((x, y), p) > step * 0.45 for loop in loops for p in loop):
                    pts.append((x, y))
                y += step
            x += step * 0.87
            row += 1
    out, _e, faces, _a, _b, _c = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6)
    out = [tuple(v) for v in out]
    keep = []
    for f in faces:
        cx, cy = (sum(out[i][k] for i in f) / 3 for k in (0, 1))
        if within(loops[0], cx, cy) and not any(within(h, cx, cy) for h in loops[1:]):
            keep.append(tuple(f))
    count = {}
    for f in keep:
        for e in zip(f, f[1:] + f[:1]):
            count[tuple(sorted(e))] = (count.get(tuple(sorted(e)), (0, None))[0] + 1, e)
    rims = [e for n, e in count.values() if n == 1]
    return out, keep, rims


# ------------------------------------------------------------------ mallas
class Stock:
    """Todo lo que se va haciendo, por pieza y material, ya con sus normales."""

    def __init__(self):
        self.parts = {}

    def add(self, node, mat, verts, faces, normals):
        """`normals`: una por esquina de cada cara."""
        part = self.parts.setdefault(node, {'v': [], 'f': [], 'n': [], 'm': []})
        k = len(part['v'])
        part['v'] += [tuple(v) for v in verts]
        part['f'] += [tuple(k + i for i in f) for f in faces]
        part['n'] += [tuple(n) for face in normals for n in face]
        part['m'] += [mat] * len(faces) if isinstance(mat, str) else list(mat)

    def take(self, node, *objects):
        """Recoge objetos ya hechos de Blender y los quita de la escena."""
        for o in objects:
            o.data.transform(o.matrix_world)
            verts = [(v.co.x, v.co.z, -v.co.y) for v in o.data.vertices]
            loops = o.data.corner_normals
            faces, normals, mats = [], [], []
            for p in o.data.polygons:
                faces.append(tuple(p.vertices))
                normals.append([(loops[i].vector.x, loops[i].vector.z, -loops[i].vector.y) for i in p.loop_indices])
                mats.append(o.data.materials[p.material_index].name)
            self.add(node, mats, verts, faces, normals)
            bpy.data.objects.remove(o)

    def build(self, pivots, shift):
        made = {}
        for node, part in self.parts.items():
            origin = Vector(pivots.get(node, (0, 0, 0)))
            mesh = bpy.data.meshes.new(node)
            mesh.from_pydata([bl(Vector(v) - origin) for v in part['v']], [], part['f'])
            names = sorted(set(part['m']))
            for name in names:
                mesh.materials.append(MAT[name])
            mesh.polygons.foreach_set('material_index', [names.index(m) for m in part['m']])
            mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
            mesh.normals_split_custom_set([bl(n) for n in part['n']])
            mesh.validate()
            obj = bpy.data.objects.new(node, mesh)
            bpy.context.collection.objects.link(obj)
            obj.location = bl(origin + Vector((0, 0 if node.startswith(('Wheel', 'Caliper')) else shift, 0)))
            if node not in pivots:
                mesh.transform(__import__('mathutils').Matrix.Translation(obj.location))
                obj.location = (0, 0, 0)
            made[node] = obj
        return made


def solid(name, verts, faces, mats):
    """Malla cerrada para restar; una lista de materiales, uno por cara."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([bl(v) for v in verts], [], faces)
    names = sorted(set(mats))
    for n in names:
        mesh.materials.append(MAT[n])
    mesh.polygons.foreach_set('material_index', [names.index(m) for m in mats])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.00005)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


class Body:
    """La piel de un coche y todo lo que se le recorta o se le pega."""

    def __init__(self, spec, sculpt=None):
        self.S = spec
        self.sculpt = sculpt
        self.lines = {k: (curve(spec[k][0]), curve(spec[k][1])) for k in ('sill', 'side', 'shoulder', 'belt', 'rail')}
        self.top = curve(spec['centre'])
        self.floor = curve(spec.get('floor', 0.16))
        self.round = dict({'sill': 0.05, 'side': 0.16, 'shoulder': 0.05, 'belt': 0.02, 'rail': 0.05}, **spec.get('round', {}))
        self.stock = Stock()
        self.cutters = []
        self.rear, self.front = spec['ends']
        self.loft()

    # ................................................................ la piel
    def section(self, z):
        """Media sección, del centro del suelo al centro del techo."""
        yf = self.floor(z)
        L = {k: (x(z), y(z)) for k, (x, y) in self.lines.items()}
        sill = L['sill']
        pts = [((0, yf), 0), ((sill[0] - 0.09, yf), 0.03)] + [(L[k], self.round[k]) for k in ('sill', 'side', 'shoulder', 'belt', 'rail')]
        counts = [3, 2, 7, 5, 2, 7]
        ends = []
        for i, (p, r) in enumerate(pts):
            p = Vector(p)
            if i == 0:
                ends.append((p, p, p))
                continue
            a = Vector(pts[i - 1][0])
            b = Vector(pts[i + 1][0]) if i + 1 < len(pts) else Vector((p.x * 0.75, lerp(p.y, self.top(z), 0.44)))
            la, lb = max((a - p).length, 1e-6), max((b - p).length, 1e-6)
            cut = min(r, la * 0.46, lb * 0.46)
            ends.append((p + (a - p) / la * cut, p, p + (b - p) / lb * cut))
        out = [tuple(ends[0][0])]
        for i in range(1, len(ends)):
            a, b = ends[i - 1][2], ends[i][0]
            for k in range(1, counts[i - 1] + 1):
                out.append(tuple(a.lerp(b, k / counts[i - 1])))
            s, p, e = ends[i]
            for k in range(1, 5):
                t = k / 4
                out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t))
        # Techo o capó: arco con la cumbre en el centro.
        s, yc = ends[-1][2], self.top(z)
        for k in range(1, 11):
            t = k / 10
            out.append((s.x * (1 - t), yc - (yc - s.y) * (1 - t) ** 2.1))
        return out

    def loft(self):
        S = self.S
        cuts = sorted({round(float(v), 4) for x, y in self.lines.values() for c in (x, y) if isinstance(c, Curve) for v in c.x} | {round(float(v), 4) for v in self.top.x} | {self.rear, self.front})
        cuts = [z for z in cuts if self.rear <= z <= self.front]
        e = S.get('edge', (0.05, 0.05))
        rows = []
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 0.004:
                continue
            far = max(math.dist(p + (a,), q + (b,)) for p, q in zip(self.section(a), self.section(b)))
            n = max(1, math.ceil(far / 0.062))
            rows += [lerp(a, b, k / n) for k in range(n)]
        rows.append(self.front)
        for end, size in ((self.rear, e[0]), (self.front, e[1])):
            way = 1 if end == self.rear else -1
            rows = [z for z in rows if abs(z - end) > size or z == end]
            rows += [end + way * size * (1 - math.cos(k / 5 * math.pi / 2)) for k in range(1, 6)]
        rows = sorted(rows)
        sections = []
        for z in rows:
            pts = self.section(z)
            for end, size in ((self.rear, e[0]), (self.front, e[1])):
                d = abs(z - end)
                if d < size:
                    q = size * (1 - math.sqrt(max(0, 1 - ((size - d) / size) ** 2)))
                    wide, high, low = max(p[0] for p in pts), max(p[1] for p in pts), pts[0][1]
                    mid = (high + low) / 2
                    pts = [(x * (1 - q / wide), mid + (y - mid) * (1 - 2 * q / (high - low))) for x, y in pts]
            sections.append(pts)
        m = len(sections[0])
        self.columns = m
        half = []
        # Tapas de los extremos, por anillos hacia el eje.
        CAP = 12
        for k in range(CAP):
            t = k / CAP
            half.append(([(x * t, y) for x, y in sections[0]], rows[0]))
        half += list(zip(sections, rows))
        for k in range(CAP - 1, -1, -1):
            t = k / CAP
            half.append(([(x * t, y) for x, y in sections[-1]], rows[-1]))
        verts, faces = [], []
        for pts, z in half:
            for s in (1, -1):
                verts += [self.shape((s * x, y, z)) for x, y in pts]
        for j in range(len(half) - 1):
            for side in (0, 1):
                a, b = (2 * j + side) * m, (2 * j + 2 + side) * m
                for i in range(m - 1):
                    q = (a + i, a + i + 1, b + i + 1, b + i)
                    faces.append(q if side else q[::-1])
        # Suelda el eje y las tapas.
        keys, index, clean = {}, [], []
        for v in verts:
            key = tuple(round(c * 5000) for c in v)
            if key not in keys:
                keys[key] = len(clean)
                clean.append(v)
            index.append(keys[key])
        polys = []
        for f in faces:
            g = []
            for i in f:
                if index[i] not in g:
                    g.append(index[i])
            if len(g) == 4:
                # La diagonal corta.
                p = [Vector(clean[i]) for i in g]
                polys += [(g[0], g[1], g[2]), (g[0], g[2], g[3])] if (p[0] - p[2]).length < (p[1] - p[3]).length else [(g[0], g[1], g[3]), (g[1], g[2], g[3])]
            elif len(g) == 3:
                polys.append(tuple(g))
        self.verts, self.faces, self.rows = clean, polys, rows
        v, f = np.array(clean), np.array(polys)
        n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        sums = np.zeros_like(v)
        for k in range(3):
            np.add.at(sums, f[:, k], n)
        self.normals = sums / np.maximum(np.linalg.norm(sums, axis=1, keepdims=True), 1e-12)
        self.bvh = BVHTree.FromPolygons([Vector(p) for p in clean], polys)
        out = self.bvh.ray_cast(Vector((3, 0.6, 0)), Vector((-1, 0, 0)))
        if self.normal(out[0], out[2]).x < 0:
            self.normals *= -1
            self.faces = [g[::-1] for g in polys]
        self.plan()

    def shape(self, p):
        """Curva el morro y la trasera, en planta y de perfil, y aplica lo propio del coche."""
        S = self.S
        x, y, z = p
        for end, key, way in ((self.front, 'nose', 1), (self.rear, 'tail', -1)):
            if key not in S:
                continue
            reach, bow, power, profile = S[key]
            k = smooth(end - way * reach, end, z) if way > 0 else smooth(-(end + reach), -end, -z)
            if k > 0:
                z -= way * k * (bow * (abs(x) / 0.9) ** power - curve(profile)(y))
        if self.sculpt:
            x, y, z = self.sculpt(x, y, z)
        return (x, y, z)

    def normal(self, at, face):
        a, b, c = (Vector(self.verts[i]) for i in self.faces[face])
        v0, v1, v2 = b - a, c - a, at - a
        d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
        den = d00 * d11 - d01 * d01
        if abs(den) < 1e-14:
            return Vector(self.normals[self.faces[face][0]])
        v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        n = sum((Vector(self.normals[i]) * k for i, k in zip(self.faces[face], (1 - v - w, v, w))), Vector())
        return n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))

    def plan(self):
        """Planta del coche, para medir de lado a lado doblando la esquina."""
        wide, r = self.S.get('wrap', (0.88, 0.42))
        self.wrap = {}
        for key, end, way in (('F', self.front, 1), ('R', self.rear, -1)):
            pts = [(0, end)] + [(wide - r + math.sin(k / 12 * math.pi / 2) * r, end - way * (r - math.cos(k / 12 * math.pi / 2) * r)) for k in range(13)] + [(wide, end - way * 1.4)]
            far = [0]
            for a, b in zip(pts, pts[1:]):
                far.append(far[-1] + math.dist(a, b))
            turn = [0, 0] + [k / 12 * math.pi / 2 for k in range(1, 13)] + [math.pi / 2]
            self.wrap[key] = (far, pts, turn, way)

    def at(self, space, u, v):
        """Punto de la piel y su normal. Espacios: S costado (z, y); T planta (x, z); F y R morro y trasera (recorrido, y); f y r, de frente (x, y)."""
        if space == 'S':
            o, d = Vector((2.5, v, u)), Vector((-1, 0, 0))
        elif space == 'T':
            o, d = Vector((u, 4, v)), Vector((0, -1, 0))
        elif space == 'f':
            o, d = Vector((u, v, 5)), Vector((0, 0, -1))
        elif space == 'r':
            o, d = Vector((u, v, -5)), Vector((0, 0, 1))
        else:
            far, pts, turn, way = self.wrap[space]
            s = min(abs(u), far[-1])
            i = max(0, min(len(far) - 2, int(np.searchsorted(far, s, 'right')) - 1))
            t = (s - far[i]) / max(far[i + 1] - far[i], 1e-9)
            x, z, a = lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t), lerp(turn[i], turn[i + 1], t)
            sign = 1 if u >= 0 else -1
            d = Vector((-math.sin(a) * sign, 0, -way * math.cos(a)))
            o = Vector((x * sign, v, z)) - d * 0.8
        hit = self.bvh.ray_cast(o, d)
        if hit[0] is None:
            hit = self.bvh.find_nearest(o + d * (2.0 if space in 'ST' else 0.8 if space in 'FR' else 3))
        return hit[0], self.normal(hit[0], hit[2])

    # ........................................................ pegar y recortar
    def sheet(self, space, outline, mat, off=0.004, holes=(), step=0.05, skirt=0.006, node='CarBody', mirror=False, edge=None):
        """Pieza que sigue la piel, `off` metros por fuera, con canto de `skirt` metros."""
        pts, tris, rims = triangulate(outline, holes, step)
        lift = off if callable(off) else (lambda _u, _v: off)
        spots = [self.at(space, *p) for p in pts]
        top = [p + n * lift(*uv) for (p, n), uv in zip(spots, pts)]
        for s in (1, -1) if mirror else (1,):
            flip = lambda p: Vector((p[0] * s, p[1], p[2]))
            verts, faces, normals = [flip(p) for p in top], [], []
            for f in tris:
                a, b, c = (verts[i] for i in f)
                f = f if (b - a).cross(c - a).dot(flip(spots[f[0]][1])) > 0 else f[::-1]
                faces.append(f)
                normals.append([flip(spots[i][1]) for i in f])
            self.stock.add(node, mat, verts, faces, normals)
            if skirt:
                verts, faces, normals = [], [], []
                for i, j in rims:
                    mid = Vector((sum(pts[k][0] for k in (i, j)) / 2, sum(pts[k][1] for k in (i, j)) / 2))
                    a, b = flip(top[i]), flip(top[j])
                    c, d = b - flip(spots[j][1]) * skirt, a - flip(spots[i][1]) * skirt
                    n = (b - a).cross(d - a)
                    n = n.normalized() if n.length > 1e-12 else Vector((0, 1, 0))
                    # Hacia fuera de la pieza.
                    inner = next((sum((Vector(pts[k]) for k in f), Vector((0, 0))) / 3 for f in tris if i in f and j in f), mid)
                    way = Vector((mid.x - inner.x, mid.y - inner.y))
                    q, _ = self.at(space, mid.x + way.x * 0.2, mid.y + way.y * 0.2)
                    if n.dot(flip(q) - (a + b) / 2) < 0:
                        n = -n
                        quad = [a, d, c, b]
                    else:
                        quad = [a, b, c, d]
                    k = len(verts)
                    verts += quad
                    g = (k, k + 1, k + 2, k + 3)
                    if (verts[k + 1] - verts[k]).cross(verts[k + 2] - verts[k]).dot(n) < 0:
                        g = g[::-1]
                    faces.append(g)
                    normals.append([n] * 4)
                self.stock.add(node, edge or mat, verts, faces, normals)

    def carve(self, space, outline, depth, floor='Gap', wall='Trim', step=0.06, mirror=False, out=0.05):
        """Hueco que sigue la piel: `depth` metros de hondo."""
        pts, tris, rims = triangulate(outline, (), step)
        spots = [self.at(space, *p) for p in pts]
        deep = depth if callable(depth) else (lambda _u, _v: depth)
        for s in (1, -1) if mirror else (1,):
            flip = lambda p: (p[0] * s, p[1], p[2])
            n = len(pts)
            verts = [flip(p + m * out) for p, m in spots] + [flip(p - m * deep(*uv)) for (p, m), uv in zip(spots, pts)]
            faces = [tuple(f) for f in tris] + [tuple(i + n for i in f) for f in tris] + [(i, j, j + n, i + n) for i, j in rims]
            self.cutters.append(solid('cut', verts, faces, [wall] * len(tris) + [floor] * len(tris) + [wall] * len(rims)))

    def cut_box(self, a, b, mat='Trim'):
        (x0, y0, z0), (x1, y1, z1) = a, b
        v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        f = [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)]
        self.cutters.append(solid('cut', v, f, [mat] * 6))

    def cut_well(self, z, y, r, inner=0.52, mat='Gap', seg=48):
        for s in (1, -1):
            v = [(s * x, y + math.sin(i / seg * math.tau) * r, z + math.cos(i / seg * math.tau) * r) for x in (inner, 1.4) for i in range(seg)]
            f = [tuple(range(seg)), tuple(range(seg, 2 * seg))] + [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
            self.cutters.append(solid('cut', v, f, [mat] * len(f)))
            # Forro del paso: el hueco del habitáculo lo atraviesa y sin él se vería el interior.
            deep, rr = s * (inner - 0.006), r - 0.004
            v, f, n = [], [], []
            low = math.asin(max(-0.4, min(0.4, (0.245 - y) / rr)))
            turns = [lerp(low, math.pi - low, i / 20) for i in range(21)]
            for i, a in enumerate(turns):
                q = Vector((0, y + math.sin(a) * rr, z + math.cos(a) * rr))
                hit = self.at('S', q.z, max(q.y, 0.24))[0].x - 0.035
                v += [(deep, q.y, q.z), (s * max(inner + 0.02, min(hit, 1.2)), q.y, q.z)]
            for i in range(20):
                g = (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)
                m = Vector((0, -math.sin((turns[i] + turns[i + 1]) / 2), -math.cos((turns[i] + turns[i + 1]) / 2)))
                a, b, c = (Vector(v[k]) for k in g[:3])
                f.append(g if (b - a).cross(c - a).dot(m) > 0 else g[::-1])
                n.append([m] * 4)
            v.append((deep, y, z))
            for i in range(20):
                g = (40 + 2, 2 * i, 2 * i + 2)
                a, b, c = (Vector(v[k]) for k in g)
                f.append(g if (b - a).cross(c - a).x * s > 0 else g[::-1])
                n.append([Vector((s, 0, 0))] * 3)
            self.stock.add('CarBody', mat, v, f, n)

    def hollow(self, z0, z1, low, skin=0.045, most=0.80):
        """Vacía el habitáculo; `low(z)` es hasta dónde baja."""
        low = curve(low)
        rows = [z for z in self.rows if z0 < z < z1]
        rows = [z0] + rows + [z1]
        rings = []
        for z in rows:
            ring = []
            for x, y in self.section(z):
                p = Vector(self.shape((x, y, z)))
                _, n, face, _ = self.bvh.find_nearest(p)
                n = self.normal(p, face)
                q = p - n * skin
                ring.append((max(0.0, min(most, q.x)) if x > 1e-6 else 0.0, max(q.y, low(z)), z if z in (z0, z1) else q.z))
            ring[0] = (0.0, low(z), ring[0][2])
            rings.append(ring)
        m = len(rings[0])
        verts, faces = [], []
        for ring in rings:
            verts += ring + [(-x, y, z) for x, y, z in ring]
        for j in range(len(rings) - 1):
            for side in (0, 1):
                a, b = (2 * j + side) * m, (2 * j + 2 + side) * m
                faces += [(a + i, a + i + 1, b + i + 1, b + i) for i in range(m - 1)]
        for j in (0, len(rings) - 1):
            a = 2 * j * m
            faces += [(a + i, a + i + 1, a + m + i + 1, a + m + i) for i in range(m - 1)]
        self.cutters.append(solid('cabin', verts, faces, ['Interior'] * len(faces)))

    def seam(self, space, pts, r=0.0036, mat='Gap', mirror=False, off=-0.0008, node='CarBody', step=0.045):
        """Junta entre dos chapas."""
        line = []
        for p, q in zip(pts, pts[1:]):
            n = max(1, math.ceil(math.dist(p, q) / step))
            line += [(lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)) for k in range(n)]
        line.append(pts[-1])
        spots = [p + n * off for p, n in (self.at(space, *uv) for uv in line)]
        for s in (1, -1) if mirror else (1,):
            self.stock.take(node, tube('seam', [(p.x * s, p.y, p.z) for p in spots], r, mat, sides=5))

    def strip(self, space, pts, w, mat, off=0.006, skirt=0.008, mirror=False, node='CarBody', step=0.04, edge=None):
        self.sheet(space, ribbon(pts, w), mat, off, (), step, skirt, node, mirror, edge)

    def lattice(self, space, outline, cells, mat='Trim', off=-0.012, skirt=0.012, node='CarBody', edge=0.008):
        """Rejilla: una placa con un agujero por celda, recortada al contorno (convexo)."""
        inner = grow(outline, -edge)
        k = 1 if area(inner) > 0 else -1
        holes = []
        for cell in cells:
            for p, q in zip(inner, inner[1:] + inner[:1]):
                a, b = (q[1] - p[1]) * k, -(q[0] - p[0]) * k
                cell = clip(cell, a, b, a * p[0] + b * p[1])
                if len(cell) < 3:
                    break
            if len(cell) >= 3 and abs(area(cell)) > 5e-5:
                holes.append(cell)
        self.sheet(space, grow(outline, 0.003), mat, off, holes, 0.5, skirt, node)

    # ................................................................ acabado
    def finish(self):
        """Recorta todo de una vez y devuelve a la piel sus normales de antes."""
        mats = ['Gap' if (Vector(self.normals[f[0]]).y < -0.9 and self.verts[f[0]][1] < 0.3) else 'Paint' for f in self.faces]
        shell = solid('shell', self.verts, self.faces, mats)
        group = bpy.data.collections.new('cutters')
        bpy.context.scene.collection.children.link(group)
        for c in self.cutters:
            group.objects.link(c)
        mod = shell.modifiers.new('cut', 'BOOLEAN')
        mod.operand_type, mod.collection, mod.operation, mod.solver = 'COLLECTION', group, 'DIFFERENCE', 'EXACT'
        mod.material_mode = 'TRANSFER'
        mod.use_self = True
        bpy.context.view_layer.objects.active = shell
        bpy.ops.object.modifier_apply(modifier='cut')
        for c in self.cutters:
            bpy.data.objects.remove(c)
        bpy.data.collections.remove(group)
        bpy.ops.object.select_all(action='DESELECT')
        shell.select_set(True)
        bpy.context.view_layer.objects.active = shell
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=0.0002)
        bpy.ops.mesh.dissolve_degenerate(threshold=0.0002)
        bpy.ops.mesh.quads_convert_to_tris()
        bpy.ops.object.mode_set(mode='OBJECT')
        print('carrocería', len(shell.data.polygons))
        # Menos triángulos donde no se nota; las normales salen luego de la piel fina.
        less = shell.modifiers.new('less', 'DECIMATE')
        less.ratio = self.S.get('keep', 0.34)
        bpy.ops.object.modifier_apply(modifier='less')
        finish(shell, 32, recalc=False)
        mesh = shell.data
        verts = [Vector((v.co.x, v.co.z, -v.co.y)) for v in mesh.vertices]
        near = []
        for p in verts:
            q, _n, face, far = self.bvh.find_nearest(p)
            near.append(self.normal(q, face) if far < 0.0025 else None)
        loops = mesh.corner_normals
        faces, normals, names = [], [], []
        for poly in mesh.polygons:
            n = Vector((poly.normal.x, poly.normal.z, -poly.normal.y))
            name = mesh.materials[poly.material_index].name
            faces.append(tuple(poly.vertices))
            names.append(name)
            skin = name in ('Paint', 'Gap') and all(near[i] is not None and near[i].dot(n) > 0.55 for i in poly.vertices)
            normals.append([near[i] if skin else Vector((loops[k].vector.x, loops[k].vector.z, -loops[k].vector.y)) for i, k in zip(poly.vertices, poly.loop_indices)])
        self.stock.add('CarBody', names, verts, faces, normals)
        bpy.data.objects.remove(shell)
