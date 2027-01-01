import type { Offer, ShopSpec } from './shop';

/** Un arma que se puede soltar para hacer sitio. */
export interface Swappable {
  id: string;
  name: string;
  image: string;
  /** Licencia y balas que lleva dentro. */
  note: string;
}

/** Dónde puede acabar la que se suelta. */
export interface Place {
  id: string;
  verb: string;
  text: string;
}

export interface SwapSpec {
  /** La que se quiere coger. */
  wanted: string;
  long: boolean;
  most: number;
  old: readonly Swappable[];
  places: readonly Place[];
  money(): number;
  /** Cambia una por otra y cuenta cómo ha ido. */
  swap(id: string, place: string): string;
  /** Se queda como estaba. */
  cancel(): void;
  /** Se ha cerrado sin volver a donde se estaba. */
  leave?: (() => void) | undefined;
}

/** Pantalla para elegir qué arma se deja. Con dos sitios donde dejarla, el segundo va en el otro botón. */
export function swapScreen(s: SwapSpec): ShopSpec {
  const [first, second] = s.places;
  return {
    name: 'No te cabe',
    line: `Llevas ${s.most} armas ${s.long ? 'largas' : 'cortas'}. ¿Cuál dejas por ${s.wanted}?`,
    money: s.money,
    back: s.cancel,
    ...(s.leave ? { onClose: s.leave } : {}),
    tabs: [{
      title: 'Cambiar', empty: '',
      offers: (): Offer[] => [
        ...s.old.map((o): Offer => ({
          id: `cambia-${o.id}`, name: o.name, image: o.image, price: 0, tag: '', owned: o.note, verb: first!.verb, text: first!.text,
          run: () => s.swap(o.id, first!.id),
          ...(second ? { also: { verb: second.verb, run: () => s.swap(o.id, second.id) } } : {}),
        })),
        { id: 'cambia-nada', name: 'Cancelar', image: '', price: 0, tag: '', verb: 'Quedarme como estoy', text: 'No coges nada y no se cobra nada.', run() { s.cancel(); return ''; } },
      ],
    }],
  };
}
