"""Hand-painted 128 px atlas for the survivor. Palette: hard limit 24 colours, no noise."""

import math

ATLAS_SIZE = 128
MAX_COLOURS = 24

# Fase 3B palette: 20 colours actually painted, 4 slots left free for Fase 1C
# (skin / beard retune). Head tiles still use the 1B colours: skin, skin_sh, eye_w,
# ink, lip, hair, hair_dk, hair_lt. skin_hi stays declared for 1C and is not painted.
HEX = {
    # head (frozen during 3B, repainted in 1C)
    'skin': '#D9A78A', 'skin_sh': '#BF9480', 'skin_hi': '#E8C2A8', 'ink': '#392923',
    'eye_w': '#D6C3AC', 'lip': '#C48F78',
    'hair': '#4A3327', 'hair_dk': '#33231B', 'hair_lt': '#5E4434',
    # field jacket: charcoal with a contained pixel mottle (A has dark grey heathered cloth)
    'jkt': '#2A2C31', 'jkt_dk': '#1B1E22', 'jkt_lt': '#353940', 'jkt_hi': '#434850',
    # tee: darker plain grey, no light streaks
    'shirt': '#575B5F', 'shirt_sh': '#43474B',
    # washed-out denim blue (separates from the dark jacket, brown boots and hair)
    'den': '#40587A', 'den_lt': '#4C6789', 'den_dk': '#2C3F59',
    # boots and metal fittings (zip + belt buckle)
    'boot': '#2E2620', 'boot_dk': '#17120F', 'zip_metal': '#676D76',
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


def _hash(ix, iy, seed):
    """Deterministic integer hash -> 0..1 (pixel mottle must be repeatable)."""
    n = (ix * 374761393 + iy * 668265263 + seed * 362437) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n ^= n >> 16
    return (n & 0xFFFF) / 0xFFFF


def _vnoise(x, y, seed):
    """Smooth value noise on the 2 px cell grid; returns 0..1 with most mass near 0.5."""
    ix, iy = math.floor(x), math.floor(y)
    tx, ty = x - ix, y - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a = _hash(ix, iy, seed) * (1 - tx) + _hash(ix + 1, iy, seed) * tx
    b = _hash(ix, iy + 1, seed) * (1 - tx) + _hash(ix + 1, iy + 1, seed) * tx
    return a * (1 - ty) + b * ty


def _paint_jacket(px):
    """Closed dark field jacket: charcoal base with a contained pixel mottle.
    Mottle lives on the 2 px grid (never 1 px streaks): vertically stretched value noise
    picks jkt_dk / jkt / jkt_lt, with a few jkt_hi flecks on the lit upper chest. Tone
    steps are small (<= ~0.06 L) so it reads as heathered cloth, not grey patches.
    The tile edges are the centre-front seam (placket) and the hem/collar rims."""
    c, t = COLORS, TILES['jacket']
    _fill(px, t, c['jkt'])
    for cy in range(16):
        for cx in range(16):
            n = (0.62 * _vnoise(cx / 1.9, cy / 3.1, 7)
                 + 0.38 * _vnoise(cx / 3.6, cy / 5.2, 19) - 0.5)
            n += 0.10 * ((cy - 7.5) / 8.0)          # slightly lighter toward chest/shoulder
            if n > 0.150:
                tone = c['jkt_hi'] if n > 0.255 else c['jkt_lt']
            elif n < -0.105:
                tone = c['jkt_dk']
            else:
                continue
            _block(px, t, cx * 2, cy * 2, cx * 2 + 2, cy * 2 + 2, tone)
    # Placket at the tile seam and the hem / collar rims sit on top of the mottle.
    _block(px, t, 0, 0, 2, 32, c['jkt_dk'])
    _block(px, t, 30, 0, 32, 32, c['jkt_dk'])
    _block(px, t, 0, 0, 32, 2, c['jkt_dk'])        # hem (torso) / shoulder seam (sleeve)
    _block(px, t, 0, 30, 32, 32, c['jkt_dk'])      # collar rim (torso) / cuff (sleeve)


def _paint_jacket_dk(px):
    """Thin leather belt: dark strap, lit upper edge and a metal buckle at the front."""
    c, t = COLORS, TILES['jacket_dk']
    _fill(px, t, c['boot_dk'])
    _block(px, t, 0, 24, 32, 32, c['boot'])       # lit upper half of the strap
    _block(px, t, 0, 0, 32, 3, c['boot'])         # lower stitch line
    _block(px, t, 12, 4, 23, 28, c['zip_metal'])  # buckle frame (front centre, u ~ 0.55)
    _block(px, t, 14, 6, 21, 26, c['boot_dk'])    # inner window: 7 px wide
    _block(px, t, 16, 10, 19, 22, c['zip_metal'])  # prong, centred with 2 px gaps each side


def _paint_pants_hips(px):
    """Washer denim seat for the pelvis: flat blue, seams at the tile edges, soft creases."""
    c, t = COLORS, TILES['pants_hips']
    _fill(px, t, c['den'])
    _block(px, t, 0, 0, 2, 32, c['den_dk'])       # centre seam (tile edges)
    _block(px, t, 30, 0, 32, 32, c['den_dk'])
    _block(px, t, 2, 15, 30, 17, c['den_dk'])     # shadow band under the jacket hem
    _block(px, t, 4, 9, 8, 13, c['den_lt'])       # faint washed fade on the hips
    _block(px, t, 24, 9, 28, 13, c['den_lt'])


def _paint_shirt(px):
    """Plain dark grey tee: flat with two broad soft folds, no light lines."""
    c, t = COLORS, TILES['shirt']
    _fill(px, t, c['shirt'])
    _block(px, t, 0, 0, 32, 2, c['shirt_sh'])
    _block(px, t, 0, 30, 32, 32, c['shirt_sh'])
    _block(px, t, 8, 4, 10, 22, c['shirt_sh'])
    _block(px, t, 20, 6, 22, 26, c['shirt_sh'])


def _paint_pants(px):
    """Washed denim legs: seams at the tile edges, thigh fade, knee whiskers, turned hem."""
    c, t = COLORS, TILES['pants']
    _fill(px, t, c['den'])
    _block(px, t, 0, 0, 2, 32, c['den_dk'])       # front seam (tile edges)
    _block(px, t, 30, 0, 32, 32, c['den_dk'])
    _block(px, t, 6, 4, 8, 11, c['den_lt'])       # soft thigh fade (2 px rubbed streak)
    _block(px, t, 6, 14, 14, 16, c['den_lt'])     # lit fold sitting right on the knee crease
    _block(px, t, 4, 16, 18, 18, c['den_dk'])     # knee whiskers (z ~ 0.50, 2 px tall)
    _block(px, t, 20, 17, 29, 19, c['den_dk'])
    _block(px, t, 8, 20, 17, 22, c['den_dk'])
    _block(px, t, 0, 29, 32, 32, c['den_dk'])     # clean dark hem over the boot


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
    """Flat hand-warmer patch: jacket cloth, dark welt shadow and a soft lip (tone-on-tone)."""
    c, t = COLORS, TILES['pocket']
    _fill(px, t, c['jkt'])
    _block(px, t, 1, 1, 15, 3, c['jkt_dk'])       # top stitch
    _block(px, t, 0, 8, 16, 11, c['jkt_dk'])      # welt shadow
    _block(px, t, 0, 11, 16, 13, c['jkt_lt'])     # lit welt lip (tone-on-tone with the jacket)


def _paint_zip(px):
    """Centre-front zip: dark tape, 2 px metal teeth with 2 px gaps, slider near the V.
    The outer columns are jacket cloth so the strip blends into the chest."""
    c, t = COLORS, TILES['zip']
    _fill(px, t, c['jkt_dk'])
    _block(px, t, 0, 0, 3, 16, c['jkt'])
    _block(px, t, 13, 0, 16, 16, c['jkt'])
    for y in (1, 5):                              # teeth: 4x2 blocks, 2 px of tape between
        _block(px, t, 6, y, 10, y + 2, c['zip_metal'])
    _block(px, t, 4, 10, 12, 12, c['zip_metal'])  # pull-tab head just below the V
    _block(px, t, 5, 12, 11, 16, c['zip_metal'])  # pull-tab body (T-shaped metal pull)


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
