import "server-only";
import {pool} from "./db";
import {weightedMark,averageMarks,competitionRank,reportProblem,reportChecklist} from "./ujian-calculation";
import {getActor,scopedJenjang,type Actor,type SchoolRole} from "./school-auth";
import type {PoolClient} from "pg";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import {dbErrorReply} from "./db-errors";
import {dateKey} from "./date-key";
type DB={query:(sql:string,params?:any[])=>Promise<{rows:any[];rowCount:number|null}>};
class E extends Error {constructor(public status:number,message:string){super(message);}}
const bad=(status:number,message:string):never=>{throw new E(status,message)};
const uuid=(v:any):string=>{if(typeof v!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))bad(400,"ID tidak valid");return v};
const label=(v:any,max=160):string=>{if(typeof v!=="string"||!v.trim()||v.length>max)bad(400,"Isian wajib atau terlalu panjang");return v.trim()};
const optional=(v:any,max=500):string=>{if(v==null||v==="")return "";if(typeof v!=="string"||v.length>max)bad(400,"Teks terlalu panjang");return v.trim()};
const num=(v:any,min=0,max=100):number=>{if(v==null||v===""||typeof v==="boolean")bad(400,"Angka diperlukan");const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)bad(400,"Angka di luar batas "+min+"–"+max);return n};
const date=(v:any):string=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)bad(400,"Tanggal tidak valid");return v};
const time=(v:any):string=>{if(typeof v!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))bad(400,"Jam harus HH:MM");return v};
const oneOf=(v:any,list:string[]):string=>{if(typeof v!=="string"||!list.includes(v))bad(400,"Pilihan tidak valid");return v};
const nullable=(v:any)=>v==null||v===""?null:uuid(v);
const roles={read:["admin","kepala_madrasah","operator"],write:["admin","kepala_madrasah","operator"],lead:["admin","kepala_madrasah"]} as const;
type K="periode"|"ruang"|"jadwal"|"peserta"|"pengawas"|"absensi"|"berita-acara"|"soal"|"naskah"|"komponen"|"nilai"|"catatan";
type F={n:string;type:"uuid"|"nullable"|"text"|"optional"|"number"|"date"|"time"|"choice"|"json";max?:number;choices?:string[]};
const f=(n:string,type:F["type"],max?:number,choices?:string[]):F=>({n,type,max,choices});
const spec:Record<K,{table:string;fields:F[];order:string;write:readonly string[]}>={
 periode:{table:"ujian_periode",order:"mulai DESC,nama",write:roles.lead,fields:[f("nama","text",160),f("tahun_ajaran_id","uuid"),f("semester_id","uuid"),f("jenjang_id","choice",0,["ula","wustho"]),f("jenis","choice",0,["Semester","Harian","Tengah Semester","Praktik","Lainnya"]),f("mulai","date"),f("selesai","date"),f("keterangan","optional",2000)]},
 ruang:{table:"ujian_ruang",order:"nama",write:roles.write,fields:[f("periode_id","uuid"),f("nama","text",100),f("kapasitas","number",500),f("lokasi","optional",180)]},
 jadwal:{table:"ujian_jadwal",order:"tanggal,mulai",write:roles.write,fields:[f("periode_id","uuid"),f("kelas_id","uuid"),f("mata_pelajaran_id","uuid"),f("tanggal","date"),f("mulai","time"),f("selesai","time"),f("bentuk","choice",0,["Tertulis","Lisan","Praktik","Hafalan","Lainnya"]),f("keterangan","optional",500)]},
 peserta:{table:"ujian_peserta",order:"nomor",write:roles.write,fields:[f("periode_id","uuid"),f("santri_id","uuid"),f("kelas_id","uuid"),f("nomor","text",40),f("ruang_id","nullable")]},
 pengawas:{table:"ujian_pengawas",order:"asatidz_id",write:roles.write,fields:[f("jadwal_id","uuid"),f("asatidz_id","uuid"),f("ruang_id","nullable"),f("tugas","choice",0,["Pengawas","Koordinator","Penguji"])]},
 absensi:{table:"ujian_absensi",order:"dicatat DESC",write:roles.write,fields:[f("jadwal_id","uuid"),f("peserta_id","uuid"),f("status","choice",0,["Hadir","Sakit","Izin","Alpa"]),f("catatan","optional",300)]},
 "berita-acara":{table:"ujian_berita_acara",order:"dibuat DESC",write:roles.write,fields:[f("jadwal_id","uuid"),f("ruang_id","nullable"),f("jumlah_hadir","number",10000),f("jumlah_tidak_hadir","number",10000),f("catatan","optional",4000)]},
 soal:{table:"bank_soal",order:"dibuat DESC",write:roles.write,fields:[f("mata_pelajaran_id","uuid"),f("tingkat","optional",60),f("tipe","choice",0,["PG","Isian","Uraian","Praktik","Lisan"]),f("pertanyaan","text",10000),f("pilihan","json"),f("kunci_jawaban","optional",2000),f("bobot","number",10000)]},
 naskah:{table:"ujian_naskah",order:"dibuat DESC",write:roles.write,fields:[f("jadwal_id","uuid"),f("judul","text",200),f("petunjuk","optional",5000),f("waktu_menit","number",600)]},
 komponen:{table:"penilaian_komponen",order:"nama",write:roles.write,fields:[f("periode_id","uuid"),f("nama","text",100),f("bobot","number",100),f("jenis","choice",0,["Ujian","Harian","Praktik","Sikap","Lainnya"])]},
 nilai:{table:"penilaian_nilai",order:"diubah DESC",write:roles.write,fields:[f("periode_id","uuid"),f("peserta_id","uuid"),f("mata_pelajaran_id","uuid"),f("komponen_id","uuid"),f("nilai","number",100),f("catatan","optional",400)]},
 catatan:{table:"rapor_catatan",order:"diubah DESC",write:roles.write,fields:[f("periode_id","uuid"),f("peserta_id","uuid"),f("sikap","optional",400),f("prestasi","optional",400),f("saran","optional",400),f("keputusan","choice",0,["Belum Ditetapkan","Naik Kelas","Tinggal Kelas","Lulus","Belum Lulus"])]}
};
const J=(v:any,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
function allow(a:Actor,list:readonly string[]){if(!list.includes(a.role))bad(403,"Hak akses tidak mencukupi");}
async function auth(r:Request):Promise<Actor>{const a=await getActor(r.headers.get("cookie")??"");if(!a)throw new E(401,"Silakan masuk");return a}
function safe(r:Request){if(!isSameOrigin(r))bad(403,ORIGIN_REJECTED);}
const bodyText=new WeakMap<Request,Promise<string>>();
// A Request body can be read once; several routes call input() for the same request, so read it once and reuse the text.
async function input(r:Request):Promise<Record<string,any>>{let p=bodyText.get(r);if(!p){p=r.text();bodyText.set(r,p)}const t=await p;if(t.length>120000)throw new E(413,"Data terlalu besar");try{const x=JSON.parse(t);if(!x||Array.isArray(x)||typeof x!=="object")throw new E(400,"JSON harus objek");return x as Record<string,any>}catch(e){if(e instanceof E)throw e;throw new E(400,"JSON tidak valid")}}
async function tx<T>(fn:(db:PoolClient)=>Promise<T>){const c=await pool.connect();try{await c.query("BEGIN");const a=await fn(c);await c.query("COMMIT");return a}catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}}
async function row(db:DB,sql:string,args:any[],name="Data"){const x=(await db.query(sql,args)).rows[0];if(!x)bad(404,name+" tidak ditemukan");return x}
async function log(db:DB,a:Actor,action:string,kind:string,key:string,detail:any={}){await db.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5::jsonb)",[a.id,action,kind,key,JSON.stringify(detail)])}
// Scope teacher reads and writes to the mapped teacher's active teaching schedule.
function teacherSchedule(userParam:string,period:string,kelas?:string,mapel?:string):string {
 return "EXISTS(SELECT 1 FROM ujian_jadwal j JOIN ujian_periode p ON p.id=j.periode_id JOIN jadwal_pelajaran jp ON jp.semester_id=p.semester_id AND jp.kelas_id=j.kelas_id AND jp.mata_pelajaran_id=j.mata_pelajaran_id JOIN asatidz_akun aa ON aa.asatidz_id=jp.asatidz_id JOIN asatidz ag ON ag.id=aa.asatidz_id WHERE aa.user_id="+userParam+" AND jp.aktif AND ag.aktif AND j.periode_id="+period+(kelas?" AND j.kelas_id="+kelas:"")+(mapel?" AND j.mata_pelajaran_id="+mapel:"")+")";
}
const NOT_LINKED="Akun Anda belum terhubung ke data Asatidz. Hubungi Admin.";
const TEACHER_INACTIVE="Data Asatidz Anda tidak aktif. Hubungi Admin.";
async function teacherProfile(db:DB,a:Actor):Promise<{id:string;nama:string;aktif:boolean}|null>{
 return (await db.query("SELECT g.id,g.nama,g.aktif FROM asatidz_akun aa JOIN asatidz g ON g.id=aa.asatidz_id WHERE aa.user_id=$1",[a.id])).rows[0]??null;
}
async function checkTeacherScore(db:DB,a:Actor,v:any){
 if(a.role!=="asatidz")return;
 const ok=await db.query("SELECT 1 FROM ujian_peserta pe WHERE pe.id=$2 AND pe.periode_id=$3 AND pe.status='Terdaftar' AND "+teacherSchedule("$1","pe.periode_id","pe.kelas_id","$4"),[a.id,v.peserta_id,v.periode_id,v.mata_pelajaran_id]);
 if(!ok.rowCount){const g=await teacherProfile(db,a);bad(403,!g?NOT_LINKED:!g.aktif?TEACHER_INACTIVE:"Nilai di luar mapel yang Anda ajar menurut Jadwal Pelajaran.")}
}
function examPredicate(k:K,scope:string):string {
 const v="'"+scope+"'";
 if(k==="periode")return "t.jenjang_id="+v;
 if(k==="soal")return "EXISTS(SELECT 1 FROM mata_pelajaran mp WHERE mp.id=t.mata_pelajaran_id AND mp.jenjang_id="+v+")";
 if(["pengawas","absensi","berita-acara","naskah"].includes(k))
 return "EXISTS(SELECT 1 FROM ujian_jadwal j JOIN ujian_periode p ON p.id=j.periode_id WHERE j.id=t.jadwal_id AND p.jenjang_id="+v+")";
 return "EXISTS(SELECT 1 FROM ujian_periode p WHERE p.id=t.periode_id AND p.jenjang_id="+v+")";
}
async function checkExamScope(db:DB,a:Actor,k:K,v:any,oldId?:string):Promise<void>{
 const scope=scopedJenjang(a);if(!scope)return;
 if(oldId){
  const old=await db.query("SELECT 1 FROM "+spec[k].table+" t WHERE t.id=$1 AND ("+examPredicate(k,scope)+")",[oldId]);
  if(!old.rowCount)bad(403,"Data ujian di luar jenjang.");
 }
 if(!v)return;
 if(k==="periode"){if(v.jenjang_id!==scope)bad(403,"Periode di luar jenjang.");return;}
 let q:string,param:any;
 if(k==="soal"){q="SELECT 1 FROM mata_pelajaran WHERE id=$1 AND jenjang_id=$2";param=v.mata_pelajaran_id;}
 else if(v.periode_id){q="SELECT 1 FROM ujian_periode WHERE id=$1 AND jenjang_id=$2";param=v.periode_id;}
 else if(v.jadwal_id){q="SELECT 1 FROM ujian_jadwal j JOIN ujian_periode p ON p.id=j.periode_id WHERE j.id=$1 AND p.jenjang_id=$2";param=v.jadwal_id;}
 else {bad(403,"Relasi jenjang ujian tidak jelas.");}
 const ok=await db.query(q!,[param,scope]);if(!ok.rowCount)bad(403,"Data ujian di luar jenjang.");
}
async function checkExamId(db:DB,a:Actor,k:K,id:string):Promise<void>{
 const scope=scopedJenjang(a);if(!scope)return;
 const ok=await db.query("SELECT 1 FROM "+spec[k].table+" t WHERE t.id=$1 AND ("+examPredicate(k,scope)+")",[id]);
 if(!ok.rowCount)bad(403,"Data ujian di luar jenjang.");
}
async function checkSpecialExam(db:DB,a:Actor,parts:string[],method:string,r:Request):Promise<void>{
 const scope=scopedJenjang(a);if(!scope)return;
 const name=parts[0];
 if(method==="GET"){
  if(name==="dashboard")return;
  if(["kehadiran-sheet"].includes(name))return checkExamId(db,a,"jadwal",uuid(parts[1]));
  if(["leger","kartu","rekap","rapor","konfigurasi"].includes(name))return checkExamId(db,a,"periode",uuid(parts[1]));
  if(name==="naskah-soal")return checkExamId(db,a,"naskah",uuid(parts[1]));
  return;
 }
 if(method==="POST"&&name==="naskah-final")return checkExamId(db,a,"naskah",uuid(parts[1]));
 if(method!=="POST")return;
 if(!["daftar-massal","status","konfigurasi","sahkan","batalkan","nilai-upsert","nilai-batch","absensi-batch","naskah-soal","set-ruang"].includes(name))return;
 let b:any;try{b=await r.clone().json()}catch{bad(400,"JSON tidak valid")}
 if(name==="nilai-batch"&&Array.isArray(b.items)){
  for(const item of b.items){if(!item?.periode_id)bad(403,"Periode nilai tidak ditentukan.");await checkExamId(db,a,"periode",uuid(item.periode_id));}
  return;
 }
 if(b.periode_id)return checkExamId(db,a,"periode",uuid(b.periode_id));
 if(b.jadwal_id)return checkExamId(db,a,"jadwal",uuid(b.jadwal_id));
 if(b.naskah_id)return checkExamId(db,a,"naskah",uuid(b.naskah_id));
 bad(403,"Periode ujian tidak ditentukan.");
}
async function period(db:DB,key:string){return row(db,"SELECT * FROM ujian_periode WHERE id=$1",[key],"Periode")}
async function unlocked(db:DB,key:string){const p=await period(db,key);if(p.status==="Dikunci")bad(409,"Periode ujian terkunci. Admin atau Kepala Madrasah dapat membukanya lewat tombol Buka kunci di Dashboard Ujian.");return p}
function parse(k:K,b:Record<string,any>){const out:Record<string,any>={};for(const field of spec[k].fields){const v=b[field.n];switch(field.type){
case "uuid":out[field.n]=uuid(v);break;case "nullable":out[field.n]=nullable(v);break;
case "text":out[field.n]=label(v,field.max);break;case "optional":out[field.n]=optional(v,field.max);break;
case "number":out[field.n]=num(v,k==="soal"&&field.n==="bobot"?0.01:field.n==="kapasitas"||field.n==="waktu_menit"?1:0,field.max??100);
 // penilaian_nilai.nilai is numeric(3,0) (migration 0024): reject fractions instead of letting PostgreSQL round them silently.
 if(k==="nilai"&&field.n==="nilai"&&!Number.isInteger(out[field.n]))bad(400,"Nilai harus bilangan bulat 0–100");break;
case "date":out[field.n]=date(v);break;case "time":out[field.n]=time(v);break;
case "choice":out[field.n]=oneOf(v,field.choices??[]);break;
case "json":if(v!=null&&!Array.isArray(v))bad(400,"Pilihan harus array");out[field.n]=v===undefined?null:JSON.stringify(v);break;
}}return out}
async function validate(db:DB,a:Actor,k:K,v:any,old?:any){
 if(k==="periode"){const s=await row(db,"SELECT tahun_ajaran_id FROM semester WHERE id=$1",[v.semester_id],"Semester");if(s.tahun_ajaran_id!==v.tahun_ajaran_id)bad(400,"Tahun ajaran tidak sesuai semester");if(v.mulai>v.selesai)bad(400,"Rentang tanggal tidak benar");if(old){await unlocked(db,old.id);const linked=await db.query("SELECT 1 FROM ujian_jadwal WHERE periode_id=$1 UNION ALL SELECT 1 FROM ujian_peserta WHERE periode_id=$1 LIMIT 1",[old.id]);if(linked.rowCount&&["tahun_ajaran_id","semester_id","jenjang_id","mulai","selesai"].some(key=>String(old[key]).slice(0,10)!==String(v[key]).slice(0,10)))bad(409,"Periode sudah digunakan");}return}
 let p:any=null;
 if(v.periode_id)p=await unlocked(db,v.periode_id);
 if(v.periode_id&&["jadwal","peserta","komponen"].includes(k)){
  const report=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND status='Disahkan' LIMIT 1",[v.periode_id]);
  if(report.rowCount)bad(409,"Sudah ada rapor yang disahkan. Batalkan pengesahan terlebih dahulu.");
 }
 if(v.jadwal_id){const j=await row(db,"SELECT * FROM ujian_jadwal WHERE id=$1",[v.jadwal_id],"Jadwal");p=await unlocked(db,j.periode_id);
  if(["pengawas","berita-acara"].includes(k)&&v.ruang_id)await row(db,"SELECT id FROM ujian_ruang WHERE id=$1 AND periode_id=$2",[v.ruang_id,j.periode_id],"Ruang");
  if(k==="absensi"){const pe=await row(db,"SELECT * FROM ujian_peserta WHERE id=$1",[v.peserta_id],"Peserta");if(pe.periode_id!==j.periode_id||pe.kelas_id!==j.kelas_id||pe.status!=="Terdaftar")bad(400,"Peserta tidak sesuai jadwal");const signed=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[pe.periode_id,v.peserta_id]);if(signed.rowCount)bad(409,"Rapor sudah disahkan; absensi terkunci");}
  if(k==="naskah"){const final=await db.query("SELECT 1 FROM ujian_naskah WHERE jadwal_id=$1 AND status='Final'",[v.jadwal_id]);if(final.rowCount)bad(409,"Naskah final tidak dapat diubah");}
  if(k==="pengawas"){const collision=await db.query("SELECT 1 FROM ujian_pengawas x JOIN ujian_jadwal z ON z.id=x.jadwal_id WHERE x.asatidz_id=$1 AND z.tanggal=$2 AND z.mulai<$4 AND $3<z.selesai AND x.jadwal_id<>$5 LIMIT 1",[v.asatidz_id,j.tanggal,j.mulai,j.selesai,v.jadwal_id]);if(collision.rowCount)bad(409,"Pengawas sudah bertugas pada jadwal lain di jam tersebut");}
 }
 if(k==="jadwal"){const r=await row(db,"SELECT c.jenjang_id AS k,m.jenjang_id AS m FROM kelas c CROSS JOIN mata_pelajaran m WHERE c.id=$1 AND m.id=$2",[v.kelas_id,v.mata_pelajaran_id],"Kelas/mapel");if(r.k!==p.jenjang_id||r.m!==p.jenjang_id)bad(400,"Jenjang jadwal tidak cocok");if(v.mulai>=v.selesai)bad(400,"Jam tidak valid");const mulai=dateKey(p.mulai),selesai=dateKey(p.selesai);if((mulai&&v.tanggal<mulai)||(selesai&&v.tanggal>selesai))bad(400,"Tanggal ujian harus di dalam rentang periode ("+mulai+" s.d. "+selesai+").");}
 if(k==="peserta"){const ok=await db.query("SELECT 1 FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id JOIN santri_master s ON s.id=r.santri_id WHERE r.santri_id=$1 AND r.kelas_id=$2 AND r.tahun_ajaran_id=$3 AND r.status='Aktif' AND c.jenjang_id=$4 AND s.aktif",[v.santri_id,v.kelas_id,p.tahun_ajaran_id,p.jenjang_id]);if(!ok.rowCount)bad(400,"Santri bukan siswa aktif kelas/jenjang ini");if(v.ruang_id){const rm=await row(db,"SELECT kapasitas FROM ujian_ruang WHERE id=$1 AND periode_id=$2",[v.ruang_id,v.periode_id],"Ruang");const count=(await db.query("SELECT count(*)::integer AS n FROM ujian_peserta WHERE ruang_id=$1 AND status='Terdaftar' AND santri_id<>$2",[v.ruang_id,v.santri_id])).rows[0].n;if(count>=rm.kapasitas)bad(409,"Ruang penuh");}}
 if(k==="soal"&&old?.id){const used=await db.query("SELECT 1 FROM ujian_naskah_soal x JOIN ujian_naskah n ON n.id=x.naskah_id WHERE x.soal_id=$1 AND n.status=\'Final\' LIMIT 1",[old.id]);if(used.rowCount)bad(409,"Soal digunakan naskah final");}
 if(k==="nilai"||k==="catatan"){
  const pe=await row(db,"SELECT p.kelas_id,c.jenjang_id FROM ujian_peserta p JOIN kelas c ON c.id=p.kelas_id WHERE p.id=$1 AND p.periode_id=$2 AND p.status='Terdaftar'",[v.peserta_id,v.periode_id],"Peserta");
  const signed=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[v.periode_id,v.peserta_id]);if(signed.rowCount)bad(409,"Rapor sah: batalkan pengesahan sebelum mengubah nilai");
  if(k==="nilai"){const m=await row(db,"SELECT jenjang_id FROM mata_pelajaran WHERE id=$1",[v.mata_pelajaran_id],"Mapel");if(m.jenjang_id!==pe.jenjang_id)bad(400,"Jenjang mapel salah");const c=await row(db,"SELECT periode_id FROM penilaian_komponen WHERE id=$1",[v.komponen_id],"Komponen");if(c.periode_id!==v.periode_id)bad(400,"Komponen tidak satu periode");const j=await db.query("SELECT 1 FROM ujian_jadwal WHERE periode_id=$1 AND kelas_id=$2 AND mata_pelajaran_id=$3",[v.periode_id,pe.kelas_id,v.mata_pelajaran_id]);if(!j.rowCount)bad(400,"Mapel belum terjadwal untuk kelas peserta");}
 }
}
async function getList(db:DB,a:Actor,k:K,u:URL,key?:string){allow(a,k==="nilai"?[...roles.read,"asatidz"]:roles.read);const q=spec[k];const page=Math.min(10000,Math.max(1,Number(u.searchParams.get("page"))||1)),size=Math.min(100,Math.max(1,Number(u.searchParams.get("size"))||50));const where:string[]=[],args:any[]=[];if(key){args.push(uuid(key));where.push("id=$"+args.length)}const per=u.searchParams.get("periode_id");if(per&&k!=="periode"&&k!=="soal"){args.push(uuid(per));where.push(["ruang","jadwal","peserta","komponen","nilai","catatan"].includes(k)?"periode_id=$"+args.length:"jadwal_id IN (SELECT id FROM ujian_jadwal WHERE periode_id=$"+args.length+")")}
 if(["catatan","nilai"].includes(k)&&u.searchParams.get("peserta_id")){args.push(uuid(u.searchParams.get("peserta_id")));where.push("peserta_id=$"+args.length)}
 const scope=scopedJenjang(a);
 if(scope)where.push("("+examPredicate(k,scope)+")");
 if(a.role==="asatidz"){
  args.push(a.id);const uid="$"+args.length;
  if(k==="nilai")where.push("EXISTS(SELECT 1 FROM ujian_peserta pe WHERE pe.id=t.peserta_id AND pe.periode_id=t.periode_id AND pe.status='Terdaftar' AND "+teacherSchedule(uid,"pe.periode_id","pe.kelas_id","t.mata_pelajaran_id")+")");
 }
 const clause=where.length?" WHERE "+where.join(" AND "):"";const total=(await db.query("SELECT count(*)::integer AS n FROM "+q.table+" t"+clause,args)).rows[0].n;
 const rows=(await db.query("SELECT * FROM "+q.table+" t"+clause+" ORDER BY "+q.order+" LIMIT "+size+" OFFSET "+((page-1)*size),args)).rows;
 if(k==="soal"&&a.role==="asatidz")for(const r of rows)delete r.kunci_jawaban;
 if(key){if(!rows.length)bad(404,"Data tidak ditemukan");return J({item:rows[0]})}return J({items:rows,total,page,size});
}
async function save(db:DB,a:Actor,k:K,b:any,key?:string){allow(a,k==="nilai"?[...spec[k].write,"asatidz"]:spec[k].write);const q=spec[k];const v=parse(k,b);const old=key?await row(db,"SELECT * FROM "+q.table+" WHERE id=$1",[uuid(key)]):null;
 await checkExamScope(db,a,k,v,key);
 if(k==="nilai"&&a.role==="asatidz"){
  await checkTeacherScore(db,a,v);
  if(old){await checkTeacherScore(db,a,old);await unlocked(db,old.periode_id);
   if(["periode_id","peserta_id","mata_pelajaran_id","komponen_id"].some(f=>old[f]!==v[f]))bad(403,"Guru hanya dapat memperbaiki nilai dan catatan.");
  }
 }
 if(old&&(k==="nilai"||k==="catatan")){
  const signed=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[old.periode_id,old.peserta_id]);
  if(signed.rowCount)bad(409,"Data lama telah masuk rapor yang disahkan; batalkan terlebih dahulu");
 }
 await validate(db,a,k,v,old);
 const cols=Object.keys(v),vals=Object.values(v);
 if(k==="nilai"){cols.push("diinput_oleh");vals.push(a.id)}if(["soal","berita-acara"].includes(k)){cols.push(k==="soal"?"dibuat_oleh":"dibuat_oleh");vals.push(a.id)}
 if(k==="nilai"||k==="catatan"){cols.push("diubah");vals.push(new Date())}
 const out=key?await db.query("UPDATE "+q.table+" SET "+cols.map((c,i)=>c+"=$"+(i+1)).join(",")+" WHERE id=$"+(cols.length+1)+" RETURNING id",[...vals,key]):await db.query("INSERT INTO "+q.table+"("+cols.join(",")+") VALUES("+cols.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id",vals);
 const pk=out.rows[0].id;await log(db,a,key?"ubah":"tambah",k,pk,{fields:cols.filter(s=>s!=="kunci_jawaban"&&s!=="pilihan"),...(k==="nilai"?scoreDetail(v,old?.nilai!=null?Number(old.nilai):null):{})});return J({ok:true,id:pk},key?200:201)}
