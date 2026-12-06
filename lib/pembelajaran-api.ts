import "server-only";
import {pool} from "./db";
import {getActor,scopedJenjang,type Actor} from "./school-auth";
import type {PoolClient} from "pg";
import {isoDate,isoDay,within,isLearningStaff,isLearningManager,isLearningEditor,PRESENCE_STATUSES,PROGRESS_AREAS,PROGRESS_STATES,GUIDANCE_TYPES,GUIDANCE_STATES} from "./pembelajaran-core";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import {dbErrorReply} from "./db-errors";
type DB={query:(sql:string,values?:any[])=>Promise<{rows:any[];rowCount:number|null}>};
class Err extends Error{constructor(public status:number,message:string){super(message)}}
const invalid=(status:number,message:string):never=>{throw new Err(status,message)};
const uuid=(v:unknown):string=>{if(typeof v!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))invalid(400,"ID tidak valid");return v as string};
const uid=(v:unknown):string=>{if(typeof v!=="string"||!/^[a-zA-Z0-9_-]{1,90}$/.test(v))invalid(400,"ID akun tidak valid");return v as string};
const txt=(v:unknown,name:string,max=4000,required=true):string=>{if(v==null||v===""){if(required)invalid(400,name+" wajib diisi");return ""}if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim()))invalid(400,name+" tidak valid");return (v as string).trim()};
const dt=(v:unknown):string=>{const s=isoDate(v);if(!s)invalid(400,"Tanggal tidak valid");return s as string};
const sel=(v:unknown,list:readonly string[],name:string):string=>{if(typeof v!=="string"||!list.includes(v))invalid(400,name+" tidak valid");return v as string};
const dateVal=(v:any):string|null=>v==null?null:v instanceof Date?v.toISOString().slice(0,10):String(v).slice(0,10);
const respond=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
const EDITORS=["admin","kepala_madrasah","operator"];
function manager(a:Actor){if(!isLearningManager(a.role))invalid(403,"Hanya administrator atau kepala madrasah")}
function admin(a:Actor){if(a.role!=="admin")invalid(403,"Hanya administrator")}
async function actor(r:Request):Promise<Actor>{const a=await getActor(r.headers.get("cookie")??"");if(!a)throw new Err(401,"Silakan masuk");try{scopedJenjang(a)}catch{throw new Err(403,"Akun kepala belum ditautkan ke jenjang")}if(!isLearningStaff(a.role))throw new Err(403,"Akses ditolak");return a}
function origin(r:Request){if(!isSameOrigin(r))invalid(403,ORIGIN_REJECTED)}
async function input(r:Request):Promise<Record<string,any>>{const raw=await r.text();if(raw.length>150000)throw new Err(413,"Ukuran terlalu besar");let v:unknown;try{v=JSON.parse(raw)}catch{throw new Err(400,"JSON tidak valid")}if(!v||typeof v!=="object"||Array.isArray(v))throw new Err(400,"JSON harus objek");return v as Record<string,any>}
async function transaction<T>(fn:(db:PoolClient)=>Promise<T>):Promise<T>{const db=await pool.connect();try{await db.query("BEGIN");const result=await fn(db);await db.query("COMMIT");return result}catch(e){await db.query("ROLLBACK");throw e}finally{db.release()}}
async function one(db:DB,sql:string,args:any[],name="Data"){const value=(await db.query(sql,args)).rows[0];if(!value)invalid(404,name+" tidak ditemukan");return value}
async function audit(db:DB,a:Actor,action:string,subject:string,key:string|null,info:unknown={}){await db.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5::jsonb)",[a.id,action,subject,key,JSON.stringify(info)])}
async function teacher(db:DB,a:Actor):Promise<string>{
 if(a.role!=="asatidz")invalid(403,"Bukan akun asatidz");
 const result=(await db.query("SELECT m.asatidz_id FROM asatidz_akun m JOIN users u ON u.id=m.user_id JOIN asatidz x ON x.id=m.asatidz_id WHERE m.user_id=$1 AND u.active AND u.role='asatidz' AND x.aktif",[a.id])).rows[0];
 if(!result)invalid(403,"Akun Anda belum terhubung ke data Asatidz yang aktif. Minta Admin menghubungkan akun Anda di Kelola Pengguna.");
 return result.asatidz_id;
}
async function accessClass(db:DB,a:Actor,kelas:string,sem:string):Promise<void>{
 const scope=scopedJenjang(a);
 if(scope){const x=await db.query("SELECT 1 FROM kelas WHERE id=$1 AND jenjang_id=$2",[kelas,scope]);if(!x.rowCount)invalid(403,"Kelas di luar jenjang kepala madrasah.");}
 if(a.role!=="asatidz")return;
 const t=await teacher(db,a);
 const r=await db.query("SELECT 1 FROM asatidz_penugasan WHERE asatidz_id=$1 AND kelas_id=$2 AND semester_id=$3 AND aktif AND wali_kelas UNION ALL SELECT 1 FROM jadwal_pelajaran WHERE asatidz_id=$1 AND kelas_id=$2 AND semester_id=$3 AND aktif LIMIT 1",[t,kelas,sem]);
 if(!r.rowCount)invalid(403,"Anda tidak tercatat mengajar di kelas ini pada semester ini (Jadwal Pelajaran) dan bukan wali kelasnya. Hubungi Admin untuk memeriksa Jadwal Pelajaran.");
}
async function semester(db:DB,key:string,at?:string){
 const s=await one(db,"SELECT s.*,t.nama AS tahun_ajaran,t.mulai AS tahun_mulai,t.selesai AS tahun_selesai FROM semester s JOIN tahun_ajaran t ON t.id=s.tahun_ajaran_id WHERE s.id=$1",[key],"Semester");
 if(at&&!within(at,dateVal(s.mulai)??dateVal(s.tahun_mulai),dateVal(s.selesai)??dateVal(s.tahun_selesai)))invalid(400,"Tanggal di luar periode semester");
 return s;
}
async function classroom(db:DB,a:Actor,kelas:string,sem:string,at?:string){
 const s=await semester(db,sem,at);await one(db,"SELECT 1 FROM kelas WHERE id=$1",[kelas],"Kelas");
 await accessClass(db,a,kelas,sem);return s;
}
async function enrolled(db:DB,santri:string,kelas:string,s:any,at:string){
 const rs=await db.query("SELECT 1 FROM riwayat_pendidikan r WHERE r.santri_id=$1 AND r.kelas_id=$2 AND r.tahun_ajaran_id=$3 AND (r.tanggal_masuk IS NULL OR r.tanggal_masuk<=$4::date) AND (r.tanggal_keluar IS NULL OR r.tanggal_keluar>=$4::date) AND (r.status='Aktif' OR r.tanggal_keluar IS NOT NULL) LIMIT 1",[santri,kelas,s.tahun_ajaran_id,at]);
 if(!rs.rowCount)invalid(400,"Santri tidak tercatat di kelas/tahun ajaran pada tanggal ini");
}
async function teaching(db:DB,a:Actor,key:string,at?:string){
 const r=await one(db,"SELECT j.*,c.nama AS nama_kelas,m.nama AS nama_mapel FROM jadwal_pelajaran j JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.id=$1",[key],"Jadwal");
 await classroom(db,a,r.kelas_id,r.semester_id,at);
 if(a.role==="asatidz"&&(await teacher(db,a))!==r.asatidz_id)invalid(403,"Jurnal hanya untuk jadwal sendiri");
 if(at&&isoDay(at)!==r.hari)invalid(400,"Tanggal tidak sesuai hari jadwal");
 return r;
}
type K="jurnal"|"capaian"|"catatan"|"penugasan";
const schema:Record<K,{table:string;columns:string[];order:string}>={
 jurnal:{table:"jurnal_pembelajaran",columns:["jadwal_id","tanggal","topik","tujuan","kegiatan","metode","materi","evaluasi","kendala"],order:"tanggal DESC,diubah DESC"},
 capaian:{table:"capaian_santri",columns:["santri_id","kelas_id","semester_id","tanggal","bidang","target","capaian","perkembangan","catatan"],order:"tanggal DESC,diubah DESC"},
 catatan:{table:"catatan_kesiswaan",columns:["santri_id","kelas_id","semester_id","tanggal","kategori","uraian","tindak_lanjut","status"],order:"tanggal DESC,diubah DESC"},
 penugasan:{table:"asatidz_penugasan",columns:["asatidz_id","kelas_id","semester_id","wali_kelas","aktif"],order:"dibuat DESC"}
};
function normalize(kind:K,data:Record<string,any>):Record<string,any>{
 for(const col of Object.keys(data))if(!schema[kind].columns.includes(col))invalid(400,"Kolom tidak dikenal: "+col);
 if(kind==="penugasan")return {asatidz_id:uuid(data.asatidz_id),kelas_id:uuid(data.kelas_id),semester_id:uuid(data.semester_id),wali_kelas:data.wali_kelas===true,aktif:data.aktif!==false};
 if(kind==="jurnal")return {jadwal_id:uuid(data.jadwal_id),tanggal:dt(data.tanggal),topik:txt(data.topik,"Topik",240),tujuan:txt(data.tujuan??"","Tujuan",4000,false),kegiatan:txt(data.kegiatan??"","Kegiatan",6000,false),metode:txt(data.metode??"","Metode",160,false),materi:txt(data.materi??"","Materi",6000,false),evaluasi:txt(data.evaluasi??"","Evaluasi",4000,false),kendala:txt(data.kendala??"","Kendala",4000,false)};
 const core={santri_id:uuid(data.santri_id),kelas_id:uuid(data.kelas_id),semester_id:uuid(data.semester_id),tanggal:dt(data.tanggal)};
 if(kind==="capaian")return {...core,bidang:sel(data.bidang,PROGRESS_AREAS,"Bidang"),target:txt(data.target,"Target",300),capaian:txt(data.capaian??"","Capaian",600,false),perkembangan:sel(data.perkembangan??"Proses",PROGRESS_STATES,"Perkembangan"),catatan:txt(data.catatan??"","Catatan",4000,false)};
 return {...core,kategori:sel(data.kategori,GUIDANCE_TYPES,"Kategori"),uraian:txt(data.uraian,"Uraian",6000),tindak_lanjut:txt(data.tindak_lanjut??"","Tindak lanjut",4000,false),status:sel(data.status??"Proses",GUIDANCE_STATES,"Status")};
}
async function validate(db:DB,a:Actor,kind:K,record:any){
 if(kind==="penugasan"){
  manager(a);await semester(db,record.semester_id);
  await one(db,"SELECT 1 FROM kelas WHERE id=$1"+(scopedJenjang(a)?" AND jenjang_id='"+scopedJenjang(a)+"'":""),[record.kelas_id],"Kelas");
  await one(db,"SELECT 1 FROM asatidz WHERE id=$1 AND aktif",[record.asatidz_id],"Asatidz aktif");return;
 }
 if(kind==="jurnal"){await teaching(db,a,record.jadwal_id,record.tanggal);return}
 const s=await classroom(db,a,record.kelas_id,record.semester_id,record.tanggal);
 await enrolled(db,record.santri_id,record.kelas_id,s,record.tanggal);
}
async function oldAccess(db:DB,a:Actor,kind:K,old:any){
 if(kind==="penugasan"){manager(a);if(scopedJenjang(a)){const x=await db.query("SELECT 1 FROM kelas WHERE id=$1 AND jenjang_id=$2",[old.kelas_id,scopedJenjang(a)]);if(!x.rowCount)invalid(403,"Penugasan di luar jenjang.");}return;}
 if(kind==="jurnal")return teaching(db,a,old.jadwal_id,dateVal(old.tanggal)??undefined);
 return classroom(db,a,old.kelas_id,old.semester_id,dateVal(old.tanggal)??undefined);
}
async function save(db:DB,a:Actor,kind:K,b:any,key?:string){
 const conf=schema[kind],v=normalize(kind,b);
 const old=key?await one(db,"SELECT * FROM "+conf.table+" WHERE id=$1",[uuid(key)],"Data"):null;
 if(old)await oldAccess(db,a,kind,old);await validate(db,a,kind,v);
 const fields=Object.keys(v),values=Object.values(v);
 if(kind!=="penugasan"){fields.push("dicatat_oleh");values.push(a.id);fields.push("diubah");values.push(new Date())}
 const result=old?await db.query("UPDATE "+conf.table+" SET "+fields.map((c,i)=>c+"=$"+(i+1)).join(",")+" WHERE id=$"+(fields.length+1)+" RETURNING id",[...values,key]):await db.query("INSERT INTO "+conf.table+"("+fields.join(",")+") VALUES("+fields.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id",values);
 await audit(db,a,old?"ubah":"tambah",kind,result.rows[0].id,{fields:fields.filter(f=>!["catatan","uraian","tindak_lanjut"].includes(f))});
 return respond({ok:true,id:result.rows[0].id},old?200:201);
}
async function drop(db:DB,a:Actor,kind:K,key:string){
 const old=await one(db,"SELECT * FROM "+schema[kind].table+" WHERE id=$1",[uuid(key)],"Data");
 await oldAccess(db,a,kind,old);
 await db.query("DELETE FROM "+schema[kind].table+" WHERE id=$1",[key]);await audit(db,a,"hapus",kind,key);
 return respond({ok:true});
}
async function list(db:DB,a:Actor,kind:K,u:URL,key?:string){
 const conf=schema[kind],where:string[]=[],args:any[]=[];
 if(key){args.push(uuid(key));where.push("t.id=$"+args.length)}
 for(const field of ["kelas_id","semester_id","santri_id"]){
  const v=u.searchParams.get(field);
  if(!v||field==="santri_id"&&!["capaian","catatan"].includes(kind))continue;
  args.push(uuid(v));
  where.push((kind==="jurnal"?"j.": "t.")+field+"=$"+args.length);
 }
 if(a.role==="asatidz"){
  const tid=await teacher(db,a);args.push(tid);const p="$"+args.length;
  if(kind==="penugasan")where.push("t.asatidz_id="+p);
  else if(kind==="jurnal")where.push("j.asatidz_id="+p);
  else where.push("(EXISTS(SELECT 1 FROM asatidz_penugasan x WHERE x.asatidz_id="+p+" AND x.kelas_id=t.kelas_id AND x.semester_id=t.semester_id AND x.aktif AND x.wali_kelas) OR EXISTS(SELECT 1 FROM jadwal_pelajaran x WHERE x.asatidz_id="+p+" AND x.kelas_id=t.kelas_id AND x.semester_id=t.semester_id AND x.aktif))");
 }
 const scope=scopedJenjang(a);
 if(scope){
  args.push(scope);
  where.push(kind==="jurnal"?"EXISTS(SELECT 1 FROM kelas cl WHERE cl.id=j.kelas_id AND cl.jenjang_id=$"+args.length+")":"EXISTS(SELECT 1 FROM kelas cl WHERE cl.id=t.kelas_id AND cl.jenjang_id=$"+args.length+")");
 }
 const join=kind==="jurnal"?" JOIN jadwal_pelajaran j ON j.id=t.jadwal_id":"";
 const clause=where.length?" WHERE "+where.join(" AND "):"";
 const total=Number((await db.query("SELECT count(*)::integer AS n FROM "+conf.table+" t"+join+clause,args)).rows[0].n);
 const page=Math.min(1000,Math.max(1,Number(u.searchParams.get("page"))||1)),size=Math.min(100,Math.max(1,Number(u.searchParams.get("size"))||50));
 const order=conf.order.split(",").map(x=>"t."+x.trim()).join(",");
 const items=(await db.query("SELECT t.* FROM "+conf.table+" t"+join+clause+" ORDER BY "+order+" LIMIT "+size+" OFFSET "+((page-1)*size),args)).rows;
 if(key){if(!items.length)invalid(404,"Data tidak ditemukan");return respond({item:items[0]})}
 return respond({items,total,page,size});
}
async function accountList(db:DB,a:Actor,kind:"akun-asatidz"|"akun-wali"){
 admin(a);const tab=kind==="akun-asatidz"?"asatidz_akun":"wali_akun";
 const field=kind==="akun-asatidz"?"asatidz_id":"wali_id";
 const reference=kind==="akun-asatidz"?"asatidz":"wali_santri";
 const items=(await db.query("SELECT t.*,u.username,u.display_name,p.nama FROM "+tab+" t JOIN users u ON u.id=t.user_id JOIN "+reference+" p ON p.id=t."+field+" ORDER BY u.display_name LIMIT 1000")).rows;
 return respond({items,total:items.length});
}
async function accountSave(db:DB,a:Actor,kind:"akun-asatidz"|"akun-wali",b:any){
 admin(a);const user=uid(b.user_id),foreign=uuid(kind==="akun-asatidz"?b.asatidz_id:b.wali_id);
 const role=kind==="akun-asatidz"?"asatidz":"wali";
 const col=kind==="akun-asatidz"?"asatidz_id":"wali_id",tab=kind==="akun-asatidz"?"asatidz_akun":"wali_akun",ref=kind==="akun-asatidz"?"asatidz":"wali_santri";
 await one(db,"SELECT 1 FROM users WHERE id=$1 AND role=$2 AND active",[user,role],"Akun aktif dengan peran "+role);
 await one(db,"SELECT 1 FROM "+ref+" WHERE id=$1 AND aktif",[foreign],"Identitas aktif");
 await db.query("INSERT INTO "+tab+"(user_id,"+col+") VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET "+col+"=excluded."+col,[user,foreign]);
 await audit(db,a,"pemetaan",kind,user,{[col]:foreign});return respond({ok:true});
}
async function accountDelete(db:DB,a:Actor,kind:"akun-asatidz"|"akun-wali",key:string){
 admin(a);const tbl=kind==="akun-asatidz"?"asatidz_akun":"wali_akun",user=uid(key);
 const res=await db.query("DELETE FROM "+tbl+" WHERE user_id=$1 RETURNING user_id",[user]);
 if(!res.rowCount)invalid(404,"Pemetaan tidak ditemukan");
 await audit(db,a,"hapus-pemetaan",kind,user);return respond({ok:true});
}
async function meta(db:DB,a:Actor){
 const tid=a.role==="asatidz"?await teacher(db,a):null;
 const semesters=(await db.query("SELECT s.id,s.nomor,s.tahun_ajaran_id,t.nama AS tahun_ajaran,s.mulai,s.selesai,s.aktif FROM semester s JOIN tahun_ajaran t ON t.id=s.tahun_ajaran_id ORDER BY t.nama DESC,s.nomor")).rows;
 const scope=scopedJenjang(a);
 const classes=scope?(await db.query("SELECT id,nama,jenjang_id FROM kelas WHERE aktif AND jenjang_id=$1 ORDER BY urutan,nama",[scope])).rows:tid?(await db.query("SELECT DISTINCT c.id,c.nama,c.jenjang_id FROM kelas c WHERE EXISTS(SELECT 1 FROM asatidz_penugasan p WHERE p.kelas_id=c.id AND p.asatidz_id=$1 AND p.aktif AND p.wali_kelas) OR EXISTS(SELECT 1 FROM jadwal_pelajaran j WHERE j.kelas_id=c.id AND j.asatidz_id=$1 AND j.aktif) ORDER BY c.jenjang_id,c.nama",[tid])).rows:(await db.query("SELECT id,nama,jenjang_id FROM kelas WHERE aktif ORDER BY jenjang_id,urutan,nama")).rows;
 const query="SELECT j.id,j.kelas_id,j.semester_id,j.asatidz_id,j.hari,j.mulai,j.selesai,c.nama AS kelas,m.nama AS mapel FROM jadwal_pelajaran j JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id WHERE j.aktif";
 const schedules=(await db.query(query+(scope?" AND c.jenjang_id=$1":tid?" AND j.asatidz_id=$1":"")+" ORDER BY j.hari,j.mulai LIMIT 3000",scope?[scope]:tid?[tid]:[])).rows;
 const people=scope?(await db.query("SELECT DISTINCT st.id,st.nama,st.nis FROM santri_master st JOIN riwayat_pendidikan r ON r.santri_id=st.id JOIN kelas c ON c.id=r.kelas_id WHERE st.aktif AND c.jenjang_id=$1 ORDER BY st.nama LIMIT 5000",[scope])).rows:isLearningEditor(a.role)?(await db.query("SELECT id,nama,nis FROM santri_master WHERE aktif ORDER BY nama LIMIT 5000")).rows:tid?(await db.query("SELECT DISTINCT st.id,st.nama,st.nis FROM santri_master st JOIN riwayat_pendidikan r ON r.santri_id=st.id WHERE EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN semester s ON s.id=p.semester_id WHERE p.asatidz_id=$1 AND p.kelas_id=r.kelas_id AND s.tahun_ajaran_id=r.tahun_ajaran_id AND p.aktif AND p.wali_kelas) OR EXISTS(SELECT 1 FROM jadwal_pelajaran j JOIN semester s ON s.id=j.semester_id WHERE j.asatidz_id=$1 AND j.kelas_id=r.kelas_id AND s.tahun_ajaran_id=r.tahun_ajaran_id AND j.aktif) ORDER BY st.nama LIMIT 5000",[tid])).rows:[];
 const teachers=scope?(await db.query("SELECT DISTINCT a.id,a.nama FROM asatidz a WHERE a.aktif AND (EXISTS(SELECT 1 FROM jadwal_pelajaran j JOIN kelas c ON c.id=j.kelas_id WHERE j.asatidz_id=a.id AND c.jenjang_id=$1) OR EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas c ON c.id=p.kelas_id WHERE p.asatidz_id=a.id AND c.jenjang_id=$1) OR EXISTS(SELECT 1 FROM kepala_jenjang k WHERE k.asatidz_id=a.id AND k.aktif AND k.jenjang_id=$1)) ORDER BY a.nama LIMIT 3000",[scope])).rows:isLearningEditor(a.role)?(await db.query("SELECT id,nama FROM asatidz WHERE aktif ORDER BY nama LIMIT 3000")).rows:[];
 const guardians=a.role==="admin"?(await db.query("SELECT id,nama FROM wali_santri WHERE aktif ORDER BY nama LIMIT 3000")).rows:[];
 const accounts=a.role==="admin"?(await db.query("SELECT id,username,display_name,role,active FROM users WHERE role IN ('asatidz','wali') ORDER BY display_name LIMIT 500")).rows:[];
 return respond({semesters,kelas:classes,jadwal:schedules,santri:people,asatidz:teachers,wali:guardians,pengguna:accounts,role:a.role});
}
async function roster(db:DB,a:Actor,u:URL){
 const kelas=uuid(u.searchParams.get("kelas_id")),semId=uuid(u.searchParams.get("semester_id")),date=dt(u.searchParams.get("tanggal"));
 const s=await classroom(db,a,kelas,semId,date);
 const items=(await db.query("SELECT DISTINCT ON(st.id) st.id,st.nama,st.nis,p.status,p.catatan FROM riwayat_pendidikan r JOIN santri_master st ON st.id=r.santri_id LEFT JOIN presensi_harian p ON p.santri_id=r.santri_id AND p.kelas_id=$1 AND p.semester_id=$2 AND p.tanggal=$4::date WHERE r.kelas_id=$1 AND r.tahun_ajaran_id=$3 AND (r.tanggal_masuk IS NULL OR r.tanggal_masuk<=$4::date) AND (r.tanggal_keluar IS NULL OR r.tanggal_keluar>=$4::date) AND (r.status='Aktif' OR r.tanggal_keluar IS NOT NULL) ORDER BY st.id,r.dibuat DESC",[kelas,semId,s.tahun_ajaran_id,date])).rows.sort((x:any,y:any)=>String(x.nama).localeCompare(String(y.nama),"id"));
 return respond({kelas_id:kelas,semester_id:semId,tanggal:date,items});
}
async function attendance(db:DB,a:Actor,b:any){
 const kelas=uuid(b.kelas_id),semId=uuid(b.semester_id),date=dt(b.tanggal);
 const sem=await classroom(db,a,kelas,semId,date);
 if(!Array.isArray(b.items)||b.items.length<1||b.items.length>400)invalid(400,"Presensi harus 1–400 santri");
 const seen=new Set<string>();
 for(const item of b.items){
  const sid=uuid(item?.santri_id),status=sel(item?.status,PRESENCE_STATUSES,"Kehadiran"),note=txt(item?.catatan??"","Catatan",400,false);
  if(seen.has(sid))invalid(400,"Santri duplikat");seen.add(sid);
  await enrolled(db,sid,kelas,sem,date);
  await db.query("INSERT INTO presensi_harian(santri_id,kelas_id,semester_id,tanggal,status,catatan,dicatat_oleh) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(santri_id,kelas_id,semester_id,tanggal) DO UPDATE SET status=excluded.status,catatan=excluded.catatan,dicatat_oleh=excluded.dicatat_oleh,diubah=now()",[sid,kelas,semId,date,status,note,a.id]);
 }
 await audit(db,a,"presensi-massal","presensi-harian",null,{kelas_id:kelas,semester_id:semId,tanggal:date,jumlah:seen.size});
 return respond({ok:true,saved:seen.size});
}
async function recap(db:DB,a:Actor,u:URL){
 const kelas=uuid(u.searchParams.get("kelas_id")),semId=uuid(u.searchParams.get("semester_id"));
 const s=await classroom(db,a,kelas,semId);
 const from=u.searchParams.get("mulai"),to=u.searchParams.get("selesai");
 const start=from?dt(from):dateVal(s.mulai)??dateVal(s.tahun_mulai)??"1900-01-01";
 const end=to?dt(to):dateVal(s.selesai)??dateVal(s.tahun_selesai)??"2099-12-31";
 if(start>end)invalid(400,"Rentang tanggal terbalik");
 const classInfo=(await db.query("SELECT nama,jenjang_id FROM kelas WHERE id=$1",[kelas])).rows[0];
 const people=(await db.query("SELECT st.id AS santri_id,st.nama,st.nis,count(p.id)::integer AS dicatat,count(p.id) FILTER(WHERE p.status='Hadir')::integer AS hadir,count(p.id) FILTER(WHERE p.status='Sakit')::integer AS sakit,count(p.id) FILTER(WHERE p.status='Izin')::integer AS izin,count(p.id) FILTER(WHERE p.status='Alpa')::integer AS alpa FROM (SELECT DISTINCT santri_id FROM riwayat_pendidikan WHERE kelas_id=$1 AND tahun_ajaran_id=$5) r JOIN santri_master st ON st.id=r.santri_id LEFT JOIN presensi_harian p ON p.santri_id=st.id AND p.kelas_id=$1 AND p.semester_id=$2 AND p.tanggal BETWEEN $3 AND $4 GROUP BY st.id,st.nama,st.nis ORDER BY st.nama",[kelas,semId,start,end,s.tahun_ajaran_id])).rows;
 const days=(await db.query("SELECT count(DISTINCT tanggal)::integer AS n FROM presensi_harian WHERE kelas_id=$1 AND semester_id=$2 AND tanggal BETWEEN $3 AND $4",[kelas,semId,start,end])).rows[0].n;
 const journals=(await db.query("SELECT count(*)::integer AS n FROM jurnal_pembelajaran p JOIN jadwal_pelajaran j ON j.id=p.jadwal_id WHERE j.kelas_id=$1 AND j.semester_id=$2 AND p.tanggal BETWEEN $3 AND $4",[kelas,semId,start,end])).rows[0].n;
 const outcomes=(await db.query("SELECT bidang,count(*)::integer AS n FROM capaian_santri WHERE kelas_id=$1 AND semester_id=$2 AND tanggal BETWEEN $3 AND $4 GROUP BY bidang",[kelas,semId,start,end])).rows;
 const guidance=(await db.query("SELECT kategori,count(*)::integer AS n FROM catatan_kesiswaan WHERE kelas_id=$1 AND semester_id=$2 AND tanggal BETWEEN $3 AND $4 GROUP BY kategori",[kelas,semId,start,end])).rows;
 return respond({kelas:classInfo,semester:s,mulai:start,selesai:end,hari_tercatat:days,jumlah_jurnal:journals,peserta:people,capaian:outcomes,catatan:guidance});
}
async function excelRecap(db:DB,a:Actor,u:URL):Promise<Response>{
 const res=await recap(db,a,u),data=await res.json() as {kelas:{nama:string;jenjang_id:string};semester:{nomor:number;tahun_ajaran:string};mulai:string;selesai:string;hari_tercatat:number;jumlah_jurnal:number;peserta:{nama:string;nis:string|null;dicatat:number;hadir:number;sakit:number;izin:number;alpa:number}[]};
 const {default:ExcelJS}=await import("exceljs");
 const book=new ExcelJS.Workbook();book.creator="Madrasah Diniyah Bani Husen";
 const sheet=book.addWorksheet("Rekap Pembelajaran",{views:[{state:"frozen",ySplit:4}]});
 sheet.addRow(["REKAP KEHADIRAN DAN PERKEMBANGAN — MADRASAH DINIYAH BANI HUSEN"]);
 sheet.mergeCells(1,1,1,9);
 sheet.addRow(["Kelas: "+data.kelas.nama+" ("+data.kelas.jenjang_id+")","Semester "+data.semester.nomor+" · "+data.semester.tahun_ajaran,"Periode: "+data.mulai+" s.d. "+data.selesai]);
 sheet.addRow(["Hari tercatat: "+data.hari_tercatat,"Jurnal mengajar: "+data.jumlah_jurnal]);
 sheet.addRow(["No.","Nama Santri","NIS","Hari Dicatat","Hadir","Sakit","Izin","Alpa","Persentase Hadir"]);
 for(const [i,p] of data.peserta.entries())sheet.addRow([i+1,p.nama,p.nis??"",p.dicatat,p.hadir,p.sakit,p.izin,p.alpa,p.dicatat?Math.round(p.hadir*10000/p.dicatat)/100:0]);
 sheet.getRow(1).font={bold:true,size:13};sheet.getRow(4).font={bold:true,color:{argb:"FFFFFFFF"}};
 sheet.getRow(4).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF18533A"}};
 sheet.getColumn(2).width=34;for(let c=3;c<=9;c++)sheet.getColumn(c).width=18;
 for(let r=5;r<=4+data.peserta.length;r++)sheet.getCell(r,9).numFmt='0.00"%"';
 const buf=await book.xlsx.writeBuffer();
 return new Response(new Uint8Array(buf),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="rekap-pembelajaran-diniyah.xlsx"',"Cache-Control":"private, no-store"}});
}
async function studentReport(db:DB,a:Actor,santri:string,u:URL){
 const key=uuid(santri),kelas=uuid(u.searchParams.get("kelas_id")),semId=uuid(u.searchParams.get("semester_id"));
 const sem=await classroom(db,a,kelas,semId);
 const belongs=(await db.query("SELECT 1 FROM riwayat_pendidikan WHERE santri_id=$1 AND kelas_id=$2 AND tahun_ajaran_id=$3 LIMIT 1",[key,kelas,sem.tahun_ajaran_id])).rowCount;
 if(!belongs)invalid(404,"Santri tidak tercatat pada kelas ini");
 const person=await one(db,"SELECT id,nama,nis FROM santri_master WHERE id=$1",[key],"Santri");
 const presence=(await db.query("SELECT status,count(*)::integer AS jumlah FROM presensi_harian WHERE santri_id=$1 AND kelas_id=$2 AND semester_id=$3 GROUP BY status",[key,kelas,semId])).rows;
 const outcomes=(await db.query("SELECT tanggal,bidang,target,capaian,perkembangan,catatan FROM capaian_santri WHERE santri_id=$1 AND kelas_id=$2 AND semester_id=$3 ORDER BY tanggal DESC LIMIT 100",[key,kelas,semId])).rows;
 const notes=(await db.query("SELECT tanggal,kategori,uraian,tindak_lanjut,status FROM catatan_kesiswaan WHERE santri_id=$1 AND kelas_id=$2 AND semester_id=$3 ORDER BY tanggal DESC LIMIT 100",[key,kelas,semId])).rows;
 return respond({santri:person,kelas_id:kelas,semester:sem,kehadiran:presence,capaian:outcomes,catatan:notes});
}
export async function handleLearningApi(r:Request):Promise<Response>{
 const u=new URL(r.url),parts=u.pathname.replace(/^\/api\/pembelajaran\/?/,"").split("/").filter(Boolean),method=r.method.toUpperCase();
 try{
  const a=await actor(r);if(method!=="GET")origin(r);
  if(method==="GET"&&parts.length===1&&parts[0]==="meta")return await meta(pool as DB,a);
  if(method==="GET"&&parts.length===1&&parts[0]==="daftar-hadir")return await roster(pool as DB,a,u);
  if(method==="POST"&&parts.length===1&&parts[0]==="daftar-hadir"){const b=await input(r);return await transaction(db=>attendance(db as DB,a,b))}
  if(method==="GET"&&parts.length===1&&parts[0]==="rekap")return await (u.searchParams.get("xlsx")==="1"?excelRecap(pool as DB,a,u):recap(pool as DB,a,u));
  if(method==="GET"&&parts.length===2&&parts[0]==="profil")return await studentReport(pool as DB,a,parts[1],u);
  if(["akun-asatidz","akun-wali"].includes(parts[0])&&parts.length<=2){
   const k=parts[0] as "akun-asatidz"|"akun-wali";
   if(method==="GET"&&parts.length===1)return await accountList(pool as DB,a,k);
   if(method==="POST"&&parts.length===1){const b=await input(r);return await transaction(db=>accountSave(db as DB,a,k,b))}
   if(method==="DELETE"&&parts.length===2)return await transaction(db=>accountDelete(db as DB,a,k,parts[1]));
   return await invalid(405,"Metode tidak didukung");
  }
  const k=parts[0] as K;
  if(!Object.hasOwn(schema,k)||parts.length>2)invalid(404,"Halaman tidak ditemukan");
  if(method==="GET")return await list(pool as DB,a,k,u,parts[1]);
  if(method==="POST"&&parts.length===1){const b=await input(r);return await transaction(db=>save(db as DB,a,k,b))}
  if(method==="PATCH"&&parts.length===2){const b=await input(r);return await transaction(db=>save(db as DB,a,k,b,parts[1]))}
  if(method==="DELETE"&&parts.length===2)return await transaction(db=>drop(db as DB,a,k,parts[1]));
  return await invalid(405,"Metode tidak didukung");
 }catch(e){
  if(e instanceof Err)return respond({error:e.message},e.status);
  if(e instanceof Error&&e.message==="JENJANG_FORBIDDEN")return respond({error:"Data di luar jenjang Anda"},403);
  const db=dbErrorReply(e,"Data yang sama sudah tercatat.");if(db)return respond({error:db.error},db.status);
  console.error("learning-api:",e instanceof Error?e.message:String(e));
  return respond({error:"Kesalahan server pembelajaran"},500);
 }
}
