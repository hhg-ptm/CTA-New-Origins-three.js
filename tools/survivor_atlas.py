"""Hand-painted 128 px atlas for the survivor. Palette: 16 colours, no noise."""

ATLAS_SIZE = 128

HEX = {
    'skin': '#D9A78A', 'skin_sh': '#B98572', 'skin_hi': '#E8BFA6', 'ink': '#392923',
    'hair': '#4A3327', 'hair_dk': '#33231B', 'hair_lt': '#5E4434',
    'jkt': '#2B2D31', 'jkt_dk': '#1B1D20', 'jkt_lt': '#3F434A',
    'shirt': '#8A8C8B', 'shirt_sh': '#6E706F', 'shirt_lt': '#A4A6A4',
    'pants': '#25272B', 'boot': '#2E2620', 'boot_dk': '#17120F',
}
COLORS = {k: tuple(int(v[i:i + 2], 16) / 255 for i in (1, 3, 5)) for k, v in HEX.items()}
assert len(set(HEX.values())) <= 16, 'palette must stay at 16 colours'

TILES = {
    'face': (0, 0, 64, 64),
    'hair': (64, 0, 96, 32),
    'beard': (96, 0, 128, 32),
    'skin': (64, 32, 96, 64),
    'hands': (96, 32, 128, 64),
    'jacket': (64, 64, 96, 96),
    'shirt': (0, 64, 32, 96),
    'pants': (32, 64, 64, 96),
    'boots': (0, 96, 32, 128),
    'jacket_dk': (32, 96, 64, 128),
    'jacket_lt': (64, 96, 96, 128),
    'pocket': (96, 96, 112, 112),
    'sole': (112, 96, 128, 112),
}


def uv(rect, u, v):
    """Map 0..1 tile coordinates to the centre of the edge pixels."""
    x0, y0, x1, y1 = rect
    w, h = x1 - x0, y1 - y0
    return ((x0 + 0.5 + u * (w - 1)) / ATLAS_SIZE,
            (y0 + 0.5 + v * (h - 1)) / ATLAS_SIZE)


def _put(px, x, y, c):
    o = (y * ATLAS_SIZE + x) * 4
    px[o:o + 4] = (*c, 1.0)


def _fill(px, rect, c):
    x0, y0, x1, y1 = rect
    for y in range(y0, y1):
        for x in range(x0, x1):
            _put(px, x, y, c)


def _block(px, rect, x0, y0, x1, y1, c):
    rx0, ry0, rx1, ry1 = rect
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(rx1 - rx0, x1), min(ry1 - ry0, y1)
    for y in range(ry0 + y0, ry0 + y1):
        for x in range(rx0 + x0, rx0 + x1):
            _put(px, x, y, c)


