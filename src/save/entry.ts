import { doorway, knownPlayer } from '../account/doorway';
import { configured } from '../account/project';
import { welcome } from '../account/talk';
import { safeStore, store } from '../core/storage';
import { openHome, type Asker } from '../ui/home';
import { chooseGame, forgetOldProgress, greet, GUEST, type Who } from './greet';
import { LocalSlot } from './slot';
import { askWhere } from './wake';

let enter: (who: Who) => void = () => {};
/** Se cumple cuando el jugador ha elegido. */
export const entered = new Promise<Who>((resolve) => { enter = resolve; });

/** Partida que seguramente se va a seguir: su barrio se monta ya, mientras el jugador elige. */
let likely: LocalSlot | null = null;
export function likelySpot(): { x: number; z: number } | null {
  const last = likely?.read();
  return last?.ok ? { x: last.save.place.x, z: last.save.place.z } : null;
}

/** Solo al desarrollar: una cuenta de mentira, sin salir de este navegador, para probar el guardado. */
const TRIAL = import.meta.env.DEV ? new URLSearchParams(location.search).get('cuenta') : null;

/** Al salir del modo creativo se vuelve a la partida sin preguntar otra vez. */
const STRAIGHT = 'cta-seguir';
const session = safeStore(() => globalThis.sessionStorage);
export function comeBack(): void {
  session.setItem(STRAIGHT, '1');
  location.reload();
}
const straight = session.getItem(STRAIGHT) === '1';
session.removeItem(STRAIGHT);

async function talk(home: Asker): Promise<Who> {
  if (TRIAL === null) {
    if (!configured) return greet(home);
    const known = knownPlayer(store);
    if (known !== null) likely = new LocalSlot(store, known);
    return welcome(home, doorway(store, straight));
  }
  const slot = likely = new LocalSlot(store, `prueba-${TRIAL}`);
  slot.claim(crypto.randomUUID());
  const last = slot.read();
  if (straight && last?.ok) return { as: 'account', save: last.save, shelf: slot, uplink: null };
  const chosen = await chooseGame(home, slot, [GUEST]);
  if (chosen.go === 'reload') location.reload();
  return 'save' in chosen ? { as: 'account', save: chosen.save, shelf: slot, uplink: null } : { as: 'guest' };
}

/** Pregunta con quién se juega. La zona de pruebas no pregunta: siempre va sin cuenta. */
export function askWho(): void {
  forgetOldProgress(store);
  const home = new URLSearchParams(location.search).get('zona') === 'pruebas' ? null : openHome();
  if (!home) {
    enter({ as: 'guest' });
    return;
  }
  void talk(home).then(async (who) => {
    const wake = who.as === 'account' && who.save && !straight ? await askWhere(home, who.save) : undefined;
    home.close();
    enter(wake === undefined ? who : { ...who, wake } as Who);
  });
}
