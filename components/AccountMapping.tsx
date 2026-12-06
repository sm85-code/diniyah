"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {api} from "@/lib/api";
import {useAuth,useConfirm,useToast} from "./Providers";
type Row={id:string;[key:string]:any};
type Meta={asatidz:Row[];wali:Row[];pengguna:Row[]};
type Mapping={user_id:string;asatidz_id?:string;wali_id?:string;display_name:string;username:string;nama:string};
type Group="akun-asatidz"|"akun-wali";
/** Linking a login account to its Asatidz or Wali identity. Shown on Kelola Pengguna (embedded) so accounts and links live in one place. */
export function AccountMapping({embedded=false}:{embedded?:boolean}={}){
 const {user,loading}=useAuth(),confirm=useConfirm(),toast=useToast();
 const [meta,setMeta]=useState<Meta|null>(null),[kind,setKind]=useState<Group>("akun-asatidz");
 const [rows,setRows]=useState<Mapping[]>([]),[account,setAccount]=useState(""),[person,setPerson]=useState("");
 const [error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const pending=useRef(""),box=useRef<HTMLElement>(null);
 const loadMeta=()=>api<Meta>("/api/pembelajaran/meta").then(setMeta).catch(e=>setError(e instanceof Error?e.message:"Akun gagal dimuat"));
 useEffect(()=>{if(user?.role!=="admin")return;void loadMeta()},[user]);
 useEffect(()=>{
  const go=(e:Event)=>{const d=(e as CustomEvent<{user_id:string;role:string}>).detail;if(!d)return;const next:Group=d.role==="wali"?"akun-wali":"akun-asatidz";
   void loadMeta().then(()=>{setPerson("");if(next===kind)setAccount(d.user_id);else{pending.current=d.user_id;setKind(next)}box.current?.scrollIntoView({behavior:"smooth",block:"start"})})};
  window.addEventListener("diniyah:hubungkan",go);return()=>window.removeEventListener("diniyah:hubungkan",go);
 },[kind]);
 useEffect(()=>{if(user?.role!=="admin")return;setAccount(pending.current);pending.current="";setPerson("");void api<{items:Mapping[]}>("/api/pembelajaran/"+kind).then(r=>setRows(r.items)).catch(e=>setError(e instanceof Error?e.message:"Pemetaan gagal dimuat"))},[user,kind,revision]);
 const role=kind==="akun-asatidz"?"asatidz":"wali",list=(kind==="akun-asatidz"?meta?.asatidz:meta?.wali)??[];
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{const payload=kind==="akun-asatidz"?{user_id:account,asatidz_id:person}:{user_id:account,wali_id:person};
   await api("/api/pembelajaran/"+kind,{method:"POST",body:JSON.stringify(payload)});toast("Akun terhubung");setRevision(n=>n+1);window.dispatchEvent(new Event("diniyah:pemetaan-berubah"))}
  catch(e){setError(e instanceof Error?e.message:"Pemetaan gagal disimpan")}
  finally{setBusy(false)}
 }
 async function remove(row:Mapping){
  if(!(await confirm({title:"Lepas Pemetaan Akun?",description:"Akun tetap ada, tetapi hubungan dengan identitas guru/wali dilepas.",confirmLabel:"Lepas",destructive:true})))return;
  try{await api("/api/pembelajaran/"+kind+"/"+row.user_id,{method:"DELETE"});toast("Hubungan dilepas");setRevision(n=>n+1);window.dispatchEvent(new Event("diniyah:pemetaan-berubah"))}
  catch(e){setError(e instanceof Error?e.message:"Tidak bisa menghapus pemetaan")}
 }
 if(loading)return embedded?null:<section className="page">Memuat…</section>;
 if(user?.role!=="admin")return embedded?null:<section className="page"><h1>Akses ditolak</h1></section>;
 return <section ref={box} id="hubungkan" className="page school-page">
  <div className="section-head"><div>{embedded?<h2>Hubungkan Akun</h2>:<h1>Hubungkan Akun</h1>}<p className="lede">Akun Asatidz harus terhubung ke data Asatidz agar bisa membuka jurnal, presensi, dan Input Nilai sesuai Jadwal Pelajaran. Akun Wali dihubungkan ke data Wali Santri.</p></div></div>
  <div className="school-toolbar"><button className={"btn "+(kind==="akun-asatidz"?"":"outline")+" sm"} type="button" onClick={()=>setKind("akun-asatidz")}>Akun Asatidz</button>
   <button className={"btn "+(kind==="akun-wali"?"":"outline")+" sm"} type="button" onClick={()=>setKind("akun-wali")}>Akun Wali</button></div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  <form className="school-panel" onSubmit={e=>void submit(e)}>
   <h2>Hubungkan Akun dengan Identitas {role==="asatidz"?"Asatidz":"Wali Santri"}</h2>
   <div className="school-toolbar">
    <label className="school-filter">Akun Pengguna<select required value={account} onChange={e=>setAccount(e.target.value)}>
      <option value="">Pilih akun…</option>{(meta?.pengguna??[]).filter(u=>u.role===role&&u.active).map(u=><option key={u.id} value={u.id}>{u.display_name} ({u.username})</option>)}</select></label>
    <label className="school-filter">Identitas {role==="asatidz"?"Asatidz":"Wali"}<select required value={person} onChange={e=>setPerson(e.target.value)}>
      <option value="">Pilih identitas…</option>{list.map(x=><option key={x.id} value={x.id}>{x.nama}</option>)}</select></label>
    <button type="submit" className="btn sm" disabled={busy}>{busy?"Menyimpan…":"Simpan Hubungan"}</button>
   </div>
  </form>
  <section className="school-panel"><h2>Daftar Pemetaan</h2>
   <div className="table-shell" role="region" aria-label="Daftar pemetaan akun" tabIndex={0}>
    <table className="data school-table"><thead><tr><th className="col-no">No.</th><th>Akun</th><th>Pengguna</th><th>Identitas Asli</th><th>Aksi</th></tr></thead><tbody>
     {rows.map((r,i)=><tr key={r.user_id}><td>{i+1}</td><td>{r.username}</td><td>{r.display_name}</td><td>{r.nama}</td>
       <td><button type="button" className="btn outline sm" onClick={()=>void remove(r)}>Lepas</button></td></tr>)}
     {!rows.length?<tr><td colSpan={5}>Belum ada akun yang dipetakan.</td></tr>:null}
    </tbody></table></div>
  </section>
 </section>;
}
