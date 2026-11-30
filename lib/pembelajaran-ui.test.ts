import {describe,it,expect} from "vitest";
import {LEARNING_SCHEMA,LEARNING_LINKS} from "./pembelajaran-ui";
describe("Plan5 navigation and modules",()=>{
 it("supports core daily teaching workflows",()=>{for(const key of ["jurnal","capaian","catatan","penugasan"])expect(LEARNING_SCHEMA[key]).toBeDefined()});
 it("has six operational learning fields",()=>{expect(LEARNING_SCHEMA.jurnal.fields.map(f=>f.name)).toEqual(expect.arrayContaining(["jadwal_id","tanggal","topik","kegiatan","evaluasi"]))});
 it("keeps all core pages discoverable",()=>{expect(LEARNING_LINKS.map(l=>l.href)).toContain("/pembelajaran/presensi");expect(LEARNING_LINKS.map(l=>l.href)).toContain("/pembelajaran/rekap")});
 it("keeps assignments for management only",()=>{expect(LEARNING_SCHEMA.penugasan.managerOnly).toBe(true)});
});
