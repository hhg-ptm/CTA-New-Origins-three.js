import type { PropName } from './props';

/** Lo que lleva alcohol. Se bebe a sorbos con el vaso en la mano. */
export interface Drink {
  id: string;
  name: string;
  price: number;
  text: string;
  /** Copas que cuenta. */
  units: number;
  sips: number;
  glass: Extract<PropName, 'beer' | 'wine' | 'tumbler' | 'shot'>;
}

const BEER: Drink = { id: 'beer', name: 'Caña', price: 2, text: 'Con su espuma y bien fría.', units: 0.6, sips: 3, glass: 'beer' };
const WINE: Drink = { id: 'wine', name: 'Vino de la tierra', price: 3, text: 'Tinto de pitarra, de una tinaja que no dice de dónde es.', units: 0.9, sips: 3, glass: 'wine' };
const RUM: Drink = { id: 'rum', name: 'Ron con cola', price: 9, text: 'Largo, con hielo y una rodaja de limón.', units: 1.4, sips: 4, glass: 'tumbler' };
const SHOT: Drink = { id: 'shot', name: 'Chupito de bellota', price: 4, text: 'De un trago. Dulce al entrar.', units: 1, sips: 1, glass: 'shot' };

export const DRINKS: Record<'bar' | 'club' | 'home', readonly Drink[]> = { bar: [BEER, WINE], club: [BEER, RUM, SHOT], home: [BEER, WINE, RUM, SHOT] };
