import {describe,it,expect} from "vitest";
import {normalizeIdentifier,maskIdentifier,completeness,validateImportHeaders} from "./santri-plan1";
describe("santri plan1",()=>{
 it("preserves leading zero numeric identifiers",()=>{expect(normalizeIdentifier("0012345678901234",16,"NIK")).toBe("0012345678901234");expect(()=>normalizeIdentifier("123",16,"NIK")).toThrow();});
 it("masks identifiers",()=>{expect(maskIdentifier("0012345678901234")).toBe("••••••••••••1234");});
 it("reports real data gaps separately",()=>{const c=completeness({nis:"123",nama:"SANTRI",jenis_kelamin:"L"},true,false);expect(c.filled).toBe(4);expect(c.total).toBe(18);});
 it("unverified gender is not a completed identity field",()=>{for(const gender of ["Belum Terverifikasi",null,""])expect(completeness({nama:"SANTRI",jenis_kelamin:gender},false,false).filled).toBe(1);for(const gender of ["L","P"])expect(completeness({nama:"SANTRI",jenis_kelamin:gender},false,false).filled).toBe(2);});
 it("requires stable Excel identity and rejects ambiguous headers",()=>{expect(()=>validateImportHeaders(["nama"],["nama","nis"])).toThrow();expect(()=>validateImportHeaders(["nis","nis"],["nama","nis"])).toThrow();expect(()=>validateImportHeaders(["nis","bahaya"],["nama","nis"])).toThrow();expect(()=>validateImportHeaders(["id","nama"],["nama","nis"])).not.toThrow();});
});
