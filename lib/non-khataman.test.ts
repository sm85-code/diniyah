import { describe, expect, it } from "vitest";
import { hitungNonKhataman, TARIF_NON_KHATAMAN } from "./non-khataman";

describe("non-khataman iuran", () => {
  it("uses a fixed Rp50.000 tariff", () => expect(TARIF_NON_KHATAMAN).toBe(50_000));
  it("does not count empty slots as receivables", () => expect(hitungNonKhataman(null, [])).toEqual({ bayar: 0, sisa: null, keterangan: "Belum Bayar" }));
  it("calculates unpaid, partial, and fully paid amounts", () => {
    expect(hitungNonKhataman("A", [])).toEqual({ bayar: 0, sisa: 50_000, keterangan: "Belum Bayar" });
    expect(hitungNonKhataman("A", [10_000, 15_000])).toEqual({ bayar: 25_000, sisa: 25_000, keterangan: "Sudah Mencicil" });
    expect(hitungNonKhataman("A", [50_000])).toEqual({ bayar: 50_000, sisa: 0, keterangan: "Sudah Lunas" });
  });
});
