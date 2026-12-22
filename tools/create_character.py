"""Personaje del juego: hombre joven, sobrecamisa abierta, vaqueros y zapatillas.

  blender -b -P tools/create_character.py -- [vista_previa.png]

Cada prenda es un campo de distancias (SDF) convertido en malla fina; de ahí se
saca una malla ligera y se hornean color y relieve en un atlas. La ropa y el pelo
se hornean en gris claro: el color lo pone el juego, así los peatones comparten
modelo. Genera public/models/person.glb. Ejes de Blender: +Y es el frente.
"""
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'models' / 'person.glb'
PREVIEW = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
ATLAS = 2048
bpy.ops.wm.read_factory_settings(use_empty=True)

SHOULDER, ELBOW, WRIST = (np.array(p) for p in ((0.150, 0.004, 1.448), (0.215, -0.004, 1.110), (0.232, 0.030, 0.872)))
HIP, KNEE, ANKLE = (np.array(p) for p in ((0.090, 0.0, 0.87), (0.087, -0.008, 0.50), (0.086, 0.006, 0.12)))


# ------------------------------------------------------------------ campos
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ellipsoid(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k0 = np.sqrt((q ** 2).sum(-1)) + 1e-9
    k1 = np.sqrt(((q / np.array(r)) ** 2).sum(-1)) + 1e-9
    return k0 * (k0 - 1) / k1


def capsule(p, a, b, ra, rb, squash=(1, 1, 1)):
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    d = (p - a - t[..., None] * ab) / np.array(squash)
    return np.sqrt((d ** 2).sum(-1)) - (ra + (rb - ra) * t)


def box(p, c, half, r):
    q = np.abs(p - np.array(c)) - np.array(half) + r
    return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - r


def loft(p, table, grow=0.0):
    """Tronco de secciones superelípticas: filas (z, ancho, fondo, centro_y)."""
    t = np.array(table)
    z = p[..., 2]
    a = np.interp(z, t[:, 0], t[:, 1]) + grow
    b = np.interp(z, t[:, 0], t[:, 2]) + grow
    cy = np.interp(z, t[:, 0], t[:, 3])
    x, y = np.abs(p[..., 0]) / a, np.abs(p[..., 1] - cy) / b
    return ((x ** 2.4 + y ** 2.4) ** (1 / 2.4) - 1) * np.minimum(a, b)


def value_noise(p, seed):
    """Ruido de valor 3D suave en [-1, 1]."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    def h(dx, dy, dz):
        n = (i[..., 0] + dx) * 73856093 ^ (i[..., 1] + dy) * 19349663 ^ (i[..., 2] + dz) * 83492791 ^ seed * 2654435
        n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
        n = n ^ (n >> 16)
        return (n & 0xFFFF) / 32767.5 - 1
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * h(dx, dy, dz)
    return out


def fbm(p, seed, octaves=3):
    return sum(value_noise(p * 2 ** o, seed + o) / 2 ** o for o in range(octaves))


def ridges(p, seed):
    """Pliegues: crestas redondeadas de un ruido deformado."""
    warp = value_noise(p * 0.7, seed + 50)[..., None] * 0.5
    return 1 - 2 * np.abs(value_noise(p + warp, seed))


def mirror(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


TORSO = [(0.78, 0.166, 0.118, -0.010), (0.88, 0.164, 0.117, -0.008), (0.96, 0.153, 0.108, -0.004), (1.06, 0.146, 0.101, 0.002),
         (1.16, 0.156, 0.107, 0.004), (1.27, 0.173, 0.117, 0.004), (1.36, 0.176, 0.112, -0.002), (1.415, 0.150, 0.092, -0.010),
         (1.455, 0.100, 0.072, -0.012), (1.485, 0.066, 0.062, -0.010), (1.56, 0.058, 0.060, -0.004)]


def shoulders(p, grow):
    q = mirror(p)
    return smin(loft(p, TORSO, grow), capsule(q, (0.06, -0.008, 1.425), (0.150, -0.002, 1.412), 0.050 + grow, 0.056 + grow), 0.05)


def arm_line(q):
    """Fracción a lo largo del brazo: 0 hombro, 1 codo, 2 muñeca."""
    u, f = ELBOW - SHOULDER, WRIST - ELBOW
    a = np.clip((q - SHOULDER) @ u / (u @ u), 0, 1)
    b = np.clip((q - ELBOW) @ f / (f @ f), 0, 1)
    return a + b


def sleeve(p, grow=0.0):
    q = mirror(p)
    d = smin(capsule(q, SHOULDER - (0, 0, 0.030), ELBOW, 0.066 + grow, 0.052 + grow), capsule(q, ELBOW, WRIST + (0, 0, 0.012), 0.052 + grow, 0.041 + grow), 0.03)
    s = arm_line(q)
    # Pliegues en codo, axila y puño.
    side = np.sign(p[..., 0]) * 3.1
    f = ridges(np.stack([q[..., 0] * 9 + side, q[..., 1] * 9, q[..., 2] * 27 + q[..., 1] * 14], -1), 3)
    amp = 0.0035 + 0.007 * np.exp(-((s - 1.02) / 0.22) ** 2) + 0.005 * np.exp(-((s - 1.72) / 0.16) ** 2) + 0.004 * np.exp(-(s / 0.35) ** 2)
    return d - f * amp


def opening(z):
    return np.interp(z, [0.78, 1.0, 1.2, 1.36, 1.44, 1.5], [0.074, 0.060, 0.054, 0.058, 0.070, 0.078])


def pocket(p):
    """Bolsillos de plastrón: (cuerpo, tapeta)."""
    q = mirror(p)
    x, z = np.abs(q[..., 0] - 0.112), q[..., 2]
    front = p[..., 1] > 0
    body = np.maximum(x - 0.042, np.abs(z - 1.222) - 0.052)
    flap = np.maximum(x - 0.045, np.abs(z - 1.272 + x * 0.12) - 0.019)
    return np.where(front, body, 1), np.where(front, flap, 1)


def jacket(p):
    q = mirror(p)
    z = p[..., 2]
    torso = shoulders(p, 0.017)
    # Vuelo del bajo y arrugas anchas del cuerpo.
    torso = torso - 0.012 * step(1.02, 0.80, z)
    f = ridges(np.stack([p[..., 0] * 11, p[..., 1] * 11, z * 7 + np.abs(p[..., 0]) * 12], -1), 11)
    g = ridges(np.stack([p[..., 0] * 7 + z * 5, p[..., 1] * 8, z * 15], -1), 17)
    torso = torso - f * 0.0052 * step(1.38, 1.05, z) - g * 0.004 * np.exp(-((z - 1.02) / 0.09) ** 2)
    body, flap = pocket(p)
    torso = torso - 0.0035 * step(0.002, -0.002, body) - 0.003 * step(0.002, -0.002, flap)
    arms = sleeve(p)
    d = smin(torso, arms, 0.028)
    # Canesú: resalto fino en los hombros.
    d = d - 0.0018 * step(1.352, 1.356, z) * step(0.19, 0.18, q[..., 0])
    # Cuello camisero doblado, abierto por delante.
    a, b = 0.074 + (1.505 - z) * 0.42, 0.074 + (1.505 - z) * 0.36
    ring = (np.sqrt((p[..., 0] / a) ** 2 + ((p[..., 1] + 0.008) / b) ** 2) - 1) * 0.074
    collar = np.maximum(np.abs(ring) - 0.0065, np.abs(z - (1.478 - 0.016 * step(0, 0.08, p[..., 1]))) - 0.030)
    d = smin(d, collar, 0.008)
    # Puños.
    s = (q - WRIST) @ ((WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW))
    cuff = np.maximum(capsule(q, ELBOW, WRIST + (WRIST - ELBOW) * 0.1, 0.053, 0.0445), np.abs(s + 0.026) - 0.027)
    d = smin(d, cuff, 0.003)
    d = smax(d, s - 0.002, 0.004)
    # Corte delantero, escote y bajo curvo de camisa.
    gap = np.maximum(np.abs(p[..., 0]) - opening(z), -p[..., 1])
    d = smax(d, -gap, 0.008)
    neck = ellipsoid(p, (0, 0.0, 1.55), (0.068, 0.068, 0.12))
    d = smax(d, -neck, 0.006)
    hem = 0.800 + 0.030 * step(0.10, 0.18, q[..., 0]) - 0.012 * step(0.05, -0.1, p[..., 1])
    below = np.where(q[..., 0] < 0.205, hem - z, -1)
    d = smax(d, below, 0.006)
    # Sin este tope el tronco seguiría hacia arriba y ensuciaría la oclusión del pelo.
    d = np.maximum(d, z - 1.52)
    # Botones en el canto derecho.
    for k in range(5):
        zb = 0.90 + k * 0.105
        x = float(opening(np.array(zb))) + 0.012
        y = float(np.interp(zb, [r[0] for r in TORSO], [r[2] for r in TORSO])) + 0.013
        d = np.minimum(d, ellipsoid(p, (x, y, zb), (0.006, 0.009, 0.006)))
    return d


def shirt(p):
    d = shoulders(p, 0.004)
    z = p[..., 2]
    f = ridges(np.stack([p[..., 0] * 13, p[..., 1] * 13, z * 10 - np.abs(p[..., 0]) * 16], -1), 23)
    d = d - f * 0.0042 * step(1.40, 1.1, z)
    d = np.maximum(d, z - 1.478 + 0.35 * np.clip(p[..., 1], 0, 0.08))
    # Ribete del cuello.
    rim = np.abs(z - (1.472 - 0.35 * np.clip(p[..., 1], 0, 0.08)))
    d = d - 0.003 * step(0.009, 0.006, rim)
    d = smax(d, -ellipsoid(p, (0, 0.0, 1.56), (0.062, 0.062, 0.095)), 0.004)
    d = np.maximum(d, 0.845 - z)
    return np.maximum(d, np.abs(p[..., 0]) - 0.135)


def pants(p):
    q = mirror(p)
    z = p[..., 2]
    pelvis = np.maximum(loft(p, [(0.74, 0.150, 0.105, -0.012), (0.82, 0.163, 0.114, -0.014), (0.90, 0.157, 0.108, -0.008), (0.98, 0.147, 0.100, -0.004)]), 0.775 - z)
    thigh = capsule(q, HIP + (0.004, -0.004, -0.02), KNEE + (0.003, 0.004, 0), 0.090, 0.066, (1, 1.06, 1))
    calf = capsule(q, KNEE + (0.003, -0.002, 0), ANKLE + (0.002, -0.002, -0.03), 0.065, 0.058, (1, 1.05, 1))
    d = smin(thigh, calf, 0.03)
    # Las perneras no se funden entre sí.
    d = np.maximum(d, 0.004 - q[..., 0])
    d = smin(d, pelvis, 0.045)
    side = np.sign(p[..., 0]) * 2.3
    f = ridges(np.stack([q[..., 0] * 9 + side, p[..., 1] * 9, z * 22 + p[..., 1] * 10], -1), 31)
    amp = 0.0028 + 0.0065 * np.exp(-((z - 0.49) / 0.07) ** 2) + 0.0095 * np.exp(-((z - 0.145) / 0.065) ** 2) + 0.006 * np.exp(-((z - 0.80) / 0.05) ** 2)
    d = d - f * amp
    seam = np.abs(p[..., 1] - 0.0)
    d = d + 0.0014 * step(0.005, 0.0, seam) * step(0.84, 0.80, z)
    d = np.maximum(d, z - 0.965)
    d = d - 0.004 * step(0.918, 0.922, z)
    return smax(d, 0.062 + 0.02 * step(0.02, -0.06, p[..., 1]) * 0 - z, 0.005)


def shoes(p):
    q = mirror(p)
    z = p[..., 2]
    x = q[..., 0] - 0.089 - 0.07 * np.clip(p[..., 1], 0, 0.2)
    y = p[..., 1]
    # Planta en huella: ancho según el largo.
    w = np.interp(y, [-0.088, -0.07, -0.03, 0.04, 0.11, 0.155, 0.185, 0.200], [0.012, 0.031, 0.037, 0.036, 0.046, 0.041, 0.026, 0.006])
    plan = np.maximum(np.abs(x) - w, np.maximum(y - 0.200, -0.088 - y))
    toe = 0.006 * step(0.13, 0.2, y)
    sole = smax(plan - 0.004, np.abs(z - 0.017 - toe) - 0.016, 0.006)
    sole = sole + 0.0016 * step(0.0025, 0.001, np.abs(z - 0.024 - toe))
    r = np.stack([x + q[..., 0] * 0, y, z], -1)
    upper = smin(ellipsoid(r, (0.0, 0.115, 0.030), (0.046, 0.082, 0.047)), capsule(r, (0, 0.060, 0.050), (0, -0.030, 0.082), 0.037, 0.043, (0.92, 1, 1)), 0.035)
    upper = smin(upper, ellipsoid(r, (0, -0.045, 0.050), (0.036, 0.040, 0.062)), 0.02)
    upper = smax(upper, plan - 0.001, 0.008)
    upper = np.maximum(upper, 0.024 - z)
    # Puntera, talonera y cordones.
    upper = upper - 0.002 * step(0.118, 0.122, y) - 0.002 * step(-0.043, -0.047, y)
    for k in range(5):
        yy = 0.106 - k * 0.018
        zz = 0.082 + k * 0.0098
        upper = np.minimum(upper, capsule(r, (-0.021, yy, zz - 0.006), (0.021, yy, zz - 0.006), 0.0036, 0.0036))
    upper = smax(upper, z - 0.118, 0.004)
    return np.minimum(sole, upper)


def skull(p):
    q = mirror(p)
    d = ellipsoid(p, (0, -0.012, 1.668), (0.0765, 0.097, 0.101))
    d = smin(d, ellipsoid(p, (0, 0.024, 1.606), (0.060, 0.066, 0.070)), 0.035)
    d = smin(d, capsule(q, (0.0, 0.068, 1.560), (0.047, 0.004, 1.588), 0.020, 0.018), 0.030)
    return d


def head(p):
    q = mirror(p)
    d = skull(p)
    # Cejas y pómulos.
    d = smin(d, capsule(q, (0.012, 0.083, 1.676), (0.046, 0.066, 1.676), 0.010, 0.008), 0.016)
    d = smin(d, ellipsoid(q, (0.043, 0.057, 1.632), (0.019, 0.017, 0.014)), 0.022)
    # Cuencas, ojos y párpados.
    d = smax(d, -ellipsoid(q, (0.031, 0.096, 1.657), (0.017, 0.016, 0.011)), 0.010)
    lids = np.maximum(ellipsoid(q, (0.031, 0.0705, 1.657), (0.0165, 0.0165, 0.0150)), 0.0052 - np.abs(p[..., 2] - 1.6565 + 0.25 * (q[..., 0] - 0.031) ** 2 * 60))
    d = smin(d, lids, 0.003)
    d = np.minimum(d, ellipsoid(q, (0.031, 0.0705, 1.657), (0.0142, 0.0142, 0.0142)))
    # Nariz.
    d = smin(d, capsule(p, (0, 0.085, 1.668), (0, 0.108, 1.624), 0.0075, 0.0115), 0.011)
    d = smin(d, ellipsoid(q, (0.0115, 0.097, 1.6195), (0.0075, 0.010, 0.0075)), 0.006)
    d = smax(d, -ellipsoid(q, (0.0065, 0.104, 1.6115), (0.0035, 0.005, 0.004)), 0.003)
    # Boca y mentón.
    d = smin(d, ellipsoid(p, (0, 0.079, 1.592), (0.026, 0.015, 0.018)), 0.014)
    d = smin(d, ellipsoid(p, (0, 0.0905, 1.5965), (0.0205, 0.0075, 0.0052)), 0.004)
    d = smin(d, ellipsoid(p, (0, 0.0895, 1.5865), (0.0185, 0.0080, 0.0062)), 0.004)
    d = smax(d, -capsule(p, (-0.020, 0.0915, 1.5918), (0.020, 0.0915, 1.5918), 0.0016, 0.0016), 0.002)
    d = smin(d, ellipsoid(p, (0, 0.074, 1.560), (0.021, 0.017, 0.016)), 0.016)
    # Orejas.
    ear = ellipsoid(q, (0.0790, -0.012, 1.640), (0.0085, 0.019, 0.031))
    ear = smax(ear, -ellipsoid(q, (0.0880, -0.008, 1.643), (0.0065, 0.011, 0.020)), 0.004)
    d = smin(d, ear, 0.006)
    neck = capsule(p, (0, -0.014, 1.43), (0, -0.010, 1.58), 0.060, 0.054, (1, 1.02, 1))
    neck = smin(neck, capsule(q, (0.016, 0.040, 1.465), (0.055, -0.022, 1.600), 0.011, 0.012), 0.020)
    d = smin(d, neck, 0.022)
    return np.maximum(d, 1.425 - p[..., 2])


def hair(p):
    q = mirror(p)
    z, y = p[..., 2], p[..., 1]
    strand = fbm(np.stack([p[..., 0] * 95 + y * 25, y * 17 + z * 10, z * 26], -1), 41, 2)
    lock = ridges(np.stack([p[..., 0] * 30 + y * 16, y * 8, z * 13], -1), 43)
    top = step(1.68, 1.76, z)
    d = ellipsoid(p, (0, -0.014, 1.672), (0.081, 0.102, 0.104)) - 0.004 - 0.016 * top - 0.010 * top * step(0.0, 0.08, y)
    d = d - strand * 0.0028 - lock * (0.0025 + 0.0042 * top)
    # Entradas, patillas, oreja y nuca despejadas.
    line = 1.722 - 0.010 * np.cos(p[..., 0] * 60) + 0.004 * value_noise(p * 90, 47)
    face = np.maximum(z - line, 0.030 + 0.35 * np.clip(z - 1.68, 0, 1) - y)
    d = smax(d, -face, 0.006)
    temple = np.maximum(z - 1.700, 0.012 - y)
    d = smax(d, -np.maximum(temple, np.where(z < 1.61, -1, temple)), 0.005)
    d = smax(d, -ellipsoid(q, (0.090, -0.010, 1.636), (0.026, 0.026, 0.040)), 0.004)
    d = smax(d, 1.575 + 0.35 * np.clip(y + 0.06, 0, 1) - z, 0.006)
    brow = capsule(q, (0.0145, 0.0925, 1.6805), (0.046, 0.0750, 1.6830), 0.0042, 0.0026) - 0.0008 * strand
    return np.minimum(d, brow)


def beard(p):
    q = mirror(p)
    z, y = p[..., 2], p[..., 1]
    n = fbm(np.stack([p[..., 0] * 70, y * 70, z * 34], -1), 61, 2)
    d = head(p) - 0.0026 - n * 0.0018
    region = smax(z - (1.599 + 0.55 * np.clip(q[..., 0] - 0.028, 0, 1) + 1.1 * np.clip(q[..., 0] - 0.060, 0, 1)), 0.020 - 0.2 * np.clip(q[..., 0] - 0.05, 0, 1) - y, 0.006)
    region = np.maximum(region, 1.548 - 0.25 * np.clip(0.06 - y, 0, 1) - z)
    d = smax(d, region, 0.004)
    d = smax(d, -ellipsoid(p, (0, 0.100, 1.5915), (0.0235, 0.030, 0.0100)), 0.003)
    return smax(d, -ellipsoid(p, (0, 0.110, 1.617), (0.017, 0.030, 0.0085)), 0.003)


def hands(p):
    q = mirror(p)
    w = np.array([0.234, 0.034, 0.845])
    d = capsule(q, WRIST + (0, 0, 0.02), w, 0.027, 0.026, (0.85, 1.05, 1))
    d = smin(d, box(q, (0.236, 0.042, 0.806), (0.0145, 0.037, 0.042), 0.013), 0.018)
    for k in range(4):
        y = 0.070 - k * 0.0185
        length = (0.034, 0.039, 0.037, 0.029)[k]
        a = np.array([0.238, y, 0.772])
        b = a + (-0.005, 0.003, -length)
        c = b + (-0.016, 0.002, -length * 0.62)
        f = smin(capsule(q, a, b, 0.0098, 0.0088), capsule(q, b, c, 0.0088, 0.0074), 0.004)
        d = smin(d, f, 0.005)
    thumb = smin(capsule(q, (0.231, 0.066, 0.826), (0.217, 0.088, 0.792), 0.0125, 0.0105), capsule(q, (0.217, 0.088, 0.792), (0.209, 0.091, 0.764), 0.0100, 0.0080), 0.005)
    return smin(d, thumb, 0.009)


# -------------------------------------------------------- superficie (surface nets)
def surface(fn, lo, hi, h):
    axes = [np.arange(a - 2 * h, b + 3 * h, h) for a, b in zip(lo, hi)]
    v = np.empty([len(a) for a in axes], np.float32)
    gx, gy = np.meshgrid(axes[0], axes[1], indexing='ij')
    for s in range(0, len(axes[2]), 16):
        zs = axes[2][s:s + 16]
        p = np.stack(np.broadcast_arrays(gx[..., None], gy[..., None], zs[None, None, :]), -1).astype(np.float64)
        v[:, :, s:s + 16] = fn(p)
    neg = v < 0
    nx, ny, nz = (n - 1 for n in v.shape)
    count = np.zeros((nx, ny, nz), np.float32)
    acc = np.zeros((nx, ny, nz, 3), np.float32)
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cut = lambda a, c: a[c[0]:c[0] + nx, c[1]:c[1] + ny, c[2]:c[2] + nz]
    for a in corners:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if i == ax else a[i] for i in range(3))
            va, vb = cut(v, a), cut(v, b)
            cross = cut(neg, a) != cut(neg, b)
            t = np.where(cross, va / np.where(cross, va - vb, 1), 0)
            count += cross
            for i in range(3):
                acc[..., i] += cross * (a[i] + (t if i == ax else 0))
    active = count > 0
    ids = np.full(count.shape, -1, np.int64)
    ids[active] = np.arange(active.sum())
    idx = np.argwhere(active)
    origin = np.array([a[0] for a in axes])
    verts = origin + (idx + acc[active] / count[active][:, None]) * h
    quads = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        sl = [slice(1, -1)] * 3
        sl[ax] = slice(0, -1)
        lo_ = neg[tuple(sl)]
        sl2 = list(sl)
        sl2[ax] = slice(1, None)
        hi_ = neg[tuple(sl2)]
        e = np.argwhere(lo_ != hi_)
        inside = lo_[tuple(e.T)]
        off = np.ones(3, int)
        off[ax] = 0
        e = e + off
        def at(du, dw):
            c = e.copy()
            c[:, u] -= du
            c[:, w] -= dw
            return ids[tuple(c.T)]
        quad = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1)
        quad[~inside] = quad[~inside][:, ::-1]
        quads.append(quad)
    return verts, np.concatenate(quads)


# --------------------------------------------------------------------- color
def srgb(h):
    return np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def flat(p, h):
    return np.broadcast_to(srgb(h), p.shape).copy()


def weave(p, scale, seed):
    return 1 + 0.05 * value_noise(p * scale, seed) + 0.05 * value_noise(p * scale * 0.33, seed + 1)


def paint_jacket(p):
    k = weave(p, 420, 71) * (1 + 0.09 * fbm(p * 9, 72))
    body, flap = pocket(p)
    q = mirror(p)
    z = p[..., 2]
    line = np.zeros(len(p))
    for f in (body, flap):
        line = np.maximum(line, step(0.0022, 0.0004, np.abs(f + 0.0005)))
        k = k * (1 + 0.16 * step(0.0016, 0.0006, np.abs(f + 0.0060)) * (np.sin(z * 1500 + p[..., 0] * 1500) > 0))
    s = (q - WRIST) @ ((WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW))
    line = np.maximum(line, step(0.002, 0.0004, np.abs(s + 0.054)))
    line = np.maximum(line, step(0.0022, 0.0004, np.abs(z - 1.353)) * step(0.19, 0.18, q[..., 0]))
    arm_seam = np.abs(q[..., 0] - 0.168 - 0.10 * np.clip(1.42 - z, 0, 0.2))
    line = np.maximum(line, step(0.0024, 0.0006, arm_seam) * step(1.27, 1.29, z))
    edge = np.abs(p[..., 0]) - opening(z)
    front = p[..., 1] > 0
    line = np.maximum(line, front * step(0.0015, 0.0004, np.abs(edge - 0.024)) * 0.7)
    k = k * (1 - 0.42 * line)
    # Roce en cantos: codos, puños y tapetas.
    k = k * (1 + 0.10 * step(0.02, 0.0, np.abs(s + 0.01)) + 0.08 * np.exp(-((arm_line(q) - 1.0) / 0.14) ** 2) * (p[..., 1] < 0))
    c = flat(p, 0xd2d2d2) * k[:, None]
    for i in range(5):
        zb = 0.90 + i * 0.105
        x = float(opening(np.array(zb))) + 0.012
        dot = np.sqrt((p[..., 0] - x) ** 2 + (z - zb) ** 2)
        c = mix(c, srgb(0x4a4038), front * step(0.0065, 0.0055, dot))
    return c


def paint_shirt(p):
    return flat(p, 0xdadada) * (weave(p, 380, 81) * (1 + 0.06 * fbm(p * 12, 82)))[:, None]


def paint_pants(p):
    z, y = p[..., 2], p[..., 1]
    q = mirror(p)
    twill = 1 + 0.05 * np.sin((p[..., 0] + p[..., 1]) * 900 + z * 1500)
    k = 0.86 * twill * weave(p, 300, 91) * (1 + 0.10 * fbm(p * 8, 92))
    # Lavado en muslos y rodillas; bigotes en la ingle.
    fade = np.exp(-(((z - 0.66) / 0.15) ** 2 + ((q[..., 0] - 0.092) / 0.05) ** 2)) * step(0.0, 0.05, y)
    fade = fade + 0.7 * np.exp(-(((z - 0.48) / 0.07) ** 2 + ((q[..., 0] - 0.09) / 0.045) ** 2)) * step(0.0, 0.05, y)
    fade = fade + 0.5 * step(0.0, -0.06, y) * np.exp(-((z - 0.80) / 0.08) ** 2)
    k = k * (1 + 0.30 * fade)
    line = step(0.0024, 0.0004, np.abs(y)) * step(0.9, 0.86, z)
    line = np.maximum(line, step(0.0022, 0.0004, np.abs(z - 0.082)))
    line = np.maximum(line, step(0.0022, 0.0004, np.abs(z - 0.920)))
    back = np.maximum(np.abs(q[..., 0] - 0.078) - 0.043, np.abs(z - 0.835 + 0.25 * np.abs(q[..., 0] - 0.078)) - 0.050)
    line = np.maximum(line, (y < 0) * step(0.0022, 0.0004, np.abs(back)))
    front = np.abs((q[..., 0] - 0.155) ** 2 + (z - 0.925) ** 2 - 0.066 ** 2) / 0.13
    line = np.maximum(line, (y > 0) * step(0.0022, 0.0004, front))
    c = flat(p, 0xd6d6d6) * (k * (1 - 0.45 * line))[:, None]
    dust = step(0.20, 0.06, z) * (0.45 + 0.4 * fbm(p * 22, 95))
    return mix(c, srgb(0xc9b797) * 0.85, np.clip(dust, 0, 1) * 0.35)


def paint_shoes(p):
    z, y = p[..., 2], p[..., 1]
    q = mirror(p)
    x = q[..., 0] - 0.089 - 0.07 * np.clip(y, 0, 0.2)
    c = flat(p, 0xb8b2a6) * weave(p, 260, 101)[:, None]
    c = mix(c, srgb(0x8d8f8c), np.maximum(step(0.118, 0.122, y), step(-0.043, -0.047, y)))
    laces = (y > 0.02) * (y < 0.115) * step(0.024, 0.021, np.abs(x)) * step(0.070, 0.078, z)
    c = mix(c, srgb(0x5d5f60), laces)
    ribbon = laces * (np.abs(((0.106 - y) / 0.018 + 0.5) % 1 - 0.5) < 0.22)
    c = mix(c, srgb(0xf0ece2), ribbon)
    stripe = (np.abs(y + 0.35 * (z - 0.05) - 0.035) < 0.008) * (z > 0.036) * (z < 0.075)
    c = mix(c, srgb(0x59666c), stripe)
    sole = step(0.0355, 0.0335, z - 0.006 * step(0.13, 0.2, y))
    c = mix(c, srgb(0xe6dfd0), sole)
    dirt = step(0.05, 0.0, z) * (0.6 + 0.5 * fbm(p * 45, 103))
    return mix(c, srgb(0x7b6a55), np.clip(dirt, 0, 1) * 0.55)


def paint_head(p):
    q = mirror(p)
    z, y = p[..., 2], p[..., 1]
    c = flat(p, 0xd9a684) * (1 + 0.05 * fbm(p * 35, 111) + 0.03 * value_noise(p * 260, 112))[:, None]
    blob = lambda c0, r: np.exp(-(((q - np.array(c0)) / r) ** 2).sum(-1))
    c = mix(c, srgb(0xc87a62), 0.55 * blob((0.043, 0.075, 1.628), 0.021) + 0.6 * blob((0, 0.112, 1.622), 0.015) + 0.55 * blob((0.083, -0.012, 1.64), 0.024))
    c = mix(c, srgb(0xa9735c), 0.45 * blob((0.031, 0.085, 1.646), 0.012))
    # Sombra de barba, labios y ojos.
    c = mix(c, srgb(0x9a7a68), 0.45 * step(1.612, 1.590, z) * step(0.02, 0.05, y) * step(1.53, 1.55, z))
    lips = np.exp(-((p[..., 0] / 0.0205) ** 4 + ((z - 1.5915) / 0.0105) ** 4)) * (y > 0.08)
    c = mix(c, srgb(0xb26a5c), 0.8 * lips)
    c = c * (1 - 0.55 * lips * step(0.0022, 0.0006, np.abs(z - 1.5918)))[:, None]
    eye = step(0.0006, -0.0002, ellipsoid(q, (0.031, 0.0705, 1.657), (0.0146, 0.0146, 0.0146))) * step(0.0060, 0.0050, np.abs(z - 1.6565))
    c = mix(c, srgb(0xe8e2da), eye)
    r = np.sqrt((q[..., 0] - 0.0305) ** 2 + (z - 1.657) ** 2)
    c = mix(c, srgb(0x5b4129), eye * step(0.0068, 0.0058, r))
    c = mix(c, srgb(0x120d0a), eye * step(0.0034, 0.0026, r))
    lash = np.exp(-(((q[..., 0] - 0.031) / 0.015) ** 4)) * step(0.0028, 0.0008, np.abs(z - 1.6625)) * (y > 0.07)
    c = mix(c, srgb(0x3a2820), 0.8 * lash)
    # Cuero cabelludo oscuro bajo el pelo.
    return mix(c, srgb(0x6d5140), 0.8 * step(0.02, -0.01, y) * step(1.63, 1.66, z) * step(0.083, 0.078, q[..., 0]))


def paint_hands(p):
    q = mirror(p)
    c = flat(p, 0xd4a07e) * (1 + 0.05 * fbm(p * 40, 121))[:, None]
    for k in range(4):
        y = 0.070 - k * 0.0185
        c = mix(c, srgb(0xc07f66), 0.5 * np.exp(-(((q - np.array([0.247, y, 0.772])) / 0.009) ** 2).sum(-1)))
    return c


def paint_hair(p):
    n = fbm(np.stack([p[..., 0] * 210 + p[..., 1] * 40, p[..., 1] * 32, p[..., 2] * 46], -1), 131, 2)
    return flat(p, 0xc6c6c6) * (1 + 0.32 * n + 0.10 * step(1.70, 1.79, p[..., 2]))[:, None]


PARTS = [
    # nombre, campo, color, mínimos, máximos, paso, triángulos de la malla ligera
    ('Jacket', jacket, paint_jacket, (-0.31, -0.17, 0.76), (0.31, 0.17, 1.53), 0.0042, 3400),
    ('Shirt', shirt, paint_shirt, (-0.14, -0.15, 0.84), (0.14, 0.15, 1.49), 0.0045, 500),
    ('Pants', pants, paint_pants, (-0.20, -0.15, 0.05), (0.20, 0.13, 0.98), 0.0042, 2000),
    ('Shoes', shoes, paint_shoes, (-0.16, -0.10, 0.0), (0.16, 0.21, 0.12), 0.0026, 1100),
    ('Head', head, paint_head, (-0.10, -0.12, 1.42), (0.10, 0.13, 1.78), 0.0024, 2100),
    ('Hair', hair, paint_hair, (-0.11, -0.14, 1.55), (0.11, 0.13, 1.82), 0.0028, 1300),
    ('Beard', beard, paint_hair, (-0.10, -0.03, 1.52), (0.10, 0.14, 1.67), 0.0026, 500),
    ('Hand', hands, paint_hands, (-0.27, -0.02, 0.67), (0.27, 0.12, 0.90), 0.0030, 1000),
]
FIELDS = {name: fn for name, fn, *_ in PARTS}
MASK_AO = {'Beard', 'Hair'}


def occlusion(p, n):
    """Oclusión por distancias: lo que se cierra la escena al alejarse de la piel."""
    total = np.zeros(len(p))
    for i, h in enumerate((0.012, 0.03, 0.06)):
        at = p + n * h
        d = np.full(len(p), 9.0)
        for name, fn in FIELDS.items():
            if name != 'Beard':
                d = np.minimum(d, fn(at))
        total += np.clip((h - d) / h, 0, 1.4) * (0.46, 0.32, 0.22)[i]
    return np.clip(1 - 0.72 * total, 0.25, 1)


def to_object(name, verts, faces):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def activate(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


highs, lows = [], []
for name, fn, paint, lo, hi, h, target in PARTS:
    verts, faces = surface(fn, lo, hi, h)
    # Solo se queda con los trozos que cuentan (fuera motas del ruido).
    obj = to_object(name + 'High', verts, faces)
    obj.data.validate()
    normals = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get('normal', normals)
    normals = normals.reshape(-1, 3)
    color = np.clip(paint(verts), 0, 1) * occlusion(verts, normals)[:, None]
    layer = obj.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.concatenate([linear(np.clip(color, 0, 1)), np.ones((len(verts), 1))], 1).ravel())
    low = obj.copy()
    low.data = obj.data.copy()
    low.name = name
    low.data.name = name + 'Low'
    bpy.context.collection.objects.link(low)
    activate(low)
    mod = low.modifiers.new('d', 'DECIMATE')
    mod.ratio = min(1, target / (len(faces) * 2))
    bpy.ops.object.modifier_apply(modifier='d')
    low.data.color_attributes.remove(low.data.color_attributes[0])
    highs.append(obj)
    lows.append(low)
    print('part', name, len(faces), '->', len(low.data.polygons))

# ------------------------------------------------------------- UV y horneado
for i, low in enumerate(lows):
    activate(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Escala de texel igual en todo, con más detalle en cara y manos.
    uv = np.empty(len(low.data.loops) * 2)
    low.data.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    area = sum(p.area for p in low.data.polygons)
    uv_area = 0.0
    for p in low.data.polygons:
        a, b, c = (uv[k] for k in list(p.loop_indices)[:3])
        uv_area += abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
    boost = {'Head': 2.2, 'Hand': 1.2, 'Beard': 1.3, 'Shirt': 0.8}.get(low.name, 1.0)
    uv = uv * math.sqrt(area / uv_area) * boost * 0.4 + (i * 1.5, 0)
    low.data.uv_layers[0].data.foreach_set('uv', uv.ravel())
bpy.ops.object.select_all(action='DESELECT')
for low in lows:
    low.select_set(True)
bpy.context.view_layer.objects.active = lows[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, margin=0.0025)
bpy.ops.object.mode_set(mode='OBJECT')

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 1
images = {}
for kind in ('color', 'normal'):
    img = bpy.data.images.new('person-' + kind, ATLAS, ATLAS, alpha=False)
    if kind == 'normal':
        img.colorspace_settings.name = 'Non-Color'
    images[kind] = img
source = bpy.data.materials.new('source')
source.use_nodes = True
tree = source.node_tree
attr = tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Color'
emit = tree.nodes.new('ShaderNodeEmission')
tree.links.new(attr.outputs['Color'], emit.inputs['Color'])
tree.links.new(emit.outputs[0], tree.nodes['Material Output'].inputs['Surface'])
for h_ in highs:
    h_.data.materials.append(source)
for low in lows:
    m = bpy.data.materials.new(low.name)
    m.use_nodes = True
    t = m.node_tree
    bsdf = t.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = {'Head': 0.62, 'Hand': 0.65, 'Hair': 0.7, 'Beard': 0.8}.get(low.name, 0.92)
    tex = t.nodes.new('ShaderNodeTexImage')
    tex.image = images['color']
    nor = t.nodes.new('ShaderNodeTexImage')
    nor.image = images['normal']
    nm = t.nodes.new('ShaderNodeNormalMap')
    t.links.new(nor.outputs['Color'], nm.inputs['Color'])
    low.data.materials.append(m)
    low['nodes'] = 1
for kind in ('color', 'normal'):
    first = True
    for high, low in zip(highs, lows):
        for o in highs + lows:
            o.hide_render = o not in (high, low)
        t = low.data.materials[0].node_tree
        t.nodes.active = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image == images[kind])
        activate(high, low)
        bpy.ops.object.bake(type='EMIT' if kind == 'color' else 'NORMAL', use_selected_to_active=True, cage_extrusion=0.012,
                            max_ray_distance=0.03, margin=6, use_clear=first)
        first = False
tmp = Path(tempfile.mkdtemp())
for kind, img in images.items():
    img.filepath_raw = str(tmp / f'person-{kind}.png')
    img.file_format = 'PNG'
    img.save()
for low in lows:
    t = low.data.materials[0].node_tree
    bsdf = t.nodes['Principled BSDF']
    tex = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image == images['color'])
    nm = next(n for n in t.nodes if n.type == 'NORMAL_MAP')
    t.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    t.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    low.hide_render = False
for high in highs:
    bpy.data.objects.remove(high)

# ----------------------------------------------------------------- esqueleto
rig_data = bpy.data.armatures.new('PersonSkeleton')
rig = bpy.data.objects.new('PersonRig', rig_data)
bpy.context.collection.objects.link(rig)
activate(rig)
bpy.ops.object.mode_set(mode='EDIT')


def bone(name, a, b, parent=None, connected=False):
    e = rig_data.edit_bones.new(name)
    e.head, e.tail = a, b
    if parent:
        e.parent = rig_data.edit_bones[parent]
        e.use_connect = connected


bone('Hips', (0, 0, 0.69), (0, 0, 0.94))
bone('TorsoPivot', (0, 0, 0.94), (0, 0, 1.45), 'Hips', True)
bone('HeadPivot', (0, 0, 1.45), (0, 0, 1.74), 'TorsoPivot', True)
for side, s in (('Left', -1), ('Right', 1)):
    f = np.array([s, 1, 1])
    bone(f'Arm{side}', SHOULDER * f, ELBOW * f, 'TorsoPivot')
    bone(f'Elbow{side}', ELBOW * f, WRIST * f, f'Arm{side}', True)
    bone(f'Leg{side}', HIP * f, KNEE * f, 'Hips')
    bone(f'Knee{side}', KNEE * f, ANKLE * f, f'Leg{side}', True)
    bone(f'Foot{side}', ANKLE * f, (s * 0.086, 0.19, 0.05), f'Knee{side}', True)
bpy.ops.object.mode_set(mode='OBJECT')


def weights(name, p):
    q = mirror(p)
    z = p[..., 2]
    s = ['Left' if x < 0 else 'Right' for x in p[..., 0]]
    w = {}
    side = lambda bone_, v: [w.setdefault(bone_ + k, np.zeros(len(p))).__setitem__(np.array([t == k for t in s]), v[np.array([t == k for t in s])]) for k in ('Left', 'Right')]
    if name in ('Hair', 'Beard'):
        w['HeadPivot'] = np.ones(len(p))
    elif name == 'Head':
        t = step(1.445, 1.535, z)
        w['HeadPivot'], w['TorsoPivot'] = t, 1 - t
    elif name in ('Jacket', 'Shirt', 'Hand'):
        arm = np.ones(len(p)) if name == 'Hand' else np.zeros(len(p))
        if name == 'Jacket':
            # Manda la pieza más cercana; el hombro se reparte con suavidad.
            arm = 1 / (1 + np.exp(np.clip((sleeve(p) - shoulders(p, 0.017)) / 0.011, -40, 40)))
            arm = arm * step(0.115, 0.185, q[..., 0])
            arm = np.where(z < 1.20, np.where(q[..., 0] > 0.198 - 0.03 * step(1.1, 1.2, z), 1.0, arm * step(1.05, 1.2, z)), arm)
        axis = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
        fore = step(-0.045, 0.045, (q - ELBOW) @ axis) if name != 'Hand' else np.ones(len(p))
        side('Arm', arm * (1 - fore))
        side('Elbow', arm * fore)
        body = 1 - arm
        low_ = step(1.02, 0.90, z)
        leg = 0.42 * step(0.90, 0.80, z) * step(0.03, 0.10, q[..., 0])
        w['TorsoPivot'] = body * (1 - low_)
        w['Hips'] = body * low_ * (1 - leg)
        side('Leg', body * low_ * leg)
    elif name == 'Pants':
        hips = step(0.79, 0.90, z + 0.05 * step(0.05, 0.0, q[..., 0]))
        knee = step(0.55, 0.45, z)
        w['Hips'] = hips
        side('Leg', (1 - hips) * (1 - knee))
        side('Knee', (1 - hips) * knee)
    else:
        t = step(0.095, 0.125, z)
        side('Foot', 1 - t)
        side('Knee', t)
    return w


total = 0
for low in lows:
    p = np.array([v.co for v in low.data.vertices])
    for key, value in weights(low.name, p).items():
        group = low.vertex_groups.new(name=key)
        for i in np.nonzero(value > 0.004)[0]:
            group.add([int(i)], float(value[i]), 'REPLACE')
    mod = low.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    low.parent = rig
    total += len(low.data.polygons)
    low.data.name = low.name + 'Geometry'

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True, export_apply=False,
                          export_image_format='JPEG', export_image_quality=90, export_animations=False)
print('triangles', total)

if PREVIEW:
    tint = {'Jacket': 0x6f7048, 'Shirt': 0xb9b6ae, 'Pants': 0x3c526e, 'Hair': 0x5a3a24, 'Beard': 0x5a3a24}
    for low in lows:
        if low.name not in tint:
            continue
        t = low.data.materials[0].node_tree
        tex = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image == images['color'])
        mult = t.nodes.new('ShaderNodeMix')
        mult.data_type = 'RGBA'
        mult.blend_type = 'MULTIPLY'
        mult.inputs[0].default_value = 1
        t.links.new(tex.outputs['Color'], mult.inputs[6])
        mult.inputs[7].default_value = (*linear(srgb(tint[low.name])), 1)
        t.links.new(mult.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color'])
    scene.render.engine = 'BLENDER_EEVEE'
    w_ = bpy.data.worlds.new('w')
    w_.use_nodes = True
    w_.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.68, 0.8, 1)
    w_.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    scene.world = w_
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.4
    sun.rotation_euler = (-0.75, 0.35, 0.4)
    scene.collection.objects.link(sun)
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = 620, 900
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    from mathutils import Vector
    for i, (at, to, lens) in enumerate((((1.6, 3.6, 1.7), (0, 0, 0.9), 62), ((-2.4, -3.0, 2.2), (0, 0, 0.9), 62), ((0.45, 1.2, 1.72), (0, 0, 1.6), 105))):
        cam.location = at
        cam.data.lens = lens
        cam.rotation_euler = (Vector(to) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = PREVIEW.replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
