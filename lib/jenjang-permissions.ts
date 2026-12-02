/** Pure access guard shared by server endpoints; missing assignments always fail closed. */
export function headScope(role:string,assigned:string|null|undefined):"ula"|"wustho"|null {
 if(role!=="kepala_madrasah")return null;
 if(assigned!=="ula"&&assigned!=="wustho")throw new Error("JENJANG_FORBIDDEN");
 return assigned;
}
export function canAccessJenjang(role:string,assigned:string|null|undefined,target:string):boolean {
 return role!=="kepala_madrasah" || (!!assigned && assigned===target);
}
