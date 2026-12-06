import {describe,it,expect} from "vitest";
import {emptyFilters,filterResults,groupBySubject,groupByStudent} from "./public-exam-filter";
import {publicRows} from "./publikasi-core";
const base={peserta_id:"owner",nama:"QA",periode:"Semester 1",jenjang:"ula",kelas:"2",mapel:"Hadits",akhir:0,komponen:[]};
const authorized=publicRows([base,{...base,mapel:"Al-Quran",akhir:80},{...base,periode:"Semester 2",akhir:null},{...base,peserta_id:"other",nama:"Other",mapel:"Rahasia",akhir:99}],"owner");
describe("mode per mapel hasil pribadi",()=>{
 it("kelompok unik dan urut tanpa peserta lain",()=>{const groups=groupBySubject(authorized);expect(groups.map(g=>g.mapel)).toEqual(["Al-Quran","Hadits"]);expect(groups.flatMap(g=>g.rows).every(r=>r.nama==="QA")).toBe(true)});
 it("mempertahankan periode, nol dan null",()=>{const g=groupBySubject(authorized).find(g=>g.mapel==="Hadits");expect(g?.rows.map(r=>[r.periode,r.nilai])).toEqual([["Semester 1",0],["Semester 2",null]])});
 it("menghormati filter aktif",()=>{const groups=groupBySubject(filterResults(authorized,{...emptyFilters(),periode:"Semester 2"}));expect(groups).toHaveLength(1);expect(groups[0].rows).toHaveLength(1);expect(groups[0].rows[0].nilai).toBeNull()});
 it("hasil kosong tidak menciptakan kelompok",()=>{expect(groupBySubject([])).toEqual([]);expect(groupBySubject(filterResults(authorized,{...emptyFilters(),mapel:"Rahasia"}))).toEqual([])});
});

it("memisahkan mapel sama lintas jenjang dan memberi judul kondisional",()=>{const a={nama:"A",periode:"Semester I",jenjang:"ula",kelas:"Ula 2",mapel:"Fiqih",nilai:0};const groups=groupBySubject([a,{...a,jenjang:"wustho",kelas:"Wustho 1",nilai:80},{...a,mapel:"Hadits"}]);expect(groups.map(g=>g.title)).toEqual(["Fiqih - Ula","Fiqih - Wustho","Hadits"]);expect(groups.map(g=>g.rows.length)).toEqual([1,1,1]);expect(groupBySubject([a])[0].title).toBe("Fiqih")});

it("rekap santri per jenjang dan periode, mempertahankan nol, nilai kosong dan konflik",()=>{
 const a={nama:"A",periode:"Semester I",jenjang:"ula",kelas:"Ula 2",mapel:"Fiqih",nilai:0};
 const groups=groupByStudent([a,{...a,mapel:"Hadits",nilai:80},{...a,nama:"B",mapel:"Hadits",nilai:70},{...a,jenjang:"wustho",kelas:"Wustho 1"},{...a,periode:"Semester II",nilai:90}]);
 expect(groups).toHaveLength(3);expect(groups[0].subjects).toEqual(["Fiqih","Hadits"]);expect(groups[0].rows).toHaveLength(2);
 expect(groups[0].rows[0].marks.get("Fiqih")).toBe(0);expect(groups[0].rows[1].marks.get("Fiqih")).toBeUndefined();
 expect(groupByStudent([a,{...a,nilai:99}])[0].rows[0].marks.get("Fiqih")).toBeNull();
 expect(groupByStudent([])).toEqual([]);
});

it("mengurutkan nama A–Z di kedua mode tanpa mengubah nilai atau urutan sumber",()=>{
 const a={nama:"SALSA",periode:"Semester I",jenjang:"ula",kelas:"Ula 2",mapel:"Al-Qur’an Hadits",nilai:27};
 const rows=[a,{...a,nama:"BARNESH SATRIA BAGASKARA",nilai:79},{...a,nama:"ANINDYA",nilai:56},{...a,nama:"WARDAH",nilai:94}];
 const expected=["ANINDYA","BARNESH SATRIA BAGASKARA","SALSA","WARDAH"];
 expect(groupBySubject(rows)[0].rows.map(r=>r.nama)).toEqual(expected);
 expect(groupBySubject(rows)[0].rows.map(r=>r.nilai)).toEqual([56,79,27,94]);
 expect(groupByStudent(rows)[0].rows.map(r=>r.nama)).toEqual(expected);
 expect(rows[0].nama).toBe("SALSA");
});
