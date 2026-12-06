import {describe,it,expect,vi,afterEach} from "vitest";
import {readFileSync} from "node:fs";
import {isSameOrigin} from "./same-origin";
import {dateKey} from "./date-key";
import {dbErrorReply} from "./db-errors";
import {verificationProblem,reportProblem,reportChecklist} from "./ujian-calculation";
import {MASTER_PAGE_ROLES,AKADEMIK_PAGE_ROLES,JENJANG_PAGE_ROLES,canOpen} from "./page-access";
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({cookies:async()=>({toString:()=>""})}));
vi.mock("next/navigation",()=>({redirect:()=>{throw new Error("REDIRECT")}}));
const req=(url:string,headers:Record<string,string>,method="POST")=>new Request(url,{method,headers});
describe("satu aturan same-origin",()=>{
 afterEach(()=>{delete process.env.APP_ORIGIN});
 it("menerima origin kanonik, origin URL, dan Host+X-Forwarded-Proto",()=>{
  expect(isSameOrigin(req("http://127.0.0.1:3000/api/x",{origin:"https://diniyah.banihusen.web.id"}))).toBe(true);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{origin:"http://localhost:3911"}))).toBe(true);
  expect(isSameOrigin(req("http://0.0.0.0:3000/api/x",{origin:"https://contoh.test",host:"contoh.test","x-forwarded-proto":"https"}))).toBe(true);
 });
 it("menolak origin asing dan permintaan tanpa origin dari situs lain",()=>{
  expect(isSameOrigin(req("http://localhost:3911/api/x",{origin:"https://jahat.test"}))).toBe(false);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{origin:"null"}))).toBe(false);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{"sec-fetch-site":"cross-site"}))).toBe(false);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{}))).toBe(false);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{"sec-fetch-site":"same-origin"}))).toBe(true);
  expect(isSameOrigin(req("http://localhost:3911/api/x",{},"GET"))).toBe(true);
 });
});
describe("tanggal DATE dari PostgreSQL",()=>{
 it("Date lokal dan string YYYY-MM-DD menjadi kunci yang sama",()=>{
  expect(dateKey(new Date(2026,11,10))).toBe("2026-12-10");
  expect(dateKey("2026-12-10")).toBe("2026-12-10");
  expect(dateKey(null)).toBeNull();
  // the old bug: String(Date).slice(0,10) gave "Thu Dec 10" and every exam date was "outside the period"
  expect(String(new Date(2026,11,10)).slice(0,10)).not.toBe("2026-12-10");
 });
});
describe("pesan error database",()=>{
 it("duplikat nilai tidak lagi menyebut nomor peserta",()=>{
  expect(dbErrorReply({code:"23505",constraint:"penilaian_nilai_peserta_id_mata_pelajaran_id_komponen_id_key"})).toEqual({status:409,error:expect.stringContaining("Nilai santri ini")});
  expect(dbErrorReply({code:"23505",constraint:"jurnal_pembelajaran_jadwal_id_tanggal_key"})?.error).toContain("Jurnal");
  expect(dbErrorReply({code:"23505",constraint:"tak_dikenal"},"X")).toEqual({status:409,error:"X"});
  expect(dbErrorReply({code:"23502"})?.status).toBe(400);
  expect(dbErrorReply(new Error("lain"))).toBeNull();
 });
});
describe("alasan verifikasi dipisah",()=>{
 const p=[{id:"a",nama:"UAS",bobot:"100.00"}],people=[{id:"s1"},{id:"s2"}];
 it("bobot tidak 100%",()=>{expect(verificationProblem([{id:"a",nama:"UAS",bobot:"80"}],people,[])).toContain("80%, harus tepat 100%")});
 it("nilai belum lengkap menyebut komponen dan jumlah santri",()=>{expect(verificationProblem(p,people,[{peserta_id:"s1",komponen_id:"a",nilai:90}])).toBe("Nilai belum lengkap: UAS (1 santri belum dinilai).")});
 it("komponen 0% dijelaskan",()=>{expect(verificationProblem([...p,{id:"b",nama:"Tugas",bobot:0}],people,[{peserta_id:"s1",komponen_id:"a",nilai:1},{peserta_id:"s2",komponen_id:"a",nilai:1}])).toContain("berbobot 0%")});
 it("lengkap → null",()=>{expect(verificationProblem(p,people,[{peserta_id:"s1",komponen_id:"a",nilai:1},{peserta_id:"s2",komponen_id:"a",nilai:1}])).toBeNull()});
 it("rapor: menyebut mapel yang kurang",()=>{expect(reportProblem(p,[{nama:"Fiqih",nilai:{}}])).toContain("Fiqih (UAS)");expect(reportProblem(p,[])).toContain("Belum ada jadwal ujian")});
});
describe("halaman sejajar dengan izin baca API",()=>{
 it("setiap peran yang boleh membuka halaman master/akademik juga boleh membaca API-nya",async()=>{
  const {RESOURCES}=await import("./madrasah-api");
  for(const [key,roles] of [...Object.entries(MASTER_PAGE_ROLES),...Object.entries(AKADEMIK_PAGE_ROLES),["jenjang",JENJANG_PAGE_ROLES] as const]){
   for(const role of roles)expect(RESOURCES[key].read,key+" untuk "+role).toContain(role);
  }
 });
 it("menu dan tautan cepat tidak mengarah ke halaman yang menolak peran tersebut",()=>{
  const shell=readFileSync(new URL("../components/Shell.tsx",import.meta.url),"utf8");
  for(const m of shell.matchAll(/href:"([^"]+)",(?:glyph:"[^"]+",)?roles:\[([^\]]+)\]/g)){
   const roles=m[2].split(",").map(x=>x.replace(/"/g,""));
   for(const role of roles)expect(canOpen(role,m[1]),m[1]+" untuk "+role).toBe(true);
  }
  expect(canOpen("asatidz","/master/riwayat")).toBe(false);
  expect(canOpen("wali","/akademik/jadwal")).toBe(false);
  expect(canOpen("bendahara","/akademik/kurikulum")).toBe(false);
 });
 it("tidak ada tautan ke halaman yang tidak ada",()=>{
  for(const f of ["CurriculumDetail.tsx","InstitutionManagement.tsx","Shell.tsx","MadrasahDashboard.tsx"]){
   const src=readFileSync(new URL("../components/"+f,import.meta.url),"utf8");
   expect(src,f).not.toMatch(/\/master\/(jadwal|alokasi-mapel)/);
  }
 });
});
describe("hapus data yang masih dipakai",()=>{
 it("409 menyebut pemakainya",()=>{
  const r=dbErrorReply({code:"23503",detail:'Key (id)=(x) is still referenced from table "riwayat_pendidikan".'});
  expect(r?.status).toBe(409);expect(r?.error).toContain("riwayat pendidikan");
  expect(dbErrorReply({code:"23503",detail:'Key (kelas_id)=(x) is not present in table "kelas".'})?.status).toBe(400);
 });
});
describe("RESTRICT (23001)",()=>{it("juga 409 dengan nama pemakai",()=>{expect(dbErrorReply({code:"23001",table:"riwayat_pendidikan"})).toEqual({status:409,error:expect.stringContaining("riwayat pendidikan")})})});
describe("reportChecklist",()=>{
 const base={periode:{status:"Selesai"},peserta:{status:"Terdaftar"},komponen:[{id:"a",nama:"UTS",bobot:100}],mata_pelajaran:[{nama:"Fiqih",nilai:{a:80}}],lengkap:true,catatan:{keputusan:"Naik Kelas"},absensi:{tercatat:1,terjadwal:1,persen:100},minimal_kehadiran:75};
 it("semua terpenuhi",()=>{expect(reportChecklist(base).every(c=>c.terpenuhi)).toBe(true)});
 it("menyebut syarat yang belum",()=>{const r=reportChecklist({...base,periode:{status:"Dikunci"},lengkap:false,mata_pelajaran:[{nama:"Fiqih",nilai:{}}],catatan:{keputusan:"Belum Ditetapkan"},absensi:{tercatat:0,terjadwal:1,persen:0}});
  const bad=r.filter(c=>!c.terpenuhi).map(c=>c.syarat);expect(bad).toHaveLength(5);expect(r[0].keterangan).toContain("buka kunci");expect(r[2].keterangan).toContain("Fiqih (UTS)")});
});