def _paint_face(px):
    """64 px painted face. y grows up the tile: 0 = chin (beard), 63 = hairline."""
    c, t = COLORS, TILES['face']
    _fill(px, t, c['skin'])
    # Lit forehead and cheek bones; no border stripes so the decal blends into the skull.
    _block(px, t, 22, 54, 42, 56, c['skin_hi'])
    _block(px, t, 5, 36, 8, 46, c['skin_sh'])
    _block(px, t, 56, 36, 59, 46, c['skin_sh'])
    # Tired eye sockets under a heavy brow.
    _block(px, t, 10, 34, 27, 43, c['skin_sh'])
    _block(px, t, 37, 34, 54, 43, c['skin_sh'])
    # Eyes: dark lash line, 3 px iris, small sclera corners.
    for ex in (12, 43):
        _block(px, t, ex, 36, ex + 10, 39, c['skin_hi'])
        _block(px, t, ex + 4, 36, ex + 7, 39, c['ink'])
        _block(px, t, ex, 39, ex + 10, 40, c['ink'])
        _block(px, t, ex, 36, ex + 1, 39, c['skin_sh'])
        _block(px, t, ex + 9, 36, ex + 10, 39, c['skin_sh'])
        _block(px, t, ex + 1, 35, ex + 9, 36, c['skin_sh'])
    # Thick brows angled down toward the nose (stern, not angry-cartoon).
    _block(px, t, 7, 46, 13, 49, c['ink'])
    _block(px, t, 13, 45, 19, 48, c['ink'])
    _block(px, t, 19, 44, 26, 47, c['ink'])
    _block(px, t, 38, 44, 45, 47, c['ink'])
    _block(px, t, 45, 45, 51, 48, c['ink'])
    _block(px, t, 51, 46, 57, 49, c['ink'])
    # Frown crease between the brows.
    _block(px, t, 30, 43, 31, 46, c['skin_sh'])
    _block(px, t, 33, 43, 34, 45, c['skin_sh'])
    # Nose: lit bridge, shadowed sides, nostril shadows, nasolabial folds.
    _block(px, t, 26, 28, 29, 42, c['skin_sh'])
    _block(px, t, 35, 28, 38, 42, c['skin_sh'])
    _block(px, t, 30, 30, 34, 42, c['skin_hi'])
    _block(px, t, 29, 29, 35, 32, c['skin_hi'])
    _block(px, t, 27, 27, 29, 29, c['ink'])
    _block(px, t, 35, 27, 37, 29, c['ink'])
    _block(px, t, 29, 26, 35, 27, c['skin_sh'])
    _block(px, t, 24, 28, 26, 34, c['skin_sh'])
    _block(px, t, 38, 28, 40, 34, c['skin_sh'])
    _block(px, t, 22, 24, 24, 28, c['skin_sh'])
    _block(px, t, 40, 24, 42, 28, c['skin_sh'])
    # Small stern mouth above the beard, with a lit lower lip.
    _block(px, t, 29, 20, 35, 22, c['skin_hi'])
    _block(px, t, 29, 19, 35, 20, c['skin_sh'])
    _block(px, t, 28, 22, 36, 24, c['ink'])
    _block(px, t, 27, 21, 28, 23, c['ink'])
    _block(px, t, 36, 21, 37, 23, c['ink'])
    _block(px, t, 29, 24, 35, 25, c['skin_sh'])


def _paint_hair(px):
    c, t = COLORS, TILES['hair']
    _fill(px, t, c['hair'])
    _block(px, t, 0, 0, 32, 3, c['hair_dk'])
    for x0, x1, col in ((2, 4, 'hair_lt'), (8, 10, 'hair_dk'), (14, 17, 'hair_lt'),
                        (22, 24, 'hair_dk'), (28, 30, 'hair_lt')):
        _block(px, t, x0, 3, x1, 29, c[col])
    _block(px, t, 18, 22, 21, 29, c['hair_lt'])
    _block(px, t, 26, 10, 28, 26, c['hair'])
    _block(px, t, 0, 28, 32, 32, c['hair_lt'])


def _paint_beard(px):
    c, t = COLORS, TILES['beard']
    _fill(px, t, c['hair'])
    _block(px, t, 0, 0, 32, 4, c['hair_dk'])
    _block(px, t, 0, 28, 32, 32, c['hair_dk'])
    for x0, x1, col in ((2, 5, 'hair_dk'), (9, 13, 'hair_lt'), (17, 20, 'hair_dk'),
                        (25, 29, 'hair_lt')):
        _block(px, t, x0, 4, x1, 28, c[col])
    _block(px, t, 10, 8, 15, 18, c['hair_lt'])
    _block(px, t, 21, 10, 26, 20, c['hair_dk'])
    _block(px, t, 13, 4, 19, 8, c['hair_dk'])


def _paint_skin(px):
    c, t = COLORS, TILES['skin']
    _fill(px, t, c['skin'])
    _block(px, t, 0, 0, 32, 2, c['skin_sh'])
    _block(px, t, 0, 30, 32, 32, c['skin_sh'])


def _paint_hands(px):
    c, t = COLORS, TILES['hands']
    _fill(px, t, c['skin'])
    _block(px, t, 0, 0, 32, 3, c['skin_sh'])
    _block(px, t, 12, 6, 14, 26, c['skin_sh'])
    _block(px, t, 20, 8, 22, 24, c['skin_sh'])


