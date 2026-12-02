import "server-only";
import {pool} from "./db";
import {getActor,canWriteMaster,canManageSettings,scopedJenjang,type Actor,type SchoolRole} from "./school-auth";
import type {PoolClient} from "pg";

type Kind = "text"|"date"|"bool"|"integer"|"choice"|"uuid"|"email"|"time";
type Field = {name:string;label:string;kind:Kind;required?:boolean;max?:number;options?:string[]};
type Resource = {table:string;fields:Field[];order:string;read:SchoolRole[];write:SchoolRole[];exportable?:boolean};
const staff:SchoolRole[]=["admin","kepala_madrasah","operator"];
const managers:SchoolRole[]=["admin","kepala_madrasah"];
const academics:SchoolRole[]=["admin","kepala_madrasah","operator","bendahara","asatidz"];
const financeRead:SchoolRole[]=["admin","kepala_madrasah","operator","bendahara"];
const f=(name:string,label:string,kind:Kind,required=false,max?:number,options?:string[]):Field=>({name,label,kind,required,max,options});
export const RESOURCES:Record<string,Resource>={
 "jenjang":{table:"jenjang",order:"urutan,nama",read:academics,write:managers,fields:[
   f("nama","Nama jenjang","text",true,70),f("urutan","Urutan","integer",true),f("aktif","Aktif","bool",true)]},
 "tahun-ajaran":{table:"tahun_ajaran",order:"nama DESC",read:academics,write:managers,fields:[
   f("nama","Tahun ajaran","text",true,35),f("mulai","Tanggal mulai","date"),f("selesai","Tanggal selesai","date"),f("aktif","Tahun berjalan","bool",true)]},
 "semester":{table:"semester",order:"tahun_ajaran_id DESC,nomor",read:academics,write:managers,fields:[
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),f("nomor","Semester","choice",true,undefined,["1","2"]),
   f("mulai","Mulai","date"),f("selesai","Selesai","date"),f("aktif","Semester berjalan","bool",true)]},
 "kelas":{table:"kelas",order:"jenjang_id,urutan,nama",read:academics,write:staff,fields:[
   f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),f("nama","Nama kelas","text",true,60),
   f("urutan","Urutan","integer",true),f("aktif","Aktif","bool",true)]},
 "santri":{table:"santri_master",order:"nama",read:financeRead,write:staff,exportable:true,fields:[
   f("nis","NIS","text",false,40),f("nama","Nama santri","text",true,120),
   f("jenis_kelamin","Jenis kelamin","choice",true,undefined,["L","P"]),
   f("tempat_lahir","Tempat lahir","text",false,100),f("tanggal_lahir","Tanggal lahir","date"),
   f("alamat","Alamat","text",false,500),f("aktif","Aktif","bool",true)]},
 "wali":{table:"wali_santri",order:"nama",read:staff,write:staff,exportable:true,fields:[
   f("nama","Nama wali","text",true,120),f("telepon","No. HP","text",false,30),
   f("alamat","Alamat","text",false,500),f("pekerjaan","Pekerjaan","text",false,120),
   f("aktif","Aktif","bool",true)]},
 "asatidz":{table:"asatidz",order:"nama",read:staff,write:staff,exportable:true,fields:[
   f("nama","Nama asatidz","text",true,120),f("nomor_induk","Nomor induk","text",false,50),
   f("telepon","No. HP","text",false,30),f("alamat","Alamat","text",false,500),f("aktif","Aktif","bool",true)]},
 "mata-pelajaran":{table:"mata_pelajaran",order:"jenjang_id,urutan,nama",read:academics,write:staff,fields:[
   f("kode","Kode mapel","text",true,24),f("nama","Nama mata pelajaran","text",true,120),
   f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),
   f("deskripsi","Deskripsi","text",false,1000),f("urutan","Urutan","integer",true),
   f("aktif","Aktif","bool",true)]},
 "kurikulum":{table:"kurikulum",order:"tahun_ajaran_id DESC,jenjang_id,nama",read:academics,write:managers,fields:[
   f("nama","Nama kurikulum","text",true,120),f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),f("keterangan","Keterangan","text",false,1000),
   f("aktif","Aktif","bool",true)]},
 "alokasi-mapel":{table:"kurikulum_mapel",order:"kurikulum_id,kelas_id,urutan",read:academics,write:staff,fields:[
   f("kurikulum_id","Kurikulum","uuid",true),f("mata_pelajaran_id","Mata pelajaran","uuid",true),
   f("kelas_id","Kelas","uuid",true),f("jam_per_minggu","Jam per minggu","integer",true),
   f("urutan","Urutan","integer",true)]},
 "jadwal":{table:"jadwal_pelajaran",order:"hari,mulai,kelas_id",read:academics,write:staff,fields:[
   f("kelas_id","Kelas","uuid",true),f("mata_pelajaran_id","Mata pelajaran","uuid",true),
   f("asatidz_id","Asatidz","uuid",true),f("semester_id","Semester","uuid",true),
   f("hari","Hari","choice",true,undefined,["1","2","3","4","5","6","7"]),
   f("mulai","Jam mulai","time",true),f("selesai","Jam selesai","time",true),
   f("ruang","Ruang / tempat","text",false,80),f("aktif","Aktif","bool",true)]},
 "kalender":{table:"kalender_akademik",order:"mulai DESC,judul",read:academics,write:staff,fields:[
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),f("semester_id","Semester","uuid"),
   f("jenjang_id","Jenjang","choice",false,undefined,["ula","wustho"]),
   f("judul","Judul kegiatan","text",true,160),
   f("kategori","Kategori","choice",true,undefined,["Kegiatan","Ujian","Libur","Rapat","Penerimaan","Lainnya"]),
   f("mulai","Tanggal mulai","date",true),f("selesai","Tanggal selesai","date",true),
   f("keterangan","Keterangan","text",false,1000)]},
 "riwayat":{table:"riwayat_pendidikan",order:"dibuat DESC",read:staff,write:staff,fields:[
   f("santri_id","Santri","uuid",true),f("kelas_id","Kelas","uuid",true),
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),
   f("tanggal_masuk","Tanggal masuk","date"),f("tanggal_keluar","Tanggal keluar","date"),
   f("status","Status","choice",true,undefined,["Aktif","Naik Kelas","Lulus","Pindah","Nonaktif"]),
   f("catatan","Catatan","text",false,500)]}
};
class ApiError extends Error {constructor(public status:number,message:string){super(message);}}
function error(status:number,message:string):never {throw new ApiError(status,message);}
const json=(value:unknown,status=200):Response=>Response.json(value,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function object(v:unknown):Record<string,unknown> {if(!v||typeof v!=="object"||Array.isArray(v))error(400,"Objek JSON wajib diisi.");return v as Record<string,unknown>;}
function text(v:unknown,max=120,required=false):string|null {
 if(v===null||v===undefined||v==="") {if(required)error(400,"Kolom wajib belum diisi.");return null;}
 if(typeof v!=="string")error(400,"Kolom teks tidak valid.");
 const s=(v as string).trim().replace(/\s+/g," ");
 if(s.length>max)error(400,"Teks melebihi "+max+" karakter.");
 if(required&&!s)error(400,"Kolom wajib belum diisi.");
 return s||null;
}
const validDate=(v:unknown):string|null=>{
 if(v===null||v===undefined||v==="")return null;
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))error(400,"Tanggal harus YYYY-MM-DD.");
 const s=v as string,d=new Date(s+"T00:00:00Z");
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==s)error(400,"Tanggal kalender tidak valid.");
 return s;
};
function validateField(field:Field,raw:unknown):unknown {
 if(field.kind==="bool") {
   if(raw===true||raw===false)return raw;
   if(raw==="true"||raw==="1"||raw===1)return true;
   if(raw==="false"||raw==="0"||raw===0)return false;
   if(raw===null||raw===undefined||raw==="")return false;
   error(400,field.label+" tidak valid.");
 }
 if(field.kind==="integer") {
   const n=Number(raw);
   if(!Number.isInteger(n)||n<0||n>10000)error(400,field.label+" harus angka bulat 0–10000.");
   return n;
 }
 if(field.kind==="date")return validDate(raw);
 if(field.kind==="time") {
   if(typeof raw!=="string" || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(raw))error(400,field.label+" harus HH:MM.");
   return raw;
 }
 if(field.kind==="uuid") {
   if((raw===null||raw===undefined||raw==="")&&!field.required)return null;
   if(typeof raw!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(raw))error(400,field.label+" belum dipilih.");
   return raw;
 }
 if(field.kind==="choice") {
   if((raw===null||raw===undefined||raw==="")&&!field.required)return null;
   const value=String(raw??"");
   if(!field.options?.includes(value))error(400,field.label+" tidak valid.");
   return ["nomor","hari"].includes(field.name)?Number(value):value;
 }
 const s=text(raw,field.max??120,field.required);
 if(field.kind==="email" && s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))error(400,"Format email tidak valid.");
 return s;
}
function normalize(resource:string,data:Record<string,unknown>,creating:boolean):Record<string,unknown> {
 const out:Record<string,unknown>={};
 const allowed=RESOURCES[resource].fields;
 for(const key of Object.keys(data))if(!allowed.some(f=>f.name===key))error(400,"Kolom tidak dikenali: "+key);
 for(const field of allowed) {
   if(!Object.hasOwn(data,field.name)){
     if(creating && field.required && field.kind!=="bool" && field.kind!=="integer")error(400,field.label+" wajib diisi.");
     if(creating && field.kind==="bool")out[field.name]=true;
     if(creating && field.kind==="integer")out[field.name]=0;
     continue;
   }
   out[field.name]=validateField(field,data[field.name]);
   if(field.required && out[field.name]===null)error(400,field.label+" wajib diisi.");
 }
 if(!Object.keys(out).length)error(400,"Tidak ada data untuk disimpan.");
 return out;
}
function sameOrigin(request:Request) {
 const origin=request.headers.get("origin");
 if(origin) {if(origin!==new URL(request.url).origin)error(403,"Asal permintaan ditolak.");return;}
 const site=request.headers.get("sec-fetch-site");
 if(site!=="same-origin"&&site!=="none")error(403,"Asal permintaan ditolak.");
}
async function actorFor(request:Request):Promise<Actor> {
 const user=await getActor(request.headers.get("cookie")??"");
 if(!user)error(401,"Silakan masuk terlebih dahulu.");
 return user;
}
function authorize(actor:Actor,roles:SchoolRole[]) {if(!roles.includes(actor.role))error(403,"Anda tidak memiliki izin.");}
function scopePredicate(key:string,scope:string,alias="t"):string {
 const c=alias+".";
 const v="'"+scope+"'";
 switch(key){
 case "jenjang":return c+"id="+v;
 case "kelas":case "mata-pelajaran":case "kurikulum":return c+"jenjang_id="+v;
 case "santri":return "EXISTS(SELECT 1 FROM riwayat_pendidikan r JOIN kelas cl ON cl.id=r.kelas_id WHERE r.santri_id="+c+"id AND r.status='Aktif' AND cl.jenjang_id="+v+")";
 case "wali":return "EXISTS(SELECT 1 FROM santri_wali sw JOIN riwayat_pendidikan r ON r.santri_id=sw.santri_id JOIN kelas cl ON cl.id=r.kelas_id WHERE sw.wali_id="+c+"id AND r.status='Aktif' AND cl.jenjang_id="+v+")";
 case "asatidz":return "(EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas cl ON cl.id=p.kelas_id WHERE p.asatidz_id="+c+"id AND cl.jenjang_id="+v+") OR EXISTS(SELECT 1 FROM kepala_jenjang kj WHERE kj.asatidz_id="+c+"id AND kj.aktif AND kj.jenjang_id="+v+"))";
 case "alokasi-mapel":case "jadwal":case "riwayat":return "EXISTS(SELECT 1 FROM kelas cl WHERE cl.id="+c+"kelas_id AND cl.jenjang_id="+v+")";
 case "kalender":return "("+c+"jenjang_id="+v+" OR "+c+"jenjang_id IS NULL)";
 case "tahun-ajaran":case "semester":return "true";
 default:error(403,"Sumber data belum mendukung pembatasan jenjang.");
 }
}
async function scopeRecord(client:PoolClient,actor:Actor,key:string,id:string):Promise<void>{
 const scope=scopedJenjang(actor);if(!scope)return;
 const c=RESOURCES[key];const match=await client.query("SELECT 1 FROM "+c.table+" t WHERE t.id=$1 AND ("+scopePredicate(key,scope)+")",[id]);
 if(!match.rowCount)error(403,"Data di luar jenjang Anda.");
}
async function scopeWrite(client:PoolClient,actor:Actor,key:string,record:Record<string,unknown>):Promise<void>{
 const scope=scopedJenjang(actor);if(!scope)return;
 if(["jenjang","tahun-ajaran","semester","wali","asatidz","riwayat"].includes(key))error(403,"Pengaturan global hanya untuk Admin.");
 if(key==="santri"){if(!record.id)error(403,"Pendaftaran santri baru melalui Admin.");return;}
 let jenjang:string|null=null;
 if(["kelas","mata-pelajaran","kurikulum","kalender"].includes(key))jenjang=String(record.jenjang_id??"");
 else if(["alokasi-mapel","jadwal","riwayat"].includes(key)){
 const x=await client.query("SELECT jenjang_id FROM kelas WHERE id=$1",[record.kelas_id]);
 jenjang=x.rows[0]?.jenjang_id??null;
 }
 if(jenjang!==scope)error(403,"Perubahan di luar jenjang Anda.");
}

