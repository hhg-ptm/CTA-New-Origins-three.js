import { PREMISES, type PremisesKind } from './catalog';

export type UpgradeId = 'almacen' | 'equipo' | 'ampliacion' | 'seguridad' | 'camaras' | 'gestion' | 'aspecto' | 'furgoneta';
export type Levels = Partial<Record<UpgradeId, number>>;

interface UpgradeDef {
  name: string;
  /** Lo que hace cada nivel, en orden. */
  text: readonly string[];
  /** Parte de lo que vale el local que cuesta cada nivel; `flat`, en euros. */
  cost: readonly number[];
  flat?: true;
  /** Solo donde se fabrica. */
  makes?: true;
  /** Con una basta para todos los locales. */
  once?: true;
  /** Nivel a partir del cual hace falta haber hecho un encargo, y cuál. */
  locked?: { level: number; mission: string; text: string };
}

/** Mejoras de un local. Cada una cambia un número de los de abajo y algo que se ve dentro. */
export const UPGRADES: Readonly<Record<UpgradeId, UpgradeDef>> = {
  almacen: { name: 'Más baldas', text: ['Una balda más en cada estantería. Cabe un 30 % más.'], cost: [0.3] },
  equipo: { name: 'Equipo nuevo', text: ['Máquinas mejores: se trabaja un 25 % más deprisa.', 'Equipo de primera: un 50 % más deprisa que al principio.'], cost: [0.35, 0.6], makes: true, locked: { level: 2, mission: 'proveedor', text: 'Antes, arregla lo del proveedor' } },
  ampliacion: { name: 'Altillo', text: ['Una planta de carga sobre las estanterías. Cabe la mitad más, también de material, y hay sitio para otra persona.'], cost: [0.6] },
  seguridad: { name: 'Seguridad', text: ['Persiana reforzada y paneles que no dejan salir el ruido. Se sospecha una cuarta parte menos y a la policía le cuesta entrar.', 'Puerta blindada y extracción con filtros. Se sospecha casi la mitad menos y tardan el doble en entrar.'], cost: [0.2, 0.3] },
  camaras: { name: 'Cámaras', text: ['Cuatro cámaras y un monitor. Si viene un registro lo sabes cuatro minutos antes, no uno.'], cost: [0.12] },
  gestion: { name: 'Gestión', text: ['Archivo en orden y otra pantalla. El gasto de cada jornada baja un 35 %.'], cost: [0.12] },
  aspecto: { name: 'Sala de espera', text: ['Alfombra, lámparas y paredes pintadas. Quien viene a recoger paga un 10 % más.'], cost: [0.15] },
  furgoneta: { name: 'Furgoneta de empresa', text: ['Una furgoneta para ti, con sitio para 300 unidades. Y todos tus conductores mueven el doble por viaje.'], cost: [13_000], flat: true, once: true },
};
export const UPGRADE_LIST = Object.keys(UPGRADES) as UpgradeId[];

export const levelsOf = (id: UpgradeId): number => UPGRADES[id].cost.length;
export const fits = (id: UpgradeId, kind: PremisesKind): boolean => !UPGRADES[id].makes || PREMISES[kind].recipe !== null;
export const upgradePrice = (id: UpgradeId, level: number, kind: PremisesKind): number => {
  const { cost, flat } = UPGRADES[id];
  const share = cost[level - 1] ?? 0;
  return flat ? share : Math.round((share * PREMISES[kind].price) / 50) * 50;
};

const has = (l: Levels, id: UpgradeId): number => l[id] ?? 0;
/** Cuánto cabe, respecto a lo de serie. */
export const roomRate = (l: Levels): number => 1 + has(l, 'almacen') * 0.3 + has(l, 'ampliacion') * 0.5;
export const feedRate = (l: Levels): number => 1 + has(l, 'ampliacion') * 0.5;
export const paceRate = (l: Levels): number => 1 + has(l, 'equipo') * 0.25;
export const upkeepRate = (l: Levels): number => 1 - has(l, 'gestion') * 0.35;
/** Lo que paga quien viene a recoger, respecto a la calle. */
export const visitRate = (l: Levels): number => 0.95 + has(l, 'aspecto') * 0.1;
/** Cuánto de lo que se hace llega a oídos de la policía. */
export const noiseRate = (l: Levels): number => [1, 0.75, 0.55][has(l, 'seguridad')]!;
/** Segundos que tarda la policía en entrar, y los que se sabe antes que viene. */
export const holdS = (l: Levels): number => 25 + has(l, 'seguridad') * 20;
export const noticeS = (l: Levels): number => (has(l, 'camaras') > 0 ? 240 : 60);

/** Solo lo que existe y cabe en ese local. */
export function soundLevels(saved: Readonly<Record<string, number>> | undefined, kind: PremisesKind): Levels {
  const out: Levels = {};
  for (const id of UPGRADE_LIST) {
    const level = Math.min(levelsOf(id), Math.max(0, Math.floor(saved?.[id] ?? 0)));
    if (level > 0 && fits(id, kind)) out[id] = level;
  }
  return out;
}