def _paint_jacket(px):
    """Dark jacket: flat base + tapered creases, sleeve/hem seams. No random speckle."""
    c, t = COLORS, TILES['jacket']
    _fill(px, t, c['jkt'])
    # Reinforced edges: shoulder top, side seam, waist hem / cuff.
    _block(px, t, 0, 0, 32, 2, c['jkt_dk'])
    _block(px, t, 0, 28, 32, 32, c['jkt_dk'])
    # Long folds running down the torso and sleeves: groove + lit ridge, broken in two.
    creases_dk = ((5, ((3, 12), (16, 26))), (13, ((4, 9), (12, 25))),
                  (21, ((4, 11), (15, 26))), (27, ((6, 12), (15, 25))))
    creases_lt = ((6, ((4, 11), (17, 25))), (14, ((13, 24),)),
                  (22, ((5, 10), (16, 24))), (28, ((7, 11), (16, 23))))
    for x, segs in creases_dk:
        for y0, y1 in segs:
            _block(px, t, x, y0, x + 1, y1, c['jkt_dk'])
    for x, segs in creases_lt:
        for y0, y1 in segs:
            _block(px, t, x, y0, x + 1, y1, c['jkt_lt'])
    # Short compression folds at waist and elbow.
    _block(px, t, 8, 14, 12, 15, c['jkt_dk'])
    _block(px, t, 9, 15, 11, 16, c['jkt_lt'])
    _block(px, t, 16, 19, 20, 20, c['jkt_dk'])
    _block(px, t, 17, 20, 19, 21, c['jkt_lt'])
    _block(px, t, 23, 12, 26, 13, c['jkt_dk'])


def _paint_jacket_dk(px):
    """Belt / straps: dark leather with a lit upper edge and a small square buckle."""
    c, t = COLORS, TILES['jacket_dk']
    _fill(px, t, c['jkt_dk'])
    _block(px, t, 0, 20, 32, 28, c['jkt'])
    _block(px, t, 0, 28, 32, 30, c['jkt_lt'])
    _block(px, t, 0, 4, 32, 6, c['jkt'])
    # Buckle sits on the front of the belt (8 columns around, front = tile x 4..8).
    _block(px, t, 4, 19, 9, 29, c['jkt_lt'])
    _block(px, t, 5, 21, 8, 27, c['jkt_dk'])


def _paint_jacket_lt(px):
    """Lapels: jacket base, light folded edge, dark inner shadow."""
    c, t = COLORS, TILES['jacket_lt']
    _fill(px, t, c['jkt'])
    _block(px, t, 0, 0, 2, 32, c['jkt_lt'])
    _block(px, t, 2, 0, 4, 32, c['jkt_dk'])
    _block(px, t, 14, 0, 16, 32, c['jkt_dk'])
    _block(px, t, 15, 8, 16, 24, c['jkt_lt'])
    _block(px, t, 24, 0, 26, 32, c['jkt_dk'])
    _block(px, t, 0, 0, 32, 2, c['jkt_dk'])
    _block(px, t, 0, 30, 32, 32, c['jkt_dk'])


def _paint_shirt(px):
    """Plain grey tee: flat mid grey with a few soft folds, no camo pattern."""
    c, t = COLORS, TILES['shirt']
    _fill(px, t, c['shirt'])
    _block(px, t, 0, 0, 32, 2, c['shirt_sh'])
    _block(px, t, 0, 30, 32, 32, c['shirt_sh'])
    _block(px, t, 0, 31, 32, 32, c['shirt_lt'])
    _block(px, t, 7, 5, 8, 18, c['shirt_sh'])
    _block(px, t, 7, 22, 8, 29, c['shirt_sh'])
    _block(px, t, 8, 7, 9, 16, c['shirt_lt'])
    _block(px, t, 15, 4, 16, 11, c['shirt_sh'])
    _block(px, t, 15, 16, 16, 26, c['shirt_sh'])
    _block(px, t, 23, 8, 24, 20, c['shirt_sh'])
    _block(px, t, 24, 10, 25, 18, c['shirt_lt'])


