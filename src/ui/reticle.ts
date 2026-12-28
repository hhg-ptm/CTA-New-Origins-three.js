/** Lo que la mira cuenta en cada momento. */
export interface Sight {
  x: number;
  y: number;
  /** Radio en píxeles de la zona donde puede caer el disparo. */
  radius: number;
  /** Probabilidad de acertar a quien está en la línea, o `null` si no hay nadie. */
  chance: number | null;
  /** Parte del cuerpo señalada, si no es el tronco. */
  part?: string | undefined;
  /** Hay un muro antes de llegar al cursor. */
  blocked: boolean;
  /** Fija en el centro, a ras de suelo, y no en el sitio del cursor. */
  centred?: boolean;
  /** El cursor queda más allá del alcance del arma. */
  far: boolean;
  /** Parte hecha de la recarga, o `null`. */
  reload: number | null;
  empty: boolean;
  /** Dibujo de la mira: el del arma al apuntar, un punto sin apuntar y casi nada si ya se mira por las del arma. */
  kind: SightKind;
}

export type SightKind = 'pistol' | 'smg' | 'shotgun' | 'melee' | 'hip' | 'irons';

const IVORY = [242, 236, 220] as const;
const AMBER = [245, 178, 66] as const;
const RED = [232, 62, 44] as const;

/** Marfil sin nadie delante; con alguien, de ámbar a rojo según lo fácil que sea darle. */
export function sightColor(chance: number | null): string {
  if (chance === null) return `rgb(${IVORY.join(' ')})`;
  return `rgb(${AMBER.map((from, i) => Math.round(from + (RED[i]! - from) * chance)).join(' ')})`;
}

/** Hueco con la puntería perfecta, para que se vea bien, y tope. */
const BASE_R: Record<SightKind, number> = { pistol: 7, smg: 9, shotgun: 15, melee: 12, hip: 5, irons: 0 };
const MAX_R = 94;
const HIT_MS = 260;

const line = (x0: number, y0: number, x1: number, y1: number): string => `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`;
/** Arco de circunferencia entre dos ángulos, en grados desde la derecha. */
function arc(r: number, from: number, to: number): string {
  const at = (deg: number): string => `${(r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M${at(from)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(to)}`;
}

/** Trazos de cada mira, abiertos `r` píxeles. */
export function sightPath(kind: SightKind, r: number): string {
  switch (kind) {
    // Cruz fina, para afinar tiro a tiro.
    case 'pistol': return [line(-r - 11, 0, -r, 0), line(r, 0, r + 11, 0), line(0, -r - 11, 0, -r), line(0, r, 0, r + 11)].join('');
    // Sin trazo arriba, que es adonde se va la ráfaga, y con las esquinas marcadas.
    case 'smg': {
      const c = r + 7;
      const corner = (sx: number, sy: number): string => `M${sx * c} ${sy * (c - 6)}V${sy * c}H${sx * (c - 6)}`;
      return [line(-r - 8, 0, -r, 0), line(r, 0, r + 8, 0), line(0, r, 0, r + 8), corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)].join('');
    }
    // Lo que abarcan los perdigones.
    case 'shotgun': return [arc(r, -52, 52), arc(r, 128, 232), line(0, -r - 3, 0, -r + 4), line(0, r - 4, 0, r + 3)].join('');
    case 'melee': return [arc(r, 25, 65), arc(r, 115, 155), arc(r, 205, 245), arc(r, 295, 335)].join('');
    default: return '';
  }
}

/**
 * Mira de apuntado, distinta para cada arma. Los trazos se abren y se cierran con la puntería
 * real; un aspa avisa de que hay un muro por medio. Al recargar, un aro se va llenando, y al
 * acertar salta una marca, roja si ha sido mortal.
 */
export class Reticle {
  private readonly strokes: SVGPathElement[];
  private readonly ring: SVGElement;
  private readonly dot: SVGElement;
  private readonly cross: SVGElement;
  private readonly mark: SVGElement;
  private readonly label: SVGElement;
  /** Hace de cursor. */
  private instead = false;
  private last = '';
  private hitAt = -Infinity;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true">
      <path class="edge stroke"/><path class="ink stroke"/>
      <g class="ring"><circle class="edge" r="20" pathLength="100"/><circle class="ink" r="20" pathLength="100"/></g>
      <g class="dot"><circle r="3.1" fill="#000a"/><circle r="1.8" fill="currentColor"/></g>
      <text text-anchor="middle" font-size="13" font-weight="700" fill="currentColor" stroke="#000b" stroke-width="3" paint-order="stroke"/><g class="cross"><path class="edge" d="M-6-6 6 6M6-6-6 6"/><path class="ink" d="M-6-6 6 6M6-6-6 6"/></g>
      <g class="mark"><path class="edge" d="M-15-15-7-7M15-15 7-7M-15 15-7 7M15 15 7 7"/><path class="ink" d="M-15-15-7-7M15-15 7-7M-15 15-7 7M15 15 7 7"/></g></svg>`;
    this.strokes = [...root.querySelectorAll<SVGPathElement>('.stroke')];
    this.ring = root.querySelector<SVGElement>('.ring')!;
    this.dot = root.querySelector<SVGElement>('.dot')!;
    this.label = root.querySelector<SVGElement>('text')!;
    this.cross = root.querySelector<SVGElement>('.cross')!;
    this.mark = root.querySelector<SVGElement>('.mark')!;
    this.mark.style.opacity = '0';
  }

  /** El disparo ha dado a alguien. */
  hit(fatal: boolean): void {
    this.hitAt = performance.now();
    this.mark.style.color = fatal ? '#ff4634' : '#fff';
  }

  show(sight: Sight | null): void {
    this.root.hidden = sight === null;
    // En el centro no va con el cursor: si el navegador no lo tiene capturado, hay que verlo.
    const instead = sight !== null && !sight.centred;
    if (instead !== this.instead) document.body.classList.toggle('aiming', instead);
    this.instead = instead;
    if (!sight) return;
    this.root.style.transform = `translate(${sight.x}px, ${sight.y}px)`;
    this.mark.style.opacity = Math.max(0, 1 - (performance.now() - this.hitAt) / HIT_MS).toFixed(2);
    const r = Math.min(MAX_R, BASE_R[sight.kind] + sight.radius);
    const state = `${sight.kind}|${r.toFixed(1)}|${sight.chance?.toFixed(2)}|${sight.blocked}|${sight.far}|${sight.reload?.toFixed(2)}|${sight.empty}|${sight.part ?? ''}`;
    if (state === this.last) return;
    this.last = state;
    this.root.style.color = sight.empty && sight.reload === null ? '#9a948a' : sightColor(sight.blocked || sight.far ? null : sight.chance);
    this.root.style.opacity = sight.far || sight.blocked || sight.kind === 'hip' ? '0.65' : '1';
    this.label.textContent = sight.kind === 'hip' ? '' : sight.part ?? '';
    this.label.setAttribute('y', String(Math.round(Math.max(r, 12) + 27)));
    const path = sightPath(sight.kind, r);
    for (const stroke of this.strokes) stroke.setAttribute('d', path);
    this.ring.style.display = sight.reload === null ? 'none' : '';
    for (const circle of this.ring.children) circle.setAttribute('stroke-dasharray', `${((sight.reload ?? 0) * 100).toFixed(1)} 100`);
    // Con las miras del arma en el ojo, el punto solo sale si hay alguien delante.
    this.dot.style.display = sight.blocked || (sight.kind === 'irons' && sight.chance === null) ? 'none' : '';
    this.cross.style.display = sight.blocked ? '' : 'none';
  }
}
