import { Pool, type PoolClient, type QueryResultRow } from "pg";
import "server-only";

// Next.js imports route modules during build, before runtime secrets are provided.
// An unusable fallback prevents accidental connections to any other database.
const url = process.env.DATABASE_URL || "postgresql://diniyah_disabled:disabled@127.0.0.1:1/diniyah_disabled";
const globalDb = globalThis as typeof globalThis & { __diniyahPool?: Pool };
export const pool = globalDb.__diniyahPool ?? new Pool({connectionString: url, max: 5, idleTimeoutMillis: 30000});
if (process.env.NODE_ENV !== "production") globalDb.__diniyahPool = pool;

function compile(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => '$' + (++index));
}

type QueryResult<T> = {results: T[]};
type RunResult = {meta: {changes: number}};
class Statement {
  constructor(readonly sql: string, readonly values: unknown[] = [], readonly client?: PoolClient) {}
  bind(...values: unknown[]): Statement { return new Statement(this.sql, values, this.client); }
  private async query<T extends QueryResultRow>() {
    const executor = this.client ?? pool;
    return executor.query<T>(compile(this.sql), this.values);
  }
  async first<T extends QueryResultRow = QueryResultRow>(): Promise<T | null> {
    const result = await this.query<T>();
    return result.rows[0] ?? null;
  }
  async all<T extends QueryResultRow = QueryResultRow>(): Promise<QueryResult<T>> {
    const result = await this.query<T>();
    return {results: result.rows};
  }
  async run(): Promise<RunResult> {
    // Slot assignment must stay atomic when two editors create rows simultaneously.
    if (!this.client && this.sql.includes("MAX(urutan)") && this.sql.includes("INSERT INTO non_khataman_santri")) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(78634912)");
        const result = await client.query(compile(this.sql), this.values);
        await client.query("COMMIT");
        return {meta:{changes:result.rowCount ?? 0}};
      } catch(error) {await client.query("ROLLBACK");throw error;} finally {client.release();}
    }
    const result = await this.query();
    return {meta: {changes: result.rowCount ?? 0}};
  }
}
export class DiniyahDatabase {
  prepare(sql: string) {return new Statement(sql);}
  async batch(statements: Statement[]) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const results: RunResult[] = [];
      for(const statement of statements) {
        const result = await client.query(compile(statement.sql), statement.values);
        results.push({meta:{changes:result.rowCount ?? 0}});
      }
      await client.query("COMMIT");
      return results;
    } catch(error) {await client.query("ROLLBACK");throw error;} finally {client.release();}
  }
}
export const db = new DiniyahDatabase();
