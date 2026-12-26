/**
 * El recinto ferial, con la ITV al lado, y el polígono Ganadero. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0)
 * y no viene en el mapa abierto ni en el Catastro.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** El polígono Ganadero: fincas con tapia de bloque, casetas y naves, y calles de asfalto sin acera. */
export const isRanch = (p) => p.x > 990 && p.x < 2010 && p.z < -3880;
export const isFair = (p) => p.x > -150 && p.x < 950 && p.z > 2790;
/** Calles de los aparcamientos de tierra: sin asfalto ni plazas pintadas. */
export const isDirtLane = (w) => w.line.some(isFair) && w.tags.surface !== 'asphalt';
/** Las naves de la ITV y sus vecinas: están en OpenStreetMap y no en el Catastro. */
export const MISSING = [1354473884, 1354473885, 1354473887, 1354473888, 1354473889, 1354473890, 1354473892, 1354473893, 1354473894, 1354473897, 1354473902, 1354473903].map((id) => [id, 1]);
/** La avenida arbolada del ferial, sin acera. */
export const SIN_ACERA = [35838852, 1075061166, 35838853, 35838854];

/** Explanadas de asfalto. */
export const ASPHALT = [];
/** Edificios que faltan. */
export const SEEN = [];

/** De un punto de la foto aérea del ferial (0,9 m por punto) a metros. */
const seen = (list) => list.map(([u, v]) => ({ x: Math.round((-200 + u * 0.9) * 10) / 10, z: Math.round((2780 + v * 0.9) * 10) / 10 }));
/** Las dos explanadas de las atracciones y las casetas, las avenidas del recinto y el patio de la ITV. */
export const YARDS = [
  [[568, 452], [700, 392], [738, 402], [797, 556], [716, 592], [642, 622]], [[694, 606], [826, 580], [886, 706], [748, 768]],
  [[446, 470], [470, 452], [752, 352], [766, 382], [560, 460], [478, 492]], [[556, 668], [1006, 440], [1012, 456], [830, 552], [566, 684]],
  [[655, 872], [702, 852], [835, 868], [832, 1010], [826, 1060], [802, 1150], [772, 1130], [738, 1040], [698, 960]],
].map(seen);
/** Lo que queda sin asfaltar entre las calles de casetas. */
export const GREEN = [
  [[584, 470], [606, 460], [636, 520], [612, 532]], [[634, 446], [662, 434], [692, 494], [664, 506]], [[690, 424], [714, 414], [742, 474], [718, 486]],
  [[618, 548], [644, 536], [672, 598], [650, 610]], [[672, 524], [700, 510], [726, 566], [698, 580]], [[728, 498], [750, 488], [774, 546], [752, 556]],
].map(seen);
/** Pistas de arena del recinto hípico. */
export const ARENA = [[[834, 322], [910, 286], [922, 332], [850, 362]], [[858, 376], [920, 344], [966, 434], [900, 466]]].map(seen);

/** Donde se junta gente (`caceres-rincones-ferial.ts`): ahí no hay tapia. */
export const CORNERS = [{ x: 1446, z: -3998 }];
/** Aparcamientos de tierra: ni asfalto ni plazas pintadas. */
export const NO_LOT = [1576294808, 1576294813];

/** Postes de la luz a un lado de cada calle del Ganadero, `[12, x, z, rumbo al siguiente, centímetros hasta él]`. */
export function poles({ roads, dist, onRoad, builtAt, wallNear, within }) {
  const out = [];
  for (const w of roads.filter((o) => o.line.some(isRanch))) {
    const row = [];
    let left = 14;
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      for (; left < len; left += 1) {
        const off = w.right + 0.9;
        const p = { x: a.x + ux * left - uz * off, z: a.z + uz * left + ux * off };
        if (!within(p) || !isRanch(p) || onRoad(p, 0.4) || builtAt(p) || wallNear(p, 0.4) || out.some((o) => Math.hypot(o[1] - p.x, o[2] - p.z) < 18)) continue;
        row.push(p);
        left += 36;
      }
      left -= len;
    }
    row.forEach((p, i) => {
      const next = row[i + 1];
      const d = next ? dist(p, next) : 0;
      out.push([12, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, next ? Math.round(Math.atan2(next.x - p.x, next.z - p.z) * 1000) : 0, d && d < 62 ? Math.round(d * 100) : 0]);
    });
  }
  console.log('postes de la luz:', out.length);
  return out;
}

