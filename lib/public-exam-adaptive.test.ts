import {describe,it,expect} from "vitest";
import {emptyFilters,showSubjectColumn,type PublicExamRow} from "./public-exam-filter";
const a:PublicExamRow={nama:"Santri",periode:"Semester I",jenjang:"wustho",kelas:"Wustho 1",mapel:"Fiqih",nilai:78};
describe("kolom adaptif hasil publik",()=>{
 it("menyembunyikan mapel tunggal dan kelas terpilih",()=>expect(showSubjectColumn([a],{...emptyFilters(),kelas:a.kelas},"santri")).toBe(false));
 it("menampilkan mapel jika lebih dari satu",()=>expect(showSubjectColumn([a,{...a,mapel:"Hadits"}],emptyFilters(),"santri")).toBe(true));
 it("menyembunyikan mapel pada filter atau kelompok mapel",()=>{expect(showSubjectColumn([a],{...emptyFilters(),mapel:a.mapel},"santri")).toBe(false);expect(showSubjectColumn([a,{...a,mapel:"Hadits"}],emptyFilters(),"mapel")).toBe(false)});
 it("menangani hasil kosong",()=>expect(showSubjectColumn([],emptyFilters(),"santri")).toBe(false));
});
