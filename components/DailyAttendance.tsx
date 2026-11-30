"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
import {useAuth,useToast} from "./Providers";
type Row={id:string;[key:string]:any};
type Meta={semesters:Row[];kelas:Row[]};
type RecordItem={id:string;nama:string;nis:string|null;status:string|null;catatan:string};
const STATUSES=["Hadir","Sakit","Izin","Alpa"];
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Jakarta"});
export function DailyAttendance(){
 const {user,loading}=useAuth(),notify=useToast();
 const [meta,setMeta]=useState<Meta|null>(null),[kelas,setKelas]=useState(""),[semester,setSemester]=useState("");
 const [tanggal,setTanggal]=useState(today()),[rows,setRows]=useState<RecordItem[]>([]);
 const [entry,setEntry]=useState<Record<string,{status:string;catatan:string}>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{if(!user)return;void api<Meta>("/api/pembelajaran/meta").then(d=>{setMeta(d);setSemester(d.semesters.find(x=>x.aktif)?.id??d.semesters[0]?.id??"");setKelas(d.kelas[0]?.id??"")}).catch(e=>setError(e instanceof Error?e.message:"Referensi tidak tersedia"))},[user]);
 useEffect(()=>{
  setLoaded(false);setRows([]);setEntry({});
  if(!kelas||!semester||!tanggal)return;
  let alive=true;setBusy(true);setError("");
  const q=new URLSearchParams({kelas_id:kelas,semester_id:semester,tanggal:tanggal});
  void api<{items:RecordItem[]}>("/api/pembelajaran/daftar-hadir?"+q.toString()).then(data=>{
   if(!alive)return;setRows(data.items);
   setEntry(Object.fromEntries(data.items.map(row=>[row.id,{status:row.status??"",catatan:row.catatan??""}])));
   setLoaded(true);
  }).catch(e=>{if(alive)setError(e instanceof Error?e.message:"Daftar hadir gagal dimuat")}).finally(()=>{if(alive)setBusy(false)});
  return()=>{alive=false};
 },[kelas,semester,tanggal,reload]);
 async function submit(e:FormEvent){
  e.preventDefault();
  const items=rows.filter(p=>entry[p.id]?.status).map(p=>({santri_id:p.id,status:entry[p.id].status,catatan:entry[p.id].catatan??""}));
  if(!items.length){notify("Tidak ada presensi untuk disimpan");return}
  setBusy(true);setError("");
  try{const result=await api<{saved:number}>("/api/pembelajaran/daftar-hadir",{method:"POST",body:JSON.stringify({kelas_id:kelas,semester_id:semester,tanggal,items})});
   notify(result.saved+" presensi tersimpan");setReload(x=>x+1)}
  catch(e){setError(e instanceof Error?e.message:"Presensi gagal disimpan")}
  finally{setBusy(false)}
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","operator","asatidz"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 const count=rows.filter(x=>entry[x.id]?.status).length;
 return <section className="page school-page">
  <div className="section-head"><div><h1>Presensi Harian</h1></div><Link href="/pembelajaran/rekap" className="btn outline sm">Lihat Rekap</Link></div>
  <div className="school-toolbar">
   <label className="school-filter">Semester<select value={semester} onChange={e=>setSemester(e.target.value)}><option value="">Pilih…</option>{(meta?.semesters??[]).map(s=><option value={s.id} key={s.id}>Semester {s.nomor} · {s.tahun_ajaran}</option>)}</select></label>
   <label className="school-filter">Kelas<select value={kelas} onChange={e=>setKelas(e.target.value)}><option value="">Pilih…</option>{(meta?.kelas??[]).map(k=><option value={k.id} key={k.id}>{k.nama} ({k.jenjang_id})</option>)}</select></label>
   <label className="school-filter">Tanggal<input type="date" value={tanggal} onChange={e=>setTanggal(e.target.value)}/></label>
  </div>
  {error?<p role="alert" className="alert">{error}</p>:null}
  {loaded?<form onSubmit={e=>void submit(e)}>
   <div className="school-panel">
    <div className="section-head"><div><h2>Daftar Hadir</h2><p className="learning-hint">{rows.length} santri · {count} telah ditandai</p></div>
     <button type="button" className="btn outline sm" disabled={!rows.length||busy} onClick={()=>setEntry(v=>Object.fromEntries(rows.map(p=>[p.id,{status:"Hadir",catatan:v[p.id]?.catatan??""}])))}>Tandai Semua Hadir</button>
    </div>
    <div className="table-shell" tabIndex={0} role="region" aria-label="Presensi harian">
     <table className="data school-table"><thead><tr><th className="col-no">No.</th><th>NIS</th><th>Nama Santri</th><th>Kehadiran</th><th>Catatan</th></tr></thead><tbody>
      {rows.map((p,i)=><tr key={p.id}><td>{i+1}</td><td>{p.nis??"—"}</td><td>{p.nama}</td>
       <td><select aria-label={"Kehadiran "+p.nama} value={entry[p.id]?.status??""} onChange={e=>setEntry(v=>({...v,[p.id]:{status:e.target.value,catatan:v[p.id]?.catatan??""}}))}>
        <option value="">Belum dicatat</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></td>
       <td><input aria-label={"Catatan "+p.nama} maxLength={400} value={entry[p.id]?.catatan??""} onChange={e=>setEntry(v=>({...v,[p.id]:{status:v[p.id]?.status??"",catatan:e.target.value}}))}/></td></tr>)}
      {rows.length===0?<tr><td colSpan={5}>Belum ada santri terdaftar pada kelas dan semester ini.</td></tr>:null}
     </tbody></table>
    </div>
    <div className="dialog-actions"><button type="submit" className="btn" disabled={busy||count===0}>{busy?"Menyimpan…":"Simpan Presensi"}</button></div>
   </div>
  </form>:busy?<div className="school-panel">Memuat daftar hadir…</div>:null}
 </section>;
}
