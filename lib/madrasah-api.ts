import "server-only";
import {pool} from "./db";
import {getActor,canWriteMaster,canManageSettings,scopedJenjang,type Actor,type SchoolRole} from "./school-auth";
import type {PoolClient} from "pg";
import {normalizeIdentifier,completeness,validateImportHeaders,SANTRI_DOCUMENT_CATEGORIES,SANTRI_DOCUMENT_MIMES} from "./santri-plan1";
import {normalizeTeacherNIK,teacherCompleteness,validateTeacherImportHeaders} from "./asatidz-plan2";
import {handleAsatidzPlan2} from "./asatidz-api";
import {normalizeGuardianNIK,validateGuardianImportHeaders} from "./wali-plan2";
import {validateJenjangChange} from "./jenjang-master";
import {validateKelasChange,normalizeKelasCode} from "./kelas-master";
import {validateMapelChange} from "./mapel-master";
import {validateCurriculumChange,validateAllocationChange} from "./kurikulum-master";
import {day,validateRange,validateSemesterWithinYear,preventLinkedIdentityChange,preventOverlap} from "./periode-master";
import {INSTITUTION_DOCUMENT_CATEGORIES,INSTITUTION_DOCUMENT_MIMES,identityForAuthenticatedUser} from "./master-lembaga";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import {dbErrorReply} from "./db-errors";
import {dateKey} from "./date-key";

