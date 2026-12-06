import "server-only";
import {randomUUID} from "node:crypto";
import {pool} from "./db";
import {getActor,type Actor} from "./school-auth";
import {isFinanceReader,isFinanceWriter,FINANCE_ACCOUNT_TYPES,validISODate,positiveRupiah,nonnegativeRupiah} from "./plan6-8-core";
import type {PoolClient} from "pg";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import {dbErrorReply} from "./db-errors";
type DB={query:(sql:string,args?:any[])=>Promise<{rows:any[];rowCount:number|null}>};
class FinanceError extends Error{constructor(public status:number,message:string){super(message)}}
const bad=(s:number,m:string):never=>{throw new FinanceError(s,m)};
const J=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
function id(v:unknown):string{if(typeof v!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))bad(400,"ID tidak valid");return v as string}
function text(v:unknown,name:string,max=500,required=true):string{
 if(v==null||v===""){if(required)bad(400,name+" wajib diisi");return ""}
 if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim()))bad(400,name+" tidak valid");return (v as string).trim()
}
function money(v:unknown,zero=false):number{const n=zero?nonnegativeRupiah(v):positiveRupiah(v);if(n===null)bad(400,"Nominal rupiah tidak valid");return n as number}
function date(v:unknown):string{if(!validISODate(v))bad(400,"Tanggal tidak valid");return v as string}
function optDate(v:unknown):string|null{return v==null||v===""?null:date(v)}
function choose(v:unknown,options:readonly string[],name:string){if(typeof v!=="string"||!options.includes(v))bad(400,name+" tidak valid");return v}
function bool(v:unknown,def=true):boolean{if(v===undefined)return def;if(v===true||v===false)return v;return bad(400,"Nilai aktif tidak valid")}
async function auth(r:Request):Promise<Actor>{
 const a=await getActor(r.headers.get("cookie")??"");if(!a)throw new FinanceError(401,"Silakan login");
 if(a.role==="kepala_madrasah"&&r.method!=="GET"&&r.method!=="HEAD")throw new FinanceError(403,"Kepala Madrasah hanya dapat melihat Keuangan. Pencatatan dilakukan Admin atau Bendahara.");
 if(!isFinanceReader(a.role))bad(403,"Keuangan hanya untuk Admin, Bendahara, dan Kepala Madrasah (lihat saja)");
 return a as Actor;
}
function writer(a:Actor){if(!isFinanceWriter(a.role))bad(403,"Hanya administrator atau bendahara dapat mencatat keuangan")}
function origin(r:Request){if(!isSameOrigin(r))bad(403,ORIGIN_REJECTED)}
async function input(r:Request):Promise<Record<string,any>>{const raw=await r.text();if(raw.length>40000)bad(413,"Data terlalu besar");let v;try{v=JSON.parse(raw)}catch{bad(400,"JSON tidak valid")}if(!v||typeof v!=="object"||Array.isArray(v))bad(400,"JSON harus objek");return v}
async function tx<T>(fn:(db:PoolClient)=>Promise<T>):Promise<T>{const db=await pool.connect();try{await db.query("BEGIN");const result=await fn(db);await db.query("COMMIT");return result}catch(e){await db.query("ROLLBACK");throw e}finally{db.release()}}
async function one(db:DB,sql:string,args:any[],name="Data"){const row=(await db.query(sql,args)).rows[0];if(!row)bad(404,name+" tidak ditemukan");return row}
async function audit(db:DB,a:Actor,action:string,subject:string,key:string,fields:unknown){await db.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5::jsonb)",[a.id,action,subject,key,JSON.stringify(fields)])}
const names=["akun","anggaran","tagihan","transaksi","bisyarah","kegiatan"] as const;
type K=typeof names[number];
const tables:Record<K,string>={akun:"keuangan_akun",anggaran:"keuangan_anggaran",tagihan:"keuangan_tagihan",transaksi:"keuangan_transaksi",bisyarah:"keuangan_bisyarah",kegiatan:"keuangan_kegiatan"};
const order:Record<K,string>={akun:"kode",anggaran:"dibuat DESC",tagihan:"dibuat DESC",transaksi:"tanggal DESC,dibuat DESC",bisyarah:"bulan DESC,dibuat DESC",kegiatan:"dibuat DESC"};
function parse(k:K,b:Record<string,any>,a:Actor):Record<string,any>{
 if(k==="kegiatan")return {kalender_id:id(b.kalender_id),nilai:money(b.nilai,true),catatan:text(b.catatan??"","Catatan",500,false),dibuat_oleh:a.id};
 if(k==="akun")return {kode:text(b.kode,"Kode",24).toUpperCase(),nama:text(b.nama,"Nama",120),jenis:choose(b.jenis,FINANCE_ACCOUNT_TYPES,"Jenis"),aktif:bool(b.aktif)};
 if(k==="anggaran")return {tahun_ajaran_id:id(b.tahun_ajaran_id),akun_id:id(b.akun_id),nilai:money(b.nilai,true),catatan:text(b.catatan??"","Catatan",500,false)};
 if(k==="tagihan")return {santri_id:id(b.santri_id),tahun_ajaran_id:id(b.tahun_ajaran_id),nama:text(b.nama,"Nama tagihan",160),jatuh_tempo:optDate(b.jatuh_tempo),nominal:money(b.nominal),keterangan:text(b.keterangan??"","Keterangan",500,false),dibuat_oleh:a.id};
 if(k==="bisyarah")return {asatidz_id:id(b.asatidz_id),tahun_ajaran_id:id(b.tahun_ajaran_id),bulan:text(b.bulan,"Bulan",7),nominal:money(b.nominal),catatan:text(b.catatan??"","Catatan",500,false),dibuat_oleh:a.id};
 return {tanggal:date(b.tanggal),nomor:text(b.nomor??("DIN-"+Date.now()+"-"+randomUUID().slice(0,6)),"Nomor",50),uraian:text(b.uraian,"Uraian",500),jenis:choose(b.jenis,["Masuk","Keluar"],"Jenis"),akun_id:id(b.akun_id),kas_id:id(b.kas_id),tahun_ajaran_id:b.tahun_ajaran_id?id(b.tahun_ajaran_id):null,jumlah:money(b.jumlah),referensi:text(b.referensi??"","Referensi",120,false),kegiatan_id:b.kegiatan_id?id(b.kegiatan_id):null,dibuat_oleh:a.id};
}
async function validate(db:DB,k:K,v:Record<string,any>){
 if(k==="akun")return;
 if(k==="kegiatan"){await one(db,"SELECT id FROM kalender_akademik WHERE id=$1",[v.kalender_id],"Kegiatan kalender");return}
 if(k==="tagihan"){await one(db,"SELECT id FROM santri_master WHERE id=$1",[v.santri_id],"Santri");await one(db,"SELECT id FROM tahun_ajaran WHERE id=$1",[v.tahun_ajaran_id],"Tahun ajaran");return}
 if(k==="bisyarah"){if(!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(v.bulan))bad(400,"Bulan harus YYYY-MM");await one(db,"SELECT id FROM asatidz WHERE id=$1",[v.asatidz_id],"Asatidz");await one(db,"SELECT id FROM tahun_ajaran WHERE id=$1",[v.tahun_ajaran_id],"Tahun ajaran");return}
 if(k==="anggaran"){await one(db,"SELECT id FROM tahun_ajaran WHERE id=$1",[v.tahun_ajaran_id],"Tahun ajaran");await one(db,"SELECT id FROM keuangan_akun WHERE id=$1 AND jenis IN ('Pendapatan','Beban')",[v.akun_id],"Akun pendapatan/beban");return}
 if(k==="transaksi"){
  if(v.kas_id===v.akun_id)bad(400,"Akun kas dan kategori harus berbeda");
  await one(db,"SELECT id FROM keuangan_akun WHERE id=$1 AND jenis IN ('Kas','Bank') AND aktif",[v.kas_id],"Kas/bank aktif");
  await one(db,"SELECT id FROM keuangan_akun WHERE id=$1 AND jenis=$2 AND aktif",[v.akun_id,v.jenis==="Masuk"?"Pendapatan":"Beban"],"Akun kategori aktif sesuai jenis transaksi");
  if(v.kegiatan_id){const event=await one(db,"SELECT c.tahun_ajaran_id FROM keuangan_kegiatan k JOIN kalender_akademik c ON c.id=k.kalender_id WHERE k.id=$1",[v.kegiatan_id],"Anggaran kegiatan");if(v.tahun_ajaran_id&&v.tahun_ajaran_id!==event.tahun_ajaran_id)bad(400,"Tahun ajaran transaksi tidak cocok kegiatan");if(!v.tahun_ajaran_id)v.tahun_ajaran_id=event.tahun_ajaran_id}
  if(v.tahun_ajaran_id)await one(db,"SELECT id FROM tahun_ajaran WHERE id=$1",[v.tahun_ajaran_id],"Tahun ajaran");
 }
}
async function list(db:DB,a:Actor,k:K,u:URL,key?:string){
 const params:any[]=[],where:string[]=[];
 if(key){params.push(id(key));where.push("x.id=$"+params.length)}
 const year=u.searchParams.get("tahun_ajaran_id");
 if(year&&k!=="akun"){params.push(id(year));where.push(k==="kegiatan"?"x.kalender_id IN (SELECT id FROM kalender_akademik WHERE tahun_ajaran_id=$"+params.length+")":"x.tahun_ajaran_id=$"+params.length)}
 const student=u.searchParams.get("santri_id");
 if(student&&k==="tagihan"){params.push(id(student));where.push("x.santri_id=$"+params.length)}
 const clause=where.length?" WHERE "+where.join(" AND "):"";
 const page=Math.max(1,Math.min(1000,Number(u.searchParams.get("page"))||1)),size=Math.max(1,Math.min(100,Number(u.searchParams.get("size"))||50));
 const join=k==="tagihan"?" LEFT JOIN (SELECT p.tagihan_id,sum(t.jumlah)::bigint AS dibayar FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id AND t.status='Aktif' GROUP BY p.tagihan_id) pay ON pay.tagihan_id=x.id":"";
 const fields=k==="tagihan"?"x.*,coalesce(pay.dibayar,0)::bigint AS dibayar,(x.nominal-coalesce(pay.dibayar,0))::bigint AS sisa":"x.*";
 const count=Number((await db.query("SELECT count(*)::integer AS n FROM "+tables[k]+" x"+clause,params)).rows[0].n);
 const sorted=order[k].split(",").map(v=>"x."+v.trim()).join(",");
 const items=(await db.query("SELECT "+fields+" FROM "+tables[k]+" x"+join+clause+" ORDER BY "+sorted+" LIMIT "+size+" OFFSET "+((page-1)*size),params)).rows;
 if(key){if(!items.length)bad(404,"Data tidak ditemukan");return J({item:items[0]})}
 return J({items,total:count,page,size});
}
async function save(db:DB,a:Actor,k:K,b:Record<string,any>,key?:string){
 writer(a);if(k==="transaksi"&&key)bad(405,"Transaksi tidak boleh diubah; gunakan pembatalan");
 const v=parse(k,b,a);
 let old:any=null;
 if(key){
  old=await one(db,"SELECT * FROM "+tables[k]+" WHERE id=$1 FOR UPDATE",[id(key)],"Data");
  if(k==="tagihan"){const paid=Number((await db.query("SELECT coalesce(sum(t.jumlah),0)::bigint AS n FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id AND t.status='Aktif' WHERE p.tagihan_id=$1",[key])).rows[0].n);if(paid>0)bad(409,"Tagihan yang telah memiliki pembayaran tidak boleh diubah. Gunakan transaksi koreksi/pembatalan beralasan.")}
  if(k==="bisyarah"&&old.status==="Dibayar")bad(409,"Bisyarah yang telah dibayar tidak boleh diubah");
  if(k==="kegiatan"&&old.kalender_id!==v.kalender_id){const inUse=await db.query("SELECT 1 FROM keuangan_transaksi WHERE kegiatan_id=$1 LIMIT 1",[key]);if(inUse.rowCount)bad(409,"Kegiatan sudah terkait transaksi; pilihan kalender tidak boleh dipindahkan")}
  if(k==="akun"&&((v.kode!==old.kode)||(v.jenis!==old.jenis))){
   const used=await db.query("SELECT 1 FROM keuangan_transaksi WHERE akun_id=$1 OR kas_id=$1 UNION ALL SELECT 1 FROM keuangan_anggaran WHERE akun_id=$1 LIMIT 1",[key]);
   if(used.rowCount)bad(409,"Kode/jenis akun tidak dapat diubah setelah dipakai transaksi");
  }
 }
 await validate(db,k,v);
 if(old){delete v.dibuat_oleh}
 const cols=Object.keys(v),vals=Object.values(v);
 const res=key?await db.query("UPDATE "+tables[k]+" SET "+cols.map((x,i)=>x+"=$"+(i+1)).join(",")+" WHERE id=$"+(cols.length+1)+" RETURNING id",[...vals,key]):await db.query("INSERT INTO "+tables[k]+"("+cols.join(",")+") VALUES("+cols.map((_,i)=>"$"+(i+1)).join(",")+") RETURNING id",vals);
 const newId=res.rows[0].id;await audit(db,a,old?"ubah":"tambah","keuangan-"+k,newId,{fields:cols,nominal:v.nominal??v.jumlah??v.nilai});
 return J({ok:true,id:newId},old?200:201);
}
async function pay(db:DB,a:Actor,kind:"tagihan"|"bisyarah",key:string,b:Record<string,any>){
 writer(a);const obj=id(key),kas=id(b.kas_id),akun=id(b.akun_id);
 const tanggal=date(b.tanggal),referensi=text(b.referensi??"","Referensi",120,false);
 const target=await one(db,"SELECT * FROM "+(kind==="tagihan"?"keuangan_tagihan":"keuangan_bisyarah")+" WHERE id=$1 FOR UPDATE",[obj],"Tagihan/bisyarah");
 const cash=await one(db,"SELECT jenis FROM keuangan_akun WHERE id=$1 AND aktif",[kas],"Kas/bank");
 if(!["Kas","Bank"].includes(cash.jenis))bad(400,"Pilih akun Kas/Bank");
 await one(db,"SELECT id FROM keuangan_akun WHERE id=$1 AND jenis=$2 AND aktif",[akun,kind==="tagihan"?"Pendapatan":"Beban"],"Akun kategori yang benar");
 let amount:number;
 if(kind==="tagihan"){
  const paid=Number((await db.query("SELECT coalesce(sum(t.jumlah),0)::bigint AS n FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id AND t.status='Aktif' WHERE p.tagihan_id=$1",[obj])).rows[0].n);
  amount=money(b.jumlah);
  if(amount>Number(target.nominal)-paid)bad(409,"Pembayaran melebihi sisa tagihan");
 }else{
  if(target.status==="Dibayar")bad(409,"Bisyarah sudah dibayar");
  amount=Number(target.nominal);
  if(b.jumlah!==undefined&&money(b.jumlah)!==amount)bad(400,"Pembayaran bisyarah harus sesuai nilai penuh");
 }
 const nomor=text(b.nomor??("DIN-"+Date.now()+"-"+randomUUID().slice(0,6)),"Nomor",50);
 const uraian=(kind==="tagihan"?"Pembayaran "+target.nama:"Bisyarah "+target.bulan).slice(0,500);
 const t=await db.query("INSERT INTO keuangan_transaksi(tanggal,nomor,uraian,jenis,akun_id,kas_id,tahun_ajaran_id,jumlah,referensi,dibuat_oleh) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id",[tanggal,nomor,uraian,kind==="tagihan"?"Masuk":"Keluar",akun,kas,target.tahun_ajaran_id,amount,referensi,a.id]);
 if(kind==="tagihan")await db.query("INSERT INTO keuangan_pembayaran(tagihan_id,transaksi_id) VALUES($1,$2)",[obj,t.rows[0].id]);
 else await db.query("UPDATE keuangan_bisyarah SET status='Dibayar',transaksi_id=$1 WHERE id=$2",[t.rows[0].id,obj]);
 await audit(db,a,"bayar","keuangan-"+kind,obj,{transaksi_id:t.rows[0].id,jumlah:amount});
 return J({ok:true,id:t.rows[0].id,jumlah:amount},201);
}
async function cancel(db:DB,a:Actor,key:string,b:Record<string,any>){
 writer(a);const entry=await one(db,"SELECT * FROM keuangan_transaksi WHERE id=$1 FOR UPDATE",[id(key)],"Transaksi");
 if(entry.status==="Batal")bad(409,"Transaksi sudah dibatalkan");
 const reason=text(b.alasan,"Alasan pembatalan",500);
 await db.query("DELETE FROM keuangan_pembayaran WHERE transaksi_id=$1",[key]);
 await db.query("UPDATE keuangan_bisyarah SET status='Terutang',transaksi_id=NULL WHERE transaksi_id=$1",[key]);
 await db.query("UPDATE keuangan_transaksi SET status='Batal',alasan_batal=$1,dibatalkan_oleh=$2,dibatalkan_pada=now() WHERE id=$3",[reason,a.id,key]);
 await audit(db,a,"batalkan","keuangan-transaksi",key,{alasan:reason});
 return J({ok:true});
}
// Delete is allowed for finance writers while the module is still being set up (owner decision 2026-12-06).
// Every FK to keuangan_* is ON DELETE RESTRICT, so nothing cascades; blocked deletes answer 409 with the reason.
async function remove(db:DB,a:Actor,kind:K,key:string){
 writer(a);const obj=id(key);
 const row=await one(db,"SELECT * FROM "+tables[kind]+" WHERE id=$1 FOR UPDATE",[obj],DELETE_LABEL[kind]);
 if(kind==="akun"){
  const used=(await db.query("SELECT (SELECT count(*)::integer FROM keuangan_transaksi WHERE akun_id=$1 OR kas_id=$1) AS transaksi,(SELECT count(*)::integer FROM keuangan_anggaran WHERE akun_id=$1) AS anggaran",[obj])).rows[0];
  if(used.transaksi||used.anggaran)bad(409,"Akun masih dipakai "+[used.transaksi?used.transaksi+" transaksi":"",used.anggaran?used.anggaran+" anggaran":""].filter(Boolean).join(" dan ")+". Hapus data tersebut dulu atau nonaktifkan akun.");
 }
 if(kind==="kegiatan"){
  const used=Number((await db.query("SELECT count(*)::integer AS n FROM keuangan_transaksi WHERE kegiatan_id=$1",[obj])).rows[0].n);
  if(used)bad(409,"Anggaran kegiatan masih dipakai "+used+" transaksi. Hapus transaksi tersebut dulu.");
 }
 if(kind==="tagihan"){
  const paid=Number((await db.query("SELECT count(*)::integer AS n FROM keuangan_pembayaran WHERE tagihan_id=$1",[obj])).rows[0].n);
  if(paid)bad(409,"Tagihan sudah memiliki "+paid+" pembayaran. Hapus atau batalkan transaksi pembayarannya dulu di Buku Kas & Bank.");
 }
 if(kind==="bisyarah"&&row.status==="Dibayar")bad(409,"Bisyarah sudah dibayar. Hapus atau batalkan transaksi pembayarannya dulu di Buku Kas & Bank.");
 if(kind==="transaksi"){
  // A payment transaction: deleting it re-opens the bill or bisyarah, exactly like cancelling it.
  await db.query("DELETE FROM keuangan_pembayaran WHERE transaksi_id=$1",[obj]);
  await db.query("UPDATE keuangan_bisyarah SET status='Terutang',transaksi_id=NULL WHERE transaksi_id=$1",[obj]);
 }
 await db.query("DELETE FROM "+tables[kind]+" WHERE id=$1",[obj]);
 await audit(db,a,"hapus","keuangan-"+kind,obj,{data:row});
 return J({ok:true});
}
const DELETE_LABEL:Record<K,string>={akun:"Akun",anggaran:"Anggaran",tagihan:"Tagihan",transaksi:"Transaksi",bisyarah:"Bisyarah",kegiatan:"Anggaran kegiatan"};
async function meta(db:DB){
 const [akun,tahun,santri,asatidz,kalender,kegiatan]=await Promise.all([
  db.query("SELECT id,kode,nama,jenis,aktif FROM keuangan_akun ORDER BY kode"),
  db.query("SELECT id,nama,aktif,mulai,selesai FROM tahun_ajaran ORDER BY nama DESC"),
  db.query("SELECT id,nama,nis FROM santri_master WHERE aktif ORDER BY nama LIMIT 5000"),
  db.query("SELECT id,nama FROM asatidz WHERE aktif ORDER BY nama LIMIT 3000"),
  db.query("SELECT id,judul AS nama,tahun_ajaran_id,mulai FROM kalender_akademik ORDER BY mulai DESC LIMIT 2000"),
  db.query("SELECT k.id,c.judul AS nama,c.tahun_ajaran_id FROM keuangan_kegiatan k JOIN kalender_akademik c ON c.id=k.kalender_id ORDER BY c.mulai DESC LIMIT 2000")]);
 return J({akun:akun.rows,tahun:tahun.rows,santri:santri.rows,asatidz:asatidz.rows,kalender:kalender.rows,kegiatan:kegiatan.rows});
}
async function dashboard(db:DB,a:Actor,u:URL){
 const year=u.searchParams.get("tahun_ajaran_id");const args=year?[id(year)]:[];
 const clause=year?" AND tahun_ajaran_id=$1":"";
 const sums=(await db.query("SELECT jenis,coalesce(sum(jumlah),0)::bigint AS nilai,count(*)::integer AS jumlah_transaksi FROM keuangan_transaksi WHERE status='Aktif'"+clause+" GROUP BY jenis",args)).rows;
 const tagihan=(await db.query("SELECT coalesce(sum(nominal),0)::bigint AS total FROM keuangan_tagihan WHERE 1=1"+clause,args)).rows[0].total;
 const paid=(await db.query("SELECT coalesce(sum(t.jumlah),0)::bigint AS total FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id JOIN keuangan_tagihan x ON x.id=p.tagihan_id WHERE t.status='Aktif'"+(year?" AND x.tahun_ajaran_id=$1":""),args)).rows[0].total;
 const debt=(await db.query("SELECT coalesce(sum(nominal),0)::bigint AS total FROM keuangan_bisyarah WHERE status='Terutang'"+clause,args)).rows[0].total;
 const balance=(await db.query("SELECT a.id,a.kode,a.nama,a.jenis,coalesce(sum(CASE WHEN t.jenis='Masuk' THEN t.jumlah ELSE -t.jumlah END),0)::bigint AS saldo FROM keuangan_akun a LEFT JOIN keuangan_transaksi t ON t.kas_id=a.id AND t.status='Aktif'"+(year?" AND t.tahun_ajaran_id=$1":"")+" WHERE a.jenis IN ('Kas','Bank') GROUP BY a.id,a.kode,a.nama,a.jenis ORDER BY a.kode",args)).rows;
 const budget=(await db.query("SELECT b.akun_id,b.tahun_ajaran_id,a.kode,a.nama,a.jenis,b.nilai AS anggaran,coalesce(sum(CASE WHEN t.status='Aktif' THEN t.jumlah ELSE 0 END),0)::bigint AS realisasi FROM keuangan_anggaran b JOIN keuangan_akun a ON a.id=b.akun_id LEFT JOIN keuangan_transaksi t ON t.akun_id=b.akun_id AND t.tahun_ajaran_id=b.tahun_ajaran_id WHERE 1=1"+(year?" AND b.tahun_ajaran_id=$1":"")+" GROUP BY b.id,a.id ORDER BY a.kode",args)).rows;
 const kegiatan=(await db.query("SELECT k.id,c.judul AS nama,c.mulai,k.nilai AS anggaran,coalesce(sum(CASE WHEN t.status='Aktif' AND t.jenis='Keluar' THEN t.jumlah ELSE 0 END),0)::bigint AS belanja FROM keuangan_kegiatan k JOIN kalender_akademik c ON c.id=k.kalender_id LEFT JOIN keuangan_transaksi t ON t.kegiatan_id=k.id WHERE 1=1"+(year?" AND c.tahun_ajaran_id=$1":"")+" GROUP BY k.id,c.id ORDER BY c.mulai DESC",args)).rows;
 return J({pemasukan:sums.find(x=>x.jenis==="Masuk")?.nilai??"0",pengeluaran:sums.find(x=>x.jenis==="Keluar")?.nilai??"0",tagihan,terbayar:paid,sisa_tagihan:String(Number(tagihan)-Number(paid)),bisyarah_terutang:debt,saldo_kas:balance,anggaran:budget,kegiatan});
}
export async function handleFinanceApi(r:Request):Promise<Response>{
 const url=new URL(r.url),p=url.pathname.replace(/^\/api\/keuangan\/?/,"").split("/").filter(Boolean),method=r.method.toUpperCase();
 try{
  const a=await auth(r);if(method!=="GET")origin(r);
  if(method==="GET"&&p.length===1&&p[0]==="meta")return await meta(pool as DB);
  if(method==="GET"&&p.length===1&&p[0]==="dashboard")return await dashboard(pool as DB,a,url);
  if(method==="POST"&&p.length===3&&p[2]==="bayar"&&["tagihan","bisyarah"].includes(p[0])){const b=await input(r);return await tx(db=>pay(db as DB,a,p[0] as "tagihan"|"bisyarah",p[1],b))}
  if(method==="POST"&&p.length===3&&p[0]==="transaksi"&&p[2]==="batalkan"){const b=await input(r);return await tx(db=>cancel(db as DB,a,p[1],b))}
  if(!names.includes(p[0] as K)||p.length>2)bad(404,"Layanan keuangan tidak dikenal");
  const kind=p[0] as K;
  if(method==="GET")return await list(pool as DB,a,kind,url,p[1]);
  if(method==="POST"&&p.length===1){const b=await input(r);return await tx(db=>save(db as DB,a,kind,b))}
  if(method==="PATCH"&&p.length===2){const b=await input(r);return await tx(db=>save(db as DB,a,kind,b,p[1]))}
  if(method==="DELETE"&&p.length===2)return await tx(db=>remove(db as DB,a,kind,p[1]));
  return await bad(405,"Metode tidak didukung");
 }catch(e){
  if(e instanceof FinanceError)return J({error:e.message},e.status);
  const db=dbErrorReply(e,"Nomor, kode, atau pembayaran sudah digunakan.");if(db)return J({error:db.error},db.status);
  console.error("finance api",e instanceof Error?e.message:String(e));return J({error:"Kesalahan server keuangan"},500);
 }
}