function scoreDetail(v:any,before:number|null){return {periode_id:v.periode_id,peserta_id:v.peserta_id,mata_pelajaran_id:v.mata_pelajaran_id,komponen_id:v.komponen_id,sebelum:before,sesudah:v.nilai}}
async function remove(db:DB,a:Actor,k:K,key:string){allow(a,k==="nilai"?[...spec[k].write,"asatidz"]:spec[k].write);const r=await row(db,"SELECT * FROM "+spec[k].table+" WHERE id=$1",[uuid(key)]);
 if(k==="nilai")await checkTeacherScore(db,a,r);
 await checkExamId(db,a,k,key);
 if(k==="periode")await unlocked(db,key);
 else if(r.periode_id)await unlocked(db,r.periode_id);
 else if(r.jadwal_id){const j=await row(db,"SELECT periode_id FROM ujian_jadwal WHERE id=$1",[r.jadwal_id]);await unlocked(db,j.periode_id)}
 if(k==="nilai"||k==="catatan"){const locked=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[r.periode_id,r.peserta_id]);if(locked.rowCount)bad(409,"Rapor sudah disahkan")}
 if(["jadwal","peserta","komponen","periode"].includes(k)){
  const periode=k==="periode"?key:r.periode_id;
  const signed=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND status='Disahkan' LIMIT 1",[periode]);
  if(signed.rowCount)bad(409,"Periode memiliki rapor yang sudah disahkan");
 }
 if(k==="absensi"){
  const student=await row(db,"SELECT periode_id FROM ujian_peserta WHERE id=$1",[r.peserta_id],"Peserta");
  const locked=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[student.periode_id,r.peserta_id]);
  if(locked.rowCount)bad(409,"Absensi pada rapor yang disahkan tidak boleh dihapus");
 }
 await db.query("DELETE FROM "+spec[k].table+" WHERE id=$1",[key]);await log(db,a,"hapus",k,key,k==="nilai"?{periode_id:r.periode_id,peserta_id:r.peserta_id,mata_pelajaran_id:r.mata_pelajaran_id,komponen_id:r.komponen_id,sebelum:r.nilai===null?null:Number(r.nilai),sesudah:null}:{});return J({ok:true})}
