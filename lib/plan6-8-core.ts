export const FINANCE_ROLES=["admin","kepala_madrasah","bendahara"] as const;
export const SCHOOL_ADMIN_ROLES=["admin","kepala_madrasah","operator"] as const;
export const FINANCE_ACCOUNT_TYPES=["Kas","Bank","Pendapatan","Beban","Kewajiban"] as const;
export const LETTER_TYPES=["Keterangan Aktif","Keterangan Lulus","Undangan","Tugas","Lainnya"] as const;
export const ADMISSION_STATES=["Diajukan","Diverifikasi","Diterima","Ditolak"] as const;
export const ROLES_CAN_FINANCE_WRITE=["admin","bendahara"] as const;
export const ROLE_CAN_ADMIN_WRITE=["admin","kepala_madrasah","operator"] as const;
export function isFinanceReader(role:string):boolean{return (FINANCE_ROLES as readonly string[]).includes(role)}
export function isFinanceWriter(role:string):boolean{return (ROLES_CAN_FINANCE_WRITE as readonly string[]).includes(role)}
export function isSchoolAdministrator(role:string):boolean{return (SCHOOL_ADMIN_ROLES as readonly string[]).includes(role)}
export function validISODate(x:unknown):x is string{
 if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;
 const d=new Date(x+"T00:00:00.000Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===x;
}
export function rupiah(x:number):string{return "Rp"+Math.round(x).toLocaleString("id-ID")}
export function positiveRupiah(raw:unknown):number|null{
 if(raw==null||raw===""||typeof raw==="boolean"||typeof raw==="object")return null;
 const n=Number(raw);return Number.isSafeInteger(n)&&n>0&&n<=1_000_000_000_000?n:null;
}
export function nonnegativeRupiah(raw:unknown):number|null{
 if(raw==null||raw===""||typeof raw==="boolean"||typeof raw==="object")return null;
 const n=Number(raw);return Number.isSafeInteger(n)&&n>=0&&n<=1_000_000_000_000?n:null;
}
export function attendanceRate(hadir:number,total:number):number{return total>0?Math.round(10000*hadir/total)/100:0}
