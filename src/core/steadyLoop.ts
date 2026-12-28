/** Errores seguidos con los que ya no basta con saltarse el fotograma. */
export const STREAK = 20;

/**
 * Un error suelto se apunta y se salta ese fotograma; si se repite uno tras otro, se llama a `rescue`
 * para salir de la situación que lo provoca. Así un fallo nunca deja la imagen congelada.
 */
export class SteadyLoop {
  private streak = 0;
  private readonly told = new Set<string>();

  constructor(private readonly rescue: () => void, private readonly report: (error: unknown) => void = (e) => console.error('Fallo en un fotograma:', e)) {}

  /** Devuelve si ha ido bien. */
  run(work: () => void): boolean {
    try {
      work();
      this.streak = 0;
      return true;
    } catch (error) {
      const text = String(error);
      if (!this.told.has(text) && this.told.size < 50) {
        this.told.add(text);
        this.report(error);
      }
      this.streak += 1;
      if (this.streak % STREAK === 0) {
        try {
          this.rescue();
        } catch (worse) {
          this.report(worse);
        }
      }
      return false;
    }
  }
}
