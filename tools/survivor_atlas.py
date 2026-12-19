"""Hand-painted 128 px atlas for the survivor. Palette: hard limit 24 colours, no noise."""

ATLAS_SIZE = 128
MAX_COLOURS = 24

HEX = {
    'skin': '#D9A78A', 'skin_sh': '#BF9480', 'skin_hi': '#E8C2A8', 'ink': '#392923',
    'eye_w': '#D6C3AC', 'lip': '#C48F78',
    'hair': '#4A3327', 'hair_dk': '#33231B', 'hair_lt': '#5E4434',
    'jkt': '#2B2D31', 'jkt_dk': '#1B1D20', 'jkt_lt': '#3F434A',
    'shirt': '#8A8C8B', 'shirt_sh': '#6E706F', 'shirt_lt': '#A4A6A4',
    'pants': '#25272B', 'boot': '#2E2620', 'boot_dk': '#17120F',
}
COLORS = {k: tuple(int(v[i:i + 2], 16) / 255 for i in (1, 3, 5)) for k, v in HEX.items()}
assert len(set(HEX.values())) <= MAX_COLOURS, 'palette must stay at 24 colours'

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
    'pants_hips': (64, 96, 96, 128),
    'pocket': (96, 96, 112, 112),
    'sole': (112, 96, 128, 112),
    'zip': (96, 112, 112, 128),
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
    """64 px painted face. y grows up the tile: 0 = chin (beard), 63 = hairline.
    The decal has four columns (-48, -30, +30, +48 deg), so the flat front quad that
    points straight forward covers tile x 21.5..42.5 only. Every eye/brow pixel stays
    inside tile x 22..42, on that quad, and is edge-on (invisible) in a pure profile."""
    c, t = COLORS, TILES['face']
    _fill(px, t, c['skin'])
    # Flat forehead and cheeks: no highlight stickers, no rosy eye patches, no outline.
    # Nose: shaded flanks, underside and 2x2 nostrils (the bridge is left in base skin).
    _block(px, t, 29, 28, 31, 42, c['skin_sh'])
    _block(px, t, 33, 28, 35, 42, c['skin_sh'])
    _block(px, t, 29, 24, 35, 26, c['skin_sh'])
    _block(px, t, 29, 26, 31, 28, c['ink'])
    _block(px, t, 33, 26, 35, 28, c['ink'])
    # Eyes: 2 px shadow row for the tired upper lid, 2 px lash line, 2 px sclera slit
    # with a 3 px pupil sitting toward the bridge. Left eye x 22..30, right x 34..42.
    _block(px, t, 22, 42, 30, 44, c['skin_sh'])   # left lid shadow
    _block(px, t, 22, 40, 30, 42, c['ink'])       # left lash line
    _block(px, t, 23, 38, 29, 40, c['eye_w'])     # left sclera slit
    _block(px, t, 26, 38, 29, 40, c['ink'])       # left pupil
    _block(px, t, 34, 42, 42, 44, c['skin_sh'])   # right lid shadow
    _block(px, t, 34, 40, 42, 42, c['ink'])       # right lash line
    _block(px, t, 35, 38, 41, 40, c['eye_w'])     # right sclera slit
    _block(px, t, 35, 38, 38, 40, c['ink'])       # right pupil
    # Brows: thin 2 px, almost horizontal, inner half 1 px higher (outer end drops).
    _block(px, t, 22, 45, 26, 47, c['hair'])
    _block(px, t, 26, 46, 30, 48, c['hair'])
    _block(px, t, 34, 46, 38, 48, c['hair'])
    _block(px, t, 38, 45, 42, 47, c['hair'])
    # Lower lip between the geometric moustache and the beard.
    _block(px, t, 28, 15, 36, 19, c['lip'])
    _block(px, t, 28, 17, 36, 19, c['skin'])


def _paint_hair(px):
    """Short fitted hair: a few broad clumps, no rim band and no 1 px streaks."""
    c, t = COLORS, TILES['hair']
    _fill(px, t, c['hair'])
    _block(px, t, 2, 4, 7, 24, c['hair_lt'])
    _block(px, t, 10, 7, 14, 21, c['hair_dk'])
    _block(px, t, 16, 3, 21, 19, c['hair_lt'])
    _block(px, t, 22, 5, 26, 24, c['hair_dk'])
    _block(px, t, 27, 8, 30, 21, c['hair_lt'])
    # Lit crown plane.
    _block(px, t, 0, 26, 32, 32, c['hair_lt'])
    _block(px, t, 11, 24, 21, 29, c['hair_lt'])