/** Caballos que pastan en las fincas sin construir del Ganadero, de dos en dos o de tres en tres. */
export function herd({ random, onRoad, builtAt, wallNear, trees, dist }) {
  const rnd = random(77);
  const out = [];
  for (let turn = 0; turn < 900 && out.length < 34; turn += 1) {
    const c = { x: 1040 + rnd() * 900, z: -5850 + rnd() * 1850 };
    if (out.some((o) => Math.hypot(o[1] - c.x, o[2] - c.z) < 90)) continue;
    const open = [0, 1, 2, 3, 4, 5, 6, 7].every((k) => { const p = { x: c.x + Math.cos((k * Math.PI) / 4) * 9, z: c.z + Math.sin((k * Math.PI) / 4) * 9 }; return !onRoad(p, 2) && !builtAt(p) && !wallNear(p, 3); });
    if (!open) continue;
    for (let i = 0, n = 2 + Math.floor(rnd() * 2); i < n; i += 1) {
      const p = { x: c.x + Math.cos(i * 2.2) * 5, z: c.z + Math.sin(i * 2.2) * 5 };
      if (trees.some((t) => dist(t, p) < 2.5)) continue;
      out.push([13, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, Math.round(rnd() * 6283), 0]);
    }
  }
  console.log('caballos:', out.length);
  return out;
}

/** Colores de casetas y naves: bloque visto, encalado y enfoscado claro. El Catastro no tiene foto de casi ninguna. */
export const SHED_PAINT = [0, 8, 0, 1, 8, 0, 2, 0, 9];

