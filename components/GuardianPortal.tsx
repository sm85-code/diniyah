"use client";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {useAuth} from "./Providers";
import {rupiah} from "@/lib/plan6-8-core";
type Row={id:string;[key:string]:any};
type Summary={anak:Row[];jumlah_anak:number;total_tagihan:string;sisa_tagihan:string};
type Detail={santri:Row;riwayat:Row[];presensi:Row[];tagihan:Row[];rapor:Row[];jadwal:Row[];kegiatan:Row[]};
const dt=(x:any)=>x?String(x).slice(0,10):"—";
export function GuardianPortal(){
 const {user,loading}=useAuth(),[overview,setOverview]=useState<Summary|null>(null),[selected,setSelected]=useState("");
 const [detail,setDetail]=useState<Detail|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{if(user?.role!=="wali")return;let live=true;
  void api<Summary>("/api/portal/ringkasan").then(x=>{if(live){setOverview(x);setSelected(x.anak[0]?.id??"")}}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Portal belum dapat dibuka")});
  return()=>{live=false}
 },[user]);
 useEffect(()=>{setDetail(null);if(!selected||user?.role!=="wali")return;let live=true;setBusy(true);setError("");
  void api<Detail>("/api/portal/anak/"+selected).then(x=>{if(live)setDetail(x)}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Detail santri tidak tersedia")}).finally(()=>{if(live)setBusy(false)});
  return()=>{live=false};
 },[selected,user]);
 if(loading)return <section className="page">Memuat…</section>;
 if(user?.role!=="wali")return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page guardian-portal">
  <div className="section-head"><div><h1>Portal Wali Santri</h1></div></div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  <div className="school-kpis">
   <div className="school-kpi"><span>Anak Terhubung</span><strong>{overview?.jumlah_anak??0}</strong></div>
   <div className="school-kpi"><span>Total Tagihan</span><strong>{rupiah(Number(overview?.total_tagihan??0))}</strong></div>
   <div className="school-kpi"><span>Sisa Tagihan</span><strong>{rupiah(Number(overview?.sisa_tagihan??0))}</strong></div>
  </div>
  <div className="school-toolbar"><label className="school-filter">Pilih Anak<select value={selected} onChange={e=>setSelected(e.target.value)}>
   <option value="">Pilih…</option>{overview?.anak.map(row=><option value={row.id} key={row.id}>{row.nama} · {row.kelas??"Belum memiliki kelas"}</option>)}</select></label></div>
  {busy?<div className="school-panel">Memuat data anak…</div>:null}
  {detail?<><section className="school-panel"><h2>Identitas & Pendidikan</h2>
   <p><strong>{detail.santri.nama}</strong> · NIS {detail.santri.nis??"Belum ditetapkan"} · {detail.santri.hubungan}</p>
   <div className="table-shell" role="region" aria-label="Riwayat kelas" tabIndex={0}><table className="data school-table">
    <thead><tr><th>Tahun Ajaran</th><th>Kelas</th><th>Jenjang</th><th>Status</th></tr></thead><tbody>{detail.riwayat.map((r,i)=><tr key={i}><td>{r.tahun_ajaran}</td><td>{r.kelas}</td><td>{String(r.jenjang_id).toUpperCase()}</td><td>{r.status}</td></tr>)}
    {!detail.riwayat.length?<tr><td colSpan={4}>Belum ada riwayat kelas.</td></tr>:null}</tbody></table></div></section>
   <section className="school-panel"><h2>Jadwal Pelajaran Semester Aktif</h2>
    <div className="table-shell" role="region" aria-label="Jadwal pelajaran anak" tabIndex={0}><table className="data school-table">
    <thead><tr><th>Hari</th><th>Mulai</th><th>Selesai</th><th>Mapel</th><th>Asatidz</th></tr></thead><tbody>{detail.jadwal.map((x,i)=><tr key={i}><td>{["","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"][x.hari]??x.hari}</td><td>{String(x.mulai).slice(0,5)}</td><td>{String(x.selesai).slice(0,5)}</td><td>{x.mapel}</td><td>{x.pengajar}</td></tr>)}
    {!detail.jadwal.length?<tr><td colSpan={5}>Belum ada jadwal aktif.</td></tr>:null}</tbody></table></div></section>
   <section className="school-panel"><h2>Kehadiran Harian Terbaru</h2><div className="table-shell" role="region" aria-label="Presensi anak" tabIndex={0}><table className="data school-table">
    <thead><tr><th className="col-no">No.</th><th>Tanggal</th><th>Kehadiran</th></tr></thead><tbody>{detail.presensi.map((r,i)=><tr key={i}><td>{i+1}</td><td>{dt(r.tanggal)}</td><td>{r.status}</td></tr>)}
    {!detail.presensi.length?<tr><td colSpan={3}>Belum ada presensi.</td></tr>:null}</tbody></table></div></section>
   <section className="school-panel"><h2>Tagihan & Pembayaran</h2><div className="table-shell" role="region" aria-label="Tagihan santri" tabIndex={0}><table className="data school-table">
    <thead><tr><th>Tagihan</th><th>Tahun</th><th>Jatuh Tempo</th><th>Nominal</th><th>Terbayar</th><th>Sisa</th></tr></thead><tbody>{detail.tagihan.map(x=><tr key={x.id}><td>{x.nama}</td><td>{x.tahun_ajaran}</td><td>{dt(x.jatuh_tempo)}</td><td>{rupiah(Number(x.nominal))}</td><td>{rupiah(Number(x.terbayar))}</td><td>{rupiah(Number(x.nominal)-Number(x.terbayar))}</td></tr>)}
    {!detail.tagihan.length?<tr><td colSpan={6}>Belum ada tagihan.</td></tr>:null}</tbody></table></div></section>
   <section className="school-panel"><h2>Rapor yang Sudah Disahkan</h2>
    {detail.rapor.map((r,i)=>{const snap=r.snapshot as {mata_pelajaran?:{nama:string;akhir:number|null}[];catatan?:{keputusan:string;saran:string};absensi?:{Hadir?:number;Alpa?:number;Sakit?:number;Izin?:number}}|null;
     return <div className="guardian-rapor" key={i}><div className="section-head"><div><h3>{r.ujian} · Versi {r.versi}</h3><p className="learning-hint">Disahkan {dt(r.disahkan_pada)} · Rata-rata {r.nilai_akhir??"—"}</p></div></div>
      <div className="table-shell" role="region" tabIndex={0} aria-label={"Rapor "+r.ujian}><table className="data school-table"><thead><tr><th className="col-no">No.</th><th>Mata Pelajaran</th><th>Nilai Akhir</th></tr></thead><tbody>{(snap?.mata_pelajaran??[]).map((m,j)=><tr key={j}><td>{j+1}</td><td>{m.nama}</td><td>{m.akhir??"—"}</td></tr>)}
       {!snap?.mata_pelajaran?.length?<tr><td colSpan={3}>Rincian tidak tersedia pada snapshot.</td></tr>:null}</tbody></table></div>
      <p><strong>Keputusan:</strong> {snap?.catatan?.keputusan??"—"}</p><p><strong>Saran:</strong> {snap?.catatan?.saran??"—"}</p>
     </div>})}
    {!detail.rapor.length?<p>Belum ada rapor yang disahkan dan dapat dibagikan.</p>:null}
   </section>
   <section className="school-panel"><h2>Kalender Kegiatan Madrasah</h2><div className="table-shell" role="region" tabIndex={0} aria-label="Kalender kegiatan"><table className="data school-table">
    <thead><tr><th>Kegiatan</th><th>Kategori</th><th>Mulai</th><th>Selesai</th></tr></thead><tbody>{detail.kegiatan.map((x,i)=><tr key={i}><td>{x.judul}</td><td>{x.kategori}</td><td>{dt(x.mulai)}</td><td>{dt(x.selesai)}</td></tr>)}
    {!detail.kegiatan.length?<tr><td colSpan={4}>Belum ada jadwal kegiatan mendatang.</td></tr>:null}</tbody></table></div></section>
  </>:null}
 </section>;
}
