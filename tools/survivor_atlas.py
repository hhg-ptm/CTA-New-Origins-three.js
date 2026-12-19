"""Hand-painted 128 px atlas for the survivor. Palette: hard limit 24 colours, no noise."""

import math

ATLAS_SIZE = 128
MAX_COLOURS = 24

# Fase 1C palette: 23 colours painted of 24 (1 slot free for the final pass).
# Head: paler/less saturated skin with its own highlight and deep shadow, warm
# chestnut hair and a separate darker beard trio. Body colours are untouched since
# 3B (ae2f2b8) so every body tile stays pixel-identical.
HEX = {
    # head: warm beige skin, warmer/saturated shadow (stops the shaded planes reading
    # ash-grey under ACES + cool fill), warm cream highlight, deep socket/crease
    'skin': '#D9B28A', 'skin_sh': '#BE8A62', 'skin_hi': '#EDD1A2', 'skin_dk': '#8C6247',
    'ink': '#2B1D17', 'eye_w': '#CEBAA1', 'lip': '#AE7D69',
    # warm chestnut hair. hair_lt stays #5E4434: boots reuse that palette key for
    # laces/creases and body tiles must remain pixel-identical to 3B.
    'hair': '#523626', 'hair_dk': '#352318', 'hair_lt': '#5E4434',
    # separate beard trio: darker/earthier than the hair so the mass reads on its own
    'beard': '#4B2F21', 'beard_dk': '#342015', 'beard_lt': '#64422E',
    # field jacket: charcoal lifted a touch for the game's ACES curve, with sparse
    # isolated 2x2 flecks only (no jkt_hi: it read as patches on chest, hem and cuffs)
    'jkt': '#30343A', 'jkt_dk': '#25292E', 'jkt_lt': '#393D44',
    # tee: darker plain grey, no light streaks
    'shirt': '#575B5F', 'shirt_sh': '#43474B',
    # washed-out denim blue, desaturated slightly for ACES; seams only (no stripes)
    'den': '#475A70', 'den_dk': '#2F3F52',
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
    """64 px face decal. Only tile x 21.5..42.5 lies on the flat front quad; the outer
    columns wrap the cheeks, so every feature stays inside tile x 22..42.
    Fase 1C: compact, softer features. Big sclera bars and high-contrast brows are gone:
    eyes are 3x2 px with a muted sclera corner, brows are thin low-contrast hair, nose is
    reduced to nostril/underside shadow (the small mesh carries the form)."""
    c, t = COLORS, TILES['face']
    _fill(px, t, c['skin'])
    # Forehead: just a thin warm highlight strip under the hairline that fades into
    # the base skin below; no rectangular block (the outer cheek wrap columns stay
    # plain base skin too).
    _block(px, t, 27, 57, 37, 59, c['skin_hi'])
    _block(px, t, 29, 55, 35, 57, c['skin_hi'])
    # Eye sockets: one soft shade band under each brow.
    _block(px, t, 23, 40, 29, 44, c['skin_sh'])
    _block(px, t, 35, 40, 41, 44, c['skin_sh'])
    # Brows: one brow line with a slightly thicker inner head, low contrast.
    _block(px, t, 23, 45, 30, 46, c['hair'])
    _block(px, t, 26, 44, 30, 46, c['hair'])
    _block(px, t, 34, 45, 41, 46, c['hair'])
    _block(px, t, 34, 44, 38, 46, c['hair'])
    # Eyes: 3x2 px, deep set; 2 px dark pupil/lash + muted sclera at outer lower corner.
    _block(px, t, 24, 39, 27, 40, c['ink'])      # left lash line
    _block(px, t, 25, 38, 27, 39, c['ink'])      # left pupil
    _block(px, t, 24, 38, 25, 39, c['eye_w'])    # left outer sclera
    _block(px, t, 37, 39, 40, 40, c['ink'])      # right lash line
    _block(px, t, 37, 38, 39, 39, c['ink'])      # right pupil
    _block(px, t, 39, 38, 40, 39, c['eye_w'])    # right outer sclera
    # Nose: only nostril and underside shadow; no painted side bars.
    _block(px, t, 28, 24, 36, 26, c['skin_sh'])
    _block(px, t, 29, 26, 31, 28, c['skin_dk'])
    _block(px, t, 33, 26, 35, 28, c['skin_dk'])
    # Lower lip: small patch framed by the moustache above and beard below.
    _block(px, t, 30, 15, 34, 16, c['lip'])
    _block(px, t, 29, 13, 35, 15, c['lip'])
    _block(px, t, 29, 12, 35, 13, c['skin_dk'])


def _paint_hair(px):
    """Short chestnut hair with volume: dark underlayers at the nape/above the ears,
    broad lit clumps climbing from the temples and a lighter crown/top plane (the top
    cap samples the upper tile band). u=0/1 is the front-centre seam, so the quiff is
    painted across the wrap."""
    c, t = COLORS, TILES['hair']

    def wb(x0, y0, x1, y1, col):
        for yy in range(max(0, y0), min(32, y1)):
            for xx in range(x0, x1):
                _put(px, t[0] + (xx % 32), t[1] + yy, col)

    _fill(px, t, c['hair'])
    # Dark underlayers: nape/back and the lower sides above the ears.
    wb(9, 0, 23, 10, c['hair_dk'])
    wb(5, 0, 9, 8, c['hair_dk'])
    wb(23, 0, 27, 8, c['hair_dk'])
    # Mid/base clumps breaking up the dark nape (not a rim band).
    wb(12, 9, 16, 21, c['hair'])
    wb(18, 9, 21, 24, c['hair_dk'])
    wb(7, 7, 10, 19, c['hair'])
    wb(22, 7, 25, 19, c['hair'])
    # Lit side clumps sweeping up to the crown.
    wb(4, 10, 8, 23, c['hair_lt'])
    wb(24, 11, 28, 24, c['hair_lt'])
    wb(7, 20, 11, 29, c['hair_lt'])
    wb(21, 21, 25, 30, c['hair_lt'])
    wb(11, 22, 15, 29, c['hair_lt'])
    wb(16, 24, 20, 30, c['hair_lt'])
    # Front quiff: broad lit mass crossing the tile seam x=31/0.
    wb(28, 13, 32, 26, c['hair_lt'])
    wb(0, 13, 4, 26, c['hair_lt'])
    wb(28, 7, 32, 13, c['hair'])
    wb(0, 7, 4, 13, c['hair'])
    # Top/crown plane (sampled by the cap and the top row): lit, with two clump breaks.
    wb(0, 25, 32, 32, c['hair_lt'])
    wb(9, 25, 13, 32, c['hair'])
    wb(17, 26, 20, 32, c['hair_dk'])
    wb(28, 27, 32, 32, c['hair'])
    wb(0, 27, 2, 32, c['hair'])


def _paint_beard(px):
    """Beard mass: separate earthier trio. Broad vertical clumps: lit cheek/chin
    planes, dark creases and dark sides behind the jaw/under the chin. u=0.5 is the
    front centre. The local x 9..23 / y 17..29 window is also the moustache ribbon's
    dedicated UV rect, so the upper lip highlights stay consistent."""
    c, t = COLORS, TILES['beard']
    _fill(px, t, c['beard'])
    # Outer sides near ears and nape: keep base tone (the old dark outer band sampled
    # by the 80-100 deg columns read as a black wedge beside the cheek under ACES).
    # Underside/hem shadow: only the bottom 3 rows, wrapping the sides.
    _block(px, t, 0, 0, 32, 3, c['beard_dk'])
    # Big lit/dark clumps on the front and cheeks: one thin dark crease left of
    # centre (was a 3 px dark column = black band beside the cheek under ACES),
    # broad lit cheek planes; no full-height dark column on the side.
    _block(px, t, 5, 4, 10, 25, c['beard_lt'])
    _block(px, t, 11, 8, 12, 24, c['beard_dk'])
    _block(px, t, 13, 3, 19, 16, c['beard_lt'])
    _block(px, t, 23, 6, 27, 24, c['beard_lt'])
    # Moustache ribbon sub-rect (x 9..23, y 17..29): dark underside, lit body/top.
    _block(px, t, 9, 17, 23, 19, c['beard_dk'])
    _block(px, t, 10, 19, 22, 25, c['beard'])
    _block(px, t, 11, 25, 21, 29, c['beard_lt'])


def _paint_skin(px):
    c, t = COLORS, TILES['skin']
    _fill(px, t, c['skin'])


def _paint_hands(px):
    """Hands share the paler skin but stay a touch more muted than the face: broad
    cuff/underside/side shade blocks, no finger detail work."""
    c, t = COLORS, TILES['hands']
    _fill(px, t, c['skin'])
    _block(px, t, 0, 0, 32, 4, c['skin_sh'])
    _block(px, t, 0, 28, 32, 32, c['skin_sh'])
    _block(px, t, 7, 5, 10, 27, c['skin_sh'])
    _block(px, t, 21, 6, 24, 26, c['skin_sh'])
    _block(px, t, 0, 10, 3, 24, c['skin_sh'])
    _block(px, t, 29, 10, 32, 24, c['skin_sh'])


def _hash(ix, iy, seed):
    """Deterministic integer hash -> 0..1 (pixel mottle must be repeatable)."""
    n = (ix * 374761393 + iy * 668265263 + seed * 362437) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n ^= n >> 16
    return (n & 0xFFFF) / 0xFFFF


def _paint_jacket(px):
    """Closed dark field jacket: charcoal base with sparse isolated 2x2 flecks.
    The tile is shared by the torso (32 px around ~1.1 m) and each sleeve, so a
    2 px cell is already ~7 cm wide on the chest: contiguous noise blobs read as
    rectangular patches. Each cell is therefore chosen independently and light
    cells may not touch an orthogonal neighbour (max cluster = one 2x2 fleck) and
    only live away from the hem/shoulder (y<20) and collar/cuff (y>52) bands.
    jkt_hi was removed: those flecks were the bright patches seen in game."""
    c, t = COLORS, TILES['jacket']
    _fill(px, t, c['jkt'])
    nx = ny = 16                                   # 16 x 16 cells of 2 x 2 px
    light = [[False] * ny for _ in range(nx)]
    for cy in range(ny):
        for cx in range(nx):
            h = _hash(cx, cy, 31)
            tone = None
            if 10 <= cy <= 25 and h < 0.16:
                touches = ((cx > 0 and light[cx - 1][cy]) or
                           (cx < nx - 1 and light[cx + 1][cy]) or
                           (cy > 0 and light[cx][cy - 1]) or
                           (cy < ny - 1 and light[cx][cy + 1]))
                if not touches:
                    light[cx][cy] = True
                    tone = c['jkt_lt']
            elif h > 0.81:
                tone = c['jkt_dk']
            if tone:
                _block(px, t, cx * 2, cy * 2, cx * 2 + 2, cy * 2 + 2, tone)
    # Placket at the tile seam and the hem / collar rims sit on top of the flecks.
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
    """Washer denim seat: flat blue, fine seams at the front, shadow under the hem.
    No highlight blocks: on the pelvis a 2 px cell is several cm wide and read as
    square patches on the hips. Row 0 = crotch, row 31 = waistband."""
    c, t = COLORS, TILES['pants_hips']
    _fill(px, t, c['den'])
    _block(px, t, 0, 0, 2, 32, c['den_dk'])       # 2 px centre seam on one side of the tile join
    _block(px, t, 2, 26, 30, 29, c['den_dk'])     # shadow tucked under the belt / jacket hem


def _paint_shirt(px):
    """Plain dark grey tee: flat with two broad soft folds, no light lines."""
    c, t = COLORS, TILES['shirt']
    _fill(px, t, c['shirt'])
    _block(px, t, 0, 0, 32, 2, c['shirt_sh'])
    _block(px, t, 0, 30, 32, 32, c['shirt_sh'])
    _block(px, t, 8, 4, 10, 22, c['shirt_sh'])
    _block(px, t, 20, 6, 22, 26, c['shirt_sh'])


def _paint_pants(px):
    """Washed denim legs: flat blue with only fine dark seams at the tile edges and
    the hem over the boot. No thigh/highlight streak (a 2 px cell wraps ~1/4 of the
    leg and ran hip-to-knee like pyjama stripes) and no knee blocks: they sit on the
    side quarters and looked like patches, so the knee is left to geometry/shading."""
    c, t = COLORS, TILES['pants']
    _fill(px, t, c['den'])
    _block(px, t, 0, 0, 2, 32, c['den_dk'])       # fine front seam (2 px, tile join)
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
