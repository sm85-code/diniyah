import {describe,it,expect} from "vitest";
import {validCorrection,correctionValue} from "./koreksi-ujian";
const blank={pg_benar:null,pg_salah:null,pg_kosong:null,esai:null,catatan:""};
describe("detail koreksi",()=>{
 it("membedakan kosong dan nol",()=>{expect(correctionValue("")).toBeNull();expect(correctionValue("0")).toBe(0);expect(validCorrection(blank)).toBe(true);expect(validCorrection({...blank,esai:0,pg_kosong:0})).toBe(true)});
 it("menolak input tidak valid",()=>{for(const v of [-1,1.5,10001,"2",undefined])expect(validCorrection({...blank,pg_benar:v})).toBe(false);expect(validCorrection({...blank,esai:101})).toBe(false);expect(validCorrection({...blank,esai:31.2})).toBe(true);expect(validCorrection({...blank,catatan:"a".repeat(401)})).toBe(false)});
});
