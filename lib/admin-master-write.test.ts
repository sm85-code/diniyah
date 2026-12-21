import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {Pool} from "pg";
import {MASTER_CONFIG,masterPayloadValue} from "./master-ui";
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({cookies:async()=>({toString:()=>""})}));
vi.mock("next/navigation",()=>({redirect:()=>{throw new Error("REDIRECT")}}));
const url=process.env.DINIYAH_TEST_DATABASE_URL;
const suite=url?describe:describe.skip;
const DB="diniyah_adminwrite_test";
// Admin must be able to edit and add every master/academic resource exactly the way the browser form does:
// every field is sent, and optional text fields left empty arrive as null.
suite("admin: tulis semua data master/akademik seperti form di browser (PostgreSQL)",()=>{
 let adminPool:Pool,db:Pool,api:typeof import("./madrasah-api");
 const base="http://localhost:3000",sha=(x:string)=>createHash("sha256").update(x).digest("hex");
 const F:Record<string,string>={};
 const call=(method:string,path:string,role?:string,body?:unknown)=>api.handleSchoolApi(new Request(base+"/api/madrasah/"+path,{method,headers:{...(role?{cookie:"diniyah_session=fx-"+role}:{}),...(method==="GET"?{}:{origin:base,"content-type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)}));
 async function id(sql:string,args:unknown[]=[]){return (await db.query(sql+" RETURNING id",args)).rows[0].id as string}
 /** The payload MasterBoard.submit builds from the form: optional fields left empty are sent as null. */
 function formPayload(key:string,row:Record<string,unknown>){
  const out:Record<string,unknown>={};
  for(const field of MASTER_CONFIG[key].fields){
   const v=row[field.name];
   // what the form shows for an existing record; unfilled optional fields are blank
   const shown=field.kind==="bool"?Boolean(v):v===null||v===undefined||!field.required&&field.kind!=="integer"?"":field.kind==="date"?String(v).slice(0,10):field.kind==="time"?String(v).slice(0,5):String(v);
   out[field.name]=masterPayloadValue(key,field,shown);
  }
  return out;
 }
 beforeAll(async()=>{
  const u=new URL(url!);
  if(u.pathname!=="/diniyah_publication_test"||!["localhost","127.0.0.1"].includes(u.hostname))throw Error("Refusing non-local fixture database");
  const mk=(name:string)=>{const x=new URL(url!);x.pathname="/"+name;return x.toString()};
  adminPool=new Pool({connectionString:mk("postgres"),max:1});
  await adminPool.query(`DROP DATABASE IF EXISTS ${DB}`);await adminPool.query(`CREATE DATABASE ${DB}`);
  execFileSync("node",["scripts/migrate.mjs"],{env:{...process.env,DATABASE_URL:mk(DB)},stdio:"pipe"});
  process.env.DATABASE_URL=mk(DB);
  db=new Pool({connectionString:mk(DB),max:2});
  for(const r of ["admin","kepala","operator","bendahara","guru","wali"]){
   await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES($1,$1,'fixture-only',$1,$2,0)",[r,r==="kepala"?"kepala_madrasah":r==="guru"?"asatidz":r]);
   await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$1,$2,$3,0)",[r,sha("fx-"+r),Math.floor(Date.now()/1000)+3600]);
  }
  F.year=await id("INSERT INTO tahun_ajaran(nama,mulai,selesai,aktif) VALUES('2099/2100','2099-07-01','2100-06-30',true)");
  F.sem=await id("INSERT INTO semester(tahun_ajaran_id,nomor,mulai,selesai,aktif) VALUES($1,1,'2099-07-01','2099-12-31',true)",[F.year]);
  F.jabatan=await id("INSERT INTO madrasah_jabatan(nama,jenis_tugas) VALUES('AW Jabatan','Pokok')");
  F.kelas=await id("INSERT INTO kelas(jenjang_id,nama,urutan,tingkat) VALUES('ula','AW Kelas',1,1)");
  F.kelas2=await id("INSERT INTO kelas(jenjang_id,nama,urutan,tingkat) VALUES('ula','AW Kelas Dua',2,2)");
  F.santri=await id("INSERT INTO santri_master(nis,nama,jenis_kelamin) VALUES('AW-1','AW SANTRI','L')");
  F.wali=await id("INSERT INTO wali_santri(nama) VALUES('AW WALI')");
  F.asatidz=await id("INSERT INTO asatidz(nama) VALUES('AW GURU')");
  F.mapel=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id,urutan) VALUES('AW-1','AW Mapel','ula',1)");
  F.kurikulum=await id("INSERT INTO kurikulum(nama,jenjang_id,tahun_ajaran_id) VALUES('AW Kurikulum','ula',$1)",[F.year]);
  F.alokasi=await id("INSERT INTO kurikulum_mapel(kurikulum_id,mata_pelajaran_id,kelas_id,jam_per_minggu,urutan) VALUES($1,$2,$3,2,1)",[F.kurikulum,F.mapel,F.kelas]);
  F.jadwal=await id("INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai) VALUES($1,$2,$3,$4,1,'08:00','09:00')",[F.kelas,F.mapel,F.asatidz,F.sem]);
  F.kalender=await id("INSERT INTO kalender_akademik(tahun_ajaran_id,judul,kategori,mulai,selesai) VALUES($1,'AW Kegiatan','Kegiatan','2099-08-01','2099-08-02')",[F.year]);
  F.riwayat=await id("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES($1,$2,$3,'Aktif')",[F.santri,F.kelas,F.year]);
  api=await import("./madrasah-api");
 },60000);
 afterAll(async()=>{if(db)await db.end();if(api)await (await import("./db")).pool.end();if(adminPool)await adminPool.end()});

 const ROWS:[string,string][]=[["tahun-ajaran","year"],["semester","sem"],["jabatan-organisasi","jabatan"],["kelas","kelas"],["santri","santri"],["wali","wali"],["asatidz","asatidz"],["mata-pelajaran","mapel"],["kurikulum","kurikulum"],["alokasi-mapel","alokasi"],["jadwal","jadwal"],["kalender","kalender"],["riwayat","riwayat"]];
 for(const [key,fixture] of ROWS){
  it(`admin dapat mengubah ${key} dengan kolom opsional dikosongkan (seperti form)`,async()=>{
   const list=await call("GET",key+"?size=100","admin");expect(list.status).toBe(200);
   const row=((await list.json()).items as Record<string,unknown>[]).find(x=>x.id===F[fixture]);
   expect(row).toBeTruthy();
   const r=await call("PATCH",key+"/"+F[fixture],"admin",formPayload(key,row!));
   const body=await r.text();
   expect({status:r.status,body}).toEqual({status:200,body:expect.not.stringContaining("Kesalahan")});
  });
 }
 it("admin dapat mengubah jenjang",async()=>{
  const list=await call("GET","jenjang","admin");const row=((await list.json()).items as Record<string,unknown>[]).find(x=>x.id==="ula")!;
  expect((await call("PATCH","jenjang/ula","admin",formPayload("jenjang",row))).status).toBe(200);
 });
 const NEW:Record<string,()=>Record<string,unknown>>={
  "jabatan-organisasi":()=>({nama:"AW Jabatan Baru",jenis_tugas:"Tambahan",uraian:null,aktif:true}),
  kelas:()=>({jenjang_id:"ula",nama:"AW Kelas Baru",urutan:5,aktif:true,kode:null,tingkat:null,kapasitas:null,wali_kelas_id:null}),
  wali:()=>({nama:"AW WALI BARU",aktif:true}),
  asatidz:()=>({nama:"AW GURU BARU",aktif:true}),
  santri:()=>({nis:"AW-2",nama:"AW SANTRI BARU",jenis_kelamin:"P",aktif:true,tempat_lahir:null,tanggal_lahir:null,alamat:null,nisn:null,nik:null,anak_ke:null,jumlah_saudara:null,telepon:null,email:null}),
  "mata-pelajaran":()=>({kode:"AW-2",nama:"AW Mapel Baru",jenjang_id:"ula",urutan:2,aktif:true}),
  kurikulum:()=>({nama:"AW Kurikulum Baru",jenjang_id:"ula",tahun_ajaran_id:F.year,keterangan:null,aktif:true}),
  kalender:()=>({tahun_ajaran_id:F.year,semester_id:null,jenjang_id:null,judul:"AW Kegiatan Baru",kategori:"Libur",mulai:"2099-09-01",selesai:"2099-09-02",keterangan:null}),
  "alokasi-mapel":()=>({kurikulum_id:F.kurikulum,mata_pelajaran_id:F.mapel,kelas_id:F.kelas2,jam_per_minggu:3,urutan:2,capaian_pembelajaran:null}),
 };
 for(const [key,make] of Object.entries(NEW)){
  it(`admin dapat menambah ${key} dengan kolom opsional kosong (seperti form)`,async()=>{
   const r=await call("POST",key,"admin",make());
   const body=await r.text();
   expect({status:r.status,body:r.status===201?"":body}).toEqual({status:201,body:""});
  });
 }
 it("admin dapat menyimpan dan memverifikasi jenis kelamin santri tanpa mengubah aturan asatidz",async()=>{
  const r=await call("POST","santri","admin",{...NEW.santri(),nis:"AW-UNVERIFIED",jenis_kelamin:"Belum Terverifikasi"});
  expect(r.status).toBe(201);
  const row=(await db.query("SELECT id,jenis_kelamin FROM santri_master WHERE nis=$1",["AW-UNVERIFIED"])).rows[0];
  expect(row.jenis_kelamin).toBe("Belum Terverifikasi");
  expect((await call("PATCH","santri/"+row.id,"admin",{jenis_kelamin:"INVALID"})).status).toBe(400);
  expect((await call("PATCH","santri/"+row.id,"admin",{jenis_kelamin:"P"})).status).toBe(200);
  expect((await db.query("SELECT jenis_kelamin FROM santri_master WHERE id=$1",[row.id])).rows[0].jenis_kelamin).toBe("P");
  expect((await call("POST","asatidz","admin",{...NEW.asatidz(),jenis_kelamin:"Belum Terverifikasi"})).status).toBe(400);
  const provisional=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES($1,$2)",["AW SANTRI SEMENTARA","Belum Terverifikasi"]);
  const provisionalRow=(await db.query("SELECT * FROM santri_master WHERE id=$1",[provisional])).rows[0];
  const payload=formPayload("santri",provisionalRow);delete payload.nis;payload.jenis_kelamin="L";
  expect((await call("PATCH","santri/"+provisional,"admin",payload)).status).toBe(200);
  expect((await db.query("SELECT nis,jenis_kelamin FROM santri_master WHERE id=$1",[provisional])).rows[0]).toEqual({nis:null,jenis_kelamin:"L"});
 });
 it("admin dapat menghapus kalender dan jadwal; kelas, kurikulum, mapel, periode yang masih dipakai ditolak 409 dengan alasan",async()=>{
  expect((await call("DELETE","kalender/"+F.kalender,"admin")).status).toBe(200);
  expect((await call("DELETE","jadwal/"+F.jadwal,"admin")).status).toBe(200);
  // Owner rule 2026-12-06: deletable by writers; data still in use is refused with 409 and a reason.
  for(const [key,fixture] of [["kelas","kelas"],["kurikulum","kurikulum"],["mata-pelajaran","mapel"],["tahun-ajaran","year"]]){const r=await call("DELETE",key+"/"+F[fixture],"admin");const body=await r.json();expect([r.status,key,body.error]).toEqual([409,key,expect.stringMatching(/masih (dipakai|memiliki)/)]);}
 });
 it("peran lain tidak berubah: bendahara dan asatidz tetap tidak boleh menulis, kepala tidak boleh mengubah data global",async()=>{
  for(const role of ["bendahara","guru","wali"])expect((await call("PATCH","kelas/"+F.kelas,role,{nama:"X"})).status).toBe(403);
  expect((await call("PATCH","asatidz/"+F.asatidz,"operator",{telepon:"0812"})).status).toBe(200);
  expect((await call("PATCH","tahun-ajaran/"+F.year,"operator",{nama:"X"})).status).toBe(403);
  expect((await call("PATCH","kurikulum/"+F.kurikulum,"operator",{keterangan:"X"})).status).toBe(403);
 });
});
