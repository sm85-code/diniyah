import "server-only";
import {getActor} from "@/lib/school-auth";
import {pool} from "@/lib/db";
import type {NextRequest} from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function owner(req:NextRequest){
 const user=await getActor(req.headers.get("cookie")??"");
 return user?.role==="admin"?user:null;
}
function deny(){return Response.json({error:"Hanya administrator yang dapat mengelola persetujuan AI Diniyah Agent"},{status:403,headers:{"Cache-Control":"no-store"}})}
export async function GET(req:NextRequest){
 if(!await owner(req))return deny();
 const now=Math.floor(Date.now()/1000);
 const rows=await pool.query("SELECT id,tool,arguments,state,expires_at,created_at,decided_at FROM ai_agent_approvals WHERE created_at>$1 ORDER BY created_at DESC LIMIT 100",[now-86400*7]);
 return Response.json({items:rows.rows},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:NextRequest){
 const actor=await owner(req);
 if(!actor)return deny();
 const origin=req.headers.get("origin");
 const expected=process.env.APP_ORIGIN||"https://diniyah.banihusen.web.id";
 if(origin!==expected)return Response.json({error:"Origin tidak diizinkan"},{status:403});
 const text=await req.text();
 if(text.length>4096)return Response.json({error:"Permintaan terlalu besar"},{status:413});
 let data:unknown;
 try{data=JSON.parse(text)}catch{return Response.json({error:"JSON tidak valid"},{status:400})}
 if(!data||typeof data!=="object"||Array.isArray(data))return Response.json({error:"Data tidak valid"},{status:400});
 const {id,approve}=data as {id:unknown;approve:unknown};
 if(typeof id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)||typeof approve!=="boolean")return Response.json({error:"ID atau keputusan tidak valid"},{status:400});
 const now=Math.floor(Date.now()/1000);
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const rs=await client.query("UPDATE ai_agent_approvals SET state=$2,decided_at=$3,decided_by=$4 WHERE id=$1 AND state='pending' AND expires_at>$3 RETURNING id,tool,state",[id,approve?"approved":"rejected",now,actor.id]);
  if(!rs.rowCount){await client.query("ROLLBACK");return Response.json({error:"Permintaan sudah diputuskan atau kedaluwarsa"},{status:409})}
  await client.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,$3,$4,$5::jsonb)",[actor.id,approve?"setujui":"tolak","ai-agent-approval",id,JSON.stringify({tool:rs.rows[0].tool})]);
  await client.query("COMMIT");
  return Response.json({ok:true,decision:rs.rows[0].state},{headers:{"Cache-Control":"no-store"}});
 }catch{
  await client.query("ROLLBACK");
  return Response.json({error:"Persetujuan gagal disimpan"},{status:500});
 }finally{client.release()}
}
