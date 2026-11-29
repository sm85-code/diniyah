import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword } from "../lib/password.ts";
import { parseDisplayName, parsePassword, parseUsername } from "../lib/validate.ts";

const username = parseUsername(process.env.ADMIN_USERNAME ?? "");
const password = parsePassword(process.env.ADMIN_PASSWORD ?? "");
const displayName = parseDisplayName(process.env.ADMIN_DISPLAY_NAME?.trim() || process.env.ADMIN_USERNAME || "");
const remote = process.argv.includes("--remote");

if (!username || !password || !displayName) {
  console.error(
    "Set ADMIN_USERNAME (3–32 huruf/angka/._), ADMIN_PASSWORD (8–72 karakter), dan opsional ADMIN_DISPLAY_NAME. Jangan menulis kata sandi di repositori.",
  );
  process.exit(1);
}

const wrangler = process.platform === "win32" ? "wrangler.cmd" : "wrangler";

function d1(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(wrangler, ["d1", "execute", "rajaban", remote ? "--remote" : "--local", ...args], {
    encoding: "utf8",
  });
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

const existing = d1(["--command", "SELECT COUNT(*) AS n FROM users WHERE role = 'admin'", "--json"]);
if (existing.status !== 0) {
  console.error(existing.stderr || existing.stdout || "Gagal membaca D1. Terapkan migrasi terlebih dahulu.");
  process.exit(existing.status);
}

const count = readCount(existing.stdout);
if (count > 0) {
  console.error("Admin sudah ada. Perintah ini hanya untuk admin pertama.");
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const id = crypto.randomUUID();
const createdAt = Math.floor(Date.now() / 1000);
const sql = `INSERT INTO users (id, username, password_hash, display_name, role, created_at)
VALUES ('${id}', '${username}', '${passwordHash}', '${displayName.replaceAll("'", "''")}', 'admin', ${createdAt});
`;
const dir = mkdtempSync(join(tmpdir(), "rajaban-seed-"));
const file = join(dir, "seed.sql");
try {
  writeFileSync(file, sql, { mode: 0o600 });
  const inserted = d1(["--file", file]);
  if (inserted.status !== 0) {
    console.error(inserted.stderr || inserted.stdout || "Gagal membuat admin.");
    process.exit(inserted.status);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`Admin pertama dibuat: ${username}`);

function readCount(output: string): number {
  const start = output.indexOf("[");
  const end = output.lastIndexOf("]");
  if (start < 0 || end < start) return 0;
  const parsed = JSON.parse(output.slice(start, end + 1)) as Array<{ results?: Array<{ n?: number }> }>;
  return Number(parsed[0]?.results?.[0]?.n ?? 0);
}
