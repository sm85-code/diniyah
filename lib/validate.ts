export const TINGKAT_OPTIONS = ["Juz 'Amma", "Bin-Nazhri"] as const;
export type Tingkat = (typeof TINGKAT_OPTIONS)[number];

export const JENIS_KELAMIN_OPTIONS = ["L", "P"] as const;
export type JenisKelamin = (typeof JENIS_KELAMIN_OPTIONS)[number];

export const ROLES = ["admin", "kepala_madrasah", "operator", "bendahara", "asatidz", "wali", "bendahara_khataman", "bendahara_non_khataman"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  kepala_madrasah: "Kepala Madrasah",
  operator: "Operator",
  bendahara: "Bendahara",
  asatidz: "Asatidz",
  wali: "Wali Santri",
  bendahara_khataman: "Bendahara Khataman",
  bendahara_non_khataman: "Bendahara Non-Khataman",
};

const MAX_JUMLAH = 100_000_000;

export function parseTingkat(value: unknown): Tingkat | null {
  return TINGKAT_OPTIONS.find((item) => item === value) ?? null;
}

export function parseJenisKelamin(value: unknown): JenisKelamin | null {
  return JENIS_KELAMIN_OPTIONS.find((item) => item === value) ?? null;
}

export function parseJumlah(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value <= 0 || value > MAX_JUMLAH) return null;
    return value;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  const dotted = /^\d{1,3}(\.\d{3})+$/;
  const plain = /^\d+$/;
  if (!dotted.test(text) && !plain.test(text)) return null;
  const amount = Number(text.replaceAll(".", ""));
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_JUMLAH) return null;
  return amount;
}

export function parseTanggal(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return value;
}

/** Consistent uppercase rendering for legacy records and new santri input. */
export function uppercaseNama(value: string): string {
  return value.toLocaleUpperCase("id-ID");
}

export function parseNama(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 120) return null;
  return uppercaseNama(name);
}

export function parseUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = value.trim().toLowerCase();
  if (!/^[a-z0-9._]{3,32}$/.test(username)) return null;
  return username;
}

export function parsePassword(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 8 || value.length > 72) return null;
  return value;
}

export function parseDisplayName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 80) return null;
  return name;
}

export function parseRole(value: unknown): Role | null {
  return ROLES.find((item) => item === value) ?? null;
}

export function canEditKhataman(role: Role | null | undefined): boolean {
  return role === "admin" || role === "bendahara_khataman";
}