/** Linderos calcados de la foto aérea, por hojas: origen y metros por punto. El error anda por los dos metros. */
const SHEETS = [
  [1350, -5860, 0.55, [
    [300, 30, 220, 60, 208, 200, 180, 330, 130, 440, 100, 600, 70, 750, 42, 873], [305, 32, 385, 85, 330, 290, 318, 380], [385, 85, 490, 145, 620, 222], [340, 283, 440, 330, 530, 382],
    [310, 385, 460, 490], [390, 310, 362, 365], [815, 5, 935, 165, 850, 262, 735, 185], [830, 300, 815, 330, 890, 470, 960, 600, 1105, 765, 1080, 860], [660, 240, 760, 280, 830, 300], [545, 395, 665, 465],
    [500, 460, 560, 500, 690, 515], [470, 505, 640, 580], [670, 540, 570, 735], [635, 628, 790, 715], [600, 320, 735, 385], [700, 425, 660, 490], [830, 380, 730, 490], [860, 440, 790, 550], [1020, 670, 1000, 790],
    [215, 340, 160, 330], [300, 350, 225, 345], [318, 350, 275, 570], [275, 570, 200, 560], [265, 570, 240, 710], [250, 640, 385, 640],
  ]],
  [1280, -5400, 0.55, [
    [170, 10, 135, 170, 100, 340, 70, 470, 135, 485], [140, 490, 110, 620, 80, 740, 45, 905], [325, 30, 315, 140, 280, 250, 258, 390], [335, 40, 445, 75, 440, 170], [315, 140, 460, 190], [300, 185, 380, 210, 440, 235],
    [280, 235, 350, 265, 330, 325, 405, 345], [260, 350, 390, 385], [245, 400, 240, 490], [280, 400, 270, 490], [185, 375, 258, 395], [135, 165, 200, 185], [120, 225, 190, 245], [115, 290, 185, 300],
    [530, 80, 620, 120, 585, 250], [500, 155, 600, 190], [460, 220, 625, 285, 590, 450], [430, 312, 600, 370], [710, 45, 685, 140, 530, 80], [685, 140, 740, 165, 700, 240], [805, 85, 785, 175], [625, 285, 775, 345],
    [600, 370, 760, 420], [735, 235, 820, 265], [740, 180, 835, 205], [345, 505, 530, 555, 460, 735, 620, 785], [530, 555, 680, 600], [270, 690, 460, 735, 410, 910], [235, 855, 415, 915],
    [440, 420, 420, 520], [510, 440, 470, 530], [590, 480, 570, 560], [690, 510, 630, 580], [880, 115, 985, 150, 960, 205], [865, 175, 960, 205, 1040, 220], [915, 290, 870, 460, 830, 610], [925, 275, 1030, 290],
    [830, 600, 920, 635], [735, 590, 825, 605], [880, 480, 855, 520], [780, 500, 735, 590], [790, 390, 880, 420], [700, 650, 800, 690, 900, 690], [770, 690, 735, 840], [680, 745, 770, 770], [635, 815, 735, 850, 715, 910],
    [740, 870, 830, 900], [1091, 240, 1060, 440, 1020, 650, 975, 800, 940, 920], [1010, 440, 1060, 460], [960, 570, 1040, 590], [950, 625, 1020, 665], [925, 690, 1000, 740], [895, 790, 975, 810], [880, 890, 940, 915], [1000, 505, 1060, 520],
  ]],
  [1230, -4900, 0.45, [
    [160, 0, 130, 180, 90, 350, 75, 420, 50, 560, 25, 630, 5, 710], [225, 60, 365, 125], [230, 90, 240, 160, 235, 215], [290, 20, 285, 85], [180, 165, 240, 215, 230, 260, 350, 295], [90, 345, 210, 365, 340, 380],
    [90, 385, 180, 435, 330, 480], [145, 445, 145, 520, 320, 580], [35, 625, 165, 655, 290, 680], [0, 1000, 210, 1050], [150, 770, 145, 830], [395, 40, 590, 115], [615, 0, 585, 135, 545, 260], [390, 105, 440, 110, 545, 150],
    [370, 285, 520, 340], [560, 250, 720, 300], [520, 330, 500, 395], [370, 330, 515, 365], [560, 305, 710, 345], [545, 345, 700, 400], [425, 390, 410, 540], [800, 165, 900, 190, 850, 400, 830, 460], [705, 435, 835, 470, 950, 500],
    [600, 125, 780, 190], [345, 545, 330, 640, 560, 710], [400, 575, 380, 650], [590, 620, 560, 790], [310, 720, 380, 745, 330, 890], [500, 790, 450, 945], [630, 835, 580, 985], [590, 820, 690, 850], [720, 655, 700, 770, 660, 840],
    [800, 690, 790, 750], [430, 960, 395, 1080, 250, 1035], [395, 1080, 500, 1115], [500, 980, 480, 1100], [310, 1060, 280, 1180], [600, 1000, 560, 1130, 680, 1170], [690, 480, 830, 520], [720, 545, 700, 625], [800, 560, 780, 650], [860, 680, 830, 760],
  ]],
  [1560, -4920, 0.5, [
    [200, 30, 155, 210], [65, 185, 155, 210, 280, 250], [180, 115, 315, 150], [155, 215, 110, 400, 80, 460, 30, 625], [150, 295, 245, 325], [90, 425, 195, 450], [80, 460, 180, 490],
    [460, 70, 440, 180, 410, 260, 385, 340, 345, 430, 310, 550, 270, 680, 215, 870, 180, 1000, 135, 1120], [345, 130, 430, 170], [325, 195, 420, 225], [285, 285, 395, 305], [255, 360, 355, 385], [205, 505, 320, 535], [185, 560, 305, 600],
    [155, 635, 270, 680], [110, 725, 190, 745, 175, 790], [90, 770, 230, 815], [75, 825, 215, 870], [55, 885, 195, 940], [30, 950, 175, 1005], [0, 1060, 135, 1110],
  ]],
  [1000, -4370, 0.5, [
    [85, 65, 70, 215], [90, 60, 330, 125], [85, 100, 300, 155], [45, 215, 300, 270], [45, 215, 5, 430], [225, 260, 180, 490], [0, 430, 180, 495], [365, 10, 345, 180, 300, 270], [370, 5, 620, 55], [450, 120, 435, 180], [345, 180, 440, 215],
    [440, 175, 575, 205], [370, 215, 480, 245, 560, 300], [310, 290, 290, 360], [250, 420, 240, 500], [440, 380, 430, 470, 520, 485], [330, 225, 320, 290], [640, 70, 830, 135, 840, 60, 1065, 120], [745, 130, 720, 260], [605, 240, 755, 270],
    [830, 135, 790, 290, 740, 400], [825, 190, 1005, 225], [820, 270, 985, 315], [785, 320, 980, 365], [570, 360, 690, 385, 810, 425], [670, 270, 655, 375], [700, 275, 695, 385], [740, 285, 735, 395], [810, 425, 770, 575, 730, 730],
    [800, 460, 945, 475], [545, 515, 765, 575], [770, 575, 915, 605], [600, 710, 730, 730], [700, 730, 660, 900], [690, 780, 800, 790], [670, 880, 780, 920], [0, 610, 220, 650], [100, 635, 40, 920], [225, 650, 185, 860, 160, 940, 155, 975],
    [485, 565, 450, 650, 310, 640], [165, 920, 300, 960, 390, 985], [345, 840, 420, 855], [1030, 180, 1120, 200], [1005, 300, 1120, 325], [980, 420, 1095, 450], [960, 540, 1070, 570], [940, 585, 1065, 605], [910, 680, 1030, 710],
    [1120, 420, 1070, 600, 1030, 710, 1000, 790], [995, 840, 945, 990], [700, 940, 680, 1000],
  ]],
];

