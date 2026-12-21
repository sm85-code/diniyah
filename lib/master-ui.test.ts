import {describe,it,expect} from "vitest";
import {MASTER_CONFIG} from "./master-ui";
describe("Diniyah Plan 1 master forms",()=>{
 it("santri identity is independent of level and class",()=>{
  const keys=MASTER_CONFIG.santri.fields.map(f=>f.name);
  expect(keys).toContain("nama");
  expect(keys).toContain("nis");
  expect(keys).not.toContain("jenjang_id");
  expect(keys).not.toContain("kelas_id");
 });
 it("allows unverified gender only for student master",()=>{expect(MASTER_CONFIG.santri.fields.find(f=>f.name==="jenis_kelamin")?.options?.map(o=>o.value)).toEqual(["L","P","Belum Terverifikasi"]);expect(MASTER_CONFIG.asatidz.fields.find(f=>f.name==="jenis_kelamin")?.options?.map(o=>o.value)).toEqual(["L","P"]);});
 it("history references exactly one student, class, and academic year",()=>{
  const keys=MASTER_CONFIG.riwayat.fields.map(f=>f.name);
  expect(keys).toEqual(expect.arrayContaining(["santri_id","kelas_id","tahun_ajaran_id","status"]));
 });
 it("class selections explicitly include Ula and Wustho",()=>{
  const field=MASTER_CONFIG.kelas.fields.find(f=>f.name==="jenjang_id");
  expect(field?.options?.map(o=>o.value)).toEqual(["ula","wustho"]);
 });
 it("all master resources retain table forms and required name columns",()=>{
  expect(Object.keys(MASTER_CONFIG)).toHaveLength(14);
  expect(MASTER_CONFIG["jabatan-organisasi"].fields.find(f=>f.name==="nama")?.required).toBe(true);
  for(const key of ["santri","wali","asatidz","kelas","tahun-ajaran","jenjang"]){
   expect(MASTER_CONFIG[key].fields.some(f=>f.name==="nama"&&f.required)).toBe(true);
  }
 });
 it("every Excel-enabled resource has a required name",()=>{
  for(const c of Object.values(MASTER_CONFIG))if(c.excel)expect(c.fields.find(f=>f.name==="nama")?.required).toBe(true);
 });
});
