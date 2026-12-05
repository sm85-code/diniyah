import {weightedMark} from "./ujian-calculation";
export function examResult(parts:{id:string;bobot:string|number;nama:string}[],marks:Record<string,number>){
 const akhir=weightedMark(parts,marks);
 return {akhir,komponen:parts.map(p=>({nama:p.nama,nilai:marks[p.id]??null}))};
}
export function validCode(code:unknown):code is string{return typeof code==="string"&&/^[a-f0-9]{32}$/.test(code)}
export function publicRows(snapshot:any[],participant:string){
 return snapshot.filter(x=>x.peserta_id===participant).map(x=>({nama:x.nama,kelas:x.kelas,mapel:x.mapel,periode:x.periode,jenjang:x.jenjang,nilai:x.akhir,komponen:x.komponen}));
}
