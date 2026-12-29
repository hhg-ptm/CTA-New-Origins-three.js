"""Coches de gama alta, modelados con las superficies de tools/carroceria.py.

    blender -b -P tools/create_premium.py -- <modelo> [vista_previa.png]

Escribe `public/models/<modelo>.glb`. Las proporciones salen de las medidas
publicadas de coches de cada clase; marcas, escudos y nombres son inventados.
Mismos nombres de piezas y de materiales que tools/create_car.py, y el volante y
los asientos en el mismo sitio, para que el juego los trate a todos igual.

Las cotas van sin `lift`: el conductor siempre se sienta a la misma altura y
luego se sube o se baja la carrocería entera. Las ruedas van en cotas reales.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from modelado import MAT, bl, dust, lerp, material, rbox, tube  # noqa: E402
from carroceria import Body, Curve, area, clip, curve, dense, flowing, grow, ribbon, rounded, smooth, triangulate, within  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
KIND, PREVIEW = ARGS[0], ARGS[1] if len(ARGS) > 1 else None
OUT = Path(__file__).parent.parent / 'public' / 'models' / f'{KIND}.glb'

for name in ('Paint', 'Trim', 'Rim'):
    bpy.data.materials.remove(MAT[name])
MAT['Paint'] = material('Paint', (0.33, 0.085, 0.06), 0.24, 0.25)
MAT['Gloss'] = material('Gloss', (0.010, 0.010, 0.011), 0.12, 0.1)
MAT['Trim'] = material('Trim', (0.018, 0.019, 0.021), 0.55)
MAT['Satin'] = material('Satin', (0.40, 0.41, 0.42), 0.38, 0.85)
MAT['Disc'] = material('Disc', (0.30, 0.30, 0.31), 0.35, 0.9)
MAT['Caliper'] = material('Caliper', (0.52, 0.02, 0.015), 0.35)
MAT['Carpet'] = material('Carpet', (0.03, 0.03, 0.032), 0.95)
MAT['Screen'] = material('Screen', (0.015, 0.05, 0.075), 0.15)
MAT['Badge'] = material('Badge', (0.55, 0.56, 0.58), 0.2, 0.95)
MAT['Rim'] = material('Rim', (0.42, 0.43, 0.44), 0.28, 0.85)
MAT['PlateBlue'] = material('PlateBlue', (0.02, 0.06, 0.35), 0.5)
MAT['Tan'] = material('Tan', (0.30, 0.135, 0.06), 0.7)
MAT['Red'] = material('Red', (0.45, 0.02, 0.015), 0.45)
MAT['Accent'] = material('Accent', (0.75, 0.20, 0.02), 0.35)


def quad(a, b, c, d):
    return [a, b, c, d]


def dome(space_body, node, at, normal, r, mat, bulge=0.35, seg=20, ring=None):
    """Lente o emblema redondo, abombado, mirando hacia `normal`."""
    n = Vector(normal).normalized()
    u = n.cross(Vector((0, 1, 0))).normalized()
    w = u.cross(n)
    rows = 5
    v, f, nn = [], [], []
    for j in range(rows + 1):
        t = j / rows
        for i in range(seg):
            a = i / seg * math.tau
            v.append(Vector(at) + (u * math.cos(a) + w * math.sin(a)) * r * t + n * (bulge * r * (1 - t * t)))
    slope = lambda i, j: (n + (u * math.cos(i / seg * math.tau) + w * math.sin(i / seg * math.tau)) * (2 * bulge * j / rows)).normalized()
    for j in range(rows):
        for i in range(seg):
            g = [(i, j), ((i + 1) % seg, j), ((i + 1) % seg, j + 1), (i, j + 1)]
            if j == 0:
                g = g[1:]
            k = [b * seg + a for a, b in g]
            if (v[k[1]] - v[k[0]]).cross(v[k[2]] - v[k[0]]).dot(n) < 0:
                g, k = g[::-1], k[::-1]
            f.append(tuple(k))
            nn.append([slope(*q) for q in g])
    space_body.stock.add(node, mat, v, f, nn)
    if ring:
        width, kind = ring
        space_body.stock.take(node, tube('ring', [tuple(Vector(at) + (u * math.cos(i / seg * math.tau) + w * math.sin(i / seg * math.tau)) * (r + width / 2)) for i in range(seg)], width / 2, kind, True, 6))


# ----------------------------------------------------------------- ruedas
class Wheel:
    """Rueda con su llanta, disco y pinza. `r` es el radio del neumático, `rim` el de la llanta y `w` el ancho."""

    def __init__(self, r, rim, w, design, face='Rim', side='Gloss', caliper=True, chunky=False, lip='Rim', cap='Gloss'):
        self.__dict__.update(locals())

    def lathe(self, stock, node, profile, mat, seg=40, smooth_all=True):
        v, f, n = [], [], []
        pts = [Vector((x, r)) for r, x in profile]
        ns = []
        for i in range(len(pts)):
            d = pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]
            m = Vector((d.y, -d.x))
            ns.append(m.normalized() if m.length > 1e-9 else Vector((1, 0)))
        out = 1 if sum(p.dot(q) for p, q in zip([Vector((p.x, p.y - self.r * 0.62)) for p in pts], ns)) >= 0 else -1
        for x, r in pts:
            for i in range(seg):
                a = i / seg * math.tau
                v.append(Vector((x, math.sin(a) * r, math.cos(a) * r)))
        for j in range(len(pts) - 1):
            seg_n = Vector((pts[j + 1].y - pts[j].y, -(pts[j + 1].x - pts[j].x)))
            if seg_n.length < 1e-9:
                continue
            seg_n.normalize()
            pick = [ns[k] if ns[k].dot(seg_n) > 0.75 else seg_n for k in (j, j + 1)]
            for i in range(seg):
                g = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                nn = []
                for jj, ii in g:
                    a = ii / seg * math.tau
                    m = pick[jj - j] * out
                    nn.append(Vector((m.x, math.sin(a) * m.y, math.cos(a) * m.y)))
                k = [jj * seg + ii % seg for jj, ii in g]
                if (v[k[1]] - v[k[0]]).cross(v[k[2]] - v[k[0]]).dot(nn[0]) < 0:
                    k, nn = k[::-1], nn[::-1]
                f.append(tuple(k))
                n.append(nn)
        stock.add(node, mat, v, f, n)

    def plate(self, stock, node, poly, dish, mat, thick=0.022, side=None, holes=(), step=0.05):
        """Pieza plana de la llanta, abombada según `dish(r)`."""
        pts, tris, rims = triangulate(poly, holes, step)
        x = lambda p: dish(math.hypot(*p))
        e = 0.004
        nrm = lambda p: Vector((1, *(-(dish(math.hypot(*p) + e) - dish(max(0, math.hypot(*p) - e))) / (2 * e) * c / max(math.hypot(*p), 1e-6) for c in (p[1], p[0])))).normalized()
        v = [Vector((x(p), p[1], p[0])) for p in pts]
        f, n = [], []
        for t in tris:
            a, b, c = (v[i] for i in t)
            t = t if (b - a).cross(c - a).x > 0 else t[::-1]
            f.append(t)
            n.append([nrm(pts[i]) for i in t])
        stock.add(node, mat, v, f, n)
        v, f, n = [], [], []
        inner = {}
        for t in tris:
            for q in ((0, 1), (1, 2), (2, 0)):
                inner[frozenset((t[q[0]], t[q[1]]))] = t
        for i, j in rims:
            t = inner[frozenset((i, j))]
            cen = sum((Vector(pts[k]) for k in t), Vector((0, 0))) / 3
            mid = (Vector(pts[i]) + Vector(pts[j])) / 2
            a, b = Vector((x(pts[i]), pts[i][1], pts[i][0])), Vector((x(pts[j]), pts[j][1], pts[j][0]))
            d = Vector((-thick, 0, 0))
            way = Vector((0, mid.y - cen.y, mid.x - cen.x))
            m = (b - a).cross(d)
            m = m.normalized() if m.length > 1e-12 else way.normalized()
            if m.dot(way) < 0:
                m = -m
            g = [a, b, b + d, a + d]
            if (g[1] - g[0]).cross(g[2] - g[0]).dot(m) < 0:
                g = g[::-1]
            k = len(v)
            v += g
            f.append((k, k + 1, k + 2, k + 3))
            n.append([m] * 4)
        stock.add(node, side or mat, v, f, n)

    def build(self, stock, node, right):
        temp = type(stock)()
        r, k, w = self.r, self.rim, self.w / 2
        b = r - k
        if self.chunky:
            tread = [(r - 0.012, -w * 0.86), (r, -w * 0.80), (r, -w * 0.40), (r - 0.010, -w * 0.38), (r - 0.010, -w * 0.28), (r, -w * 0.26), (r, w * 0.26), (r - 0.010, w * 0.28), (r - 0.010, w * 0.38), (r, w * 0.40), (r, w * 0.80), (r - 0.012, w * 0.86)]
        else:
            tread = [(r - 0.006, -w * 0.84), (r, -w * 0.72)]
            for g in (-0.42, -0.12, 0.18, 0.48):
                tread += [(r, w * g), (r - 0.008, w * g + 0.001), (r - 0.008, w * g + 0.008), (r, w * g + 0.009)]
            tread += [(r, w * 0.72), (r - 0.006, w * 0.84)]
        self.lathe(temp, node, [(k - 0.004, -w * 0.80), (k + b * 0.30, -w * 0.98), (k + b * 0.62, -w), *tread, (k + b * 0.62, w), (k + b * 0.45, w * 0.995), (k + b * 0.43, w * 0.975), (k + b * 0.22, w * 0.95), (k + 0.006, w * 0.86), (k - 0.004, w * 0.80)], 'Tyre')
        if self.chunky:
            for i in range(30):
                for s in (-1, 1):
                    a = (i + (0.5 if s > 0 else 0)) / 30 * math.tau
                    o = rbox('knob', (w * 0.30, 0.018, 0.045), (0, 0, 0), 'Tyre', 0.004, seg=1)
                    o.data.transform(Matrix.Translation(bl((s * w * 0.84, r - 0.004, 0))))
                    o.data.transform(Matrix.Rotation(a, 4, 'X'))
                    temp.take(node, o)
        # Garganta, labio y fondo.
        self.lathe(temp, node, [(k + 0.004, w * 0.83), (k - 0.002, w * 0.875), (k - 0.012, w * 0.86), (k - 0.016, w * 0.76), (k - 0.022, w * 0.30), (k - 0.022, -w * 0.80)], self.lip)
        self.lathe(temp, node, [(k - 0.02, -w * 0.72), (0.0005, -w * 0.66)], 'Gap', 24)
        # Disco ventilado y campana.
        d = k * 0.80
        self.lathe(temp, node, [(d, w * 0.02), (d, w * 0.10), (d * 0.60, w * 0.10), (d * 0.52, w * 0.22), (0.0005, w * 0.22)], 'Disc', 40)
        self.design(self, temp, node, k, w)
        for name, part in temp.parts.items():
            flip = (lambda p: (-p[0], p[1], p[2])) if right else (lambda p: p)
            i = 0
            nn = []
            for face in part['f']:
                nn.append([flip(q) for q in part['n'][i:i + len(face)]])
                i += len(face)
            f = [g[::-1] for g in part['f']] if right else part['f']
            nn = [g[::-1] for g in nn] if right else nn
            stock.add(name, part['m'], [flip(p) for p in part['v']], f, nn)
        if self.caliper:
            s = -1 if right else 1
            arc = lambda rr, a: (rr * math.cos(a), rr * math.sin(a))
            poly = [arc(d * 1.06, math.radians(q)) for q in range(-28, 29, 8)] + [arc(d * 0.66, math.radians(q)) for q in range(24, -25, -8)]
            temp = type(stock)()
            self.plate(temp, 'c', rounded(poly, 0.012), lambda _r: w * 0.34, 'Caliper', w * 0.45)
            part, i, nn = temp.parts['c'], 0, []
            flip = lambda p: (s * p[0], p[1], p[2])
            for face in part['f']:
                nn.append([flip(q) for q in part['n'][i:i + len(face)]])
                i += len(face)
            f = [g[::-1] for g in part['f']] if right else part['f']
            nn = [g[::-1] for g in nn] if right else nn
            stock.add(node.replace('Wheel', 'Caliper'), part['m'], [flip(p) for p in part['v']], f, nn)


def polar(r, a):
    return (r * math.cos(a), r * math.sin(a))


def hub(self, st, node, k, w, x, r=0.055, bolts=5):
    self.lathe(st, node, [(r + 0.018, x - 0.03), (r + 0.012, x - 0.004), (r, x + 0.002), (r * 0.62, x - 0.002)], self.face, 32)
    self.lathe(st, node, [(r * 0.62, x), (r * 0.58, x + 0.006), (r * 0.3, x + 0.009), (0.0005, x + 0.010)], self.cap, 24)
    for i in range(bolts):
        a = (i + 0.5) / bolts * math.tau
        y, z = math.sin(a) * r * 0.86, math.cos(a) * r * 0.86
        st.take(node, tube('bolt', [(x - 0.01, y, z), (x + 0.003, y, z)], 0.006, 'Gap', sides=6))


def spokes(count, shape, dish, thick=0.03, r=0.055, mats=None):
    """Llanta de `count` radios; `shape(k)` da los contornos de uno, en polares (radio relativo, ángulo relativo a su sector)."""
    def design(self, st, node, k, w):
        x = lambda q: w * dish(min(1, q / k))
        for i in range(count):
            for j, poly in enumerate(shape):
                pts = [polar(rr * (k - 0.012), (i + aa) / count * math.tau) for rr, aa in poly]
                pts = pts if area(pts) > 0 else pts[::-1]
                face = mats[j] if mats else self.face
                off = 0 if not mats or face == self.face else -0.006
                self.plate(st, node, rounded(pts, 0.006, 2), lambda q, o=off: x(q) + o, face, thick, self.side)
        hub(self, st, node, k, w, w * dish(0), r)
    return design


# -------------------------------------------------------------- habitáculo
HUB = Vector((0.34, 0.905, 0.31))


def interior(B, seat='Seat', rows=2, half=0.70, bench=0.0, sport=False, dash_z=0.0, top=0.93, screen=True, back=1.02):
    """Puesto de conducción y asientos. El volante cuelga de su propio eje."""
    st = B.stock
    take = lambda *o: st.take('CarBody', *o)
    take(rbox('dash', (half * 2, 0.15, 0.34), (0, top - 0.10, 0.72 + dash_z), 'Interior', 0.05, (0.10, 0, 0), 3))
    take(rbox('dash-low', (half * 2, 0.26, 0.16), (0, 0.64, 0.78 + dash_z), 'Interior', 0.03))
    take(rbox('dash-line', (half * 1.96, 0.014, 0.01), (0, top - 0.095, 0.548 + dash_z), 'Satin', 0.004, seg=1))
    take(rbox('dash-deep', (half * 1.9, 0.03, 0.30), (0, top - 0.035, 0.93 + dash_z), 'Interior', 0.01, (-0.05, 0, 0)))
    # Cuadro y pantalla central, de una pieza.
    take(rbox('cluster', (0.34, 0.12, 0.02), (0.34, top + 0.012, 0.575 + dash_z), 'Gloss', 0.008, (-0.22, 0, 0)))
    take(rbox('cluster-lit', (0.31, 0.095, 0.004), (0.34, top + 0.012, 0.563 + dash_z), 'Screen', 0.002, (-0.22, 0, 0), 1))
    for x, w in ((0.27, 0.05), (0.41, 0.05), (0.34, 0.03)):
        take(rbox('dial', (w, 0.006, 0.003), (x, top - 0.005, 0.558 + dash_z), 'Dial', 0.001, (-0.22, 0, 0), 1))
    if screen:
        take(rbox('screen', (0.30, 0.16, 0.018), (0, top + 0.0, 0.555 + dash_z), 'Gloss', 0.008, (-0.18, 0, 0)))
        take(rbox('screen-lit', (0.28, 0.14, 0.004), (0, top + 0.0, 0.544 + dash_z), 'Screen', 0.002, (-0.18, 0, 0), 1))
        take(rbox('screen-map', (0.10, 0.10, 0.003), (-0.07, top + 0.0, 0.541 + dash_z), 'Dial', 0.001, (-0.18, 0, 0), 1))
    for x in (-half * 0.88, -0.24, 0.12, half * 0.92):
        take(rbox('vent', (0.13, 0.035, 0.012), (x, top - 0.13, 0.548 + dash_z), 'Gap', 0.006, seg=1))
    # Túnel, palanca, reposabrazos.
    take(rbox('tunnel', (0.20, 0.20, 1.10), (0, 0.34, 0.05), 'Interior', 0.04, seg=3))
    take(rbox('tunnel-top', (0.15, 0.015, 0.50), (0, 0.445, 0.28), 'Gloss', 0.006))
    take(rbox('lever', (0.045, 0.07, 0.05), (0, 0.475, 0.30), 'Satin', 0.016, seg=3))
    take(rbox('armrest', (0.17, 0.08, 0.32), (0, 0.50, -0.20), seat, 0.03, seg=3))
    take(rbox('carpet', (half * 1.9, 0.02, 1.7), (0, 0.285, 0.05), 'Carpet', 0.006, seg=1))
    for x in (-0.34, 0.34):
        take(rbox('seat-base', (0.40, 0.16, 0.50), (x, 0.365, -0.10), seat, 0.06, (-0.10, 0, 0), 3))
        for e in (-1, 1):
            take(rbox('seat-side', (0.085, 0.20, 0.46), (x + e * 0.205, 0.385, -0.10), 'Interior', 0.035, (-0.10, 0, 0), 3))
            take(rbox('back-side', (0.09, 0.50, 0.17), (x + e * 0.195, 0.70, -0.385), 'Interior', 0.04, (-0.22, 0, 0), 3))
        take(rbox('seat-back', (0.36, 0.62, 0.13), (x, 0.72, -0.42), seat, 0.05, (-0.22, 0, 0), 3))
        for i in range(3):
            take(rbox('pleat', (0.30, 0.008, 0.012), (x, 0.60 + i * 0.13, -0.325 - i * 0.029), 'Interior', 0.003, seg=1))
        if sport:
            take(rbox('seat-top', (0.30, 0.22, 0.10), (x, 1.05, -0.495), seat, 0.045, (-0.18, 0, 0), 3))
        else:
            take(rbox('headrest', (0.25, 0.15, 0.10), (x, 1.10, -0.505), seat, 0.045, (-0.15, 0, 0), 3))
            for e in (-0.06, 0.06):
                take(tube('post', [(x + e, 0.98, -0.485), (x + e, 1.06, -0.50)], 0.006, 'Satin', sides=6))
    if rows > 1:
        take(rbox('bench', (back, 0.20, 0.46), (0, 0.42, -1.00 + bench), seat, 0.06, (-0.08, 0, 0), 3))
        take(rbox('bench-back', (back, 0.52, 0.13), (0, 0.74, -1.34 + bench), seat, 0.05, (-0.25, 0, 0), 3))
        for x in (-0.30, 0.30):
            take(rbox('bench-rest', (0.25, 0.12, 0.08), (x, 1.04, -1.42 + bench), seat, 0.03, (-0.2, 0, 0), 3))
    # Guarnecidos de las puertas.
    for s in (-1, 1):
        take(rbox('card', (0.03, 0.40, 0.95), (s * (half + 0.012), 0.66, 0.22), 'Interior', 0.012))
        take(rbox('card-in', (0.012, 0.16, 0.70), (s * (half - 0.006), 0.74, 0.20), seat, 0.005))
        take(rbox('card-rest', (0.07, 0.05, 0.50), (s * (half - 0.03), 0.61, 0.12), 'Interior', 0.02))
        take(rbox('card-pull', (0.012, 0.02, 0.12), (s * (half - 0.018), 0.79, 0.42), 'Satin', 0.004, seg=1))
    # Retrovisor interior, viseras y pedales.
    take(rbox('pedal', (0.07, 0.10, 0.012), (0.24, 0.42, 0.70), 'Satin', 0.004, (0.5, 0, 0)))
    take(rbox('pedal', (0.05, 0.12, 0.012), (0.36, 0.42, 0.70), 'Satin', 0.004, (0.5, 0, 0)))
    # Volante: aro, tres radios y levas.
    axis = Vector((0, 0.42, -0.90)).normalized()
    u, w = Vector((1, 0, 0)), axis.cross(Vector((1, 0, 0)))
    ring = lambda r, a, d=0.0: tuple(HUB + (u * math.cos(a) + w * math.sin(a)) * r + axis * d)
    st.take('Steering', tube('wheel', [ring(0.172, i / 36 * math.tau) for i in range(36)], 0.0155, 'Interior', True, 8))
    boss = rbox('boss', (0.13, 0.085, 0.045), (0, 0, 0), 'Interior', 0.02, seg=3)
    tilt = math.atan2(axis.y, -axis.z)
    boss.data.transform(Matrix.Translation(bl(HUB)) @ Matrix.Rotation(tilt, 4, 'X'))
    st.take('Steering', boss)
    for a in (0, math.pi, math.pi * 1.5 if w.y > 0 else math.pi * 0.5):
        st.take('Steering', tube('arm', [ring(0.05, a), ring(0.165, a)], 0.012, 'Satin', sides=6))
    take(tube('column', [tuple(HUB), tuple(HUB - axis * 0.30)], 0.03, 'Interior', sides=10))


# --------------------------------------------------------------- lo común
def spot(line, y, front=True, lo=None, hi=None):
    """Z en la que una línea (x, y) pasa por la altura `y`, subiendo el parabrisas o bajando la luneta."""
    zs = [lo + (hi - lo) * i / 400 for i in range(401)]
    zs = zs[::-1] if front else zs
    for z in zs:
        if line[1](z) >= y:
            return z
    return zs[-1]


def screens(B, front, back, inset=0.055, rear_space='T', shade=0.05, rear_name='GlassBack', edge='Gloss'):
    """Parabrisas y luneta, siguiendo los montantes. Cada uno: (pie en el centro, arriba en el centro, curva del pie, curva de arriba)."""
    rail = B.lines['rail']
    out = {}
    for name, spec, way in (('GlassFront', front, 1), (rear_name, back, -1)):
        if not spec:
            continue
        foot, head, bend0, bend1, *more = spec
        ins = more[0] if more else inset
        side = []
        for i in range(9):
            z = lerp(foot, head, i / 8)
            side.append((rail[0](z) - ins, z))
        wide0, wide1 = side[0][0], side[-1][0]
        low = [(wide0 * k / 5, foot - way * bend0 * (k / 5) ** 2) for k in range(-5, 6)]
        high = [(wide1 * k / 5, head - way * bend1 * (k / 5) ** 2) for k in range(5, -6, -1)]
        # Los costados van de la esquina de abajo a la de arriba.
        zs = [lerp(foot - way * bend0, head - way * bend1, i / 8) for i in range(9)]
        right = [(rail[0](z) - ins, z) for z in zs]
        low = [(right[0][0] * k / 5, foot - way * bend0 * (k / 5) ** 2) for k in range(-5, 6)]
        high = [(right[-1][0] * k / 5, head - way * bend1 * (k / 5) ** 2) for k in range(5, -6, -1)]
        poly = low + right[1:-1] + high + [(-x, z) for x, z in right[1:-1]][::-1]
        out[name] = poly
        opening(B, 'T', poly, name, shade, edge)
    return out


def opening(B, space, poly, name, border=0.05, edge='Gloss', mirror=False, off=0.0016, inner=None):
    """Hueco de una luna, con su marco negro serigrafiado y el cristal enrasado."""
    hole = grow(poly, -border)
    B.carve(space, hole, 0.14, 'Trim', 'Trim', 0.07, mirror)
    B.sheet(space, poly, edge, off, [hole], 0.07, 0.003, mirror=mirror)
    if mirror:
        for s, side in ((1, 'L'), (-1, 'R')):
            pane(B, space, hole, name + side, s)
    else:
        pane(B, space, hole, name, 1)


def pane(B, space, hole, node, s, off=-0.003):
    pts, tris, _ = triangulate(grow(hole, 0.004), (), 0.09)
    spots = [B.at(space, *p) for p in pts]
    flip = lambda p: Vector((p[0] * s, p[1], p[2]))
    v = [flip(p + n * off) for p, n in spots]
    f, n = [], []
    for t in tris:
        a, b, c = (v[i] for i in t)
        t = t if (b - a).cross(c - a).dot(flip(spots[t[0]][1])) > 0 else t[::-1]
        f.append(t)
        n.append([flip(spots[i][1]) for i in t])
    B.stock.add(node, 'Glass', v, f, n)


def side_glass(B, dlo, pillars, radii=0.03, frame=0.014, seal='Gloss', first='GlassDoor'):
    """Lunas de los costados. `pillars`: (z, ancho, nombre de la luna que queda detrás). El contorno va de delante abajo, hacia arriba."""
    outline = rounded(dlo, radii)
    cuts = [(None, None, first)] + list(pillars)
    holes = []
    for i, (z, w, name) in enumerate(cuts):
        poly = grow(outline, -frame)
        if z is not None:
            poly = clip(poly, 1, 0, z - w / 2)
        if i + 1 < len(cuts):
            nz, nw, _ = cuts[i + 1]
            poly = clip(poly, -1, 0, -(nz + nw / 2))
        poly = rounded(dedupe(poly), 0.008, 2)
        holes.append(poly)
        B.carve('S', poly, 0.13, 'Trim', 'Trim', 0.07, True)
        for s, side in ((1, 'L'), (-1, 'R')):
            pane(B, 'S', poly, name + side, s)
    B.sheet('S', outline, seal, 0.0016, holes, 0.07, 0.003, mirror=True)
    return outline


def dedupe(poly):
    out = []
    for p in poly:
        if not out or math.dist(p, out[-1]) > 0.004:
            out.append(p)
    return out if math.dist(out[0], out[-1]) > 0.004 else out[:-1]


def arch(B, z, y, r, wide, low, mat='Trim', off=0.012, start=None, end=None):
    """Aletín alrededor de un paso de rueda, hasta la altura `low`."""
    a0 = math.asin(max(-1, min(1, (low - y) / r)))
    n = 28
    angles = [lerp(a0, math.pi - a0, i / n) for i in range(n + 1)]
    inner = [(z + math.cos(a) * r, y + math.sin(a) * r) for a in angles]
    outer = [(z + math.cos(a) * (r + wide), max(low, y + math.sin(a) * (r + wide))) for a in angles]
    B.sheet('S', inner + outer[::-1], mat, off, (), 0.06, off + 0.004, mirror=True)


def door_seams(B, rear=-0.3, belt=0.905, front=0.8, low=0.31, second=None, wheel=None):
    """Juntas de las puertas, justo por donde las corta el juego."""
    foot = (front - 0.1, low) if belt > 0.91 else (front - 0.075, low)
    knee = (front, low + 0.31) if belt > 0.91 else (front, 0.46)
    B.seam('S', [(front, belt - 0.004), knee, foot, (rear, low), (rear, belt - 0.004)], mirror=True)
    if second:
        # Puerta de atrás, que rodea el paso de rueda.
        z, y, r = wheel
        pts = [(rear, low)]
        a0 = math.pi * 0.5
        ring = [(z + math.cos(a) * r, y + math.sin(a) * r) for a in [math.radians(q) for q in range(0, 100, 6)]]
        ring = [p for p in ring if p[1] > low and p[0] > second]
        B.seam('S', [(rear, low)] + [(ring[0][0], low)] + ring + [(second, ring[-1][1]), (second, belt)], mirror=True)


def handles(B, spots, mat='Paint', long=0.20, flush=False):
    for z, y in spots:
        B.sheet('S', rounded([(z - long / 2, y - 0.018), (z + long / 2, y - 0.018), (z + long / 2, y + 0.018), (z - long / 2, y + 0.018)], 0.016), 'Gap', 0.0012, (), 0.05, 0.002, mirror=True)
        if flush:
            B.strip('S', [(z - long * 0.44, y), (z + long * 0.44, y)], 0.020, mat, 0.006, 0.006, True)
            continue
        ends = [B.at('S', z + e * long * 0.42, y + 0.004) for e in (-1, 0, 1)]
        for s in (1, -1):
            pts = [(p + n * o) for (p, n), o in zip(ends, (0.004, 0.030, 0.004))]
            mids = [pts[0], pts[0].lerp(pts[1], 0.45) + ends[1][1] * 0.010, pts[1], pts[2].lerp(pts[1], 0.45) + ends[1][1] * 0.010, pts[2]]
            B.stock.take('CarBody', tube('handle', [(p.x * s, p.y, p.z) for p in mids], 0.0105, mat, sides=8))


def pebble(B, at, size, mat, s=1, power=0.62, lean=0.0, node='CarBody'):
    """Bulto de cantos blandos: carcasas de retrovisor y cosas así. Se afina hacia fuera."""
    seg, rows = 20, 12
    sg = lambda v, p: math.copysign(abs(v) ** p, v)
    def spot(i, j):
        a, b = i / seg * math.tau, -math.pi / 2 + j / rows * math.pi
        y, z = sg(math.sin(b), power), sg(math.cos(b), power)
        x, z = z * sg(math.cos(a), power), z * sg(math.sin(a), power)
        k = 1 - 0.13 * (x + 1) - (0.18 * max(0, z))
        return Vector((s * x * size[0] / 2, y * size[1] / 2 * k, z * size[2] / 2 - 0.5 * lean * (x + 1)))
    v = [spot(i, j) + Vector(at) for j in range(rows + 1) for i in range(seg)]
    f = [[j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i] for j in range(rows) for i in range(seg)]
    sums = [Vector() for _ in v]
    out = []
    for g in f:
        m = (v[g[2]] - v[g[0]]).cross(v[g[3]] - v[g[1]])
        c = sum((v[q] for q in g), Vector()) / 4 - Vector(at)
        if m.dot(c) < 0:
            g, m = g[::-1], -m
        out.append(tuple(g))
        for q in g:
            sums[q] += m
    for row in (0, rows):
        whole = Vector((0, -1 if row == 0 else 1, 0))
        for i in range(seg):
            sums[row * seg + i] = whole
    B.stock.add(node, mat, v, out, [[sums[q].normalized() for q in g] for g in out])


def mirrors(B, at, size=(0.23, 0.135, 0.16), mat='Paint', cap='Gloss', stalk='S', out=0.0):
    """Retrovisores con su pie, carcasa e intermitente."""
    x, y, z = at
    w, h, d = size
    for s in (1, -1):
        c = (s * (x + w / 2), y, z)
        pebble(B, c, (w, h, d), mat, s, 0.60, 0.045)
        pebble(B, (c[0], y - h * 0.20, z + 0.002), (w * 0.97, h * 0.62, d * 0.985), cap, s, 0.5, 0.045)
        B.stock.take('CarBody', rbox('mirror-glass', (w * 0.80, h * 0.66, 0.008), (s * (x + w / 2 - 0.006), y, z - d / 2 - 0.018), 'Chrome', 0.003, (0, s * 0.19, 0), 1))
        B.stock.take('CarBody', rbox('mirror-ind', (w * 0.46, 0.010, 0.014), (s * (x + w * 0.60), y + 0.004, z + d * 0.40 - 0.018), 'Indicator', 0.004, (0, s * 0.32, 0), 1))
        foot = B.at('S', z + 0.01, y - h * 0.62 - 0.02)[0]
        B.stock.take('CarBody', tube('stalk', [(s * (foot.x - 0.02), foot.y, z + 0.015), (s * (x + 0.05), y - h * 0.36, z)], 0.020, cap, sides=8))


def plates(B, front=None, rear=None, slant=(0, 0)):
    """Matrículas con números en barras: no imitan ninguna de verdad."""
    for spec, way, tilt in ((front, 1, slant[0]), (rear, -1, slant[1])):
        if not spec:
            continue
        y, off = spec
        p, n = B.at('f' if way > 0 else 'r', 0, y)
        group = [rbox('plate', (0.50, 0.108, 0.010), (0, 0, 0), 'Plate', 0.004)]
        group.append(rbox('eu', (0.04, 0.10, 0.003), (-way * 0.225, 0, way * 0.006), 'PlateBlue', 0.001, seg=1))
        for i, w in enumerate((0.032, 0.024, 0.032, 0.028, 0, 0.030, 0.026, 0.032)):
            if w:
                group.append(rbox('char', (w, 0.062, 0.003), (way * (i * 0.046 - 0.160), 0, way * 0.006), 'Gap', 0.001, seg=1))
        for o in group:
            o.data.transform(Matrix.Rotation(-tilt * way, 4, 'X'))
            o.data.transform(Matrix.Translation(bl(p + n * off)))
            B.stock.take('CarBody', o)


def exhausts(B, spots, r=0.045, mat='Chrome', oval=1.0, shape='round'):
    """Colas de escape huecas en (x, y, z)."""
    for x, y, z in spots:
        for s in (1, -1):
            seg = 24
            ring = lambda rr, zz: [Vector((s * x + math.cos(i / seg * math.tau) * rr * oval, y + math.sin(i / seg * math.tau) * rr, zz)) for i in range(seg)]
            rows = [(r, z + 0.16), (r, z + 0.004), (r - 0.003, z), (r - 0.007, z + 0.002), (r - 0.009, z + 0.02), (r - 0.010, z + 0.12)]
            v = [p for rr, zz in rows for p in ring(rr, zz)]
            f, n, m = [], [], []
            for j in range(len(rows) - 1):
                for i in range(seg):
                    k = [j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i]
                    c = sum((v[q] for q in k), Vector()) / 4
                    out = Vector((c.x - s * x, c.y - y, 0)).normalized()
                    want = out if j < 2 else Vector((0, 0, -1)) if j == 2 else -out
                    if (v[k[1]] - v[k[0]]).cross(v[k[2]] - v[k[0]]).dot(want) < 0:
                        k = k[::-1]
                    f.append(tuple(k))
                    n.append([(Vector((v[q].x - s * x, v[q].y - y, 0)).normalized() * (1 if j < 2 else -1)) if j != 2 else want for q in k])
                    m.append(mat if j < 4 else 'Gap')
            B.stock.add('Exhaust', m, v, f, n)
            B.stock.take('Exhaust', tube('dark', [(s * x, y, z + 0.10), (s * x, y, z + 0.12)], r * 0.9, 'Gap', sides=12))


def crest(B, space, u, v, size, mark, off=0.004, mat='Badge'):
    """Escudos inventados de cada casa."""
    p, n = B.at(space, u, v)
    x = Vector((0, 1, 0)).cross(n).normalized()
    y = n.cross(x)
    def flat(poly, o, m, holes=()):
        pts, tris, rims = triangulate(poly, holes, 1)
        vv = [p + (x * a + y * b) * size + n * o for a, b in pts]
        ff, nn = [], []
        for t in tris:
            t = t if (vv[t[1]] - vv[t[0]]).cross(vv[t[2]] - vv[t[0]]).dot(n) > 0 else t[::-1]
            ff.append(t)
            nn.append([n] * 3)
        B.stock.add('CarBody', m, vv, ff, nn)
        vv, ff, nn = [], [], []
        ccw = 1 if area(poly) > 0 else -1
        for loop, k in [(poly, ccw)] + [(h, -1 if area(h) > 0 else 1) for h in holes]:
            for a, b in zip(loop, loop[1:] + loop[:1]):
                d = Vector((b[1] - a[1], -(b[0] - a[0]))) * k
                m3 = (x * d.x + y * d.y).normalized()
                g = [p + (x * q[0] + y * q[1]) * size + n * h for q, h in ((a, o), (b, o), (b, o - 0.006), (a, o - 0.006))]
                if (g[1] - g[0]).cross(g[2] - g[0]).dot(m3) < 0:
                    g = g[::-1]
                i = len(vv)
                vv += g
                ff.append((i, i + 1, i + 2, i + 3))
                nn.append([m3] * 4)
        B.stock.add('CarBody', m, vv, ff, nn)
    circle = lambda r, seg=28, cx=0, cy=0: [(cx + math.cos(i / seg * math.tau) * r, cy + math.sin(i / seg * math.tau) * r) for i in range(seg)]
    if mark == 'brennau':
        # Tres rombos entrelazados.
        for i in (-1, 0, 1):
            d = lambda r: [(i * 0.62 + r * 0.62, 0), (i * 0.62, r), (i * 0.62 - r * 0.62, 0), (i * 0.62, -r)]
            flat(d(0.62), off + 0.001 * i, mat, [d(0.42)])
    elif mark == 'albor':
        # Una ola dentro de un aro.
        flat(circle(0.5), off, mat, [circle(0.42)])
        flat(circle(0.42), off - 0.002, 'Gloss')
        wave = [(-0.38 + 0.76 * k / 12, 0.10 * math.sin(k / 12 * math.tau)) for k in range(13)]
        for dy in (-0.14, 0.02, 0.18):
            flat([(a, b + dy) for a, b in ribbon([q for q in wave if abs(q[0]) < math.sqrt(0.17 - dy * dy)], 0.075)], off, mat)
    elif mark == 'karrer':
        # Escudo partido en banda.
        s = [(-0.42, 0.5), (0.42, 0.5), (0.42, 0.0), (0.0, -0.58), (-0.42, 0.0)]
        s = rounded(s, [0.05, 0.05, 0.2, 0.05, 0.2])
        flat(s, off, 'Accent')
        flat(grow(s, 0.05), off - 0.001, mat, [s])
        flat([(-0.42, 0.28), (-0.42, 0.10), (0.30, -0.26), (0.40, -0.10)], off + 0.001, 'Gloss')
    elif mark == 'cavalcanti':
        # Rayo dentro de un rectángulo en pie.
        r = rounded([(-0.34, -0.5), (0.34, -0.5), (0.34, 0.5), (-0.34, 0.5)], 0.08)
        flat(r, off, 'Gloss')
        flat(grow(r, 0.05), off - 0.001, mat, [r])
        flat([(0.08, 0.42), (-0.20, -0.02), (0.0, -0.02), (-0.08, -0.42), (0.20, 0.06), (0.0, 0.06)], off + 0.001, mat)
    elif mark == 'bravante':
        # Punta de flecha doble.
        for dy in (0.0, -0.30):
            flat([(-0.5, 0.38 + dy), (0, 0.06 + dy), (0.5, 0.38 + dy), (0.5, 0.16 + dy), (0, -0.18 + dy), (-0.5, 0.16 + dy)], off, mat)
    elif mark == 'kaltenbach':
        # Torre almenada en un aro.
        flat(circle(0.5), off, mat, [circle(0.40)])
        flat([(-0.2, -0.33), (0.2, -0.33), (0.2, 0.24), (0.10, 0.24), (0.10, 0.12), (0.05, 0.12), (0.05, 0.24), (-0.05, 0.24), (-0.05, 0.12), (-0.10, 0.12), (-0.10, 0.24), (-0.2, 0.24)], off, mat)


def letters(B, space, text, u, v, size, mat='Satin', off=0.02, depth=0.014, squeeze=1.0, spacing=1.12, side=1):
    """Rótulo en relieve sobre la piel."""
    data = bpy.data.curves.new('text', 'FONT')
    data.body, data.size, data.align_x, data.align_y = text, size, 'CENTER', 'CENTER'
    data.extrude, data.space_character, data.resolution_u = depth / 2, spacing, 2
    data.offset = size * 0.022
    obj = bpy.data.objects.new('text', data)
    bpy.context.collection.objects.link(obj)
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(obj)
    verts = []
    for q in mesh.vertices:
        p, n = B.at(space, u + q.co.x * squeeze, v + q.co.y)
        g = p + n * (off + q.co.z)
        verts.append(Vector((g.x * side, g.y, g.z)))
    faces, normals = [], []
    for poly in mesh.polygons:
        g = list(poly.vertices)
        m = (verts[g[1]] - verts[g[0]]).cross(verts[g[2]] - verts[g[0]])
        m = m.normalized() if m.length > 1e-12 else Vector((0, 0, 1))
        faces.append(tuple(g))
        normals.append([m] * len(g))
    B.stock.add('CarBody', mat, verts, faces, normals)


def fit_wheels(B, front, rear, zf, zr, xf, xr):
    B.pivots = {'Steering': tuple(HUB)}
    for label, s, spec, z, x in (('FL', 1, front, zf, xf), ('FR', -1, front, zf, xf), ('RL', 1, rear, zr, xr), ('RR', -1, rear, zr, xr)):
        at = (s * x, spec.r, z)
        for name in (f'Wheel{label}', f'Caliper{label}'):
            B.pivots[name] = at
        temp = type(B.stock)()
        spec.build(temp, f'Wheel{label}', s < 0)
        for node, part in temp.parts.items():
            i, nn = 0, []
            for face in part['f']:
                nn.append(part['n'][i:i + len(face)])
                i += len(face)
            B.stock.add(node, part['m'], [tuple(Vector(p) + Vector(at)) for p in part['v']], part['f'], nn)


def lamp_nodes(B):
    """Los faros y pilotos van sueltos, para que se rompan."""
    return {f'Lamp{a}{b}': None for a in 'FR' for b in 'LR'}


def both(fn):
    for s, side in ((1, 'L'), (-1, 'R')):
        fn(s, side)


from premium import MODELS  # noqa: E402

lift, B = MODELS[KIND](sys.modules[__name__])
B.finish()
made = B.stock.build(B.pivots, lift)
bpy.context.view_layer.update()
dust()
total = 0
for name, o in made.items():
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    total += n
lo = [min((o.matrix_world @ v.co)[k] for o in made.values() for v in o.data.vertices) for k in range(3)]
hi = [max((o.matrix_world @ v.co)[k] for o in made.values() for v in o.data.vertices) for k in range(3)]
print('medidas: largo %.3f  ancho %.3f  alto %.3f' % (hi[1] - lo[1], hi[0] - lo[0], hi[2] - lo[2]))
print('triangles', total, {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in made.items()})
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_apply=True, export_vertex_color='ACTIVE', export_yup=True, export_texcoords=False)

if PREVIEW:
    from retrato import portrait  # noqa: E402
    portrait(PREVIEW, ARGS[2] if len(ARGS) > 2 else 'b01c18')
