import "server-only";
import {createHash,randomBytes} from "node:crypto";
import type {NextRequest} from "next/server";
import {getActor} from "@/lib/school-auth";
import {pool} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"}});
async function owner(request:NextRequest){
  const actor=await getActor(request.headers.get("cookie")??"");
  return actor?.role==="admin" && actor.id!=="ai-agent-service"?actor:null;
}
export async function GET(request:NextRequest){
  if(!await owner(request))return reply({error:"Administrator diperlukan"},403);
  const result=await pool.query("SELECT rotated_at FROM ai_agent_connection WHERE id='owner'");
  return reply({configured:Boolean(result.rowCount)||Boolean(process.env.DINIYAH_MCP_TOKEN_SHA256),owner_key_generated:Boolean(result.rowCount),rotated_at:result.rows[0]?.rotated_at??null});
}
export async function POST(request:NextRequest){
  const actor=await owner(request);
  if(!actor)return reply({error:"Administrator diperlukan"},403);
  const expected=process.env.APP_ORIGIN||"https://diniyah.banihusen.web.id";
  if(request.headers.get("origin")!==expected||request.headers.get("sec-fetch-site")!=="same-origin")return reply({error:"Origin tidak diizinkan"},403);
  const key=randomBytes(40).toString("base64url");
  const hash=createHash("sha256").update(key).digest("hex");
  const now=Math.floor(Date.now()/1000);
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("INSERT INTO ai_agent_connection(id,token_sha256,rotated_at,rotated_by) VALUES('owner',$1,$2,$3) ON CONFLICT(id) DO UPDATE SET token_sha256=EXCLUDED.token_sha256,rotated_at=EXCLUDED.rotated_at,rotated_by=EXCLUDED.rotated_by",[hash,now,actor.id]);
    await client.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,'rotasi_kunci','ai-agent-connection','owner',$2::jsonb)",[actor.id,JSON.stringify({rotated_at:now})]);
    await client.query("COMMIT");
  }catch{
    await client.query("ROLLBACK");
    return reply({error:"Gagal membuat kunci koneksi"},500);
  }finally{client.release()}
  // The plaintext is only returned once to this authenticated HTTPS response; never logged or persisted.
  return reply({token:key,rotated_at:now,note:"Salin kunci sekarang. Kunci lama langsung tidak berlaku dan nilai ini tidak dapat dilihat ulang."});
}
