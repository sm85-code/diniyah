export const TARIF_IURAN = {
  L: 410_000,
  P: 510_000,
} as const;

export type JenisKelamin = keyof typeof TARIF_IURAN;

export type KeteranganIuran = "Belum Bayar" | "Sudah Mencicil" | "Sudah Lunas";

export type HasilIuran = {
  tarif: number | null;
  bayar: number;
  sisa: number | null;
  keterangan: KeteranganIuran;
};

/** Sisa dan keterangan iuran khataman. Bayar adalah jumlah seluruh cicilan. */
export function hitungIuran(jenisKelamin: JenisKelamin | null, cicilan: number[]): HasilIuran {
  const bayar = cicilan.reduce((jumlah, nilai) => jumlah + nilai, 0);
  if (jenisKelamin == null) {
    return {
      tarif: null,
      bayar,
      sisa: null,
      keterangan: cicilan.length === 0 ? "Belum Bayar" : "Sudah Mencicil",
    };
  }
  const tarif = TARIF_IURAN[jenisKelamin];
  const sisa = tarif - bayar;
  let keterangan: KeteranganIuran;
  if (cicilan.length === 0) keterangan = "Belum Bayar";
  else if (sisa === 0) keterangan = "Sudah Lunas";
  else keterangan = "Sudah Mencicil";
  return { tarif, bayar, sisa, keterangan };
}
