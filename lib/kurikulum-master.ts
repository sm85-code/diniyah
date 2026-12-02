export type CurriculumRecord={nama?:unknown;jenjang_id?:unknown;tahun_ajaran_id?:unknown;aktif?:unknown};
export type AllocationRecord={kurikulum_id?:unknown;kelas_id?:unknown;mata_pelajaran_id?:unknown;jam_per_minggu?:unknown;urutan?:unknown;capaian_pembelajaran?:unknown};
export function validateCurriculumChange(next:CurriculumRecord,previous:CurriculumRecord|null,allocated:number):void{
 if(!["ula","wustho"].includes(String(next.jenjang_id)))throw Error("Jenjang kurikulum tidak dikenal.");
 if(typeof next.nama!=="string"||!next.nama.trim()||next.nama.length>120)throw Error("Nama kurikulum wajib diisi, maksimal 120 karakter.");
 if(!next.tahun_ajaran_id||typeof next.tahun_ajaran_id!=="string")throw Error("Tahun ajaran kurikulum harus dipilih.");
 if(typeof next.aktif!=="boolean")throw Error("Status kurikulum tidak valid.");
 if(previous&&allocated>0){
  if(previous.jenjang_id!==next.jenjang_id||previous.tahun_ajaran_id!==next.tahun_ajaran_id)throw Error("Jenjang/tahun ajaran kurikulum dengan alokasi tidak dapat dipindahkan.");
  if(previous.aktif===true&&next.aktif===false)throw Error("Kurikulum masih memiliki alokasi. Nonaktifkan setelah alokasi diarsipkan.");
 }
}
export function validateAllocationChange(next:AllocationRecord,previous:AllocationRecord|null):void{
 if(!Number.isInteger(Number(next.jam_per_minggu))||Number(next.jam_per_minggu)<1||Number(next.jam_per_minggu)>40)throw Error("Jam per minggu harus 1–40.");
 if(!Number.isInteger(Number(next.urutan))||Number(next.urutan)<0||Number(next.urutan)>9999)throw Error("Urutan alokasi harus 0–9999.");
 if(next.capaian_pembelajaran!=null&&(typeof next.capaian_pembelajaran!=="string"||next.capaian_pembelajaran.length>3000))throw Error("Capaian pembelajaran maksimal 3000 karakter.");
 if(previous&&["kurikulum_id","kelas_id","mata_pelajaran_id"].some(key=>previous[key as keyof AllocationRecord]!==next[key as keyof AllocationRecord]))throw Error("Identitas alokasi yang sudah tercatat tidak dapat dipindahkan; buat alokasi baru.");
}
