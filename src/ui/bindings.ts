/** Teclas del juego: qué hace cada una, cómo se llama y cómo cambiarla. */
export type Action =
  | 'forward' | 'back' | 'left' | 'right' | 'run' | 'jump'
  | 'use' | 'rob' | 'greet' | 'ask' | 'provoke' | 'yield' | 'grab'
  | 'reload' | 'wheel' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'holster'
  | 'phone' | 'map' | 'view' | 'sound' | 'debug' | 'later' | 'home' | 'fly' | 'crouch';

export type ActionGroup = 'Moverse' | 'Calle' | 'Armas' | 'Cámara' | 'Juego';

export interface ActionInfo {
  id: Action;
  label: string;
  group: ActionGroup;
  code: string;
  /** También responde a esta tecla, que no se puede cambiar. */
  also?: string;
}

export const ACTIONS: readonly ActionInfo[] = [
  { id: 'forward', label: 'Avanzar / acelerar', group: 'Moverse', code: 'KeyW', also: 'ArrowUp' },
  { id: 'back', label: 'Retroceder / marcha atrás', group: 'Moverse', code: 'KeyS', also: 'ArrowDown' },
  { id: 'left', label: 'Izquierda', group: 'Moverse', code: 'KeyA', also: 'ArrowLeft' },
  { id: 'right', label: 'Derecha', group: 'Moverse', code: 'KeyD', also: 'ArrowRight' },
  { id: 'run', label: 'Correr', group: 'Moverse', code: 'ShiftLeft', also: 'ShiftRight' },
  { id: 'jump', label: 'Saltar / freno de mano', group: 'Moverse', code: 'Space' },
  { id: 'crouch', label: 'Agacharse / bajar volando', group: 'Moverse', code: 'ControlLeft', also: 'KeyC' },
  { id: 'use', label: 'Usar: coches, tiendas, objetos', group: 'Calle', code: 'KeyF' },
  { id: 'rob', label: 'Robar o atracar', group: 'Calle', code: 'KeyX' },
  { id: 'greet', label: 'Saludar / bocina', group: 'Calle', code: 'KeyG' },
  { id: 'ask', label: 'Preguntar', group: 'Calle', code: 'KeyH' },
  { id: 'provoke', label: 'Provocar', group: 'Calle', code: 'KeyB' },
  { id: 'yield', label: 'Levantar las manos', group: 'Calle', code: 'KeyE' },
  { id: 'grab', label: 'Llevarse a alguien / carga de la furgoneta', group: 'Calle', code: 'KeyJ' },
  { id: 'wheel', label: 'Rueda de armas (mantener)', group: 'Armas', code: 'Tab' },
  { id: 'reload', label: 'Recargar', group: 'Armas', code: 'KeyR' },
  { id: 'slot1', label: 'Arma 1', group: 'Armas', code: 'Digit1' },
  { id: 'slot2', label: 'Arma 2', group: 'Armas', code: 'Digit2' },
  { id: 'slot3', label: 'Arma 3', group: 'Armas', code: 'Digit3' },
  { id: 'slot4', label: 'Arma 4', group: 'Armas', code: 'Digit4' },
  { id: 'holster', label: 'Guardar el arma', group: 'Armas', code: 'Digit0' },
  { id: 'phone', label: 'Sacar o guardar el móvil', group: 'Juego', code: 'KeyQ' },
  { id: 'map', label: 'Abrir el mapa', group: 'Juego', code: 'KeyM' },
  { id: 'view', label: 'Cambiar de cámara: desde arriba, tercera o primera persona', group: 'Cámara', code: 'KeyO' },
  { id: 'sound', label: 'Quitar o poner el sonido', group: 'Juego', code: 'KeyN' },
  { id: 'debug', label: 'Contador de rendimiento', group: 'Juego', code: 'F3' },
  { id: 'later', label: 'Adelantar 3 horas', group: 'Juego', code: 'KeyT' },
  { id: 'home', label: 'Volver al inicio', group: 'Juego', code: 'KeyP' },
  { id: 'fly', label: 'Volar (modo creativo)', group: 'Juego', code: 'KeyV' },
];