async function register(db:DB,a:Actor,b:any){allow(a,roles.write);const key=uuid(b.periode_id),p=await unlocked(db,key);
 const rs=await db.query("SELECT count(*)::integer AS n FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id JOIN santri_master s ON s.id=r.santri_id WHERE r.tahun_ajaran_id=$1 AND c.jenjang_id=$2 AND r.status='Aktif' AND s.aktif",[p.tahun_ajaran_id,p.jenjang_id]);if(!rs.rows[0].n)bad(409,"Belum ada santri aktif dalam jenjang/periode");
 const inserted=await db.query("WITH eligible AS (SELECT r.santri_id,r.kelas_id,row_number() OVER (ORDER BY c.urutan,c.nama,s.nama,s.id) AS rn FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id JOIN santri_master s ON s.id=r.santri_id WHERE r.tahun_ajaran_id=$2 AND c.jenjang_id=$3 AND r.status='Aktif' AND s.aktif AND NOT EXISTS(SELECT 1 FROM ujian_peserta p WHERE p.periode_id=$1 AND p.santri_id=r.santri_id)) INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) SELECT $1,santri_id,kelas_id,'U'||left(replace($1::text,'-',''),6)||'-'||lpad((rn+(SELECT count(*) FROM ujian_peserta WHERE periode_id=$1))::text,4,'0') FROM eligible RETURNING id",[key,p.tahun_ajaran_id,p.jenjang_id]);
 await log(db,a,"daftar-massal","peserta",key,{jumlah:inserted.rowCount});return J({ok:true,created:inserted.rowCount})}
