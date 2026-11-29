import { describe, expect, it } from "vitest";
import worker from "./index";

const ORIGIN = "https://rajaban.banihusen.web.id";

const env = {
  DB: {} as D1Database,
  ASSETS: { fetch: () => Promise.resolve(new Response("asset")) },
};

async function request(path: string, method: string, body?: Record<string, unknown>) {
  const init: RequestInit = {
    method,
    headers: {
      Origin: ORIGIN,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
  };
  if (body) init.body = JSON.stringify(body);
  const fetchWorker = worker.fetch as unknown as (request: Request, bindings: typeof env) => Promise<Response>;
  const response = await fetchWorker(new Request(`${ORIGIN}${path}`, init), env);
  return { status: response.status, body: (await response.json()) as { error?: string } };
}

const santriBody = { nama: "Laila Wulandari", jenisKelamin: "P", tingkat: "Juz 'Amma" };
const cicilanBody = { tanggal: "2026-11-29", jumlah: 100_000 };
const uuid = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("santri mutation routes", () => {
  it("returns 401, not 404, for an unauthenticated edit of a seed santri id", async () => {
    const result = await request("/api/santri/seed-12", "PATCH", santriBody);
    expect(result).toEqual({ status: 401, body: { error: "Masuk terlebih dahulu." } });
  });

  it("accepts a trailing slash on a seed santri edit route", async () => {
    const result = await request("/api/santri/seed-12/", "PATCH", santriBody);
    expect(result.status).toBe(401);
    expect(result.body.error).toBe("Masuk terlebih dahulu.");
  });

  it("returns 401, not 404, for an unauthenticated delete of a seed santri id", async () => {
    const result = await request("/api/santri/seed-12", "DELETE");
    expect(result).toEqual({ status: 401, body: { error: "Masuk terlebih dahulu." } });
  });

  it("returns 401, not 404, when adding a cicilan to a seed santri id", async () => {
    const result = await request("/api/santri/seed-12/cicilan", "POST", cicilanBody);
    expect(result).toEqual({ status: 401, body: { error: "Masuk terlebih dahulu." } });
  });

  it("still accepts UUID santri ids on the edit route", async () => {
    const result = await request(`/api/santri/${uuid}`, "PATCH", santriBody);
    expect(result.status).toBe(401);
    expect(result.body.error).toBe("Masuk terlebih dahulu.");
  });

  it("returns 401 for an unauthenticated add-santri request", async () => {
    const result = await request("/api/santri", "POST", santriBody);
    expect(result).toEqual({ status: 401, body: { error: "Masuk terlebih dahulu." } });
  });

  it("still returns 404 for an unknown santri path", async () => {
    const result = await request("/api/santri/not/a/valid/id", "PATCH", santriBody);
    expect(result).toEqual({ status: 404, body: { error: "Tidak ditemukan." } });
  });
});

describe("service token", () => {
  const token = "t".repeat(40);
  const calls: { sql: string; args: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      const statement = {
        args: [] as unknown[],
        bind(...args: unknown[]) {
          statement.args = args;
          return statement;
        },
        async first() {
          calls.push({ sql, args: statement.args });
          if (sql.includes("MAX(urutan)")) return { n: 26 };
          if (sql.startsWith("SELECT id FROM santri")) return { id: statement.args[0] };
          return null;
        },
        async run() {
          calls.push({ sql, args: statement.args });
          return { success: true };
        },
      };
      return statement;
    },
  } as unknown as D1Database;
  const serviceEnv = { ...env, DB: db, RAJABAN_SERVICE_TOKENS: JSON.stringify({ chatgpt: token }) };

  async function call(path: string, method: string, bearer: string, body?: Record<string, unknown>) {
    const init: RequestInit = {
      method,
      headers: { Authorization: `Bearer ${bearer}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    };
    if (body) init.body = JSON.stringify(body);
    const fetchWorker = worker.fetch as unknown as (request: Request, bindings: typeof serviceEnv) => Promise<Response>;
    const response = await fetchWorker(new Request(`${ORIGIN}${path}`, init), serviceEnv);
    return { status: response.status, body: (await response.json()) as { error?: string; ok?: boolean } };
  }

  it("lets a valid service token add santri without a browser Origin", async () => {
    const result = await call("/api/santri", "POST", token, santriBody);
    expect(result.status).toBe(201);
    expect(calls.some((item) => item.sql.startsWith("INSERT INTO santri"))).toBe(true);
  });

  it("lets a valid service token delete a seed santri", async () => {
    const result = await call("/api/santri/seed-12", "DELETE", token);
    expect(result).toEqual({ status: 200, body: { ok: true } });
  });

  it("rejects a wrong service token", async () => {
    const result = await call("/api/santri", "POST", "x".repeat(40), santriBody);
    expect(result).toEqual({ status: 401, body: { error: "Token layanan tidak valid." } });
  });

  it("rejects bearer tokens when no service tokens are configured", async () => {
    const fetchWorker = worker.fetch as unknown as (request: Request, bindings: typeof env) => Promise<Response>;
    const response = await fetchWorker(
      new Request(`${ORIGIN}/api/santri/seed-12`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }),
      env,
    );
    expect(response.status).toBe(401);
  });
});
