export const TARIF_NON_KHATAMAN = 50_000;

/** Empty numbered slots are not treated as registered santri or as receivables. */
export function hitungNonKhataman(nama: string | null, cicilan: number[]) {
  const bayar = cicilan.reduce((sum, value) => sum + value, 0);
  if (!nama) return { bayar: 0, sisa: null, keterangan: "Belum Bayar" as const };
  const sisa = TARIF_NON_KHATAMAN - bayar;
  return {
    bayar,
    sisa,
    keterangan: (bayar === 0 ? "Belum Bayar" : sisa === 0 ? "Sudah Lunas" : "Sudah Mencicil") as "Belum Bayar" | "Sudah Lunas" | "Sudah Mencicil",
  };
}