async function changeState(db:DB,a:Actor,b:any){allow(a,roles.lead);const key=uuid(b.periode_id),next=oneOf(b.status,["Draf","Dijadwalkan","Berlangsung","Selesai","Dikunci"]),p=await period(db,key);
 // Dikunci → Selesai is "Buka kunci": admin/kepala only (allow above), reason required and logged.
 const states:any={Draf:["Dijadwalkan"],Dijadwalkan:["Draf","Berlangsung"],Berlangsung:["Selesai"],Selesai:["Berlangsung","Dikunci"],Dikunci:["Selesai"]};
 if(!states[p.status]?.includes(next))bad(409,"Perubahan status dari "+p.status+" ke "+next+" tidak diizinkan.");
 let alasan:string|null=null;
 if(p.status==="Dikunci"){if(typeof b.alasan!=="string"||!b.alasan.trim()||b.alasan.length>500)bad(400,"Tuliskan alasan membuka kunci periode (maksimal 500 karakter).");alasan=b.alasan.trim()}
 if(next==="Dikunci"){const pending=(await db.query("SELECT count(*)::integer AS n FROM ujian_peserta p WHERE p.periode_id=$1 AND p.status='Terdaftar' AND NOT EXISTS(SELECT 1 FROM rapor_pengesahan r WHERE r.periode_id=p.periode_id AND r.peserta_id=p.id AND r.status='Disahkan')",[key])).rows[0].n;if(pending)bad(409,"Semua peserta aktif harus memiliki rapor disahkan")}
 await db.query("UPDATE ujian_periode SET status=$1 WHERE id=$2",[next,key]);await log(db,a,alasan?"buka-kunci":"status","periode",key,{from:p.status,to:next,...(alasan?{alasan}:{})});return J({ok:true,status:next})}
