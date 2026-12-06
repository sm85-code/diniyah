import "server-only";
import {headScope,canAccessJenjang,validHeadAssignment} from "./jenjang-permissions";
import {createHash} from "node:crypto";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {pool} from "./db";

import {SCHOOL_ROLES,effectiveRole,type SchoolRole} from "./rbac";
export {SCHOOL_ROLES,type SchoolRole};
export type Actor = {id:string;username:string;displayName:string;role:SchoolRole;jenjangId:string|null};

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
  const token=tokenFromCookie(cookieHeader);
  if(!token || token.length>256) return null;
  const hash=createHash("sha256").update(token).digest("hex");
  const result=await pool.query<{id:string;username:string;display_name:string;role:string;jenjang_id:string|null;active_role:string|null;grants:string[]}>(
    "SELECT u.id,u.username,u.display_name,u.role,k.jenjang_id,s.active_role,ARRAY(SELECT role FROM user_role_grants WHERE user_id=u.id) AS grants FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN kepala_jenjang k ON k.user_id=u.id AND k.aktif WHERE s.token_hash=$1 AND s.expires_at>$2 AND u.active=true",
    [hash,Math.floor(Date.now()/1000)]
  );
  const row=result.rows[0];
  if(!row)return null;
  const role=effectiveRole(row.role,row.active_role,row.grants,row.jenjang_id);
  if(!role)return null;
  return {id:row.id,username:row.username,displayName:row.display_name,role,jenjangId:role==="kepala_madrasah"?row.jenjang_id:null};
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

/** Kepala madrasah must have exactly one active, linked assignment. */
export function requireJenjang(actor:Actor,jenjang:string):void {
 if(!canAccessJenjang(actor.role,headScope(actor.role,actor.jenjangId),jenjang))throw new Error("JENJANG_FORBIDDEN");
}
export function scopedJenjang(actor:Actor):string|null {
 return headScope(actor.role,actor.jenjangId);
}
