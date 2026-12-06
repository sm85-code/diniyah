export type WeightedPart={id:string;bobot:number|string};
export function weightedMark(parts:WeightedPart[],values:Record<string,number|null|undefined>):number|null{
 if(!parts.length)return null;
 const total=parts.reduce((sum,p)=>sum+Number(p.bobot),0);
 if(Math.abs(total-100)>0.001)return null;
 let result=0;
 for(const p of parts){
  const value=values[p.id];
  if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>100)return null;
  result+=value*Number(p.bobot)/100;
 }
 return Math.round((result+Number.EPSILON)*100)/100;
}
export function averageMarks(values:(number|null)[]):number|null{
 if(!values.length||values.some(v=>v===null||!Number.isFinite(v)))return null;
 return Math.round((values.reduce<number>((a,b)=>a+(b??0),0)/values.length+Number.EPSILON)*100)/100;
}
export function competitionRank(own:number|null,peers:(number|null)[]):number|null{
 if(own===null)return null;
 return 1+peers.filter(v=>v!==null&&v>own).length;
}
type NamedPart={id:string;nama:string;bobot:number|string};
const fmtPct=(n:number)=>String(Math.round(n*100)/100).replace(".",",");
function weightProblem(parts:NamedPart[]):string|null{
 if(!parts.length)return "Belum ada komponen nilai aktif untuk periode ini. Tambahkan di Ujian → Komponen.";
 const total=parts.reduce((s,p)=>s+Number(p.bobot),0);
 if(Math.abs(total-100)>0.001)return "Total bobot komponen nilai aktif "+fmtPct(total)+"%, harus tepat 100%. Atur bobot di Ujian → Komponen.";
 return null;
}
const ZERO_NOTE=" Komponen berbobot 0% tetap wajib diisi; nonaktifkan komponen yang tidak dipakai.";
/** Explain exactly why a jadwal cannot be verified (weights vs missing scores). Null when complete. */
export function verificationProblem(parts:NamedPart[],people:{id:string}[],marks:{peserta_id:string;komponen_id:string;nilai:unknown}[]):string|null{
 if(!people.length)return "Belum ada peserta terdaftar untuk kelas ini pada periode ujian.";
 const w=weightProblem(parts);if(w)return w;
 const have=new Set(marks.filter(m=>m.nilai!==null&&m.nilai!==undefined).map(m=>m.peserta_id+":"+m.komponen_id));
 const missing=parts.map(p=>({p,n:people.filter(x=>!have.has(x.id+":"+p.id)).length})).filter(x=>x.n>0);
 if(!missing.length)return null;
 return "Nilai belum lengkap: "+missing.map(x=>x.p.nama+" ("+x.n+" santri belum dinilai)").join(", ")+"."+(missing.some(x=>Number(x.p.bobot)===0)?ZERO_NOTE:"");
}
/** Same explanation for a student's report card (per subject). */
export function reportProblem(parts:NamedPart[],subjects:{nama:string;nilai:Record<string,number>}[]):string|null{
 const w=weightProblem(parts);if(w)return w;
 if(!subjects.length)return "Belum ada jadwal ujian (mapel) untuk kelas santri ini pada periode tersebut.";
 const gaps=subjects.map(s=>({s,miss:parts.filter(p=>typeof s.nilai[p.id]!=="number")})).filter(x=>x.miss.length);
 if(!gaps.length)return null;
 return "Nilai belum lengkap: "+gaps.slice(0,6).map(x=>x.s.nama+" ("+x.miss.map(p=>p.nama).join(", ")+")").join("; ")+(gaps.length>6?"; dan "+(gaps.length-6)+" mapel lain":"")+"."+(gaps.some(x=>x.miss.some(p=>Number(p.bobot)===0))?ZERO_NOTE:"");
}
export type ReportCheck={syarat:string;terpenuhi:boolean;keterangan:string};
/** Rapor pengesahan checklist: the same conditions approve() enforces, shown so the head sees exactly what is missing. */
export function reportChecklist(v:{periode:{status:string};peserta:{status:string};komponen:NamedPart[];mata_pelajaran:{nama:string;nilai:Record<string,number>}[];lengkap:boolean;catatan:{keputusan:string};absensi:{tercatat:number;terjadwal:number;persen:number|null};minimal_kehadiran:number}):ReportCheck[]{
 const marks=v.lengkap?null:reportProblem(v.komponen,v.mata_pelajaran)??"Nilai belum lengkap.";
 const percentOk=v.absensi.persen===null||v.absensi.persen>=v.minimal_kehadiran;
 return [
  {syarat:"Periode ujian berstatus Selesai",terpenuhi:v.periode.status==="Selesai",keterangan:v.periode.status==="Selesai"?"Selesai":"Status sekarang: "+v.periode.status+(v.periode.status==="Dikunci"?" (buka kunci di Dashboard Ujian)":" (ubah status di Dashboard Ujian)")},
  {syarat:"Peserta terdaftar",terpenuhi:v.peserta.status==="Terdaftar",keterangan:v.peserta.status},
  {syarat:"Bobot komponen 100% dan nilai semua mapel lengkap",terpenuhi:!marks,keterangan:marks??"Lengkap"},
  {syarat:"Absensi ujian tercatat lengkap",terpenuhi:v.absensi.tercatat>=v.absensi.terjadwal,keterangan:v.absensi.tercatat+" dari "+v.absensi.terjadwal+" jadwal tercatat"},
  {syarat:"Kehadiran memenuhi batas minimal",terpenuhi:percentOk,keterangan:(v.absensi.persen===null?"Belum ada jadwal":v.absensi.persen+"%")+" · minimal "+v.minimal_kehadiran+"%"},
  {syarat:"Keputusan akademik ditetapkan",terpenuhi:v.catatan.keputusan!=="Belum Ditetapkan",keterangan:v.catatan.keputusan},
 ];
}
