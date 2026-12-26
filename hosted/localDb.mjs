// Local preview and offline tests only. The deployed Worker uses its shared D1 binding.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function localDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./drizzle/0000_attacker_requests.sql", import.meta.url), "utf8"));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...values) => () => statement.all(...values) };
    },
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const result = statements.map(run => ({ results: run() }));
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => db.close(),
  };
}
