import { describe, expect, it } from "vitest";
import { hitungIuran } from "./iuran";
import { formatRupiah } from "./uang";

describe("hitungIuran", () => {
  it("laki-laki tanpa pembayaran berstatus Belum Bayar dengan sisa 410.000", () => {
    expect(hitungIuran("L", [])).toEqual({
      tarif: 410_000,
      bayar: 0,
      sisa: 410_000,
      keterangan: "Belum Bayar",
    });
  });

  it("perempuan tanpa pembayaran berstatus Belum Bayar dengan sisa 510.000", () => {
    expect(hitungIuran("P", [])).toEqual({
      tarif: 510_000,
      bayar: 0,
      sisa: 510_000,
      keterangan: "Belum Bayar",
    });
  });

  it("satu cicilan laki-laki mengurangi sisa dan berstatus Sudah Mencicil", () => {
    expect(hitungIuran("L", [200_000])).toEqual({
      tarif: 410_000,
      bayar: 200_000,
      sisa: 210_000,
      keterangan: "Sudah Mencicil",
    });
  });

  it("beberapa cicilan perempuan dijumlahkan sebagai Bayar", () => {
    expect(hitungIuran("P", [200_000, 50_000, 10_000])).toEqual({
      tarif: 510_000,
      bayar: 260_000,
      sisa: 250_000,
      keterangan: "Sudah Mencicil",
    });
  });

  it("sisa nol berstatus Sudah Lunas", () => {
    expect(hitungIuran("L", [200_000, 210_000])).toEqual({
      tarif: 410_000,
      bayar: 410_000,
      sisa: 0,
      keterangan: "Sudah Lunas",
    });
    expect(hitungIuran("P", [510_000])).toMatchObject({
      sisa: 0,
      keterangan: "Sudah Lunas",
    });
  });

  it("bayar di atas tarif menghasilkan sisa negatif dan Sudah Mencicil", () => {
    expect(hitungIuran("L", [500_000])).toEqual({
      tarif: 410_000,
      bayar: 500_000,
      sisa: -90_000,
      keterangan: "Sudah Mencicil",
    });
  });

  it("sisa yang belum nol tetap Belum Bayar bila tidak ada cicilan sama sekali", () => {
    const hasil = hitungIuran("P", []);
    expect(hasil.sisa).not.toBe(0);
    expect(hasil.keterangan).toBe("Belum Bayar");
  });

  it("tanpa L/P dan tanpa pembayaran: sisa tidak dihitung dan Belum Bayar", () => {
    expect(hitungIuran(null, [])).toEqual({
      tarif: null,
      bayar: 0,
      sisa: null,
      keterangan: "Belum Bayar",
    });
  });

  it("tanpa L/P tetapi sudah ada cicilan: sisa tidak dihitung dan Sudah Mencicil", () => {
    expect(hitungIuran(null, [410_000])).toEqual({
      tarif: null,
      bayar: 410_000,
      sisa: null,
      keterangan: "Sudah Mencicil",
    });
  });
});

describe("formatRupiah", () => {
  it("menulis rupiah dengan titik sebagai pemisah ribuan", () => {
    expect(formatRupiah(410_000)).toBe("Rp 410.000");
    expect(formatRupiah(510_000)).toBe("Rp 510.000");
    expect(formatRupiah(1_000_000)).toBe("Rp 1.000.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-90_000)).toBe("Rp -90.000");
  });
});
