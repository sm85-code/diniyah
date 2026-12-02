import {describe,it,expect} from "vitest";
import {CORE_JENJANG,validateJenjangChange} from "./jenjang-master";
import {MASTER_CONFIG} from "./master-ui";
const none={kelas:0,mata_pelajaran:0,kurikulum:0,kepala:0,ujian:0};
describe("Master 5 — Jenjang",()=>{
 it("protects canonical level identifiers",()=>{expect(CORE_JENJANG).toEqual(["ula","wustho"]);expect(()=>validateJenjangChange({id:"baru",urutan:3,aktif:true},none,2)).toThrow();});
 it("preserves existing Ula and Wustho",()=>{expect(()=>validateJenjangChange({id:"ula",urutan:1,aktif:true},{...none,kelas:3,kepala:1},1)).not.toThrow();expect(()=>validateJenjangChange({id:"wustho",urutan:2,aktif:true},{...none,kurikulum:1},1)).not.toThrow();});
 it("disallows invalid position",()=>{for(const n of [-1,0,1.5,101])expect(()=>validateJenjangChange({id:"ula",urutan:n,aktif:true},none,1)).toThrow();});
 it("disallows inactive when linked to head, class, subject, curriculum, or exam",()=>{for(const key of Object.keys(none) as (keyof typeof none)[]){expect(()=>validateJenjangChange({id:"ula",urutan:1,aktif:false},{...none,[key]:1},1)).toThrow(/relasi/);}});
 it("keeps at least one level active",()=>expect(()=>validateJenjangChange({id:"ula",urutan:1,aktif:false},none,0)).toThrow(/satu jenjang/));
 it("allows deactivation only when unlinked and another level active",()=>expect(()=>validateJenjangChange({id:"ula",urutan:1,aktif:false},none,1)).not.toThrow());
 it("retains table form with fixed identifiers",()=>{expect(MASTER_CONFIG.jenjang.canAdd).toBe(false);expect(MASTER_CONFIG.jenjang.fields.map(f=>f.name)).toEqual(["nama","urutan","aktif"]);});
});
