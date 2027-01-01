/**
 * El navegador tiene atajos con Ctrl que chocan con agacharse: `Ctrl`+`W` cierra la pestaña y una página no puede anularlo.
 * A pantalla completa sí se le puede pedir la tecla (Chrome y Edge); en el resto, se pregunta antes de cerrar.
 */

/** Las que el navegador se queda aunque la página diga que no, y Escape, que sacaría de la pantalla completa. */
const LOCKED = ['KeyW', 'KeyT', 'KeyN', 'Tab', 'Escape'] as const;

interface KeyboardLock {
  lock?(codes: readonly string[]): Promise<void>;
  unlock?(): void;
}

const keyboard = (): KeyboardLock | undefined => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;

export const controlHeld = (keys: ReadonlySet<string>): boolean => keys.has('ControlLeft') || keys.has('ControlRight');

/** ¿Es un atajo del navegador (imprimir, guardar, buscar…) pulsado mientras se juega? */
export const isShortcut = (e: Pick<KeyboardEvent, 'ctrlKey' | 'shiftKey' | 'code'>): boolean => e.ctrlKey && !e.shiftKey && /^(Key|Digit)/.test(e.code);

/** Pregunta antes de cerrar solo si se cierra con Ctrl pulsado, y la rueda con Ctrl no agranda la página. */
export function guardKeys(keys: ReadonlySet<string>): void {
  window.addEventListener('beforeunload', (event) => {
    if (controlHeld(keys)) event.preventDefault();
  });
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
}

/** Pantalla completa pedida desde el menú. */
export class FullScreen {
  /** Lo pedido: el navegador tarda un momento en hacerlo. */
  on = false;

  constructor() {
    document.addEventListener('fullscreenchange', () => {
      this.on = document.fullscreenElement !== null;
      if (!this.on) keyboard()?.unlock?.();
    });
  }

  flip(): void {
    this.on = !document.fullscreenElement;
    if (!this.on) {
      void document.exitFullscreen();
      return;
    }
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => keyboard()?.lock?.(LOCKED))
      // Sin permiso para una cosa u otra se sigue jugando en la ventana, con el aviso al cerrar.
      .catch(() => { this.on = document.fullscreenElement !== null; });
  }
}
