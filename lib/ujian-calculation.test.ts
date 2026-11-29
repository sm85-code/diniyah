import {describe,it,expect} from "vitest";
import {EXAM_CONFIG,EXAM_MENU} from "./ujian-ui";
import {weightedMark,averageMarks,competitionRank} from "./ujian-calculation";
describe("Diniyah Plans #3–4 — exam system",()=>{
 it("has all 12 core exam resources",()=>{
  expect(Object.keys(EXAM_CONFIG)).toHaveLength(12);
  for(const item of EXAM_MENU)expect(EXAM_CONFIG[item.path]).toBeDefined();
 });
 it("requires academic period, class, subject and exam time for scheduling",()=>{
  const fields=EXAM_CONFIG.jadwal.fields.filter(f=>f.required).map(f=>f.name);
  expect(fields).toEqual(expect.arrayContaining(["periode_id","kelas_id","mata_pelajaran_id","tanggal","mulai","selesai"]));
 });
 it("zero is a valid grade, but a missing grade blocks a final result",()=>{
  const parts=[{id:"ujian",bobot:60},{id:"harian",bobot:40}];
  expect(weightedMark(parts,{ujian:0,harian:80})).toBe(32);
  expect(weightedMark(parts,{ujian:80})).toBe(null);
  expect(weightedMark(parts,{ujian:null,harian:80})).toBe(null);
 });
 it("requires component weight total exactly 100%",()=>{
  expect(weightedMark([{id:"a",bobot:50}],{a:100})).toBeNull();
  expect(weightedMark([{id:"a",bobot:110}],{a:100})).toBeNull();
  expect(weightedMark([{id:"a",bobot:100}],{a:87.345})).toBeCloseTo(87.35);
 });
 it("rejects out-of-range, infinite, and missing score values",()=>{
  const p=[{id:"a",bobot:100}];
  expect(weightedMark(p,{a:-1})).toBeNull();
  expect(weightedMark(p,{a:101})).toBeNull();
  expect(weightedMark(p,{a:Infinity})).toBeNull();
  expect(weightedMark([],{})).toBeNull();
 });
 it("requires a complete list of subject averages",()=>{
  expect(averageMarks([75,85,90])).toBeCloseTo(83.33);
  expect(averageMarks([75,null])).toBeNull();
  expect(averageMarks([])).toBeNull();
 });
 it("ties keep the same competition rank and incomplete students are unranked",()=>{
  expect(competitionRank(82,[91,91,82,75,null])).toBe(3);
  expect(competitionRank(null,[90,80])).toBeNull();
 });
});
