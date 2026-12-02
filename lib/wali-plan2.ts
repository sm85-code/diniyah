export function normalizeGuardianNIK(value:unknown):string|null{
 if(value===null||value===undefined||String(value).trim()==="")return null;
 const nik=String(value).trim();
 if(!/^[0-9]{16}$/.test(nik))throw Error("NIK wajib 16 digit angka.");
 return nik;
}
export function validateGuardianImportHeaders(headers:string[],known:string[]):void{
 if(headers.length!==new Set(headers).size)throw Error("Kolom Excel duplikat.");
 if(headers.some(header=>header!=="id"&&!known.includes(header)))throw Error("Kolom Excel tidak dikenal.");
 if(!headers.includes("id")&&!headers.includes("nik"))throw Error("Kolom ID atau NIK wajib untuk pencocokan.");
}
