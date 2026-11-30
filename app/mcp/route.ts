import "server-only";
import {createHash,randomUUID,timingSafeEqual} from "node:crypto";
import type {NextRequest} from "next/server";
import {pool} from "@/lib/db";
import {handleSchoolApi} from "@/lib/madrasah-api";
import {handleLearningApi} from "@/lib/pembelajaran-api";
import {handleFinanceApi} from "@/lib/keuangan-api";
import {handleAdminApi} from "@/lib/administrasi-api";
import {handleExamsApi} from "@/lib/ujian-api";
import {runWithAiAgent} from "@/lib/school-auth";
import {oauthBearerValid,oauthChallenge} from "@/lib/diniyah-oauth";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type Module="madrasah"|"pembelajaran"|"keuangan"|"administrasi"|"ujian";
type Level="READ"|"WRITE"|"SENSITIVE_WRITE";
type Args=Record<string,unknown>;
const ownerMeta="ai-diniyah-agent";
const sets:Record<Module,{read:readonly string[];write:readonly string[]}>={
 madrasah:{
  read:["dashboard","aktivitas","profil","jenjang","tahun-ajaran","semester","kelas","santri","wali","asatidz","mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender","riwayat"],
  write:["jenjang","tahun-ajaran","semester","kelas","santri","wali","asatidz","mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender","riwayat"]
 },
 pembelajaran:{
  read:["meta","daftar-hadir","rekap","profil","jurnal","capaian","catatan","penugasan","akun-asatidz","akun-wali"],
  write:["jurnal","capaian","catatan","penugasan"]
 },
 keuangan:{read:["meta","dashboard","akun","anggaran","tagihan","transaksi","bisyarah","kegiatan"],write:["akun","anggaran","tagihan","transaksi","bisyarah","kegiatan"]},
 administrasi:{read:["meta","dashboard","pendaftaran","surat","arsip"],write:["pendaftaran","surat","arsip"]},
 ujian:{read:["dashboard","periode","ruang","jadwal","peserta","pengawas","absensi","berita-acara","soal","naskah","komponen","nilai","catatan","kartu","rekap","leger","konfigurasi","kehadiran-sheet","naskah-soal","rapor"],write:["periode","ruang","jadwal","peserta","pengawas","absensi","berita-acara","soal","naskah","komponen","nilai","catatan"]}
};
const queryKeys=new Set(["q","search","limit","offset","page","kelas_id","semester_id","tahun_ajaran_id","santri_id","asatidz_id","periode_id","jadwal_id","tanggal","mulai","selesai","bulan","tahun","status","jenjang_id","kategori","jenis","mode"]);
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const validId=(value:unknown)=>typeof value==="string"&&uuid.test(value);
const shape=(properties:Record<string,unknown>,required:string[]=[])=>({type:"object",properties,required,additionalProperties:false});
const properties={
 modul:{type:"string",enum:Object.keys(sets)},
 resource:{type:"string",minLength:1,maxLength:40},
 id:{type:"string",pattern:"^[a-fA-F0-9-]{36}$"},
 query:{type:"object",additionalProperties:{type:["string","number","boolean"]},maxProperties:12},
 data:{type:"object",maxProperties:60,additionalProperties:true},
 tindakan:{type:"string",maxLength:40},
 idempotency_key:{type:"string",minLength:12,maxLength:128,pattern:"^[a-zA-Z0-9._:-]+$"},
 approval_id:{type:"string",pattern:"^[a-fA-F0-9-]{36}$"},
};
const definitions:{name:string;level:Level;description:string;inputSchema:ReturnType<typeof shape>}[]=[
 {name:"diniyah_baca",level:"READ",description:"Baca dashboard, santri, wali, asatidz, akademik, presensi, ujian, keuangan, PPDB dan administrasi. Modul dan resource dibatasi daftar resmi.",inputSchema:shape({modul:properties.modul,resource:properties.resource,id:properties.id,query:properties.query},["modul","resource"])},
 {name:"diniyah_tambah",level:"WRITE",description:"Buat data master, jurnal pembelajaran, atau draf administrasi melalui validasi resmi Diniyah. Tidak untuk keuangan atau nilai ujian.",inputSchema:shape({modul:{type:"string",enum:["madrasah","pembelajaran","administrasi"]},resource:properties.resource,data:properties.data,idempotency_key:properties.idempotency_key},["modul","resource","data","idempotency_key"])},
 {name:"diniyah_ubah",level:"WRITE",description:"Perbarui data master, pembelajaran atau draf administrasi; bukan pengesahan, keuangan, atau nilai ujian.",inputSchema:shape({modul:{type:"string",enum:["madrasah","pembelajaran","administrasi"]},resource:properties.resource,id:properties.id,data:properties.data,idempotency_key:properties.idempotency_key},["modul","resource","id","data","idempotency_key"])},
 {name:"diniyah_keuangan_catat",level:"SENSITIVE_WRITE",description:"Ajukan pencatatan keuangan Diniyah, termasuk tagihan, transaksi, bisyarah, anggaran. Wajib persetujuan Administrator melalui halaman AI Diniyah Agent.",inputSchema:shape({resource:{type:"string",enum:sets.keuangan.write},id:properties.id,data:properties.data,idempotency_key:properties.idempotency_key,approval_id:properties.approval_id},["resource","data","idempotency_key"])},
 {name:"diniyah_ujian_simpan",level:"SENSITIVE_WRITE",description:"Ajukan pembuatan atau pembaruan data ujian, termasuk nilai, peserta, jadwal dan komponen; memerlukan persetujuan Administrator.",inputSchema:shape({resource:{type:"string",enum:sets.ujian.write},id:properties.id,data:properties.data,idempotency_key:properties.idempotency_key,approval_id:properties.approval_id},["resource","data","idempotency_key"])},
 {name:"diniyah_tindakan",level:"SENSITIVE_WRITE",description:"Ajukan aksi penting seperti pembayaran tagihan/bisyarah, pembatalan transaksi, penerimaan PPDB, penerbitan surat, pengesahan rapor, nilai batch, atau presensi ujian. Wajib approval.",inputSchema:shape({modul:{type:"string",enum:["keuangan","administrasi","ujian","pembelajaran"]},tindakan:properties.tindakan,id:properties.id,data:properties.data,idempotency_key:properties.idempotency_key,approval_id:properties.approval_id},["modul","tindakan","data","idempotency_key"])},
 {name:"diniyah_hapus",level:"SENSITIVE_WRITE",description:"Ajukan penghapusan data master, pembelajaran, atau ujian. Penghapusan butuh persetujuan dan validasi database.",inputSchema:shape({modul:{type:"string",enum:["madrasah","pembelajaran","ujian"]},resource:properties.resource,id:properties.id,idempotency_key:properties.idempotency_key,approval_id:properties.approval_id},["modul","resource","id","idempotency_key"])}
];
const handlers={madrasah:handleSchoolApi,pembelajaran:handleLearningApi,keuangan:handleFinanceApi,administrasi:handleAdminApi,ujian:handleExamsApi};
function safeModule(raw:unknown):Module{
 if(typeof raw!=="string"||!Object.hasOwn(sets,raw))throw Error("Modul tidak dikenal");
 return raw as Module;
}
function safeResource(modul:Module,resource:unknown,writing=false):string{
 if(typeof resource!=="string"||!(writing?sets[modul].write:sets[modul].read).includes(resource))throw Error("Resource di luar daftar izin");
 return resource;
}
function safeQuery(raw:unknown):string{
 if(raw===undefined)return "";
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Filter harus objek");
 const query=new URLSearchParams();
 if(Object.keys(raw).length>12)throw Error("Filter terlalu banyak");
 for(const [key,val] of Object.entries(raw)){
  if(!queryKeys.has(key)||!["string","number","boolean"].includes(typeof val)||String(val).length>128)throw Error("Filter tidak diizinkan: "+key);
  query.set(key,String(val));
 }
 return query.size?"?"+query.toString():"";
}
function objectData(raw:unknown):Args{
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length>60||JSON.stringify(raw).length>40000)throw Error("Data JSON tidak valid/terlalu besar");
 return raw as Args;
}
function safeId(id:unknown):string{
 if(!validId(id))throw Error("ID UUID wajib dan tidak valid");
 return id as string;
}
function target(args:Args,name:string):{modul:Module;path:string;method:"GET"|"POST"|"PATCH"|"DELETE";body?:Args}{
 if(name==="diniyah_keuangan_catat"){
  const resource=safeResource("keuangan",args.resource,true);
  return {modul:"keuangan",path:"/api/keuangan/"+resource+(args.id?"/"+safeId(args.id):""),method:args.id?"PATCH":"POST",body:objectData(args.data)};
 }
 if(name==="diniyah_ujian_simpan"){
  const resource=safeResource("ujian",args.resource,true);
  return {modul:"ujian",path:"/api/ujian/"+resource+(args.id?"/"+safeId(args.id):""),method:args.id?"PATCH":"POST",body:objectData(args.data)};
 }
 if(name==="diniyah_tindakan"){
  const modul=safeModule(args.modul),act=args.tindakan;
  const finance=["tagihan-bayar","bisyarah-bayar","transaksi-batalkan"];
  const admin=["pendaftaran-status","pendaftaran-terima","surat-terbit"];
  const ujian=["daftar-massal","status","konfigurasi","sahkan","batalkan","nilai-upsert","nilai-batch","absensi-batch","naskah-soal","set-ruang","naskah-final"];
  if(modul==="keuangan"&&typeof act==="string"&&finance.includes(act)){
   const [resource,action]=act.split("-");
   return {modul,path:"/api/keuangan/"+resource+"/"+safeId(args.id)+"/"+action,method:"POST",body:objectData(args.data)};
  }
  if(modul==="administrasi"&&typeof act==="string"&&admin.includes(act)){
   const [resource,action]=act.split("-");
   return {modul,path:"/api/administrasi/"+resource+"/"+safeId(args.id)+"/"+action,method:"POST",body:objectData(args.data)};
  }
  if(modul==="ujian"&&typeof act==="string"&&ujian.includes(act)){
   return {modul,path:"/api/ujian/"+act+(act==="naskah-final"?"/"+safeId(args.id):""),method:"POST",body:objectData(args.data)};
  }
  if(modul==="pembelajaran"&&act==="daftar-hadir"){
   return {modul,path:"/api/pembelajaran/daftar-hadir",method:"POST",body:objectData(args.data)};
  }
  throw Error("Tindakan tidak diizinkan");
 }
 const modul=safeModule(args.modul);
 const resource=safeResource(modul,args.resource,name!=="diniyah_baca");
 if(name==="diniyah_baca"){
  let suffix=args.id?"/"+safeId(args.id):"";
  // Rapor needs both IDs; provide the full ID sequence only through future dedicated tools.
  if(resource==="rapor"&&modul==="ujian")throw Error("Rapor per santri memerlukan endpoint khusus");
  return {modul,path:"/api/"+modul+"/"+resource+suffix+safeQuery(args.query),method:"GET"};
 }
 if(name==="diniyah_tambah"||name==="diniyah_ubah"){
  if(!["madrasah","pembelajaran","administrasi"].includes(modul))throw Error("Perubahan ini wajib menggunakan persetujuan");
  if(name==="diniyah_tambah")return {modul,path:"/api/"+modul+"/"+resource,method:"POST",body:objectData(args.data)};
  return {modul,path:"/api/"+modul+"/"+resource+"/"+safeId(args.id),method:"PATCH",body:objectData(args.data)};
 }
 if(name==="diniyah_hapus"){
  if(!["madrasah","pembelajaran","ujian"].includes(modul))throw Error("Penghapusan modul ini tidak didukung");
  return {modul,path:"/api/"+modul+"/"+resource+"/"+safeId(args.id),method:"DELETE"};
 }
 throw Error("Tool tidak didukung");
}
const sha256=(raw:string)=>createHash("sha256").update(raw).digest("hex");
function constantHashMatch(raw:string,expected:string):boolean{
 if(!/^[a-f0-9]{64}$/i.test(expected)||raw.length<32||raw.length>256)return false;
 return timingSafeEqual(Buffer.from(sha256(raw),"hex"),Buffer.from(expected,"hex"));
}
async function callSource(spec:ReturnType<typeof target>):Promise<unknown>{
 const account=await pool.query<{id:string;username:string;display_name:string;role:string}>(
   "SELECT id,username,display_name,role FROM users WHERE id='ai-agent-service' AND username='ai-diniyah-agent' AND role='admin' AND active=true LIMIT 1"
 );
 const row=account.rows[0];
 if(!row)throw Error("Identitas layanan AI Diniyah Agent tidak tersedia");
 const origin=process.env.APP_ORIGIN||"https://diniyah.banihusen.web.id";
 const request=new Request(origin+spec.path,{method:spec.method,headers:{"Origin":origin,"Content-Type":"application/json","Sec-Fetch-Site":"same-origin"},body:spec.body?JSON.stringify(spec.body):undefined});
 const res=await runWithAiAgent({id:row.id,username:row.username,displayName:row.display_name,role:"admin"},()=>handlers[spec.modul](request));
 const raw=await res.text();
 if(raw.length>200000)throw Error("Hasil terlalu besar, gunakan filter yang lebih sempit");
 let data:unknown;
 try{data=JSON.parse(raw)}catch{throw Error("API Diniyah tidak mengembalikan JSON")}
 return {status:res.status,ok:res.ok,data};
}
function digestCall(tool:string,args:Args){return sha256(JSON.stringify([tool,args]));}
async function createApproval(tool:string,args:Args){
 const now=Math.floor(Date.now()/1000),id=randomUUID(),hash=digestCall(tool,args);
 await pool.query("INSERT INTO ai_agent_approvals(id,tool,parameter_hash,arguments,state,expires_at,created_at) VALUES($1,$2,$3,$4::jsonb,'pending',$5,$6)",[id,tool,hash,JSON.stringify(args),now+900,now]);
 return {status:"approval_required",approval_id:id,expires_in_seconds:900,approval_page:"https://diniyah.banihusen.web.id/pengaturan/ai",note:"Administrator harus meninjau dan menyetujui permintaan. Belum ada perubahan data."};
}
async function execute(tool:string,args:Args,level:Level,controls:Record<string,unknown>){
 const key=controls.idempotency_key;
 if(typeof key!=="string"||key.length<12||key.length>128||!/^[a-zA-Z0-9._:-]+$/.test(key))throw Error("idempotency_key unik diperlukan (minimal 12 karakter)");
 const hash=digestCall(tool,args);
 if(level==="SENSITIVE_WRITE"){
  const approvalId=controls.approval_id;
  if(approvalId===undefined||approvalId==="")return createApproval(tool,args);
  if(!validId(approvalId))throw Error("approval_id tidak valid");
 }
 const inserted=await pool.query("INSERT INTO ai_agent_executions(idempotency_key,parameter_hash,tool,state,created_at) VALUES($1,$2,$3,'running',$4) ON CONFLICT DO NOTHING RETURNING idempotency_key",[key,hash,tool,Math.floor(Date.now()/1000)]);
 if(!inserted.rowCount){
  const row=(await pool.query("SELECT state,parameter_hash,result FROM ai_agent_executions WHERE idempotency_key=$1",[key])).rows[0];
  if(!row||row.parameter_hash!==hash)throw Error("Idempotency key pernah dipakai dengan parameter berbeda");
  if(row.state==="done")return row.result;
  throw Error("Eksekusi sebelumnya belum terkonfirmasi; jangan ulangi transaksi");
 }
 if(level==="SENSITIVE_WRITE"){
  const updated=await pool.query("UPDATE ai_agent_approvals SET state='consumed',used_at=$4 WHERE id=$1 AND tool=$2 AND parameter_hash=$3 AND state='approved' AND expires_at>$4 RETURNING id",[controls.approval_id,tool,hash,Math.floor(Date.now()/1000)]);
  if(!updated.rowCount){
   await pool.query("DELETE FROM ai_agent_executions WHERE idempotency_key=$1",[key]);
   throw Error("Persetujuan tidak tersedia, kedaluwarsa, sudah dipakai, atau tidak cocok dengan data");
  }
 }
 try{
  const result=await callSource(target(args,tool));
  await pool.query("UPDATE ai_agent_executions SET state='done',result=$2::jsonb WHERE idempotency_key=$1",[key,JSON.stringify(result)]);
  return result;
 }catch{
  // Fail closed after an uncertain source call: never automatically replay writes.
  throw Error("Eksekusi tidak dapat dipastikan; periksa log dan aplikasi sebelum tindakan ulang");
 }
}
async function callTool(name:string,args:Args,controls:Record<string,unknown>){
 const def=definitions.find(t=>t.name===name);
 if(!def)throw Error("Tool tidak tersedia");
 const clean={...args},meta={...controls};
 for(const key of ["idempotency_key","approval_id"]){
  if(Object.hasOwn(clean,key)){
   if(meta[key]!==undefined&&meta[key]!==clean[key])throw Error("Kontrol perubahan tidak cocok");
   meta[key]=clean[key];delete clean[key];
  }
 }
 if(def.level==="READ")return callSource(target(clean,name));
 return execute(name,clean,def.level,meta);
}
const error=(id:unknown,code:number,message:string)=>({jsonrpc:"2.0",id,error:{code,message}});
const result=(id:unknown,value:unknown)=>({jsonrpc:"2.0",id,result:value});
const content=(value:unknown,isError=false)=>({content:[{type:"text",text:JSON.stringify(value)}],isError});
async function dispatch(message:unknown,req:NextRequest):Promise<unknown>{
 if(!message||typeof message!=="object"||Array.isArray(message))return error(null,-32600,"Permintaan JSON-RPC tidak valid");
 const obj=message as Record<string,unknown>,id=obj.id??null;
 if(obj.jsonrpc!=="2.0"||typeof obj.method!=="string"||(!["string","number"].includes(typeof id)&&id!==null))return error(null,-32600,"Permintaan JSON-RPC tidak valid");
 if(!Object.hasOwn(obj,"id")){
  if(obj.method==="notifications/initialized"||obj.method==="notifications/cancelled")return null;
  return error(null,-32600,"Notifikasi tidak didukung");
 }
 const params=obj.params&&typeof obj.params==="object"&&!Array.isArray(obj.params)?obj.params as Args:{};
 if(obj.method==="initialize")return result(id,{protocolVersion:"2025-03-26",capabilities:{tools:{listChanged:false}},serverInfo:{name:"AI Diniyah Agent",version:"1.1.0"},instructions:"Agent privat untuk pemilik Madrasah Diniyah Bani Husen. Autentikasi OAuth wajib untuk tools/call. WRITE memakai argumen idempotency_key unik. SENSITIVE_WRITE meminta persetujuan Administrator di /pengaturan/ai; kemudian gunakan approval_id baru dan idempotency_key baru dengan data sama. Jangan masukkan rahasia ke arguments."});
 if(obj.method==="ping")return result(id,{});
 if(obj.method==="tools/list")return result(id,{tools:definitions.map(t=>({name:t.name,description:t.description,inputSchema:t.inputSchema,securitySchemes:[{type:"oauth2",scopes:[t.level==="READ"?"diniyah:read":"diniyah:write"]}],annotations:{readOnlyHint:t.level==="READ",destructiveHint:t.level==="SENSITIVE_WRITE"}}))});
 if(obj.method!=="tools/call")return error(id,-32601,"Metode tidak ditemukan");
 if(typeof params.name!=="string"||!params.arguments||typeof params.arguments!=="object"||Array.isArray(params.arguments))return error(id,-32602,"Nama alat dan argumen objek diperlukan");
 const spec=definitions.find(t=>t.name===params.name);
 if(!spec)return error(id,-32602,"Tool tidak dikenal");
 const neededScope=spec.level==="READ"?"diniyah:read":"diniyah:write";
 if(!await auth(req,neededScope))return result(id,{...content({error:"Autentikasi akun administrator diperlukan"},true),_meta:{"mcp/www_authenticate":[oauthChallenge(neededScope)]}});
 const meta=params._meta&&typeof params._meta==="object"&&!Array.isArray(params._meta)?params._meta as Args:{};
 const ctr=meta[ownerMeta]&&typeof meta[ownerMeta]==="object"&&!Array.isArray(meta[ownerMeta])?meta[ownerMeta] as Record<string,unknown>:{};
 if(Object.keys(ctr).some(k=>!["idempotency_key","approval_id"].includes(k)))return error(id,-32602,"Metadata tidak dikenal");
 try{
  const output=await callTool(params.name,params.arguments as Args,ctr);
  return result(id,content(output));
 }catch(e){
  const msg=e instanceof Error?e.message:"Permintaan gagal";
  return result(id,content({error:msg},true));
 }
}
let rateAt=Date.now(),rateCount=0;
async function auth(req:NextRequest,scope:string):Promise<boolean>{
 const header=req.headers.get("authorization")||"";
 if(!header.startsWith("Bearer "))return false;
 const origin=req.headers.get("origin");
 if(origin&&!["https://chatgpt.com","https://chat.openai.com","https://diniyah.banihusen.web.id"].includes(origin))return false;
 const token=header.slice(7);
 let allowed=await oauthBearerValid(token,scope);
 if(!allowed){
  const row=await pool.query<{token_sha256:string}>("SELECT token_sha256 FROM ai_agent_connection WHERE id='owner'");
  allowed=constantHashMatch(token,row.rows[0]?.token_sha256??process.env.DINIYAH_MCP_TOKEN_SHA256??"");
 }
 if(!allowed)return false;
 const now=Date.now();
 if(now-rateAt>60000){rateAt=now;rateCount=0}
 rateCount++;
 return rateCount<=180;
}
export async function POST(req:NextRequest):Promise<Response>{
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return Response.json({error:"JSON required"},{status:415});
 const body=await req.text();
 if(body.length>262144)return Response.json({error:"Request too large"},{status:413});
 let message:unknown;
 try{message=JSON.parse(body)}catch{return Response.json(error(null,-32700,"Invalid JSON"),{status:400})}
 if(Array.isArray(message)&&(!message.length||message.length>20))return Response.json(error(null,-32600,"Batch harus berisi 1 sampai 20 permintaan"),{status:400});
 let response:unknown;
 if(Array.isArray(message)){
  const outputs:unknown[]=[];
  for(const entry of message){const one=await dispatch(entry,req);if(one!==null)outputs.push(one)}
  response=outputs;
 }else response=await dispatch(message,req);
 if(response===null||Array.isArray(response)&&response.length===0)return new Response(null,{status:202,headers:{"Cache-Control":"no-store"}});
 return Response.json(response, {status:200,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
export async function GET(){return new Response("Method not allowed",{status:405,headers:{"Cache-Control":"no-store"}})}
export async function DELETE(){return new Response("Method not allowed",{status:405,headers:{"Cache-Control":"no-store"}})}
