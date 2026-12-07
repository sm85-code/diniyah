/** Pure access guard shared by server endpoints; missing assignments always fail closed. */
export function parseHeadJenjang(value:unknown):"ula"|"wustho"|null {return value==="ula"||value==="wustho"?value:null;}
export function headRoleLabel(role:string,jenjangId:unknown):string {return role==="kepala_madrasah"?(jenjangId==="ula"?"Kepala Madrasah Ula":jenjangId==="wustho"?"Kepala Madrasah Wustho":"Kepala Madrasah (belum ditetapkan)"):"";}

export function headScope(role:string,assigned:string|null|undefined):"ula"|"wustho"|null {
 if(role!=="kepala_madrasah")return null;
 if(assigned!=="ula"&&assigned!=="wustho")throw new Error("JENJANG_FORBIDDEN");
 return assigned;
}
export function canAccessJenjang(role:string,assigned:string|null|undefined,target:string):boolean {
 return role!=="kepala_madrasah" || (!!assigned && assigned===target);
}

/** A principal account is usable only with an active recognized level. */
export function validHeadAssignment(role:string,assigned:string|null|undefined):boolean {
 return role!=="kepala_madrasah" || assigned==="ula" || assigned==="wustho";
}

/** Limit explicit level choices in every scoped editor; fail closed without assignment. */
export function scopedLevelOptions<T extends {value:string}>(field:string,options:T[],role?:string,assigned?:string|null):T[]{
 return field==="jenjang_id"&&role==="kepala_madrasah"?options.filter(o=>o.value===parseHeadJenjang(assigned)):options;
}
export function scopedLevelValue(field:string,value:string,role?:string,assigned?:string|null):string{
 return field==="jenjang_id"&&role==="kepala_madrasah"?parseHeadJenjang(assigned)??"":value;
}
