import { describe, expect, it } from "vitest";
import worker from "./index";

const ORIGIN = "https://rajaban.banihusen.web.id";
const user = { id: "user-1", username: "bendahara", display_name: "Bendahara", role: "bendahara_non_khataman" };
function mockEnv() {
  let assetCalls = 0;
  const env = {
    DB: { prepare(sql: string) {
      return { bind() { return this; }, async first() {
        if (sql.includes("FROM sessions s JOIN users")) return user;
        return null;
      } };
    } } as unknown as D1Database,
    ASSETS: { async fetch() { assetCalls++; return new Response("<html>budget</html>", { headers: { "Content-Type": "text/html" } }); } },
  };
  return { env, get assetCalls() { return assetCalls; } };
}
async function get(path: string, cookie?: string, method = "GET") {
  const mock = mockEnv();
  const response = await (worker.fetch as unknown as (r: Request, e: typeof mock.env) => Promise<Response>)(
    new Request(ORIGIN + path, { method, headers: cookie ? { Cookie: cookie } : {} }), mock.env,
  );
  return { response, calls: mock.assetCalls };
}

describe("Anggaran & Belanja access", () => {
  it.each(["/menu-2", "/menu-2/", "/menu-2/index.html", "/menu-2.html"])(
    "redirects anonymous requests for %s before reading the asset", async (path) => {
      const { response, calls } = await get(path);
      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe(ORIGIN + "/masuk/");
      expect(calls).toBe(0);
    },
  );
  it("allows signed-in users of any role", async () => {
    const { response, calls } = await get("/menu-2/", "rajaban_session=example");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toBe(1);
  });
  it("leaves public data pages accessible", async () => {
    const { response, calls } = await get("/");
    expect(response.status).toBe(200);
    expect(calls).toBe(1);
  });
  it("rejects unsupported methods on protected pages", async () => {
    const { response, calls } = await get("/menu-2/", undefined, "POST");
    expect(response.status).toBe(405);
    expect(calls).toBe(0);
  });
});
