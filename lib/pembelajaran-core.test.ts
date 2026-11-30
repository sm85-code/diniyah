import {describe,it,expect} from "vitest";
import {PRESENCE_STATUSES,PROGRESS_AREAS,GUIDANCE_TYPES,isLearningManager,isLearningStaff,isLearningEditor,isoDate,isoDay,within,countAttendance} from "./pembelajaran-core";
describe("Pembelajaran harian and role policy",()=>{
 it("validates real calendar dates",()=>{expect(isoDate("2026-02-29")).toBeNull();expect(isoDate("2028-02-29")).toBe("2028-02-29");expect(isoDate("2026-11-30")).toBe("2026-11-30");expect(isoDate("wrong")).toBeNull()});
 it("calculates school weekdays (1=Monday, 7=Sunday)",()=>{expect(isoDay("2026-11-30")).toBe(1);expect(isoDay("2026-12-06")).toBe(7)});
 it("keeps semester dates inclusive",()=>{expect(within("2026-12-31","2026-07-01","2026-12-31")).toBe(true);expect(within("2027-01-01","2026-07-01","2026-12-31")).toBe(false)});
 it("exposes no learning records to wali or bendahara",()=>{for(const role of ["wali","bendahara","bendahara_khataman"])expect(isLearningStaff(role)).toBe(false);expect(isLearningStaff("asatidz")).toBe(true);expect(isLearningManager("asatidz")).toBe(false);expect(isLearningEditor("operator")).toBe(true);expect(isLearningEditor("wali")).toBe(false)});
 it("records absent vs not yet entered correctly",()=>{expect(countAttendance([{status:"Hadir"},{status:"Sakit"},{status:"Izin"},{status:"Alpa"},{status:null}])).toEqual({Hadir:1,Sakit:1,Izin:1,Alpa:1,belum:1,total:5})});
 it("has correct learning categories",()=>{expect(PRESENCE_STATUSES).toHaveLength(4);expect(PROGRESS_AREAS).toContain("Hafalan");expect(PROGRESS_AREAS).toContain("Bacaan");expect(GUIDANCE_TYPES).toContain("Prestasi");expect(GUIDANCE_TYPES).toContain("Pelanggaran")});
});
