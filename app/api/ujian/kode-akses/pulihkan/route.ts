import {pool} from "@/lib/db";
import {getActor,scopedJenjang} from "@/lib/school-auth";
import {restoreBulk,BULK_MAX_TEXT,BULK_MAX_CODES,extractCodes} from "@/lib/exam-access-bulk";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
/** Bulk restore: same auth, origin check and jenjang scope as the single restore. The pasted text is never logged or stored. */
export async function POST(r:Request){
 const actor=await getActor(r.headers.get("cookie")??"");if(!actor)return reply({error:"Silakan masuk"},401);
 if(!["admin","kepala_madrasah"].includes(actor.role))return reply({error:"Akses ditolak"},403);
 const u=new URL(r.url),proto=r.headers.get("x-forwarded-proto")??u.protocol.slice(0,-1),host=r.headers.get("host")??u.host;
 if(r.headers.get("origin")!==proto+"://"+host)return reply({error:"Origin ditolak"},403);
 let b:any;try{b=await r.json()}catch{return reply({error:"Data tidak valid"},400)}
 if(!b||typeof b.text!=="string"||!b.text.trim())return reply({error:"Tempel teks register terlebih dahulu"},400);
 if(b.text.length>BULK_MAX_TEXT)return reply({error:"Teks terlalu panjang"},413);
 if(extractCodes(b.text).codes.length>BULK_MAX_CODES)return reply({error:"Terlalu banyak kode dalam satu tempelan"},413);
 let jenjang:string|null;try{jenjang=scopedJenjang(actor)}catch{return reply({error:"Akses ditolak"},403)}
 const c=await pool.connect();
 try{await c.query("BEGIN");await c.query("SELECT pg_advisory_xact_lock(hashtextextended('exam-access-bulk',0))");
  const s=await restoreBulk(c,jenjang,b.text);
  await c.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,'kode-pulihkan-massal','ujian-publikasi',NULL,$2::jsonb)",[actor.id,JSON.stringify({restored:s.restored,already:s.already,notMatched:s.notMatched})]);
  await c.query("COMMIT");return reply(s);
 }catch{try{await c.query("ROLLBACK")}catch{}return reply({error:"Kode gagal diproses"},500)}finally{c.release()}
}
