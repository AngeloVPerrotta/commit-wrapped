// D1 de prueba sobre el SQLite que trae Node (node:sqlite), con la migración real aplicada.
// Se carga con import dinámico para no mezclar los tipos de Node con los de Workers.

const load = (id: string): Promise<any> => import(/* @vite-ignore */ id);

export interface TestD1 {
  db: D1Database;
  /** Filas crudas de la tabla `wrapped`. */
  rows(): Record<string, unknown>[];
  exec(sql: string): void;
  /** Hace que la próxima operación falle, como si D1 no respondiera. */
  failNext(): void;
}

export async function createTestD1(): Promise<TestD1> {
  const { DatabaseSync } = await load('node:sqlite');
  const { readFileSync } = await load('node:fs');
  const sqlite = new DatabaseSync(':memory:');
  const here = (import.meta as unknown as { url: string }).url; // los tipos de Workers no declaran import.meta.url
  sqlite.exec(readFileSync(new URL('../../migrations/0001_init.sql', here), 'utf8'));
  let fail = false;
  const guard = () => {
    if (fail) {
      fail = false;
      throw new Error('D1_ERROR: simulated');
    }
  };

  const db = {
    prepare(sql: string) {
      const stmt = sqlite.prepare(sql);
      let args: unknown[] = [];
      const bound = {
        bind(...values: unknown[]) {
          args = values;
          return bound;
        },
        async first() {
          guard();
          return stmt.get(...args) ?? null;
        },
        async run() {
          guard();
          const info = stmt.run(...args);
          return { success: true, meta: { changes: Number(info.changes) } };
        },
        async all() {
          guard();
          return { success: true, results: stmt.all(...args) };
        },
      };
      return bound;
    },
  };

  return {
    db: db as unknown as D1Database,
    rows: () => sqlite.prepare('SELECT * FROM wrapped ORDER BY login').all(),
    exec: (sql: string) => sqlite.exec(sql),
    failNext: () => {
      fail = true;
    },
  };
}
