import {describe,it,expect} from "vitest";
import {safePrivateReport,readReport} from "./private-exam-report";
describe("laporan pribadi",()=>{
 it("tidak mengirim catatan internal dan mempertahankan nol",()=>{
 const row={nama:"A",kelas:"Wustho 1",jenjang:"wustho",mapel:"Fiqih",periode:"S1",nilai:0,komponen:[{nama:"Nilai Ujian (sementara)",nilai:0,catatan:"ChatGPT"}],koreksi:{pg_benar:null,pg_salah:null,pg_kosong:null,esai:0,catatan:"internal"}};
 const result=safePrivateReport(row,{report:{paket:"05",bagian:[{judul:"A. Uraian singkat",soal:[{no:1,nilai:0,maks:4,catatan:"ChatGPT",actor_id:"secret"}]}],pembetulan:["Catatan internal","Pelajari wudhu"],kesimpulan:"ChatGPT Space"}});
 expect(result.komponen).toEqual([{nama:"Nilai Ujian",nilai:0}]);expect(result.koreksi).not.toHaveProperty("catatan");expect(result.report?.bagian[0].soal).toEqual([{no:1,nilai:0,maks:4}]);expect(result.report?.pembetulan).toEqual(["Pelajari wudhu"]);expect(result.report?.kesimpulan).toBeNull();expect(JSON.stringify(result)).not.toMatch(/ChatGPT|secret|internal/i);
 });
 it("meneruskan catatan koreksi layak publik, nol dan kosong",()=>{const row={nama:"A",kelas:"Wustho 1",jenjang:"wustho",mapel:"Akhlaq",periode:"S1",nilai:82,komponen:[],koreksi:{pg_benar:8,pg_salah:2,pg_kosong:null,esai:0,catatan:"Pelajari kembali materi"}};expect(safePrivateReport(row,{}).koreksi).toEqual(row.koreksi)});
 it("snapshot tanpa rincian dan skor tidak valid tidak direkayasa",()=>{expect(readReport(null)).toBeNull();expect(readReport({bagian:[{judul:"A",soal:[{no:1,nilai:5,maks:4}]}]})).toBeNull()});
});