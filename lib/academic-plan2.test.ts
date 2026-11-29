import {describe,it,expect} from "vitest";
import {MASTER_CONFIG} from "./master-ui";
describe("Plan #2 Academic master configuration",()=>{
 it("provides the five academic resources",()=>{
   for(const key of ["mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"])expect(MASTER_CONFIG[key]).toBeDefined();
 });
 it("curriculum carries academic-year and level identifiers",()=>{
   const fields=MASTER_CONFIG.kurikulum.fields.map(x=>x.name);
   expect(fields).toEqual(expect.arrayContaining(["tahun_ajaran_id","jenjang_id","nama"]));
 });
 it("subject assignment references class and weekly hours",()=>{
   const fields=MASTER_CONFIG["alokasi-mapel"].fields.map(x=>x.name);
   expect(fields).toEqual(expect.arrayContaining(["kelas_id","kurikulum_id","mata_pelajaran_id","jam_per_minggu"]));
 });
 it("timetable requires semester, teacher, day and start/end time",()=>{
   const f=MASTER_CONFIG.jadwal.fields;
   expect(f.find(x=>x.name==="mulai")?.kind).toBe("time");
   expect(f.find(x=>x.name==="selesai")?.required).toBe(true);
   expect(f.find(x=>x.name==="hari")?.options).toHaveLength(7);
   for(const key of ["semester_id","asatidz_id","kelas_id","mata_pelajaran_id"])expect(f.find(x=>x.name===key)?.required).toBe(true);
 });
 it("calendar may target all levels without hardcoding specific events",()=>{
   expect(MASTER_CONFIG.kalender.fields.find(x=>x.name==="jenjang_id")?.required).toBe(false);
 });
});
