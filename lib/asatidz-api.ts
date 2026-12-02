import "server-only";
import type {PoolClient} from "pg";
import {pool} from "./db";
import {scopedJenjang,type Actor} from "./school-auth";
import {ADDITIONAL_TASKS,EDUCATION_TYPES,TEACHER_DOCUMENT_CATEGORIES,TEACHER_MIMES,teacherCompleteness} from "./asatidz-plan2";
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
class Invalid extends Error{constructor(public status:number,message:string){super(message);}}
const fail=(status:number,message:string):never=>{throw new Invalid(status,message);};
const out=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const permitted=(actor:Actor)=>actor.role==="admin"||actor.role==="operator";
const simple=(value:unknown,max:number)=>{if(value===null||value===undefined||value==="")return null;if(typeof value!=="string"||value.trim().length>max)return fail(400,"Panjang teks tidak valid.");return value.trim()||null;};
const date=(v:unknown)=>{if(v===undefined||v===null||v==="")return null;if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return fail(400,"Tanggal tidak valid.");const d=new Date(v+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)return fail(400,"Tanggal tidak valid.");return v;};
async function run<T>(fn:(db:PoolClient)=>Promise<T>){const db=await pool.connect();try{await db.query("BEGIN");const r=await fn(db);await db.query("COMMIT");return r;}catch(e){await db.query("ROLLBACK");throw e;}finally{db.release();}}
function fileValid(bytes:Uint8Array,mime:string){if(mime==="application/pdf")return bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;if(mime==="image/png")return bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;if(mime==="image/jpeg")return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;if(mime==="image/webp")return String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";return false;}
async function checkTeacher(actor:Actor,id:string){if(!UUID.test(id))fail(400,"ID guru tidak valid.");const scope=scopedJenjang(actor);const where=scope?" AND (EXISTS(SELECT 1 FROM asatidz_penugasan p JOIN kelas c ON c.id=p.kelas_id WHERE p.asatidz_id=a.id AND c.jenjang_id=$2) OR EXISTS(SELECT 1 FROM kepala_jenjang k WHERE k.asatidz_id=a.id AND k.aktif AND k.jenjang_id=$2))":"";const r=await pool.query("SELECT 1 FROM asatidz a WHERE a.id=$1"+where,scope?[id,scope]:[id]);if(!r.rowCount)fail(404,"Guru tidak ditemukan atau di luar kewenangan.");}
async function audit(db:PoolClient,actor:Actor,action:string,entity:string,teacher:string,details:Record<string,unknown>={}){await db.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5)",[actor.id,action,entity,teacher,JSON.stringify(details)]);}
export async function handleAsatidzPlan2(request:Request,actor:Actor,path:string[]):Promise<Response>{
 try{
 if(!["admin","operator","kepala_madrasah"].includes(actor.role))fail(403,"Akses guru ditolak.");
 const method=request.method,id=path[1];await checkTeacher(actor,id);
 const table=path[2];if(!["pendidikan","tugas","foto","dokumen","rekap"].includes(table))fail(404,"Fitur tidak ditemukan.");
 if(table==="rekap"&&method==="GET"){
  const r=await pool.query("SELECT a.*,(SELECT count(*)::integer FROM asatidz_pendidikan WHERE asatidz_id=a.id) pendidikan,(SELECT count(*)::integer FROM asatidz_tugas_tambahan WHERE asatidz_id=a.id AND aktif) tugas FROM asatidz a WHERE a.id=$1",[id]);
  return out({kelengkapan:teacherCompleteness(r.rows[0],r.rows[0].pendidikan,r.rows[0].tugas)});
 }
 if(table==="pendidikan"||table==="tugas"){
  const target=table==="pendidikan"?"asatidz_pendidikan":"asatidz_tugas_tambahan";
  if(method==="GET"){
   const r=await pool.query("SELECT * FROM "+target+" WHERE asatidz_id=$1 ORDER BY dibuat DESC LIMIT 100",[id]);
   if(table==="tugas"){
    const heads=await pool.query("SELECT id,jenjang_id,tanggal_mulai,tanggal_selesai,aktif FROM kepala_jenjang WHERE asatidz_id=$1 ORDER BY dibuat DESC",[id]);
    return out({items:r.rows,kepala_jenjang:heads.rows,tugas_pokok:"Guru"});
   }
   return out({items:r.rows});
  }
  if(!permitted(actor))fail(403,"Perubahan guru hanya Admin/Operator.");
  if(method==="DELETE"){
   if(!UUID.test(path[3]??""))fail(400,"ID entri tidak valid.");
   await run(async db=>{const d=await db.query("DELETE FROM "+target+" WHERE id=$1 AND asatidz_id=$2",[path[3],id]);if(!d.rowCount)fail(404,"Entri tidak ditemukan.");await audit(db,actor,"hapus",target,id);});return out({ok:true});
  }
  if(method!=="POST"&&method!=="PATCH")fail(405,"Metode tidak tersedia.");
  if(method==="PATCH"&&!UUID.test(path[3]??""))fail(400,"ID entri tidak valid.");
  const raw=await request.text();if(raw.length>15000)fail(413,"Payload terlalu besar.");let d:Record<string,unknown>={};try{d=JSON.parse(raw);}catch{fail(400,"JSON tidak valid.");}if(!d||typeof d!=="object"||Array.isArray(d))fail(400,"Data tidak valid.");
  let data:Record<string,unknown>={};
  if(table==="pendidikan"){
   const keys=["jenis","jenjang","nama_lembaga","jurusan_bidang","tahun_mulai","tahun_lulus","keterangan"];
   if(Object.keys(d).some(x=>!keys.includes(x))||!EDUCATION_TYPES.includes(d.jenis as typeof EDUCATION_TYPES[number]))fail(400,"Jenis pendidikan tidak valid.");
   if(!simple(d.nama_lembaga,180))fail(400,"Nama lembaga harus diisi.");
   data={jenis:d.jenis,jenjang:simple(d.jenjang,100),nama_lembaga:simple(d.nama_lembaga,180),jurusan_bidang:simple(d.jurusan_bidang,180),keterangan:simple(d.keterangan,500)};
   for(const k of ["tahun_mulai","tahun_lulus"]){const n=d[k]===null||d[k]===undefined||d[k]===""?null:Number(d[k]);if(n!==null&&(!Number.isInteger(n)||n<1900||n>2200))fail(400,k+" harus tahun valid.");data[k]=n;}
   if(data.tahun_mulai&&data.tahun_lulus&&Number(data.tahun_lulus)<Number(data.tahun_mulai))fail(400,"Tahun lulus sebelum tahun mulai.");
  }else{
   const keys=["tugas","jenjang_id","tanggal_mulai","tanggal_selesai","nomor_sk","aktif"];
   if(Object.keys(d).some(x=>!keys.includes(x))||!ADDITIONAL_TASKS.includes(d.tugas as typeof ADDITIONAL_TASKS[number]))fail(400,"Tugas tambahan tidak valid.");
   if(d.jenjang_id&&! ["ula","wustho"].includes(String(d.jenjang_id)))fail(400,"Jenjang tidak valid.");
   data={tugas:d.tugas,jenjang_id:d.jenjang_id||null,tanggal_mulai:date(d.tanggal_mulai),tanggal_selesai:date(d.tanggal_selesai),nomor_sk:simple(d.nomor_sk,140),aktif:d.aktif===false?false:true};
   if(data.tanggal_mulai&&data.tanggal_selesai&&String(data.tanggal_selesai)<String(data.tanggal_mulai))fail(400,"Tanggal selesai sebelum mulai.");
  }
  const result=await run(async db=>{
   const fields=Object.keys(data),vals=Object.values(data);let r;
   if(method==="PATCH")r=await db.query("UPDATE "+target+" SET "+fields.map((f,i)=>f+"=$"+(i+1)).join(",")+" WHERE id=$"+(fields.length+1)+" AND asatidz_id=$"+(fields.length+2)+" RETURNING id",[...vals,path[3],id]);
   else r=await db.query("INSERT INTO "+target+"(asatidz_id,"+fields.join(",")+") VALUES($1,"+fields.map((_,i)=>"$"+(i+2)).join(",")+") RETURNING id",[id,...vals]);
   if(!r.rowCount)fail(404,"Entri tidak ditemukan.");await audit(db,actor,method==="POST"?"tambah":"ubah",target,id);return r.rows[0].id;
  });return out({ok:true,id:result},method==="POST"?201:200);
 }
 if(!permitted(actor))fail(403,"Foto dan dokumen guru hanya untuk Admin/Operator.");
 if(table==="foto"){
  if(method==="GET"){const r=await pool.query("SELECT foto_mime,foto_data FROM asatidz WHERE id=$1",[id]);if(!r.rows[0]?.foto_data)return new Response(null,{status:404});return new Response(new Uint8Array(r.rows[0].foto_data),{headers:{"Content-Type":r.rows[0].foto_mime,"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});}
  if(method==="DELETE"){await run(async db=>{await db.query("UPDATE asatidz SET foto_mime=NULL,foto_data=NULL WHERE id=$1",[id]);await audit(db,actor,"hapus","asatidz-foto",id);});return out({ok:true});}
  if(method!=="POST")fail(405,"Metode tidak tersedia.");
  const file=(await request.formData()).get("file");if(!(file instanceof File))return fail(400,"Berkas foto tidak ditemukan.");if(file.size>1000000||file.size<20||!["image/jpeg","image/png","image/webp"].includes(file.type))return fail(400,"Foto harus gambar maksimal 1 MB.");
  const data=new Uint8Array(await file.arrayBuffer());if(!fileValid(data,file.type))fail(400,"Format gambar tidak valid.");
  await run(async db=>{await db.query("UPDATE asatidz SET foto_mime=$2,foto_data=$3 WHERE id=$1",[id,file.type,Buffer.from(data)]);await audit(db,actor,"unggah","asatidz-foto",id);});return out({ok:true});
 }
 if(table==="dokumen"){
  if(method==="GET"&&path.length===3){const r=await pool.query("SELECT id,kategori,nama_berkas,mime,ukuran,dibuat FROM asatidz_dokumen WHERE asatidz_id=$1 ORDER BY dibuat DESC LIMIT 100",[id]);return out({items:r.rows});}
  if(method==="GET"&&UUID.test(path[3]??"")){const r=await pool.query("SELECT mime,data FROM asatidz_dokumen WHERE id=$1 AND asatidz_id=$2",[path[3],id]);if(!r.rowCount)fail(404,"Dokumen tidak ditemukan.");const ext=r.rows[0].mime==="application/pdf"?"pdf":r.rows[0].mime==="image/png"?"png":r.rows[0].mime==="image/webp"?"webp":"jpg";return new Response(new Uint8Array(r.rows[0].data),{headers:{"Content-Type":r.rows[0].mime,"Content-Disposition":`attachment; filename="dokumen-guru.${ext}"`,"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});}
  if(method==="DELETE"&&UUID.test(path[3]??"")){await run(async db=>{const r=await db.query("DELETE FROM asatidz_dokumen WHERE id=$1 AND asatidz_id=$2",[path[3],id]);if(!r.rowCount)fail(404,"Dokumen tidak ditemukan.");await audit(db,actor,"hapus","asatidz-dokumen",id);});return out({ok:true});}
  if(method!=="POST"||path.length!==3)fail(405,"Metode tidak tersedia.");
  const form=await request.formData(),file=form.get("file"),category=form.get("kategori");if(!(file instanceof File))return fail(400,"Berkas tidak ditemukan.");if(file.size>3145728||file.size<1||!TEACHER_MIMES.includes(file.type as typeof TEACHER_MIMES[number])||!TEACHER_DOCUMENT_CATEGORIES.includes(category as typeof TEACHER_DOCUMENT_CATEGORIES[number]))return fail(400,"Berkas atau kategori tidak valid (maks. 3 MB).");
  const bytes=new Uint8Array(await file.arrayBuffer());if(!fileValid(bytes,file.type))fail(400,"Isi berkas tidak sesuai tipe.");
  await run(async db=>{await db.query("INSERT INTO asatidz_dokumen(asatidz_id,kategori,nama_berkas,mime,data,ukuran) VALUES($1,$2,$3,$4,$5,$6)",[id,category,file.name.slice(0,180),file.type,Buffer.from(bytes),file.size]);await audit(db,actor,"unggah","asatidz-dokumen",id);});return out({ok:true});
 }
 return fail(405,"Metode tidak didukung.");
 }catch(e){if(e instanceof Error&&e.message==="JENJANG_FORBIDDEN")return out({error:"Akun kepala madrasah belum terhubung ke jenjang."},403);if(e instanceof Invalid)return out({error:e.message},e.status);const pg=(e as {code?:string}).code;if(pg==="23505")return out({error:"Tugas tambahan atau data duplikat."},409);if(pg==="23503"||pg==="23514"||pg==="22P02")return out({error:"Data tidak sesuai atau masih digunakan."},400);console.error("teacher API:",e instanceof Error?e.message:String(e));return out({error:"Kesalahan server."},500);}
}