def _paint_beard(px):
    """Beard block that follows the jaw: three large soft clumps, rim left in base tone."""
    c, t = COLORS, TILES['beard']
    _fill(px, t, c['hair'])
    _block(px, t, 4, 6, 12, 21, c['hair_dk'])
    _block(px, t, 12, 9, 20, 25, c['hair_lt'])
    _block(px, t, 21, 5, 28, 20, c['hair_dk'])


def _paint_skin(px):
    c, t = COLORS, TILES['skin']
    _fill(px, t, c['skin'])


def _paint_hands(px):
    c, t = COLORS, TILES['hands']
    _fill(px, t, c['skin'])
    _block(px, t, 0, 0, 32, 3, c['skin_sh'])
    _block(px, t, 12, 6, 14, 26, c['skin_sh'])
    _block(px, t, 20, 8, 22, 24, c['skin_sh'])


def _paint_jacket(px):
    """Closed dark field jacket: charcoal base with broad jagged folds (>=2 px blocks).
    The tile edges are the centre-front seam / V trim, so both get the placket paint."""
    c, t = COLORS, TILES['jacket']
    _fill(px, t, c['jkt'])
    _block(px, t, 0, 0, 2, 32, c['jkt_dk'])
    _block(px, t, 30, 0, 32, 32, c['jkt_dk'])
    _block(px, t, 0, 0, 32, 2, c['jkt_dk'])        # hem
    _block(px, t, 0, 30, 32, 32, c['jkt_dk'])      # shoulder / collar seam
    # Broad dark folds running down the torso and sleeves (stepped, not pinstripes).
    for x0, y0, x1, y1 in ((4, 4, 7, 10), (5, 10, 8, 15), (7, 15, 9, 22),
                           (11, 6, 14, 14), (12, 14, 14, 18), (14, 18, 16, 25),
                           (18, 3, 22, 9), (19, 9, 22, 14), (21, 14, 23, 20),
                           (25, 5, 27, 13), (24, 13, 26, 18), (25, 18, 28, 24)):
        _block(px, t, x0, y0, x1, y1, c['jkt_dk'])
    # Lighter ridges beside the folds.
    for x0, y0, x1, y1 in ((8, 6, 10, 12), (9, 16, 11, 21), (15, 4, 17, 10),
                           (16, 19, 18, 23), (23, 8, 25, 13)):
        _block(px, t, x0, y0, x1, y1, c['jkt_lt'])
    # Short horizontal breaks at waist, chest and elbow (jagged mottle).
    for x0, y0, x1, y1 in ((4, 12, 9, 14), (12, 15, 18, 17), (20, 12, 25, 14), (6, 22, 11, 24)):
        _block(px, t, x0, y0, x1, y1, c['jkt_lt'])
    for x0, y0, x1, y1 in ((10, 18, 14, 20), (16, 23, 20, 25), (26, 23, 30, 25)):
        _block(px, t, x0, y0, x1, y1, c['jkt_dk'])


def _paint_jacket_dk(px):
    """Thin leather belt: dark band, lit top edge and a square buckle at the front centre."""
    c, t = COLORS, TILES['jacket_dk']
    _fill(px, t, c['jkt_dk'])
    _block(px, t, 0, 26, 32, 32, c['jkt'])        # lit upper half
    _block(px, t, 0, 29, 32, 32, c['jkt_lt'])     # top edge highlight
    _block(px, t, 0, 0, 32, 3, c['jkt'])          # lower stitch line
    _block(px, t, 13, 4, 22, 28, c['jkt_lt'])     # buckle frame (front centre, u ~ 0.55)
    _block(px, t, 15, 6, 20, 26, c['jkt_dk'])
    _block(px, t, 17, 10, 19, 22, c['jkt_lt'])


def _paint_pants_hips(px):
    """Plain trouser seat for the pelvis: no pockets, centre seam and one soft crease."""
    c, t = COLORS, TILES['pants_hips']
    _fill(px, t, c['pants'])
    _block(px, t, 0, 0, 2, 32, c['jkt_dk'])
    _block(px, t, 30, 0, 32, 32, c['jkt_dk'])
    _block(px, t, 2, 10, 30, 12, c['jkt_dk'])


def _paint_shirt(px):
    """Plain grey tee: flat grey with two soft folds, no stripes."""
    c, t = COLORS, TILES['shirt']
    _fill(px, t, c['shirt'])
    _block(px, t, 0, 0, 32, 2, c['shirt_sh'])
    _block(px, t, 0, 30, 32, 32, c['shirt_sh'])
    _block(px, t, 9, 4, 11, 22, c['shirt_sh'])
    _block(px, t, 11, 6, 13, 18, c['shirt_lt'])
    _block(px, t, 20, 6, 22, 26, c['shirt_sh'])
    _block(px, t, 22, 10, 24, 20, c['shirt_lt'])