async function audit(client:PoolClient,actor:Actor,aksi:string,entitas:string,id:string|null,details:unknown={}) {
 await client.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES ($1,$2,$3,$4,$5)",[actor.id,aksi,entitas,id,JSON.stringify(details)]);
}
async function transaction<T>(fn:(client:PoolClient)=>Promise<T>):Promise<T> {
 const client=await pool.connect();
 try {await client.query("BEGIN");const result=await fn(client);await client.query("COMMIT");return result;}
 catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
function sqlError(e:unknown):never {
 const code=(e as {code?:string}).code;
 if(code==="23505")error(409,"Data duplikat (kode, nama, atau relasi sudah ada).");
 if(code==="23503")error(400,"Data terkait tidak ditemukan atau masih digunakan oleh data lain.");
 if(code==="23P01")error(409,"Jadwal bentrok: kelas atau asatidz sudah memiliki pelajaran pada waktu tersebut.");
 if(code==="23514"||code==="22P02"||code==="22007")error(400,"Nilai tidak sesuai ketentuan.");
 throw e;
}
async function readBody(request:Request):Promise<Record<string,unknown>>{
 const raw=await request.text();
 if(raw.length>30000)error(413,"Data terlalu besar.");
 try{return object(JSON.parse(raw));}catch(e){if(e instanceof ApiError)throw e;error(400,"JSON tidak valid.");}
}
function uuid(id:string):boolean{return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);}
async function getResource(request:Request,actor:Actor,key:string,id?:string):Promise<Response>{
 const config=RESOURCES[key];authorize(actor,config.read);
 if(id && !uuid(id) && !(key==="jenjang" && /^[a-z0-9_-]{1,32}$/.test(id)))error(400,"ID tidak valid.");
 const page=Math.max(1,Math.min(100000,Number(new URL(request.url).searchParams.get("page"))||1));
 const size=Math.min(100,Math.max(1,Number(new URL(request.url).searchParams.get("size"))||50));
 const q=new URL(request.url).searchParams.get("q")?.trim()??"";
 const filter=q&&["santri","wali","asatidz","kelas"].includes(key)?"t.nama ILIKE $1":"";
 const params=filter?["%"+q.slice(0,100)+"%"]:[];
 const scope=scopedJenjang(actor);
 const conditions=[...(filter?[filter]:[]),...(scope?["("+scopePredicate(key,scope)+")"]:[])];
 const where=conditions.length?" WHERE "+conditions.join(" AND "):"";
 if(id) {
   const row=await pool.query("SELECT * FROM "+config.table+" t WHERE id=$1"+(scope?" AND ("+scopePredicate(key,scope)+")":""),[id]);
   if(!row.rowCount)error(404,"Data tidak ditemukan.");
   return json({item:row.rows[0]});
 }
 const count=await pool.query<{n:string}>("SELECT COUNT(*)::text AS n FROM "+config.table+" t"+where,params);
 const rows=await pool.query("SELECT * FROM "+config.table+" t"+where+" ORDER BY "+config.order+" LIMIT "+size+" OFFSET "+((page-1)*size),params);
 return json({items:rows.rows,total:Number(count.rows[0]?.n??0),page,size});
}
async function saveResource(request:Request,actor:Actor,key:string,id?:string):Promise<Response> {
 const config=RESOURCES[key];authorize(actor,config.write);
 if(id && !uuid(id) && !(key==="jenjang"&&/^[a-z0-9_-]{1,32}$/.test(id)))error(400,"ID tidak valid.");
 if(key==="jenjang" && !id)error(400,"Jenjang baru ditambahkan melalui konfigurasi administratif.");
 const data=normalize(key,await readBody(request),!id);
 if(key==="jenjang"&& id && !["ula","wustho"].includes(id))error(403,"ID jenjang tidak dikenal.");
 const columns=Object.keys(data),values=Object.values(data);
 if(key==="santri"&&typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
 if(key==="wali"&&typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
 if(key==="asatidz"&&typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
 const updatedValues=Object.values(data);
 const result=await transaction(async client=>{
   if(id)await scopeRecord(client,actor,key,id);
   if(scopedJenjang(actor)){
    const existing=id?(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0]??{}:{};
    await scopeWrite(client,actor,key,{...existing,...data,id});
   }
   if((key==="tahun-ajaran"||key==="semester") && data.aktif===true) {
     await client.query("UPDATE "+config.table+" SET aktif=false WHERE aktif=true"+(id?" AND id<>$1":""),id?[id]:[]);
   }
   if(["mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"].includes(key)){
     const existing=id?(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0]??{}:{};
     const record={...existing,...data};
     const one=async(sql:string,args:unknown[])=>((await client.query(sql,args)).rows[0]??null) as Record<string,unknown>|null;
     if(key==="alokasi-mapel"){
       const row=await one("SELECT k.jenjang_id AS jenjang, k.tahun_ajaran_id AS tahun, c.jenjang_id AS kelas_jenjang, mp.jenjang_id AS mapel_jenjang FROM kurikulum k JOIN kelas c ON c.id=$2 JOIN mata_pelajaran mp ON mp.id=$3 WHERE k.id=$1",[record.kurikulum_id,record.kelas_id,record.mata_pelajaran_id]);
       if(!row)error(400,"Kurikulum, kelas, atau mata pelajaran tidak ditemukan.");
       if(row.jenjang!==row.kelas_jenjang||row.jenjang!==row.mapel_jenjang)error(400,"Jenjang kurikulum, kelas, dan mata pelajaran harus sama.");
       if(Number(record.jam_per_minggu)<1||Number(record.jam_per_minggu)>40)error(400,"Jumlah jam per minggu harus 1–40.");
     }
     if(key==="jadwal"){
       const row=await one("SELECT c.jenjang_id AS kelas_jenjang, mp.jenjang_id AS mapel_jenjang, s.tahun_ajaran_id AS tahun FROM kelas c JOIN mata_pelajaran mp ON mp.id=$2 JOIN semester s ON s.id=$3 WHERE c.id=$1",[record.kelas_id,record.mata_pelajaran_id,record.semester_id]);
       if(!row)error(400,"Kelas, pelajaran, atau semester tidak ditemukan.");
       if(row.kelas_jenjang!==row.mapel_jenjang)error(400,"Pelajaran tidak sesuai dengan jenjang kelas.");
       if(String(record.mulai)>=String(record.selesai))error(400,"Jam selesai harus lebih besar dari jam mulai.");
     }
     if(key==="kalender"){
       if(String(record.mulai)>String(record.selesai))error(400,"Tanggal selesai tidak boleh mendahului tanggal mulai.");
       if(record.semester_id){
         const row=await one("SELECT tahun_ajaran_id FROM semester WHERE id=$1",[record.semester_id]);
         if(!row||String(row.tahun_ajaran_id)!==String(record.tahun_ajaran_id))error(400,"Semester harus berasal dari tahun ajaran yang dipilih.");
       }
     }
   }
   let row;
   if(id) {
     const sql="UPDATE "+config.table+" SET "+columns.map((c,i)=>c+"=$"+(i+1)).join(",")+" WHERE id=$"+(columns.length+1)+" RETURNING id";
     row=await client.query<{id:string}>(sql,[...updatedValues,id]);
     if(!row.rowCount)error(404,"Data tidak ditemukan.");
   } else {
     const sql="INSERT INTO "+config.table+"("+columns.join(",")+") VALUES ("+columns.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id";
     row=await client.query<{id:string}>(sql,updatedValues);
   }
   const rowId=row.rows[0].id;
   if(key==="semester"&&data.aktif===true){
     const schoolYear=String(data.tahun_ajaran_id??(await client.query("SELECT tahun_ajaran_id FROM semester WHERE id=$1",[rowId])).rows[0]?.tahun_ajaran_id??"");
     if(schoolYear){
       await client.query("UPDATE tahun_ajaran SET aktif=false WHERE aktif=true AND id<>$1",[schoolYear]);
       await client.query("UPDATE tahun_ajaran SET aktif=true WHERE id=$1",[schoolYear]);
     }
   }
   if(key==="tahun-ajaran"&&data.aktif===true)await client.query("UPDATE semester SET aktif=false WHERE tahun_ajaran_id<>$1",[rowId]);
   await audit(client,actor,id?"ubah":"tambah",key,String(rowId),{fields:columns});
   return String(rowId);
 });
 return json({ok:true,id:result},id?200:201);
}
async function removeResource(actor:Actor,key:string,id:string):Promise<Response>{
 const config=RESOURCES[key];authorize(actor,config.write);
 if(key==="jenjang")error(403,"Jenjang pokok tidak dapat dihapus.");
 if(!uuid(id))error(400,"ID tidak valid.");
 await transaction(async client=>{
   await scopeRecord(client,actor,key,id);
   if(scopedJenjang(actor)){
    const current=(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0];
    await scopeWrite(client,actor,key,{...current,id});
   }
   const row=await client.query("DELETE FROM "+config.table+" WHERE id=$1 RETURNING id",[id]);
   if(!row.rowCount)error(404,"Data tidak ditemukan.");
   await audit(client,actor,"hapus",key,id);
 });
 return json({ok:true});
}
async function profile(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET") {
   const result=await pool.query("SELECT * FROM madrasah_profile WHERE id='primary'");
   return json({item:result.rows[0]});
 }
 authorize(actor,managers);
 const input=await readBody(request);
 const keys=["nama","alamat","telepon","email","kepala_madrasah"];
 for(const k of Object.keys(input))if(!keys.includes(k))error(400,"Kolom tidak dikenal.");
 const data:Record<string,string>={};
 for(const k of keys)if(Object.hasOwn(input,k))data[k]=text(input[k],k==="alamat"?500:120,k==="nama")??"";
 if(!Object.keys(data).length)error(400,"Tidak ada perubahan.");
 if(data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))error(400,"Email tidak valid.");
 await transaction(async client=>{
   const cols=Object.keys(data);
   await client.query("UPDATE madrasah_profile SET "+cols.map((k,i)=>k+"=$"+(i+1)).join(",")+",updated_at=now() WHERE id='primary'",Object.values(data));
   await audit(client,actor,"ubah","profil","primary",{fields:cols});
 });
 return json({ok:true});
}
async function kepalaJenjang(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET"){
  const scope=scopedJenjang(actor),args=scope?[scope]:[];
  const r=await pool.query("SELECT k.id,k.jenjang_id,k.asatidz_id,a.nama AS kepala,k.user_id,k.tanggal_mulai,k.tanggal_selesai,k.aktif,k.dibuat FROM kepala_jenjang k JOIN asatidz a ON a.id=k.asatidz_id WHERE k.aktif"+(scope?" AND k.jenjang_id=$1":"")+" ORDER BY k.jenjang_id",args);
  const teachers=actor.role==="admin"?(await pool.query("SELECT id,nama FROM asatidz WHERE aktif ORDER BY nama")).rows:[];
  const accounts=actor.role==="admin"?(await pool.query("SELECT id,display_name FROM users WHERE active AND role='kepala_madrasah' ORDER BY display_name")).rows:[];
  return json({items:r.rows,asatidz:teachers,akun:accounts});
 }
 if(actor.role!=="admin")error(403,"Penetapan kepala jenjang hanya untuk Admin.");
 const input=await readBody(request),jenjang=input.jenjang_id,asatidz=input.asatidz_id;
 if(!["ula","wustho"].includes(String(jenjang))||typeof asatidz!=="string"||!uuid(asatidz))error(400,"Jenjang atau guru tidak valid.");
 const user=input.user_id===undefined||input.user_id===null||input.user_id===""?null:input.user_id;
 if(user!==null&&(typeof user!=="string"||!/^[A-Za-z0-9_-]{1,90}$/.test(user)))error(400,"Akun tidak valid.");
 const mulai=input.tanggal_mulai===undefined||input.tanggal_mulai===null||input.tanggal_mulai===""?null:validDate(input.tanggal_mulai);
 const result=await transaction(async db=>{
  const v=await db.query("SELECT id,nama FROM asatidz WHERE id=$1 AND aktif",[asatidz]);
  if(!v.rowCount)error(400,"Guru aktif tidak ditemukan.");
  if(user){const x=await db.query("SELECT id FROM users WHERE id=$1 AND role='kepala_madrasah' AND active",[user]);if(!x.rowCount)error(400,"Akun bukan kepala madrasah aktif.");}
  const old=await db.query("SELECT * FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif FOR UPDATE",[jenjang]);
  const prev=old.rows[0];
  if(prev&&prev.asatidz_id===asatidz&&prev.user_id===user){
   if(mulai!==null)await db.query("UPDATE kepala_jenjang SET tanggal_mulai=$2 WHERE id=$1",[prev.id,mulai]);
   return prev.id;
  }
  if(prev)await db.query("UPDATE kepala_jenjang SET aktif=false,tanggal_selesai=coalesce($2::date,tanggal_selesai) WHERE id=$1",[prev.id,mulai]);
  const row=await db.query("INSERT INTO kepala_jenjang(jenjang_id,asatidz_id,user_id,tanggal_mulai) VALUES($1,$2,$3,$4) RETURNING id",[jenjang,asatidz,user,mulai]);
  await audit(db,actor,"tetapkan","kepala-jenjang",row.rows[0].id,{jenjang,asatidz_id:asatidz,user_id:user});
  return row.rows[0].id;
 });
 return json({ok:true,id:result});
}
function hasSignature(bytes:Uint8Array,mime:string):boolean {
 if(mime==="image/png")return bytes.length>=8 && [137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b);
 if(mime==="image/jpeg")return bytes.length>=4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
 if(mime==="image/webp")return bytes.length>=12 && new TextDecoder().decode(bytes.slice(0,4))==="RIFF" && new TextDecoder().decode(bytes.slice(8,12))==="WEBP";
 return false;
}
async function logo(request:Request,actor:Actor|null):Promise<Response>{
 if(request.method==="GET"){
   const r=await pool.query<{mime:string;data:Buffer;updated_at:Date}>("SELECT mime,data,updated_at FROM madrasah_logo WHERE id='primary'");
   if(!r.rowCount)return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
   const row=r.rows[0];return new Response(new Uint8Array(row.data),{headers:{"Content-Type":row.mime,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 if(!actor)error(401,"Silakan masuk.");authorize(actor,managers);
 const form=await request.formData();
 const file=form.get("file");
 if(!(file instanceof File))error(400,"Pilih file gambar.");
 if(file.size>2_000_000||file.size<20)error(413,"Ukuran logo harus 20 byte hingga 2 MB.");
 if(!["image/png","image/jpeg","image/webp"].includes(file.type))error(400,"Hanya PNG, JPEG, atau WebP.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(!hasSignature(bytes,file.type))error(400,"Konten gambar tidak sesuai format.");
 await transaction(async client=>{
   await client.query("INSERT INTO madrasah_logo(id,mime,data) VALUES ('primary',$1,$2) ON CONFLICT(id) DO UPDATE SET mime=excluded.mime,data=excluded.data,updated_at=now()",[file.type,Buffer.from(bytes)]);
   await audit(client,actor,"ganti","logo","primary",{mime:file.type,bytes:bytes.length});
 });
 return json({ok:true});
}
async function linkGuardian(request:Request,actor:Actor,studentId:string,guardianId?:string):Promise<Response> {
 authorize(actor,staff);
 if(!uuid(studentId))error(400,"ID santri tidak valid.");
 if(request.method==="GET"){
   const r=await pool.query("SELECT sw.*,w.nama,w.telepon FROM santri_wali sw JOIN wali_santri w ON w.id=sw.wali_id WHERE sw.santri_id=$1 ORDER BY sw.utama DESC,w.nama",[studentId]);
   return json({items:r.rows});
 }
 if(guardianId && (!uuid(guardianId)||request.method!=="DELETE"))error(400,"Permintaan tidak dikenal.");
 if(request.method==="POST"){
   const b=await readBody(request),waliId=b.wali_id;
   if(typeof waliId!=="string"||!uuid(waliId))error(400,"Pilih wali.");
   const hubungan=text(b.hubungan,60)??"Wali",utama=b.utama===true;
   await transaction(async client=>{
     if(utama)await client.query("UPDATE santri_wali SET utama=false WHERE santri_id=$1",[studentId]);
     await client.query("INSERT INTO santri_wali(santri_id,wali_id,hubungan,utama) VALUES($1,$2,$3,$4) ON CONFLICT(santri_id,wali_id) DO UPDATE SET hubungan=excluded.hubungan,utama=excluded.utama",[studentId,waliId,hubungan,utama]);
     await audit(client,actor,"hubungkan","santri-wali",studentId,{wali_id:waliId});
   });
   return json({ok:true});
 }
 if(request.method==="DELETE"&&guardianId){
   await transaction(async client=>{
     await client.query("DELETE FROM santri_wali WHERE santri_id=$1 AND wali_id=$2",[studentId,guardianId]);
     await audit(client,actor,"lepas","santri-wali",studentId,{wali_id:guardianId});
   });
   return json({ok:true});
 }
 error(405,"Metode tidak didukung.");
}
async function activity(actor:Actor):Promise<Response>{
 authorize(actor,managers);
 const result=await pool.query("SELECT l.id,l.aksi,l.entitas,l.entitas_id,l.rincian,l.waktu,u.display_name AS pengguna FROM aktivitas_log l LEFT JOIN users u ON u.id=l.actor_id ORDER BY l.waktu DESC,l.id DESC LIMIT 100");
 return json({items:result.rows});
}
async function dashboard(actor:Actor):Promise<Response>{
 authorize(actor,academics);
 const scope=scopedJenjang(actor);
 if(scope){
 const scoped=await pool.query(
 "SELECT (SELECT count(DISTINCT s.id)::integer FROM santri_master s JOIN riwayat_pendidikan r ON r.santri_id=s.id JOIN kelas c ON c.id=r.kelas_id WHERE s.aktif AND c.jenjang_id=$1) santri, "+
 "(SELECT count(DISTINCT p.asatidz_id)::integer FROM asatidz_penugasan p JOIN kelas c ON c.id=p.kelas_id WHERE c.jenjang_id=$1 AND p.aktif) asatidz, "+
 "(SELECT count(DISTINCT sw.wali_id)::integer FROM santri_wali sw JOIN riwayat_pendidikan r ON r.santri_id=sw.santri_id JOIN kelas c ON c.id=r.kelas_id WHERE c.jenjang_id=$1) wali, "+
 "(SELECT count(*)::integer FROM kelas WHERE aktif AND jenjang_id=$1) kelas, "+
 "(SELECT count(*)::integer FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id WHERE r.status='Aktif' AND c.jenjang_id=$1) terdaftar, "+
 "(SELECT nama FROM tahun_ajaran WHERE aktif LIMIT 1) tahun_ajaran, "+
 "(SELECT nomor FROM semester WHERE aktif LIMIT 1) semester",[scope]);
 return json({summary:scoped.rows[0]});
 }
 const r=await pool.query(`SELECT
  (SELECT COUNT(*)::integer FROM santri_master WHERE aktif) AS santri,
  (SELECT COUNT(*)::integer FROM asatidz WHERE aktif) AS asatidz,
  (SELECT COUNT(*)::integer FROM wali_santri WHERE aktif) AS wali,
  (SELECT COUNT(*)::integer FROM kelas WHERE aktif) AS kelas,
  (SELECT COUNT(*)::integer FROM riwayat_pendidikan WHERE status='Aktif') AS terdaftar,
  (SELECT nama FROM tahun_ajaran WHERE aktif LIMIT 1) AS tahun_ajaran,
  (SELECT nomor FROM semester WHERE aktif LIMIT 1) AS semester`);
 return json({summary:r.rows[0]});
}
async function excel(request:Request,actor:Actor,key:string):Promise<Response>{
 const conf=RESOURCES[key];if(!conf.exportable)error(404,"Ekspor tidak tersedia.");
 authorize(actor,conf.read);
 const {default:ExcelJS}=await import("exceljs");
 if(request.method==="GET"){
   const data=await pool.query("SELECT "+conf.fields.map(f=>f.name).join(",")+" FROM "+conf.table+" ORDER BY "+conf.order+" LIMIT 5000");
   const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet(key);
   ws.addRow(conf.fields.map(f=>f.name));
   for(const row of data.rows)ws.addRow(conf.fields.map(f=>row[f.name] instanceof Date ? row[f.name].toISOString().slice(0,10) : row[f.name] ?? ""));
   ws.getRow(1).font={bold:true};
   for(const col of ws.columns)col.width=22;
   const bytes=await wb.xlsx.writeBuffer();
   return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="'+key+'-diniyah.xlsx"',"Cache-Control":"no-store"}});
 }
 authorize(actor,conf.write);
 const form=await request.formData();
 const file=form.get("file");
 if(!(file instanceof File)||file.size>5_000_000||file.size<1)error(400,"Unggah berkas .xlsx maksimal 5 MB.");
 if(!file.name.toLowerCase().endsWith(".xlsx"))error(400,"Hanya format Excel .xlsx.");
 const wb=new ExcelJS.Workbook();
 await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
 const sheet=wb.worksheets[0];
 if(!sheet)error(400,"Lembar Excel kosong.");
 const headers=(sheet.getRow(1).values as unknown[]).slice(1).map(v=>String(v??"").trim().toLowerCase());
 if(!headers.includes("nama"))error(400,"Kolom nama wajib ada pada baris pertama.");
 const fields=conf.fields.map(f=>f.name),records:Record<string,unknown>[]=[];
 if(sheet.rowCount>1001)error(413,"Maksimal 1000 baris per impor.");
 for(let n=2;n<=sheet.rowCount;n++){
   const row=sheet.getRow(n),record:Record<string,unknown>={};let empty=true;
   for(let i=0;i<headers.length;i++){
     const keyField=headers[i],cell=row.getCell(i+1).value;
     if(!fields.includes(keyField))continue;
     const value=cell instanceof Date?cell.toISOString().slice(0,10):cell===null?"":typeof cell==="object" && cell!==null?"":cell;
     record[keyField]=value;
     if(value!==""&&value!==null)empty=false;
   }
   if(empty)continue;
   try{const normalized=normalize(key,record,true);if(["santri","wali","asatidz"].includes(key)&&typeof normalized.nama==="string")normalized.nama=(normalized.nama as string).toLocaleUpperCase("id-ID");records.push(normalized);}
   catch(e){if(e instanceof ApiError)error(400,"Baris "+n+": "+e.message);throw e;}
 }
 if(!records.length)error(400,"Tidak ada baris data yang bisa diimpor.");
 await transaction(async client=>{
   for(const record of records){
     const columns=Object.keys(record);
     await client.query("INSERT INTO "+conf.table+"("+columns.join(",")+") VALUES("+columns.map((_,i)=>"$"+(i+1)).join(",")+")",Object.values(record));
   }
   await audit(client,actor,"impor",key,null,{jumlah:records.length});
 });
 return json({ok:true,imported:records.length},201);
}
export async function handleSchoolApi(request:Request):Promise<Response>{
 const url=new URL(request.url),method=request.method.toUpperCase();
 const path=url.pathname.slice("/api/madrasah/".length).replace(/\/$/,"");
 try {
   if(path==="logo"&&method==="GET")return await logo(request,null);
   const actor=await actorFor(request);
   if(!["GET","HEAD"].includes(method))sameOrigin(request);
   if(path==="dashboard"&&method==="GET")return await dashboard(actor);
   if(path==="aktivitas"&&method==="GET")return await activity(actor);
   if(path==="kepala-jenjang"&&["GET","PATCH"].includes(method))return await kepalaJenjang(request,actor);
   if(path==="profil"&&["GET","PATCH"].includes(method))return await profile(request,actor);
   if(path==="logo"&&method==="POST")return await logo(request,actor);
   const parts=path.split("/");
   if(parts[0]==="santri"&&parts[2]==="wali"&&parts.length<=4)return await linkGuardian(request,actor,parts[1],parts[3]);
   const resource=RESOURCES[parts[0]];
   if(!resource||parts.length>2)error(404,"Halaman tidak tersedia.");
   if(parts.length===1&&url.searchParams.get("excel")==="1"&&["GET","POST"].includes(method))return await excel(request,actor,parts[0]);
   if(method==="GET")return await getResource(request,actor,parts[0],parts[1]);
   if(method==="POST"&&!parts[1])return await saveResource(request,actor,parts[0]);
   if(method==="PATCH"&&parts[1])return await saveResource(request,actor,parts[0],parts[1]);
   if(method==="DELETE"&&parts[1])return await removeResource(actor,parts[0],parts[1]);
   error(405,"Metode tidak didukung.");
 }catch(e){
   if(e instanceof ApiError)return json({error:e.message},e.status);
   if(e instanceof Error&&e.message==="JENJANG_FORBIDDEN")return json({error:"Akun kepala madrasah belum terhubung ke jenjang."},403);
   try{sqlError(e);}catch(mapped){
     if(mapped instanceof ApiError)return json({error:mapped.message},mapped.status);
     console.error("school API error:",path,mapped instanceof Error?mapped.message:String(mapped));
     return json({error:"Kesalahan server. Periksa data dan coba kembali."},500);
   }
   return json({error:"Kesalahan server."},500);
 }
}
