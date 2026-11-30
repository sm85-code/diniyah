"use client";
import {useEffect,useState,type FormEvent} from "react";
import {api} from "@/lib/api";
import {useToast} from "./Providers";
type Row={id:string;nomor:string;nama:string;status:string|null;catatan:string};
type Jadwal={id:string;kelas_id:string;tanggal:string;mulai:string;mata_pelajaran_id:string};
type Sheet={jadwal:{kelas:string;mapel:string;tanggal:string};peserta:Row[]};
export function AttendanceSheet({periodeId}:{periodeId:string}){
 const notify=useToast();
 const [jadwal,setJadwal]=useState<Jadwal[]>([]),[selected,setSelected]=useState(""),[sheet,setSheet]=useState<Sheet|null>(null);
 const [values,setValues]=useState<Record<string,{status:string;catatan:string}>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{setSelected("");setSheet(null);setValues({});
   if(!periodeId)return;
   void api<{items:Jadwal[]}>("/api/ujian/jadwal?periode_id="+periodeId+"&size=100").then(r=>setJadwal(r.items)).catch(e=>setError(e instanceof Error?e.message:"Jadwal gagal dimuat"));
 },[periodeId]);
 useEffect(()=>{if(!selected)return;setSheet(null);
   void api<Sheet>("/api/ujian/kehadiran-sheet/"+selected).then(r=>{
    setSheet(r);setValues(Object.fromEntries(r.peserta.map(p=>[p.id,{status:p.status??"",catatan:p.catatan??""}])));
   }).catch(e=>setError(e instanceof Error?e.message:"Daftar peserta gagal dimuat"));
 },[selected,revision]);
 async function save(e:FormEvent){
  e.preventDefault();if(!sheet)return;
  const items=sheet.peserta.filter(p=>values[p.id]?.status).map(p=>({peserta_id:p.id,...values[p.id]}));
  if(!items.length){notify("Belum ada kehadiran yang dipilih");return}
  setBusy(true);setError("");
  try{const r=await api<{saved:number}>("/api/ujian/absensi-batch",{method:"POST",body:JSON.stringify({jadwal_id:selected,items})});notify(r.saved+" presensi disimpan");setRevision(x=>x+1)}
  catch(e){setError(e instanceof Error?e.message:"Presensi gagal disimpan")}
  finally{setBusy(false)}
 }
 return <section className="school-panel exam-attendance"><h2>Presensi Massal</h2>
  <p>Catat kehadiran semua peserta untuk satu jadwal. Data yang belum dipilih tidak akan diubah.</p>
  <label className="school-filter">Pilih Jadwal
   <select disabled={!periodeId} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Pilih…</option>
   {jadwal.map(j=><option key={j.id} value={j.id}>{String(j.tanggal).slice(0,10)} · {String(j.mulai).slice(0,5)} · Kelas {j.kelas_id.slice(0,8)}</option>)}</select>
  </label>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {sheet?<form onSubmit={e=>void save(e)}>
   <div className="school-toolbar"><div><strong>{sheet.jadwal.mapel} · {sheet.jadwal.kelas}</strong><p>{sheet.peserta.length} peserta</p></div>
    <button type="button" className="btn outline sm" onClick={()=>setValues(s=>Object.fromEntries(sheet.peserta.map(p=>[p.id,{status:"Hadir",catatan:s[p.id]?.catatan??""}])))}>Tandai Semua Hadir</button>
   </div>
   <div className="table-shell" role="region" tabIndex={0} aria-label="Presensi massal">
    <table className="data school-table"><thead><tr><th className="col-no">No.</th><th>Nomor Ujian</th><th>Santri</th><th>Status</th><th>Catatan</th></tr></thead><tbody>
    {sheet.peserta.map((p,i)=><tr key={p.id}><td>{i+1}</td><td>{p.nomor}</td><td>{p.nama}</td><td>
      <select aria-label={"Kehadiran "+p.nama} value={values[p.id]?.status??""} onChange={e=>setValues(s=>({...s,[p.id]:{status:e.target.value,catatan:s[p.id]?.catatan??""}}))}>
       <option value="">Belum dicatat</option>{["Hadir","Sakit","Izin","Alpa"].map(x=><option key={x}>{x}</option>)}</select>
     </td><td><input aria-label={"Catatan "+p.nama} maxLength={300} value={values[p.id]?.catatan??""} onChange={e=>setValues(s=>({...s,[p.id]:{status:s[p.id]?.status??"",catatan:e.target.value}}))}/></td></tr>)}
    {!sheet.peserta.length?<tr><td colSpan={5}>Belum ada peserta ujian pada kelas ini.</td></tr>:null}</tbody></table>
   </div><div className="dialog-actions"><button type="submit" className="btn" disabled={busy||!sheet.peserta.length}>{busy?"Menyimpan…":"Simpan Presensi"}</button></div>
  </form>:null}
 </section>;
}
