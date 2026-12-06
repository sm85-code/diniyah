import {pool} from "@/lib/db";
import {registrationSameOrigin} from "@/lib/registration-origin";
import {getActor} from "@/lib/school-auth";
import {effectiveRole} from "@/lib/rbac";
import {createHash} from "node:crypto";
export const dynamic="force-dynamic";
const J=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"no-store"}});
async function context(r:Request){
 const a=await getActor(r.headers.get("cookie")??"");if(!a)return null;
 const cookie=(r.headers.get("cookie")??"").split(";").map(x=>x.trim()).find(x=>x.startsWith("diniyah_session="));if(!cookie)return null;
 let token:string;try{token=decodeURIComponent(cookie.slice(16))}catch{return null}
 const hash=createHash("sha256").update(token).digest("hex");
 const q=await pool.query("SELECT u.role AS base,k.jenjang_id,ARRAY(SELECT role FROM user_role_grants WHERE user_id=u.id) AS grants FROM users u JOIN sessions s ON s.user_id=u.id LEFT JOIN kepala_jenjang k ON k.user_id=u.id AND k.aktif WHERE s.token_hash=$1 AND u.active AND s.expires_at>$2",[hash,Math.floor(Date.now()/1000)]);
 return q.rowCount?{a,hash,row:q.rows[0]}:null;
}
export async function GET(r:Request){const c=await context(r);if(!c)return J({error:"Silakan masuk"},401);const roles=[c.row.base,...c.row.grants].filter(x=>effectiveRole(c.row.base,x,c.row.grants,c.row.jenjang_id)===x);return J({roles,active:c.a.role})}
export async function POST(r:Request){if(!registrationSameOrigin(r))return J({error:"Permintaan ditolak"},403);const c=await context(r);if(!c)return J({error:"Silakan masuk"},401);let b;try{b=await r.json()}catch{return J({error:"Format tidak valid"},400)}if(!b||effectiveRole(c.row.base,b.role,c.row.grants,c.row.jenjang_id)!==b.role)return J({error:"Peran tidak tersedia"},403);await pool.query("UPDATE sessions SET active_role=$1 WHERE token_hash=$2",[b.role,c.hash]);return J({ok:true})}
