"use client";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useEffect,useState,type ReactNode} from "react";
import {api} from "@/lib/api";
import {Providers,useAuth} from "./Providers";

import {RoleSwitcher} from "./RoleSwitcher";
import {canOpen} from "@/lib/page-access";
const ROLE_LABEL:Record<string,string>={admin:"Administrator",kepala_madrasah:"Kepala Madrasah",operator:"Operator",bendahara:"Bendahara",asatidz:"Asatidz",wali:"Wali Santri"};
type NavigationItem={label:string;href:string;roles:string[];glyph:string};
const groups:{label:string;items:NavigationItem[]}[]=[
 {label:"BERANDA",items:[
  {label:"Dashboard",href:"/",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"dashboard"}
 ]},
 {label:"DATA MADRASAH",items:[
  {label:"Santri",href:"/master/santri",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"users"},
  {label:"Wali Santri",href:"/master/wali",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"users"},
  {label:"Asatidz",href:"/master/asatidz",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"users"},
  {label:"Kelas",href:"/master/kelas",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"grid"},
  {label:"Riwayat Pendidikan",href:"/master/riwayat",roles:["admin","kepala_madrasah","operator"],glyph:"history"}
 ]},
 {label:"AKADEMIK",items:[
  {label:"Mata Pelajaran",href:"/akademik/mata-pelajaran",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"book"},
  {label:"Kurikulum",href:"/akademik/kurikulum",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"book"},
  {label:"Alokasi Mapel",href:"/akademik/alokasi-mapel",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"grid"},
  {label:"Jadwal",href:"/akademik/jadwal",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"calendar"},
  {label:"Kalender",href:"/akademik/kalender",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"calendar"},
  {label:"Tahun Ajaran",href:"/akademik/tahun-ajaran",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"calendar"},
  {label:"Semester",href:"/akademik/semester",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"book"}
 ]},
 {label:"UJIAN & HASIL BELAJAR",items:[
  {label:"Ujian",href:"/ujian",roles:["admin","kepala_madrasah","operator"],glyph:"exam"},
  {label:"Input Nilai",href:"/ujian/publikasi",roles:["asatidz"],glyph:"exam"},
  {label:"Input Nilai & Publikasi",href:"/ujian/publikasi",roles:["admin","kepala_madrasah","operator"],glyph:"exam"},
  {label:"Kode Akses Santri",href:"/ujian/kode-akses",roles:["admin","kepala_madrasah"],glyph:"report"},
  {label:"Leger & Rapor",href:"/rapor",roles:["admin","kepala_madrasah","operator"],glyph:"report"}
 ]},
 {label:"PEMBELAJARAN",items:[
  {label:"Ringkasan Pembelajaran",href:"/pembelajaran",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"dashboard"},
  {label:"Presensi Harian",href:"/pembelajaran/presensi",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"calendar"},
  {label:"Jurnal Mengajar",href:"/pembelajaran/jurnal",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"book"},
  {label:"Capaian Santri",href:"/pembelajaran/capaian",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"report"},
  {label:"Pembinaan & Prestasi",href:"/pembelajaran/catatan",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"history"},
  {label:"Rekap Perkembangan",href:"/pembelajaran/rekap",roles:["admin","kepala_madrasah","operator","asatidz"],glyph:"grid"}
 ]},
 {label:"KEUANGAN",items:[
  {label:"Ringkasan Keuangan",href:"/keuangan",roles:["admin","bendahara","kepala_madrasah"],glyph:"dashboard"},
  {label:"Buku Kas & Bank",href:"/keuangan/transaksi",roles:["admin","bendahara","kepala_madrasah"],glyph:"report"},
  {label:"Tagihan & Iuran",href:"/keuangan/tagihan",roles:["admin","bendahara","kepala_madrasah"],glyph:"report"},
  {label:"Bisyarah Asatidz",href:"/keuangan/bisyarah",roles:["admin","bendahara","kepala_madrasah"],glyph:"users"},
  {label:"Anggaran",href:"/keuangan/anggaran",roles:["admin","bendahara","kepala_madrasah"],glyph:"grid"},
  {label:"Bagan Akun",href:"/keuangan/akun",roles:["admin","bendahara","kepala_madrasah"],glyph:"book"},
  {label:"Anggaran Kegiatan",href:"/keuangan/kegiatan",roles:["admin","bendahara","kepala_madrasah"],glyph:"calendar"}
 ]},
 {label:"ADMINISTRASI",items:[
  {label:"Ringkasan Administrasi",href:"/administrasi",roles:["admin","operator","kepala_madrasah"],glyph:"dashboard"},
  {label:"PPDB & Pendaftaran",href:"/administrasi/pendaftaran",roles:["admin","operator","kepala_madrasah"],glyph:"users"},
  {label:"Surat Madrasah",href:"/administrasi/surat",roles:["admin","operator","kepala_madrasah"],glyph:"report"},
  {label:"Arsip",href:"/administrasi/arsip",roles:["admin","operator","kepala_madrasah"],glyph:"history"}
 ]},
 {label:"PORTAL WALI",items:[
  {label:"Portal Wali Santri",href:"/portal",roles:["wali"],glyph:"users"}
 ]},
 {label:"PENGATURAN",items:[
  {label:"Jenjang Ula & Wustho",href:"/pengaturan/jenjang",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"],glyph:"settings"},
  {label:"Profil Madrasah",href:"/pengaturan/profil",roles:["admin","kepala_madrasah"],glyph:"settings"},
  {label:"Jabatan Organisasi",href:"/master/jabatan-organisasi",roles:["admin","kepala_madrasah","operator"],glyph:"users"},
  {label:"Pengguna",href:"/pengguna",roles:["admin"],glyph:"users"},
  {label:"Log Aktivitas",href:"/aktivitas",roles:["admin"],glyph:"history"},
  {label:"Wali Kelas",href:"/pembelajaran/penugasan",roles:["admin","kepala_madrasah"],glyph:"calendar"},
  {label:"Hubungkan Akun",href:"/pengguna#hubungkan",roles:["admin"],glyph:"users"}
 ]}
];
function NavGlyph({name}:{name:string}){
 const common={fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 let paths:ReactNode;
 switch(name){
  case "dashboard":paths=<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>;break;
  case "users":paths=<><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1.5A5.5 5.5 0 0 1 9 13a5.5 5.5 0 0 1 5.5 5.5V20M17 5.3a3 3 0 0 1 0 5.6M17 14a5 5 0 0 1 3.5 4.8V20"/></>;break;
  case "book":paths=<><path d="M12 6.2C9.8 4.6 6.8 4 3 4v15c3.8 0 6.8.6 9 2 2.2-1.4 5.2-2 9-2V4c-3.8 0-6.8.6-9 2.2ZM12 6v15"/></>;break;
  case "grid":paths=<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/></>;break;
  case "calendar":paths=<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3"/></>;break;
  case "exam":paths=<><path d="M8 3h8l4 4v14H4V3h4M15 3v5h5M8 13h8M8 17h6"/></>;break;
  case "report":paths=<><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M9 13h6M9 17h7"/></>;break;
  case "history":paths=<><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></>;break;
  case "menu":paths=<><path d="M4 6h16M4 12h16M4 18h16"/></>;break;
  case "logout":paths=<><path d="M10 4H5v16h5M10 12h11M17 8l4 4-4 4"/></>;break;
  default:paths=<><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></>;
 }
 return <svg className="diniyah-nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...common}>{paths}</svg>;
}
function Brand(){return <Link href="/" className="diniyah-brand"><img src="/api/madrasah/logo" alt="Logo Madrasah Diniyah Bani Husen"/><span><strong>Madrasah Diniyah</strong><small>Bani Husen · Pangandaran</small></span></Link>;}
function Navigation({children}:{children:ReactNode}){
 const {user,loading,setUser}=useAuth(),router=useRouter(),path=usePathname();
 const [open,setOpen]=useState(false);
 useEffect(()=>{setOpen(false)},[path]);
 useEffect(()=>{const handler=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false)};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler)},[]);
 const visible=groups.map(group=>({...group,items:group.items.filter(item=>user&&item.roles.includes(user.role)&&canOpen(user.role,item.href))})).filter(group=>group.items.length);
 const quickNavigation=[
  {label:"Beranda",href:"/",glyph:"dashboard",roles:["admin","kepala_madrasah","operator","bendahara","asatidz","wali"]},
  {label:"Santri",href:"/master/santri",glyph:"users",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
  {label:"Akademik",href:"/akademik/mata-pelajaran",glyph:"book",roles:["admin","kepala_madrasah","operator","bendahara","asatidz"]},
  {label:"Ujian",href:"/ujian",glyph:"exam",roles:["admin","kepala_madrasah","operator"]},
  {label:"Nilai",href:"/ujian/publikasi",glyph:"exam",roles:["asatidz"]}
 ].filter(item=>user&&item.roles.includes(user.role)&&canOpen(user.role,item.href));
 const currentMobileTab=path==="/"?"Beranda":path.startsWith("/master/santri")?"Santri":path.startsWith("/akademik/")?"Akademik":path.startsWith("/ujian")||path.startsWith("/rapor")?(user?.role==="asatidz"?"Nilai":"Ujian"):"Lainnya";
 const current=visible.flatMap(group=>group.items).find(item=>item.href===path)??visible.flatMap(group=>group.items).find(item=>item.href!=="/"&&path.startsWith(item.href+"/"));
 async function logout(){try{await api("/api/keluar",{method:"POST"})}finally{setUser(null);setOpen(false);router.push("/masuk");}}
 return <div className={"diniyah-layout"+(user?" is-authenticated":" is-guest")}>
  <a className="skip" href="#isi">Lewati ke konten utama</a>
  {user?<><button type="button" className={"diniyah-scrim"+(open?" open":"")} aria-label="Tutup navigasi" aria-hidden={!open} tabIndex={open?0:-1} onClick={()=>setOpen(false)}/>
   <aside className={"diniyah-sidebar"+(open?" open":"")} id="diniyah-navigation" aria-label="Navigasi aplikasi">
    <div className="diniyah-side-brand"><Brand/><button type="button" className="diniyah-side-close" aria-label="Tutup menu" onClick={()=>setOpen(false)}>×</button></div>
    <RoleSwitcher/><nav className="diniyah-side-nav" aria-label="Menu utama">
     {visible.map(group=><section key={group.label} className="diniyah-nav-group" aria-label={group.label}>
      <h2>{group.label}</h2>
      {group.items.map(item=><Link href={item.href} key={item.href} className="diniyah-nav-link" aria-current={current?.href===item.href?"page":undefined} onClick={()=>setOpen(false)}><NavGlyph name={item.glyph}/><span>{item.label}</span></Link>)}
     </section>)}
    </nav>
    <div className="diniyah-side-bottom"><span className="diniyah-sidebar-avatar">{(user.displayName||"P").slice(0,1).toUpperCase()}</span><div className="diniyah-side-user"><strong>{user.displayName}</strong><small>{ROLE_LABEL[user.role]??user.role}</small></div><button type="button" className="diniyah-logout" title="Keluar" aria-label="Keluar dari akun" onClick={()=>void logout()}><NavGlyph name="logout"/></button></div>
   </aside></>:null}
  <div className="diniyah-workspace">
   <header className="diniyah-topbar">
    {user?<><div className="diniyah-topbar-left"><button className="diniyah-hamburger" type="button" aria-label={open?"Tutup menu":"Buka menu"} aria-controls="diniyah-navigation" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span/><span/><span/></button><div className="diniyah-page-location"><small>Administrasi Madrasah</small><strong>{current?.label??"Madrasah Diniyah"}</strong></div></div><div className="diniyah-topbar-right"><span className="diniyah-status-dot" aria-hidden="true"/><span className="diniyah-topbar-role">{ROLE_LABEL[user.role]??user.role}</span><span className="diniyah-topbar-avatar" title={user.displayName}>{(user.displayName||"P").slice(0,1).toUpperCase()}</span></div></>:
     <><Brand/>{!loading&&path!=="/masuk"?<Link href="/masuk" className="btn sm">Masuk</Link>:null}</>}
   </header>
   <main id="isi" className="diniyah-main">{children}</main>
   <footer className="school-footer">© Madrasah Diniyah Bani Husen Pangandaran · Sistem Administrasi Pendidikan</footer>
   {user?<nav className="diniyah-bottom-nav" aria-label="Navigasi utama ponsel">
    {quickNavigation.map(item=><Link key={item.href} href={item.href} className="diniyah-bottom-item" aria-current={!open&&currentMobileTab===item.label?"page":undefined} onClick={()=>setOpen(false)}><span className="diniyah-bottom-icon"><NavGlyph name={item.glyph}/></span><span className="diniyah-bottom-label">{item.label}</span></Link>)}
    <button type="button" className="diniyah-bottom-item" aria-label="Lainnya: buka semua menu" aria-expanded={open} aria-controls="diniyah-navigation" aria-current={open||currentMobileTab==="Lainnya"?"page":undefined} onClick={()=>setOpen(value=>!value)}><span className="diniyah-bottom-icon"><NavGlyph name="menu"/></span><span className="diniyah-bottom-label">Lainnya</span></button>
   </nav>:null}
  </div>
 </div>;
}
export function Shell({children}:{children:ReactNode}){const path=usePathname();if(path==="/hasil-ujian")return <>{children}</>;return <Providers><Navigation>{children}</Navigation></Providers>;}
