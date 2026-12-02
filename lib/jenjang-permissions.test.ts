import {describe,it,expect} from "vitest";
import {headScope,canAccessJenjang} from "./jenjang-permissions";
describe("Kepala madrasah per jenjang",()=>{
 it("menolak kepala tanpa jenjang terhubung dan nilai tidak dikenal",()=>{
  expect(()=>headScope("kepala_madrasah",null)).toThrow("JENJANG_FORBIDDEN");
  expect(()=>headScope("kepala_madrasah","lain")).toThrow("JENJANG_FORBIDDEN");
 });
 it("mencegah baca dan tulis silang jenjang",()=>{
  expect(headScope("kepala_madrasah","ula")).toBe("ula");
  expect(headScope("kepala_madrasah","wustho")).toBe("wustho");
  expect(canAccessJenjang("kepala_madrasah","ula","wustho")).toBe(false);
  expect(canAccessJenjang("kepala_madrasah","wustho","ula")).toBe(false);
  expect(canAccessJenjang("kepala_madrasah","ula","ula")).toBe(true);
 });
 it("mempertahankan akses lintas jenjang administrator",()=>{
  expect(headScope("admin",null)).toBeNull();
  expect(canAccessJenjang("admin",null,"ula")).toBe(true);
  expect(canAccessJenjang("admin",null,"wustho")).toBe(true);
 });
});
