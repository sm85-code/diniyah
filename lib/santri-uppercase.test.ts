import { describe, expect, it } from "vitest";
import { parseNama, uppercaseNama } from "./validate";

describe("uppercase santri names", () => {
  it("prints legacy mixed case or lowercase names in uppercase", () => {
    expect(uppercaseNama("Ahmad Fauzan")).toBe("AHMAD FAUZAN");
    expect(uppercaseNama("siti aminah")).toBe("SITI AMINAH");
  });
  it("normalizes lowercase input before writing to the database", () => {
    expect(parseNama("  muhammad   rizki  ")).toBe("MUHAMMAD RIZKI");
    expect(parseNama("  Nur Azizah  ")).toBe("NUR AZIZAH");
  });
  it("still validates non-empty santri names", () => {
    expect(parseNama("  ")).toBeNull();
    expect(parseNama(null)).toBeNull();
  });
});
