import type { Inventory } from '../game/inventory';
import type { Wallet } from '../game/economy';
import type { Business } from './business';
import { SHIFT_S, TICK_S } from './clock';
import type { Law } from './law';
import { contactos, prestamo } from './missions/start';
import { perdida, proveedor, REBATE } from './missions/supplies';
import { precinto, rescate } from './missions/trouble';
import { alianza, escolta, expansion, parlamento, reconquista, secuestro } from './missions/turf';
import type { Data, Field, Mission, Scene, Turn } from './missions/types';
import { findPerson } from './people';
import type { Trade } from './trade';
import type { War } from './war';

export const MISSIONS: readonly Mission[] = [prestamo, contactos, perdida, proveedor, rescate, precinto, parlamento, secuestro, expansion, reconquista, escolta, alianza];
/** Encargos a medias a la vez. */
export const ACTIVE_MOST = 3;

export interface Active {
  id: string;
  step: number;
  /** Segundos que quedan para este paso. */
  left: number;
  data: Data;
}
export interface SavedMissions {
  active: Active[];
  /** Veces que se ha terminado cada uno, y segundos hasta que se vuelva a ofrecer. */
  done: Record<string, number>;
  rest: Record<string, number>;
}
export type MissionNews =
  | { what: 'offered'; mission: Mission; text: string }
  | { what: 'step'; mission: Mission; active: Active }
  | { what: 'done'; mission: Mission }
  | { what: 'lost'; mission: Mission; text: string };

/** Motor de encargos: qué se ofrece, qué hay a medias y cómo sigue. Cada encargo está en `missions/`. */
export class Missions {
  active: Active[] = [];
  done: Record<string, number> = {};
  rest: Record<string, number> = {};
  onNews: ((news: MissionNews) => void) | null = null;
  /** Ya se ha avisado de que está disponible. */
  private told = new Set<string>();
  private field: Field | null = null;

  constructor(private readonly businesses: readonly Business[], private readonly trade: Trade, private readonly law: Law, private readonly war: War, private readonly rnd: () => number = Math.random) {
    trade.borrowed = () => this.active.flatMap((a) => Object.entries(a.data).filter(([k, v]) => typeof v === 'number' && ['who', 'other', 'a', 'b'].includes(k)).map(([, v]) => v as number));
  }

  /** La cartera y la mochila son del juego: se enchufan al empezar. */
  equip(wallet: Wallet, inventory: Inventory): void {
    const { businesses, trade, law, war, rnd } = this;
    this.field = {
      businesses, trade, law, war, wallet, inventory, rnd,
      place(not = []) {
        for (let i = 0; i < 12; i += 1) { const at = trade.market.places(rnd, not); if (at === null || !not.includes(at)) return at; }
        return null;
      },
      person: (not = []) => findPerson(rnd, new Set([...trade.taken, ...not]), trade.market.lost, 65),
    };
  }

  static of(id: string): Mission | undefined {
    return MISSIONS.find((m) => m.id === id);
  }

  finished(id: string): boolean {
    return (this.done[id] ?? 0) > 0;
  }

  /** Los que se pueden aceptar ahora mismo. */
  offers(): Mission[] {
    const { field } = this;
    return field ? MISSIONS.filter((m) => !(m.special && this.finished(m.id)) && (this.rest[m.id] ?? 0) <= 0 && !this.active.some((a) => a.id === m.id) && m.open(field)) : [];
  }

  pitch(m: Mission): string {
    return this.field ? m.pitch(this.field) : '';
  }

  accept(id: string): Active | null {
    const m = this.offers().find((o) => o.id === id);
    const data = m && this.active.length < ACTIVE_MOST && this.field ? m.begin(this.field) : null;
    if (!m || !data) return null;
    const active: Active = { id, step: 0, left: m.steps[0]!.seconds, data };
    this.active.push(active);
    this.told.delete(id);
    this.onNews?.({ what: 'step', mission: m, active });
    return active;
  }

  goal(a: Active): string {
    const step = Missions.of(a.id)?.steps[a.step];
    return step && this.field ? step.goal(a.data, this.field) : '';
  }

  scenes(a: Active): Scene[] {
    const step = Missions.of(a.id)?.steps[a.step];
    return step && this.field ? step.scenes(a.data, this.field) : [];
  }

  /** Aplica lo que ha salido de una respuesta o de tocar algo. */
  settle(a: Active, turn: Turn): void {
    const m = Missions.of(a.id);
    if (!m || turn.go === 'stay' || !this.active.includes(a)) return;
    if (turn.go === 'fail') {
      this.close(a, m);
      // Decir que no o meter la pata no es dejarlo colgado: las consecuencias ya van en la respuesta.
      this.onNews?.({ what: 'lost', mission: m, text: '' });
      return;
    }
    if (turn.go === 'next' && a.step + 1 < m.steps.length) {
      a.step += 1;
      a.left = m.steps[a.step]!.seconds;
      this.onNews?.({ what: 'step', mission: m, active: a });
      return;
    }
    this.close(a, m);
    this.done[a.id] = (this.done[a.id] ?? 0) + 1;
    this.onNews?.({ what: 'done', mission: m });
  }

  private close(a: Active, m: Mission): void {
    this.active = this.active.filter((o) => o !== a);
    this.rest[a.id] = m.rest * SHIFT_S;
  }

  /** Dejarlo es como que se acabe el tiempo. */
  abandon(a: Active): void {
    const m = Missions.of(a.id);
    if (!m || !this.field || !this.active.includes(a)) return;
    this.close(a, m);
    this.onNews?.({ what: 'lost', mission: m, text: m.lost({ ...a.data, step: a.step }, this.field) });
  }

  tick(): void {
    if (!this.field) return;
    for (const id of Object.keys(this.rest)) if ((this.rest[id] = this.rest[id]! - TICK_S) <= 0) delete this.rest[id];
    for (const a of [...this.active]) {
      const m = Missions.of(a.id);
      if (m?.stale?.(a.data, this.field)) {
        this.close(a, m);
        continue;
      }
      a.left -= TICK_S;
      // Si ya no tiene sentido (el precinto se levantó solo, el detenido se fue), se cierra sin más.
      if (a.left <= 0 || Object.entries(a.data).some(([k, v]) => ['who', 'other'].includes(k) && this.trade.market.lost(Number(v)))) this.abandon(a);
    }
    const open = this.offers();
    for (const id of [...this.told]) if (!open.some((m) => m.id === id)) this.told.delete(id);
    // De uno en uno, para que no suene el móvil sin parar.
    const fresh = open.find((m) => !this.told.has(m.id));
    if (!fresh) return;
    this.told.add(fresh.id);
    this.onNews?.({ what: 'offered', mission: fresh, text: this.pitch(fresh) });
  }

  save(): SavedMissions {
    return { active: this.active.map((a) => ({ ...a, data: { ...a.data } })), done: { ...this.done }, rest: { ...this.rest } };
  }

  load(saved: SavedMissions | undefined): void {
    this.active = (saved?.active ?? []).filter((a) => Missions.of(a.id)?.steps[a.step]).slice(0, ACTIVE_MOST).map((a) => ({ ...a, data: { ...a.data } }));
    this.done = { ...saved?.done };
    this.rest = { ...saved?.rest };
    this.told.clear();
    this.trade.rebate = this.finished('proveedor') ? REBATE : 0;
  }
}
