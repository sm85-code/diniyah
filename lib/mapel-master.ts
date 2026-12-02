export function validateMapelChange(next:Record<string,unknown>,old:Record<string,unknown>|null,refs:number){
 if(!["ula","wustho"].includes(String(next.jenjang_id)))throw Error("Jenjang tidak valid.");
 if(typeof next.kode!=="string"||!next.kode.trim()||next.kode.length>24)throw Error("Kode mapel wajib diisi.");
 if(typeof next.nama!=="string"||!next.nama.trim())throw Error("Nama mapel wajib diisi.");
 if(!Number.isInteger(Number(next.urutan))||Number(next.urutan)<1||Number(next.urutan)>10000)throw Error("Urutan harus bilangan bulat 1–10000.");
 if(next.aktif!==true&&next.aktif!==false)throw Error("Status aktif tidak valid.");
 if(old&&refs>0&&(old.jenjang_id!==next.jenjang_id||old.kode!==next.kode))throw Error("Identitas mapel yang memiliki relasi tidak dapat diubah.");
 if(old&&refs>0&&next.aktif===false&&old.aktif!==false)throw Error("Mapel masih memiliki relasi akademik.");
}
