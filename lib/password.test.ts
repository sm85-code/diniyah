import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("kata sandi", () => {
  it("menerima kata sandi yang sama dan menolak yang berbeda", async () => {
    const hash = await hashPassword("rahasia-rajaban");
    expect(hash).not.toContain("rahasia-rajaban");
    expect(await verifyPassword("rahasia-rajaban", hash)).toBe(true);
    expect(await verifyPassword("salah", hash)).toBe(false);
  });

  it("dua hash untuk kata sandi yang sama tidak identik", async () => {
    const pertama = await hashPassword("sama-sekali");
    const kedua = await hashPassword("sama-sekali");
    expect(pertama).not.toBe(kedua);
    expect(await verifyPassword("sama-sekali", pertama)).toBe(true);
    expect(await verifyPassword("sama-sekali", kedua)).toBe(true);
  });

  it("menolak hash yang rusak", async () => {
    expect(await verifyPassword("apa-saja", "bukan-hash")).toBe(false);
  });
});
