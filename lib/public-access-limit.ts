import {pool} from "./db";
import {createHash} from "node:crypto";
import {isIP} from "node:net";
// Caddy overwrites XFF with one verified IP. Never trust raw CF headers.
export async function allowPublicAccess(r:Request,kind:"code"|"summary"){
 const forwarded=(r.headers.get("x-forwarded-for")??"").trim();
 const visitor=(isIP(forwarded)?forwarded:"unknown").toLowerCase();
 const minute=Math.floor(Date.now()/60000);
 const bucket=(kind==="code"?"ip:":"summary:")+createHash("sha256").update(visitor).digest("hex")+":"+minute;
 const increment=(key:string)=>pool.query("INSERT INTO ujian_akses_limit(bucket,hits,expires_at) VALUES($1,1,now()+interval '2 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=ujian_akses_limit.hits+1 RETURNING hits",[key]);
 await pool.query("DELETE FROM ujian_akses_limit WHERE expires_at<now()");
 if(kind==="code"&&Number((await increment("global:"+minute)).rows[0].hits)>3000)return false;
 return Number((await increment(bucket)).rows[0].hits)<=(kind==="code"?30:60);
}
