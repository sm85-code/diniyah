import {describe,it,expect} from "vitest";
import {validateCurriculumChange,validateAllocationChange} from "./kurikulum-master";
import {MASTER_CONFIG} from "./master-ui";
const c={nama:"Kurikulum Ula",jenjang_id:"ula",tahun_ajaran_id:"tahun-2026",aktif:true};
const a={kurikulum_id:"k1",kelas_id:"c1",mata_pelajaran_id:"m1",jam_per_minggu:2,urutan:1,capaian_pembelajaran:null};
describe("Master 9 — Kurikulum",()=>{
 it("keeps curriculum identity attached to existing allocations",()=>{
  expect(()=>validateCurriculumChange({...c,nama:"Nama diperbarui"},c,18)).not.toThrow();
  expect(()=>validateCurriculumChange({...c,jenjang_id:"wustho"},c,18)).toThrow(/Jenjang/);
  expect(()=>validateCurriculumChange({...c,tahun_ajaran_id:"tahun-lain"},c,18)).toThrow(/Jenjang/);
  expect(()=>validateCurriculumChange({...c,aktif:false},c,18)).toThrow(/alokasi/);
 });
 it("allows inactive curriculum with no allocations",()=>expect(()=>validateCurriculumChange({...c,aktif:false},c,0)).not.toThrow());
 it("validates name, level and year",()=>{
  expect(()=>validateCurriculumChange({...c,nama:" "},null,0)).toThrow();
  expect(()=>validateCurriculumChange({...c,jenjang_id:"xyz"},null,0)).toThrow();
  expect(()=>validateCurriculumChange({...c,tahun_ajaran_id:""},null,0)).toThrow();
 });
 it("preserves allocation's identity while permitting hours and learning outcomes",()=>{
  expect(()=>validateAllocationChange({...a,jam_per_minggu:3,capaian_pembelajaran:"Menguasai materi"},a)).not.toThrow();
  for(const changed of [{kelas_id:"c2"},{kurikulum_id:"k2"},{mata_pelajaran_id:"m2"}])expect(()=>validateAllocationChange({...a,...changed},a)).toThrow(/Identitas/);
 });
 it("rejects invalid weekly hours, order and objective length",()=>{
  for(const jam of [0,-1,41,1.5])expect(()=>validateAllocationChange({...a,jam_per_minggu:jam},null)).toThrow();
  for(const order of [-1,10000])expect(()=>validateAllocationChange({...a,urutan:order},null)).toThrow();
  expect(()=>validateAllocationChange({...a,capaian_pembelajaran:"a".repeat(3001)},null)).toThrow();
 });
 it("exposes academic-year and learning-objectives input fields",()=>{
  expect(MASTER_CONFIG.kurikulum.fields.map(f=>f.name)).toContain("tahun_ajaran_id");
  expect(MASTER_CONFIG["alokasi-mapel"].fields.map(f=>f.name)).toContain("capaian_pembelajaran");
 });
});
