"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {useSearchParams} from "next/navigation";
import {api} from "@/lib/api";
import {useAuth,useConfirm,useToast} from "./Providers";
type Period={id:string;nama:string;jenjang_id:string;status:string};
type Component={id:string;nama:string;bobot:number};
type Subject={id:string;nama:string;akhir:number|null;nilai:Record<string,number|null>;kode?:string;kkm?:number};
type Participant={id:string;nomor:string;santri:string;kelas:string;kelas_id:string;mapel:{id:string;nama:string;akhir:number|null}[];rerata:number|null;lengkap:boolean;peringkat:number|null;rapor_id?:string;keputusan?:string};
type Book={periode:Period;komponen:Component[];total_bobot:number;mapel:{id:string;nama:string}[];peserta:Participant[]};
type Report={profil:{nama:string;alamat:string;kepala_madrasah:string};periode:Period;peserta:{id:string;nama:string;kelas:string;nomor:string;nis:string|null};komponen:Component[];bobot:number;mata_pelajaran:Subject[];rerata:number|null;lengkap:boolean;kkm:number;minimal_kehadiran:number;absensi:{Hadir?:number;Sakit?:number;Izin?:number;Alpa?:number;terjadwal:number;tercatat:number;persen:number|null};catatan:{keputusan:string;sikap:string;prestasi:string;saran:string}};
const num=(x:number|null)=>x==null?"—":x.toLocaleString("id-ID",{maximumFractionDigits:2});
export function ReportsBoard(){
 const {user}=useAuth(),params=useSearchParams(),toast=useToast(),confirm=useConfirm();
 const [periods,setPeriods]=useState<Period[]>([]),[periodId,setPeriodId]=useState(params.get("periode_id")??"");
 const [book,setBook]=useState<Book|null>(null),[participant,setParticipant]=useState(""),[report,setReport]=useState<Report|null>(null),[checks,setChecks]=useState<{syarat:string;terpenuhi:boolean;keterangan:string}[]>([]);
 const [config,setConfig]=useState({kkm:"75",minimal_kehadiran:"0"});
 const [subjectKkm,setSubjectKkm]=useState<{mata_pelajaran_id:string;nama:string;kkm:string}[]>([]),[configPeriod,setConfigPeriod]=useState("");
 const [note,setNote]=useState({sikap:"",prestasi:"",saran:"",keputusan:"Belum Ditetapkan"});
 const [reason,setReason]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const canEdit=["admin","kepala_madrasah","operator"].includes(user?.role??"");
 const canLead=["admin","kepala_madrasah"].includes(user?.role??"");
 useEffect(()=>{void api<{items:Period[]}>("/api/ujian/periode?size=100").then(d=>{setPeriods(d.items);setPeriodId(p=>p||d.items[0]?.id||"")}).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat periode"))},[]);
 useEffect(()=>{
  if(!periodId){setBook(null);return}
  void api<Book>("/api/ujian/leger/"+periodId).then(d=>setBook(d)).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat leger"));
  let active=true;setConfigPeriod("");
  void api<{item:{kkm:number;minimal_kehadiran:number};mapel:{mata_pelajaran_id:string;nama:string;kkm:number|string|null}[]}>("/api/ujian/konfigurasi/"+periodId).then(d=>{if(!active)return;setConfig({kkm:String(d.item.kkm),minimal_kehadiran:String(d.item.minimal_kehadiran)});setSubjectKkm(d.mapel.map(m=>({...m,kkm:m.kkm===null?"":String(m.kkm)})));setConfigPeriod(periodId)}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Konfigurasi gagal dimuat")});
  return()=>{active=false};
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
  void api<{rapor:Report;syarat?:{syarat:string;terpenuhi:boolean;keterangan:string}[]}>("/api/ujian/rapor/"+periodId+"/"+participant).then(d=>{if(!active)return;
   setReport(d.rapor);setChecks(d.syarat??[]);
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
  <div className="section-head"><div><h1>Leger & Rapor</h1></div>
   <Link href="/ujian" className="btn outline">Dashboard Ujian</Link></div>
  <div className="school-toolbar">
   <label className="school-filter">Periode Ujian
    <select value={periodId} onChange={e=>{setPeriodId(e.target.value);setParticipant("");setReport(null)}}>
     <option value="">Pilih periode…</option>{periods.map(p=><option value={p.id} key={p.id}>{p.nama} · {p.jenjang_id.toUpperCase()}</option>)}
    </select></label>
   {periodId?<div className="school-toolbar-actions">
    <Link className="btn outline sm" href={"/ujian/komponen?periode_id="+periodId}>Komponen</Link>
    <Link className="btn outline sm" href="/ujian/publikasi">Input Nilai</Link>
    <Link className="btn outline sm" href={"/ujian/catatan?periode_id="+periodId}>Catatan Rapor</Link>
    <button className="btn outline sm" type="button" onClick={()=>void downloadExcel()}>Ekspor Excel</button>
    <Link className="btn outline sm" href={"/ujian/cetak/leger?periode_id="+periodId}>Cetak Leger</Link>
   </div>:null}
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {book?<><div className="school-panel"><h2>Leger Nilai · {book.periode.nama}</h2>
    <p>Bobot penilaian: <strong>{num(book.total_bobot)}%</strong> {Math.abs(book.total_bobot-100)>0.001?"· Atur menjadi 100% sebelum pengesahan":""} · {book.peserta.length} peserta</p>
    <div className="table-shell"><table className="data school-table">
     <thead><tr><th className="col-no">No.</th><th>Peserta</th><th>Kelas</th>{book.mapel.map(m=><th key={m.id}>{m.nama}</th>)}<th>Rerata</th><th>Peringkat Kelas</th><th>Rapor</th><th>Aksi</th></tr></thead>
     <tbody>{book.peserta.map((p,i)=><tr key={p.id}><td>{i+1}</td><td>{p.santri}<small style={{display:"block"}}>{p.nomor}</small></td><td>{p.kelas}</td>
      {book.mapel.map(m=><td key={m.id}>{num(p.mapel.find(x=>x.id===m.id)?.akhir??null)}</td>)}
      <td><strong>{num(p.rerata)}</strong></td><td>{p.peringkat??"—"}</td><td>{p.rapor_id?"Disahkan":"Belum disahkan"}</td>
      <td><button className="btn outline sm" type="button" onClick={()=>setParticipant(p.id)}>Detail</button></td>
     </tr>)}{book.peserta.length===0?<tr><td colSpan={book.mapel.length+7}>Belum ada peserta ujian.</td></tr>:null}</tbody>
    </table></div></div>
   {canLead?<form className="school-panel exam-configuration" onSubmit={e=>{e.preventDefault();if(configPeriod!==periodId)return;void send("/api/ujian/konfigurasi",{periode_id:periodId,kkm:Number(config.kkm),minimal_kehadiran:Number(config.minimal_kehadiran),kkm_mapel:subjectKkm.map(m=>({mata_pelajaran_id:m.mata_pelajaran_id,kkm:m.kkm===""?null:Number(m.kkm)}))},()=>toast("Konfigurasi rapor disimpan"))}}>
    <h2>Pengaturan Penilaian</h2><div className="school-toolbar"><label>KKM bawaan
     <input type="number" min="0" max="100" step="0.01" value={config.kkm} onChange={e=>setConfig(s=>({...s,kkm:e.target.value}))}/></label>
    <label>Minimal Kehadiran (%)<input type="number" min="0" max="100" step="0.01" value={config.minimal_kehadiran} onChange={e=>setConfig(s=>({...s,minimal_kehadiran:e.target.value}))}/></label>
    </div>
    <h3>KKM Per Mata Pelajaran</h3><p className="pn-note">Kosongkan untuk memakai KKM bawaan periode.</p>
    <div className="exam-form-grid">{subjectKkm.map(m=><label key={m.mata_pelajaran_id}>{m.nama}<input type="number" min="0" max="100" step="0.01" placeholder={config.kkm} value={m.kkm} onChange={e=>setSubjectKkm(old=>old.map(x=>x.mata_pelajaran_id===m.mata_pelajaran_id?{...x,kkm:e.target.value}:x))}/></label>)}</div>
    <button className="btn sm" disabled={busy||configPeriod!==periodId} type="submit">Simpan Pengaturan</button>
   </form>:null}
   {selected&&report?<div className="school-panel exam-detail">
    <div className="section-head"><div><h2>{report.peserta.nama}</h2><p>{report.peserta.kelas} · {report.peserta.nomor}</p></div>
     <Link className="btn outline sm" href={"/rapor/cetak?periode_id="+periodId+"&peserta_id="+participant}>Cetak Rapor</Link></div>
    <div className="school-kpis">
     <div className="school-kpi"><span>Rata-rata</span><strong>{num(report.rerata)}</strong></div>
     <div className="school-kpi"><span>KKM bawaan</span><strong>{num(report.kkm)}</strong></div>
     <div className="school-kpi"><span>Kelengkapan Nilai</span><strong>{report.lengkap?"Lengkap":"Belum"}</strong></div>
     <div className="school-kpi"><span>Rapor</span><strong>{selected.rapor_id?"Sah":"Draf"}</strong></div>
    </div>
    <div>
     <h2>Nilai Per Mata Pelajaran</h2>
     <p className="pn-note">Nilai diisi dan diubah hanya di <Link href="/ujian/publikasi">Input Nilai</Link>, selama periode belum dikunci dan rapor belum disahkan.</p>
     <div className="table-shell"><table className="data school-table"><thead><tr><th>Mata Pelajaran</th>{report.komponen.map(c=><th key={c.id}>{c.nama} ({c.bobot}%)</th>)}<th>Nilai Akhir</th><th>KKM</th></tr></thead>
      <tbody>{report.mata_pelajaran.map(m=><tr key={m.id}><td>{m.nama}</td>
       {report.komponen.map(c=><td key={c.id} className="num">{num(m.nilai[c.id]??null)}</td>)}
       <td>{num(m.akhir)}</td><td>{num(m.kkm??report.kkm)}</td></tr>)}{!report.mata_pelajaran.length?<tr><td colSpan={report.komponen.length+3}>Belum ada jadwal mapel untuk kelas ini.</td></tr>:null}</tbody>
     </table></div>
    </div>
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
       <button className="btn outline" type="button" disabled={busy} onClick={()=>void revoke()}>Buka kunci rapor (batalkan pengesahan)</button></>:
       <><p>Syarat pengesahan:</p>
       <table className="data school-table rapor-syarat"><tbody>{checks.map(c=><tr key={c.syarat}><td aria-label={c.terpenuhi?"Terpenuhi":"Belum terpenuhi"}>{c.terpenuhi?"✓":"✗"}</td><td>{c.syarat}<small style={{display:"block"}}>{c.keterangan}</small></td></tr>)}</tbody></table>
       {checks.some(c=>!c.terpenuhi)?<p className="pn-note">{checks.filter(c=>!c.terpenuhi).length} syarat belum terpenuhi.</p>:null}
       <button className="btn" type="button" disabled={busy||!checks.length||checks.some(c=>!c.terpenuhi)} onClick={()=>void approve()}>Sahkan Rapor</button></>}
     </div>:null}
   </div>:null}
  </>:<div className="school-panel"><p>Pilih periode ujian untuk membuka leger dan rapor.</p></div>}
 </section>;
}
