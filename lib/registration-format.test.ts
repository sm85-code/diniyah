import {describe,expect,it} from "vitest";
import {formatTanggalId,genderLabel,registrationStatus} from "./registration-format";
describe("registration display helpers",()=>{
 it("formats birth dates as dd/mm/yyyy",()=>{
  expect(formatTanggalId("1990-01-15T00:00:00.000Z")).toBe("15/01/1990");
  expect(formatTanggalId("2001-12-31")).toBe("31/12/2001");
  expect(formatTanggalId(null)).toBe("-");
  expect(formatTanggalId("kemarin")).toBe("-");
 });
 it("labels gender",()=>{expect(genderLabel("L")).toBe("L");expect(genderLabel("P")).toBe("P");expect(genderLabel("x")).toBe("-")});
 it("maps status to label and badge",()=>{
  expect(registrationStatus("pending")).toEqual({label:"Menunggu",badge:"badge-cicil"});
  expect(registrationStatus("approved")).toEqual({label:"Disetujui",badge:"badge-lunas"});
  expect(registrationStatus("rejected")).toEqual({label:"Ditolak",badge:"badge-belum"});
 });
});
