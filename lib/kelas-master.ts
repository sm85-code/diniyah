export type KelasRecord={jenjang_id?:unknown;nama?:unknown;kode?:unknown;urutan?:unknown;tingkat?:unknown;kapasitas?:unknown;aktif?:unknown;wali_kelas_id?:unknown};
export type KelasRelations={riwayat:number;jadwal:number;kurikulum:number;penugasan:number;ujian:number};
export function normalizeKelasCode(value:unknown):string|null{
 if(value===null||value===undefined||value==="")return null;
 if(typeof value!=="string")throw Error("Kode kelas harus berupa teks.");
 const code=value.trim().toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9_-]{0,29}$/.test(code))throw Error("Kode kelas hanya boleh huruf, angka, garis bawah atau tanda hubung (maksimal 30 karakter).");
 return code;
}
export function validateKelasChange(next:KelasRecord,existing:KelasRecord|null,refs:KelasRelations):void{
 if(next.jenjang_id!=="ula"&&next.jenjang_id!=="wustho")throw Error("Jenjang hanya Ula atau Wustho.");
 if(typeof next.nama!=="string"||!next.nama.trim()||next.nama.length>60)throw Error("Nama kelas wajib diisi maksimal 60 karakter.");
 if(!Number.isInteger(Number(next.urutan))||Number(next.urutan)<1||Number(next.urutan)>1000)throw Error("Urutan kelas harus 1–1000.");
 if(next.tingkat!==null&&next.tingkat!==undefined&&(!Number.isInteger(Number(next.tingkat))||Number(next.tingkat)<1||Number(next.tingkat)>100))throw Error("Tingkat kelas harus 1–100.");
 if(next.kapasitas!==null&&next.kapasitas!==undefined&&(!Number.isInteger(Number(next.kapasitas))||Number(next.kapasitas)<1||Number(next.kapasitas)>10000))throw Error("Kapasitas kelas harus 1–10000.");
 if(typeof next.aktif!=="boolean")throw Error("Status kelas tidak valid.");
 const linked=Object.values(refs).some(n=>Number(n)>0);
 if(existing){
  if(existing.kode&&String(existing.kode)!==String(next.kode??""))throw Error("Kode kelas yang sudah ditetapkan tidak boleh diubah.");
  if(linked&&existing.jenjang_id!==next.jenjang_id)throw Error("Jenjang kelas dengan riwayat atau relasi tidak dapat diubah.");
  if(linked&&next.aktif===false)throw Error("Kelas masih memiliki relasi pendidikan sehingga tidak dapat dinonaktifkan.");
 }
}
