"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
import {ADMIN_LINKS} from "@/lib/administrasi-ui";
import {useAuth} from "./Providers";
type Counts={diajukan:number;diverifikasi:number;diterima:number;surat_terbit:number;arsip:number};
export function AdministrationHome(){
 const {user,loading}=useAuth(),[data,setData]=useState<Counts|null>(null),[error,setError]=useState("");
 useEffect(()=>{if(!user||!["admin","kepala_madrasah","operator"].includes(user.role))return;void api<{summary:Counts}>("/api/administrasi/dashboard").then(r=>setData(r.summary)).catch(e=>setError(e instanceof Error?e.message:"Ringkasan gagal dimuat"))},[user]);
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","operator"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <div className="section-head"><div><h1>Administrasi & PPDB</h1></div><Link className="btn outline sm" href="/administrasi/pendaftaran">Kelola Pendaftaran</Link></div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  <div className="school-kpis">
   {[["Diajukan",data?.diajukan??0],["Diverifikasi",data?.diverifikasi??0],["Santri Diterima",data?.diterima??0],["Surat Terbit",data?.surat_terbit??0],["Arsip",data?.arsip??0]].map(([label,n])=>
    <div className="school-kpi" key={String(label)}><span>{label}</span><strong>{n}</strong></div>)}
  </div>
  <section className="school-panel learning-panel"><h2>Menu Administrasi</h2><div className="exam-nav-grid">{ADMIN_LINKS.filter(x=>x.href!=="/administrasi").map(x=><Link href={x.href} key={x.href}>{x.label}</Link>)}</div></section>
 </section>;
}