def _paint_pants(px):
    """Work trousers: pressed front crease at the tile seam, stacked knee folds (2 px)."""
    c, t = COLORS, TILES['pants']
    _fill(px, t, c['pants'])
    _block(px, t, 0, 0, 2, 32, c['jkt_dk'])       # pressed front crease (tile seam)
    _block(px, t, 30, 0, 32, 32, c['jkt_dk'])
    _block(px, t, 4, 16, 18, 18, c['jkt_dk'])     # knee creases (z ~ 0.50), calm and broad
    _block(px, t, 20, 17, 29, 19, c['jkt_dk'])
    _block(px, t, 7, 20, 16, 22, c['jkt_dk'])
    _block(px, t, 6, 14, 13, 16, c['jkt_lt'])
    _block(px, t, 0, 29, 32, 32, c['jkt_dk'])     # hem over the boot


def _paint_boots(px):
    """Chunky leather boots. y=0 is the shaft top (hidden in the hem), y=31 the sole.
    The tile seam is the boot's front centre, so the lace placket straddles both edges."""
    c, t = COLORS, TILES['boots']
    _fill(px, t, c['boot'])
    _block(px, t, 0, 0, 32, 4, c['boot_dk'])      # padded collar under the hem
    _block(px, t, 0, 4, 32, 6, c['boot'])         # lit collar edge
    _block(px, t, 0, 5, 2, 29, c['boot_dk'])      # tongue / lace placket (front centre)
    _block(px, t, 30, 5, 32, 29, c['boot_dk'])
    for y in (7, 11, 15, 19):                     # lace rungs (2x2 blocks on the seam)
        _block(px, t, 0, y, 2, y + 2, c['hair_lt'])
        _block(px, t, 30, y, 32, y + 2, c['hair_lt'])
    _block(px, t, 8, 6, 10, 23, c['boot_dk'])     # side seams
    _block(px, t, 22, 6, 24, 23, c['boot_dk'])
    _block(px, t, 4, 20, 14, 22, c['boot_dk'])    # stacked ankle creases
    _block(px, t, 18, 20, 28, 22, c['boot_dk'])
    _block(px, t, 5, 22, 12, 24, c['hair_lt'])
    _block(px, t, 20, 22, 27, 24, c['hair_lt'])
    _block(px, t, 0, 24, 32, 26, c['boot_dk'])    # rounded toe cap seam
    _block(px, t, 2, 26, 30, 28, c['hair_lt'])


def _paint_pocket(px):
    """Flat painted hand-warmer pocket: lit flap edge over a dark shadow line."""
    c, t = COLORS, TILES['pocket']
    _fill(px, t, c['jkt'])
    _block(px, t, 0, 9, 16, 11, c['jkt_dk'])
    _block(px, t, 0, 11, 16, 13, c['jkt_lt'])
    _block(px, t, 2, 13, 14, 16, c['jkt_dk'])
    _block(px, t, 1, 1, 15, 3, c['jkt_dk'])


def _paint_zip(px):
    """Centre-front zip placket: dark tape, alternating light teeth, pull tab at the top."""
    c, t = COLORS, TILES['zip']
    _fill(px, t, c['jkt_dk'])
    _block(px, t, 0, 0, 3, 16, c['jkt'])
    _block(px, t, 13, 0, 16, 16, c['jkt'])
    for y in (2, 6, 10):
        _block(px, t, 6, y, 10, y + 2, c['jkt_lt'])
    _block(px, t, 5, 13, 11, 16, c['jkt_lt'])     # pull tab just below the V


def _paint_sole(px):
    """Rubber sole slab: dark tread, broad midsole, welt and lit top edge."""
    c, t = COLORS, TILES['sole']
    _fill(px, t, c['boot_dk'])
    _block(px, t, 0, 4, 16, 9, c['boot'])         # midsole rubber
    _block(px, t, 0, 9, 16, 11, c['boot_dk'])     # groove
    _block(px, t, 0, 11, 16, 14, c['boot'])       # welt side
    _block(px, t, 0, 14, 16, 16, c['hair_lt'])    # lit top edge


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
    _paint_pants_hips(px)
    _paint_shirt(px)
    _paint_pants(px)
    _paint_boots(px)
    _paint_pocket(px)
    _paint_zip(px)
    _paint_sole(px)
    used = set()
    for i in range(0, len(px), 4):
        used.add((round(px[i] * 255), round(px[i + 1] * 255), round(px[i + 2] * 255)))
    if len(used) > MAX_COLOURS:
        print('DEBUG used:', sorted(used))
    assert len(used) <= MAX_COLOURS, f'atlas uses {len(used)} colours'
    print(f'Atlas palette colours used: {len(used)}')
    return px
