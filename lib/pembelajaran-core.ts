export const PRESENCE_STATUSES=["Hadir","Sakit","Izin","Alpa"] as const;
export const PROGRESS_AREAS=["Hafalan","Bacaan","Adab","Keterampilan","Lainnya"] as const;
export const PROGRESS_STATES=["Belum Mulai","Proses","Tercapai","Perlu Bimbingan"] as const;
export const GUIDANCE_TYPES=["Pembinaan","Prestasi","Pelanggaran"] as const;
export const GUIDANCE_STATES=["Proses","Ditindaklanjuti","Selesai"] as const;
export type LearningRole="admin"|"kepala_madrasah"|"operator"|"asatidz"|"bendahara"|"wali";
export const isLearningStaff=(role:string)=>["admin","kepala_madrasah","operator","asatidz"].includes(role);
export const isLearningManager=(role:string)=>["admin","kepala_madrasah"].includes(role);
export const isLearningEditor=(role:string)=>["admin","kepala_madrasah","operator"].includes(role);
export function isoDate(value:unknown):string|null{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+"T00:00:00.000Z");
 return Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value?null:value;
}
export function isoDay(date:string):number{
 const day=new Date(date+"T00:00:00Z").getUTCDay();
 return day===0?7:day;
}
export function within(date:string,begin:string|null,end:string|null):boolean{
 return (!begin||date>=begin)&&(!end||date<=end);
}
export function countAttendance(items:readonly {status:string|null|undefined}[]){
 const result={Hadir:0,Sakit:0,Izin:0,Alpa:0,belum:0,total:items.length};
 for(const item of items){
  if(item.status==="Hadir")result.Hadir++;
  else if(item.status==="Sakit")result.Sakit++;
  else if(item.status==="Izin")result.Izin++;
  else if(item.status==="Alpa")result.Alpa++;
  else result.belum++;
 }
 return result;
}
