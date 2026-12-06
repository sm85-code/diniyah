import "server-only";
import {randomUUID} from "node:crypto";
import {pool} from "./db";
import {getActor,type Actor} from "./school-auth";
import {isSchoolAdministrator,ADMISSION_STATES,LETTER_TYPES,validISODate} from "./plan6-8-core";
import type {PoolClient} from "pg";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import {dbErrorReply} from "./db-errors";
import {dateKey} from "./date-key";
type DB={query:(sql:string,args?:any[])=>Promise<{rows:any[];rowCount:number|null}>};
class AdminError extends Error{constructor(public status:number,message:string){super(message)}}
const bad=(n:number,m:string):never=>{throw new AdminError(n,m)};
const J=(v:unknown,n=200)=>Response.json(v,{status:n,headers:{"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
const uuid=(v:unknown):string=>{if(typeof v!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))bad(400,"ID tidak valid");return v as string};
const text=(v:unknown,name:string,max=500,required=true):string=>{if(v===null||v===undefined||v===""){if(required)bad(400,name+" wajib diisi");return ""}if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim()))bad(400,name+" tidak valid");return (v as string).trim()};
const date=(v:unknown):string=>{if(!validISODate(v))bad(400,"Tanggal tidak valid");return v as string};
const nullableDate=(v:unknown):string|null=>v==null||v===""?null:date(v);
const select=(v:unknown,items:readonly string[],label:string)=>{if(typeof v!=="string"||!items.includes(v))bad(400,label+" tidak valid");return v as string};
async function auth(r:Request){
 const a=await getActor(r.headers.get("cookie")??"");if(!a)throw new AdminError(401,"Silakan login");
 if(a.role==="kepala_madrasah"&&r.method!=="GET"&&r.method!=="HEAD")throw new AdminError(403,"Kepala Madrasah hanya dapat melihat Administrasi. Perubahan dilakukan Admin atau Operator.");
 if(!isSchoolAdministrator(a.role))bad(403,"Hanya petugas madrasah");
 return a as Actor;
}
function origin(r:Request){if(!isSameOrigin(r))bad(403,ORIGIN_REJECTED)}
async function input(r:Request):Promise<Record<string,any>>{const t=await r.text();if(t.length>60000)bad(413,"Data terlalu besar");let v;try{v=JSON.parse(t)}catch{bad(400,"JSON tidak valid")}if(!v||typeof v!=="object"||Array.isArray(v))bad(400,"Data harus objek");return v}
async function tx<T>(fn:(db:PoolClient)=>Promise<T>):Promise<T>{const db=await pool.connect();try{await db.query("BEGIN");const v=await fn(db);await db.query("COMMIT");return v}catch(e){await db.query("ROLLBACK");throw e}finally{db.release()}}
async function one(db:DB,sql:string,args:any[],name="Data"){const x=(await db.query(sql,args)).rows[0];if(!x)bad(404,name+" tidak ditemukan");return x}
async function audit(db:DB,a:Actor,action:string,subject:string,key:string,detail:unknown={}){await db.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5::jsonb)",[a.id,action,subject,key,JSON.stringify(detail)])}
type K="pendaftaran"|"surat"|"arsip";
const schema:Record<K,{table:string;order:string;fields:string[]}>={
 pendaftaran:{table:"administrasi_pendaftaran",order:"dibuat DESC",fields:["nomor","nama","jenis_kelamin","tempat_lahir","tanggal_lahir","nama_wali","telepon_wali","alamat","jenjang_id","tahun_ajaran_id","catatan"]},
 surat:{table:"administrasi_surat",order:"tanggal DESC,dibuat DESC",fields:["nomor","jenis","tanggal","perihal","tujuan","isi"]},
 arsip:{table:"administrasi_arsip",order:"tanggal DESC,dibuat DESC",fields:["kode","judul","kategori","tanggal","keterangan","surat_id"]}
};
function parse(k:K,b:Record<string,any>):Record<string,any>{
 for(const p of Object.keys(b))if(!schema[k].fields.includes(p))bad(400,"Kolom tidak dikenal: "+p);
 if(k==="pendaftaran")return {nomor:text(b.nomor||"PPDB-"+Date.now()+"-"+randomUUID().slice(0,6),"Nomor",40),nama:text(b.nama,"Nama calon santri",120).toLocaleUpperCase("id-ID"),
 jenis_kelamin:select(b.jenis_kelamin,["L","P"],"Jenis kelamin"),tempat_lahir:text(b.tempat_lahir??"","Tempat lahir",100,false),tanggal_lahir:nullableDate(b.tanggal_lahir),
 nama_wali:text(b.nama_wali,"Nama wali",120).toLocaleUpperCase("id-ID"),telepon_wali:text(b.telepon_wali??"","Telepon",30,false),
 alamat:text(b.alamat??"","Alamat",500,false),jenjang_id:select(b.jenjang_id,["ula","wustho"],"Jenjang"),tahun_ajaran_id:uuid(b.tahun_ajaran_id),
 catatan:text(b.catatan??"","Catatan",1000,false)};
 if(k==="surat")return {nomor:text(b.nomor,"Nomor",60),jenis:select(b.jenis,LETTER_TYPES,"Jenis"),tanggal:date(b.tanggal),perihal:text(b.perihal,"Perihal",200),
 tujuan:text(b.tujuan,"Tujuan",240),isi:text(b.isi,"Isi",25000)};
 return {kode:text(b.kode,"Kode arsip",60),judul:text(b.judul,"Judul",240),kategori:text(b.kategori,"Kategori",80),tanggal:date(b.tanggal),keterangan:text(b.keterangan??"","Keterangan",4000,false),surat_id:b.surat_id?uuid(b.surat_id):null};
}
async function validate(db:DB,k:K,v:Record<string,any>){
 if(k==="pendaftaran")await one(db,"SELECT 1 FROM tahun_ajaran WHERE id=$1",[v.tahun_ajaran_id],"Tahun ajaran");
 if(k==="arsip"&&v.surat_id)await one(db,"SELECT 1 FROM administrasi_surat WHERE id=$1",[v.surat_id],"Surat");
}
async function list(db:DB,k:K,u:URL,key?:string){
 const conf=schema[k],params:any[]=[],filters:string[]=[];
 if(key){params.push(uuid(key));filters.push("id=$"+params.length)}
 if(k==="pendaftaran"&&u.searchParams.get("tahun_ajaran_id")){params.push(uuid(u.searchParams.get("tahun_ajaran_id")));filters.push("tahun_ajaran_id=$"+params.length)}
 const clause=filters.length?" WHERE "+filters.join(" AND "):"";
 const count=Number((await db.query("SELECT count(*)::integer AS n FROM "+conf.table+clause,params)).rows[0].n);
 const page=Math.min(1000,Math.max(1,Number(u.searchParams.get("page"))||1)),size=Math.min(100,Math.max(1,Number(u.searchParams.get("size"))||50));
 const data=(await db.query("SELECT * FROM "+conf.table+clause+" ORDER BY "+conf.order+" LIMIT "+size+" OFFSET "+((page-1)*size),params)).rows;
 if(key){if(!data.length)bad(404,"Data tidak ditemukan");return J({item:data[0]})}
 return J({items:data,total:count,page,size});
}
async function save(db:DB,a:Actor,k:K,b:Record<string,any>,key?:string){
 const conf=schema[k],v=parse(k,b);
 let old:any=null;
 if(key){old=await one(db,"SELECT * FROM "+conf.table+" WHERE id=$1 FOR UPDATE",[uuid(key)],"Data");
  if(k==="surat"&&old.status==="Terbit")bad(409,"Surat terbit tidak dapat diubah; buat surat revisi dengan nomor baru");
  if(k==="pendaftaran"&&old.status!=="Diajukan")bad(409,"Ubah data calon santri hanya ketika status Diajukan. Kembalikan status Diverifikasi ke Diajukan sebelum mengedit.");
  if(k==="pendaftaran"&&v.jenjang_id!==old.jenjang_id){const exists=await db.query("SELECT 1 FROM administrasi_pendaftaran WHERE id=$1 AND santri_id IS NOT NULL",[key]);if(exists.rowCount)bad(409,"Santri diterima tidak boleh pindah jenjang via pendaftaran")}
 }
 await validate(db,k,v);
 const fields=Object.keys(v),vals=Object.values(v);
 if(!old){fields.push("dibuat_oleh");vals.push(a.id)}
 if(old&&k==="pendaftaran"){fields.push("diubah");vals.push(new Date())}
 const sql=old?"UPDATE "+conf.table+" SET "+fields.map((x,i)=>x+"=$"+(i+1)).join(",")+" WHERE id=$"+(fields.length+1)+" RETURNING id":
 "INSERT INTO "+conf.table+"("+fields.join(",")+") VALUES("+fields.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id";
 const res=await db.query(sql,old?[...vals,key]:vals);const rid=res.rows[0].id;
 await audit(db,a,old?"ubah":"tambah","administrasi-"+k,rid,{fields:fields.filter(x=>x!=="isi"&&x!=="alamat"&&x!=="catatan")});
 return J({ok:true,id:rid},old?200:201);
}
async function status(db:DB,a:Actor,key:string,b:Record<string,any>){
 const r=await one(db,"SELECT * FROM administrasi_pendaftaran WHERE id=$1 FOR UPDATE",[uuid(key)],"Pendaftaran");
 const next=select(b.status,ADMISSION_STATES,"Status");
 const flows:Record<string,string[]>={Diajukan:["Diverifikasi","Ditolak"],Diverifikasi:["Diajukan","Ditolak"],Diterima:[],Ditolak:[]};
 if(!flows[r.status]?.includes(next))bad(409,"Transisi status tidak diizinkan; gunakan tombol Terima untuk penerimaan resmi");
 await db.query("UPDATE administrasi_pendaftaran SET status=$1,catatan=$2,diubah=now() WHERE id=$3",[next,text(b.catatan??r.catatan,"Catatan",1000,false),key]);
 await audit(db,a,"status","administrasi-pendaftaran",key,{from:r.status,to:next});
 return J({ok:true,status:next});
}
async function accept(db:DB,a:Actor,key:string,b:Record<string,any>){
 const record=await one(db,"SELECT * FROM administrasi_pendaftaran WHERE id=$1 FOR UPDATE",[uuid(key)],"Pendaftaran");
 if(record.status!=="Diverifikasi")bad(409,"Verifikasi data calon santri sebelum penerimaan");
 if(record.santri_id)bad(409,"Calon santri sudah dikonversi");
 const kelas=await one(db,"SELECT * FROM kelas WHERE id=$1 AND aktif",[uuid(b.kelas_id)],"Kelas aktif");
 const schoolYear=await one(db,"SELECT mulai,selesai FROM tahun_ajaran WHERE id=$1",[record.tahun_ajaran_id],"Tahun ajaran");
 const entered=b.tanggal_masuk?date(b.tanggal_masuk):null;
 if(entered&&((schoolYear.mulai&&entered<dateKey(schoolYear.mulai)!)||(schoolYear.selesai&&entered>dateKey(schoolYear.selesai)!)))bad(400,"Tanggal masuk di luar tahun ajaran pendaftaran");
 if(kelas.jenjang_id!==record.jenjang_id)bad(400,"Kelas tidak sesuai jenjang pendaftaran");
 const duplicate=await db.query("SELECT id FROM santri_master WHERE nama=$1 AND jenis_kelamin=$2 AND tanggal_lahir IS NOT DISTINCT FROM $3::date LIMIT 1",[record.nama,record.jenis_kelamin,record.tanggal_lahir]);
 if(duplicate.rowCount)bad(409,"Ada santri beridentitas sama. Periksa data master sebelum menerima");
 const person=await db.query("INSERT INTO santri_master(nama,jenis_kelamin,tempat_lahir,tanggal_lahir,alamat) VALUES($1,$2,$3,$4,$5) RETURNING id",[record.nama,record.jenis_kelamin,record.tempat_lahir,record.tanggal_lahir,record.alamat]);
 const sid=person.rows[0].id;
 let guardianId:string;
 if(b.wali_id){guardianId=uuid(b.wali_id);await one(db,"SELECT id FROM wali_santri WHERE id=$1",[guardianId],"Wali")}
 else{
  const found=await db.query("SELECT id FROM wali_santri WHERE nama=$1 AND telepon=$2 AND telepon<>'' LIMIT 1",[record.nama_wali,record.telepon_wali]);
  if(found.rowCount)guardianId=found.rows[0].id;
  else guardianId=(await db.query("INSERT INTO wali_santri(nama,telepon,alamat) VALUES($1,$2,$3) RETURNING id",[record.nama_wali,record.telepon_wali,record.alamat])).rows[0].id;
 }
 await db.query("INSERT INTO santri_wali(santri_id,wali_id,hubungan,utama) VALUES($1,$2,'Wali',true)",[sid,guardianId]);
 await db.query("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status,tanggal_masuk) VALUES($1,$2,$3,'Aktif',$4)",[sid,kelas.id,record.tahun_ajaran_id,entered]);
 await db.query("UPDATE administrasi_pendaftaran SET status='Diterima',santri_id=$1,diubah=now() WHERE id=$2",[sid,key]);
 await audit(db,a,"terima-ppdb","administrasi-pendaftaran",key,{santri_id:sid,kelas_id:kelas.id,wali_id:guardianId});
 return J({ok:true,santri_id:sid,wali_id:guardianId},201);
}
async function issue(db:DB,a:Actor,key:string){
 const letter=await one(db,"SELECT status FROM administrasi_surat WHERE id=$1 FOR UPDATE",[uuid(key)],"Surat");
 if(letter.status!=="Draf")bad(409,"Surat sudah terbit");
 await db.query("UPDATE administrasi_surat SET status='Terbit',diterbitkan=now() WHERE id=$1",[key]);
 await audit(db,a,"terbitkan","administrasi-surat",key);
 return J({ok:true});
}
// Owner rule (2026-12-06): writers may delete. A published letter is a finished state: only Admin may delete it.
async function remove(db:DB,a:Actor,k:K,key:string){
 const row=await one(db,"SELECT * FROM "+schema[k].table+" WHERE id=$1 FOR UPDATE",[uuid(key)],k==="pendaftaran"?"Pendaftaran":k==="surat"?"Surat":"Arsip");
 if(k==="surat"&&row.status==="Terbit"&&a.role!=="admin")bad(403,"Surat sudah terbit; hanya Admin yang dapat menghapusnya.");
 await db.query("DELETE FROM "+schema[k].table+" WHERE id=$1",[key]);
 await audit(db,a,"hapus","administrasi-"+k,key,{nomor:row.nomor??row.kode??null,status:row.status??null,santri_id:row.santri_id??null});
 return J({ok:true});
}
async function meta(db:DB){
 const [years,classes,guardians]=await Promise.all([
 db.query("SELECT id,nama,aktif FROM tahun_ajaran ORDER BY nama DESC"),
 db.query("SELECT id,nama,jenjang_id,aktif FROM kelas WHERE aktif ORDER BY jenjang_id,urutan,nama"),
 db.query("SELECT id,nama,telepon FROM wali_santri WHERE aktif ORDER BY nama LIMIT 3000")]);
 return J({tahun:years.rows,kelas:classes.rows,wali:guardians.rows});
}
async function summary(db:DB){
 const r=await db.query("SELECT (SELECT count(*)::integer FROM administrasi_pendaftaran WHERE status='Diajukan') AS diajukan,(SELECT count(*)::integer FROM administrasi_pendaftaran WHERE status='Diverifikasi') AS diverifikasi,(SELECT count(*)::integer FROM administrasi_pendaftaran WHERE status='Diterima') AS diterima,(SELECT count(*)::integer FROM administrasi_surat WHERE status='Terbit') AS surat_terbit,(SELECT count(*)::integer FROM administrasi_arsip) AS arsip");
 return J({summary:r.rows[0]});
}
export async function handleAdminApi(r:Request):Promise<Response>{
 const u=new URL(r.url),p=u.pathname.replace(/^\/api\/administrasi\/?/,"").split("/").filter(Boolean),method=r.method.toUpperCase();
 try{
  const a=await auth(r);if(method!=="GET")origin(r);
  if(method==="GET"&&p.length===1&&p[0]==="meta")return await meta(pool as DB);
  if(method==="GET"&&p.length===1&&p[0]==="dashboard")return await summary(pool as DB);
  if(method==="POST"&&p.length===3&&p[0]==="pendaftaran"&&p[2]==="status"){const b=await input(r);return await tx(db=>status(db as DB,a,p[1],b))}
  if(method==="POST"&&p.length===3&&p[0]==="pendaftaran"&&p[2]==="terima"){const b=await input(r);return await tx(db=>accept(db as DB,a,p[1],b))}
  if(method==="POST"&&p.length===3&&p[0]==="surat"&&p[2]==="terbit")return await tx(db=>issue(db as DB,a,p[1]));
  if(!["pendaftaran","surat","arsip"].includes(p[0])||p.length>2)bad(404,"Layanan administrasi tidak dikenal");
  const k=p[0] as K;
  if(method==="GET")return await list(pool as DB,k,u,p[1]);
  if(method==="POST"&&p.length===1){const b=await input(r);return await tx(db=>save(db as DB,a,k,b))}
  if(method==="PATCH"&&p.length===2){const b=await input(r);return await tx(db=>save(db as DB,a,k,b,p[1]))}
  if(method==="DELETE"&&p.length===2)return await tx(db=>remove(db as DB,a,k,p[1]));
  return await bad(405,"Metode tidak didukung");
 }catch(e){
  if(e instanceof AdminError)return J({error:e.message},e.status);
  const db=dbErrorReply(e,"Nomor surat, arsip, atau pendaftaran sudah digunakan.");if(db)return J({error:db.error},db.status);
  console.error("admin api",e instanceof Error?e.message:String(e));
  return J({error:"Kesalahan server administrasi"},500);
 }
}
