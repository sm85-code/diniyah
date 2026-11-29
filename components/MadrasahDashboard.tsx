"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {useAuth} from "./Providers";
type Summary={santri:number;asatidz:number;wali:number;kelas:number;terdaftar:number;tahun_ajaran:string|null;semester:number|null};
export function MadrasahDashboard(){
 const {user}=useAuth(),[data,setData]=useState<Summary|null>(null),[error,setError]=useState("");
 useEffect(()=>{void api<{summary:Summary}>("/api/madrasah/dashboard").then(r=>setData(r.summary)).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat."));},[]);
 const cards=[["Santri aktif",data?.santri??0,"/master/santri"],["Asatidz aktif",data?.asatidz??0,"/master/asatidz"],["Wali santri",data?.wali??0,"/master/wali"],["Kelas aktif",data?.kelas??0,"/master/kelas"]];
 return <section className="page school-page">
  <div className="school-welcome"><div><p className="school-eyebrow">SISTEM INFORMASI MADRASAH DINIYAH</p><h1>Dashboard</h1>
   <p className="lede">Selamat datang, {user?.displayName??"Pengguna"}. Kelola Ula dan Wustho dari satu tempat.</p></div>
   <div className="school-term">Tahun ajaran: <strong>{data?.tahun_ajaran??"Belum ditetapkan"}</strong><span> · Semester {data?.semester??"—"}</span></div>
  </div>
  {error?<p className="alert">{error}</p>:null}
  <div className="school-kpis">{cards.map(([label,count,url])=><Link key={String(label)} href={String(url)} className="school-kpi">
   <span>{label}</span><strong>{data?Number(count).toLocaleString("id-ID"):"—"}</strong><small>Lihat data</small>
  </Link>)}</div>
  <div className="school-panels">
   <div className="school-panel"><h2>Administrasi</h2><p>Kelola identitas santri, wali santri, tenaga pendidik, dan hubungan keluarganya.</p>
    <div className="school-quicklinks"><Link href="/master/santri">Data Santri</Link><Link href="/master/wali">Data Wali</Link><Link href="/master/asatidz">Data Asatidz</Link></div></div>
   <div className="school-panel"><h2>Akademik</h2><p>Susun kelas untuk jenjang Ula dan Wustho. Catat perpindahan kelas tanpa menghapus riwayat sebelumnya.</p>
    <div className="school-quicklinks"><Link href="/master/kelas">Kelas</Link><Link href="/master/riwayat">Riwayat Pendidikan</Link><Link href="/akademik/tahun-ajaran">Tahun Ajaran</Link></div></div>
  </div>
  <p className="school-footnote">Data pada dashboard berasal dari database Diniyah. Fitur ujian, rapor, dan keuangan akan ditambahkan pada plan berikutnya.</p>
 </section>;
}
