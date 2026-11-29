/** Normalize typed/pasted rupiah to digits and visible Indonesian thousand separators. */
export function formatNominalInput(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Rupiah dengan pemisah ribuan titik, misalnya Rp 410.000. */
export function formatRupiah(nilai: number): string {
  const negatif = nilai < 0;
  const bulat = Math.abs(Math.trunc(nilai));
  const teks = bulat.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return negatif ? `Rp -${teks}` : `Rp ${teks}`;
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatTanggal(iso: string): string {
  const [tahun, bulan, hari] = iso.split("-");
  const indeks = Number(bulan) - 1;
  if (!tahun || indeks < 0 || indeks > 11 || !hari) return iso;
  return `${Number(hari)} ${BULAN[indeks]} ${tahun}`;
}
