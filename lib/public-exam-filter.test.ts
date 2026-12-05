import {describe,it,expect} from "vitest";
import {emptyFilters,filterOptions,filterResults} from "./public-exam-filter";
const a={nama:"QA",periode:"Semester 1",jenjang:"ula",kelas:"2",mapel:"Al-Quran",nilai:0};
const b={...a,mapel:"Hadits",nilai:80};
const c={...a,periode:"Semester 2",jenjang:"wustho",kelas:"3",nilai:null};
const rows=[a,b,c];
describe("filter hasil yang sudah diotorisasi",()=>{
 it("semua hasil dan reset",()=>{expect(filterResults(rows,emptyFilters())).toEqual(rows)});
 it("kombinasi empat filter",()=>{expect(filterResults(rows,{periode:"Semester 1",jenjang:"ula",kelas:"2",mapel:"Hadits"})).toEqual([b])});
 it("nol dan null tetap berbeda",()=>{expect(filterResults(rows,{...emptyFilters(),mapel:"Al-Quran"}).map(r=>r.nilai)).toEqual([0,null])});
 it("kombinasi kosong tidak membocorkan hasil lain",()=>{expect(filterResults(rows,{...emptyFilters(),kelas:"99"})).toEqual([])});
 it("opsi hanya dari hasil kode aktif dan unik",()=>{expect(filterOptions(rows,"mapel")).toEqual(["Al-Quran","Hadits"]);expect(filterOptions([],"mapel")).toEqual([]);expect(filterOptions([c],"jenjang")).toEqual(["wustho"])});
});
