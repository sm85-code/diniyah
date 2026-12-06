export const SCHOOL_ROLES=["admin","kepala_madrasah","operator","bendahara","asatidz","wali"] as const;
export type SchoolRole=typeof SCHOOL_ROLES[number];
export const EXTRA_ROLES=["operator","bendahara","kepala_madrasah"] as const;
export function isSchoolRole(v:unknown):v is SchoolRole{return typeof v==="string"&&(SCHOOL_ROLES as readonly string[]).includes(v)}
export function effectiveRole(base:unknown,active:unknown,grants:readonly string[],head:string|null):SchoolRole|null{
 if(!isSchoolRole(base))return null;
 const valid=(r:SchoolRole)=>r!=="kepala_madrasah"||head==="ula"||head==="wustho";
 if(isSchoolRole(active)&&valid(active)&&(active===base||(base==="asatidz"&&(EXTRA_ROLES as readonly string[]).includes(active)&&grants.includes(active))))return active;
 return valid(base)?base:null;
}
