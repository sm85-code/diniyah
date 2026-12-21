export const PRIVATE_SANTRI_FIELDS=["nik","nomor_kk","nisn"] as const;
export const SANTRI_DOCUMENT_CATEGORIES=["Kartu Keluarga","Akta Kelahiran","Ijazah Sebelumnya","Surat Pindah","Syahadah","Lainnya"] as const;
export const SANTRI_DOCUMENT_MIMES=["application/pdf","image/jpeg","image/png","image/webp"] as const;
export function normalizeIdentifier(value:unknown,length:number,label:string):string|null{
 if(value===null||value===undefined||value==="")return null;
 const s=String(value).trim();
 if(!new RegExp(`^[0-9]{${length}}$`).test(s))throw new Error(label+` harus ${length} digit angka.`);
 return s;
}
export function maskIdentifier(value:unknown):string{
 if(typeof value!=="string"||!value)return "—";
 return "•".repeat(Math.max(4,value.length-4))+value.slice(-4);
}
export function completeness(row:Record<string,unknown>,hasGuardian:boolean,hasEnrollment:boolean){
 const groups={identitas:["nis","nama","jenis_kelamin","tempat_lahir","tanggal_lahir","nik","nisn"],alamat:["alamat","rt","rw","dusun","desa_kelurahan","kecamatan","kabupaten_kota","provinsi","kode_pos"],orang_tua:["_guardian"],pendidikan:["_enrollment"]};
 const flags:Record<string,unknown>={...row,_guardian:hasGuardian,_enrollment:hasEnrollment};
 const counts=Object.entries(groups).map(([name,keys])=>({name,filled:keys.filter(k=>k==="jenis_kelamin"?flags[k]==="L"||flags[k]==="P":Boolean(flags[k])).length,total:keys.length}));
 return {sections:counts,filled:counts.reduce((a,x)=>a+x.filled,0),total:counts.reduce((a,x)=>a+x.total,0)};
}
export function validateImportHeaders(headers:string[],allowlist:string[]):void{
 if(headers.length!==new Set(headers).size)throw new Error("Nama kolom Excel tidak boleh duplikat.");
 if(headers.some(h=>!allowlist.includes(h)&&h!=="id"))throw new Error("Excel memiliki nama kolom yang tidak dikenali.");
 if(!headers.includes("id")&&!headers.includes("nis"))throw new Error("Kolom id atau NIS wajib tersedia untuk pencocokan aman.");
}
