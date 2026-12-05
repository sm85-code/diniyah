import {pool} from "@/lib/db";
import {createHash} from "node:crypto";
import {isIP} from "node:net";
import {validCode,publicRows,publicSummaryRows} from "@/lib/publikasi-core";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
export async function GET(){
 try{
 const result=await pool.query("SELECT p.snapshot FROM ujian_publikasi p WHERE p.status='Dipublikasikan'");
 const items=result.rows.flatMap(x=>publicSummaryRows(x.snapshot));
 return reply({items});
 }catch{return reply({error:"Layanan sementara tidak tersedia"},503)}
}
export async function POST(r:Request){
 try{
 const body=await r.text();if(body.length>256)return reply({error:"Permintaan tidak valid"},400);
 let code:unknown;try{code=JSON.parse(body).kode}catch{return reply({error:"Permintaan tidak valid"},400)}
 if(!validCode(code))return reply({error:"Kode tidak valid atau hasil belum tersedia"},404);
 // Caddy currently overwrites X-Forwarded-For with its direct peer IP.
 // If Cloudflare is enabled later, configure Caddy to validate trusted proxies
 // and overwrite X-Forwarded-For with exactly one verified client IP.
 // Never trust a raw CF-Connecting-IP supplied to an exposed origin.
 const forwarded=(r.headers.get("x-forwarded-for")??"").trim();
 const visitor=(isIP(forwarded)?forwarded:"unknown").toLowerCase();
 const minute=Math.floor(Date.now()/60000);
 const bucket="ip:"+createHash("sha256").update(visitor).digest("hex")+":"+minute;
 const increment=(key:string)=>pool.query("INSERT INTO ujian_akses_limit(bucket,hits,expires_at) VALUES($1,1,now()+interval '2 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=ujian_akses_limit.hits+1 RETURNING hits",[key]);
 const global=await increment("global:"+minute);
 if(Number(global.rows[0].hits)>3000)return reply({error:"Terlalu banyak permintaan, coba lagi nanti"},429);
 const local=await increment(bucket);
 if(Number(local.rows[0].hits)>10)return reply({error:"Terlalu banyak permintaan, coba lagi nanti"},429);
 await pool.query("DELETE FROM ujian_akses_limit WHERE expires_at<now()");
 const hash=createHash("sha256").update(code).digest("hex");
 const result=await pool.query("SELECT a.peserta_id,p.snapshot FROM ujian_akses_hasil a JOIN ujian_peserta u ON u.id=a.peserta_id JOIN ujian_jadwal j ON j.periode_id=u.periode_id AND j.kelas_id=u.kelas_id JOIN ujian_publikasi p ON p.jadwal_id=j.id WHERE a.kode_hash=$1 AND u.status='Terdaftar' AND p.status='Dipublikasikan'",[hash]);
 const rows=result.rows.flatMap(x=>publicRows(x.snapshot,x.peserta_id));
 return rows.length?reply({items:rows}):reply({error:"Kode tidak valid atau hasil belum tersedia"},404);
 }catch{return reply({error:"Layanan sementara tidak tersedia"},503)}
}
