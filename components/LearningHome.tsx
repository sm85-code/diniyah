"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {api} from "@/lib/api";
import {useAuth} from "./Providers";
import {LEARNING_LINKS} from "@/lib/pembelajaran-ui";
type Row={id:string;[key:string]:any};
export function LearningHome(){
 const {user,loading}=useAuth(),[semester,setSemester]=useState<Row[]>([]),[classes,setClasses]=useState<Row[]>([]),[schedules,setSchedules]=useState<Row[]>([]),[error,setError]=useState("");
 useEffect(()=>{if(!user)return;void api<{semesters:Row[];kelas:Row[];jadwal:Row[]}>("/api/pembelajaran/meta").then(r=>{setSemester(r.semesters);setClasses(r.kelas);setSchedules(r.jadwal)}).catch(e=>setError(e instanceof Error?e.message:"Dashboard gagal dimuat"))},[user]);
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","operator","asatidz"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <div className="section-head"><div><h1>Pembelajaran & Kesantrian</h1></div>
   <Link className="btn outline sm" href="/pembelajaran/rekap">Rekap Perkembangan</Link></div>
  {error?<p className="alert">{error}</p>:null}
  <div className="school-kpis">
   <div className="school-kpi"><span>Kelas Dapat Diakses</span><strong>{classes.length}</strong></div>
   <div className="school-kpi"><span>Jadwal Pembelajaran</span><strong>{schedules.length}</strong></div>
   <div className="school-kpi"><span>Semester Aktif</span><strong>{semester.find(s=>s.aktif)?"Ada":"Belum"}</strong></div>
  </div>
  <section className="school-panel learning-panel"><h2>Menu Pembelajaran</h2>
   <div className="exam-nav-grid">{LEARNING_LINKS.map(link=><Link key={link.href} href={link.href}>{link.label}</Link>)}</div>
  </section>
  {(user.role==="admin"||user.role==="kepala_madrasah")?<section className="school-panel learning-panel"><h2>Pengelolaan</h2>
   <div className="exam-nav-grid"><Link href="/akademik/jadwal">Jadwal Pelajaran (siapa mengajar apa)</Link><Link href="/pembelajaran/penugasan">Wali Kelas</Link>{user.role==="admin"?<Link href="/pengguna#hubungkan">Hubungkan Akun</Link>:null}</div>
  </section>:null}
 </section>;
}
