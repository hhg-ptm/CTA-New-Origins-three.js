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
  /** El cursor queda más allá del alcance del arma. */
  far: boolean;
  /** Parte hecha de la recarga, o `null`. */
  reload: number | null;
  empty: boolean;
}

const IVORY = [242, 236, 220] as const;
const AMBER = [245, 178, 66] as const;
const RED = [232, 62, 44] as const;

/** Marfil sin nadie delante; con alguien, de ámbar a rojo según lo fácil que sea darle. */
export function sightColor(chance: number | null): string {
  if (chance === null) return `rgb(${IVORY.join(' ')})`;
  return `rgb(${AMBER.map((from, i) => Math.round(from + (RED[i]! - from) * chance)).join(' ')})`;
}

/** Hueco del aro con la puntería perfecta, para que se vea bien, y tope. */
const BASE_R = 13;
const MAX_R = 94;

/**
 * Mira de apuntado: un aro partido en cuatro que se abre y se cierra con la
 * puntería real del arma y un punto en el centro, que pasa a ser un aspa si
 * hay un muro por medio. Al recargar, el aro se va llenando.
 */
export class Reticle {
  private readonly rings: SVGCircleElement[];
  private readonly dot: SVGElement;
  private readonly cross: SVGElement;
  private readonly label: SVGElement;
  private last = '';

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true">
      <circle class="edge ring" pathLength="100"/><circle class="ink ring" pathLength="100"/>
      <g class="dot"><circle r="4.4" fill="#000a"/><circle r="2.7" fill="currentColor"/></g>
      <text text-anchor="middle" font-size="13" font-weight="700" fill="currentColor" stroke="#000b" stroke-width="3" paint-order="stroke"/><g class="cross"><path class="edge" d="M-6-6 6 6M6-6-6 6"/><path class="ink" d="M-6-6 6 6M6-6-6 6"/></g></svg>`;
    this.rings = [...root.querySelectorAll<SVGCircleElement>('.ring')];
    this.dot = root.querySelector<SVGElement>('.dot')!;
    this.label = root.querySelector<SVGElement>('text')!;
    this.cross = root.querySelector<SVGElement>('.cross')!;
  }

  show(sight: Sight | null): void {
    if (this.root.hidden !== (sight === null)) {
      this.root.hidden = sight === null;
      document.body.classList.toggle('aiming', sight !== null);
    }
    if (!sight) return;
    this.root.style.transform = `translate(${sight.x}px, ${sight.y}px)`;
    const r = Math.min(MAX_R, BASE_R + sight.radius).toFixed(1);
    const state = `${r}|${sight.chance?.toFixed(2)}|${sight.blocked}|${sight.far}|${sight.reload?.toFixed(2)}|${sight.empty}|${sight.part ?? ''}`;
    if (state === this.last) return;
    this.last = state;
    this.root.style.color = sight.empty && sight.reload === null ? '#9a948a' : sightColor(sight.blocked || sight.far ? null : sight.chance);
    this.root.style.opacity = sight.far || sight.blocked ? '0.6' : '1';
    this.label.textContent = sight.part ?? '';
    this.label.setAttribute('y', String(Number(r) + 17));
    for (const ring of this.rings) {
      ring.setAttribute('r', r);
      // Cuatro arcos iguales, o el avance de la recarga desde arriba.
      ring.setAttribute('stroke-dasharray', sight.reload === null ? '13 12' : `${(sight.reload * 100).toFixed(1)} 100`);
      ring.setAttribute('stroke-dashoffset', sight.reload === null ? '6.5' : '0');
      ring.setAttribute('transform', sight.reload === null ? 'rotate(45)' : 'rotate(-90)');
    }
    this.dot.style.display = sight.blocked ? 'none' : '';
    this.cross.style.display = sight.blocked ? '' : 'none';
  }
}
