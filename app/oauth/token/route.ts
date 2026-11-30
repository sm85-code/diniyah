import {randomBytes} from "node:crypto";
import type {NextRequest} from "next/server";
import {pool} from "@/lib/db";
import {noCache,nowSec,oauthError} from "@/lib/diniyah-oauth";
import {OAUTH_RESOURCE,oauthHash,oauthPkceMatches,oauthResourceAllowed,oauthClientIdAllowed,oauthScopes} from "@/lib/diniyah-oauth-rules";
export const runtime="nodejs";export const dynamic="force-dynamic";
const fresh=(prefix:string)=>prefix+randomBytes(40).toString("base64url");
const issue=(access:string,refresh:string,scope:string)=>Response.json({access_token:access,refresh_token:refresh,token_type:"Bearer",expires_in:3600,scope},{headers:noCache});
export async function POST(req:NextRequest){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded")return oauthError("invalid_request",415);
 const raw=await req.text();if(raw.length>8192)return oauthError("invalid_request",413);
 const form=new URLSearchParams(raw),grant=form.get("grant_type"),clientId=form.get("client_id");
 if(!oauthClientIdAllowed(clientId)||!oauthResourceAllowed(form.get("resource")||undefined))return oauthError("invalid_client",401);
 const now=nowSec();
 if(grant==="authorization_code"){
  const code=form.get("code"),redirect=form.get("redirect_uri"),verifier=form.get("code_verifier");
  if(!code||!redirect||!verifier)return oauthError("invalid_request");
  const q=await pool.query<{code_challenge:string;scope:string;resource:string;user_id:string}>(
   "DELETE FROM ai_oauth_codes WHERE code_hash=$1 AND client_id=$2 AND redirect_uri=$3 AND expires_at>$4 RETURNING code_challenge,scope,resource,user_id",
   [oauthHash(code),clientId,redirect,now]
  );
  if(!q.rowCount)return oauthError("invalid_grant");
  const old=q.rows[0];
  if(old.resource!==OAUTH_RESOURCE||!oauthPkceMatches(verifier,old.code_challenge))return oauthError("invalid_grant");
  const user=await pool.query("SELECT id FROM users WHERE id=$1 AND username='admin' AND role='admin' AND active=true",[old.user_id]);
  if(!user.rowCount)return oauthError("invalid_grant");
  const access=fresh("diniyah_a_"),refresh=fresh("diniyah_r_");
  await pool.query("INSERT INTO ai_oauth_tokens(refresh_hash,access_hash,client_id,user_id,scope,resource,access_expires_at,refresh_expires_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
   [oauthHash(refresh),oauthHash(access),clientId,old.user_id,old.scope,old.resource,now+3600,now+2592000,now]);
  return issue(access,refresh,old.scope);
 }
 if(grant==="refresh_token"){
  const oldToken=form.get("refresh_token");
  if(!oldToken||!/^diniyah_r_[A-Za-z0-9_-]{48,120}$/.test(oldToken))return oauthError("invalid_grant");
  const old=await pool.query<{scope:string;resource:string;user_id:string}>(
    "SELECT t.scope,t.resource,t.user_id FROM ai_oauth_tokens t JOIN users u ON u.id=t.user_id WHERE t.refresh_hash=$1 AND t.client_id=$2 AND t.refresh_expires_at>$3 AND u.username='admin' AND u.role='admin' AND u.active=true",
    [oauthHash(oldToken),clientId,now]
  );
  if(!old.rowCount||old.rows[0].resource!==OAUTH_RESOURCE)return oauthError("invalid_grant");
  const requested=form.get("scope");
  if(requested){const parsed=oauthScopes(requested);if(!parsed||parsed.split(" ").some(s=>!old.rows[0].scope.split(" ").includes(s)))return oauthError("invalid_scope")}
  const access=fresh("diniyah_a_"),refresh=fresh("diniyah_r_");
  const updated=await pool.query("UPDATE ai_oauth_tokens SET refresh_hash=$1,access_hash=$2,access_expires_at=$3,refresh_expires_at=$4 WHERE refresh_hash=$5 AND client_id=$6 AND refresh_expires_at>$7 RETURNING scope",
    [oauthHash(refresh),oauthHash(access),now+3600,now+2592000,oauthHash(oldToken),clientId,now]);
  if(!updated.rowCount)return oauthError("invalid_grant");
  return issue(access,refresh,old.rows[0].scope);
 }
 return oauthError("unsupported_grant_type");
}
