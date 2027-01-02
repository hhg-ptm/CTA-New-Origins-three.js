/** Lo que se mira para saber si acaba de pasar algo que merezca guardarse. Son números: compararlos no cuesta nada. */
export interface Marks {
  money: number;
  guns: number;
  cargo: number;
  cars: number;
  /** Garajes y casas, el domicilio y los coches guardados. */
  estate: string;
  clothes: unknown;
  story: string;
  corners: number;
  stars: number;
  /** Malherido o detenido. */
  out: boolean;
  /** Cambios en las viviendas. */
  homes?: number;
}

export type Moment = 'none' | 'moment' | 'urgent';

/** Avisa de los momentos importantes: comprar, cobrar, guardar en un maletero, avanzar la historia, subir de estrellas. */
export class Moments {
  private last: Marks | null = null;

  look(now: Marks): Moment {
    const was = this.last;
    this.last = now;
    if (!was) return 'none';
    // Lo que perjudica se apunta en el acto: recargar no puede borrarlo.
    if (now.stars > was.stars || (now.out && !was.out)) return 'urgent';
    return (Object.keys(now) as (keyof Marks)[]).some((k) => k !== 'stars' && k !== 'out' && now[k] !== was[k]) || now.stars < was.stars || now.out !== was.out ? 'moment' : 'none';
  }
}
