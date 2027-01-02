import type { HomeKind, LockupKind } from './catalog';

/**
 * Casas de lujo: nombre y precio relativo. Sin nada del mapa, para poder preguntar por ellas antes de que se monte; cómo
 * son y dónde están, en `src/world/zones/caceres-lujo.ts`.
 */
export const LUXURY: readonly { id: string; kind: HomeKind; name: string; annex?: LockupKind }[] = [
  { id: 'villa-mejostilla', kind: 'villa', annex: 'anejo', name: 'Villa Norte' },
  { id: 'atico-santa-teresa', kind: 'atico', name: 'Ático Santa Teresa' },
  { id: 'patio-mejostilla', kind: 'patio', annex: 'anejo', name: 'Casa del Patio' },
  { id: 'villa-loma', kind: 'mirador', annex: 'anejo', name: 'Villa Mirador' },
  { id: 'atico-espana', kind: 'cielo', name: 'Ático Avenida' },
  { id: 'villa-pinar', kind: 'pinar', annex: 'anejo', name: 'Villa del Pinar' },
];
