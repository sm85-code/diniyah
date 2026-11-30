"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
import {rupiah} from "@/lib/plan6-8-core";
import {FINANCE_LINKS} from "@/lib/keuangan-ui";
import {useAuth} from "./Providers";
type Row={id:string;[key:string]:any};
type Summary={pemasukan:string;pengeluaran:string;tagihan:string;terbayar:string;sisa_tagihan:string;bisyarah_terutang:string;saldo_kas:Row[];anggaran:Row[];kegiatan:Row[]};
type Meta={tahun:Row[]};
const Rp=(v:unknown)=>rupiah(Number(v??0));
export function FinanceHome(){
 const {user,loading}=useAuth(),[meta,setMeta]=useState<Meta|null>(null),[year,setYear]=useState(""),[data,setData]=useState<Summary|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{if(!user||!["admin","kepala_madrasah","bendahara"].includes(user.role))return;void api<Meta>("/api/keuangan/meta").then(setMeta).catch(e=>setError(e instanceof Error?e.message:"Referensi gagal dimuat"))},[user]);
 useEffect(()=>{if(!user||!["admin","kepala_madrasah","bendahara"].includes(user.role))return;let alive=true;setBusy(true);
  const url="/api/keuangan/dashboard"+(year?"?tahun_ajaran_id="+year:"");
  void api<Summary>(url).then(v=>{if(alive)setData(v)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:"Ringkasan gagal dimuat")}).finally(()=>{if(alive)setBusy(false)});
  return()=>{alive=false}
 },[user,year]);
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","bendahara"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 const metrics=[["Pemasukan",data?.pemasukan],["Pengeluaran",data?.pengeluaran],["Sisa Tagihan",data?.sisa_tagihan],["Bisyarah Terutang",data?.bisyarah_terutang]];
 return <section className="page school-page finance-home">
  <div className="section-head"><div><h1>Keuangan Madrasah</h1></div>
   <div className="school-toolbar-actions"><Link className="btn outline sm" href="/keuangan/transaksi">Buku Kas</Link><Link className="btn outline sm" href="/keuangan/tagihan">Iuran Santri</Link></div></div>
  <div className="school-toolbar"><label className="school-filter">Tahun Ajaran<select value={year} onChange={e=>setYear(e.target.value)}>
   <option value="">Seluruh Tahun</option>{(meta?.tahun??[]).map(x=><option key={x.id} value={x.id}>{x.nama}</option>)}</select></label></div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {busy?<p className="learning-hint">Memuat keuangan…</p>:null}
  <div className="school-kpis">{metrics.map(([label,value])=><div className="school-kpi" key={String(label)}><span>{label}</span><strong>{Rp(value)}</strong></div>)}</div>
  <div className="learning-summary grid-two">
   <section className="school-panel"><h2>Saldo Kas & Bank</h2><div className="table-shell" role="region" aria-label="Saldo kas dan bank" tabIndex={0}>
    <table className="data school-table"><thead><tr><th>Rekening</th><th>Jenis</th><th>Saldo (Rp)</th></tr></thead><tbody>
     {data?.saldo_kas.map(row=><tr key={row.id}><td>{row.kode} · {row.nama}</td><td>{row.jenis}</td><td>{Rp(row.saldo)}</td></tr>)}
     {!data?.saldo_kas.length?<tr><td colSpan={3}>Belum ada akun kas atau bank.</td></tr>:null}
    </tbody></table></div></section>
   <section className="school-panel"><h2>Anggaran vs Realisasi</h2><div className="table-shell" role="region" aria-label="Anggaran dan realisasi" tabIndex={0}>
    <table className="data school-table"><thead><tr><th>Tahun</th><th>Akun</th><th>Anggaran (Rp)</th><th>Realisasi (Rp)</th><th>Selisih (Rp)</th></tr></thead><tbody>
     {data?.anggaran.map(row=><tr key={row.akun_id+"-"+row.tahun_ajaran_id}><td>{meta?.tahun.find(y=>y.id===row.tahun_ajaran_id)?.nama??"—"}</td><td>{row.kode} · {row.nama}</td><td>{Rp(row.anggaran)}</td><td>{Rp(row.realisasi)}</td><td>{Rp(Number(row.anggaran)-Number(row.realisasi))}</td></tr>)}
     {!data?.anggaran.length?<tr><td colSpan={5}>Belum ada anggaran.</td></tr>:null}
    </tbody></table></div></section>
  </div>
  <section className="school-panel"><h2>Anggaran & Realisasi Kegiatan</h2><div className="table-shell" role="region" aria-label="Realisasi kegiatan" tabIndex={0}>
   <table className="data school-table"><thead><tr><th className="col-no">No.</th><th>Kegiatan</th><th>Tanggal</th><th>Anggaran (Rp)</th><th>Belanja (Rp)</th><th>Sisa (Rp)</th></tr></thead><tbody>
    {data?.kegiatan.map((x,i)=><tr key={x.id}><td>{i+1}</td><td>{x.nama}</td><td>{String(x.mulai).slice(0,10)}</td><td>{Rp(x.anggaran)}</td><td>{Rp(x.belanja)}</td><td>{Rp(Number(x.anggaran)-Number(x.belanja))}</td></tr>)}
    {!data?.kegiatan.length?<tr><td colSpan={6}>Belum ada anggaran kegiatan.</td></tr>:null}
   </tbody></table></div></section>
  <section className="school-panel finance-quicklinks"><h2>Menu Keuangan</h2><div className="exam-nav-grid">{FINANCE_LINKS.filter(x=>x.href!=="/keuangan").map(x=><Link href={x.href} key={x.href}>{x.label}</Link>)}</div></section>
 </section>;
}
