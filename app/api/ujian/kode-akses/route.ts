import {pool} from "@/lib/db";
import {getActor,scopedJenjang} from "@/lib/school-auth";
import {codeHash,sealCode,openCode} from "@/lib/exam-access-crypto";
import {randomBytes} from "node:crypto";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const base=" FROM ujian_peserta u JOIN santri_master s ON s.id=u.santri_id JOIN ujian_periode p ON p.id=u.periode_id JOIN kelas c ON c.id=u.kelas_id LEFT JOIN ujian_akses_hasil a ON a.peserta_id=u.id WHERE u.status='Terdaftar' AND ($1::text IS NULL OR p.jenjang_id=$1)";
export async function GET(r:Request){const actor=await getActor(r.headers.get("cookie")??"");if(!actor)return reply({error:"Silakan masuk"},401);if(!["admin","kepala_madrasah"].includes(actor.role))return reply({error:"Akses ditolak"},403);
const rows=await pool.query("SELECT u.id,s.nama,c.nama kelas,p.nama periode,p.jenjang_id jenjang,CASE WHEN a.kode_hash IS NULL THEN 'Belum dibuat' WHEN a.kode_encrypted IS NULL THEN 'Perlu pemulihan' ELSE 'Tersimpan' END status"+base+" ORDER BY s.nama,u.id",[scopedJenjang(actor)]);return reply({items:rows.rows})}
export async function POST(r:Request){const actor=await getActor(r.headers.get("cookie")??"");if(!actor)return reply({error:"Silakan masuk"},401);if(!["admin","kepala_madrasah"].includes(actor.role))return reply({error:"Akses ditolak"},403);
const u=new URL(r.url),proto=r.headers.get("x-forwarded-proto")??u.protocol.slice(0,-1),host=r.headers.get("host")??u.host;if(r.headers.get("origin")!==proto+"://"+host)return reply({error:"Origin ditolak"},403);
let b:any;try{b=await r.json()}catch{return reply({error:"Data tidak valid"},400)}
if(!b||!["reveal","create","restore"].includes(b.action)||typeof b.id!=="string"||!/^[a-f0-9-]{36}$/i.test(b.id))return reply({error:"Data tidak valid"},400);
const c=await pool.connect();try{await c.query("BEGIN");await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[b.id]);
const row=(await c.query("SELECT u.id,a.kode_hash,a.kode_encrypted"+base+" AND u.id=$2",[scopedJenjang(actor),b.id])).rows[0];if(!row){await c.query("ROLLBACK");return reply({error:"Peserta tidak tersedia"},404)}
let kode:string;if(b.action==="reveal"){if(!row.kode_encrypted){await c.query("ROLLBACK");return reply({error:"Kode belum tersimpan"},409)}kode=openCode(row.kode_encrypted,b.id,row.kode_hash)}
else if(b.action==="restore"){if(typeof b.kode!=="string"||!/^[a-f0-9]{32}$/.test(b.kode)||codeHash(b.kode)!==row.kode_hash){await c.query("ROLLBACK");return reply({error:"Kode tidak cocok dengan kode aktif"},409)}kode=b.kode;const q=await c.query("UPDATE ujian_akses_hasil SET kode_encrypted=$1 WHERE peserta_id=$2 AND kode_hash=$3",[sealCode(kode,b.id),b.id,row.kode_hash]);if(!q.rowCount)throw Error("Kode berubah")}
else{if(row.kode_hash){await c.query("ROLLBACK");return reply({error:"Kode sudah ada; tidak diganti"},409)}kode=randomBytes(16).toString("hex");await c.query("INSERT INTO ujian_akses_hasil(peserta_id,kode_hash,kode_encrypted) VALUES($1,$2,$3)",[b.id,codeHash(kode),sealCode(kode,b.id)])}
await c.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,'ujian-publikasi',$3,'{}')",[actor.id,"kode-"+b.action,b.id]);await c.query("COMMIT");return reply({kode})
}catch{await c.query("ROLLBACK");return reply({error:"Kode gagal diproses"},500)}finally{c.release()}}
