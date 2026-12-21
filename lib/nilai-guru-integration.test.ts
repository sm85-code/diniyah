import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {Pool} from "pg";
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({cookies:async()=>({toString:()=>""})}));
vi.mock("next/navigation",()=>({redirect:()=>{throw new Error("REDIRECT")}}));
const url=process.env.DINIYAH_TEST_DATABASE_URL;
const suite=url?describe:describe.skip;
const DB="diniyah_scores_test";
// Teacher score entry through /api/ujian/nilai*, nilai-upsert and nilai-batch: scope, locks, logging.
suite("input nilai guru: cakupan, kunci, log (PostgreSQL)",()=>{
 let admin:Pool,db:Pool,api:typeof import("./ujian-api"),pub:typeof import("../app/api/publikasi-ujian/route"),hasil:typeof import("../app/api/hasil-ujian/route");
 const base="http://localhost:3000",sha=(x:string)=>createHash("sha256").update(x).digest("hex");
 const cookie=(r:string)=>"diniyah_session=fx-"+r;
 const call=(method:string,path:string,role?:string,body?:any)=>api.handleExamsApi(new Request(base+"/api/ujian/"+path,{method,headers:{...(role?{cookie:cookie(role)}:{}),...(method==="GET"?{}:{origin:base,"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})}));
 const F:Record<string,string>={};
 async function id(sql:string,args:any[]=[]){return (await db.query(sql+" RETURNING id",args)).rows[0].id as string}
 const mark=(over:any={})=>({periode_id:F.period,peserta_id:F.p1a,mata_pelajaran_id:F.m1,komponen_id:F.comp,nilai:80,catatan:"",...over});
 const stored=async(peserta:string,mapel=F.m1)=>(await db.query("SELECT id,nilai::int AS nilai,catatan FROM penilaian_nilai WHERE peserta_id=$1 AND mata_pelajaran_id=$2 AND komponen_id=$3",[peserta,mapel,F.comp])).rows[0];
 const logs=async(action:string)=>(await db.query("SELECT actor_id,rincian FROM aktivitas_log WHERE aksi=$1 AND entitas='nilai' ORDER BY id",[action])).rows;
 beforeAll(async()=>{
  const u=new URL(url!);
  if(u.pathname!=="/diniyah_publication_test"||!["localhost","127.0.0.1"].includes(u.hostname))throw Error("Refusing non-local fixture database");
  const mk=(name:string)=>{const x=new URL(url!);x.pathname="/"+name;return x.toString()};
  admin=new Pool({connectionString:mk("postgres"),max:1});
  await admin.query(`DROP DATABASE IF EXISTS ${DB}`);await admin.query(`CREATE DATABASE ${DB}`);
  execFileSync("node",["scripts/migrate.mjs"],{env:{...process.env,DATABASE_URL:mk(DB)},stdio:"pipe"});
  process.env.DATABASE_URL=mk(DB);
  db=new Pool({connectionString:mk(DB),max:2});
  // admin, guru (mapped, teaches class 1 + mapel 1), guru2 (teaches class 2 + mapel 2), lepas (asatidz account without Asatidz data), nonaktif (mapped to an inactive Asatidz)
  for(const r of ["admin","guru","guru2","lepas","nonaktif"]){
   await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES($1,$1,'fixture-only',$1,$2,0)",[r,r==="admin"?"admin":"asatidz"]);
   await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$1,$2,$3,0)",[r,sha("fx-"+r),Math.floor(Date.now()/1000)+3600]);
  }
  F.year=await id("INSERT INTO tahun_ajaran(nama,mulai,selesai,aktif) VALUES('2099/2100','2099-07-01','2100-06-30',true)");
  F.sem=await id("INSERT INTO semester(tahun_ajaran_id,nomor,mulai,selesai,aktif) VALUES($1,1,'2099-07-01','2099-12-31',true)",[F.year]);
  F.c1=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','NG A')");
  F.c2=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','NG B')");
  F.m1=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('NG-1','NG Mapel 1','ula')");
  F.m2=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('NG-2','NG Mapel 2','ula')");
  F.t1=await id("INSERT INTO asatidz(nama) VALUES('NG GURU SATU')");
  F.t2=await id("INSERT INTO asatidz(nama) VALUES('NG GURU DUA')");
  F.t3=await id("INSERT INTO asatidz(nama,aktif) VALUES('NG GURU NONAKTIF',false)");
  await db.query("INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES('guru',$1),('guru2',$2),('nonaktif',$3)",[F.t1,F.t2,F.t3]);
  const lesson=(c:string,m:string,t:string,day:number)=>db.query("INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai) VALUES($1,$2,$3,$4,$5,'08:00','09:00')",[c,m,t,F.sem,day]);
  await lesson(F.c1,F.m1,F.t1,1);await lesson(F.c2,F.m2,F.t2,2);await lesson(F.c1,F.m2,F.t2,3);await lesson(F.c2,F.m1,F.t3,4);
  const stu=async(name:string,cls:string)=>{const s=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES($1,'L')",[name]);await db.query("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES($1,$2,$3,'Aktif')",[s,cls,F.year]);return s};
  const s1=await stu("NG SANTRI A1",F.c1),s2=await stu("NG SANTRI A2",F.c1),s3=await stu("NG SANTRI B1",F.c2);
  F.period=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('NG Ujian',$1,$2,'ula','2099-11-01','2099-11-10','Berlangsung')",[F.year,F.sem]);
  const exam=(c:string,m:string,start:string,end:string)=>db.query("INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai) VALUES($1,$2,$3,'2099-11-01',$4,$5)",[F.period,c,m,start,end]);
  await exam(F.c1,F.m1,"08:00","09:00");await exam(F.c1,F.m2,"09:00","10:00");await exam(F.c2,F.m2,"08:00","09:00");await exam(F.c2,F.m1,"09:00","10:00");
  F.p1a=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'NG-001')",[F.period,s1,F.c1]);
  F.p1b=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'NG-002')",[F.period,s2,F.c1]);
  F.p2=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'NG-003')",[F.period,s3,F.c2]);
  F.comp=await id("INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES($1,'Ujian',100)",[F.period]);
  api=await import("./ujian-api");pub=await import("../app/api/publikasi-ujian/route");hasil=await import("../app/api/hasil-ujian/route");
 },60000);
 afterAll(async()=>{if(db)await db.end();if(api)await (await import("./db")).pool.end();if(admin)await admin.end()}); // the database is dropped and recreated at the start of the next run

 it("KKM per mapel: bawaan tetap 75, override 70, reset dan hak akses",async()=>{
  const body={periode_id:F.period,kkm:75,minimal_kehadiran:0,kkm_mapel:[{mata_pelajaran_id:F.m1,kkm:70}]};
  expect((await call("POST","konfigurasi","guru",body)).status).toBe(403);
  expect((await call("POST","konfigurasi","admin",{...body,kkm_mapel:[{mata_pelajaran_id:F.m1,kkm:101}]})).status).toBe(400);
  expect((await call("POST","konfigurasi","admin",{...body,kkm_mapel:[...body.kkm_mapel,...body.kkm_mapel]})).status).toBe(400);
  const wm=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('NG-W','NG Mapel W','wustho')");
  expect((await call("POST","konfigurasi","admin",{...body,kkm_mapel:[{mata_pelajaran_id:wm,kkm:70}]})).status).toBe(400);
  expect((await call("POST","konfigurasi","admin",body)).status).toBe(200);
  const cfg=await (await call("GET","konfigurasi/"+F.period,"admin")).json();
  expect(Number(cfg.item.kkm)).toBe(75);
  expect(Number(cfg.mapel.find((m:any)=>m.mata_pelajaran_id===F.m1).kkm)).toBe(70);
  expect(cfg.mapel.find((m:any)=>m.mata_pelajaran_id===F.m2).kkm).toBeNull();
  const report=await (await call("GET","rapor/"+F.period+"/"+F.p1a,"admin")).json();
  expect(report.rapor.mata_pelajaran.find((m:any)=>m.id===F.m1).kkm).toBe(70);
  expect(report.rapor.mata_pelajaran.find((m:any)=>m.id===F.m2).kkm).toBe(75);
  expect((await call("POST","konfigurasi","admin",{periode_id:F.period,kkm:75,minimal_kehadiran:0})).status).toBe(200);
  expect((await db.query("SELECT kkm FROM rapor_kkm_mapel WHERE periode_id=$1 AND mata_pelajaran_id=$2",[F.period,F.m1])).rows[0].kkm).toBe("70.00");
  expect((await call("POST","konfigurasi","admin",{...body,kkm_mapel:[{mata_pelajaran_id:F.m1,kkm:null}]})).status).toBe(200);
  const reset=await (await call("GET","rapor/"+F.period+"/"+F.p1a,"admin")).json();
  expect(reset.rapor.mata_pelajaran.every((m:any)=>m.kkm===75)).toBe(true);
 });
 it("tulis dalam cakupan kelas+mapel berhasil, tercatat, dan hanya bilangan bulat 0–100",async()=>{
  const r=await call("POST","nilai","guru",mark({nilai:85}));expect(r.status).toBe(201);
  expect((await stored(F.p1a)).nilai).toBe(85);
  expect((await logs("tambah")).at(-1)).toMatchObject({actor_id:"guru",rincian:{sebelum:null,sesudah:85,peserta_id:F.p1a}});
  for(const nilai of [85.5,101,-1,"abc"]){expect((await call("POST","nilai","guru",mark({peserta_id:F.p1b,nilai}))).status).toBe(400)}
  expect(await stored(F.p1b)).toBeUndefined();
  expect((await call("POST","nilai-upsert","guru",mark({peserta_id:F.p1b,nilai:70.5}))).status).toBe(400);
 });
 it("di luar cakupan: kelas lain, mapel lain, santri kelas lain, guru lain — 403 dan tidak ada tulisan",async()=>{
  const before=Number((await db.query("SELECT count(*) AS n FROM penilaian_nilai")).rows[0].n);
  for(const m of [mark({mata_pelajaran_id:F.m2}),mark({peserta_id:F.p2}),mark({peserta_id:F.p2,mata_pelajaran_id:F.m2})]){
   expect((await call("POST","nilai","guru",m)).status).toBe(403);
   expect((await call("POST","nilai-upsert","guru",m)).status).toBe(403);
   expect((await call("POST","nilai-batch","guru",{items:[m]})).status).toBe(403);
  }
  // guru2 teaches mapel 2 in both classes, but not mapel 1
  expect((await call("POST","nilai","guru2",mark({peserta_id:F.p2,mata_pelajaran_id:F.m1}))).status).toBe(403);
  expect((await call("POST","nilai","guru2",mark({peserta_id:F.p2,mata_pelajaran_id:F.m2}))).status).toBe(201);
  expect((await call("POST","nilai","guru2",mark({peserta_id:F.p1a,mata_pelajaran_id:F.m2}))).status).toBe(201);
  expect(Number((await db.query("SELECT count(*) AS n FROM penilaian_nilai")).rows[0].n)).toBe(before+2);
  // Asatidz whose lesson is inactive loses scope
  await db.query("UPDATE jadwal_pelajaran SET aktif=false WHERE asatidz_id=$1 AND kelas_id=$2",[F.t2,F.c2]);
  expect((await call("POST","nilai","guru2",mark({peserta_id:F.p2,mata_pelajaran_id:F.m2,komponen_id:F.comp,nilai:60}))).status).toBe(403);
  await db.query("UPDATE jadwal_pelajaran SET aktif=true WHERE asatidz_id=$1 AND kelas_id=$2",[F.t2,F.c2]);
 });
 it("PATCH: guru boleh mengubah nilai milik orang lain dalam cakupan, kunci relasi tidak boleh berubah",async()=>{
  const id0=(await stored(F.p1a)).id;
  expect((await call("POST","nilai-upsert","admin",mark({peserta_id:F.p1b,nilai:50}))).status).toBe(200);
  const adminRow=(await stored(F.p1b)).id;
  const ok=await call("PATCH","nilai/"+adminRow,"guru",mark({peserta_id:F.p1b,nilai:90,catatan:"remedial"}));expect(ok.status).toBe(200);
  expect(await stored(F.p1b)).toMatchObject({nilai:90,catatan:"remedial"});
  expect((await logs("ubah")).at(-1)).toMatchObject({actor_id:"guru",rincian:{sebelum:50,sesudah:90}});
  for(const change of [{peserta_id:F.p1b===F.p1a?F.p1b:F.p1a},{komponen_id:(await id("INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES($1,'Praktik',0)",[F.period]))},{mata_pelajaran_id:F.m2},{periode_id:F.period.replace(/.$/,x=>x==="0"?"1":"0")}]){
   const r=await call("PATCH","nilai/"+adminRow,"guru",mark({peserta_id:F.p1b,...change}));expect([403,404,400]).toContain(r.status);
  }
  expect((await call("PATCH","nilai/"+adminRow,"guru",mark({peserta_id:F.p1a}))).status).toBe(403);
  expect(await stored(F.p1b)).toMatchObject({nilai:90});
  // PATCH on a score outside the teacher's scope
  const other=await id("INSERT INTO penilaian_nilai(periode_id,peserta_id,mata_pelajaran_id,komponen_id,nilai,diinput_oleh) VALUES($1,$2,$3,$4,70,'admin')",[F.period,F.p2,F.m1,F.comp]);
  expect((await call("PATCH","nilai/"+other,"guru",mark({peserta_id:F.p2,nilai:99}))).status).toBe(403);
  expect(id0).toBeTruthy();
  await db.query("DELETE FROM penilaian_nilai WHERE id=$1",[other]);
 });
 it("upsert dan batch: dalam cakupan menimpa nilai lama; satu butir di luar cakupan menggagalkan seluruh batch",async()=>{
  const r=await call("POST","nilai-batch","guru",{items:[mark({nilai:61}),mark({peserta_id:F.p1b,nilai:62})]});expect(r.status).toBe(200);
  expect((await stored(F.p1a)).nilai).toBe(61);expect((await stored(F.p1b)).nilai).toBe(62);
  expect((await logs("input-nilai")).slice(-2).map(x=>x.rincian.sesudah)).toEqual([61,62]);
  const bad=await call("POST","nilai-batch","guru",{items:[mark({nilai:11}),mark({peserta_id:F.p2,nilai:12})]});expect(bad.status).toBe(403);
  expect((await stored(F.p1a)).nilai).toBe(61);expect(await stored(F.p2)).toBeUndefined();
  expect((await call("POST","nilai-upsert","guru",mark({nilai:77}))).status).toBe(200);expect((await stored(F.p1a)).nilai).toBe(77);
  expect((await call("POST","nilai-batch","guru",{items:[]})).status).toBe(400);
 });
 it("GET nilai hanya memperlihatkan nilai dalam cakupan guru",async()=>{
  await call("POST","nilai-upsert","admin",mark({peserta_id:F.p2,mata_pelajaran_id:F.m1,nilai:55}));
  const own=(await (await call("GET","nilai?periode_id="+F.period,"guru")).json()).items;
  expect(own.length).toBeGreaterThan(0);expect(own.every((x:any)=>x.mata_pelajaran_id===F.m1&&[F.p1a,F.p1b].includes(x.peserta_id))).toBe(true);
  const all=(await (await call("GET","nilai?periode_id="+F.period,"admin")).json()).items;
  expect(all.some((x:any)=>x.peserta_id===F.p2&&x.mata_pelajaran_id===F.m1)).toBe(true);
 });
 it("hapus: dalam cakupan boleh dan tercatat; luar cakupan 403",async()=>{
  const mine=(await stored(F.p1b)).id;
  const r=await call("DELETE","nilai/"+mine,"guru");expect(r.status).toBe(200);expect(await stored(F.p1b)).toBeUndefined();
  expect((await logs("hapus")).at(-1)).toMatchObject({actor_id:"guru",rincian:{sebelum:62,sesudah:null,peserta_id:F.p1b}});
  const foreign=(await stored(F.p2,F.m1)).id;
  expect((await call("DELETE","nilai/"+foreign,"guru")).status).toBe(403);expect(await stored(F.p2,F.m1)).toBeDefined();
 });
 it("kunci: rapor disahkan dan periode terkunci memblokir tulis, ubah, upsert, batch, dan hapus",async()=>{
  const row=(await stored(F.p1a)).id;
  await db.query("INSERT INTO rapor_pengesahan(periode_id,peserta_id,snapshot,nilai_akhir,disahkan_oleh) VALUES($1,$2,'{\"qa\":true}',77,'admin')",[F.period,F.p1a]);
  for(const [m,p,b] of [["PATCH","nilai/"+row,mark({nilai:1})],["POST","nilai-upsert",mark({nilai:1})],["POST","nilai-batch",{items:[mark({nilai:1})]}],["DELETE","nilai/"+row,undefined],["POST","nilai",mark({komponen_id:F.comp,nilai:1})]] as const){
   const r=await call(m,p,"guru",b);expect(r.status,m+" "+p).toBe(409);
  }
  expect((await stored(F.p1a)).nilai).toBe(77);
  // other students of the same class stay editable
  expect((await call("POST","nilai-upsert","guru",mark({peserta_id:F.p1b,nilai:40}))).status).toBe(200);
  await db.query("DELETE FROM rapor_pengesahan WHERE peserta_id=$1",[F.p1a]);
  await db.query("UPDATE ujian_periode SET status='Dikunci' WHERE id=$1",[F.period]);
  for(const [m,p,b] of [["PATCH","nilai/"+row,mark({nilai:1})],["POST","nilai-upsert",mark({nilai:1})],["POST","nilai-batch",{items:[mark({nilai:1})]}],["DELETE","nilai/"+row,undefined]] as const){
   expect((await call(m,p,"guru",b)).status,m+" "+p).toBe(409);
  }
  expect((await stored(F.p1a)).nilai).toBe(77);
  await db.query("UPDATE ujian_periode SET status='Berlangsung' WHERE id=$1",[F.period]);
 });
 it("akun Asatidz belum terhubung atau nonaktif: pesan jelas, tidak ada tulisan",async()=>{
  const before=Number((await db.query("SELECT count(*) AS n FROM penilaian_nilai")).rows[0].n);
  for(const p of ["nilai","nilai-upsert"]){
   const r=await call("POST",p,"lepas",mark());expect(r.status).toBe(403);expect((await r.json()).error).toBe("Akun Anda belum terhubung ke data Asatidz. Hubungi Admin.");
  }
  const b=await call("POST","nilai-batch","lepas",{items:[mark()]});expect(b.status).toBe(403);expect((await b.json()).error).toContain("belum terhubung");
  const r=await call("POST","nilai-upsert","nonaktif",mark({mata_pelajaran_id:F.m1,peserta_id:F.p2}));expect(r.status).toBe(403);expect((await r.json()).error).toBe("Data Asatidz Anda tidak aktif. Hubungi Admin.");
  expect(Number((await db.query("SELECT count(*) AS n FROM penilaian_nilai")).rows[0].n)).toBe(before);
 });
 it("daftar jadwal Publikasi: guru hanya melihat jadwalnya; akun belum terhubung/nonaktif/tanpa jadwal mendapat pesan",async()=>{
  const list=(role:string)=>pub.GET(new Request(base+"/api/publikasi-ujian",{headers:{cookie:cookie(role)}})).then(r=>r.json());
  const own=await list("guru");expect(own.items.map((x:any)=>x.mapel+"|"+x.kelas).sort()).toEqual(["NG Mapel 1|NG A"]);expect(own.pesan).toBeNull();
  expect((await list("admin")).pesan).toBeNull();
  const lepas=await list("lepas");expect(lepas.items).toEqual([]);expect(lepas.pesan).toBe("Akun Anda belum terhubung ke data Asatidz. Hubungi Admin.");
  const off=await list("nonaktif");expect(off.items).toEqual([]);expect(off.pesan).toBe("Data Asatidz Anda tidak aktif. Hubungi Admin.");
  await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES('kosong','kosong','fixture-only','kosong','asatidz',0)");
  await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES('kosong','kosong',$1,$2,0)",[sha("fx-kosong"),Math.floor(Date.now()/1000)+3600]);
  const t4=await id("INSERT INTO asatidz(nama) VALUES('NG GURU KOSONG')");await db.query("INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES('kosong',$1)",[t4]);
  expect((await list("kosong")).pesan).toContain("Belum ada jadwal ujian");
 });
 it("admin tetap bisa menulis di semua kelas, nilai pecahan ditolak untuk semua peran",async()=>{
  expect((await call("POST","nilai-upsert","admin",mark({peserta_id:F.p2,mata_pelajaran_id:F.m2,nilai:100}))).status).toBe(200);
  expect((await call("POST","nilai-upsert","admin",mark({peserta_id:F.p2,mata_pelajaran_id:F.m2,nilai:99.5}))).status).toBe(400);
  expect((await stored(F.p2,F.m2)).nilai).toBe(100);
 });
 it("nilai yang sudah dipublikasikan tidak berubah di halaman publik walau guru mengedit lewat Publikasi atau API ujian",async()=>{
  // own class/period so the earlier tests' rows cannot interfere
  const c3=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','NG C')");
  await db.query("INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai) VALUES($1,$2,$3,$4,5,'08:00','09:00')",[c3,F.m1,F.t1,F.sem]);
  const sid=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES('NG SANTRI C1','L')");
  await db.query("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES($1,$2,$3,'Aktif')",[sid,c3,F.year]);
  const per=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('NG Beku',$1,$2,'ula','2099-12-01','2099-12-10','Berlangsung')",[F.year,F.sem]);
  const jid=await id("INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai) VALUES($1,$2,$3,'2099-12-01','08:00','09:00')",[per,c3,F.m1]);
  const pes=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'NG-C01')",[per,sid,c3]);
  const comp=await id("INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES($1,'Ujian',100)",[per]);
  const post=(role:string,body:any)=>pub.POST(new Request(base+"/api/publikasi-ujian",{method:"POST",headers:{cookie:cookie(role),origin:base,"content-type":"application/json"},body:JSON.stringify({jadwal:jid,...body})}));
  const detail=async(role:string)=>(await pub.GET(new Request(base+"/api/publikasi-ujian?jadwal="+jid,{headers:{cookie:cookie(role)}}))).json();
  expect((await post("guru",{action:"nilai",items:[{peserta_id:pes,komponen_id:comp,nilai:80}]})).status).toBe(200);
  expect((await post("guru",{action:"koreksi",items:[{peserta_id:pes,pg_benar:8,pg_salah:2,pg_kosong:0,esai:null,catatan:"awal"}]})).status).toBe(200);
  const kode=(await (await (await import("../app/api/ujian/kode-akses/route")).POST(new Request(base+"/api/ujian/kode-akses",{method:"POST",headers:{cookie:cookie("admin"),origin:base,"content-type":"application/json"},body:JSON.stringify({action:"create",id:pes})}))).json()).kode;
  expect((await post("admin",{action:"verifikasi",revisi:0,alasan:"QA"})).status).toBe(200);
  expect((await post("admin",{action:"publikasi",revisi:1,alasan:"QA"})).status).toBe(200);
  const publicView=async()=>{const r=await hasil.POST(new Request(base+"/api/hasil-ujian",{method:"POST",headers:{"x-forwarded-for":"198.51.100.77"},body:JSON.stringify({kode})}));return {status:r.status,body:await r.json()}};
  const frozen=async()=>({pub:(await db.query("SELECT status,revisi,snapshot FROM ujian_publikasi WHERE jadwal_id=$1",[jid])).rows,hist:(await db.query("SELECT revisi,status,snapshot FROM ujian_riwayat_publikasi WHERE jadwal_id=$1 ORDER BY revisi",[jid])).rows});
  const before=await frozen(),viewBefore=await publicView();
  expect(viewBefore.status).toBe(200);expect(viewBefore.body.items[0].nilai).toBe(80);expect(viewBefore.body.items[0].koreksi).toMatchObject({pg_benar:8,pg_salah:2});
  // teacher edits through every write path
  expect((await post("guru",{action:"nilai",items:[{peserta_id:pes,komponen_id:comp,nilai:95,catatan:"revisi"}]})).status).toBe(200);
  expect((await post("guru",{action:"koreksi",items:[{peserta_id:pes,pg_benar:10,pg_salah:0,pg_kosong:0,esai:null,catatan:"revisi"}]})).status).toBe(200);
  expect((await call("POST","nilai-upsert","guru",{periode_id:per,peserta_id:pes,mata_pelajaran_id:F.m1,komponen_id:comp,nilai:96,catatan:""})).status).toBe(200);
  const row=(await db.query("SELECT id,nilai::int AS nilai FROM penilaian_nilai WHERE peserta_id=$1",[pes])).rows[0];expect(row.nilai).toBe(96);
  expect((await call("PATCH","nilai/"+row.id,"guru",{periode_id:per,peserta_id:pes,mata_pelajaran_id:F.m1,komponen_id:comp,nilai:97,catatan:""})).status).toBe(200);
  expect((await call("DELETE","nilai/"+row.id,"guru")).status).toBe(200);
  expect(await frozen()).toEqual(before);
  expect(await publicView()).toEqual(viewBefore);
  const d=await detail("admin");expect(d.perubahan_setelah_publikasi).toBe(true);expect(d.jadwal.status).toBe("Dipublikasikan");
  // an unverified republish cannot happen: the stale draft must be verified again before it replaces the public snapshot
  expect((await post("admin",{action:"publikasi",revisi:d.jadwal.revisi,alasan:"QA"})).status).toBe(409);
  expect(await publicView()).toEqual(viewBefore);
 });
 it("Publikasi: cakupan guru sama dan nilai pecahan ditolak",async()=>{
  const jadwal=(await db.query("SELECT id FROM ujian_jadwal WHERE periode_id=$1 AND kelas_id=$2 AND mata_pelajaran_id=$3",[F.period,F.c1,F.m1])).rows[0].id;
  const other=(await db.query("SELECT id FROM ujian_jadwal WHERE periode_id=$1 AND kelas_id=$2 AND mata_pelajaran_id=$3",[F.period,F.c2,F.m2])).rows[0].id;
  const post=(role:string,j:string,items:any[])=>pub.POST(new Request(base+"/api/publikasi-ujian",{method:"POST",headers:{cookie:cookie(role),origin:base,"content-type":"application/json"},body:JSON.stringify({jadwal:j,action:"nilai",items})}));
  expect((await post("guru",jadwal,[{peserta_id:F.p1b,komponen_id:F.comp,nilai:88}])).status).toBe(200);
  expect((await post("guru",jadwal,[{peserta_id:F.p1b,komponen_id:F.comp,nilai:88.4}])).status).toBe(400);
  expect((await post("guru",other,[{peserta_id:F.p2,komponen_id:F.comp,nilai:88}])).status).toBe(403);
  expect((await post("lepas",jadwal,[{peserta_id:F.p1b,komponen_id:F.comp,nilai:88}])).status).toBe(403);
  expect((await stored(F.p1b)).nilai).toBe(88);
 });
});