async function config(db:DB,a:Actor,b:any){allow(a,roles.lead);const key=uuid(b.periode_id);await unlocked(db,key);const signed=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND status='Disahkan' LIMIT 1",[key]);if(signed.rowCount)bad(409,"Konfigurasi tidak dapat diubah setelah rapor disahkan");const kkm=num(b.kkm),attendance=num(b.minimal_kehadiran??0);
 const overrides:{mata_pelajaran_id:string;kkm:number|null}[]=[];
 if(b.kkm_mapel!==undefined){
  if(!Array.isArray(b.kkm_mapel)||b.kkm_mapel.length>200)bad(400,"KKM per mapel tidak valid");
  const seen=new Set<string>();
  for(const item of b.kkm_mapel){if(!item||typeof item!=="object"||Array.isArray(item)||!Object.hasOwn(item,"kkm"))bad(400,"KKM per mapel tidak valid");const id=uuid(item.mata_pelajaran_id);if(seen.has(id))bad(400,"KKM mapel duplikat");seen.add(id);
   const m=await db.query("SELECT 1 FROM mata_pelajaran m JOIN ujian_periode p ON p.jenjang_id=m.jenjang_id WHERE m.id=$1 AND p.id=$2",[id,key]);if(!m.rowCount)bad(400,"Mata pelajaran tidak sesuai jenjang periode.");
   overrides.push({mata_pelajaran_id:id,kkm:item.kkm===null?null:num(item.kkm)});
  }
 }
 for(const m of overrides){
  if(m.kkm===null)await db.query("DELETE FROM rapor_kkm_mapel WHERE periode_id=$1 AND mata_pelajaran_id=$2",[key,m.mata_pelajaran_id]);
  else await db.query("INSERT INTO rapor_kkm_mapel(periode_id,mata_pelajaran_id,kkm) VALUES($1,$2,$3) ON CONFLICT(periode_id,mata_pelajaran_id) DO UPDATE SET kkm=excluded.kkm,updated_at=now()",[key,m.mata_pelajaran_id,m.kkm]);
 }
 await db.query("INSERT INTO rapor_konfigurasi(periode_id,kkm,minimal_kehadiran) VALUES($1,$2,$3) ON CONFLICT(periode_id) DO UPDATE SET kkm=excluded.kkm,minimal_kehadiran=excluded.minimal_kehadiran,updated_at=now()",[key,kkm,attendance]);await log(db,a,"konfigurasi","rapor",key,{kkm,attendance,kkm_mapel:overrides});return J({ok:true})}
async function cards(db:DB,a:Actor,key:string){allow(a,roles.read);await period(db,key);
 const peserta=(await db.query("SELECT p.id,p.nomor,p.status,s.nama AS santri,s.nis,c.nama AS kelas,r.nama AS ruang FROM ujian_peserta p JOIN santri_master s ON s.id=p.santri_id JOIN kelas c ON c.id=p.kelas_id LEFT JOIN ujian_ruang r ON r.id=p.ruang_id WHERE p.periode_id=$1 ORDER BY c.urutan,p.nomor",[key])).rows;
 const jadwal=(await db.query("SELECT j.kelas_id,j.tanggal,j.mulai,j.selesai,m.nama AS mapel FROM ujian_jadwal j JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.periode_id=$1 ORDER BY j.tanggal,j.mulai",[key])).rows;return J({peserta,jadwal})}
async function summary(db:DB,a:Actor,key:string){allow(a,roles.read);const p=await period(db,key);
 const jadwal=(await db.query("SELECT j.id,j.tanggal,j.mulai,j.selesai,c.nama AS kelas,m.nama AS mapel,(SELECT count(*)::integer FROM ujian_peserta up WHERE up.periode_id=j.periode_id AND up.kelas_id=j.kelas_id AND up.status='Terdaftar') AS peserta,(SELECT count(*)::integer FROM ujian_absensi aa WHERE aa.jadwal_id=j.id AND aa.status='Hadir') AS hadir,(SELECT count(*)::integer FROM ujian_absensi aa WHERE aa.jadwal_id=j.id) AS tercatat FROM ujian_jadwal j JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.periode_id=$1 ORDER BY j.tanggal,j.mulai",[key])).rows;const kepala=(await db.query("SELECT a.nama FROM kepala_jenjang kj JOIN asatidz a ON a.id=kj.asatidz_id WHERE kj.jenjang_id=$1 AND kj.aktif LIMIT 1",[p.jenjang_id])).rows[0]?.nama??"";
 return J({periode:p,kepala_madrasah:kepala,jadwal})}
