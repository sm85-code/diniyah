"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {useSearchParams} from "next/navigation";
import {api} from "@/lib/api";
import {useAuth,useConfirm,useToast} from "./Providers";
type Period={id:string;nama:string;jenjang_id:string;status:string};
type Component={id:string;nama:string;bobot:number};
type Subject={id:string;nama:string;akhir:number|null;nilai:Record<string,number|null>;kode?:string};
type Participant={id:string;nomor:string;santri:string;kelas:string;kelas_id:string;mapel:{id:string;nama:string;akhir:number|null}[];rerata:number|null;lengkap:boolean;peringkat:number|null;rapor_id?:string;keputusan?:string};
type Book={periode:Period;komponen:Component[];total_bobot:number;mapel:{id:string;nama:string}[];peserta:Participant[]};
type Report={profil:{nama:string;alamat:string;kepala_madrasah:string};periode:Period;peserta:{id:string;nama:string;kelas:string;nomor:string;nis:string|null};komponen:Component[];bobot:number;mata_pelajaran:Subject[];rerata:number|null;lengkap:boolean;kkm:number;minimal_kehadiran:number;absensi:{Hadir?:number;Sakit?:number;Izin?:number;Alpa?:number;terjadwal:number;tercatat:number;persen:number|null};catatan:{keputusan:string;sikap:string;prestasi:string;saran:string}};
const num=(x:number|null)=>x==null?"—":x.toLocaleString("id-ID",{maximumFractionDigits:2});
export function ReportsBoard(){
 const {user}=useAuth(),params=useSearchParams(),toast=useToast(),confirm=useConfirm();
 const [periods,setPeriods]=useState<Period[]>([]),[periodId,setPeriodId]=useState(params.get("periode_id")??"");
 const [book,setBook]=useState<Book|null>(null),[participant,setParticipant]=useState(""),[report,setReport]=useState<Report|null>(null);
 const [grades,setGrades]=useState<Record<string,string>>({}),[config,setConfig]=useState({kkm:"75",minimal_kehadiran:"0"});
 const [note,setNote]=useState({sikap:"",prestasi:"",saran:"",keputusan:"Belum Ditetapkan"});
 const [reason,setReason]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const canEdit=["admin","kepala_madrasah","operator"].includes(user?.role??"");
 const canLead=["admin","kepala_madrasah"].includes(user?.role??"");
 useEffect(()=>{void api<{items:Period[]}>("/api/ujian/periode?size=100").then(d=>{setPeriods(d.items);setPeriodId(p=>p||d.items[0]?.id||"")}).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat periode"))},[]);
 useEffect(()=>{
  if(!periodId){setBook(null);return}
  void api<Book>("/api/ujian/leger/"+periodId).then(d=>setBook(d)).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat leger"));
  void api<{item:{kkm:number;minimal_kehadiran:number}}>("/api/ujian/konfigurasi/"+periodId).then(d=>setConfig({kkm:String(d.item.kkm),minimal_kehadiran:String(d.item.minimal_kehadiran)})).catch(()=>{});
 },[periodId,revision]);
 async function downloadExcel(){
  if(!periodId)return;
  try{
   const response=await fetch("/api/ujian/leger/"+periodId+"?excel=1");
   if(!response.ok)throw new Error("Ekspor gagal");
   const blob=await response.blob(),url=URL.createObjectURL(blob);
   const link=document.createElement("a");link.href=url;link.download="leger-diniyah.xlsx";link.click();
   URL.revokeObjectURL(url);
  }catch(e){setError(e instanceof Error?e.message:"Ekspor gagal")}
 }
 const selected=useMemo(()=>book?.peserta.find(x=>x.id===participant)??null,[book,participant]);
 const reload=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{
  if(!periodId||!participant){setReport(null);return}
  let active=true;
  void api<{rapor:Report}>("/api/ujian/rapor/"+periodId+"/"+participant).then(d=>{if(!active)return;
   setReport(d.rapor);const g:Record<string,string>={};
   for(const subject of d.rapor.mata_pelajaran)for(const c of d.rapor.komponen){
    const val=subject.nilai[c.id];
    g[subject.id+":"+c.id]=val==null?"":String(val);
   }setGrades(g);
   setNote({sikap:d.rapor.catatan.sikap,prestasi:d.rapor.catatan.prestasi,saran:d.rapor.catatan.saran,keputusan:d.rapor.catatan.keputusan});
  }).catch(e=>setError(e instanceof Error?e.message:"Rapor gagal dimuat"));
  return()=>{active=false};
 },[periodId,participant,revision]);
 async function send<T=unknown>(url:string,body:unknown,onOk:(r:T)=>void=()=>{}){
  setBusy(true);setError("");
  try{const r=await api<T>(url,{method:"POST",body:JSON.stringify(body)});onOk(r);reload()}
  catch(e){setError(e instanceof Error?e.message:"Operasi gagal")}
  finally{setBusy(false)}
 }
 async function saveGrades(event:FormEvent){
  event.preventDefault();if(!report||!periodId||!participant)return;
  const items:Record<string,unknown>[]=[];
  for(const sub of report.mata_pelajaran)for(const c of report.komponen){
   const value=grades[sub.id+":"+c.id];if(value===undefined||value==="")continue;
   if(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100){setError("Nilai harus 0–100");return}
   items.push({periode_id:periodId,peserta_id:participant,mata_pelajaran_id:sub.id,komponen_id:c.id,nilai:Number(value),catatan:""});
  }
  if(!items.length){toast("Belum ada nilai untuk disimpan");return}
  await send<{saved:number}>("/api/ujian/nilai-batch",{items},r=>toast(r.saved+" nilai disimpan"));
 }
 async function saveNotes(event:FormEvent){event.preventDefault();if(!report)return;
  const exists=await api<{items:{id:string;peserta_id:string}[]}>("/api/ujian/catatan?periode_id="+periodId+"&peserta_id="+participant+"&size=1");
  const old=exists.items.find(x=>x.peserta_id===participant);
  setBusy(true);setError("");
  try{await api("/api/ujian/catatan"+(old?"/"+old.id:""),{method:old?"PATCH":"POST",body:JSON.stringify({periode_id:periodId,peserta_id:participant,...note})});toast("Catatan disimpan");reload()}
  catch(e){setError(e instanceof Error?e.message:"Catatan gagal disimpan")}finally{setBusy(false)}
 }
 async function approve(){
  if(!report||!participant||!periodId)return;
  if(!(await confirm({title:"Sahkan Rapor",description:"Pengesahan mengarsipkan nilai dan keputusan. Untuk mengubahnya, pengesahan harus dibatalkan disertai alasan.",confirmLabel:"Sahkan"})))return;
  await send("/api/ujian/sahkan",{periode_id:periodId,peserta_id:participant},()=>toast("Rapor disahkan"));
 }
 async function revoke(){
  if(!reason.trim()){setError("Alasan pembatalan wajib diisi");return}
  if(!(await confirm({title:"Batalkan Pengesahan",description:"Salinan rapor sebelumnya tetap tersimpan sebagai riwayat.",confirmLabel:"Batalkan",destructive:true})))return;
  await send("/api/ujian/batalkan",{periode_id:periodId,peserta_id:participant,alasan:reason},()=>{toast("Pengesahan dibatalkan");setReason("")});
 }
 if(!user||!["admin","kepala_madrasah","operator"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <p className="school-eyebrow">PLAN #4 · PENILAIAN, LEGER & RAPOR</p>
  <div className="section-head"><div><h1>Leger & Rapor</h1><p className="lede">Nilai berbobot, rekap kelas, peringkat, catatan, pengesahan, dan rapor siap cetak.</p></div>
   <Link href="/ujian" className="btn outline">Dashboard Ujian</Link></div>
  <div className="school-toolbar">
   <label className="school-filter">Periode Ujian
    <select value={periodId} onChange={e=>{setPeriodId(e.target.value);setParticipant("");setReport(null)}}>
     <option value="">Pilih periode…</option>{periods.map(p=><option value={p.id} key={p.id}>{p.nama} · {p.jenjang_id.toUpperCase()}</option>)}
    </select></label>
   {periodId?<div className="school-toolbar-actions">
    <Link className="btn outline sm" href={"/ujian/komponen?periode_id="+periodId}>Komponen</Link>
    <Link className="btn outline sm" href={"/ujian/nilai?periode_id="+periodId}>Input Nilai</Link>
    <Link className="btn outline sm" href={"/ujian/catatan?periode_id="+periodId}>Catatan Rapor</Link>
    <button className="btn outline sm" type="button" onClick={()=>void downloadExcel()}>Ekspor Excel</button>
    <Link className="btn outline sm" href={"/ujian/cetak/leger?periode_id="+periodId}>Cetak Leger</Link>
   </div>:null}
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {book?<><div className="school-panel"><h2>Leger Nilai · {book.periode.nama}</h2>
    <p>Bobot penilaian: <strong>{num(book.total_bobot)}%</strong> {Math.abs(book.total_bobot-100)>0.001?"· Atur menjadi 100% sebelum pengesahan":""} · {book.peserta.length} peserta</p>
    <div className="table-shell"><table className="data school-table">
     <thead><tr><th>No.</th><th>Peserta</th><th>Kelas</th>{book.mapel.map(m=><th key={m.id}>{m.nama}</th>)}<th>Rerata</th><th>Peringkat Kelas</th><th>Rapor</th><th>Aksi</th></tr></thead>
     <tbody>{book.peserta.map((p,i)=><tr key={p.id}><td>{i+1}</td><td>{p.santri}<small style={{display:"block"}}>{p.nomor}</small></td><td>{p.kelas}</td>
      {book.mapel.map(m=><td key={m.id}>{num(p.mapel.find(x=>x.id===m.id)?.akhir??null)}</td>)}
      <td><strong>{num(p.rerata)}</strong></td><td>{p.peringkat??"—"}</td><td>{p.rapor_id?"Disahkan":"Belum disahkan"}</td>
      <td><button className="btn outline sm" type="button" onClick={()=>setParticipant(p.id)}>Detail</button></td>
     </tr>)}{book.peserta.length===0?<tr><td colSpan={book.mapel.length+7}>Belum ada peserta ujian.</td></tr>:null}</tbody>
    </table></div></div>
   {canLead?<form className="school-panel exam-configuration" onSubmit={e=>{e.preventDefault();void send("/api/ujian/konfigurasi",{periode_id:periodId,kkm:Number(config.kkm),minimal_kehadiran:Number(config.minimal_kehadiran)},()=>toast("Konfigurasi rapor disimpan"))}}>
    <h2>Pengaturan Penilaian</h2><div className="school-toolbar"><label>KKM
     <input type="number" min="0" max="100" step="0.01" value={config.kkm} onChange={e=>setConfig(s=>({...s,kkm:e.target.value}))}/></label>
    <label>Minimal Kehadiran (%)<input type="number" min="0" max="100" step="0.01" value={config.minimal_kehadiran} onChange={e=>setConfig(s=>({...s,minimal_kehadiran:e.target.value}))}/></label>
    <button className="btn sm" disabled={busy} type="submit">Simpan Pengaturan</button></div>
   </form>:null}
   {selected&&report?<div className="school-panel exam-detail">
    <div className="section-head"><div><h2>{report.peserta.nama}</h2><p>{report.peserta.kelas} · {report.peserta.nomor}</p></div>
     <Link className="btn outline sm" href={"/rapor/cetak?periode_id="+periodId+"&peserta_id="+participant}>Cetak Rapor</Link></div>
    <div className="school-kpis">
     <div className="school-kpi"><span>Rata-rata</span><strong>{num(report.rerata)}</strong></div>
     <div className="school-kpi"><span>KKM</span><strong>{num(report.kkm)}</strong></div>
     <div className="school-kpi"><span>Kelengkapan Nilai</span><strong>{report.lengkap?"Lengkap":"Belum"}</strong></div>
     <div className="school-kpi"><span>Rapor</span><strong>{selected.rapor_id?"Sah":"Draf"}</strong></div>
    </div>
    <form onSubmit={e=>void saveGrades(e)}>
     <h2>Nilai Per Mata Pelajaran</h2>
     <div className="table-shell"><table className="data school-table"><thead><tr><th>Mata Pelajaran</th>{report.komponen.map(c=><th key={c.id}>{c.nama} ({c.bobot}%)</th>)}<th>Nilai Akhir</th></tr></thead>
      <tbody>{report.mata_pelajaran.map(m=><tr key={m.id}><td>{m.nama}</td>
       {report.komponen.map(c=><td key={c.id}><input className="exam-grade-input" disabled={!canEdit||!!selected.rapor_id} type="number" min="0" max="100" step="0.01" aria-label={m.nama+" "+c.nama}
        value={grades[m.id+":"+c.id]??""} onChange={e=>setGrades(g=>({...g,[m.id+":"+c.id]:e.target.value}))}/></td>)}
       <td>{num(m.akhir)}</td></tr>)}{!report.mata_pelajaran.length?<tr><td colSpan={report.komponen.length+2}>Belum ada jadwal mapel untuk kelas ini.</td></tr>:null}</tbody>
     </table></div>
     {canEdit&&!selected.rapor_id?<div className="dialog-actions"><button type="submit" disabled={busy} className="btn">Simpan Nilai</button></div>:null}
    </form>
    <form onSubmit={e=>void saveNotes(e)} className="exam-notes">
     <h2>Catatan & Keputusan</h2>
     <div className="exam-form-grid">
      {(["sikap","prestasi","saran"] as const).map(k=><label key={k}>{k[0].toUpperCase()+k.slice(1)}
       <textarea rows={2} disabled={!canEdit||!!selected.rapor_id} value={note[k]} onChange={e=>setNote(v=>({...v,[k]:e.target.value}))}/></label>)}
      <label>Keputusan<select disabled={!canEdit||!!selected.rapor_id} value={note.keputusan} onChange={e=>setNote(v=>({...v,keputusan:e.target.value}))}>
       {["Belum Ditetapkan","Naik Kelas","Tinggal Kelas","Lulus","Belum Lulus"].map(x=><option key={x}>{x}</option>)}</select></label>
     </div>
     {canEdit&&!selected.rapor_id?<div className="dialog-actions"><button type="submit" disabled={busy} className="btn">Simpan Catatan</button></div>:null}
    </form>
    {canLead?<div className="exam-approval"><h2>Pengesahan Rapor</h2>
      {selected.rapor_id?<><p>Rapor sudah disahkan. Pembatalan harus disertai alasan yang akan dicatat dalam log.</p>
       <label>Alasan Pembatalan<input value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)} placeholder="Wajib diisi" /></label>
       <button className="btn outline" type="button" disabled={busy} onClick={()=>void revoke()}>Batalkan Pengesahan</button></>:
       <><p>Pengesahan memerlukan status periode <strong>Selesai</strong>, nilai lengkap, bobot 100%, absensi lengkap, dan keputusan akademik.</p>
       <button className="btn" type="button" disabled={busy||!report.lengkap||report.catatan.keputusan==="Belum Ditetapkan"} onClick={()=>void approve()}>Sahkan Rapor</button></>}
     </div>:null}
   </div>:null}
  </>:<div className="school-panel"><p>Pilih periode ujian untuk membuka leger dan rapor.</p></div>}
 </section>;
}
