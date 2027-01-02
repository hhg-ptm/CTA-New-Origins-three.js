import type { Store } from '../core/storage';
import { readSave, type Reading } from './format';
import type { Shelf } from './keeper';

type Part = '' | '-anterior' | '-rota' | '-nube' | '-sesion';

/** La partida de una cuenta en este navegador: la de ahora, la anterior y, si alguna no se pudo abrir, esa aparte. */
export class LocalSlot implements Shelf {
  private session = '';

  constructor(private readonly store: Store, private readonly id: string) {}

  private key(which: Part): string {
    return `cta-partida-${this.id}${which}`;
  }

  get text(): string | null {
    return this.store.getItem(this.key(''));
  }

  get previousText(): string | null {
    return this.store.getItem(this.key('-anterior'));
  }

  read(): Reading | null {
    return this.text === null ? null : readSave(this.text);
  }

  previous(): Reading | null {
    return this.previousText === null ? null : readSave(this.previousText);
  }

  /** Número de la partida de la nube de la que viene esta, y si tiene algo que allí no está. */
  get cloud(): { rev: number; dirty: boolean } {
    const [rev, dirty] = (this.store.getItem(this.key('-nube')) ?? '0').split(' ');
    return { rev: Number(rev) || 0, dirty: this.text !== null && dirty !== 'subida' };
  }

  /** La última sesión que ha guardado aquí. */
  get owner(): string | null {
    return this.store.getItem(this.key('-sesion'));
  }

  /** Desde ahora solo guarda esta pestaña: las demás del mismo navegador se enteran al ir a guardar. */
  claim(session: string): void {
    this.session = session;
    this.store.setItem(this.key('-sesion'), session);
  }

  /** `false` si la partida se ha abierto en otra pestaña después que aquí: entonces no se toca. */
  put(text: string): boolean {
    if ((this.store.getItem(this.key('-sesion')) ?? '') !== this.session) return false;
    this.store.setItem(this.key(''), text);
    this.mark(this.cloud.rev, false);
    return true;
  }

  /** `text` ya está en la nube con ese número. Si aquí hay algo más nuevo, sigue pendiente. */
  synced(text: string, rev: number): void {
    if ((this.store.getItem(this.key('-sesion')) ?? '') === this.session) this.mark(rev, this.text === text);
  }

  /** Pone aquí lo que hay en la nube. */
  adopt(text: string | null, rev: number): void {
    if (text === null) this.store.removeItem(this.key(''));
    else this.store.setItem(this.key(''), text);
    this.mark(rev, true);
  }

  /** Lo de aquí sigue a lo que hay en la nube con ese número, y está sin subir. */
  rebase(rev: number): void {
    this.mark(rev, false);
  }

  private mark(rev: number, up: boolean): void {
    this.store.setItem(this.key('-nube'), `${rev}${up ? ' subida' : ''}`);
  }

  /** Copia la de ahora como anterior, si se puede abrir: una rota no pisa a una buena. */
  backUp(): void {
    if (this.read()?.ok) this.store.setItem(this.key('-anterior'), this.text!);
  }

  /** Aparta la que no se ha podido abrir, para no escribir nunca encima. */
  setAside(): void {
    const { text } = this;
    if (text === null) return;
    this.store.setItem(this.key('-rota'), text);
    this.store.removeItem(this.key(''));
  }

  /** Empieza otra: la de ahora queda como anterior. */
  startOver(): void {
    this.backUp();
    this.store.removeItem(this.key(''));
  }

  clear(): void {
    for (const which of ['', '-anterior', '-rota', '-nube', '-sesion'] as const) this.store.removeItem(this.key(which));
  }
}
