import {describe,it,expect} from "vitest";
import {validISODate,positiveRupiah,nonnegativeRupiah,isFinanceReader,isFinanceWriter,isSchoolAdministrator,rupiah} from "./plan6-8-core";
describe("Plans 6-8 validation and authorization",()=>{
 it("validates dates including leap years",()=>{expect(validISODate("2026-02-29")).toBe(false);expect(validISODate("2028-02-29")).toBe(true)});
 it("rejects money floating point and invalid values",()=>{expect(positiveRupiah(250000)).toBe(250000);expect(positiveRupiah(-1)).toBeNull();expect(positiveRupiah(0)).toBeNull();expect(positiveRupiah(1.5)).toBeNull();expect(positiveRupiah("1e30")).toBeNull();expect(nonnegativeRupiah(0)).toBe(0)});
 it("limits money creation to authorized treasurers",()=>{expect(isFinanceWriter("bendahara")).toBe(true);expect(isFinanceWriter("admin")).toBe(true);expect(isFinanceWriter("operator")).toBe(false);expect(isFinanceWriter("wali")).toBe(false);expect(isFinanceReader("kepala_madrasah")).toBe(true);expect(isFinanceReader("asatidz")).toBe(false)});
 it("limits admissions to school staff",()=>{expect(isSchoolAdministrator("operator")).toBe(true);expect(isSchoolAdministrator("wali")).toBe(false)});
 it("formats rupiah without fractions",()=>{expect(rupiah(150000)).toContain("150.000")});
});
