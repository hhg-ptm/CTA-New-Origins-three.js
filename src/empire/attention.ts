import type { Empire } from './empire';
import { GANGS } from './gangs';
import { fullName } from './people';

/** Algo de lo que hay que ocuparse. */
export interface Matter {
  id: string;
  /** Local del que se trata, si es de uno. */
  site: string | null;
  text: string;
  /** No puede esperar: cada minuto cuesta dinero o gente. */
  urgent: boolean;
}

/** Lo que pide atención ahora mismo, primero lo que corre prisa. Sale de cómo están las cosas: al arreglarlas, desaparece. */
export function mattersOf(empire: Empire): Matter[] {
  const { trade, law, war } = empire;
  const out: Matter[] = [];
  const add = (id: string, site: string | null, text: string, urgent = false): void => { out.push({ id, site, text, urgent }); };
  if (war.attack) add('ataque', war.attack.site, `${GANGS[war.attack.gang].name}: ataque ${war.attack.stage === 'coming' ? 'en camino' : 'en marcha'}`, true);
  else if (war.threat) add('amenaza', null, `${GANGS[war.threat.gang].name}: te han amenazado`, true);
  if (law.raid) add('registro', law.raid.site, law.raid.stage === 'coming' ? 'La policía viene a registrar' : 'La policía está en la puerta', true);
  for (const { employee } of trade.held) add(`preso-${employee.who}`, employee.site, `${fullName(employee.who)} no puede trabajar hasta que lo saques`);
  for (const b of empire.businesses) {
    const { id } = b.site;
    const due = b.upkeep + trade.at(id).reduce((n, e) => n + e.wage, 0);
    if (b.sealed > 0) add(`precinto-${id}`, id, 'Precintado');
    else if (b.broken > 0) add(`puerta-${id}`, id, 'La puerta está rota', true);
    else if (b.debt > 0) add(`deuda-${id}`, id, `Debe ${b.debt.toLocaleString('es-ES')} € y está parado`, true);
    else if (b.work === 'feed' && b.ordered === 0) add(`material-${id}`, id, 'Parado: falta material', true);
    else if (b.work === 'input') add(`hierba-${id}`, id, 'Parado: falta hierba que procesar', true);
    else if (b.work === 'full') add(`lleno-${id}`, id, 'Parado: el almacén está lleno', true);
    if (b.sealed <= 0 && b.debt <= 0 && b.cash < due) add(`caja-${id}`, id, `En la caja hay ${b.cash.toLocaleString('es-ES')} € y la jornada cuesta ${due.toLocaleString('es-ES')} €`);
    if (b.watched && b.sealed <= 0) add(`vigilado-${id}`, id, 'La policía lo vigila');
  }
  for (const e of trade.staff) if (e.role === 'distribuidor' && e.load === 0 && (empire.of(e.site)?.stored ?? 0) === 0) add(`vacio-${e.who}`, e.site, `${fullName(e.who)} no tiene nada que vender`);
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}
