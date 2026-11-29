import { describe, expect, it } from "vitest";
import { parseJumlah, parseTanggal, parseTingkat, parseJenisKelamin } from "./validate";

describe("isian santri", () => {
  it("menerima tingkat dan jenis kelamin yang tersedia", () => {
    expect(parseTingkat("Juz 'Amma")).toBe("Juz 'Amma");
    expect(parseTingkat("Bin-Nazhri")).toBe("Bin-Nazhri");
    expect(parseTingkat("lain")).toBeNull();
    expect(parseJenisKelamin("L")).toBe("L");
    expect(parseJenisKelamin("P")).toBe("P");
    expect(parseJenisKelamin("X")).toBeNull();
  });

  it("membaca jumlah rupiah bulat, termasuk yang bertitik", () => {
    expect(parseJumlah("150000")).toBe(150_000);
    expect(parseJumlah("150.000")).toBe(150_000);
    expect(parseJumlah("1.000.000")).toBe(1_000_000);
    expect(parseJumlah(410_000)).toBe(410_000);
    expect(parseJumlah("0")).toBeNull();
    expect(parseJumlah("-1")).toBeNull();
    expect(parseJumlah("12.50")).toBeNull();
    expect(parseJumlah("")).toBeNull();
  });

  it("menerima tanggal kalender YYYY-MM-DD", () => {
    expect(parseTanggal("2026-03-12")).toBe("2026-03-12");
    expect(parseTanggal("2026-02-31")).toBeNull();
    expect(parseTanggal("12-03-2026")).toBeNull();
  });
});
