import {describe,it,expect} from "vitest";
import {validateGuardianImportHeaders,normalizeGuardianNIK} from "./wali-plan2";
describe("Master 2 Orang Tua/Wali",()=>{
 it("keeps leading zeroes in valid NIK",()=>expect(normalizeGuardianNIK("0012345678901234")).toBe("0012345678901234"));
 it("rejects incorrect NIK",()=>{expect(()=>normalizeGuardianNIK("123")).toThrow();expect(normalizeGuardianNIK("")).toBe(null);});
 it("requires ID or NIK for safe Excel matching",()=>{expect(()=>validateGuardianImportHeaders(["nama"],["nama","nik"])).toThrow();expect(()=>validateGuardianImportHeaders(["id","nama"],["nama","nik"])).not.toThrow();expect(()=>validateGuardianImportHeaders(["nik","nama"],["nama","nik"])).not.toThrow();});
 it("rejects duplicates and unknown Excel headers",()=>{expect(()=>validateGuardianImportHeaders(["id","id"],["nama","nik"])).toThrow();expect(()=>validateGuardianImportHeaders(["id","nomor_kk"],["nama","nik"])).toThrow();});
});
