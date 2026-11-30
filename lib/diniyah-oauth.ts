import "server-only";
import {randomBytes} from "node:crypto";
import {pool} from "@/lib/db";
import {getActor,type Actor} from "@/lib/school-auth";
import {OAUTH_ORIGIN,OAUTH_RESOURCE,oauthHash,oauthRedirectAllowed,oauthClientIdAllowed} from "@/lib/diniyah-oauth-rules";
export const nowSec=()=>Math.floor(Date.now()/1000);
export const secret=(prefix:string)=>prefix+randomBytes(40).toString("base64url");
export const noCache={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
export const oauthError=(code:string,status=400)=>Response.json({error:code},{status,headers:noCache});
export async function oauthOwner(cookieHeader:string):Promise<Actor|null>{
 const actor=await getActor(cookieHeader);
 if(!actor||actor.role!=="admin"||actor.username!=="admin"||actor.id==="ai-agent-service")return null;
 const row=await pool.query<{rotated_by:string}>("SELECT rotated_by FROM ai_agent_connection WHERE id='owner'");
 if(row.rowCount&&row.rows[0].rotated_by!==actor.id)return null;
 return actor;
}
export async function oauthClientValid(clientId:unknown,redirectUri:unknown):Promise<boolean>{
 if(!oauthClientIdAllowed(clientId)||!oauthRedirectAllowed(redirectUri))return false;
 const q=await pool.query<{redirect_uris:string[]}>("SELECT redirect_uris FROM ai_oauth_clients WHERE id=$1",[clientId]);
 return !!q.rowCount&&Array.isArray(q.rows[0].redirect_uris)&&q.rows[0].redirect_uris.includes(redirectUri);
}
export async function oauthBearerValid(token:string,requiredScope:string):Promise<boolean>{
 if(!/^diniyah_a_[A-Za-z0-9_-]{48,120}$/.test(token))return false;
 const q=await pool.query<{scope:string;resource:string}>(
  "SELECT t.scope,t.resource FROM ai_oauth_tokens t JOIN users u ON u.id=t.user_id WHERE t.access_hash=$1 AND t.access_expires_at>$2 AND u.username='admin' AND u.role='admin' AND u.active=true LIMIT 1",
  [oauthHash(token),nowSec()]
 );
 return !!q.rowCount&&q.rows[0].resource===OAUTH_RESOURCE&&q.rows[0].scope.split(" ").includes(requiredScope);
}
export const oauthChallenge=(scope:string)=>'Bearer resource_metadata="'+OAUTH_ORIGIN+'/.well-known/oauth-protected-resource", scope="'+scope+'"';
