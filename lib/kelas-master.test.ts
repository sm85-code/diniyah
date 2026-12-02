import {describe,it,expect} from "vitest";
import {normalizeKelasCode,validateKelasChange} from "./kelas-master";
const none={riwayat:0,jadwal:0,kurikulum:0,penugasan:0,ujian:0};
const base={jenjang_id:"ula",nama:"Ula 1",urutan:2,tingkat:1,kapasitas:null,aktif:true,kode:"ULA-1"};
describe("Master 6 Kelas",()=>{
 it("normalizes optional code and rejects invalid values",()=>{expect(normalizeKelasCode(" ula-1 ")).toBe("ULA-1");expect(normalizeKelasCode("")).toBe(null);expect(()=>normalizeKelasCode("kode kelas")).toThrow();});
 it("keeps existing class identity and allows non-destructive edits",()=>{expect(()=>validateKelasChange({...base,nama:"Ula I"},base,{...none,riwayat:3})).not.toThrow();});
 it("prevents changing established code",()=>expect(()=>validateKelasChange({...base,kode:"BARU"},base,none)).toThrow(/Kode kelas/));
 it("rejects level transfer for linked class",()=>expect(()=>validateKelasChange({...base,jenjang_id:"wustho"},base,{...none,riwayat:1})).toThrow(/Jenjang/));
 it("blocks deactivation when any related record exists",()=>{for(const key of Object.keys(none)){expect(()=>validateKelasChange({...base,aktif:false},base,{...none,[key]:1})).toThrow(/relasi/);}});
 it("enforces level, order, level number, and capacity",()=>{for(const changed of [{jenjang_id:"lain"},{urutan:0},{tingkat:0},{kapasitas:0}])expect(()=>validateKelasChange({...base,...changed},base,none)).toThrow();});
 it("allows unused class deactivation",()=>expect(()=>validateKelasChange({...base,aktif:false},base,none)).not.toThrow());
});
