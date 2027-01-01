/**
 * El proyecto de Firebase del juego. Nada de esto es secreto: la «apiKey» solo dice de qué proyecto se trata y cualquiera
 * la ve al abrir la página. Lo que protege las partidas son las reglas de `tools/reglas/firestore.rules`. Las claves de
 * servicio, que sí son privadas, no van nunca en el repositorio.
 *
 * Mientras `apiKey` esté vacía, el juego solo ofrece jugar sin cuenta. Cómo se rellena: `docs/CUENTAS.md`.
 */
export interface Project {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

const REAL: Project = { apiKey: '', authDomain: '', projectId: '', appId: '' };

/** Solo al desarrollar: cuentas de mentira en los emuladores de este equipo (`tools/reglas`). */
export const EMULATED = import.meta.env.DEV && new URLSearchParams(globalThis.location?.search ?? '').has('emuladores');

export const project: Project = EMULATED ? { apiKey: 'demo', authDomain: 'demo-cta.firebaseapp.com', projectId: 'demo-cta', appId: 'demo' } : REAL;
export const configured = project.apiKey !== '';
