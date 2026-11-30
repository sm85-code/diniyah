import {randomBytes} from "node:crypto";
import type {NextRequest} from "next/server";
import {pool} from "@/lib/db";
import {oauthClientValid,oauthOwner,oauthError,noCache,nowSec} from "@/lib/diniyah-oauth";
import {oauthPkceChallenge,oauthScopes,oauthResourceAllowed,OAUTH_ORIGIN,OAUTH_RESOURCE,oauthHash} from "@/lib/diniyah-oauth-rules";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 if(req.headers.get("origin")!==OAUTH_ORIGIN||req.headers.get("sec-fetch-site")==="cross-site")return oauthError("access_denied",403);
 if(req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded")return oauthError("invalid_request",415);
 const actor=await oauthOwner(req.headers.get("cookie")??"");if(!actor)return oauthError("access_denied",403);
 const raw=await req.text();if(raw.length>8192)return oauthError("invalid_request",413);
 const form=new URLSearchParams(raw);
 const clientId=form.get("client_id"),uri=form.get("redirect_uri"),challenge=form.get("code_challenge");
 const scope=oauthScopes(form.get("scope")),resource=form.get("resource")||OAUTH_RESOURCE;
 if(!await oauthClientValid(clientId,uri)||!oauthPkceChallenge(challenge)||scope===null||!oauthResourceAllowed(resource))return oauthError("invalid_request");
 const code="diniyah_c_"+randomBytes(40).toString("base64url");
 await pool.query("INSERT INTO ai_oauth_codes(code_hash,client_id,redirect_uri,code_challenge,scope,resource,user_id,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[oauthHash(code),clientId,uri,challenge,scope,resource,actor.id,nowSec()+300]);
 const cb=new URL(uri!);cb.searchParams.set("code",code);const state=form.get("state");if(state)cb.searchParams.set("state",state);
 return new Response(null,{status:303,headers:{"Location":cb.toString(),...noCache}});
}
