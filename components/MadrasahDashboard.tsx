"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {useAuth} from "./Providers";
import {canOpen} from "@/lib/page-access";

type Summary={santri:number;asatidz:number;wali:number;kelas:number;terdaftar:number;tahun_ajaran:string|null;semester:number|null};

function StatIcon({name}:{name:string}){
 const base={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.7,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const};
 if(name==="santri")return <svg {...base}><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-2a5.5 5.5 0 0 1 11 0v2M17 5.5a3 3 0 0 1 0 5M17 13.5c2.5.4 4 2.2 4 4.5V20"/></svg>;
 if(name==="asatidz")return <svg {...base}><path d="M4 4.5h16v12H4zM8 20h8M12 16.5V20M8 9h8M8 12h5"/></svg>;
 if(name==="wali")return <svg {...base}><path d="M12 21s-8-4.8-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6.2-8 11-8 11Z"/><path d="M9.5 12h5"/></svg>;
 return <svg {...base}><path d="M3 5.5 12 2l9 3.5V20H3zM3 9h18M8 20v-7h8v7M8 6h.01M12 6h.01M16 6h.01"/></svg>;
}
const quickSections=[
 {title:"Administrasi Madrasah",description:"Kelola data induk dan hubungan keluarga santri.",links:[["Data Santri","/master/santri"],["Wali Santri","/master/wali"],["Asatidz","/master/asatidz"]]},
 {title:"Kegiatan Akademik",description:"Atur kegiatan belajar dan riwayat pendidikan.",links:[["Kelas","/master/kelas"],["Tahun Ajaran","/akademik/tahun-ajaran"],["Riwayat Pendidikan","/master/riwayat"]]}
];
export function MadrasahDashboard(){
 const {user}=useAuth(),[data,setData]=useState<Summary|null>(null),[error,setError]=useState("");
 useEffect(()=>{void api<{summary:Summary}>("/api/madrasah/dashboard").then(r=>setData(r.summary)).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat."));},[]);
 const cards=[
  {label:"Santri Aktif",count:data?.santri,href:"/master/santri",icon:"santri",caption:"Peserta didik"},
  {label:"Asatidz Aktif",count:data?.asatidz,href:"/master/asatidz",icon:"asatidz",caption:"Tenaga pendidik"},
  {label:"Wali Santri",count:data?.wali,href:"/master/wali",icon:"wali",caption:"Data keluarga"},
  {label:"Kelas Aktif",count:data?.kelas,href:"/master/kelas",icon:"kelas",caption:"Rombongan belajar"}
 ];
 return <section className="page school-page dashboard-page">
  <div className="school-welcome">
   <div className="school-welcome-copy"><svg className="clay-book" viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M3 8Q15 5 24 14Q33 5 45 8V37Q33 34 24 42Q15 34 3 37Z" stroke="#b99245" strokeWidth="2.5"/><path d="M6 5Q17 5 24 13Q31 5 42 5V33Q31 33 24 40Q17 33 6 33ZM24 13V40" stroke="#173b60" strokeWidth="2.5"/></svg><span className="clay-institution">Administrasi Madrasah Diniyah</span><span className="clay-school-name">Madrasah Diniyah Bani Husen</span><span className="clay-divider" aria-hidden="true">✿</span><p className="school-eyebrow">PORTAL ADMINISTRASI PENDIDIKAN</p><h1>Assalamu’alaikum, <span>{user?.displayName??"Selamat datang"}.</span></h1><p className="lede">Kelola kegiatan Madrasah Diniyah Bani Husen dalam satu ruang kerja.</p></div>
   <div className="school-term"><span className="clay-term-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/></svg></span><div className="clay-year"><span>Tahun ajaran berjalan</span><strong>{data?.tahun_ajaran??"Belum ditetapkan"}</strong></div><small className="clay-semester"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Semester {data?.semester??"—"}</small></div>
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  <div className="school-section-title"><div><p className="school-eyebrow">IKHTISAR MADRASAH</p><h2>Informasi Utama</h2></div></div>
  <div className="school-kpis">{cards.map(card=><Link key={card.href} href={card.href} className="school-kpi" data-stat={card.icon} aria-label={card.label+": lihat rincian"}>
   <div className="school-kpi-head"><span>{card.label}</span><span className="school-kpi-icon"><StatIcon name={card.icon}/></span></div>
   <strong>{data?Number(card.count??0).toLocaleString("id-ID"):"—"}</strong>
   <div className="school-kpi-foot"><small>{card.caption}</small><span aria-hidden="true">↗</span></div>
  </Link>)}</div>
  <div className="school-section-title school-section-title-secondary"><div><p className="school-eyebrow">AKSES CEPAT</p><h2>Pengelolaan Madrasah</h2></div></div>
  <div className="school-panels">{quickSections.map(section=><div key={section.title} className="school-panel">
   <h2>{section.title}</h2><p>{section.description}</p><div className="school-quicklinks">{section.links.filter(([,href])=>canOpen(user?.role,href)).map(([label,href])=><Link key={href} href={href}>{label}<span aria-hidden="true">↗</span></Link>)}</div>
  </div>)}</div>
 </section>;
}