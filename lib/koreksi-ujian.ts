export const correctionFields=["pg_benar","pg_salah","pg_kosong","esai"] as const;
export type CorrectionField=typeof correctionFields[number];
export function validCorrection(x:any):boolean{
 return !!x&&correctionFields.every(k=>x[k]===null||(typeof x[k]==="number"&&Number.isFinite(x[k])&&x[k]>=0&&(k==="esai"?x[k]<=100:Number.isInteger(x[k])&&x[k]<=10000)))&&typeof x.catatan==="string"&&x.catatan.length<=400;
}
export function correctionValue(raw:string):number|null{return raw.trim()===""?null:Number(raw)}
