/** Message for a correct-password login on an inactive account. Call only after the password is verified. */
export const MSG_PENDING = "Pendaftaran masih menunggu persetujuan Admin.";
export const MSG_REJECTED = "Pendaftaran ditolak. Hubungi Admin madrasah.";
export const MSG_INACTIVE = "Akun ini tidak aktif.";

export function inactiveAccountMessage(registrationStatus: string | null | undefined): string {
  if (registrationStatus === "pending") return MSG_PENDING;
  if (registrationStatus === "rejected") return MSG_REJECTED;
  return MSG_INACTIVE;
}
