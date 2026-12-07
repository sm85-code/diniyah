import {weightedMark} from "./ujian-calculation";
export function examResult(parts:{id:string;bobot:string|number;nama:string}[],marks:Record<string,number|null>){
 const akhir=weightedMark(parts,marks);
 return {akhir,komponen:parts.map(p=>({nama:p.nama,nilai:marks[p.id]??null}))};
}
export function validCode(code:unknown):code is string{return typeof code==="string"&&/^[a-f0-9]{32}$/.test(code)}
export function publicSummaryRows(snapshot:any[]){
 if(!Array.isArray(snapshot))return [];
 return snapshot.map(x=>({nama:x.nama,kelas:x.kelas,mapel:x.mapel,periode:x.periode,jenjang:x.jenjang,nilai:x.akhir}));
}
export function publicRows(snapshot:any[],participant:string){
 return snapshot.filter(x=>x.peserta_id===participant).map(x=>({nama:x.nama,kelas:x.kelas,mapel:x.mapel,periode:x.periode,jenjang:x.jenjang,nilai:x.akhir,komponen:Array.isArray(x.komponen)?x.komponen.map((k:any)=>({nama:k.nama,nilai:k.nilai,catatan:k.catatan??null})):[],koreksi:x.koreksi?{pg_benar:x.koreksi.pg_benar??null,pg_salah:x.koreksi.pg_salah??null,pg_kosong:x.koreksi.pg_kosong??null,esai:x.koreksi.esai??null,catatan:x.koreksi.catatan??null}:null}));
}
