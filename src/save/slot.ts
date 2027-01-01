import type { Store } from '../core/storage';
import { readSave, type Reading } from './format';

/** La partida de una cuenta en este navegador: la de ahora, la anterior y, si alguna no se pudo abrir, esa aparte. */
export class LocalSlot {
  constructor(private readonly store: Store, private readonly id: string) {}

  private key(which: '' | '-anterior' | '-rota'): string {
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

  put(text: string): void {
    this.store.setItem(this.key(''), text);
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
    for (const which of ['', '-anterior', '-rota'] as const) this.store.removeItem(this.key(which));
  }
}
