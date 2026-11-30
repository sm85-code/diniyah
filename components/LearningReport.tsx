"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
import {useAuth,useToast} from "./Providers";
type Row={id:string;[key:string]:any};
type Meta={semesters:Row[];kelas:Row[]};
type Person={santri_id:string;nama:string;nis:string|null;dicatat:number;hadir:number;sakit:number;izin:number;alpa:number};
type Recap={kelas:{nama:string;jenjang_id:string};semester:Row;mulai:string;selesai:string;hari_tercatat:number;jumlah_jurnal:number;peserta:Person[];capaian:{bidang:string;n:number}[];catatan:{kategori:string;n:number}[]};
type StudentReport={santri:{nama:string;nis:string|null};kehadiran:{status:string;jumlah:number}[];capaian:Row[];catatan:Row[]};
export function LearningReport(){
 const {user,loading}=useAuth(),toast=useToast();
 const [meta,setMeta]=useState<Meta|null>(null),[semester,setSemester]=useState(""),[kelas,setKelas]=useState("");
 const [begin,setBegin]=useState(""),[end,setEnd]=useState(""),[data,setData]=useState<Recap|null>(null);
 const [detail,setDetail]=useState<StudentReport|null>(null),[student,setStudent]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{if(!user)return;void api<Meta>("/api/pembelajaran/meta").then(m=>{
  setMeta(m);setSemester(m.semesters.find(x=>x.aktif)?.id??m.semesters[0]?.id??"");setKelas(m.kelas[0]?.id??"")
 }).catch(e=>setError(e instanceof Error?e.message:"Data referensi tidak tersedia"))},[user]);
 useEffect(()=>{
  setData(null);setDetail(null);setStudent("");
  if(!semester||!kelas)return;
  let alive=true;setBusy(true);setError("");
  const q=new URLSearchParams({semester_id:semester,kelas_id:kelas});
  if(begin)q.set("mulai",begin);if(end)q.set("selesai",end);
  void api<Recap>("/api/pembelajaran/rekap?"+q.toString()).then(r=>{if(alive)setData(r)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:"Gagal memuat rekap")}).finally(()=>{if(alive)setBusy(false)});
  return()=>{alive=false};
 },[semester,kelas,begin,end]);
 useEffect(()=>{
  setDetail(null);if(!student||!semester||!kelas)return;
  let alive=true;
  const q=new URLSearchParams({semester_id:semester,kelas_id:kelas});
  void api<StudentReport>("/api/pembelajaran/profil/"+student+"?"+q.toString()).then(v=>{if(alive)setDetail(v)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:"Gagal memuat perkembangan")});
  return()=>{alive=false}
 },[student,semester,kelas]);
 async function excel(){
  const q=new URLSearchParams({semester_id:semester,kelas_id:kelas,xlsx:"1"});
  if(begin)q.set("mulai",begin);if(end)q.set("selesai",end);
  try{
   const response=await fetch("/api/pembelajaran/rekap?"+q.toString());
   if(!response.ok)throw new Error("Ekspor gagal");
   const url=URL.createObjectURL(await response.blob());
   const link=document.createElement("a");link.href=url;link.download="rekap-pembelajaran-diniyah.xlsx";link.click();URL.revokeObjectURL(url);
  }catch(e){toast(e instanceof Error?e.message:"Ekspor gagal")}
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","operator","asatidz"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page learning-report">
  <div className="section-head"><div><h1>Rekap Perkembangan</h1></div><div className="school-toolbar-actions"><Link href="/pembelajaran" className="btn outline sm">Pembelajaran</Link>
   <button className="btn outline sm" type="button" disabled={!data} onClick={()=>void excel()}>Ekspor Excel</button>
   <button className="btn outline sm" type="button" disabled={!data} onClick={()=>window.print()}>Cetak</button></div></div>
  <div className="school-toolbar learning-print-filters">
   <label className="school-filter">Semester<select value={semester} onChange={e=>setSemester(e.target.value)}><option value="">Pilih…</option>{(meta?.semesters??[]).map(s=><option value={s.id} key={s.id}>Semester {s.nomor} · {s.tahun_ajaran}</option>)}</select></label>
   <label className="school-filter">Kelas<select value={kelas} onChange={e=>setKelas(e.target.value)}><option value="">Pilih…</option>{(meta?.kelas??[]).map(k=><option value={k.id} key={k.id}>{k.nama} ({k.jenjang_id})</option>)}</select></label>
   <label className="school-filter">Dari<input type="date" value={begin} onChange={e=>setBegin(e.target.value)}/></label>
   <label className="school-filter">Sampai<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {busy?<div className="school-panel">Memuat laporan…</div>:null}
  {data?<><div className="school-kpis">
   {[["Hari Tercatat",data.hari_tercatat],["Jurnal Mengajar",data.jumlah_jurnal],
    ["Capaian Santri",data.capaian.reduce((n,r)=>n+Number(r.n),0)],["Catatan Pembinaan",data.catatan.reduce((n,r)=>n+Number(r.n),0)]].map(([text,num])=>
    <div className="school-kpi" key={String(text)}><span>{text}</span><strong>{num}</strong></div>)}
  </div>
  <section className="school-panel"><h2>Presensi Harian · {data.kelas.nama}</h2><p className="learning-hint">Jumlah kehadiran dihitung dari tanggal yang sudah dicatat, bukan seluruh hari kalender.</p>
   <div className="table-shell" role="region" tabIndex={0} aria-label="Rekap kehadiran">
    <table className="data school-table"><thead><tr><th className="col-no">No.</th><th>Nama Santri</th><th>Hari Dicatat</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>Persentase Hadir</th><th>Aksi</th></tr></thead><tbody>
    {data.peserta.map((p,i)=><tr key={p.santri_id}><td>{i+1}</td><td>{p.nama}</td><td>{p.dicatat}</td><td>{p.hadir}</td><td>{p.sakit}</td><td>{p.izin}</td><td>{p.alpa}</td>
     <td>{p.dicatat?Math.round(10000*p.hadir/p.dicatat)/100+"%":"—"}</td>
     <td><button className="btn outline sm learning-no-print" type="button" onClick={()=>setStudent(p.santri_id)}>Perkembangan</button></td></tr>)}
    {data.peserta.length===0?<tr><td colSpan={9}>Belum ada santri yang tercatat di kelas pada tahun ajaran ini.</td></tr>:null}
    </tbody></table></div>
  </section>
  <div className="grid-two learning-summary">
   <section className="school-panel"><h2>Capaian Pembelajaran</h2><div className="table-shell"><table className="data school-table"><thead><tr><th>Bidang</th><th>Catatan</th></tr></thead><tbody>
   {data.capaian.map(x=><tr key={x.bidang}><td>{x.bidang}</td><td>{x.n}</td></tr>)}{!data.capaian.length?<tr><td colSpan={2}>Belum ada capaian.</td></tr>:null}</tbody></table></div></section>
   <section className="school-panel"><h2>Catatan Kesiswaan</h2><div className="table-shell"><table className="data school-table"><thead><tr><th>Kategori</th><th>Jumlah</th></tr></thead><tbody>
   {data.catatan.map(x=><tr key={x.kategori}><td>{x.kategori}</td><td>{x.n}</td></tr>)}{!data.catatan.length?<tr><td colSpan={2}>Belum ada catatan.</td></tr>:null}</tbody></table></div></section>
  </div>
  {detail?<section className="school-panel learning-profile"><h2>Perkembangan · {detail.santri.nama}</h2>
   <p><strong>Kehadiran:</strong> {detail.kehadiran.map(x=>x.status+" "+x.jumlah).join(" · ")||"Belum dicatat"}</p>
   <h3>Riwayat Capaian</h3><div className="table-shell"><table className="data school-table"><thead><tr><th>Tanggal</th><th>Bidang</th><th>Target</th><th>Hasil</th><th>Perkembangan</th></tr></thead><tbody>
   {detail.capaian.map((x,i)=><tr key={i}><td>{String(x.tanggal).slice(0,10)}</td><td>{x.bidang}</td><td>{x.target}</td><td>{x.capaian}</td><td>{x.perkembangan}</td></tr>)}
   {!detail.capaian.length?<tr><td colSpan={5}>Belum ada capaian.</td></tr>:null}</tbody></table></div>
   <h3>Riwayat Pembinaan / Prestasi</h3><div className="table-shell"><table className="data school-table"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th>Tindak Lanjut</th><th>Status</th></tr></thead><tbody>
   {detail.catatan.map((x,i)=><tr key={i}><td>{String(x.tanggal).slice(0,10)}</td><td>{x.kategori}</td><td>{x.uraian}</td><td>{x.tindak_lanjut}</td><td>{x.status}</td></tr>)}
   {!detail.catatan.length?<tr><td colSpan={5}>Belum ada catatan.</td></tr>:null}</tbody></table></div>
  </section>:null}
  </>:null}
 </section>;
}
