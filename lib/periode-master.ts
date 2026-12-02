export type Period={mulai?:unknown;selesai?:unknown;aktif?:unknown;tahun_ajaran_id?:unknown;nomor?:unknown;nama?:unknown};
export function day(value:unknown):string|null{
 if(value===null||value===undefined||value==="")return null;
 if(value instanceof Date)return value.toISOString().slice(0,10);
 return typeof value==="string"?value.slice(0,10):null;
}
export function validateRange(next:Period,previous?:Period|null):void{
 const start=day(next.mulai),end=day(next.selesai);
 if(start&&end&&start>end)throw Error("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
 if(!previous&&(!start||!end))throw Error("Tanggal mulai dan selesai wajib diisi untuk periode baru.");
 if(start!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(start))throw Error("Tanggal mulai tidak valid.");
 if(end!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(end))throw Error("Tanggal selesai tidak valid.");
}
export function validateSemesterWithinYear(semester:Period,year:Period):void{
 validateRange(semester);
 const start=day(semester.mulai)!,end=day(semester.selesai)!;
 const ys=day(year.mulai),ye=day(year.selesai);
 if(ys&&start<ys||ye&&end>ye)throw Error("Tanggal semester harus berada dalam rentang tahun ajaran.");
}
export function preventLinkedIdentityChange(old:Period,next:Period,used:number,fields:(keyof Period)[]):void{
 if(!used)return;
 for(const field of fields)if(String(old[field]??"")!==String(next[field]??""))throw Error("Identitas periode telah digunakan data akademik dan tidak dapat diganti.");
}
export function preventOverlap(start:string,end:string,otherStart:unknown,otherEnd:unknown):boolean{
 const a=day(otherStart),b=day(otherEnd);
 return Boolean(a&&b&&start<=b&&end>=a);
}