type Kind = "text"|"date"|"bool"|"integer"|"choice"|"uuid"|"email"|"time";
type Field = {name:string;label:string;kind:Kind;required?:boolean;max?:number;options?:string[]};
type Resource = {table:string;fields:Field[];order:string;read:SchoolRole[];write:SchoolRole[];exportable?:boolean};
const staff:SchoolRole[]=["admin","kepala_madrasah","operator"];
const managers:SchoolRole[]=["admin","kepala_madrasah"];
const academics:SchoolRole[]=["admin","kepala_madrasah","operator","bendahara","asatidz"];
const financeRead:SchoolRole[]=["admin","kepala_madrasah","operator","bendahara","asatidz"];
const f=(name:string,label:string,kind:Kind,required=false,max?:number,options?:string[]):Field=>({name,label,kind,required,max,options});
export const RESOURCES:Record<string,Resource>={
 "jenjang":{table:"jenjang",order:"urutan,nama",read:academics,write:["admin"],fields:[
   f("nama","Nama jenjang","text",true,70),f("urutan","Urutan","integer",true),f("aktif","Aktif","bool",true)]},
 "tahun-ajaran":{table:"tahun_ajaran",order:"aktif DESC,nama DESC",read:academics,write:["admin"],fields:[
   f("nama","Tahun ajaran","text",true,35),f("mulai","Tanggal mulai","date"),f("selesai","Tanggal selesai","date"),f("aktif","Tahun berjalan","bool",true)]},
 "semester":{table:"semester",order:"aktif DESC,tahun_ajaran_id DESC,nomor",read:academics,write:["admin"],fields:[
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),f("nomor","Semester","choice",true,undefined,["1","2"]),
   f("mulai","Mulai","date"),f("selesai","Selesai","date"),f("aktif","Semester berjalan","bool",true)]},
 "jabatan-organisasi":{table:"madrasah_jabatan",order:"aktif DESC,nama",read:staff,write:["admin"],fields:[
   f("nama","Nama jabatan","text",true,100),f("jenis_tugas","Jenis tugas","choice",true,undefined,["Pokok","Tambahan"]),f("uraian","Uraian tugas","text",false,1000),f("aktif","Aktif","bool",true)]},
 "kelas":{table:"kelas",order:"jenjang_id,urutan,nama",read:academics,write:staff,fields:[
   f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),f("nama","Nama kelas","text",true,60),
   f("urutan","Urutan","integer",true),f("aktif","Aktif","bool",true),
   f("kode","Kode kelas","text",false,30),f("tingkat","Tingkat","integer"),f("kapasitas","Kapasitas","integer"),f("wali_kelas_id","Wali kelas","uuid")]},
 "santri":{table:"santri_master",order:"nama",read:financeRead,write:staff,exportable:true,fields:[
   f("nis","NIS","text",true,40),f("nama","Nama santri","text",true,120),
   f("jenis_kelamin","Jenis kelamin","choice",true,undefined,["L","P","Belum Terverifikasi"]),
   f("tempat_lahir","Tempat lahir","text",false,100),f("tanggal_lahir","Tanggal lahir","date"),
   f("alamat","Alamat","text",false,500),f("aktif","Aktif","bool",true),
   f("nisn","NISN","text",false,10),f("nik","NIK","text",false,16),f("nomor_kk","Nomor KK","text",false,16),
   f("agama","Agama","text",false,40),f("anak_ke","Anak ke","integer"),f("jumlah_saudara","Jumlah saudara","integer"),
   f("rt","RT","text",false,4),f("rw","RW","text",false,4),f("dusun","Dusun","text",false,100),
   f("desa_kelurahan","Desa / kelurahan","text",false,120),f("kecamatan","Kecamatan","text",false,120),
   f("kabupaten_kota","Kabupaten / kota","text",false,120),f("provinsi","Provinsi","text",false,120),
   f("kode_pos","Kode pos","text",false,5),f("jenis_tempat_tinggal","Jenis tempat tinggal","choice",false,undefined,["Orang Tua","Wali","Pesantren","Lainnya"]),
   f("status_mukim","Status mukim","choice",false,undefined,["Mukim","Nonmukim"]),
   f("telepon","Nomor HP","text",false,30),f("email","Email","email",false,160),
   f("kebutuhan_khusus","Kebutuhan khusus","text",false,100),f("keterangan_kebutuhan_khusus","Keterangan kebutuhan khusus","text",false,500)]},
 "wali":{table:"wali_santri",order:"nama",read:academics,write:staff,exportable:true,fields:[
   f("nama","Nama wali","text",true,120),f("telepon","No. HP","text",false,30),
   f("alamat","Alamat","text",false,500),f("pekerjaan","Pekerjaan","text",false,120),
   f("aktif","Aktif","bool",true),
   f("nik","NIK","text",false,16),f("tempat_lahir","Tempat lahir","text",false,100),f("pendidikan_terakhir","Pendidikan terakhir","text",false,100),f("penghasilan","Penghasilan","text",false,100),f("rt","RT","text",false,4),f("rw","RW","text",false,4),f("dusun","Dusun","text",false,100),f("desa_kelurahan","Desa / kelurahan","text",false,120),f("kecamatan","Kecamatan","text",false,120),f("kabupaten_kota","Kabupaten / kota","text",false,120),f("provinsi","Provinsi","text",false,120),f("kode_pos","Kode pos","text",false,5),f("tanggal_lahir","Tanggal lahir","date")]},
 "asatidz":{table:"asatidz",order:"nama",read:financeRead,write:staff,exportable:true,fields:[
   f("nama","Nama asatidz","text",true,120),f("nomor_induk","Nomor induk","text",false,50),
   f("telepon","No. HP","text",false,30),f("alamat","Alamat","text",false,500),f("aktif","Aktif","bool",true),
   f("nik","NIK","text",false,16),f("jenis_kelamin","Jenis kelamin","choice",false,undefined,["L","P"]),
   f("tempat_lahir","Tempat lahir","text",false,100),f("tanggal_lahir","Tanggal lahir","date"),
   f("agama","Agama","text",false,40),f("status_perkawinan","Status perkawinan","choice",false,undefined,["Belum Kawin","Kawin","Cerai Hidup","Cerai Mati"]),
   f("email","Email","email",false,160),f("rt","RT","text",false,5),f("rw","RW","text",false,5),
   f("dusun","Dusun","text",false,100),f("desa_kelurahan","Desa / kelurahan","text",false,120),
   f("kecamatan","Kecamatan","text",false,120),f("kabupaten_kota","Kabupaten / kota","text",false,120),
   f("provinsi","Provinsi","text",false,120),f("kode_pos","Kode pos","text",false,6),
   f("status_kepegawaian","Status kepegawaian","text",false,100),f("tmt","TMT mengabdi","date"),
   f("nomor_sk","Nomor SK pengangkatan","text",false,140)]},
 "mata-pelajaran":{table:"mata_pelajaran",order:"jenjang_id,urutan,nama",read:academics,write:staff,fields:[
   f("kode","Kode mapel","text",true,24),f("nama","Nama mata pelajaran","text",true,120),
   f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),
   f("kelompok","Kelompok","text",false,120),f("deskripsi","Deskripsi","text",false,1000),f("urutan","Urutan","integer",true),
   f("aktif","Aktif","bool",true)]},
 "kurikulum":{table:"kurikulum",order:"tahun_ajaran_id DESC,jenjang_id,nama",read:academics,write:managers,fields:[
   f("nama","Nama kurikulum","text",true,120),f("jenjang_id","Jenjang","choice",true,undefined,["ula","wustho"]),
   f("tahun_ajaran_id","Tahun ajaran","uuid",true),f("keterangan","Keterangan","text",false,1000),
   f("aktif","Aktif","bool",true)]},
 "alokasi-mapel":{table:"kurikulum_mapel",order:"kurikulum_id,kelas_id,urutan",read:academics,write:managers,fields:[
   f("kurikulum_id","Kurikulum","uuid",true),f("mata_pelajaran_id","Mata pelajaran","uuid",true),
   f("kelas_id","Kelas","uuid",true),f("jam_per_minggu","Jam per minggu","integer",true),
   f("urutan","Urutan","integer",true),f("capaian_pembelajaran","Capaian pembelajaran","text",false,3000)]},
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
   f("catatan","Catatan","text",false,500),f("jenis_pendaftaran","Jenis pendaftaran","choice",false,undefined,["Baru","Pindahan"]),
   f("sekolah_formal","Nama sekolah formal","text",false,160),f("npsn_sekolah_formal","NPSN sekolah formal","text",false,12),
   f("kelas_sekolah_formal","Kelas sekolah formal","text",false,40),f("asal_madrasah","Asal diniyah","text",false,160),
   f("madrasah_tujuan","Tujuan mutasi","text",false,160),f("alasan_mutasi","Alasan mutasi","text",false,500),
   f("tanggal_lulus","Tanggal lulus","date"),f("nomor_syahadah","Nomor syahadah","text",false,100)]}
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
   if((raw===null||raw===undefined||raw==="")&&!field.required)return null;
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
 if(resource==="wali"&&Object.hasOwn(out,"nik"))try{out.nik=normalizeGuardianNIK(out.nik);}catch(e){error(400,(e as Error).message);}
 if(!Object.keys(out).length)error(400,"Tidak ada data untuk disimpan.");
 return out;
}
function sameOrigin(request:Request) {
 if(!isSameOrigin(request))error(403,ORIGIN_REJECTED);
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
 case "asatidz":return "(EXISTS(SELECT 1 FROM jadwal_pelajaran jp JOIN kelas cl ON cl.id=jp.kelas_id WHERE jp.asatidz_id="+c+"id AND cl.jenjang_id="+v+") OR EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas cl ON cl.id=p.kelas_id WHERE p.asatidz_id="+c+"id AND cl.jenjang_id="+v+") OR EXISTS(SELECT 1 FROM kepala_jenjang kj WHERE kj.asatidz_id="+c+"id AND kj.aktif AND kj.jenjang_id="+v+"))";
 case "alokasi-mapel":case "jadwal":case "riwayat":return "EXISTS(SELECT 1 FROM kelas cl WHERE cl.id="+c+"kelas_id AND cl.jenjang_id="+v+")";
 case "kalender":return "("+c+"jenjang_id="+v+" OR "+c+"jenjang_id IS NULL)";
 case "tahun-ajaran":case "semester":case "jabatan-organisasi":return "true";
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
 if(code==="23505"){const d=dbErrorReply(e,"Data duplikat (kode, nama, atau relasi sudah ada).");error(409,d!.error);}
 if(code==="23503"||code==="23001"){const d=dbErrorReply(e)!;error(d.status,d.error);}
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
function stripPhoto(row:Record<string,unknown>):Record<string,unknown>{const {foto_data,...rest}=row;return {...rest,foto_tersedia:Boolean(row.foto_tersedia||foto_data)};}
function sanitizeStudent(row:Record<string,unknown>,actor:Actor):Record<string,unknown>{
 return identityForAuthenticatedUser(row,actor.role);
}
function guardianPublic(row:Record<string,unknown>,actor:Actor){if(actor.role==="admin"||actor.role==="operator")return row;const {nik,tempat_lahir,tanggal_lahir,penghasilan,pendidikan_terakhir,...rest}=row;return rest;}
function teacherPublic(row:Record<string,unknown>,actor:Actor):Record<string,unknown>{
 return identityForAuthenticatedUser(row,actor.role);
}
async function getResource(request:Request,actor:Actor,key:string,id?:string):Promise<Response>{
 const config=RESOURCES[key];authorize(actor,config.read);
 if(id && !uuid(id) && !(key==="jenjang" && /^[a-z0-9_-]{1,32}$/.test(id)))error(400,"ID tidak valid.");
 const page=Math.max(1,Math.min(100000,Number(new URL(request.url).searchParams.get("page"))||1));
 const size=Math.min(100,Math.max(1,Number(new URL(request.url).searchParams.get("size"))||50));
 const q=new URL(request.url).searchParams.get("q")?.trim()??"";
 const filter=q&&["santri","wali","asatidz","kelas","mata-pelajaran","kurikulum","tahun-ajaran","jabatan-organisasi"].includes(key)?(key==="santri"?"(t.nama ILIKE $1 OR t.nis ILIKE $1)":key==="mata-pelajaran"?"(t.nama ILIKE $1 OR t.kode ILIKE $1 OR t.kelompok ILIKE $1)":"t.nama ILIKE $1"):"";
 const params=filter?["%"+q.slice(0,100)+"%"]:[];
 const scope=scopedJenjang(actor);
 const conditions=[...(filter?[filter]:[]),...(scope?["("+scopePredicate(key,scope)+")"]:[])];
 if(key==="santri"){
   const query=new URL(request.url).searchParams,jenjang=query.get("jenjang")??"",kelas=query.get("kelas_id")??"";
   if(jenjang){if(!["ula","wustho"].includes(jenjang))error(400,"Jenjang tidak valid.");params.push(jenjang);conditions.push("EXISTS(SELECT 1 FROM riwayat_pendidikan rf JOIN kelas cf ON cf.id=rf.kelas_id WHERE rf.santri_id=t.id AND rf.status='Aktif' AND cf.jenjang_id=$"+params.length+")");}
   if(kelas){if(!uuid(kelas))error(400,"Kelas tidak valid.");params.push(kelas);conditions.push("EXISTS(SELECT 1 FROM riwayat_pendidikan rf WHERE rf.santri_id=t.id AND rf.status='Aktif' AND rf.kelas_id=$"+params.length+")");}
 }
 if(key==="kelas"||key==="mata-pelajaran"||key==="kurikulum"){
   const jenjang=new URL(request.url).searchParams.get("jenjang")??"";
   if(jenjang){if(!["ula","wustho"].includes(jenjang))error(400,"Jenjang tidak valid.");params.push(jenjang);conditions.push("t.jenjang_id=$"+params.length);}
 }
 if(key==="kurikulum"){
   const tahun=new URL(request.url).searchParams.get("tahun_ajaran_id")??"";
   if(tahun){if(!uuid(tahun))error(400,"Tahun ajaran tidak valid.");params.push(tahun);conditions.push("t.tahun_ajaran_id=$"+params.length);}
 }
 if(key==="asatidz"){
   const jenjang=new URL(request.url).searchParams.get("jenjang")??"";
   if(jenjang){
     if(!["ula","wustho","belum"].includes(jenjang))error(400,"Filter jenjang tidak valid.");
     if(jenjang==="belum")conditions.push("NOT EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas c ON c.id=p.kelas_id WHERE p.asatidz_id=t.id) AND NOT EXISTS(SELECT 1 FROM kepala_jenjang kj WHERE kj.asatidz_id=t.id AND kj.aktif)");
     else conditions.push("("+scopePredicate("asatidz",jenjang)+")");
   }
 }
 const where=conditions.length?" WHERE "+conditions.join(" AND "):"";
 const kelasFields="t.*,(SELECT a.nama FROM asatidz a WHERE a.id=t.wali_kelas_id) AS wali_kelas,(SELECT COUNT(*)::integer FROM riwayat_pendidikan r WHERE r.kelas_id=t.id AND r.status='Aktif') AS jumlah_santri,(SELECT COUNT(*)::integer FROM kurikulum_mapel km WHERE km.kelas_id=t.id) AS jumlah_mapel,(SELECT COUNT(*)::integer FROM jadwal_pelajaran jp WHERE jp.kelas_id=t.id AND jp.aktif) AS jumlah_jadwal";
 const mapelFields="t.*,(SELECT COUNT(DISTINCT j.asatidz_id)::integer FROM jadwal_pelajaran j WHERE j.mata_pelajaran_id=t.id AND j.aktif) AS jumlah_guru,(SELECT COUNT(DISTINCT k.kurikulum_id)::integer FROM kurikulum_mapel k WHERE k.mata_pelajaran_id=t.id) AS jumlah_kurikulum,(SELECT COUNT(*)::integer FROM jadwal_pelajaran j WHERE j.mata_pelajaran_id=t.id AND j.aktif) AS jumlah_jadwal";
 const kurikulumFields="t.*,(SELECT y.nama FROM tahun_ajaran y WHERE y.id=t.tahun_ajaran_id) AS tahun_ajaran_nama,(SELECT COUNT(DISTINCT km.kelas_id)::integer FROM kurikulum_mapel km WHERE km.kurikulum_id=t.id) AS jumlah_kelas,(SELECT COUNT(DISTINCT km.mata_pelajaran_id)::integer FROM kurikulum_mapel km WHERE km.kurikulum_id=t.id) AS jumlah_mapel,(SELECT COALESCE(SUM(km.jam_per_minggu),0)::integer FROM kurikulum_mapel km WHERE km.kurikulum_id=t.id) AS total_jp,(SELECT COUNT(*)::integer FROM kurikulum_riwayat kr WHERE kr.kurikulum_id=t.id) AS jumlah_revisi";
 const tahunFields="t.*,(SELECT COUNT(*)::integer FROM semester s WHERE s.tahun_ajaran_id=t.id) AS jumlah_semester,(SELECT COUNT(*)::integer FROM riwayat_pendidikan r WHERE r.tahun_ajaran_id=t.id) AS jumlah_santri,(SELECT COUNT(*)::integer FROM administrasi_pendaftaran a WHERE a.tahun_ajaran_id=t.id) AS jumlah_pendaftaran,(SELECT COUNT(*)::integer FROM kurikulum k WHERE k.tahun_ajaran_id=t.id) AS jumlah_kurikulum,(SELECT COUNT(*)::integer FROM ujian_periode p WHERE p.tahun_ajaran_id=t.id) AS jumlah_ujian";
 const semesterFields="t.*,(SELECT y.nama FROM tahun_ajaran y WHERE y.id=t.tahun_ajaran_id) AS tahun_ajaran_nama,(SELECT COUNT(*)::integer FROM jadwal_pelajaran j WHERE j.semester_id=t.id) AS jumlah_jadwal,(SELECT COUNT(*)::integer FROM ujian_periode p WHERE p.semester_id=t.id) AS jumlah_ujian,(SELECT COUNT(*)::integer FROM presensi_harian p WHERE p.semester_id=t.id) AS jumlah_presensi";
 const jabatanFields="t.*,(SELECT COUNT(*)::integer FROM madrasah_organisasi o WHERE o.jabatan=t.nama AND o.aktif) AS jumlah_penugasan";
 const jenjangFields="t.*,t.id AS kode,(SELECT a.nama FROM kepala_jenjang k JOIN asatidz a ON a.id=k.asatidz_id WHERE k.jenjang_id=t.id AND k.aktif LIMIT 1) AS kepala,(SELECT COUNT(*)::integer FROM kelas c WHERE c.jenjang_id=t.id AND c.aktif) AS jumlah_kelas,(SELECT COUNT(*)::integer FROM mata_pelajaran m WHERE m.jenjang_id=t.id AND m.aktif) AS jumlah_mapel,(SELECT COUNT(*)::integer FROM kurikulum k WHERE k.jenjang_id=t.id AND k.aktif) AS jumlah_kurikulum";
 if(id) {
   const row=await pool.query((key==="tahun-ajaran"?"SELECT "+tahunFields+" FROM ":key==="semester"?"SELECT "+semesterFields+" FROM ":key==="jabatan-organisasi"?"SELECT "+jabatanFields+" FROM ":key==="kurikulum"?"SELECT "+kurikulumFields+" FROM ":key==="mata-pelajaran"?"SELECT "+mapelFields+" FROM ":key==="kelas"?"SELECT "+kelasFields+" FROM ":key==="jenjang"?"SELECT "+jenjangFields+" FROM ":key==="santri"?"SELECT t.id,t.dibuat,"+config.fields.map(f=>"t."+f.name).join(",")+",(t.foto_mime IS NOT NULL) AS foto_tersedia FROM ":key==="asatidz"?"SELECT t.id,t.dibuat,"+config.fields.map(f=>"t."+f.name).join(",")+",(t.foto_mime IS NOT NULL) AS foto_tersedia FROM ":"SELECT * FROM ")+config.table+" t WHERE id=$1"+(scope?" AND ("+scopePredicate(key,scope)+")":""),[id]);
   if(!row.rowCount)error(404,"Data tidak ditemukan.");
   if(["tahun-ajaran","semester","jabatan-organisasi"].includes(key)&&new URL(request.url).searchParams.get("detail")==="1"){
     const entitas=key==="jabatan-organisasi"?"jabatan":key;
     const table=key==="jabatan-organisasi"?"master_organisasi_riwayat":"master_periode_riwayat";
     const riwayat=await pool.query("SELECT id,aksi,sebelum,sesudah,dibuat FROM "+table+" WHERE entitas=$1 AND record_id=$2 ORDER BY id DESC LIMIT 100",[entitas,id]);
     return json({item:row.rows[0],riwayat:riwayat.rows});
   }
   if(key==="kurikulum"&&new URL(request.url).searchParams.get("detail")==="1"){
     const alokasi=await pool.query("SELECT km.id,km.kelas_id,c.nama AS kelas,km.mata_pelajaran_id,m.kode,m.nama AS mata_pelajaran,km.jam_per_minggu,km.urutan,km.capaian_pembelajaran FROM kurikulum_mapel km JOIN kelas c ON c.id=km.kelas_id JOIN mata_pelajaran m ON m.id=km.mata_pelajaran_id WHERE km.kurikulum_id=$1 ORDER BY c.urutan,km.urutan,m.nama",[id]);
     const riwayat=await pool.query("SELECT id,sumber,aksi,sebelum,sesudah,dibuat FROM kurikulum_riwayat WHERE kurikulum_id=$1 ORDER BY id DESC LIMIT 100",[id]);
     const statistik=await pool.query("SELECT (SELECT COUNT(*)::integer FROM jadwal_pelajaran j JOIN semester s ON s.id=j.semester_id WHERE j.aktif AND s.tahun_ajaran_id=k.tahun_ajaran_id AND EXISTS (SELECT 1 FROM kurikulum_mapel km WHERE km.kurikulum_id=k.id AND km.kelas_id=j.kelas_id AND km.mata_pelajaran_id=j.mata_pelajaran_id)) AS jadwal,(SELECT COUNT(*)::integer FROM ujian_jadwal uj JOIN ujian_periode up ON up.id=uj.periode_id WHERE up.tahun_ajaran_id=k.tahun_ajaran_id AND up.jenjang_id=k.jenjang_id AND EXISTS (SELECT 1 FROM kurikulum_mapel km WHERE km.kurikulum_id=k.id AND km.kelas_id=uj.kelas_id AND km.mata_pelajaran_id=uj.mata_pelajaran_id)) AS ujian,(SELECT COUNT(*)::integer FROM rapor_pengesahan rp JOIN ujian_periode up ON up.id=rp.periode_id WHERE up.tahun_ajaran_id=k.tahun_ajaran_id AND up.jenjang_id=k.jenjang_id) AS rapor_jenjang_tahun FROM kurikulum k WHERE k.id=$1",[id]);
     return json({item:row.rows[0],alokasi:alokasi.rows,riwayat:riwayat.rows,statistik:statistik.rows[0]});
   }
   if(key==="santri"){
     const links=await pool.query("SELECT COUNT(*)::integer AS n FROM santri_wali WHERE santri_id=$1",[id]);
     const enroll=await pool.query("SELECT COUNT(*)::integer AS n FROM riwayat_pendidikan WHERE santri_id=$1",[id]);
     return json({item:sanitizeStudent(row.rows[0],actor),kelengkapan:completeness(row.rows[0],links.rows[0].n>0,enroll.rows[0].n>0)});
   }
   if(key==="asatidz"){
     const teacher=teacherPublic(row.rows[0],actor);
     const countEducation=await pool.query("SELECT COUNT(*)::integer n FROM asatidz_pendidikan WHERE asatidz_id=$1",[id]);
     const countTasks=await pool.query("SELECT COUNT(*)::integer n FROM asatidz_tugas_tambahan WHERE asatidz_id=$1",[id]);
     return json({item:teacher,kelengkapan:teacherCompleteness(row.rows[0],countEducation.rows[0].n,countTasks.rows[0].n)});
   }
   return json({item:key==="wali"?guardianPublic(row.rows[0],actor):row.rows[0]});
 }
 const count=await pool.query<{n:string}>("SELECT COUNT(*)::text AS n FROM "+config.table+" t"+where,params);
 const rows=await pool.query((key==="tahun-ajaran"?"SELECT "+tahunFields+" FROM ":key==="semester"?"SELECT "+semesterFields+" FROM ":key==="jabatan-organisasi"?"SELECT "+jabatanFields+" FROM ":key==="kurikulum"?"SELECT "+kurikulumFields+" FROM ":key==="mata-pelajaran"?"SELECT "+mapelFields+" FROM ":key==="kelas"?"SELECT "+kelasFields+" FROM ":key==="jenjang"?"SELECT "+jenjangFields+" FROM ":key==="santri"?"SELECT t.id,t.dibuat,"+config.fields.map(f=>"t."+f.name).join(",")+",(t.foto_mime IS NOT NULL) AS foto_tersedia,(SELECT c.nama FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id WHERE r.santri_id=t.id AND r.status='Aktif' ORDER BY r.dibuat DESC LIMIT 1) AS kelas FROM ":key==="asatidz"?"SELECT t.id,t.dibuat,"+config.fields.map(f=>"t."+f.name).join(",")+",(t.foto_mime IS NOT NULL) AS foto_tersedia FROM ":"SELECT * FROM ")+config.table+" t"+where+" ORDER BY "+config.order+" LIMIT "+size+" OFFSET "+((page-1)*size),params);
 return json({items:key==="santri"?rows.rows.map(row=>sanitizeStudent(row,actor)):key==="asatidz"?rows.rows.map(row=>teacherPublic(row,actor)):key==="wali"?rows.rows.map(row=>guardianPublic(row,actor)):rows.rows,total:Number(count.rows[0]?.n??0),page,size});
}
const notNullTextColumns=new Map<string,Promise<Set<string>>>();
/** Text columns declared NOT NULL (default ''): a blank optional field must be stored as '' instead of NULL. */
function requiredTextColumns(client:PoolClient,table:string):Promise<Set<string>> {
 let known=notNullTextColumns.get(table);
 if(!known){
   known=client.query<{column_name:string}>("SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1 AND is_nullable='NO' AND data_type IN ('text','character varying','character')",[table]).then(r=>new Set(r.rows.map(x=>x.column_name)));
   known.catch(()=>notNullTextColumns.delete(table));
   notNullTextColumns.set(table,known);
 }
 return known;
}
async function blankTextAsEmpty(client:PoolClient,table:string,columns:string[],values:unknown[]):Promise<unknown[]> {
 const required=await requiredTextColumns(client,table);
 return values.map((v,i)=>v===null&&required.has(columns[i])?"":v);
}
async function saveResource(request:Request,actor:Actor,key:string,id?:string):Promise<Response> {
 const config=RESOURCES[key];authorize(actor,config.write);
 if(id && !uuid(id) && !(key==="jenjang"&&/^[a-z0-9_-]{1,32}$/.test(id)))error(400,"ID tidak valid.");
 if(key==="jenjang" && !id)error(400,"Jenjang baru ditambahkan melalui konfigurasi administratif.");
 const data=normalize(key,await readBody(request),!id);
 if(key==="santri"&&actor.role==="kepala_madrasah")error(403,"Perubahan identitas pribadi ditangani Admin atau Operator.");
 if(key==="jenjang"&& id && !["ula","wustho"].includes(id))error(403,"ID jenjang tidak dikenal.");
 const columns=Object.keys(data);
 if(key==="santri"){
   for(const [field,length,label] of [["nisn",10,"NISN"],["nik",16,"NIK"],["nomor_kk",16,"Nomor KK"]] as const){
     if(Object.hasOwn(data,field))try{data[field]=normalizeIdentifier(data[field],length,label);}catch(e){error(400,(e as Error).message);}
   }
   for(const field of ["anak_ke","jumlah_saudara"]){if(data[field]!==undefined&&data[field]!==null&&Number(data[field])>(field==="anak_ke"?30:30))error(400,field+" maksimal 30.");}
   if(typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
 }
 if(key==="wali"&&typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
 if(key==="asatidz"){
   if(typeof data.nama==="string")data.nama=(data.nama as string).toLocaleUpperCase("id-ID");
   if(Object.hasOwn(data,"nik"))try{data.nik=normalizeTeacherNIK(data.nik);}catch(e){error(400,(e as Error).message);}
 }
 if(key==="kelas"&&Object.hasOwn(data,"kode"))try{data.kode=normalizeKelasCode(data.kode);}catch(e){error(400,(e as Error).message);}
 const updatedValues=Object.values(data);
 const result=await transaction(async client=>{
   if(id)await scopeRecord(client,actor,key,id);
   if(key==="santri"&&id&&Object.hasOwn(data,"nis")){
     const old=await client.query("SELECT nis FROM santri_master WHERE id=$1",[id]);
     if(old.rowCount&&old.rows[0].nis!==data.nis)error(409,"NIS santri tidak boleh diubah. Hubungi Admin untuk koreksi identitas.");
   }
   if(scopedJenjang(actor)){
    const existing=id?(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0]??{}:{};
    await scopeWrite(client,actor,key,{...existing,...data,id});
   }
   if(key==="tahun-ajaran"){
     const old=id?(await client.query("SELECT * FROM tahun_ajaran WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     const next={...old,...data};
     try{validateRange(next,old);}catch(e){error(400,(e as Error).message);}
     const used=id?(await client.query("SELECT (SELECT COUNT(*) FROM riwayat_pendidikan WHERE tahun_ajaran_id=$1)+(SELECT COUNT(*) FROM kurikulum WHERE tahun_ajaran_id=$1)+(SELECT COUNT(*) FROM administrasi_pendaftaran WHERE tahun_ajaran_id=$1)+(SELECT COUNT(*) FROM ujian_periode WHERE tahun_ajaran_id=$1) n",[id])).rows[0].n:0;
     if(old)try{preventLinkedIdentityChange(old,next,Number(used),["nama"]);}catch(e){error(409,(e as Error).message);}
     const children=id?(await client.query("SELECT mulai,selesai,aktif FROM semester WHERE tahun_ajaran_id=$1",[id])).rows:[];
     for(const child of children){if(next.mulai&&child.mulai&&day(child.mulai)!<day(next.mulai)!||next.selesai&&child.selesai&&day(child.selesai)!>day(next.selesai)!)error(409,"Rentang tahun ajaran tidak boleh mengeluarkan semester yang sudah tercatat.");}
     if(next.aktif===false&&children.some(x=>x.aktif))error(409,"Nonaktifkan semester berjalan terlebih dahulu.");
   }
   if(key==="semester"){
     const old=id?(await client.query("SELECT * FROM semester WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     const next={...old,...data};
     const year=(await client.query("SELECT * FROM tahun_ajaran WHERE id=$1",[next.tahun_ajaran_id])).rows[0];
     if(!year)error(400,"Tahun ajaran tidak ditemukan.");
     try{validateRange(next,old);if(day(next.mulai)&&day(next.selesai))validateSemesterWithinYear(next,year);}catch(e){error(400,(e as Error).message);}
     const used=id?(await client.query("SELECT (SELECT COUNT(*) FROM jadwal_pelajaran WHERE semester_id=$1)+(SELECT COUNT(*) FROM asatidz_penugasan WHERE semester_id=$1)+(SELECT COUNT(*) FROM ujian_periode WHERE semester_id=$1)+(SELECT COUNT(*) FROM presensi_harian WHERE semester_id=$1)+(SELECT COUNT(*) FROM capaian_santri WHERE semester_id=$1)+(SELECT COUNT(*) FROM catatan_kesiswaan WHERE semester_id=$1) n",[id])).rows[0].n:0;
     if(old)try{preventLinkedIdentityChange(old,next,Number(used),["tahun_ajaran_id","nomor"]);}catch(e){error(409,(e as Error).message);}
     const others=(await client.query("SELECT mulai,selesai FROM semester WHERE tahun_ajaran_id=$1 AND id IS DISTINCT FROM $2::uuid",[next.tahun_ajaran_id,id??null])).rows;
     if(day(next.mulai)&&day(next.selesai)&&others.some(x=>preventOverlap(day(next.mulai)!,day(next.selesai)!,x.mulai,x.selesai)))error(409,"Tanggal semester dalam satu tahun ajaran tidak boleh tumpang tindih.");
     if(next.aktif===true&&old&&next.tahun_ajaran_id!==old.tahun_ajaran_id&&Number(used))error(409,"Semester yang sudah digunakan tidak dapat dipindahkan tahun ajaran.");
   }
   if(key==="jabatan-organisasi"){
     const old=id?(await client.query("SELECT * FROM madrasah_jabatan WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     const next={...old,...data};
     const used=old?(await client.query("SELECT COUNT(*)::integer AS n FROM madrasah_organisasi WHERE jabatan=$1",[old.nama])).rows[0].n:0;
     if(old&&Number(used)>0&&(old.nama!==next.nama||next.aktif===false))error(409,"Jabatan yang tercatat pada penugasan tidak dapat diganti nama atau dinonaktifkan.");
     if(old?.nama==="Kepala Madrasah"&&next.aktif===false)error(409,"Jabatan Kepala Madrasah dikelola melalui kepala jenjang.");
   }
   if(key==="kurikulum"){
     const old=id?(await client.query("SELECT * FROM kurikulum WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     if(id&&!old)error(404,"Kurikulum tidak ditemukan.");
     const next={...old,...data};
     const level=await client.query("SELECT aktif FROM jenjang WHERE id=$1",[next.jenjang_id]);
     if(!level.rowCount||!level.rows[0].aktif)error(409,"Jenjang kurikulum harus aktif.");
     const year=await client.query("SELECT 1 FROM tahun_ajaran WHERE id=$1",[next.tahun_ajaran_id]);
     if(!year.rowCount)error(400,"Tahun ajaran kurikulum tidak ditemukan.");
     const allocated=id?(await client.query("SELECT COUNT(*)::integer AS n FROM kurikulum_mapel WHERE kurikulum_id=$1",[id])).rows[0].n:0;
     try{validateCurriculumChange(next,old,Number(allocated));}catch(e){error(409,(e as Error).message);}
   }
   if(key==="mata-pelajaran"){
     const old=id?(await client.query("SELECT * FROM mata_pelajaran WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     if(id&&!old)error(404,"Mata pelajaran tidak ditemukan.");
     const next={...old,...data};
     const level=await client.query("SELECT aktif FROM jenjang WHERE id=$1",[next.jenjang_id]);
     if(!level.rowCount||!level.rows[0].aktif)error(409,"Jenjang mata pelajaran harus aktif.");
     const refs=id?(await client.query("SELECT (SELECT COUNT(*)::integer FROM kurikulum_mapel WHERE mata_pelajaran_id=$1)+(SELECT COUNT(*)::integer FROM jadwal_pelajaran WHERE mata_pelajaran_id=$1)+(SELECT COUNT(*)::integer FROM ujian_jadwal WHERE mata_pelajaran_id=$1)+(SELECT COUNT(*)::integer FROM bank_soal WHERE mata_pelajaran_id=$1)+(SELECT COUNT(*)::integer FROM penilaian_nilai WHERE mata_pelajaran_id=$1) AS n",[id])).rows[0].n:0;
     try{validateMapelChange(next,old,Number(refs));}catch(e){error(409,(e as Error).message);}
     const dup=await client.query("SELECT 1 FROM mata_pelajaran WHERE jenjang_id=$1 AND lower(kode)=lower($2) AND id IS DISTINCT FROM $3::uuid",[next.jenjang_id,next.kode,id??null]);
     if(dup.rowCount)error(409,"Kode mapel sudah digunakan pada jenjang tersebut.");
   }
   if(key==="kelas"){
     const existing=id?(await client.query("SELECT * FROM kelas WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
     if(id&&!existing)error(404,"Kelas tidak ditemukan.");
     const next={...existing,...data} as Record<string,unknown>;
     const jenjang=String(next.jenjang_id??"");
     const level=await client.query("SELECT aktif FROM jenjang WHERE id=$1",[jenjang]);
     if(!level.rowCount||!level.rows[0].aktif)error(409,"Jenjang kelas harus aktif.");
     const refs=id?(await client.query("SELECT (SELECT COUNT(*)::integer FROM riwayat_pendidikan WHERE kelas_id=$1) riwayat,(SELECT COUNT(*)::integer FROM jadwal_pelajaran WHERE kelas_id=$1) jadwal,(SELECT COUNT(*)::integer FROM kurikulum_mapel WHERE kelas_id=$1) kurikulum,(SELECT COUNT(*)::integer FROM asatidz_penugasan WHERE kelas_id=$1) penugasan,(SELECT COUNT(*)::integer FROM ujian_peserta WHERE kelas_id=$1) ujian",[id])).rows[0]:{riwayat:0,jadwal:0,kurikulum:0,penugasan:0,ujian:0};
     try{validateKelasChange(next,existing,refs);}catch(e){error(409,(e as Error).message);}
     if(next.wali_kelas_id){const teacher=await client.query("SELECT 1 FROM asatidz WHERE id=$1 AND aktif",[next.wali_kelas_id]);if(!teacher.rowCount)error(400,"Wali kelas harus guru yang masih aktif.");}
     if(next.kode){const dup=await client.query("SELECT 1 FROM kelas WHERE jenjang_id=$1 AND kode=$2 AND id IS DISTINCT FROM $3::uuid",[jenjang,next.kode,id??null]);if(dup.rowCount)error(409,"Kode kelas sudah digunakan pada jenjang tersebut.");}
   }
   if(key==="jenjang"){
    if(!id)error(400,"Kode jenjang tidak boleh dibuat dari halaman ini.");
    const previous=(await client.query("SELECT id,nama,urutan,aktif FROM jenjang WHERE id=$1 FOR UPDATE",[id])).rows[0];
    if(!previous)error(404,"Jenjang tidak ditemukan.");
    const next={...previous,...data};
    const related=(await client.query("SELECT (SELECT COUNT(*)::integer FROM kelas WHERE jenjang_id=$1) kelas,(SELECT COUNT(*)::integer FROM mata_pelajaran WHERE jenjang_id=$1) mata_pelajaran,(SELECT COUNT(*)::integer FROM kurikulum WHERE jenjang_id=$1) kurikulum,(SELECT COUNT(*)::integer FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif) kepala,(SELECT COUNT(*)::integer FROM ujian_periode WHERE jenjang_id=$1) ujian",[id])).rows[0];
    const other=(await client.query("SELECT COUNT(*)::integer AS n FROM jenjang WHERE aktif AND id<>$1",[id])).rows[0].n;
    try{validateJenjangChange({id:String(id),urutan:Number(next.urutan),aktif:next.aktif as boolean},related,Number(other));}catch(e){error(409,(e as Error).message);}
    const duplicate=await client.query("SELECT 1 FROM jenjang WHERE urutan=$1 AND id<>$2 LIMIT 1",[next.urutan,id]);
    if(duplicate.rowCount)error(409,"Urutan sudah digunakan oleh jenjang lain.");
   }
   if((key==="tahun-ajaran"||key==="semester") && data.aktif===true) {
     await client.query("UPDATE "+config.table+" SET aktif=false WHERE aktif=true"+(id?" AND id<>$1":""),id?[id]:[]);
   }
   if(["mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"].includes(key)){
     const existing=id?(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0]??{}:{};
     const record={...existing,...data};
     const one=async(sql:string,args:unknown[])=>((await client.query(sql,args)).rows[0]??null) as Record<string,unknown>|null;
     if(key==="alokasi-mapel"){
       const old=id?(await client.query("SELECT * FROM kurikulum_mapel WHERE id=$1 FOR UPDATE",[id])).rows[0]:null;
       if(id&&!old)error(404,"Alokasi kurikulum tidak ditemukan.");
       try{validateAllocationChange(record,old);}catch(e){error(409,(e as Error).message);}
       const active=await one("SELECT k.aktif AS kurikulum_aktif,c.aktif AS kelas_aktif,m.aktif AS mapel_aktif FROM kurikulum k JOIN kelas c ON c.id=$2 JOIN mata_pelajaran m ON m.id=$3 WHERE k.id=$1",[record.kurikulum_id,record.kelas_id,record.mata_pelajaran_id]);
       if(!active||!active.kurikulum_aktif||!active.kelas_aktif||!active.mapel_aktif)error(409,"Kurikulum, kelas, dan mata pelajaran harus aktif.");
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
   const storedValues=await blankTextAsEmpty(client,config.table,columns,updatedValues);
   if(id) {
     const sql="UPDATE "+config.table+" SET "+columns.map((c,i)=>c+"=$"+(i+1)).join(",")+" WHERE id=$"+(columns.length+1)+" RETURNING id";
     row=await client.query<{id:string}>(sql,[...storedValues,id]);
     if(!row.rowCount)error(404,"Data tidak ditemukan.");
   } else {
     const sql="INSERT INTO "+config.table+"("+columns.join(",")+") VALUES ("+columns.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id";
     row=await client.query<{id:string}>(sql,storedValues);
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
/** Short, non-sensitive description of a deleted row for the activity log (no NIK, phone, address). */
function deletedSummary(r:Record<string,unknown>):Record<string,unknown>{
 const out:Record<string,unknown>={};
 for(const k of ["id","nama","kode","nis","judul","nomor","jenjang_id","kelas_id","santri_id","tahun_ajaran_id","semester_id","mata_pelajaran_id","hari","mulai","selesai","status"])if(r[k]!==undefined&&r[k]!==null)out[k]=r[k] instanceof Date?dateKey(r[k]):r[k];
 return out;
}
async function removeResource(actor:Actor,key:string,id:string):Promise<Response>{
 const config=RESOURCES[key];authorize(actor,config.write);
 // Owner rule (2026-12-06): data may be deleted by the roles that can write it. Foreign keys are RESTRICT,
 // so data still in use is refused with a 409 naming what uses it; nothing cascades into exam/publication data.
 if(key==="jenjang")error(403,"Jenjang Ula dan Wustho adalah jenjang pokok sistem dan tidak dapat dihapus.");
 if(!uuid(id))error(400,"ID tidak valid.");
 await transaction(async client=>{
   await scopeRecord(client,actor,key,id);
   let removedHistory:unknown[]|null=null;
   if(key==="kurikulum"){
     const used=Number((await client.query("SELECT count(*)::integer AS n FROM kurikulum_mapel WHERE kurikulum_id=$1",[id])).rows[0].n);
     if(used)error(409,"Kurikulum masih memiliki "+used+" alokasi mapel. Hapus alokasinya dulu di Alokasi Mapel.");
     // Revision history belongs to this curriculum only; keep a copy in the activity log, then remove it so the row can go.
     removedHistory=(await client.query("DELETE FROM kurikulum_riwayat WHERE kurikulum_id=$1 RETURNING sumber,aksi,dibuat",[id])).rows;
   }
   if(key==="alokasi-mapel"){
     const old=await client.query("SELECT km.kelas_id,km.mata_pelajaran_id,k.tahun_ajaran_id FROM kurikulum_mapel km JOIN kurikulum k ON k.id=km.kurikulum_id WHERE km.id=$1 FOR UPDATE OF km",[id]);
     if(!old.rowCount)error(404,"Alokasi kurikulum tidak ditemukan.");
     const o=old.rows[0];
     const depend=await client.query("SELECT EXISTS(SELECT 1 FROM jadwal_pelajaran j JOIN semester s ON s.id=j.semester_id WHERE j.kelas_id=$1 AND j.mata_pelajaran_id=$2 AND s.tahun_ajaran_id=$3) AS jadwal,EXISTS(SELECT 1 FROM ujian_jadwal u JOIN ujian_periode p ON p.id=u.periode_id WHERE u.kelas_id=$1 AND u.mata_pelajaran_id=$2 AND p.tahun_ajaran_id=$3) AS ujian",[o.kelas_id,o.mata_pelajaran_id,o.tahun_ajaran_id]);
     if(depend.rows[0].jadwal||depend.rows[0].ujian)error(409,"Alokasi dipakai oleh jadwal atau ujian pada tahun ajaran terkait, tidak dapat dihapus.");
   }
   if(scopedJenjang(actor)){
    const current=(await client.query("SELECT * FROM "+config.table+" WHERE id=$1",[id])).rows[0];
    await scopeWrite(client,actor,key,{...current,id});
   }
   const row=await client.query("DELETE FROM "+config.table+" WHERE id=$1 RETURNING *",[id]);
   if(!row.rowCount)error(404,"Data tidak ditemukan.");
   await audit(client,actor,"hapus",key,id,{data:deletedSummary(row.rows[0]),...(removedHistory?{riwayat_dihapus:removedHistory.length}:{})});
 });
 return json({ok:true});
}
async function profile(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET") {
   const result=await pool.query("SELECT * FROM madrasah_profile WHERE id='primary'");
   return json({item:result.rows[0]});
 }
 authorize(actor,["admin"]);
 const input=await readBody(request);
 const keys=["nama","alamat","telepon","email","kepala_madrasah","nomor_statistik","npsn","nomor_izin","tanggal_izin","instansi_penerbit","nomor_sk_pendirian","tanggal_pendirian","nama_yayasan","nama_pimpinan"];
 for(const k of Object.keys(input))if(!keys.includes(k))error(400,"Kolom tidak dikenal.");
 const data:Record<string,string|null>={};
 for(const k of keys)if(Object.hasOwn(input,k)){
  if(["tanggal_izin","tanggal_pendirian"].includes(k))data[k]=validDate(input[k]);
  else data[k]=text(input[k],k==="alamat"?500:k==="nomor_statistik"?40:k==="npsn"?16:k==="instansi_penerbit"||k==="nama_yayasan"||k==="nama_pimpinan"?160:120,k==="nama")??"";
 }
 if(data.npsn&&!/^[0-9]{8}$/.test(data.npsn))error(400,"NPSN harus 8 digit.");
 if(!Object.keys(data).length)error(400,"Tidak ada perubahan.");
 if(data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))error(400,"Email tidak valid.");
 await transaction(async client=>{
   const cols=Object.keys(data);
   await client.query("UPDATE madrasah_profile SET "+cols.map((k,i)=>k+"=$"+(i+1)).join(",")+",updated_at=now() WHERE id='primary'",Object.values(data));
   await audit(client,actor,"ubah","profil","primary",{fields:cols});
 });
 return json({ok:true});
}
async function organisation(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET"){
  const scope=scopedJenjang(actor);
  const withHistory=actor.role==="admin"&&new URL(request.url).searchParams.get("riwayat")==="1";
  const r=await pool.query("SELECT o.id,o.jenjang_id,o.jabatan,o.asatidz_id,a.nama AS nama,o.tanggal_mulai,o.tanggal_selesai,o.nomor_sk,o.uraian_tugas,COALESCE(o.jenis_tugas,j.jenis_tugas) AS jenis_tugas,o.aktif,o.dibuat FROM madrasah_organisasi o JOIN asatidz a ON a.id=o.asatidz_id JOIN madrasah_jabatan j ON j.nama=o.jabatan WHERE 1=1"+(withHistory?"":" AND o.aktif")+(scope?" AND (o.jenjang_id=$1 OR o.jenjang_id IS NULL)":"")+" ORDER BY o.aktif DESC,o.jenjang_id NULLS FIRST,o.jabatan,a.nama",scope?[scope]:[]);
  return json({items:r.rows});
 }
 if(actor.role!=="admin")error(403,"Pengelolaan organisasi hanya untuk Admin.");
 const path=new URL(request.url).pathname.split("/").filter(Boolean),id=path[3];
 if(id&&!uuid(id))error(400,"ID tidak valid.");
 if(request.method==="DELETE"){
  if(!id)error(400,"ID wajib diisi.");
  await transaction(async db=>{const r=await db.query("UPDATE madrasah_organisasi SET aktif=false WHERE id=$1 AND aktif RETURNING id",[id]);if(!r.rowCount)error(404,"Penugasan tidak ditemukan.");await audit(db,actor,"akhiri","organisasi",id);});return json({ok:true});
 }
 const body=await readBody(request);
 if(Object.keys(body).some(k=>!["jenjang_id","jabatan","asatidz_id","tanggal_mulai","tanggal_selesai","nomor_sk","uraian_tugas","jenis_tugas"].includes(k)))error(400,"Kolom organisasi tidak dikenali.");
 const jenjang=body.jenjang_id===null||body.jenjang_id===""?null:body.jenjang_id;
 if(jenjang!==null&&jenjang!=="ula"&&jenjang!=="wustho")error(400,"Jenjang tidak dikenal.");
 const jabatan=body.jabatan,teacher=body.asatidz_id;
 if(typeof jabatan!=="string"||jabatan.length>100)error(400,"Jabatan tidak dikenal.");
 if(typeof teacher!=="string"||!uuid(teacher))error(400,"Guru tidak valid.");
 if(jabatan==="Kepala Madrasah")error(400,"Kepala Madrasah ditetapkan melalui bagian Kepala per Jenjang agar riwayat tidak ganda.");
 const mulai=validDate(body.tanggal_mulai),selesai=validDate(body.tanggal_selesai);
 const nomorSK=text(body.nomor_sk,140),uraianTugas=text(body.uraian_tugas,1000);
 if(body.jenis_tugas!==undefined&&body.jenis_tugas!==null&&!["Pokok","Tambahan"].includes(String(body.jenis_tugas)))error(400,"Jenis tugas tidak sesuai.");
 if(mulai&&selesai&&selesai<mulai)error(400,"Tanggal selesai sebelum tanggal mulai.");
 if(selesai&&selesai>new Date().toISOString().slice(0,10))error(400,"Tanggal selesai belum terjadi.");
 const row=await transaction(async db=>{
  const ok=await db.query("SELECT id FROM asatidz WHERE id=$1 AND aktif",[teacher]);if(!ok.rowCount)error(400,"Guru tidak aktif.");
  const posisi=(await db.query("SELECT jenis_tugas,aktif FROM madrasah_jabatan WHERE nama=$1",[jabatan])).rows[0];
  if(!posisi||!posisi.aktif)error(400,"Jabatan tidak ditemukan atau nonaktif.");
  const jenis=body.jenis_tugas==null?posisi.jenis_tugas:String(body.jenis_tugas);
  const q=id?await db.query("UPDATE madrasah_organisasi SET jenjang_id=$2,jabatan=$3,asatidz_id=$4,tanggal_mulai=$5,tanggal_selesai=$6,nomor_sk=$7,uraian_tugas=$8,jenis_tugas=$9,aktif=($6::date IS NULL) WHERE id=$1 AND aktif RETURNING id",[id,jenjang,jabatan,teacher,mulai,selesai,nomorSK,uraianTugas,jenis]):await db.query("INSERT INTO madrasah_organisasi(jenjang_id,jabatan,asatidz_id,tanggal_mulai,tanggal_selesai,nomor_sk,uraian_tugas,jenis_tugas,aktif) VALUES($1,$2,$3,$4,$5,$6,$7,$8,($5::date IS NULL)) RETURNING id",[jenjang,jabatan,teacher,mulai,selesai,nomorSK,uraianTugas,jenis]);
  if(!q.rowCount)error(404,"Penugasan tidak ditemukan.");await audit(db,actor,id?"ubah":"tambah","organisasi",q.rows[0].id,{jabatan,jenjang_id:jenjang});return q.rows[0].id;
 });return json({ok:true,id:row});
}
async function institutionalDocuments(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET"){
  const path=new URL(request.url).pathname.split("/").filter(Boolean),id=path[3];
  if(id){
   if(!uuid(id))error(400,"ID tidak valid.");
   const r=await pool.query("SELECT mime,data FROM madrasah_dokumen WHERE id=$1",[id]);if(!r.rowCount)error(404,"Dokumen tidak ditemukan.");
   const x=r.rows[0],ext=x.mime==="application/pdf"?"pdf":x.mime==="image/png"?"png":x.mime==="image/webp"?"webp":"jpg";
   return new Response(new Uint8Array(x.data),{headers:{"Content-Type":x.mime,"Content-Disposition":'attachment; filename="dokumen-lembaga.'+ext+'"',"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
  }
  const r=await pool.query("SELECT id,kategori,nama_berkas,mime,ukuran,dibuat FROM madrasah_dokumen ORDER BY dibuat DESC LIMIT 200");
  return json({items:r.rows});
 }
 if(actor.role!=="admin")error(403,"Dokumen kelembagaan hanya dapat diubah Admin.");
 const path=new URL(request.url).pathname.split("/").filter(Boolean),id=path[3];
 if(request.method==="DELETE"){
  if(!id||!uuid(id))error(400,"ID tidak valid.");
  await transaction(async db=>{const r=await db.query("DELETE FROM madrasah_dokumen WHERE id=$1 RETURNING id",[id]);if(!r.rowCount)error(404,"Dokumen tidak ditemukan.");await audit(db,actor,"hapus","dokumen-lembaga",id);});return json({ok:true});
 }
 if(request.method!=="POST")error(405,"Metode tidak didukung.");
 const form=await request.formData(),file=form.get("file"),kategori=form.get("kategori");
 if(!(file instanceof File)||!INSTITUTION_DOCUMENT_CATEGORIES.includes(kategori as typeof INSTITUTION_DOCUMENT_CATEGORIES[number])||file.size<1||file.size>3145728||!INSTITUTION_DOCUMENT_MIMES.includes(file.type as typeof INSTITUTION_DOCUMENT_MIMES[number]))error(400,"Dokumen harus PDF atau gambar maksimal 3 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(file.type==="application/pdf"?!(bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45):!hasSignature(bytes,file.type))error(400,"Isi dokumen tidak valid.");
 await transaction(async db=>{const r=await db.query("INSERT INTO madrasah_dokumen(kategori,nama_berkas,mime,ukuran,data,diunggah_oleh) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",[kategori,file.name.slice(0,180),file.type,file.size,Buffer.from(bytes),actor.id]);await audit(db,actor,"unggah","dokumen-lembaga",r.rows[0].id,{kategori,mime:file.type});});
 return json({ok:true},201);
}
async function kepalaJenjang(request:Request,actor:Actor):Promise<Response>{
 if(request.method==="GET"){
  const scope=scopedJenjang(actor),args=scope?[scope]:[];
  const history=actor.role==="admin"&&new URL(request.url).searchParams.get("riwayat")==="1";
  const r=await pool.query("SELECT k.id,k.jenjang_id,k.asatidz_id,a.nama AS kepala,k.user_id,k.tanggal_mulai,k.tanggal_selesai,k.aktif,k.dibuat FROM kepala_jenjang k JOIN asatidz a ON a.id=k.asatidz_id WHERE 1=1"+(history?"":" AND k.aktif")+(scope?" AND k.jenjang_id=$1":"")+" ORDER BY k.jenjang_id,k.aktif DESC,k.dibuat DESC",args);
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
  if(user){const x=await db.query("SELECT id FROM users WHERE id=$1 AND role='kepala_madrasah' AND active",[user]);if(!x.rowCount)error(400,"Akun bukan kepala madrasah aktif.");
   const other=await db.query("SELECT jenjang_id FROM kepala_jenjang WHERE user_id=$1 AND aktif AND jenjang_id<>$2",[user,jenjang]);if(other.rowCount)error(409,"Akun ini sudah terhubung pada jenjang lain.");}
  const old=await db.query("SELECT * FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif FOR UPDATE",[jenjang]);
  const prev=old.rows[0];
  if(prev&&prev.asatidz_id===asatidz){
   if(mulai!==null&&prev.tanggal_mulai!==null&&dateKey(prev.tanggal_mulai)!==mulai)error(409,"Tanggal mulai jabatan terdahulu tidak dapat diubah.");
   if(prev.user_id!==user){
    await db.query("UPDATE kepala_jenjang SET user_id=$2 WHERE id=$1",[prev.id,user]);
    await audit(db,actor,"tautkan-akun","kepala-jenjang",prev.id,{jenjang,user_id:user});
   }
   if(mulai!==null&&prev.tanggal_mulai===null)await db.query("UPDATE kepala_jenjang SET tanggal_mulai=$2 WHERE id=$1",[prev.id,mulai]);
   return prev.id;
  }
  if(prev){
   if(mulai===null)error(409,"Tanggal mulai pengganti wajib diisi agar riwayat kepala sebelumnya tidak dikarang.");
   if(prev.tanggal_mulai!==null&&(dateKey(prev.tanggal_mulai)??"")>mulai)error(409,"Tanggal pengganti lebih awal dari kepala sebelumnya.");
   if(mulai>new Date().toISOString().slice(0,10))error(409,"Tanggal pengganti belum terjadi.");
   await db.query("UPDATE kepala_jenjang SET aktif=false,tanggal_selesai=$2::date WHERE id=$1",[prev.id,mulai]);
  }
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
 if(!actor)error(401,"Silakan masuk.");authorize(actor,["admin"]);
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
 const scope=scopedJenjang(actor);
 if(scope){const ok=await pool.query("SELECT 1 FROM santri_master t WHERE t.id=$1 AND ("+scopePredicate("santri",scope)+")",[studentId]);if(!ok.rowCount)error(403,"Santri di luar jenjang Anda.");}
 if(request.method!=="GET"&&actor.role!=="admin"&&actor.role!=="operator")error(403,"Perubahan hubungan wali hanya untuk Admin atau Operator.");
 if(request.method==="GET"){
   const r=await pool.query("SELECT sw.*,w.nama,w.telepon,w.alamat FROM santri_wali sw JOIN wali_santri w ON w.id=sw.wali_id WHERE sw.santri_id=$1 ORDER BY sw.utama DESC,w.nama",[studentId]);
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
 // Activity history is global; do not expose other levels to a scoped principal.
 authorize(actor,["admin"]);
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
 if(["santri","asatidz","wali"].includes(key)&&actor.role!=="admin"&&actor.role!=="operator")error(403,"Impor/ekspor identitas khusus Admin dan Operator.");
 const {default:ExcelJS}=await import("exceljs");
 const fields=conf.fields.map(f=>f.name);
 if(request.method==="GET"){
   const scoped=scopedJenjang(actor),params=scoped?[scoped]:[];
   const where=scoped?" WHERE "+scopePredicate(key,scoped):"";
   const select=key==="santri"?"t.id,"+fields.map(f=>"t."+f).join(",")+",(SELECT sw.wali_id FROM santri_wali sw WHERE sw.santri_id=t.id ORDER BY sw.utama DESC LIMIT 1) AS wali_utama_id,(SELECT sw.hubungan FROM santri_wali sw WHERE sw.santri_id=t.id ORDER BY sw.utama DESC LIMIT 1) AS wali_utama_hubungan":key==="asatidz"||key==="wali"?"t.id,"+fields.map(f=>"t."+f).join(","):fields.join(",");
   const data=await pool.query("SELECT "+select+" FROM "+conf.table+" t"+where+" ORDER BY "+conf.order+" LIMIT 5000",params);
   const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet(key);
   const headers=key==="santri"?["id",...fields,"wali_utama_id","wali_utama_hubungan"]:key==="asatidz"||key==="wali"?["id",...fields]:fields;
   ws.addRow(headers);
   for(const row of data.rows)ws.addRow(headers.map(f=>row[f] instanceof Date?row[f].toISOString().slice(0,10):row[f]??""));
   ws.getRow(1).font={bold:true};ws.views=[{state:"frozen",ySplit:1}];
   for(const col of ws.columns)col.width=22;
   for(const label of ["nis","nisn","nik","nomor_kk","telepon","kode_pos"]){const n=headers.indexOf(label);if(n>=0)ws.getColumn(n+1).numFmt="@";}
   const bytes=await wb.xlsx.writeBuffer();
   return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="'+key+'-diniyah.xlsx"',"Cache-Control":"private,no-store"}});
 }
 authorize(actor,conf.write);
 const url=new URL(request.url),preview=url.searchParams.get("preview")==="1";
 const form=await request.formData();
 const file=form.get("file");
 if(!(file instanceof File)||file.size>5_000_000||file.size<1)error(400,"Unggah berkas .xlsx maksimal 5 MB.");
 if(!file.name.toLowerCase().endsWith(".xlsx"))error(400,"Hanya format Excel .xlsx.");
 const wb=new ExcelJS.Workbook();
 await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
 const sheet=wb.worksheets[0];if(!sheet)error(400,"Lembar Excel kosong.");
 const headers=(sheet.getRow(1).values as unknown[]).slice(1).map(v=>String(v??"").trim().toLowerCase());
 if(sheet.rowCount>1001)error(413,"Maksimal 1000 baris per impor.");
 if(key==="santri"){
   try{validateImportHeaders(headers,[...fields,"wali_utama_id","wali_utama_hubungan"]);}catch(e){error(400,(e as Error).message);}
   const rows:{line:number;id:string|null;nis:string|null;waliId:string|null;hubungan:string|null;data:Record<string,unknown>}[]=[];
   for(let n=2;n<=sheet.rowCount;n++){
     const row=sheet.getRow(n);const raw:Record<string,unknown>={};let nonempty=false;
     for(let i=0;i<headers.length;i++){
       const label=headers[i],cell=row.getCell(i+1).value;
       const value=cell instanceof Date?cell.toISOString().slice(0,10):cell===null?"":typeof cell==="object"&&cell!==null?"":String(cell);
       if(value!=="")nonempty=true;
       if(label!=="id"&&!label.startsWith("wali_utama_")&&value!=="")raw[label]=value;
     }
     if(!nonempty)continue;
     const externalId=headers.includes("id")?String(row.getCell(headers.indexOf("id")+1).value??"").trim():"";
     if(externalId&&!uuid(externalId))error(400,"Baris "+n+": ID santri tidak valid.");
     const nis=String(raw.nis??"").trim()||null;
     const waliId=headers.includes("wali_utama_id")?String(row.getCell(headers.indexOf("wali_utama_id")+1).value??"").trim()||null:null;
     const hubungan=headers.includes("wali_utama_hubungan")?String(row.getCell(headers.indexOf("wali_utama_hubungan")+1).value??"").trim()||null:null;
     if(waliId&&!uuid(waliId))error(400,"Baris "+n+": ID wali utama tidak valid.");
     if(hubungan&&(!waliId||hubungan.length>60))error(400,"Baris "+n+": hubungan wali tidak valid atau ID wali belum diisi.");
     if(!externalId&&!nis)error(400,"Baris "+n+": ID atau NIS harus diisi.");
     try{
       for(const [field,length,label] of [["nisn",10,"NISN"],["nik",16,"NIK"],["nomor_kk",16,"Nomor KK"]] as const){if(raw[field]!==undefined)raw[field]=normalizeIdentifier(raw[field],length,label);}
       const normalized=Object.keys(raw).length?normalize("santri",raw,false):{};
       if(normalized.nama&&typeof normalized.nama==="string")normalized.nama=normalized.nama.toLocaleUpperCase("id-ID");
       rows.push({line:n,id:externalId||null,nis,waliId,hubungan,data:normalized});
     }catch(e){if(e instanceof ApiError)error(400,"Baris "+n+": "+e.message);throw e;}
   }
   if(!rows.length)error(400,"Tidak ada data yang dapat diproses.");
   const ids=new Set<string>(),nises=new Set<string>();
   for(const row of rows){if(row.id){if(ids.has(row.id))error(400,"ID berulang dalam Excel.");ids.add(row.id);}if(row.nis){if(nises.has(row.nis))error(400,"NIS berulang dalam Excel.");nises.add(row.nis);}}
   const run=async(db:PoolClient,apply:boolean)=>{
     let updated=0,created=0;const errors:string[]=[];
     for(const item of rows){
       const existing=item.id?(await db.query("SELECT id,nis FROM santri_master WHERE id=$1",[item.id])).rows[0]:null;
       const byNis=item.nis?(await db.query("SELECT id,nis FROM santri_master WHERE nis=$1",[item.nis])).rows[0]:null;
       if(item.id&&!existing){errors.push("Baris "+item.line+": ID santri tidak ditemukan.");continue;}
       if(existing&&byNis&&existing.id!==byNis.id){errors.push("Baris "+item.line+": ID dan NIS menunjuk santri berbeda.");continue;}
       const target=existing??byNis;
       let targetId:string;
       if(target){
         const updates=Object.entries(item.data).filter(([field])=>field!=="nis" || target.nis===item.nis);
         if(item.nis&&target.nis!==item.nis){errors.push("Baris "+item.line+": perubahan NIS harus dilakukan dari formulir santri.");continue;}
         if(apply&&updates.length){const cols=updates.map(x=>x[0]),values=updates.map(x=>x[1]);await db.query("UPDATE santri_master SET "+cols.map((c,i)=>c+"=$"+(i+1)).join(",")+" WHERE id=$"+(cols.length+1),[...values,target.id]);}
         targetId=target.id as string;updated++;
       }else{
         if(!item.data.nama||!item.data.jenis_kelamin){errors.push("Baris "+item.line+": nama dan jenis_kelamin wajib untuk santri baru.");continue;}
         if(apply){const cols=Object.keys(item.data),values=Object.values(item.data);const inserted=await db.query("INSERT INTO santri_master("+cols.join(",")+") VALUES("+cols.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id",values);targetId=inserted.rows[0].id as string;}
         else targetId="";
         created++;
       }
       if(item.waliId&&apply){
         const available=await db.query("SELECT 1 FROM wali_santri WHERE id=$1 AND aktif",[item.waliId]);
         if(!available.rowCount){errors.push("Baris "+item.line+": wali aktif tidak ditemukan.");continue;}
         const old=await db.query("SELECT hubungan FROM santri_wali WHERE santri_id=$1 AND wali_id=$2",[targetId!,item.waliId]);
         const relation=item.hubungan??old.rows[0]?.hubungan??"Wali";
         await db.query("UPDATE santri_wali SET utama=false WHERE santri_id=$1",[targetId!]);
         await db.query("INSERT INTO santri_wali(santri_id,wali_id,hubungan,utama) VALUES($1,$2,$3,true) ON CONFLICT(santri_id,wali_id) DO UPDATE SET hubungan=excluded.hubungan,utama=true",[targetId!,item.waliId,relation]);
       }
     }
     return {created,updated,errors};
   };
   const db=await pool.connect();
   try{
     await db.query("BEGIN");
     const result=await run(db,true);
     if(result.errors.length){await db.query("ROLLBACK");return json({...result,error:"Periksa baris bermasalah; tidak ada data tersimpan."},400);}
     if(preview){await db.query("ROLLBACK");return json({...result,preview:true,rows:rows.length});}
     await audit(db,actor,"impor","santri",null,{...result,mode:"upsert"});
     await db.query("COMMIT");return json({ok:true,imported:result.created+result.updated,...result},201);
   }catch(e){await db.query("ROLLBACK");throw e;}finally{db.release();}
 }
 if(key==="asatidz"){
   try{validateTeacherImportHeaders(headers,fields);}catch(e){error(400,(e as Error).message);}
   const rows:{line:number;id:string|null;number:string|null;data:Record<string,unknown>}[]=[];
   for(let n=2;n<=sheet.rowCount;n++){
     const row=sheet.getRow(n),values:Record<string,unknown>={},found=Object.fromEntries(headers.map((h,i)=>[h,row.getCell(i+1).value]));
     const id=String(found.id??"").trim()||null,number=String(found.nomor_induk??"").trim()||null;
     if(id&&!uuid(id))error(400,"Baris "+n+": ID guru tidak valid.");
     for(const h of headers){if(h==="id")continue;const v=found[h];if(v===null||v===undefined||v==="")continue;if(typeof v==="object"&&!(v instanceof Date))error(400,"Baris "+n+": nilai sel tidak valid.");values[h]=v instanceof Date?v.toISOString().slice(0,10):String(v);}
     if(!Object.keys(values).length&&!id)continue;
     if(!id&&!number)error(400,"Baris "+n+": ID atau nomor induk wajib.");
     if(Object.hasOwn(values,"nik"))try{values.nik=normalizeTeacherNIK(values.nik);}catch(e){error(400,"Baris "+n+": "+(e as Error).message);}
     const data=normalize("asatidz",values,false);if(typeof data.nama==="string")data.nama=data.nama.toLocaleUpperCase("id-ID");
     rows.push({line:n,id,number,data});
   }
   if(!rows.length)error(400,"Excel tidak memiliki baris data.");
   if(rows.length>1000)error(413,"Maksimal 1000 baris.");
   const seen=new Set<string>();for(const row of rows){const match=row.id?"id:"+row.id:"no:"+row.number;if(seen.has(match))error(400,"Pencocokan guru berulang dalam Excel.");seen.add(match);}
   const db=await pool.connect();try{
     await db.query("BEGIN");let updated=0,created=0;const errors:string[]=[];
     for(const row of rows){
       const byId=row.id?(await db.query("SELECT id,nomor_induk FROM asatidz WHERE id=$1",[row.id])).rows[0]:null;
       const byNum=row.number?(await db.query("SELECT id,nomor_induk FROM asatidz WHERE nomor_induk=$1",[row.number])).rows[0]:null;
       if(row.id&&!byId){errors.push("Baris "+row.line+": ID tidak ditemukan.");continue;}
       if(byId&&byNum&&byId.id!==byNum.id){errors.push("Baris "+row.line+": ID dan nomor induk berbeda.");continue;}
       const found=byId??byNum;
       if(found){if(row.number&&found.nomor_induk!==row.number){errors.push("Baris "+row.line+": nomor induk tidak cocok.");continue;}
         const fields=Object.keys(row.data).filter(k=>k!=="nomor_induk");if(fields.length)await db.query("UPDATE asatidz SET "+fields.map((k,i)=>k+"=$"+(i+1)).join(",")+" WHERE id=$"+(fields.length+1),[...fields.map(k=>row.data[k]),found.id]);updated++;
       }else{if(!row.data.nama){errors.push("Baris "+row.line+": nama guru baru wajib.");continue;}
         const fields=Object.keys(row.data);await db.query("INSERT INTO asatidz("+fields.join(",")+") VALUES("+fields.map((_,i)=>"$"+(i+1)).join(",")+")",Object.values(row.data));created++;}
     }
     if(errors.length){await db.query("ROLLBACK");return json({error:"Tidak ada data disimpan. Periksa kesalahan.",errors,created,updated},400);}
     if(preview){await db.query("ROLLBACK");return json({preview:true,rows:rows.length,created,updated});}
     await audit(db,actor,"impor","asatidz",null,{created,updated});await db.query("COMMIT");return json({ok:true,imported:created+updated,created,updated},201);
   }catch(e){await db.query("ROLLBACK");throw e;}finally{db.release();}
 }

 if(key==="wali"){
   try{validateGuardianImportHeaders(headers,fields);}catch(e){error(400,(e as Error).message);}
   const rows:{line:number;id:string|null;nik:string|null;data:Record<string,unknown>}[]=[];
   for(let n=2;n<=sheet.rowCount;n++){
     const source=sheet.getRow(n),found=Object.fromEntries(headers.map((h,i)=>[h,source.getCell(i+1).value]));
     const id=String(found.id??"").trim()||null,raw:Record<string,unknown>={};
     if(id&&!uuid(id))error(400,"Baris "+n+": ID orang tua/wali tidak valid.");
     for(const field of fields){
       const v=found[field];
       if(v===null||v===undefined||v==="")continue;
       if(typeof v==="object"&&!(v instanceof Date))error(400,"Baris "+n+": isi sel "+field+" tidak valid.");
       raw[field]=v instanceof Date?v.toISOString().slice(0,10):String(v);
     }
     if(!Object.keys(raw).length&&!id)continue;
     const nik=String(raw.nik??"").trim()||null;
     if(!id&&!nik)error(400,"Baris "+n+": wajib memiliki ID atau NIK untuk mencegah duplikasi.");
     let data:Record<string,unknown>;
     try{data=Object.keys(raw).length?normalize("wali",raw,false):{};}catch(e){if(e instanceof ApiError)error(400,"Baris "+n+": "+e.message);throw e;}
     if(typeof data.nama==="string")data.nama=data.nama.toLocaleUpperCase("id-ID");
     rows.push({line:n,id,nik,data});
   }
   if(!rows.length)error(400,"Tidak ada data wali untuk diimpor.");
   const ids=new Set<string>(),niks=new Set<string>();
   for(const row of rows){
     if(row.id){if(ids.has(row.id))error(400,"ID wali berulang dalam Excel.");ids.add(row.id);}
     if(row.nik){if(niks.has(row.nik))error(400,"NIK wali berulang dalam Excel.");niks.add(row.nik);}
   }
   const db=await pool.connect();
   try{
     await db.query("BEGIN");
     let created=0,updated=0;const errors:string[]=[];
     for(const row of rows){
       const byId=row.id?(await db.query("SELECT id,nik FROM wali_santri WHERE id=$1",[row.id])).rows[0]:null;
       const byNik=row.nik?(await db.query("SELECT id,nik FROM wali_santri WHERE nik=$1",[row.nik])).rows[0]:null;
       if(row.id&&!byId){errors.push("Baris "+row.line+": ID wali tidak ditemukan.");continue;}
       if(byId&&byNik&&byId.id!==byNik.id){errors.push("Baris "+row.line+": ID dan NIK menunjuk orang berbeda.");continue;}
       const target=byId??byNik,entries=Object.entries(row.data);
       if(target){
         if(entries.length){await db.query("UPDATE wali_santri SET "+entries.map(([field],i)=>field+"=$"+(i+1)).join(",")+" WHERE id=$"+(entries.length+1),[...entries.map(([,value])=>value),target.id]);}
         updated++;
       }else{
         if(!row.data.nama){errors.push("Baris "+row.line+": nama wajib untuk wali baru.");continue;}
         const cols=Object.keys(row.data);
         await db.query("INSERT INTO wali_santri("+cols.join(",")+") VALUES("+cols.map((_,i)=>"$"+(i+1)).join(",")+")",Object.values(row.data));
         created++;
       }
     }
     if(errors.length){await db.query("ROLLBACK");return json({error:"Tidak ada data disimpan. Periksa baris bermasalah.",errors,created,updated},400);}
     if(preview){await db.query("ROLLBACK");return json({preview:true,rows:rows.length,created,updated});}
     await audit(db,actor,"impor","wali",null,{created,updated,mode:"upsert"});
     await db.query("COMMIT");return json({ok:true,imported:created+updated,created,updated},201);
   }catch(e){await db.query("ROLLBACK");throw e;}finally{db.release();}
 }
 if(!headers.includes("nama"))error(400,"Kolom nama wajib ada pada baris pertama.");
 const records:Record<string,unknown>[]=[];
 for(let n=2;n<=sheet.rowCount;n++){
   const row=sheet.getRow(n),record:Record<string,unknown>={};let empty=true;
   for(let i=0;i<headers.length;i++){
     const keyField=headers[i],cell=row.getCell(i+1).value;
     if(!fields.includes(keyField))continue;
     const value=cell instanceof Date?cell.toISOString().slice(0,10):cell===null?"":typeof cell==="object"&&cell!==null?"":cell;
     record[keyField]=value;if(value!==""&&value!==null)empty=false;
   }
   if(empty)continue;
   try{const normalized=normalize(key,record,true);if(["wali","asatidz"].includes(key)&&typeof normalized.nama==="string")normalized.nama=(normalized.nama as string).toLocaleUpperCase("id-ID");records.push(normalized);}
   catch(e){if(e instanceof ApiError)error(400,"Baris "+n+": "+e.message);throw e;}
 }
 if(!records.length)error(400,"Tidak ada baris data yang bisa diimpor.");
 await transaction(async db=>{for(const record of records){const cols=Object.keys(record);await db.query("INSERT INTO "+conf.table+"("+cols.join(",")+") VALUES("+cols.map((_,i)=>"$"+(i+1)).join(",")+")",Object.values(record));}await audit(db,actor,"impor",key,null,{jumlah:records.length});});
 return json({ok:true,imported:records.length},201);
}
async function asatidzSummary(actor:Actor):Promise<Response>{
 authorize(actor,staff);
 const scope=scopedJenjang(actor);
 const r=await pool.query("SELECT a.id,a.nama,a.nik,a.jenis_kelamin,a.tempat_lahir,a.tanggal_lahir,a.agama,a.telepon,a.email,a.alamat,a.rt,a.rw,a.desa_kelurahan,a.kecamatan,a.kabupaten_kota,a.provinsi,a.status_kepegawaian,a.tmt,a.nomor_sk FROM asatidz a"+(scope?" WHERE "+scopePredicate("asatidz",scope,"a"):""));
 const count={ula:0,wustho:0};
 for(const jenjang of ["ula","wustho"] as const){if(!scope||scope===jenjang){const x=await pool.query("SELECT COUNT(DISTINCT a.id)::integer n FROM asatidz a WHERE "+scopePredicate("asatidz",jenjang,"a"));count[jenjang]=x.rows[0].n;}}
 const sum=r.rows.reduce((n,x)=>n+teacherCompleteness(x,0,0).percent,0);
 const unmapped=await pool.query("SELECT count(*)::integer n FROM asatidz a WHERE NOT EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas c ON c.id=p.kelas_id WHERE p.asatidz_id=a.id) AND NOT EXISTS(SELECT 1 FROM kepala_jenjang k WHERE k.asatidz_id=a.id AND k.aktif)"+(scope?" AND "+scopePredicate("asatidz",scope,"a"):""));
 return json({jumlah:r.rows.length,ula:count.ula,wustho:count.wustho,belum:unmapped.rows[0].n,persen:r.rows.length?Math.round(sum/r.rows.length):0});
}
async function santriSummary(actor:Actor):Promise<Response>{
 authorize(actor,financeRead);
 const scope=scopedJenjang(actor);
 const where=scope?" WHERE EXISTS(SELECT 1 FROM riwayat_pendidikan rp JOIN kelas cp ON cp.id=rp.kelas_id WHERE rp.santri_id=s.id AND rp.status='Aktif' AND cp.jenjang_id=$1)":"";
 const r=await pool.query("SELECT s.id,s.nis,s.nama,s.jenis_kelamin,s.tempat_lahir,s.tanggal_lahir,s.nik,s.nisn,s.alamat,s.rt,s.rw,s.dusun,s.desa_kelurahan,s.kecamatan,s.kabupaten_kota,s.provinsi,s.kode_pos,s.aktif, "+
  "(SELECT COUNT(*)::integer FROM santri_wali sw WHERE sw.santri_id=s.id) AS wali_count, "+
  "(SELECT COUNT(*)::integer FROM riwayat_pendidikan rp WHERE rp.santri_id=s.id) AS riwayat_count, "+
  "cl.nama AS kelas,cl.jenjang_id "+
  "FROM santri_master s LEFT JOIN LATERAL (SELECT c.nama,c.jenjang_id FROM riwayat_pendidikan rp JOIN kelas c ON c.id=rp.kelas_id WHERE rp.santri_id=s.id AND rp.status='Aktif' ORDER BY rp.dibuat DESC LIMIT 1) cl ON true"+where+" ORDER BY s.nama",scope?[scope]:[]);
 const groups=new Map<string,{jenjang:string;kelas:string;jumlah:number;filled:number;total:number}>();
 let totalFilled=0,totalFields=0;
 for(const row of r.rows){const x=completeness(row,row.wali_count>0,row.riwayat_count>0);totalFilled+=x.filled;totalFields+=x.total;
   const key=(row.jenjang_id??"belum")+":"+(row.kelas??"Belum ditempatkan");
   const g=groups.get(key)??{jenjang:row.jenjang_id??"belum",kelas:row.kelas??"Belum ditempatkan",jumlah:0,filled:0,total:0};
   g.jumlah++;g.filled+=x.filled;g.total+=x.total;groups.set(key,g);
 }
 return json({jumlah:r.rows.length,filled:totalFilled,total:totalFields,persen:totalFields?Math.round(100*totalFilled/totalFields):0,
   kelas:[...groups.values()].map(x=>({...x,persen:x.total?Math.round(100*x.filled/x.total):0})).sort((a,b)=>a.jenjang.localeCompare(b.jenjang)||a.kelas.localeCompare(b.kelas))});
}
async function santriAssets(request:Request,actor:Actor,path:string[]):Promise<Response>{
 authorize(actor,staff);
 const id=path[1];if(!uuid(id))error(400,"ID santri tidak valid.");
 const scope=scopedJenjang(actor);
 if(scope){const r=await pool.query("SELECT 1 FROM santri_master t WHERE t.id=$1 AND ("+scopePredicate("santri",scope)+")",[id]);if(!r.rowCount)error(403,"Santri di luar jenjang Anda.");}
 if(path[2]==="foto"){
   if(request.method==="GET"){
     if(actor.role!=="admin"&&actor.role!=="operator")error(403,"Foto santri hanya untuk Admin atau Operator.");
     const r=await pool.query("SELECT foto_mime,foto_data FROM santri_master WHERE id=$1",[id]);
     const row=r.rows[0];if(!row?.foto_data)return new Response(null,{status:404});
     return new Response(new Uint8Array(row.foto_data),{headers:{"Content-Type":row.foto_mime,"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
   }
   if(actor.role!=="admin"&&actor.role!=="operator")error(403,"Unggah foto oleh Admin atau Operator.");
   if(request.method==="DELETE"){await transaction(async db=>{await db.query("UPDATE santri_master SET foto_mime=NULL,foto_data=NULL WHERE id=$1",[id]);await audit(db,actor,"hapus","santri-foto",id);});return json({ok:true});}
   if(request.method!=="POST")error(405,"Metode tidak didukung.");
   const file=(await request.formData()).get("file");
   if(!(file instanceof File)||file.size>1_000_000||file.size<20||!["image/jpeg","image/png","image/webp"].includes(file.type))error(400,"Foto harus JPG, PNG atau WebP maksimal 1 MB.");
   const bytes=new Uint8Array(await file.arrayBuffer());if(!hasSignature(bytes,file.type))error(400,"Berkas bukan gambar yang valid.");
   await transaction(async db=>{await db.query("UPDATE santri_master SET foto_mime=$2,foto_data=$3 WHERE id=$1",[id,file.type,Buffer.from(bytes)]);await audit(db,actor,"unggah","santri-foto",id,{mime:file.type});});return json({ok:true});
 }
 if(path[2]==="dokumen"){
   if(request.method==="GET"&&path.length===3){if(actor.role!=="admin"&&actor.role!=="operator")error(403,"Dokumen pribadi hanya untuk Admin atau Operator.");const r=await pool.query("SELECT id,kategori,nama_berkas,mime,ukuran,dibuat FROM santri_dokumen WHERE santri_id=$1 ORDER BY dibuat DESC",[id]);return json({items:r.rows});}
   if(path.length===4&&uuid(path[3])&&request.method==="GET"){
     if(actor.role!=="admin"&&actor.role!=="operator")error(403,"Dokumen pribadi hanya untuk Admin atau Operator.");
     const r=await pool.query("SELECT mime,data,nama_berkas FROM santri_dokumen WHERE id=$1 AND santri_id=$2",[path[3],id]);if(!r.rowCount)error(404,"Dokumen tidak ditemukan.");
     const ext=r.rows[0].mime==="application/pdf"?"pdf":r.rows[0].mime==="image/png"?"png":r.rows[0].mime==="image/webp"?"webp":"jpg";
     return new Response(new Uint8Array(r.rows[0].data),{headers:{"Content-Type":r.rows[0].mime,"Content-Disposition":`attachment; filename="dokumen-santri.${ext}"`,"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
   }
   if(actor.role!=="admin"&&actor.role!=="operator")error(403,"Dokumen pribadi hanya untuk Admin atau Operator.");
   if(path.length===4&&uuid(path[3])&&request.method==="DELETE"){
     await transaction(async db=>{await db.query("DELETE FROM santri_dokumen WHERE id=$1 AND santri_id=$2",[path[3],id]);await audit(db,actor,"hapus","santri-dokumen",id,{dokumen_id:path[3]});});return json({ok:true});
   }
   if(request.method!=="POST"||path.length!==3)error(405,"Metode tidak didukung.");
   const form=await request.formData(),file=form.get("file"),kategori=form.get("kategori");
   if(!(file instanceof File)||file.size>3145728||file.size<1||!SANTRI_DOCUMENT_MIMES.includes(file.type as typeof SANTRI_DOCUMENT_MIMES[number]))error(400,"Dokumen harus PDF atau gambar maksimal 3 MB.");
   if(typeof kategori!=="string"||!SANTRI_DOCUMENT_CATEGORIES.includes(kategori as typeof SANTRI_DOCUMENT_CATEGORIES[number]))error(400,"Kategori dokumen tidak dikenal.");
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(file.type==="application/pdf"?!(bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45):!hasSignature(bytes,file.type))error(400,"Isi berkas tidak sesuai jenisnya.");
   await transaction(async db=>{await db.query("INSERT INTO santri_dokumen(santri_id,kategori,nama_berkas,mime,data,ukuran) VALUES($1,$2,$3,$4,$5,$6)",[id,kategori,file.name.slice(0,180),file.type,Buffer.from(bytes),bytes.length]);await audit(db,actor,"unggah","santri-dokumen",id,{kategori,mime:file.type});});return json({ok:true});
 }
 error(404,"Layanan santri tidak ditemukan.");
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
   if((path==="organisasi"||path.startsWith("organisasi/"))&&["GET","POST","PATCH","DELETE"].includes(method))return await organisation(request,actor);
   if(path==="organisasi-riwayat"&&method==="GET"){
     authorize(actor,["admin"]);const id=new URL(request.url).searchParams.get("id");if(!id||!uuid(id))error(400,"ID penugasan tidak valid.");
     const records=await pool.query("SELECT id,aksi,sebelum,sesudah,dibuat FROM master_organisasi_riwayat WHERE entitas='penugasan' AND record_id=$1 ORDER BY id DESC LIMIT 100",[id]);return json({items:records.rows});
   }
    if((path==="dokumen-lembaga"||path.startsWith("dokumen-lembaga/"))&&["GET","POST","DELETE"].includes(method))return await institutionalDocuments(request,actor);
    if(path==="kepala-jenjang"&&["GET","PATCH"].includes(method))return await kepalaJenjang(request,actor);
   if(path==="profil"&&["GET","PATCH"].includes(method))return await profile(request,actor);
   if(path==="logo"&&method==="POST")return await logo(request,actor);
   const parts=path.split("/");
   if(path==="santri-kelengkapan"&&method==="GET")return await santriSummary(actor);
   if(path==="asatidz-rekap"&&method==="GET")return await asatidzSummary(actor);
   if(parts[0]==="santri"&&parts[2]==="pendidikan"&&parts.length===3&&method==="GET"){
     authorize(actor,staff);if(!uuid(parts[1]))error(400,"ID tidak valid.");
     const scope=scopedJenjang(actor);if(scope){const ok=await pool.query("SELECT 1 FROM santri_master t WHERE t.id=$1 AND ("+scopePredicate("santri",scope)+")",[parts[1]]);if(!ok.rowCount)error(403,"Data di luar jenjang Anda.");}
     const d=await pool.query("SELECT r.id,r.status,r.tanggal_masuk,r.tanggal_keluar,r.tanggal_lulus,r.jenis_pendaftaran,r.sekolah_formal,r.kelas_sekolah_formal,r.nomor_syahadah,c.nama AS kelas,c.jenjang_id,t.nama AS tahun_ajaran FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id JOIN tahun_ajaran t ON t.id=r.tahun_ajaran_id WHERE r.santri_id=$1 ORDER BY t.nama DESC,c.urutan LIMIT 50",[parts[1]]);
     return json({items:d.rows});
   }
   if(parts[0]==="santri"&&["foto","dokumen"].includes(parts[2]??""))return await santriAssets(request,actor,parts);
   if(parts[0]==="asatidz"&&parts.length>=3){
     if(parts[2]==="mengajar"&&method==="GET"){
       authorize(actor,staff);if(!uuid(parts[1]))error(400,"ID guru tidak valid.");
       const scope=scopedJenjang(actor);
       if(scope){const ok=await pool.query("SELECT 1 FROM asatidz t WHERE t.id=$1 AND ("+scopePredicate("asatidz",scope)+")",[parts[1]]);if(!ok.rowCount)error(403,"Guru di luar jenjang Anda.");}
       const r=await pool.query("SELECT c.nama kelas,c.jenjang_id jenjang,m.nama mapel,GREATEST(1,CEIL(EXTRACT(EPOCH FROM (j.selesai-j.mulai))/1800))::integer jp,j.hari FROM jadwal_pelajaran j JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id JOIN semester s ON s.id=j.semester_id WHERE j.asatidz_id=$1 AND j.aktif AND s.aktif"+(scope?" AND c.jenjang_id=$2":"")+" ORDER BY j.hari,c.urutan",scope?[parts[1],scope]:[parts[1]]);
       return json({items:r.rows});
     }
     return await handleAsatidzPlan2(request,actor,parts);
   }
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
