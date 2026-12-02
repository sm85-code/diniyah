export const CORE_JENJANG=["ula","wustho"] as const;
export type JenjangUpdate={id:string;urutan:number;aktif:boolean};
export type JenjangRelations={kelas:number;mata_pelajaran:number;kurikulum:number;kepala:number;ujian:number};
export function validateJenjangChange(next:JenjangUpdate,related:JenjangRelations,otherActive:number):void{
 if(!CORE_JENJANG.includes(next.id as typeof CORE_JENJANG[number]))throw Error("Hanya kode jenjang Ula atau Wustho yang boleh diubah.");
 if(!Number.isInteger(next.urutan)||next.urutan<1||next.urutan>100)throw Error("Urutan jenjang harus bilangan 1 sampai 100.");
 if(typeof next.aktif!=="boolean")throw Error("Status jenjang harus benar atau salah.");
 if(!next.aktif){
  if(!Number.isInteger(otherActive)||otherActive<1)throw Error("Setidaknya satu jenjang harus aktif.");
  const used=Object.entries(related).filter(([,value])=>Number(value)>0).map(([key])=>key);
  if(used.length)throw Error("Jenjang masih memiliki relasi ("+used.join(", ")+"). Tidak dapat dinonaktifkan.");
 }
}
