import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createHash,randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";
import {Pool} from "pg";
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({cookies:async()=>({toString:()=>""})}));
vi.mock("next/navigation",()=>({redirect:()=>{throw new Error("REDIRECT")}}));
const url=process.env.DINIYAH_TEST_DATABASE_URL;
const suite=url?describe:describe.skip;
const DB="diniyah_bulk_test";
suite("tempel sekaligus: PostgreSQL",()=>{
 let admin:Pool,db:Pool,bulk:typeof import("../app/api/ujian/kode-akses/pulihkan/route"),single:typeof import("../app/api/ujian/kode-akses/route"),crypto:typeof import("./exam-access-crypto");
 const base="http://localhost:3000",sha=(x:string)=>createHash("sha256").update(x).digest("hex"),mk=()=>randomBytes(16).toString("hex");
 const cookie=(r:string)=>"diniyah_session=fx-"+r;
 const post=(path:string,role:string|undefined,body:any,origin:string|undefined=base)=>new Request(base+path,{method:"POST",headers:{...(role?{cookie:cookie(role)}:{}),...(origin?{origin}:{}),"content-type":"application/json"},body:JSON.stringify(body)});
 const paste=(role:string|undefined,text:string,origin?:string|undefined)=>bulk.POST(post("/api/ujian/kode-akses/pulihkan",role,{text},origin===undefined?base:origin));
 const code:Record<string,string>={},pid:Record<string,string>={};
 async function id(sql:string,args:any[]=[]){return (await db.query(sql+" RETURNING id",args)).rows[0].id as string}
 const state=async(k:string)=>(await db.query("SELECT kode_hash,kode_encrypted FROM ujian_akses_hasil WHERE peserta_id=$1",[pid[k]])).rows[0];
 const hashes=async()=>(await db.query("SELECT peserta_id,kode_hash FROM ujian_akses_hasil ORDER BY peserta_id")).rows;
 beforeAll(async()=>{
  const u=new URL(url!);
  if(u.pathname!=="/diniyah_publication_test"||!["localhost","127.0.0.1"].includes(u.hostname))throw Error("Refusing non-local fixture database");
  const mkUrl=(name:string)=>{const x=new URL(url!);x.pathname="/"+name;return x.toString()};
  admin=new Pool({connectionString:mkUrl("postgres"),max:1});
  await admin.query(`DROP DATABASE IF EXISTS ${DB}`);await admin.query(`CREATE DATABASE ${DB}`);
  execFileSync("node",["scripts/migrate.mjs"],{env:{...process.env,DATABASE_URL:mkUrl(DB)},stdio:"pipe"});
  process.env.DATABASE_URL=mkUrl(DB);process.env.DINIYAH_SETUP_KEY||="bulk-test-key";
  db=new Pool({connectionString:mkUrl(DB),max:2});
  for(const role of ["admin","operator","kepala_ula","kepala_wustho"]){
   const r=role.startsWith("kepala")?"kepala_madrasah":role;
   await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES($1,$1,'fixture-only',$1,$2,0)",[role,r]);
   await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$1,$2,$3,0)",[role,sha("fx-"+role),Math.floor(Date.now()/1000)+3600]);
  }
  for(const [role,j] of [["kepala_ula","ula"],["kepala_wustho","wustho"]]){
   const t=await id("INSERT INTO asatidz(nama) VALUES($1)",["Kepala "+j]);
   await db.query("INSERT INTO kepala_jenjang(jenjang_id,asatidz_id,user_id,aktif) VALUES($1,$2,$3,true)",[j,t,role]);
  }
  const year=await id("INSERT INTO tahun_ajaran(nama,mulai,selesai,aktif) VALUES('2099/2100','2099-07-01','2100-06-30',true)");
  const sem=await id("INSERT INTO semester(tahun_ajaran_id,nomor,mulai,selesai,aktif) VALUES($1,1,'2099-07-01','2099-12-31',true)",[year]);
  const layout:[string,string][]=[["A1","ula"],["A2","ula"],["A3","ula"],["A4","ula"],["W1","wustho"],["W2","wustho"]];
  const periods:Record<string,string>={},classes:Record<string,string>={};
  for(const j of ["ula","wustho"]){
   classes[j]=await id("INSERT INTO kelas(jenjang_id,nama) VALUES($1,'QA')",[j]);
   periods[j]=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('QA',$1,$2,$3,'2099-11-01','2099-11-10','Berlangsung')",[year,sem,j]);
  }
  crypto=await import("./exam-access-crypto");
  for(const [k,j] of layout){
   const s=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES($1,'L')",["QA "+k]);
   pid[k]=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,$4)",[periods[j],s,classes[j],k]);
   code[k]=mk();
   await db.query("INSERT INTO ujian_akses_hasil(peserta_id,kode_hash,kode_encrypted) VALUES($1,$2,$3)",[pid[k],crypto.codeHash(code[k]),k==="A1"?crypto.sealCode(code[k],pid[k]):null]);
  }
  bulk=await import("../app/api/ujian/kode-akses/pulihkan/route");single=await import("../app/api/ujian/kode-akses/route");
 },60000);
 afterAll(async()=>{if(bulk)await (await import("./db")).pool.end();if(db)await db.end();if(admin){await admin.query(`DROP DATABASE IF EXISTS ${DB}`).catch(()=>{});await admin.end()}});
 it("akses ditolak: anonim, operator, tanpa origin, teks kosong",async()=>{
  expect((await paste(undefined,code.A2)).status).toBe(401);
  expect((await paste("operator",code.A2)).status).toBe(403);
  expect((await bulk.POST(new Request(base+"/api/ujian/kode-akses/pulihkan",{method:"POST",headers:{cookie:cookie("admin"),"content-type":"application/json"},body:JSON.stringify({text:code.A2})}))).status).toBe(403);
  expect((await paste("admin","  ")).status).toBe(400);
  expect((await state("A2")).kode_encrypted).toBeNull();
 });
 it("cakupan jenjang: kepala Ula hanya memulihkan Ula, kode Wustho tidak cocok",async()=>{
  const before=await hashes();
  const r=await paste("kepala_ula",`${code.A2}\n${code.W1}`);const d=await r.json();
  expect(r.status).toBe(200);expect(d).toMatchObject({restored:1,already:0,notMatched:1});
  expect((await state("A2")).kode_encrypted).not.toBeNull();expect((await state("W1")).kode_encrypted).toBeNull();
  const r2=await paste("kepala_wustho",code.A3);expect(await r2.json()).toMatchObject({restored:0,notMatched:1});
  expect((await state("A3")).kode_encrypted).toBeNull();expect(await hashes()).toEqual(before);
 });
 it("tempelan campuran: pulih, sudah pulih, kode salah, duplikat; hash tetap; tanpa kode penuh di respons/log",async()=>{
  const wrong=mk(),before=await hashes(),logs:string[]=[];
  const spies=(["log","info","warn","error"] as const).map(m=>vi.spyOn(console,m).mockImplementation((...a:any[])=>{logs.push(a.map(String).join(" "))}));
  const text=`REGISTER\n| No | Nama | Kelas | Kode |\n|--|--|--|--|\n| 1 | QA A3 | QA | ${code.A3} |\n• QA W1 — ${code.W1.toUpperCase()}\n2) QA W2 (Wustho): ${code.W2}\nsudah: ${code.A1}, ${code.A2}\nulang: ${code.A3}\nsalah: ${wrong}`;
  const r=await paste("admin",text),raw=await r.text();spies.forEach(s=>s.mockRestore());
  const d=JSON.parse(raw);
  expect(r.status).toBe(200);expect(d).toMatchObject({restored:3,already:2,notMatched:1,duplicates:1});
  expect(d.unmatched).toEqual([wrong.slice(0,4)+"…"]);
  for(const c of [...Object.values(code),wrong]){expect(raw).not.toContain(c);expect(logs.join("\n")).not.toContain(c)}
  for(const k of ["A1","A2","A3","W1","W2"]){const s=await state(k);expect(crypto.openCode(s.kode_encrypted,pid[k],s.kode_hash)).toBe(code[k])}
  expect(await hashes()).toEqual(before);
  const log=(await db.query("SELECT rincian FROM aktivitas_log WHERE aksi='kode-pulihkan-massal' ORDER BY id DESC LIMIT 1")).rows[0].rincian;
  expect(JSON.stringify(log)).not.toMatch(/[0-9a-f]{32}/);
 });
 it("tempel ulang yang sama: semua sudah pulih, tidak menimpa",async()=>{
  const enc=(await db.query("SELECT peserta_id,kode_encrypted FROM ujian_akses_hasil ORDER BY peserta_id")).rows;
  const d=await (await paste("admin",Object.values(code).join("\n"))).json();
  expect(d).toMatchObject({restored:1,already:5,notMatched:0});// A4 belum pernah dipulihkan
  const after=(await db.query("SELECT peserta_id,kode_encrypted FROM ujian_akses_hasil WHERE peserta_id<>$1 ORDER BY peserta_id",[pid.A4])).rows;
  expect(after).toEqual(enc.filter(x=>x.peserta_id!==pid.A4));
 });
 it("pemulihan tunggal tetap bekerja: kode salah ditolak, kode benar diterima",async()=>{
  await db.query("UPDATE ujian_akses_hasil SET kode_encrypted=NULL WHERE peserta_id=$1",[pid.A4]);
  const call=(kode:string)=>single.POST(post("/api/ujian/kode-akses","admin",{id:pid.A4,action:"restore",kode}));
  expect((await call(mk())).status).toBe(409);expect((await state("A4")).kode_encrypted).toBeNull();
  const ok=await call(code.A4);expect(ok.status).toBe(200);
  const s=await state("A4");expect(crypto.openCode(s.kode_encrypted,pid.A4,s.kode_hash)).toBe(code.A4);
 });
});
