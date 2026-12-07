import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {Pool} from "pg";
vi.mock("server-only",()=>({}));
const nav=vi.hoisted(()=>({cookie:"",redirect:vi.fn((path:string)=>{throw new Error("REDIRECT:"+path)})}));
vi.mock("next/headers",()=>({cookies:async()=>({toString:()=>nav.cookie})}));
vi.mock("next/navigation",()=>({redirect:nav.redirect}));
vi.mock("@/components/ExamDashboard",()=>({ExamDashboard:()=>null}));
vi.mock("@/components/ExamBoard",()=>({ExamBoard:()=>null}));
const url=process.env.DINIYAH_TEST_DATABASE_URL;
const suite=url?describe:describe.skip;
suite("publikasi integrasi PostgreSQL",()=>{
 let db:Pool,api:typeof import("../app/api/publikasi-ujian/route"),pub:typeof import("../app/api/hasil-ujian/route"),legacy:typeof import("./ujian-api"),page:typeof import("../app/ujian/page"),resource:typeof import("../app/ujian/[resource]/page"),auth:typeof import("./school-auth");
 let year:string,sem:string,cls:string,other:string,subject:string,subject2:string,period:string,jadwal:string,crossClass:string,crossMapel:string,student:string,participant:string,component:string,teacher:string;
 let code:string;
 const base="http://localhost:3000",hash=(x:string)=>createHash("sha256").update(x).digest("hex");
 // The limiter uses fixed one-minute buckets (Math.floor(Date.now()/60000)). Freeze Date mid-minute so a test that straddles a minute boundary cannot split a bucket and flake; the limiter itself is unchanged.
 const freezeMinute=()=>{vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(Math.floor(Date.now()/60000)*60000+30000)};
 const cookie=(role:string)=>"diniyah_session=fixture-"+role;
 const req=(path:string,role?:string,body?:any)=>new Request(base+path,{method:body===undefined?"GET":"POST",headers:{...(role?{cookie:cookie(role)}:{}),...(body===undefined?{}:{origin:base,"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const action=(role:string,action:string,extra:any={},j=jadwal)=>api.POST(req("/api/publikasi-ujian",role,{jadwal:j,action,...extra}));
 const detail=(role:string,j=jadwal)=>api.GET(req("/api/publikasi-ujian?jadwal="+j,role));
 const lookup=(kode:string,headers:Record<string,string>={"x-forwarded-for":"192.0.2.1"})=>pub.POST(new Request(base+"/api/hasil-ujian",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify({kode})}));
 async function id(sql:string,args:any[]=[]){return (await db.query(sql+" RETURNING id",args)).rows[0].id as string}
 beforeAll(async()=>{
  if(!url||new URL(url).pathname!=="/diniyah_publication_test"||!["localhost","127.0.0.1"].includes(new URL(url).hostname))throw Error("Refusing non-local fixture database");
  process.env.DATABASE_URL=url;
  db=new Pool({connectionString:url});
  if((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n!==0)throw Error("Fixture database must be empty");
  for(const role of ["admin","asatidz","wali","operator"]){
   await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES($1,$1,'fixture-only',$1,$1,0)",[role]);
   await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$1,$2,$3,0)",[role,hash("fixture-"+role),Math.floor(Date.now()/1000)+3600]);
  }
  year=await id("INSERT INTO tahun_ajaran(nama,mulai,selesai,aktif) VALUES('2099/2100','2099-07-01','2100-06-30',true)");
  sem=await id("INSERT INTO semester(tahun_ajaran_id,nomor,mulai,selesai,aktif) VALUES($1,1,'2099-07-01','2099-12-31',true)",[year]);
  cls=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','QA A')");
  other=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','QA B')");
  subject=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-A','QA Mapel A','ula')");
  subject2=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-B','QA Mapel B','ula')");
  teacher=await id("INSERT INTO asatidz(nama) VALUES('QA Guru')");
  await db.query("INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES('asatidz',$1)",[teacher]);
  await db.query("INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai) VALUES($1,$2,$3,$4,1,'08:00','09:00')",[cls,subject,teacher,sem]);
  student=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES('QA Santri','L')");
  await db.query("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES($1,$2,$3,'Aktif')",[student,cls,year]);
  period=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('QA Ujian',$1,$2,'ula','2099-11-01','2099-11-10','Berlangsung')",[year,sem]);
  const schedule=(c:string,m:string,t:string,end:string)=>id("INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai) VALUES($1,$2,$3,'2099-11-01',$4,$5)",[period,c,m,t,end]);
  jadwal=await schedule(cls,subject,"08:00","09:00");crossClass=await schedule(other,subject,"08:00","09:00");crossMapel=await schedule(cls,subject2,"09:00","10:00");
  participant=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'QA-001')",[period,student,cls]);
  component=await id("INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES($1,'Ujian',100)",[period]);
  api=await import("../app/api/publikasi-ujian/route");pub=await import("../app/api/hasil-ujian/route");legacy=await import("./ujian-api");auth=await import("./school-auth");resource=await import("../app/ujian/[resource]/page");page=await import("../app/ujian/page");
 },30000);
 afterAll(async()=>{if(db)await db.end();if(api)await (await import("./db")).pool.end()});
 it("open Asatidz registration, optional invitations, approval and spam guards behind proxy",async()=>{
  const register=await import("../app/api/daftar/route");
  const admin=await import("../app/api/registrasi-admin/route");
  const roles=await import("../app/api/peran/route");
  const origin="https://diniyah.banihusen.web.id";
  const make=(path:string,body:any,role?:string,ip="192.0.2.200",o=origin)=>new Request("http://app-diniyah:3000"+path,{method:"POST",headers:{origin:o,"content-type":"application/json","x-forwarded-for":ip,...(role?{cookie:cookie(role)}:{})},body:JSON.stringify(body)});
  const input={nama:"QA OPEN REGISTRATION",jenis_kelamin:"L",tempat_lahir:"QA",tanggal_lahir:"1990-01-01",telepon:"080000000001",alamat:"QA",username:"qa.open",password:"fixture-password-only",confirmPassword:"fixture-password-only"};
  expect((await register.POST(make("/api/daftar",input,undefined,"192.0.2.200","https://foreign.example"))).status).toBe(403);
  expect((await register.POST(make("/api/daftar",{...input,website:"spam"}))).status).toBe(400);
  expect((await register.POST(make("/api/daftar",input))).status).toBe(201);
  const pending=(await db.query("SELECT p.id,p.status,p.invitation_id,u.active,u.role,u.id AS user_id FROM asatidz_pendaftaran p JOIN users u ON u.id=p.user_id WHERE u.username=$1",[input.username])).rows[0];
  expect(pending).toMatchObject({status:"pending",invitation_id:null,active:false,role:"asatidz"});
  expect((await register.POST(make("/api/daftar",input))).status).toBe(409);
  expect((await admin.POST(make("/api/registrasi-admin",{action:"approve",id:pending.id},"asatidz"))).status).toBe(403);
  const master=await id("INSERT INTO asatidz(nama) VALUES('QA OPEN MASTER')");
  expect((await admin.POST(make("/api/registrasi-admin",{action:"approve",id:pending.id,teacherId:master},"admin"))).status).toBe(200);
  expect((await db.query("SELECT p.status,u.active,a.asatidz_id FROM asatidz_pendaftaran p JOIN users u ON u.id=p.user_id JOIN asatidz_akun a ON a.user_id=u.id WHERE p.id=$1",[pending.id])).rows[0]).toMatchObject({status:"approved",active:true,asatidz_id:master});
  const invite=await admin.POST(make("/api/registrasi-admin",{action:"invite",label:"QA",days:1,maxUses:1},"admin"));
  expect(invite.status).toBe(200);
  const token=new URL((await invite.json()).link,origin).searchParams.get("token");
  const other={...input,nama:"QA INVITED",username:"qa.invited",token};
  expect((await register.POST(make("/api/daftar",other))).status).toBe(201);
  const invited=(await db.query("SELECT p.id,p.invitation_id FROM asatidz_pendaftaran p JOIN users u ON u.id=p.user_id WHERE u.username='qa.invited'")).rows[0];
  expect(invited.invitation_id).toBeTruthy();
  expect((await admin.POST(make("/api/registrasi-admin",{action:"reject",id:invited.id},"admin"))).status).toBe(200);
  expect((await db.query("SELECT p.status,u.active FROM asatidz_pendaftaran p JOIN users u ON u.id=p.user_id WHERE p.id=$1",[invited.id])).rows[0]).toMatchObject({status:"rejected",active:false});
  expect((await register.POST(make("/api/daftar",{...other,nama:"QA EXHAUSTED",username:"qa.exhausted"}))).status).toBe(403);
  expect((await roles.POST(make("/api/peran",{role:"admin"},"admin"))).status).toBe(200);
  for(let i=0;i<10;i++)expect((await register.POST(make("/api/daftar",{},undefined,"192.0.2.201"))).status).toBe(400);
  expect((await register.POST(make("/api/daftar",{},undefined,"192.0.2.201"))).status).toBe(429);
 });
 it("anonim ditolak API internal, wali ditolak, publik tanpa cookie",async()=>{
  expect((await api.GET(req("/api/publikasi-ujian"))).status).toBe(401);
  expect((await api.GET(req("/api/publikasi-ujian","wali"))).status).toBe(403);
  expect((await legacy.handleExamsApi(req("/api/ujian/periode"))).status).toBe(401);
  expect((await (await pub.GET(req("/api/hasil-ujian"))).json()).items).toEqual([]);expect((await lookup("a".repeat(32))).status).toBe(404);
 });
 it("akses modul Ujian asatidz 3dd9626, tanpa membuka API administratif",async()=>{
  nav.cookie="";await expect(page.default()).rejects.toThrow("REDIRECT:/masuk");
  nav.cookie=cookie("asatidz");await expect(page.default()).rejects.toThrow("REDIRECT:/ujian/publikasi");
  // One score-entry page for every role (/ujian/publikasi, "Input Nilai").
  const nilai=()=>resource.default({params:Promise.resolve({resource:"nilai"})});
  nav.cookie=cookie("asatidz");await expect(nilai()).rejects.toThrow("REDIRECT:/ujian/publikasi");
  nav.cookie=cookie("asatidz");await expect(resource.default({params:Promise.resolve({resource:"periode"})})).rejects.toThrow("REDIRECT:/");
  nav.cookie=cookie("admin");await expect(nilai()).rejects.toThrow("REDIRECT:/ujian/publikasi");
  nav.cookie=cookie("wali");await expect(page.default()).rejects.toThrow("REDIRECT:/");
  expect((await auth.getActor(cookie("asatidz")))?.role).toBe("asatidz");
  for(const resource of ["periode","jadwal","peserta","komponen"])expect((await legacy.handleExamsApi(req("/api/ujian/"+resource,"asatidz"))).status,resource).toBe(403);
 });
 it("RBAC jadwal mapel dan kelas, termasuk write langsung",async()=>{
  const list=await (await api.GET(req("/api/publikasi-ujian","asatidz"))).json();expect(list.items.map((x:any)=>x.id)).toEqual([jadwal]);
  expect((await detail("asatidz")).status).toBe(200);
  for(const j of [crossClass,crossMapel]){expect((await detail("asatidz",j)).status).toBe(403);expect((await action("asatidz","nilai",{items:[{peserta_id:participant,komponen_id:component,nilai:80}]},j)).status).toBe(403)}
  expect((await action("asatidz","verifikasi",{revisi:0,alasan:"QA"})).status).toBe(403);
 });
 it("multi-role session and cross-jenjang API isolation",async()=>{
  const wc=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('wustho','QA W')");
  const wm=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-W','QA Mapel W','wustho')");
  const wp=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('QA W',$1,$2,'wustho','2099-11-01','2099-11-10','Berlangsung')",[year,sem]);
  const wj=await id("INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai) VALUES($1,$2,$3,'2099-11-01','08:00','09:00')",[wp,wc,wm]);
  await db.query("INSERT INTO kepala_jenjang(jenjang_id,asatidz_id,user_id) VALUES('ula',$1,'asatidz')",[teacher]);
  await db.query("INSERT INTO user_role_grants(user_id,role) VALUES('asatidz','kepala_madrasah'),('asatidz','operator'),('asatidz','bendahara')");
  const roles=await import("../app/api/peran/route");
  const registration=await import("../app/api/registrasi-admin/route");
  const switchTo=(role:string)=>roles.POST(req("/api/peran","asatidz",{role}));
  try{
   expect((await switchTo("admin")).status).toBe(403);
   expect((await switchTo("kepala_madrasah")).status).toBe(200);
   expect(await auth.getActor(cookie("asatidz"))).toMatchObject({role:"kepala_madrasah",jenjangId:"ula"});
   expect((await detail("asatidz",crossClass)).status).toBe(200);
   expect((await detail("asatidz",wj)).status).toBe(403);
   expect((await action("asatidz","verifikasi",{revisi:0,alasan:"QA"},wj)).status).toBe(403);
   expect((await registration.GET(req("/api/registrasi-admin","asatidz"))).status).toBe(403);
   expect((await switchTo("bendahara")).status).toBe(200);
   expect((await detail("asatidz")).status).toBe(403);
   expect((await switchTo("operator")).status).toBe(200);
   expect((await detail("asatidz",wj)).status).toBe(200);
   expect((await action("asatidz","verifikasi",{revisi:0,alasan:"QA"},wj)).status).toBe(403);
   expect((await switchTo("asatidz")).status).toBe(200);
   expect((await detail("asatidz",crossClass)).status).toBe(403);
   expect((await detail("asatidz",wj)).status).toBe(403);
   expect((await switchTo("kepala_madrasah")).status).toBe(200);
   await db.query("UPDATE kepala_jenjang SET jenjang_id='wustho' WHERE user_id='asatidz'");
   expect((await detail("asatidz",jadwal)).status).toBe(403);
   expect((await detail("asatidz",wj)).status).toBe(200);
   await db.query("DELETE FROM user_role_grants WHERE user_id='asatidz' AND role='kepala_madrasah'");
   expect(await auth.getActor(cookie("asatidz"))).toMatchObject({role:"asatidz",jenjangId:null});
   expect((await detail("asatidz",wj)).status).toBe(403);
  }finally{
   await db.query("UPDATE sessions SET active_role=NULL WHERE user_id='asatidz'");
   await db.query("DELETE FROM user_role_grants WHERE user_id='asatidz'");
   await db.query("DELETE FROM kepala_jenjang WHERE user_id='asatidz'");
  }
 });
 it("data kosong tidak dianggap nol, detail koreksi nullable dan tidak memengaruhi nilai",async()=>{
  let d=await (await detail("admin")).json();expect(d.items[0].akhir).toBeNull();
  expect((await action("admin","verifikasi",{revisi:0,alasan:"QA"})).status).toBe(409);
  expect((await action("admin","verifikasi",{revisi:0,alasan:"QA"},crossClass)).status).toBe(409);
  const correction={peserta_id:participant,pg_benar:0,pg_salah:null,pg_kosong:2,esai:null,catatan:"QA internal"};
  expect((await action("asatidz","koreksi",{items:[correction]})).status).toBe(200);
  d=await (await detail("admin")).json();expect(d.details[0]).toMatchObject({pg_benar:0,pg_salah:null,pg_kosong:2,esai:null});expect(d.items[0].akhir).toBeNull();
  expect((await action("asatidz","koreksi",{items:[correction,correction]})).status).toBe(400);
  expect((await action("asatidz","nilai",{items:[{peserta_id:participant,komponen_id:component,nilai:null}]})).status).toBe(400);
 });
 it("publish, snapshot, tarik, revisi, history, privasi",async()=>{
  const mark=(nilai:number)=>action("asatidz","nilai",{items:[{peserta_id:participant,komponen_id:component,nilai}]});
  expect((await mark(80)).status).toBe(200);
  expect((await action("admin","kode",{revisi:0,peserta_id:participant})).status).toBe(400);
  const token=await (await import("../app/api/ujian/kode-akses/route")).POST(req("/api/ujian/kode-akses","admin",{action:"create",id:participant}));expect(token.status).toBe(200);code=(await token.json()).kode;
  expect((await lookup(code)).status).toBe(404);
  expect((await action("admin","verifikasi",{revisi:0,alasan:"QA verifikasi"})).status).toBe(200);
  expect((await lookup(code)).status).toBe(404);
  expect((await action("admin","publikasi",{revisi:1,alasan:"QA publish"})).status).toBe(200);
  let r=await lookup(code);expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toContain("no-store");let row=(await r.json()).items[0];expect(row.nilai).toBe(80);expect(row).not.toHaveProperty("peserta_id");expect(row).not.toHaveProperty("catatan");expect(row.koreksi).toMatchObject({pg_benar:0,pg_salah:null,pg_kosong:2,esai:null});expect(row.koreksi).not.toHaveProperty("catatan");
  const listing=await (await pub.GET(req("/api/hasil-ujian"))).json();expect(listing.items).toEqual([{nama:"QA Santri",kelas:"QA A",mapel:"QA Mapel A",periode:"QA Ujian",jenjang:"ula",nilai:80}]);
  expect((await (await detail("admin")).json()).perubahan_setelah_publikasi).toBe(false);
  expect((await mark(90)).status).toBe(200);
  expect((await action("asatidz","koreksi",{items:[{peserta_id:participant,pg_benar:9,pg_salah:1,pg_kosong:0,esai:90,catatan:"QA revised"}]})).status).toBe(200);
  const old=(await (await lookup(code)).json()).items[0];expect(old.nilai).toBe(80);expect(old.koreksi).not.toHaveProperty("catatan");expect((await (await pub.GET(req("/api/hasil-ujian"))).json()).items[0].nilai).toBe(80);
  expect((await (await detail("admin")).json()).perubahan_setelah_publikasi).toBe(true);expect((await (await detail("asatidz")).json()).perubahan_setelah_publikasi).toBe(true);
  expect((await action("admin","tarik",{revisi:1,alasan:"QA stale"})).status).toBe(409);
  expect((await action("admin","tarik",{revisi:2,alasan:"QA tarik"})).status).toBe(200);expect((await lookup(code)).status).toBe(404);expect((await (await pub.GET(req("/api/hasil-ujian"))).json()).items).toEqual([]);
  expect((await action("admin","verifikasi",{revisi:3,alasan:"QA revisi"})).status).toBe(200);
  expect((await action("admin","publikasi",{revisi:4,alasan:"QA publish revisi"})).status).toBe(200);
  const revised=(await (await lookup(code)).json()).items[0];expect(revised.nilai).toBe(90);expect(revised.koreksi.catatan).toBe("QA revised");expect((await (await pub.GET(req("/api/hasil-ujian"))).json()).items[0].nilai).toBe(90);
  const d=await (await detail("admin")).json();expect(d.history.map((x:any)=>x.revisi)).toEqual([5,4,3,2,1]);expect(d.preview[0].rows[0].nilai).toBe(90);expect(d.perubahan_setelah_publikasi).toBe(false);
  expect((await (await detail("asatidz")).json()).history).toEqual([]);
  expect((await db.query("SELECT snapshot FROM ujian_riwayat_publikasi WHERE jadwal_id=$1 AND revisi=2",[jadwal])).rows[0].snapshot[0].akhir).toBe(80);
  const revision=(await (await detail("admin")).json()).jadwal.revisi;
  const report={bagian:[{judul:"QA",soal:[{no:1,nilai:1,maks:2}]}]};
  await db.query("INSERT INTO ujian_laporan_koreksi(jadwal_id,peserta_id,revisi,detail) VALUES($1,$2,$3,$4)",[jadwal,participant,revision,JSON.stringify(report)]);
  expect((await mark(70)).status).toBe(200);
  expect((await action("asatidz","koreksi",{items:[{peserta_id:participant,pg_benar:0,pg_salah:2,pg_kosong:null,esai:0,catatan:"QA wali"}]})).status).toBe(200);
  expect((await (await detail("admin")).json()).koreksi_berubah).toBe(true);
  expect((await action("asatidz","publikasi_koreksi",{revisi:revision,alasan:"QA"})).status).toBe(403);
  expect((await action("operator","publikasi_koreksi",{revisi:revision,alasan:"QA"})).status).toBe(403);
  expect((await action("admin","publikasi_koreksi",{revisi:revision-1,alasan:"QA"})).status).toBe(409);
  expect((await action("admin","publikasi_koreksi",{revisi:revision,alasan:"QA"})).status).toBe(200);
  const corrected=(await (await lookup(code)).json()).items[0];
  expect(corrected.nilai).toBe(90);expect(corrected.koreksi).toEqual({pg_benar:0,pg_salah:2,pg_kosong:null,esai:0,catatan:"QA wali"});expect(corrected.report.bagian).toEqual(report.bagian);
  const summary=(await (await pub.GET(req("/api/hasil-ujian"))).json()).items[0];expect(summary.nilai).toBe(90);expect(summary).not.toHaveProperty("koreksi");expect(summary).not.toHaveProperty("report");
  const after=await (await detail("admin")).json();expect(after.koreksi_berubah).toBe(false);expect(after.perubahan_setelah_publikasi).toBe(true);
  expect((await action("admin","publikasi_koreksi",{revisi:revision+1,alasan:"QA"})).status).toBe(409);
  expect((await mark(90)).status).toBe(200);
  expect((await action("asatidz","koreksi",{items:[{peserta_id:participant,pg_benar:9,pg_salah:1,pg_kosong:0,esai:90,catatan:"QA revised"}]})).status).toBe(200);
  expect((await action("admin","publikasi_koreksi",{revisi:revision+1,alasan:"QA restore"})).status).toBe(200);
 });
 it("rate limit per IP Caddy, abaikan CF palsu, fallback dan format salah tanpa write",async()=>{
  freezeMinute();try{
  const count=async()=>Number((await db.query("SELECT coalesce(sum(hits),0) AS n FROM ujian_akses_limit")).rows[0].n);
  const before=await count();
  expect((await lookup("invalid",{"cf-connecting-ip":"192.0.2.9"})).status).toBe(404);
  expect((await pub.POST(new Request(base+"/api/hasil-ujian",{method:"POST",body:"{"}))).status).toBe(400);
  expect(await count()).toBe(before);
  const ip="198.51.100.10";
  for(let i=0;i<30;i++)expect((await lookup(code,{"x-forwarded-for":ip,"cf-connecting-ip":"203.0.113."+i})).status).toBe(200);
  await db.query("INSERT INTO ujian_akses_limit(bucket,hits,expires_at) VALUES('qa-expired',1,now()-interval '1 minute')");
  expect((await lookup(code,{"x-forwarded-for":ip,"cf-connecting-ip":"203.0.113.99"})).status).toBe(429);
  expect((await db.query("SELECT 1 FROM ujian_akses_limit WHERE bucket='qa-expired'")).rowCount).toBe(0);
  expect((await lookup(code,{"x-forwarded-for":"198.51.100.11"})).status).toBe(200);
  expect((await lookup(code,{"x-forwarded-for":ip+", 203.0.113.5"})).status).toBe(200);
  for(let i=0;i<29;i++)expect((await lookup(code,{"cf-connecting-ip":"203.0.113."+i})).status).toBe(200);
  expect((await lookup(code,{})).status).toBe(429);
  }finally{vi.useRealTimers()}
 });
 it("origin asing ditolak walaupun admin terautentikasi",async()=>{
  const r=await api.POST(new Request(base+"/api/publikasi-ujian",{method:"POST",headers:{cookie:cookie("admin"),origin:"https://foreign.example","content-type":"application/json"},body:JSON.stringify({jadwal,action:"tarik",revisi:5,alasan:"QA foreign"})}));
  expect(r.status).toBe(403);expect((await r.json()).error).toContain("tidak berasal dari aplikasi Diniyah");
 });
 it("rate limit GET terpisah, 60 per IP, header palsu diabaikan",async()=>{
  freezeMinute();try{
  const get=(ip:string,cf:string)=>pub.GET(new Request(base+"/api/hasil-ujian",{headers:{"x-forwarded-for":ip,"cf-connecting-ip":cf}}));
  for(let i=0;i<60;i++)expect((await get("192.0.2.60","203.0.113."+i)).status).toBe(200);
  expect((await get("192.0.2.60","203.0.113.99")).status).toBe(429);
  expect((await get("192.0.2.61","203.0.113.99")).status).toBe(200);
  }finally{vi.useRealTimers()}
 });
 it("tanda minus tersimpan sebagai NULL, dapat diverifikasi dan dipublikasikan tanpa menjadi nol",async()=>{
  const mark=(nilai:string|number)=>action("admin","nilai",{items:[{peserta_id:participant,komponen_id:component,nilai}]},crossMapel);
  expect((await mark("-")).status).toBe(200);
  const stored=await db.query("SELECT nilai FROM penilaian_nilai WHERE peserta_id=$1 AND mata_pelajaran_id=$2",[participant,subject2]);
  expect(stored.rows).toEqual([{nilai:null}]);
  expect((await (await detail("admin",crossMapel)).json()).items[0].akhir).toBeNull();
  expect((await action("admin","verifikasi",{revisi:0,alasan:"QA minus"},crossMapel)).status).toBe(200);
  expect((await action("admin","publikasi",{revisi:1,alasan:"QA minus"},crossMapel)).status).toBe(200);
  const listing=await (await pub.GET(req("/api/hasil-ujian"))).json();
  expect(listing.items.find((x:any)=>x.mapel==="QA Mapel B").nilai).toBeNull();
  expect((await mark(0)).status).toBe(200);
  expect((await (await detail("admin",crossMapel)).json()).items[0].akhir).toBe(0);
  expect((await mark("-")).status).toBe(200);
 });
 it("regresi leger dan penguncian rapor",async()=>{
  const ledger=await legacy.handleExamsApi(req("/api/ujian/leger/"+period,"admin"));expect(ledger.status).toBe(200);const d=await ledger.json();expect(d.peserta[0].mapel.find((x:any)=>x.id===subject).akhir).toBe(90);expect(d.peserta[0].rerata).toBeNull();
  await db.query("INSERT INTO rapor_pengesahan(periode_id,peserta_id,snapshot,nilai_akhir,disahkan_oleh) VALUES($1,$2,'{\"qa\":true}',90,'admin')",[period,participant]);
  expect((await action("asatidz","nilai",{items:[{peserta_id:participant,komponen_id:component,nilai:10}]})).status).toBe(409);
  expect((await action("asatidz","koreksi",{items:[{peserta_id:participant,pg_benar:1,pg_salah:0,pg_kosong:0,esai:0,catatan:""}]})).status).toBe(409);
  expect((await db.query("SELECT nilai_akhir,snapshot FROM rapor_pengesahan WHERE peserta_id=$1",[participant])).rows[0]).toMatchObject({nilai_akhir:"90.00",snapshot:{qa:true}});
 });
});
