import {describe,it,expect,vi,beforeAll,afterAll} from "vitest";
import {randomBytes} from "node:crypto";
import {extractCodes,matchCodes,maskCode} from "./exam-access-bulk";
import {codeHash,sealCode} from "./exam-access-crypto";
const mk=()=>randomBytes(16).toString("hex");
beforeAll(()=>{vi.stubEnv("DINIYAH_SETUP_KEY","unit-test-key")});afterAll(()=>{vi.unstubAllEnvs()});
describe("tempel sekaligus: ekstraksi dan pencocokan",()=>{
 it("mengambil token 32-hex dari format campuran tanpa nama",()=>{
  const [a,b,c,d,e]=[mk(),mk(),mk(),mk(),mk()];
  const text=`REGISTER KODE AKSES — Wustho 1\n| No | Nama | Kelas | Kode |\n|---|---|---|---|\n| 1 | AHMAD FULAN | Wustho 1 | ${a} |\n2. SITI AISYAH (Ula 3): ${b.toUpperCase()}\n• Budi — kode ${c}\n- ${d},${e};\nuuid 123e4567-e89b-12d3-a456-426614174000 pendek ${mk().slice(0,31)} panjang ${mk()}f`;
  const {codes,duplicates}=extractCodes(text);
  expect(codes).toEqual([a,b,c,d,e]);expect(duplicates).toBe(0);
 });
 it("kode ganda dihitung sekali",()=>{
  const a=mk(),{codes,duplicates}=extractCodes(`${a}\n${a.toUpperCase()}\n x ${a}`);
  expect(codes).toEqual([a]);expect(duplicates).toBe(2);
 });
 it("mencocokkan hanya lewat hash tersimpan; kode salah tidak cocok; sudah dipulihkan terpisah",()=>{
  const [a,b,wrong]=[mk(),mk(),mk()];
  const rows=[{id:"p1",kode_hash:codeHash(a),kode_encrypted:null},{id:"p2",kode_hash:codeHash(b),kode_encrypted:sealCode(b,"p2")}];
  const m=matchCodes([a,b,wrong],rows);
  expect(m.toRestore.map(x=>x.row.id)).toEqual(["p1"]);expect(m.already).toEqual([b]);expect(m.unmatched).toEqual([wrong]);
 });
 it("penutup hanya menampilkan awalan pendek",()=>{
  const a=mk();expect(maskCode(a)).toBe(a.slice(0,4)+"…");expect(maskCode(a)).not.toContain(a);
 });
});