def _paint_pants(px):
    """Dark work trousers: seams, hip pocket, and deliberate knee creases."""
    c, t = COLORS, TILES['pants']
    _fill(px, t, c['pants'])
    _block(px, t, 0, 0, 2, 32, c['jkt_dk'])
    _block(px, t, 30, 0, 32, 32, c['jkt_dk'])
    _block(px, t, 2, 4, 3, 28, c['jkt_lt'])
    _block(px, t, 0, 0, 32, 3, c['jkt_dk'])
    _block(px, t, 0, 30, 32, 32, c['jkt_dk'])
    # Front pocket curve with a lit lip.
    _block(px, t, 4, 10, 13, 12, c['jkt_dk'])
    _block(px, t, 4, 12, 6, 16, c['jkt_dk'])
    _block(px, t, 13, 8, 15, 10, c['jkt_dk'])
    _block(px, t, 5, 12, 13, 13, c['jkt_lt'])
    # Knee: stacked creases across the leg, two short lit ridges.
    _block(px, t, 3, 21, 30, 23, c['jkt_dk'])
    _block(px, t, 6, 20, 14, 21, c['jkt_dk'])
    _block(px, t, 18, 20, 27, 21, c['jkt_dk'])
    _block(px, t, 5, 23, 13, 24, c['jkt_lt'])
    _block(px, t, 18, 23, 26, 24, c['jkt_lt'])
    _block(px, t, 8, 25, 13, 26, c['jkt_dk'])
    _block(px, t, 20, 25, 25, 26, c['jkt_dk'])
    _block(px, t, 4, 14, 5, 19, c['jkt_dk'])


def _paint_boots(px):
    """Leather boots. v=0 top: padded collar, lacing, crease, toe seam; v=1 plain toe zone."""
    c, t = COLORS, TILES['boots']
    _fill(px, t, c['boot'])
    _block(px, t, 0, 0, 32, 3, c['boot_dk'])
    _block(px, t, 0, 3, 32, 4, c['hair_lt'])
    _block(px, t, 0, 22, 32, 24, c['boot_dk'])
    _block(px, t, 5, 7, 6, 22, c['boot_dk'])
    _block(px, t, 25, 7, 26, 22, c['boot_dk'])
    for y in (6, 10, 14, 18):
        _block(px, t, 5, y, 12, y + 1, c['boot_dk'])
        _block(px, t, 6, y + 1, 11, y + 2, c['hair_lt'])
    _block(px, t, 7, 25, 13, 26, c['hair_lt'])


def _paint_pocket(px):
    c, t = COLORS, TILES['pocket']
    _fill(px, t, c['jkt'])
    _block(px, t, 0, 0, 16, 1, c['jkt_dk'])
    _block(px, t, 0, 0, 2, 16, c['jkt_dk'])
    _block(px, t, 14, 0, 16, 16, c['jkt_dk'])
    _block(px, t, 0, 8, 16, 9, c['jkt_dk'])
    _block(px, t, 0, 10, 16, 14, c['jkt_dk'])
    _block(px, t, 0, 13, 16, 15, c['jkt_lt'])


def _paint_sole(px):
    c, t = COLORS, TILES['sole']
    _fill(px, t, c['boot_dk'])
    _block(px, t, 0, 6, 16, 9, c['boot'])
    _block(px, t, 0, 13, 16, 16, c['boot'])
    _block(px, t, 0, 9, 16, 10, c['jkt_dk'])


def build_pixels():
    px = [0.0] * (ATLAS_SIZE * ATLAS_SIZE * 4)
    _fill(px, (0, 0, ATLAS_SIZE, ATLAS_SIZE), COLORS['ink'])
    _paint_face(px)
    _paint_hair(px)
    _paint_beard(px)
    _paint_skin(px)
    _paint_hands(px)
    _paint_jacket(px)
    _paint_jacket_dk(px)
    _paint_jacket_lt(px)
    _paint_shirt(px)
    _paint_pants(px)
    _paint_boots(px)
    _paint_pocket(px)
    _paint_sole(px)
    used = set()
    for i in range(0, len(px), 4):
        used.add((round(px[i] * 255), round(px[i + 1] * 255), round(px[i + 2] * 255)))
    if len(used) > 16:
        print('DEBUG used:', sorted(used))
    assert len(used) <= 16, f'atlas uses {len(used)} colours'
    print(f'Atlas palette colours used: {len(used)}')
    return px