/**
 * Las tapias del Ganadero: los linderos de la foto y, a los dos lados de cada calle, la que da a ella, con un portón cada
 * treinta y tantos metros. Tramos `[clase, x, z, dx, dz]` en centímetros, con las clases de `FENCES`.
 */
export function ranchWalls({ roads, dist, onRoad, builtAt, wallNear, within, seen }) {
  const [WALL, GATE] = [9, 3];
  const out = [];
  let metres = 0;
  const push = (kind, a, b) => { out.push([kind, ...[a.x, a.z, b.x - a.x, b.z - a.z].map((n) => Math.round(n * 100))]); metres += dist(a, b); };
  const free = (p) => within(p) && isRanch(p) && !onRoad(p, 0.35) && !builtAt(p) && !wallNear(p, 0.35) && seen.every((q) => dist(p, q) > 7);
  /** Pone tapia en los tramos libres de una línea; con `gates`, abre portones. */
  const run = (line, gates) => {
    const row = [];
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.max(1, Math.round(dist(a, b) / 1.5));
      for (let k = i > 1 ? 1 : 0; k <= n; k += 1) row.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    }
    let from = null;
    let since = 14;
    const flush = (end) => { if (from !== null && end > from) for (let k = from; k < end; k += 5) push(WALL, row[k], row[Math.min(end, k + 5)]); from = null; };
    for (let k = 0; k < row.length; k += 1) {
      if (!free(row[k])) { flush(k - 1); continue; }
      if (from === null) from = k;
      if (gates && k - from > 1 && since > 22 && row[k + 5] && [1, 2, 3, 4, 5].every((m) => free(row[k + m]))) {
        flush(k);
        // Uno de cada tres está abierto.
        if (Math.abs(Math.round(row[k].x + row[k].z)) % 3) push(GATE, row[k], row[k + 3]);
        k += 3;
        from = k;
        since = 0;
      }
      since += 1;
    }
    flush(row.length - 1);
  };
  for (const [x0, z0, m, lines] of SHEETS) for (const flat of lines) run(Array.from({ length: flat.length / 2 }, (_, i) => ({ x: x0 + flat[i * 2] * m, z: z0 + flat[i * 2 + 1] * m })), false);
  for (const w of roads.filter((o) => o.line.some(isRanch))) for (const side of [-1, 1]) {
    const off = (side < 0 ? w.right : w.left) + 1.7;
    run(w.line.map((p, i) => {
      const [a, b] = [w.line[Math.max(0, i - 1)], w.line[Math.min(w.line.length - 1, i + 1)]];
      const len = dist(a, b) || 1;
      return { x: p.x + ((b.z - a.z) / len) * off * side, z: p.z - ((b.x - a.x) / len) * off * side };
    }), true);
  }
  console.log('tapias del Ganadero:', Math.round(metres), 'm en', out.length, 'tramos');
  return out;
}
