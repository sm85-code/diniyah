import {describe,it,expect} from "vitest";
import {publicRows,publicSummaryRows} from "./publikasi-core";
const a={peserta_id:"a",nama:"QA A",kelas:"2",jenjang:"ula",periode:"S1",mapel:"Hadits",akhir:0,nis:"secret",komponen:[{nama:"PG",nilai:0,catatan:"private",actor_id:"hidden"}],koreksi:{pg_benar:0,pg_salah:null,pg_kosong:2,esai:null,catatan:"private",actor_id:"hidden"}};
describe("dua tingkat publikasi",()=>{
 it("rekap anonim hanya allowlist nama dan nilai akhir",()=>{expect(publicSummaryRows([a])).toEqual([{nama:"QA A",kelas:"2",jenjang:"ula",periode:"S1",mapel:"Hadits",nilai:0}])});
 it("kode hanya detail pemilik dan bukan metadata internal",()=>{const rows=publicRows([a,{...a,peserta_id:"b",nama:"QA B"}],"a");expect(rows).toHaveLength(1);expect(rows[0].koreksi).toEqual({pg_benar:0,pg_salah:null,pg_kosong:2,esai:null,catatan:"private"});expect(rows[0].komponen).toEqual([{nama:"PG",nilai:0,catatan:"private"}]);expect(rows[0]).not.toHaveProperty("nis")});
 it("snapshot lama tidak menebak detail",()=>{expect(publicRows([{...a,koreksi:undefined}],"a")[0].koreksi).toBeNull();expect(publicRows([a],"other")).toEqual([])});
});
