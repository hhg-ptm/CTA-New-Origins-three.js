import type { SaveGame } from '../save/format';
import { chooseGame, describe, GUEST, GUEST_NOTE, type Saves, type Who } from '../save/greet';
import type { Asker, HomeOption } from '../ui/home';

/** Quién ha entrado. Del nombre solo se usa el de pila, para saludar; no se guarda. */
export interface Player {
  id: string;
  name: string;
}

export interface Accounts {
  current(): Promise<Player | null>;
  signIn(): Promise<Player>;
  signOut(): Promise<void>;
  /** Google vuelve a preguntar quién es: lo exige para borrar la cuenta. */
  confirm(): Promise<void>;
  remove(): Promise<void>;
}

/** Las partidas de quien ha entrado. */
export interface Vault extends Saves {
  /** Hay dos partidas distintas: la de este navegador, que no llegó a subirse, y la de la nube. */
  clash(): { here: SaveGame; there: SaveGame } | null;
  pick(which: 'here' | 'there'): void;
  /** Lo que se le pasa al juego para que guarde. */
  play(save: Extract<Who, { as: 'account' }>['save']): Who;
  /** Sube lo que falte y quita lo de este navegador. `false` si queda algo sin subir. */
  leave(): Promise<boolean>;
  /** Quita lo de este navegador, esté subido o no. */
  forget(): void;
  /** Borra las partidas de todas partes. */
  erase(): Promise<void>;
}

export interface Doorway {
  /** Trae Firebase. Cuanto antes se pida, menos se espera; pedirlo dos veces da lo mismo. */
  load(): Promise<Accounts>;
  /** Lo que hay que hacer para tener las partidas de alguien a mano. */
  open(player: Player): Promise<Vault>;
  /** Sus partidas de este navegador, sin la nube. */
  openHere(player: Player): Vault;
  /** Quién tenía la sesión abierta en este navegador. */
  known: { get(): string | null; set(id: string | null): void };
  /** Viene de salir del modo creativo: se sigue sin preguntar. */
  straight?: boolean;
  reload(): void;
}

const PRIVACY = { label: 'Privacidad', href: 'privacidad.html' };
const ENTER: HomeOption = { id: 'google', label: 'Iniciar sesión con Google', kind: 'main', google: true };
const codeOf = (error: unknown): string => (typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '');

/** Qué decirle al jugador; nada si ha cerrado él la ventana. */
export function excuse(error: unknown): string {
  const code = codeOf(error);
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return '';
  if (/popup-blocked/.test(code)) return 'El navegador ha bloqueado la ventana de Google. Vuelve a pulsar el botón o permite las ventanas emergentes en esta página.';
  if (/unauthorized-domain/.test(code)) return 'Esta dirección no está autorizada para iniciar sesión. Mientras se arregla, puedes jugar sin cuenta.';
  if (/user-mismatch/.test(code)) return 'Has elegido otra cuenta de Google. Elige la misma con la que has entrado.';
  if (/quota|resource-exhausted|too-many/.test(code)) return 'Las cuentas han llegado al límite de uso de hoy. Prueba más tarde; mientras, puedes jugar sin cuenta.';
  if (/operation-not-supported/.test(code)) return 'Este navegador no deja iniciar sesión. Prueba con otro, o juega sin cuenta.';
  if (/permission-denied|not-found|failed-precondition/.test(code)) return `La nube del juego no admite partidas ahora mismo (${code}). Es un fallo nuestro, no de tu cuenta.`;
  return 'No hemos podido conectar con tu cuenta. Comprueba la conexión y vuelve a intentarlo; mientras, puedes jugar sin cuenta.';
}

/** Espera a algo que puede no acabar nunca sin dejar encerrado al jugador. */
async function patiently<T>(home: Asker, text: string, work: Promise<T>, way: HomeOption): Promise<T | 'left'> {
  const left = home.ask({ text, options: [way] }).then(() => 'left' as const);
  return Promise.race([work, left]);
}

const guest: Who = { as: 'guest' };

/** La conversación del principio, con cuentas. */
export async function welcome(home: Asker, door: Doorway): Promise<Who> {
  let player: Player | null = null;
  let wrong = '';
  let text = '';
  if (door.known.get() !== null) {
    try {
      const found = await patiently(home, 'Abriendo tu cuenta…', door.load().then((a) => a.current()), GUEST);
      if (found === 'left') return guest;
      player = found;
      if (!player) door.known.set(null);
    } catch (error) {
      wrong = excuse(error);
    }
  }
  for (;;) {
    if (!player) {
      const go = await home.ask({ wrong: wrong || undefined, text: text || undefined, options: [ENTER, GUEST], small: GUEST_NOTE, link: PRIVACY });
      wrong = text = '';
      if (go !== 'google') return guest;
      try {
        const entered = await patiently(home, 'Elige tu cuenta en la ventana de Google…', door.load().then((a) => a.signIn()), { id: 'back', label: 'Cancelar' });
        if (entered === 'left') continue;
        player = entered;
        door.known.set(player.id);
      } catch (error) {
        wrong = excuse(error);
        continue;
      }
    }
    const next = await visit(home, door, player);
    if ('as' in next) return next;
    ({ text } = next);
    player = null;
  }
}

