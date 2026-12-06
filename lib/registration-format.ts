/** Display helpers for the Pendaftaran Asatidz admin table. */
export function formatTanggalId(value: unknown): string {
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "-";
}

export function genderLabel(value: string): string {
  return value === "L" ? "L" : value === "P" ? "P" : "-";
}

export type RegistrationStatus = "pending" | "approved" | "rejected";

export function registrationStatus(status: string): { label: string; badge: string } {
  if (status === "approved") return { label: "Disetujui", badge: "badge-lunas" };
  if (status === "rejected") return { label: "Ditolak", badge: "badge-belum" };
  return { label: "Menunggu", badge: "badge-cicil" };
}
