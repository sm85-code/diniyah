import "server-only";
import {createHash} from "node:crypto";
import {AsyncLocalStorage} from "node:async_hooks";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {pool} from "./db";

export const SCHOOL_ROLES = ["admin","kepala_madrasah","operator","bendahara","asatidz","wali"] as const;
export type SchoolRole = typeof SCHOOL_ROLES[number];
export type Actor = {id:string;username:string;displayName:string;role:SchoolRole};

const aiAgentContext=new AsyncLocalStorage<Actor>();
/** Internal MCP-only identity: never exchanged for a browser session or user token. */
export function runWithAiAgent<T>(actor:Actor,handler:()=>Promise<T>):Promise<T>{
 if(actor.id!=="ai-agent-service"||actor.role!=="admin")throw new Error("Identitas layanan tidak valid");
 return aiAgentContext.run(actor,handler);
}

function tokenFromCookie(raw:string):string|null {
  for (const part of raw.split(";")) {
    const idx=part.indexOf("=");
    if(idx<0) continue;
    if(part.slice(0,idx).trim()==="diniyah_session") {
      try {return decodeURIComponent(part.slice(idx+1).trim());}catch{return null;}
    }
  }
  return null;
}
export async function getActor(cookieHeader:string):Promise<Actor|null> {
  const internal=aiAgentContext.getStore();
  if(internal) return internal;
  const token=tokenFromCookie(cookieHeader);
  if(!token || token.length>256) return null;
  const hash=createHash("sha256").update(token).digest("hex");
  const result=await pool.query<{id:string;username:string;display_name:string;role:string}>(
    "SELECT u.id,u.username,u.display_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2 AND u.active=true",
    [hash,Math.floor(Date.now()/1000)]
  );
  const row=result.rows[0];
  if(!row || !SCHOOL_ROLES.includes(row.role as SchoolRole)) return null;
  return {id:row.id,username:row.username,displayName:row.display_name,role:row.role as SchoolRole};
}
export async function requireSchoolAccess(roles:SchoolRole[]=[...SCHOOL_ROLES]):Promise<Actor> {
  const h=(await cookies()).toString();
  const actor=await getActor(h);
  if(!actor) redirect("/masuk");
  if(!roles.includes(actor.role)) redirect("/");
  return actor;
}
export function canReadMaster(role:SchoolRole):boolean {
  return ["admin","kepala_madrasah","operator","bendahara","asatidz"].includes(role);
}
export function canWriteMaster(role:SchoolRole):boolean {
  return ["admin","kepala_madrasah","operator"].includes(role);
}
export function canManageSettings(role:SchoolRole):boolean {
  return ["admin","kepala_madrasah"].includes(role);
}
