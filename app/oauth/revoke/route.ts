import type {NextRequest} from "next/server";
import {pool} from "@/lib/db";
import {oauthHash} from "@/lib/diniyah-oauth-rules";
import {noCache} from "@/lib/diniyah-oauth";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded")return new Response(null,{status:415});
 const raw=await req.text();if(raw.length>4096)return new Response(null,{status:413});
 const form=new URLSearchParams(raw),token=form.get("token")||"";
 if(token.length>=32&&token.length<=256)await pool.query("DELETE FROM ai_oauth_tokens WHERE refresh_hash=$1 OR access_hash=$1",[oauthHash(token)]);
 return new Response(null,{status:200,headers:noCache});
}
