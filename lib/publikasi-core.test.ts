import {describe,it,expect} from "vitest";
import {examResult,validCode,publicRows} from "./publikasi-core";
describe("publikasi ujian",()=>{
 const parts=[{id:"a",nama:"PG",bobot:40},{id:"b",nama:"Esai",bobot:60}];
 it("preserves weights and missing scores",()=>{expect(examResult(parts,{a:0,b:100}).akhir).toBe(60);expect(examResult(parts,{a:100}).akhir).toBeNull()});
 it("requires strong code format",()=>{expect(validCode("a".repeat(32))).toBe(true);expect(validCode("1234")).toBe(false)});
 it("returns only allowed participant fields",()=>{const rows=publicRows([{peserta_id:"a",nama:"A",akhir:80,catatan:"internal",nis:"secret"},{peserta_id:"b",nama:"B"}],"a");expect(rows).toHaveLength(1);expect(rows[0]).not.toHaveProperty("peserta_id");expect(rows[0]).not.toHaveProperty("catatan");expect(rows[0]).not.toHaveProperty("nis")});
});
