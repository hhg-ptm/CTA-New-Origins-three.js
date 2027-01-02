import type { CrimeKind } from './crime';

/** Lo que guarda y calcula el móvil, sin pantalla: mensajes, cuentas, tarifas y encargos. */

export interface Text {
  text: string;
  mine: boolean;
  at: string;
}

export interface Thread {
  from: string;
  texts: Text[];
  unread: number;
}

const THREAD_MAX = 40;

/** Conversaciones, con la más reciente delante. */
export class Inbox {
  threads: Thread[] = [];

  get unread(): number {
    return this.threads.reduce((n, t) => n + t.unread, 0);
  }

  of(from: string): Thread | undefined {
    return this.threads.find((t) => t.from === from);
  }

  add(from: string, text: string, at: string, mine = false): Thread {
    const thread = this.of(from) ?? { from, texts: [], unread: 0 };
    thread.texts = [...thread.texts, { text, mine, at }].slice(-THREAD_MAX);
    if (!mine) thread.unread += 1;
    this.threads = [thread, ...this.threads.filter((t) => t !== thread)];
    return thread;
  }

  read(from: string): void {
    const thread = this.of(from);
    if (thread) thread.unread = 0;
  }
}

export interface Movement {
  concept: string;
  amount: number;
  at: string;
}

const LEDGER_MAX = 40;

/** Extracto del banco. Lo que entra o sale poco a poco por lo mismo es un solo apunte. */
export class Ledger {
  moves: Movement[] = [];
  private last = -Infinity;

  note(concept: string, amount: number, at: string, nowSec: number): void {
    if (amount === 0) return;
    const [top] = this.moves;
    if (top && top.concept === concept && Math.sign(top.amount) === Math.sign(amount) && nowSec - this.last < 2) top.amount += amount;
    else this.moves = [{ concept, amount, at }, ...this.moves].slice(0, LEDGER_MAX);
    this.last = nowSec;
  }

  /** Lo que ha entrado y lo que ha salido. */
  get sums(): { came: number; went: number } {
    return this.moves.reduce((s, { amount }) => (amount > 0 ? { ...s, came: s.came + amount } : { ...s, went: s.went - amount }), { came: 0, went: 0 });
  }
}

/** Cosas que llegan al rato: un pedido, un coche, una respuesta. */
export class Errands {
  private list: { left: number; run: () => void }[] = [];

  after(seconds: number, run: () => void): void {
    this.list.push({ left: seconds, run });
  }

  update(dt: number): void {
    if (this.list.length === 0) return;
    for (const e of this.list) e.left -= dt;
    const due = this.list.filter((e) => e.left <= 0);
    if (due.length === 0) return;
    this.list = this.list.filter((e) => e.left > 0);
    for (const e of due) e.run();
  }

  get size(): number {
    return this.list.length;
  }
}

// --------------------------------------------------------------- tarifas

/** Bajada de bandera y kilómetros; de noche, algo más. */
export const taxiFare = (metres: number, hour: number): number => Math.round(4 + (metres / 1000) * (hour >= 22 || hour < 6 ? 5 : 3.5));
/** Lo que cobra la abogada por cada estrella. */
export const lawyerFee = (stars: number): number => stars * 600;
export const TOW_FEE = 50;
export const FIX_FEE = 250;
export const DOCTOR_FEE = 60;
/** Vehículos propios, contando los que están de camino. */
export const GARAGE_MAX = 8;

// ---------------------------------------------------------------- marcar

export type ContactId = 'taxi' | 'tow' | 'law' | 'help' | 'bus' | 'time' | 'fence';

export interface Contact {
  id: ContactId;
  name: string;
  note: string;
  number: string;
  color: string;
}

/** Números cortos que no existen fuera del juego, salvo el de emergencias. */
export const CONTACTS: readonly Contact[] = [
  { id: 'help', name: 'Emergencias', note: 'Médico y policía', number: '112', color: '#c8553a' },
  { id: 'taxi', name: 'Taxi La Cigüeña', note: 'Te lleva a donde digas', number: '5001', color: '#d9a02c' },
  { id: 'tow', name: 'Fermín, el mecánico', note: 'Te trae tus coches', number: '5002', color: '#4f7f8c' },
  { id: 'law', name: 'Amparo Rueda, abogada', note: 'Arregla líos con la policía', number: '5003', color: '#6b5b95' },
  { id: 'bus', name: 'Información de autobuses', note: 'Cuándo pasa el próximo', number: '5005', color: '#4c7a4a' },
  { id: 'fence', name: 'Casimiro, compra de todo', note: 'No pregunta de dónde sale', number: '5007', color: '#8a6d3b' },
  { id: 'time', name: 'La hora exacta', note: 'Una voz que nunca se cansa', number: '5006', color: '#7a7467' },
];