const STORE_KEY = 'cta-teclas';
/** Desde la 2, agacharse va en Ctrl. */
const VERSION = 2;
/** Las reserva el menú. */
const RESERVED = new Set(['Escape', 'MetaLeft', 'MetaRight', 'ContextMenu', 'PrintScreen']);

const NAMES: Record<string, string> = {
  Space: 'Espacio', Tab: 'Tab', ShiftLeft: 'Mayús', ShiftRight: 'Mayús dcha.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dcho.', AltLeft: 'Alt', AltRight: 'Alt Gr',
  Enter: 'Intro', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc',
  Backquote: 'º', Minus: "'", Equal: '¡', BracketLeft: '`', BracketRight: '+', Semicolon: 'Ñ', Quote: '´', Backslash: 'Ç', IntlBackslash: '<', Comma: ',', Period: '.', Slash: '-',
};

/** Nombre corto de una tecla en un teclado español. */
export function keyName(code: string): string {
  return NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export class Bindings {
  private codes = new Map<Action, string>();

  constructor(private readonly store: Store | null = null) {
    this.reset(false);
    try {
      const saved = JSON.parse(store?.getItem(STORE_KEY) ?? '{}') as Record<string, unknown>;
      // Agacharse comparte tecla con bajar volando, que antes iba suelta.
      if (!('crouch' in saved) && 'sink' in saved) saved.crouch = saved.sink;
      // Quien no la había cambiado estrena la nueva; la C sigue sirviendo.
      if (saved.version !== VERSION && saved.crouch === 'KeyC' && !Object.values(saved).includes('ControlLeft')) saved.crouch = 'ControlLeft';
      for (const { id } of ACTIONS) {
        const code = saved[id];
        if (typeof code === 'string' && !RESERVED.has(code)) this.codes.set(id, code);
      }
      // Teclas guardadas antes de que existiera el mapa: la M era el sonido.
      if (!('map' in saved) && saved.sound === 'KeyM') this.codes.set('sound', 'KeyN');
      // Y de antes del móvil, de rendirse o de las cámaras: si su tecla ya tiene dueño, cogen una libre.
      const late = (['phone', 'yield', 'view', 'grab'] as const).filter((id) => !(id in saved));
      const taken = new Set([...this.codes].filter(([a]) => !(late as readonly Action[]).includes(a)).map(([, c]) => c));
      for (const id of late) {
        const free = [this.code(id), 'KeyE', 'KeyJ', 'KeyK', 'KeyL', 'KeyU'].find((c) => !taken.has(c)) ?? this.code(id);
        this.codes.set(id, free);
        taken.add(free);
      }
      // Guardadas a mano o de otra versión: nunca dos acciones en la misma tecla.
      if (new Set(this.codes.values()).size < ACTIONS.length) this.reset(false);
    } catch {
      this.reset(false);
    }
  }

  code(action: Action): string {
    return this.codes.get(action)!;
  }

  name(action: Action): string {
    return keyName(this.code(action));
  }

  /** Acción de una tecla. Las alternativas fijas ceden ante las elegidas. */
  actionOf(code: string): Action | null {
    for (const [action, own] of this.codes) if (own === code) return action;
    return ACTIONS.find((a) => a.also === code)?.id ?? null;
  }

  held(keys: ReadonlySet<string>, action: Action): boolean {
    for (const code of keys) if (this.actionOf(code) === action) return true;
    return false;
  }

  /** Cambia una tecla; si ya la usaba otra acción, se intercambian. Devuelve esa otra. */
  set(action: Action, code: string): Action | null | false {
    if (RESERVED.has(code)) return false;
    const other = [...this.codes].find(([a, c]) => c === code && a !== action)?.[0] ?? null;
    if (other) this.codes.set(other, this.code(action));
    this.codes.set(action, code);
    this.save();
    return other;
  }

  reset(save = true): void {
    this.codes = new Map(ACTIONS.map((a) => [a.id, a.code]));
    if (save) this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(STORE_KEY, JSON.stringify({ ...Object.fromEntries(this.codes), version: VERSION }));
    } catch {
      // Sin almacenamiento, solo dura esta partida.
    }
  }
}
