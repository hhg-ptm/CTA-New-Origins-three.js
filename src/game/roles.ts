import type { Gesture } from '../core/gesture';
import type { Look } from '../render/citizens';

/** Alguien con nombre propio que solo está en un sitio de la ciudad. */
export interface Role {
  name: string;
  /** Cómo se le conoce: sale en el aviso de la tecla y en su tarjeta. */
  title: string;
  female: boolean;
  elder: boolean;
  look: Partial<Look>;
  /** Manera de llevar los brazos, también andando; con pancarta, cámara… */
  carriage?: Gesture | undefined;
  /** Lo que pone en el cartel que lleva. */
  slogan?: string | undefined;
  lines: readonly string[];
}

/** Los números a partir de este son gente de un rincón: cien por cada uno. */
export const FIRST_ROLE = 2_000_000;
const roles = new Map<number, Role>();

export const roleId = (corner: number, seat: number): number => FIRST_ROLE + corner * 100 + seat;
export const seatOf = (who: number): { corner: number; seat: number } | null => (who < FIRST_ROLE ? null : { corner: Math.floor((who - FIRST_ROLE) / 100), seat: (who - FIRST_ROLE) % 100 });
export const roleOf = (who: number): Role | undefined => roles.get(who);
export const enlist = (who: number, role: Role): void => void roles.set(who, role);
