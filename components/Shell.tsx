"use client";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useState,type ReactNode} from "react";
import {api} from "@/lib/api";
import {Providers,useAuth} from "./Providers";
import {Icon} from "./Icons";
const ROLE_LABEL:Record<string,string>={admin:"Administrator",kepala_madrasah:"Kepala Madrasah",operator:"Operator",bendahara:"Bendahara",asatidz:"Asatidz",wali:"Wali Santri",bendahara_khataman:"Petugas",bendahara_non_khataman:"Petugas"};
const links=[
 {label:"Dashboard",href:"/",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Santri",href:"/master/santri",roles:["admin","kepala_madrasah","operator","bendahara"]},
 {label:"Wali Santri",href:"/master/wali",roles:["admin","kepala_madrasah","operator"]},
 {label:"Asatidz",href:"/master/asatidz",roles:["admin","kepala_madrasah","operator"]},
 {label:"Kelas",href:"/master/kelas",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Riwayat Pendidikan",href:"/master/riwayat",roles:["admin","kepala_madrasah","operator"]},
 {label:"Mata Pelajaran",href:"/akademik/mata-pelajaran",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Kurikulum",href:"/akademik/kurikulum",roles:["admin","kepala_madrasah","operator","asatidz"]},
 {label:"Alokasi Mapel",href:"/akademik/alokasi-mapel",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Jadwal",href:"/akademik/jadwal",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Kalender",href:"/akademik/kalender",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Tahun Ajaran",href:"/akademik/tahun-ajaran",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Semester",href:"/akademik/semester",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Ujian",href:"/ujian",roles:["admin","kepala_madrasah","operator","asatidz"]},
 {label:"Leger & Rapor",href:"/rapor",roles:["admin","kepala_madrasah","operator","asatidz"]},
 {label:"Jenjang Ula & Wustho",href:"/pengaturan/jenjang",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
 {label:"Profil Madrasah",href:"/pengaturan/profil",roles:["admin","kepala_madrasah"]},
 {label:"Pengguna",href:"/pengguna",roles:["admin"]},
 {label:"Log Aktivitas",href:"/aktivitas",roles:["admin","kepala_madrasah"]}
];
function Navigation(){
 const {user,loading,setUser}=useAuth(),router=useRouter(),path=usePathname();
 const [open,setOpen]=useState(false);
 async function logout(){try{await api("/api/keluar",{method:"POST"});}finally{setUser(null);router.push("/masuk");setOpen(false);}}
 const visible=links.filter(item=>user&&item.roles.includes(user.role));
 return <header className="school-header">
  <a className="skip" href="#isi">Lewati ke isi</a>
  <div className="school-head-inner">
   <div className="school-topline">
    <Link href="/" className="school-brand"><span className="school-brand-icon"><img src="/api/madrasah/logo" alt="" onError={e=>{e.currentTarget.style.display="none";}}/></span>
     <span><strong>Madrasah Diniyah</strong><small>Bani Husen · Pangandaran</small></span></Link>
    <div className="school-account">{!loading&&user?<><span className="school-user">{user.displayName} <small>· {ROLE_LABEL[user.role]??user.role}</small></span>
     <button className="btn outline sm" type="button" onClick={()=>void logout()}>Keluar</button></>:!loading?<Link className="btn sm" href="/masuk">Masuk</Link>:null}
     {user?<button className="school-menu-toggle" type="button" aria-label="Buka navigasi" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span aria-hidden="true">☰</span> Menu</button>:null}
    </div>
   </div>
   {user?<nav className={"school-nav"+(open?" open":"")} aria-label="Navigasi utama">
     {visible.map(item=><Link key={item.href} href={item.href} aria-current={path===item.href?"page":undefined} onClick={()=>setOpen(false)}>{item.label}</Link>)}
   </nav>:null}
  </div>
 </header>;
}
export function Shell({children}:{children:ReactNode}){
 return <Providers><Navigation/><main id="isi">{children}</main><footer className="school-footer">Madrasah Diniyah Bani Husen Pangandaran · Sistem administrasi Ula & Wustho</footer></Providers>;
}