/** Con la sesión abierta. Devuelve con quién se juega o, si ha cerrado la sesión, qué decirle. */
async function visit(home: Asker, door: Doorway, player: Player): Promise<Who | { text: string }> {
  let vault: Vault | null = null;
  let wrong = '';
  const more: HomeOption[] = [{ ...GUEST }, { id: 'out', label: 'Cerrar sesión' }, { id: 'account', label: 'Privacidad y borrar la cuenta', kind: 'quiet' }];
  let { straight } = door;
  for (;;) {
    if (!vault) {
      try {
        const found = await patiently(home, 'Buscando tu partida…', door.open(player), GUEST);
        if (found === 'left') return guest;
        vault = found;
      } catch (error) {
        const go = await home.ask({ wrong: excuse(error), options: [{ id: 'again', label: 'Reintentar', kind: 'main' }, { id: 'local', label: 'Jugar y guardar solo en este navegador' }, ...more.slice(0, 2)] });
        if (go === 'local') {
          vault = door.openHere(player);
          continue;
        }
        if (go === 'guest') return guest;
        if (go === 'out') {
          await (await door.load()).signOut();
          door.known.set(null);
          return { text: 'Sesión cerrada.' };
        }
        continue;
      }
    }
    const two = vault.clash();
    if (two) {
      const go = await home.ask({
        text: 'Tienes dos partidas: en este navegador se quedó algo sin subir y después se jugó en otro sitio. ¿Con cuál sigues? La otra queda como copia.',
        options: [{ id: 'there', label: `La de tu cuenta: ${describe(two.there)}` }, { id: 'here', label: `La de este navegador: ${describe(two.here)}` }],
      });
      vault.pick(go === 'here' ? 'here' : 'there');
    }
    const last = vault.read();
    if (straight && last?.ok) return vault.play(last.save);
    straight = false;
    try {
      const chosen = await chooseGame(home, vault, more, player.name ? `Hola, ${player.name}.` : '', wrong);
      wrong = '';
      if ('save' in chosen) return vault.play(chosen.save);
      if (chosen.go === 'guest') return guest;
      if (chosen.go === 'reload') door.reload();
      if (chosen.go === 'out') {
        home.wait('Guardando y cerrando la sesión…');
        if (!await vault.leave()) {
          const sure = await home.ask({
            wrong: 'Lo último que has jugado solo está en este navegador y ahora no se puede subir. Si cierras la sesión, se pierde.',
            options: [{ id: 'no', label: 'No, volver', kind: 'main' }, { id: 'yes', label: 'Cerrar sesión de todas formas', kind: 'danger' }],
          });
          if (sure !== 'yes') continue;
          vault.forget();
        }
        await (await door.load()).signOut();
        door.known.set(null);
        return { text: 'Sesión cerrada.' };
      }
      if (chosen.go === 'account') {
        const go = await home.ask({
          text: 'De tu cuenta guardamos la partida y lo que Google nos da al entrar: nombre, correo y foto. No se usan para nada más.', link: PRIVACY,
          options: [{ id: 'back', label: 'Volver', kind: 'main' }, { id: 'erase', label: 'Borrar mi cuenta y mi partida', kind: 'danger' }],
        });
        if (go !== 'erase') continue;
        const sure = await home.ask({
          text: 'Se borran tu cuenta en el juego, tu partida y su copia. No se pueden recuperar. Tu cuenta de Google sigue igual. Google te pedirá que confirmes que eres tú.',
          options: [{ id: 'no', label: 'No, volver', kind: 'main' }, { id: 'yes', label: 'Sí, borrarlo todo', kind: 'danger' }],
        });
        if (sure !== 'yes') continue;
        const accounts = await door.load();
        // Primero confirmar: si se echa atrás, no se ha borrado nada.
        if (await patiently(home, 'Confirma en la ventana de Google que eres tú…', accounts.confirm(), { id: 'back', label: 'Cancelar' }) === 'left') continue;
        home.wait('Borrando tu partida y tu cuenta…');
        await vault.erase();
        await accounts.remove();
        door.known.set(null);
        return { text: 'Tu cuenta y tu partida se han borrado.' };
      }
    } catch (error) {
      wrong = excuse(error);
    }
  }
}
