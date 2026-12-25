import type { LocalDef } from './zone';

/** Nombres inventados para los comercios que el mapa no nombra. */
export const TRADES: readonly Pick<LocalDef, 'kind' | 'name'>[] = [
  { kind: 'greengrocer', name: 'Frutas Maruja' }, { kind: 'hairdresser', name: 'Peluquería Nati' }, { kind: 'hardware', name: 'Ferretería El Tornillo' },
  { kind: 'clothes', name: 'Modas Encina' }, { kind: 'shoes', name: 'Zapatería Horma' }, { kind: 'books', name: 'Papelería Lápiz' },
  { kind: 'office', name: 'Autoescuela Rotonda' }, { kind: 'office', name: 'Gestoría Timbre' }, { kind: 'store', name: 'Bazar Luna' },
  { kind: 'laundry', name: 'Tintorería La Percha' }, { kind: 'optician', name: 'Óptica Lince' }, { kind: 'bakery', name: 'Pan de Leña' },
  { kind: 'florist', name: 'Flores Jara' }, { kind: 'clothes', name: 'Mercería Dedal' }, { kind: 'jewelry', name: 'Relojería Cuco' },
  { kind: 'butcher', name: 'Carnicería Hermanos Tejo' }, { kind: 'fish', name: 'Pescadería La Ola' }, { kind: 'clinic', name: 'Herbolario Tomillo' },
  { kind: 'office', name: 'Academia Pizarra' }, { kind: 'clothes', name: 'Telas Carrete' }, { kind: 'wine', name: 'Bodega La Tinaja' },
  { kind: 'bike', name: 'Bicis Cadena' }, { kind: 'furniture', name: 'Muebles Nogal' }, { kind: 'deli', name: 'Quesos y Jamones Dehesa' },
  { kind: 'super', name: 'Ultramarinos Paqui' }, { kind: 'tobacco', name: 'Kiosco Pipas' }, { kind: 'phone', name: 'Electro Chispa' },
  { kind: 'clinic', name: 'Mascotas Michi' }, { kind: 'pastry', name: 'Confitería Azúcar' }, { kind: 'bank', name: 'Seguros Paraguas' },
  { kind: 'shoes', name: 'Arreglos Tacón' }, { kind: 'hairdresser', name: 'Barbería Navaja' }, { kind: 'office', name: 'Inmobiliaria Nido' }, { kind: 'cafe', name: 'Café Azahar' },
];

/** El mismo hueco lleva siempre el mismo comercio, y dos seguidos no lo repiten. */
export const tradeAt = (block: number, edge: number, bay: number): Pick<LocalDef, 'kind' | 'name'> => TRADES[(block * 13 + edge * 11 + bay * 7) % TRADES.length]!;
