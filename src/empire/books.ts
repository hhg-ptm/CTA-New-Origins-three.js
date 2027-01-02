/** Lo que entra y lo que sale en una jornada. */
export interface Row {
  came: number;
  went: number;
}

export interface SavedBooks {
  rows: Row[];
  /** Totales al empezar la jornada en curso. */
  since: Row;
}

/** Jornadas que se guardan. */
export const ROWS = 16;

/** Libro de cuentas: cuánto se vende y cuánto se gasta en cada jornada. Se saca de los totales, así que no puede descuadrar. */
export class Books {
  rows: Row[] = [];
  private since: Row = { came: 0, went: 0 };

  /** La jornada en curso. */
  now(total: Row): Row {
    return { came: Math.max(0, total.came - this.since.came), went: Math.max(0, total.went - this.since.went) };
  }

  /** Cierra la jornada. */
  close(total: Row): void {
    this.rows = [...this.rows, this.now(total)].slice(-ROWS);
    this.since = { ...total };
  }

  save(): SavedBooks {
    return { rows: this.rows.map((r) => ({ ...r })), since: { ...this.since } };
  }

  /** Una partida de antes de que hubiera libro empieza a contar desde hoy. */
  load(saved: SavedBooks | undefined, total: Row): void {
    this.rows = (saved?.rows ?? []).slice(-ROWS).map((r) => ({ ...r }));
    this.since = saved ? { came: Math.min(saved.since.came, total.came), went: Math.min(saved.since.went, total.went) } : { ...total };
  }
}
