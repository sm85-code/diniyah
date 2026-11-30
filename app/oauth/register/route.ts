import {randomBytes} from "node:crypto";
import type {NextRequest} from "next/server";
import {pool} from "@/lib/db";
import {oauthRedirectAllowed} from "@/lib/diniyah-oauth-rules";
import {noCache,nowSec,oauthError} from "@/lib/diniyah-oauth";
export const runtime="nodejs";export const dynamic="force-dynamic";
let windowAt=Date.now(),counter=0;
export async function POST(req:NextRequest){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return oauthError("invalid_request",415);
 const time=Date.now();if(time-windowAt>3600000){windowAt=time;counter=0}
 if(++counter>20)return oauthError("rate_limited",429);
 const text=await req.text();if(text.length>8192)return oauthError("invalid_request",413);
 let body:Record<string,unknown>;
 try{const parsed=JSON.parse(text);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return oauthError("invalid_client_metadata");body=parsed;}catch{return oauthError("invalid_client_metadata")}
 const urls=body.redirect_uris;
 if(!Array.isArray(urls)||urls.length<1||urls.length>5||urls.some(uri=>!oauthRedirectAllowed(uri))||new Set(urls).size!==urls.length)return oauthError("invalid_redirect_uri");
 if(body.token_endpoint_auth_method!==undefined&&body.token_endpoint_auth_method!=="none")return oauthError("invalid_client_metadata");
 if(body.grant_types!==undefined&&(!Array.isArray(body.grant_types)||body.grant_types.some((g:unknown)=>!["authorization_code","refresh_token"].includes(String(g)))))return oauthError("invalid_client_metadata");
 if(body.response_types!==undefined&&(!Array.isArray(body.response_types)||body.response_types.some((g:unknown)=>g!=="code")))return oauthError("invalid_client_metadata");
 const count=await pool.query<{count:string}>("SELECT COUNT(*)::text AS count FROM ai_oauth_clients");
 if(Number(count.rows[0].count)>=100)return oauthError("registration_unavailable",429);
 const clientId="dcr_"+randomBytes(24).toString("base64url");
 const clientName=typeof body.client_name==="string"?body.client_name.slice(0,80):"ChatGPT Diniyah";
 await pool.query("INSERT INTO ai_oauth_clients(id,redirect_uris,client_name,created_at) VALUES($1,$2::jsonb,$3,$4)",[clientId,JSON.stringify(urls),clientName,nowSec()]);
 return Response.json({client_id:clientId,client_id_issued_at:nowSec(),client_name:clientName,redirect_uris:urls,grant_types:["authorization_code","refresh_token"],response_types:["code"],token_endpoint_auth_method:"none"},{status:201,headers:noCache});
}
