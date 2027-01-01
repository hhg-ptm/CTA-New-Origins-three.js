/** Pantalla de carga: está en `index.html` para que se vea antes de descargar el juego. */
const root = document.getElementById('loading');
const bar = root?.querySelector<HTMLElement>('.bar');
const fill = root?.querySelector<HTMLElement>('.bar b');
const now = root?.querySelector<HTMLElement>('.now');
const retry = root?.querySelector<HTMLButtonElement>('.retry');
retry?.addEventListener('click', () => location.reload());

let reached = 0;
let over = false;

/** Dónde se pregunta con quién se juega. */
export const homeRoot = root?.querySelector<HTMLElement>('.home') ?? null;

export const loading = {
  /** Qué se está haciendo y cuánto va, de 0 a 1; `seconds`, lo que tarda la barra en llegar. Nunca retrocede. */
  show(text: string, share: number, seconds = 0.35): void {
    if (over) return;
    performance.mark(text);
    reached = Math.max(reached, share);
    if (now) now.textContent = text;
    if (fill) Object.assign(fill.style, { transitionDuration: `${seconds}s`, transform: `scaleX(${reached})` });
    bar?.setAttribute('aria-valuenow', String(Math.round(reached * 100)));
  },
  /** Montado: solo falta que el jugador elija. */
  set(): void {
    root?.classList.add('set');
  },
  done(): void {
    if (over || !root) return;
    over = true;
    performance.mark('Jugando');
    root.classList.add('gone');
    setTimeout(() => root.remove(), 800);
  },
  /** No ha podido arrancar: se dice por qué, en vez de dejar la pantalla en negro. */
  fail(text: string): void {
    if (over || !root) return;
    over = true;
    root.classList.add('failed');
    if (now) now.textContent = text;
    if (retry) retry.hidden = false;
  },
};
