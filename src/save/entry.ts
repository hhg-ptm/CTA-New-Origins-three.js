import { store } from '../core/storage';
import { openHome } from '../ui/home';
import { forgetOldProgress, greet, type Who } from './greet';

let enter: (who: Who) => void = () => {};
/** Se cumple cuando el jugador ha elegido. */
export const entered = new Promise<Who>((resolve) => { enter = resolve; });

/** Pregunta con quién se juega. La zona de pruebas no pregunta: siempre va sin cuenta. */
export function askWho(): void {
  forgetOldProgress(store);
  const home = new URLSearchParams(location.search).get('zona') === 'pruebas' ? null : openHome();
  if (!home) {
    enter({ as: 'guest' });
    return;
  }
  void greet(home).then((who) => {
    home.close();
    enter(who);
  });
}
