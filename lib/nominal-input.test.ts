import { describe, expect, it } from "vitest";
import { formatNominalInput } from "./uang";
import { parseJumlah } from "./validate";

describe("nominal input while typing", () => {
  it("formats thousands immediately", () => {
    expect(formatNominalInput("1")).toBe("1");
    expect(formatNominalInput("100")).toBe("100");
    expect(formatNominalInput("1000")).toBe("1.000");
    expect(formatNominalInput("1000000")).toBe("1.000.000");
  });
  it("accepts pasted formatted amounts and only numeric characters", () => {
    expect(formatNominalInput("1.234.567")).toBe("1.234.567");
    expect(formatNominalInput("Rp 15.000")).toBe("15.000");
    expect(formatNominalInput("")).toBe("");
    expect(formatNominalInput("00")).toBe("0");
  });
  it("preserves actual numeric value in API payload", () => {
    expect(parseJumlah(formatNominalInput("1000"))).toBe(1000);
    expect(parseJumlah(formatNominalInput("1000000"))).toBe(1000000);
    expect(parseJumlah(formatNominalInput("100000001"))).toBeNull();
  });
});