async function report(db:DB,a:Actor,periodeId:string,pesertaId:string,approved=false){allow(a,roles.read);const per=await period(db,periodeId);
 const student=await row(db,"SELECT up.id,up.nomor,up.status,up.kelas_id,up.santri_id,s.nama,s.nis,c.nama AS kelas FROM ujian_peserta up JOIN santri_master s ON s.id=up.santri_id JOIN kelas c ON c.id=up.kelas_id WHERE up.id=$1 AND up.periode_id=$2",[pesertaId,periodeId],"Peserta");
 if(approved){const p=await row(db,"SELECT snapshot,versi,disahkan_pada FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[periodeId,pesertaId],"Rapor disahkan");return J({signed:true,versi:p.versi,disahkan_pada:p.disahkan_pada,rapor:p.snapshot})}
 const parts=(await db.query("SELECT id,nama,bobot FROM penilaian_komponen WHERE periode_id=$1 AND aktif ORDER BY nama",[periodeId])).rows;
 const sum=parts.reduce((n:number,p:any)=>n+Number(p.bobot),0);
 const grades=(await db.query("SELECT m.id,m.kode,m.nama,n.komponen_id,n.nilai FROM ujian_jadwal j JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id LEFT JOIN penilaian_nilai n ON n.periode_id=j.periode_id AND n.mata_pelajaran_id=j.mata_pelajaran_id AND n.peserta_id=$2 WHERE j.periode_id=$1 AND j.kelas_id=$3 ORDER BY m.urutan,m.nama",[periodeId,pesertaId,student.kelas_id])).rows;
 const map=new Map<string,any>();for(const g of grades){let m=map.get(g.id);if(!m){m={id:g.id,kode:g.kode,nama:g.nama,nilai:{},akhir:null};map.set(g.id,m)}if(g.komponen_id&&g.nilai!==null)m.nilai[g.komponen_id]=Number(g.nilai)}
 const mata_pelajaran=[...map.values()];for(const m of mata_pelajaran)m.akhir=weightedMark(parts,m.nilai);
 const rerata=averageMarks(mata_pelajaran.map(m=>m.akhir));
 const lengkap=rerata!==null;
 const attendance=(await db.query("SELECT a.status,count(*)::integer AS n FROM ujian_absensi a JOIN ujian_jadwal j ON j.id=a.jadwal_id WHERE j.periode_id=$1 AND a.peserta_id=$2 GROUP BY a.status",[periodeId,pesertaId])).rows;
 const scheduled=(await db.query("SELECT count(*)::integer AS n FROM ujian_jadwal WHERE periode_id=$1 AND kelas_id=$2",[periodeId,student.kelas_id])).rows[0].n;
 const presence=Object.fromEntries(attendance.map((x:any)=>[x.status,x.n]));
 const recorded=attendance.reduce((n:number,x:any)=>n+x.n,0);
 const percent=scheduled?Math.round((presence.Hadir??0)/scheduled*10000)/100:null;
 const notes=(await db.query("SELECT sikap,prestasi,saran,keputusan FROM rapor_catatan WHERE periode_id=$1 AND peserta_id=$2",[periodeId,pesertaId])).rows[0]??{sikap:"",prestasi:"",saran:"",keputusan:"Belum Ditetapkan"};
 const conf=(await db.query("SELECT * FROM rapor_konfigurasi WHERE periode_id=$1",[periodeId])).rows[0]??{kkm:75,minimal_kehadiran:0};
 const kkmMap=new Map<string,number>((await db.query("SELECT mata_pelajaran_id,kkm FROM rapor_kkm_mapel WHERE periode_id=$1",[periodeId])).rows.map(m=>[m.mata_pelajaran_id,Number(m.kkm)]));
 for(const m of mata_pelajaran)m.kkm=kkmMap.get(m.id)??Number(conf.kkm);
 const profile=(await db.query("SELECT p.nama,p.alamat,coalesce((SELECT a.nama FROM kepala_jenjang kj JOIN asatidz a ON a.id=kj.asatidz_id WHERE kj.jenjang_id=$1 AND kj.aktif LIMIT 1),'') AS kepala_madrasah FROM madrasah_profile p WHERE p.id='primary'",[per.jenjang_id])).rows[0];
 const rapor={profil:profile,periode:per,peserta:student,komponen:parts,bobot:sum,mata_pelajaran,rerata,lengkap,kkm:Number(conf.kkm),minimal_kehadiran:Number(conf.minimal_kehadiran),absensi:{...presence,tercatat:recorded,terjadwal:scheduled,persen:percent},catatan:notes};
 return J({signed:false,rapor,syarat:reportChecklist(rapor)})}
async function approve(db:DB,a:Actor,b:any){allow(a,roles.lead);const perId=uuid(b.periode_id),studentId=uuid(b.peserta_id);const p=await unlocked(db,perId);if(p.status!=="Selesai")bad(409,"Periode harus Selesai");const found=await db.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[perId,studentId]);if(found.rowCount)bad(409,"Sudah disahkan");
 const raw=await report(db,a,perId,studentId),v:any=(await raw.json()).rapor;
 if(v.peserta.status!=="Terdaftar")bad(409,"Peserta tidak aktif");if(!v.lengkap)bad(409,reportProblem(v.komponen,v.mata_pelajaran)??"Nilai belum lengkap.");if(v.catatan.keputusan==="Belum Ditetapkan")bad(409,"Keputusan belum ditetapkan");if(v.absensi.tercatat<v.absensi.terjadwal)bad(409,"Absensi belum lengkap");if(v.absensi.persen!==null&&v.absensi.persen<v.minimal_kehadiran)bad(409,"Kehadiran kurang");
 const version=(await db.query("SELECT coalesce(max(versi),0)+1 AS n FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2",[perId,studentId])).rows[0].n;
 const record=(await db.query("INSERT INTO rapor_pengesahan(periode_id,peserta_id,versi,snapshot,nilai_akhir,disahkan_oleh) VALUES($1,$2,$3,$4::jsonb,$5,$6) RETURNING id",[perId,studentId,version,JSON.stringify(v),v.rerata,a.id])).rows[0];
 await log(db,a,"sahkan","rapor",record.id,{peserta_id:studentId,versi:version});return J({ok:true,id:record.id,versi:version},201)}
async function cancel(db:DB,a:Actor,b:any){allow(a,roles.lead);const perId=uuid(b.periode_id),studentId=uuid(b.peserta_id),reason=label(b.alasan,1000);await unlocked(db,perId);
 const x=await db.query("UPDATE rapor_pengesahan SET status='Dibatalkan',batal_oleh=$3,batal_pada=now(),alasan_batal=$4 WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan' RETURNING id",[perId,studentId,a.id,reason]);if(!x.rowCount)bad(404,"Tidak ada rapor disahkan");await log(db,a,"batalkan","rapor",x.rows[0].id,{reason});return J({ok:true})}
async function upsertScore(db:DB,a:Actor,b:any){
 allow(a,[...roles.write,"asatidz"]);
 const v=parse("nilai",b);
 await checkTeacherScore(db,a,v);
 await checkExamScope(db,a,"nilai",v);
 await validate(db,a,"nilai",v);
 const prev=(await db.query("SELECT nilai FROM penilaian_nilai WHERE peserta_id=$1 AND mata_pelajaran_id=$2 AND komponen_id=$3",[v.peserta_id,v.mata_pelajaran_id,v.komponen_id])).rows[0];
 const result=await db.query("INSERT INTO penilaian_nilai(periode_id,peserta_id,mata_pelajaran_id,komponen_id,nilai,catatan,diinput_oleh) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(peserta_id,mata_pelajaran_id,komponen_id) DO UPDATE SET nilai=excluded.nilai,catatan=excluded.catatan,diinput_oleh=excluded.diinput_oleh,diubah=now() WHERE penilaian_nilai.periode_id=excluded.periode_id RETURNING id",[v.periode_id,v.peserta_id,v.mata_pelajaran_id,v.komponen_id,v.nilai,v.catatan,a.id]);
 if(!result.rowCount)bad(409,"Nilai tidak sesuai dengan periode");
 await log(db,a,"input-nilai","nilai",result.rows[0].id,scoreDetail(v,prev?.nilai!=null?Number(prev.nilai):null));
 return J({ok:true,id:result.rows[0].id})
}
async function batchScores(db:DB,a:Actor,b:any){
 allow(a,[...roles.write,"asatidz"]);
 const entries=b.items;
 if(!Array.isArray(entries)||entries.length<1||entries.length>100)bad(400,"Masukkan 1–100 nilai per kiriman");
 let count=0;
 for(const entry of entries){
  const x=entry as Record<string,any>;
  await upsertScore(db,a,x);
  count++;
 }
 return J({ok:true,saved:count});
}
async function attendanceSheet(db:DB,a:Actor,jadwalId:string){
 allow(a,roles.read);
 const j=await row(db,"SELECT j.id,j.periode_id,j.kelas_id,j.tanggal,j.mulai,j.selesai,c.nama AS kelas,m.nama AS mapel FROM ujian_jadwal j JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.id=$1",[jadwalId],"Jadwal");
 const peserta=(await db.query("SELECT p.id,p.nomor,p.status AS status_peserta,s.nama,a.status,a.catatan FROM ujian_peserta p JOIN santri_master s ON s.id=p.santri_id LEFT JOIN ujian_absensi a ON a.peserta_id=p.id AND a.jadwal_id=$1 WHERE p.periode_id=$2 AND p.kelas_id=$3 AND p.status='Terdaftar' ORDER BY p.nomor",[jadwalId,j.periode_id,j.kelas_id])).rows;
 return J({jadwal:j,peserta});
}
async function batchAttendance(db:DB,a:Actor,b:any){
 allow(a,roles.write);const jadwalId=uuid(b.jadwal_id);
 const entries=b.items;
 if(!Array.isArray(entries)||entries.length<1||entries.length>500)bad(400,"Presensi harus berisi 1–500 peserta.");
 const seen=new Set<string>();let saved=0;
 for(const e of entries){
  const v=parse("absensi",{jadwal_id:jadwalId,peserta_id:e.peserta_id,status:e.status,catatan:e.catatan??""});
  if(seen.has(v.peserta_id))bad(400,"Peserta duplikat dalam presensi");
  seen.add(v.peserta_id);await validate(db,a,"absensi",v);
  await db.query("INSERT INTO ujian_absensi(jadwal_id,peserta_id,status,catatan) VALUES($1,$2,$3,$4) ON CONFLICT(jadwal_id,peserta_id) DO UPDATE SET status=excluded.status,catatan=excluded.catatan,dicatat=now()",[v.jadwal_id,v.peserta_id,v.status,v.catatan]);saved++;
 }
 await log(db,a,"presensi-massal","absensi",jadwalId,{jumlah:saved});
 return J({ok:true,saved});
}
async function ledgerExcel(db:DB,a:Actor,periodeId:string){
 const response=await book(db,a,periodeId);
 const data=await response.json() as {periode:{nama:string};mapel:{id:string;nama:string}[];peserta:{nomor:string;santri:string;kelas:string;mapel:{id:string;akhir:number|null}[];rerata:number|null;peringkat:number|null;keputusan:string|null;rapor_id:string|null}[]};
 const {default:ExcelJS}=await import("exceljs");
 const wb=new ExcelJS.Workbook();wb.creator="Madrasah Diniyah Bani Husen";
 const ws=wb.addWorksheet("Leger",{"views":[{"state":"frozen","ySplit":2}]});
 ws.addRow(["LEGER UJIAN — "+data.periode.nama]);ws.mergeCells(1,1,1,7);
 ws.addRow(["No","Nomor Peserta","Nama Santri","Kelas",...data.mapel.map(x=>x.nama),"Rerata","Peringkat","Keputusan","Pengesahan"]);
 for(const [i,p] of data.peserta.entries()){
  ws.addRow([i+1,p.nomor,p.santri,p.kelas,...data.mapel.map(m=>p.mapel.find(x=>x.id===m.id)?.akhir??""),p.rerata??"",p.peringkat??"",p.keputusan??"Belum Ditetapkan",p.rapor_id?"Disahkan":"Belum"]);
 }
 ws.getRow(1).font={bold:true,size:14};ws.getRow(2).font={bold:true,color:{argb:"FFFFFFFF"}};
 ws.getRow(2).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF18533A"}};
 ws.autoFilter={from:{row:2,column:1},to:{row:Math.max(2,2+data.peserta.length),column:8+data.mapel.length}};
 for(const col of ws.columns)col.width=20;
 const bytes=await wb.xlsx.writeBuffer();
 return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="leger-diniyah.xlsx"',"Cache-Control":"private, no-store"}});
}

async function book(db:DB,a:Actor,perId:string){allow(a,roles.read);const p=await period(db,perId);
 const kepala=(await db.query("SELECT a.nama FROM kepala_jenjang kj JOIN asatidz a ON a.id=kj.asatidz_id WHERE kj.jenjang_id=$1 AND kj.aktif LIMIT 1",[p.jenjang_id])).rows[0]?.nama??"";
 const students=(await db.query("SELECT pe.id,pe.nomor,pe.kelas_id,s.nama AS santri,c.nama AS kelas,pe.status,rc.keputusan,rv.id AS rapor_id FROM ujian_peserta pe JOIN santri_master s ON s.id=pe.santri_id JOIN kelas c ON c.id=pe.kelas_id LEFT JOIN rapor_catatan rc ON rc.periode_id=pe.periode_id AND rc.peserta_id=pe.id LEFT JOIN rapor_pengesahan rv ON rv.periode_id=pe.periode_id AND rv.peserta_id=pe.id AND rv.status='Disahkan' WHERE pe.periode_id=$1 ORDER BY c.urutan,s.nama",[perId])).rows;
 const components=(await db.query("SELECT id,nama,bobot FROM penilaian_komponen WHERE periode_id=$1 AND aktif ORDER BY nama",[perId])).rows;
 const subjects=(await db.query("SELECT DISTINCT j.kelas_id,m.id,m.nama,m.urutan FROM ujian_jadwal j JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.periode_id=$1 ORDER BY m.urutan,m.nama",[perId])).rows;
 const grades=(await db.query("SELECT peserta_id,mata_pelajaran_id,komponen_id,nilai FROM penilaian_nilai WHERE periode_id=$1",[perId])).rows;
 const keyed=new Map<string,number>();for(const n of grades)if(n.nilai!==null)keyed.set(n.peserta_id+":"+n.mata_pelajaran_id+":"+n.komponen_id,Number(n.nilai));
 const weight=components.reduce((n:number,c:any)=>n+Number(c.bobot),0);
 const mapped=students.map(s=>{
   const matpel=subjects.filter(sub=>sub.kelas_id===s.kelas_id).map(sub=>{
     const marks:Record<string,number>={};for(const c of components){const key=s.id+":"+sub.id+":"+c.id;if(keyed.has(key))marks[c.id]=keyed.get(key)!}
     const score=weightedMark(components,marks);
     return {id:sub.id,nama:sub.nama,akhir:score};
   });
   const rerata=averageMarks(matpel.map(m=>m.akhir));
   const lengkap=rerata!==null;
   return {...s,mapel:matpel,rerata,lengkap,peringkat:null as number|null};
 });
 for(const item of mapped){if(item.rerata===null)continue;
   item.peringkat=competitionRank(item.rerata,mapped.filter(other=>other.kelas_id===item.kelas_id).map(other=>other.rerata));
 }
 return J({periode:p,kepala_madrasah:kepala,komponen:components,total_bobot:weight,mapel:[...new Map(subjects.map(s=>[s.id,{id:s.id,nama:s.nama}])).values()],peserta:mapped})}
export async function handleExamsApi(r:Request):Promise<Response>{
 const parts=new URL(r.url).pathname.replace(/^\/api\/ujian\/?/,"").split("/").filter(Boolean),method=r.method.toUpperCase();
 try{
 const a=await auth(r);if(method!=="GET")safe(r);const u=new URL(r.url);
 await checkSpecialExam(pool as DB,a,parts,method,r);
 if(method==="GET"&&parts[0]==="dashboard"){allow(a,roles.read);const scope=scopedJenjang(a);const result=await pool.query("SELECT p.id,p.nama,p.status,p.jenjang_id,p.mulai,p.selesai,(SELECT count(*)::integer FROM ujian_peserta WHERE periode_id=p.id) AS peserta,(SELECT count(*)::integer FROM ujian_jadwal WHERE periode_id=p.id) AS jadwal FROM ujian_periode p"+(scope?" WHERE p.jenjang_id=$1":"")+" ORDER BY p.mulai DESC LIMIT 100",scope?[scope]:[]);return J({items:result.rows})}
 if(method==="GET"&&parts[0]==="kehadiran-sheet"&&parts.length===2)return await attendanceSheet(pool as DB,a,uuid(parts[1]));
 if(method==="GET"&&parts[0]==="leger"&&parts.length===2&&u.searchParams.get("excel")==="1")return await ledgerExcel(pool as DB,a,uuid(parts[1]));
 if(method==="GET"&&parts.length===2&&["kartu","rekap","leger"].includes(parts[0])){const id=uuid(parts[1]);return await (parts[0]==="kartu"?cards(pool as DB,a,id):parts[0]==="rekap"?summary(pool as DB,a,id):book(pool as DB,a,id))}
 if(method==="GET"&&parts[0]==="rapor"&&parts.length===3)return await report(pool as DB,a,uuid(parts[1]),uuid(parts[2]),u.searchParams.get("mode")==="signed");
 if(method==="GET"&&parts[0]==="konfigurasi"&&parts.length===2){allow(a,roles.read);const per=uuid(parts[1]);const item=(await pool.query("SELECT * FROM rapor_konfigurasi WHERE periode_id=$1",[per])).rows[0]??{kkm:75,minimal_kehadiran:0};const mapel=(await pool.query("SELECT m.id AS mata_pelajaran_id,m.nama,r.kkm FROM mata_pelajaran m JOIN ujian_periode p ON p.jenjang_id=m.jenjang_id LEFT JOIN rapor_kkm_mapel r ON r.mata_pelajaran_id=m.id AND r.periode_id=p.id WHERE p.id=$1 AND (m.aktif OR r.kkm IS NOT NULL) ORDER BY m.urutan,m.nama",[per])).rows;return J({item,mapel})}
 if(method==="GET"&&parts[0]==="naskah-soal"&&parts.length===2){allow(a,roles.read);const n=await row(pool as DB,"SELECT n.id,n.judul,n.petunjuk,n.waktu_menit,n.status,j.mata_pelajaran_id FROM ujian_naskah n JOIN ujian_jadwal j ON j.id=n.jadwal_id WHERE n.id=$1",[uuid(parts[1])],"Naskah");const soal=(await pool.query("SELECT ns.nomor,q.tipe,q.pertanyaan,q.pilihan,q.bobot FROM ujian_naskah_soal ns JOIN bank_soal q ON q.id=ns.soal_id WHERE ns.naskah_id=$1 ORDER BY ns.nomor",[parts[1]])).rows;return J({naskah:n,soal})}
 if(method==="POST"&&parts.length===1){const b=await input(r);if(parts[0]==="daftar-massal")return await tx(db=>register(db as DB,a,b));if(parts[0]==="status")return await tx(db=>changeState(db as DB,a,b));if(parts[0]==="konfigurasi")return await tx(db=>config(db as DB,a,b));if(parts[0]==="sahkan")return await tx(db=>approve(db as DB,a,b));if(parts[0]==="batalkan")return await tx(db=>cancel(db as DB,a,b));if(parts[0]==="nilai-upsert")return await tx(db=>upsertScore(db as DB,a,b));if(parts[0]==="nilai-batch")return await tx(db=>batchScores(db as DB,a,b));if(parts[0]==="absensi-batch")return await tx(db=>batchAttendance(db as DB,a,b));
 if(parts[0]==="naskah-soal"){allow(a,roles.write);return await tx(async db=>{const nId=uuid(b.naskah_id),qId=uuid(b.soal_id),order=num(b.nomor,1,10000);const n=await row(db as DB,"SELECT n.status,j.periode_id,j.mata_pelajaran_id FROM ujian_naskah n JOIN ujian_jadwal j ON j.id=n.jadwal_id WHERE n.id=$1",[nId],"Naskah");await unlocked(db as DB,n.periode_id);if(n.status==="Final")bad(409,"Naskah final");const q=await row(db as DB,"SELECT mata_pelajaran_id FROM bank_soal WHERE id=$1",[qId],"Soal");if(q.mata_pelajaran_id!==n.mata_pelajaran_id)bad(400,"Mapel soal tidak sesuai");await db.query("INSERT INTO ujian_naskah_soal(naskah_id,soal_id,nomor) VALUES($1,$2,$3)",[nId,qId,order]);await log(db as DB,a,"tambah","naskah-soal",nId,{soal_id:qId,nomor:order});return J({ok:true},201)})}
 if(parts[0]==="set-ruang"){allow(a,roles.write);return await tx(async db=>{const perId=uuid(b.periode_id),pe=uuid(b.peserta_id),room=uuid(b.ruang_id);await unlocked(db as DB,perId);const rm=await row(db as DB,"SELECT kapasitas FROM ujian_ruang WHERE id=$1 AND periode_id=$2",[room,perId],"Ruang");await row(db as DB,"SELECT 1 FROM ujian_peserta WHERE id=$1 AND periode_id=$2",[pe,perId],"Peserta");const count=(await db.query("SELECT count(*)::integer AS n FROM ujian_peserta WHERE ruang_id=$1 AND id<>$2 AND status='Terdaftar'",[room,pe])).rows[0].n;if(count>=rm.kapasitas)bad(409,"Ruang penuh");await db.query("UPDATE ujian_peserta SET ruang_id=$1 WHERE id=$2",[room,pe]);await log(db as DB,a,"pindah-ruang","peserta",pe,{ruang_id:room});return J({ok:true})})}
 }
 if(method==="POST"&&parts[0]==="naskah-final"&&parts.length===2){allow(a,roles.write);return await tx(async db=>{const nid=uuid(parts[1]);const n=await row(db as DB,"SELECT n.status,j.periode_id FROM ujian_naskah n JOIN ujian_jadwal j ON j.id=n.jadwal_id WHERE n.id=$1",[nid],"Naskah");await unlocked(db as DB,n.periode_id);if(n.status==="Final")bad(409,"Sudah final");const count=(await db.query("SELECT count(*)::integer AS n FROM ujian_naskah_soal WHERE naskah_id=$1",[nid])).rows[0].n;if(!count)bad(409,"Naskah belum memiliki soal");await db.query("UPDATE ujian_naskah SET status='Final' WHERE id=$1",[nid]);await log(db as DB,a,"finalisasi","naskah",nid);return J({ok:true})})}
 const k=parts[0] as K;if(!Object.hasOwn(spec,k)||parts.length>2)bad(404,"API tidak ditemukan");
 if(method==="GET")return await getList(pool as DB,a,k,u,parts[1]);
 if(method==="POST"&&parts.length===1)return await tx(async db=>save(db as DB,a,k,await input(r)));
 if(method==="PATCH"&&parts.length===2)return await tx(async db=>save(db as DB,a,k,await input(r),uuid(parts[1])));
 if(method==="DELETE"&&parts.length===2)return await tx(db=>remove(db as DB,a,k,uuid(parts[1])));
 throw new E(405,"Metode tidak didukung");
 }catch(e){if(e instanceof E)return J({error:e.message},e.status);if(e instanceof Error&&e.message==="JENJANG_FORBIDDEN")return J({error:"Akun kepala madrasah belum terhubung ke jenjang"},403);const db=dbErrorReply(e,"Data yang sama sudah ada.");if(db)return J({error:db.error},db.status);console.error("exam-api:",e instanceof Error?e.message:String(e));return J({error:"Kesalahan server ujian"},500)}
}