export const dial = (number: string): Contact | null => CONTACTS.find((c) => c.number === number) ?? null;

// ------------------------------------------------------------- noticias

const HEADLINES: Record<CrimeKind, readonly [string, string]> = {
  dealing: ['Sorprendido vendiendo en plena calle', 'Un agente presenció la entrega. La mercancía, si aparece, irá al depósito.'],
  stash: ['Detenido dentro de un almacén clandestino', 'La policía entró con una orden y lo encontró allí, con la mercancía.'],
  trespass: ['Un extraño se cuela en una propiedad privada', 'Los dueños avisaron al verlo dentro. No falta nada, que se sepa.'],
  theft: ['Roban a plena vista', 'El autor se marchó antes de que nadie reaccionara. Se busca a quien lo viera.'],
  vandalism: ['Destrozos en la vía pública', 'El seguro ya ha dicho que eso no entra en la póliza.'],
  assault: ['Una agresión acaba con un vecino en el suelo', 'Varias personas presenciaron la pelea y ninguna se pone de acuerdo en quién empezó.'],
  gunfire: ['Disparos en plena calle', 'Los vecinos se metieron en los portales. La policía recoge casquillos.'],
  illegal_weapon: ['Ven a una persona con un arma sin licencia', 'La policía recuerda que para eso hay armerías y papeles.'],
  run_over: ['Atropello en la calzada', 'Los vecinos piden badenes. Otra vez.'],
  police_assault: ['Atacan a un agente de servicio', 'La comisaría refuerza las patrullas en toda la zona.'],
  brandish: ['Alarma por una persona armada', 'Paseaba con el arma en la mano como quien lleva el pan.'],
  threat: ['Encañonan a un vecino', 'La víctima está bien, aunque ha pedido una tila.'],
  robbery: ['Atraco a un comercio', 'Se llevaron la caja. El tendero vuelve a abrir mañana, faltaría más.'],
  kidnap: ['Secuestro en plena calle', 'Se la llevaron a la fuerza hacia una furgoneta. Quien haya visto algo, que llame.'],
  homicide: ['Una muerte violenta conmociona el barrio', 'Los vecinos han dejado velas en la acera. La policía pide colaboración.'],
  police_homicide: ['Muere un agente en acto de servicio', 'Bandera a media asta en el Ayuntamiento. Vienen refuerzos de fuera.'],
  resisting: ['Se escapa de una multa corriendo', 'El agente, sin aliento, prefirió no hacer declaraciones.'],
  reckless: ['Un coche siembra el pánico al volante', 'Se saltó lo que se podía saltar. Los badenes, otra vez sobre la mesa.'],
  drunk_driving: ['Conducía haciendo eses por el centro', 'Dijo que solo había tomado una. La patrulla contó más.'],
  burglary: ['Fuerzan la puerta de una casa', 'La cerradura no aguantó. Los cerrajeros hacen su agosto.'],
};

export interface Story {
  title: string;
  text: string;
}

/** Los últimos sucesos, contados por el periódico; de lo mismo en la misma calle, una sola noticia. */
export function newsOf(records: readonly { kind: CrimeKind; x: number; z: number }[], street: (x: number, z: number) => string | null, most = 4): Story[] {
  const seen = new Set<string>();
  const out: Story[] = [];
  for (let i = records.length - 1; i >= 0 && out.length < most; i -= 1) {
    const { kind, x, z } = records[i]!;
    const where = street(x, z);
    const title = `${HEADLINES[kind][0]}${where ? ` · ${where}` : ''}`;
    if (seen.has(title)) continue;
    seen.add(title);
    out.push({ title, text: HEADLINES[kind][1] });
  }
  return out;
}

/** Tiempo que hace: siempre bueno, pero con la hora cambia lo que apetece. */
export function forecast(hour: number): { degrees: number; text: string } {
  const degrees = Math.round(20 + 9 * Math.sin(((hour - 9.5) / 24) * Math.PI * 2));
  const text = hour < 7 || hour >= 22 ? 'Cielo raso. Rebeca a mano.' : hour < 11 ? 'Fresco y despejado.' : hour < 18 ? 'Sol de justicia. Por la sombra.' : 'Se está de lujo en la calle.';
  return { degrees, text };
}
