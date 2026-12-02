export const TEACHER_DOCUMENT_CATEGORIES=["KTP","Ijazah","SK","Lainnya"] as const;
export const TEACHER_MIMES=["application/pdf","image/jpeg","image/png","image/webp"] as const;
export const ADDITIONAL_TASKS=["Bendahara","Operator","Tata Usaha"] as const;
export const EDUCATION_TYPES=["Formal","Pesantren"] as const;
export const TEACHER_COMPLETE_FIELDS=["nama","nik","jenis_kelamin","tempat_lahir","tanggal_lahir","agama","telepon","email","alamat","rt","rw","desa_kelurahan","kecamatan","kabupaten_kota","provinsi","status_kepegawaian","tmt","nomor_sk"] as const;
export function teacherCompleteness(row:Record<string,unknown>,educationCount:number,taskCount:number){const filled=TEACHER_COMPLETE_FIELDS.filter(x=>Boolean(row[x])).length;return {filled,total:TEACHER_COMPLETE_FIELDS.length,percent:Math.round(100*filled/TEACHER_COMPLETE_FIELDS.length),educationCount,taskCount};}
export function normalizeTeacherNIK(value:unknown):string|null{if(value===null||value===undefined||value==="")return null;const v=String(value).trim();if(!/^[0-9]{16}$/.test(v))throw new Error("NIK harus 16 digit angka.");return v;}
export function maskTeacherNIK(value:unknown){return typeof value==="string"&&value?"••••••••••••"+value.slice(-4):"—";}
export function validateTeacherImportHeaders(headers:string[],known:string[]){if(headers.length!==new Set(headers).size)throw new Error("Kolom Excel duplikat.");if(headers.some(x=>!known.includes(x)&&x!=="id"))throw new Error("Kolom Excel tidak dikenal.");if(!headers.includes("id")&&!headers.includes("nomor_induk"))throw new Error("Kolom ID atau nomor_induk wajib untuk pencocokan.");}
