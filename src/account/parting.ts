/** Lo que el navegador deja enviar a una página que se está cerrando: 64 KB entre todas las peticiones. */
export const PARTING_BYTES = 60_000;

type Fetch = typeof fetch;

/** Si la página se está yendo. Al cerrarla, `pagehide` llega antes de que `document.hidden` lo diga. */
export function closing(page: EventTarget = window, hidden: () => boolean = () => document.hidden): () => boolean {
  let gone = false;
  page.addEventListener('pagehide', () => { gone = true; }, { capture: true });
  page.addEventListener('pageshow', () => { gone = false; }, { capture: true });
  return () => gone || hidden();
}

/**
 * Hace que lo que se envía a la nube con la página ya oculta llegue aunque se cierre: sin esto, el navegador corta la
 * petición a medias. Firestore no lo ofrece, y usa el `fetch` de la página. Lo demás pasa tal cual.
 */
export const partingFetch = (send: Fetch, hidden: () => boolean, cloud: RegExp): Fetch => (to, init) => {
  const url = typeof to === 'string' ? to : to instanceof URL ? to.href : to.url;
  const lasts = typeof init?.body === 'string' && hidden() && cloud.test(url) && new Blob([init.body]).size <= PARTING_BYTES;
  return send(to, lasts ? { ...init, keepalive: true } : init);
};
