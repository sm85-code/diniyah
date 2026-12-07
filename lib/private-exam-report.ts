import type {PublicExamRow} from "./public-exam-filter";
export type Question={no:number;nilai:number;maks:number;catatan?:string};
export type Report={paket:string|null;materi:string|null;bagian:{judul:string;soal:Question[]}[];pembetulan:string[];kesimpulan:string|null};
export type PrivateRow=PublicExamRow&{tanggal:string|null;mulai:string|null;selesai:string|null;tahun_ajaran:string|null;komponen:{nama:string;nilai:number|null}[];koreksi:{pg_benar:number|null;pg_salah:number|null;pg_kosong:number|null;esai:number|null;catatan?:string|null}|null;report:Report|null};
const safe=(v:unknown):string|null=>typeof v==="string"&&v.trim()&&!/chat\s*gpt|openai|chatgpt space|\binternal\b|belum diinput/i.test(v)?v.trim():null;
export function readReport(v:any):Report|null{
 if(!v||!Array.isArray(v.bagian))return null;
 const bagian=v.bagian.flatMap((b:any)=>{
  const judul=safe(b?.judul);if(!judul||!Array.isArray(b.soal))return [];
  const soal:Question[]=b.soal.flatMap((q:any)=>Number.isInteger(q?.no)&&q.no>0&&Number.isInteger(q.nilai)&&Number.isInteger(q.maks)&&q.maks>0&&q.nilai>=0&&q.nilai<=q.maks?[{no:q.no,nilai:q.nilai,maks:q.maks,...(safe(q.catatan)?{catatan:safe(q.catatan)!}:{})}]:[]);
  return soal.length?[{judul,soal}]:[];
 });
 return bagian.length?{paket:safe(v.paket),materi:safe(v.materi),bagian,pembetulan:Array.isArray(v.pembetulan)?v.pembetulan.map(safe).filter((s:unknown):s is string=>typeof s==="string"):[],kesimpulan:safe(v.kesimpulan)}:null;
}
export function safePrivateReport(row:PublicExamRow&{komponen:{nama:string;nilai:number|null;catatan?:string|null}[];koreksi:{pg_benar:number|null;pg_salah:number|null;pg_kosong:number|null;esai:number|null;catatan?:string|null}|null},meta:any):PrivateRow{
 const k=row.koreksi;
 return {nama:row.nama,kelas:row.kelas,jenjang:row.jenjang,mapel:row.mapel,periode:row.periode,nilai:row.nilai,tanggal:meta.tanggal??null,mulai:meta.mulai??null,selesai:meta.selesai??null,tahun_ajaran:meta.tahun_ajaran??null,komponen:row.komponen.map(c=>({nama:(safe(c.nama)??"Nilai ujian").replace(/\s*\(sementara\)/gi,""),nilai:c.nilai})),koreksi:k?{pg_benar:k.pg_benar,pg_salah:k.pg_salah,pg_kosong:k.pg_kosong,esai:k.esai,...(safe(k.catatan)?{catatan:safe(k.catatan)}:{})}:null,report:readReport(meta.report)};
}
