"use client";
import {useEffect,useState,type FormEvent} from "react";
import {api} from "@/lib/api";
import {formatTanggalId,genderLabel,registrationStatus} from "@/lib/registration-format";
import {ActionMenu} from "./ActionMenu";
import {Dialog} from "./Dialog";
import {useConfirm,useToast} from "./Providers";
type Invitation={id:string,label:string,expires_at:string,max_uses:number,uses:number,active:boolean};
type Registration={id:string,nama:string,username:string,jenis_kelamin:string,tempat_lahir:string,tanggal_lahir:string,telepon:string,alamat:string,status:string};
type Teacher={id:string,nama:string,user_id:string|null};
type Grant={id:string,display_name:string,active:boolean,roles:string[],jenjang_id:string|null};
type Data={invitations:Invitation[],registrations:Registration[],teachers:Teacher[],grants:Grant[]};
type Tab="registrations"|"invitations"|"grants";
const TABS:[Tab,string][]=[["registrations","Pendaftaran"],["invitations","Undangan"],["grants","Role tambahan"]];
function expiryLabel(value:string){const d=new Date(value);return Number.isNaN(d.getTime())?"-":d.toLocaleDateString("id-ID",{day:"2-digit",month:"2-digit",year:"numeric"})}
export function RegistrationAdmin(){
 const [tab,setTab]=useState<Tab>("registrations"),[data,setData]=useState<Data|null>(null),[error,setError]=useState(""),[link,setLink]=useState(""),[busy,setBusy]=useState(false),[approving,setApproving]=useState<Registration|null>(null);
 const notify=useToast(),confirm=useConfirm();
 async function load(){try{setData(await api<Data>("/api/registrasi-admin"))}catch(e){setError(e instanceof Error?e.message:"Gagal memuat data")}}
 useEffect(()=>{void load()},[]);
 async function action(b:Record<string,unknown>):Promise<boolean>{setBusy(true);setError("");try{const x=await api<{link?:string}>("/api/registrasi-admin",{method:"POST",body:JSON.stringify(b)});if(x.link)setLink(location.origin+x.link);await load();return true}catch(e){setError(e instanceof Error?e.message:"Gagal");return false}finally{setBusy(false)}}
 function invite(e:FormEvent<HTMLFormElement>){e.preventDefault();void action({action:"invite",...Object.fromEntries(new FormData(e.currentTarget))})}
 async function reject(p:Registration){
  const ok=await confirm({title:"Tolak pendaftaran?",description:`Tolak pendaftaran ${p.nama} (${p.username})? Akun tidak akan bisa masuk.`,confirmLabel:"Tolak",destructive:true});
  if(ok&&await action({action:"reject",id:p.id}))notify("Pendaftaran ditolak");
 }
 async function approve(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!approving)return;
  const teacherId=new FormData(e.currentTarget).get("teacherId");
  if(await action({action:"approve",id:approving.id,teacherId})){notify("Pendaftaran diterima");setApproving(null)}
 }
 const freeTeachers=data?data.teachers.filter(t=>!t.user_id):[];
 return <section className="page pg-section"><h2>Pendaftaran dan kewenangan Asatidz</h2>
  <div className="seg-tabs" role="tablist" aria-label="Pendaftaran dan kewenangan">{TABS.map(([v,t])=><button key={v} type="button" role="tab" id={`pg-tab-${v}`} aria-selected={tab===v} aria-controls="pg-panel" className="seg-tab" onClick={()=>setTab(v)}>{t}</button>)}</div>
  {error&&<p className="alert" role="alert">{error}</p>}
  <div id="pg-panel" role="tabpanel" aria-labelledby={`pg-tab-${tab}`}>
  {!data?<p>Memuat...</p>:tab==="registrations"?
   <div className="card"><div className="table-shell" role="region" aria-label="Daftar pendaftaran Asatidz" tabIndex={0}><table className="data pg-table pg-reg"><thead><tr><th className="col-no">No</th><th className="pg-c-nama">Nama</th><th className="pg-c-data">Data diri</th><th className="pg-c-status">Status</th><th className="pg-c-aksi"><span className="sr-only">Aksi</span></th></tr></thead><tbody>
   {data.registrations.length===0?<tr><td colSpan={5} className="empty">Belum ada pendaftaran.</td></tr>:data.registrations.map((p,i)=>{const st=registrationStatus(p.status);return <tr key={p.id}>
    <td className="col-no num">{i+1}</td>
    <td className="pg-c-nama"><strong>{p.nama}</strong><small className="pg-sub">{p.username}</small></td>
    <td className="pg-c-data"><span>{genderLabel(p.jenis_kelamin)} · {p.tempat_lahir}, {formatTanggalId(p.tanggal_lahir)}</span><span>WA {p.telepon}</span><span>{p.alamat}</span></td>
    <td className="pg-c-status"><span className={`badge ${st.badge}`}>{st.label}</span></td>
    <td className="pg-c-aksi">{p.status==="pending"?<ActionMenu items={[{label:"Terima",onSelect:()=>setApproving(p)},{label:"Tolak",danger:true,onSelect:()=>void reject(p)}]}/>:null}</td>
   </tr>})}</tbody></table></div></div>
  :tab==="invitations"?<>
   <form className="card pg-form form-grid" onSubmit={invite}><label>Nama undangan<input name="label" required maxLength={120}/></label><div className="pg-form-row"><label>Masa berlaku (hari)<input name="days" type="number" min={1} max={90} defaultValue={7} required/></label><label>Batas penggunaan<input name="maxUses" type="number" min={1} max={500} defaultValue={30} required/></label></div><button className="btn" disabled={busy}>Buat undangan</button></form>
   {link&&<div className="card pg-form"><p>Salin tautan sekarang. Tautan tidak ditampilkan kembali.</p><input readOnly value={link} aria-label="Tautan undangan"/><button type="button" className="btn" onClick={()=>navigator.clipboard.writeText(link)}>Salin</button></div>}
   <div className="card"><div className="table-shell" role="region" aria-label="Daftar undangan" tabIndex={0}><table className="data pg-table pg-inv"><thead><tr><th className="col-no">No</th><th className="pg-c-nama">Undangan</th><th className="pg-c-uses">Terpakai</th><th className="pg-c-status">Status</th><th className="pg-c-aksi"><span className="sr-only">Aksi</span></th></tr></thead><tbody>
   {data.invitations.length===0?<tr><td colSpan={5} className="empty">Belum ada undangan.</td></tr>:data.invitations.map((v,i)=><tr key={v.id}>
    <td className="col-no num">{i+1}</td>
    <td className="pg-c-nama"><strong>{v.label}</strong><small className="pg-sub">s.d. {expiryLabel(v.expires_at)}</small></td>
    <td className="pg-c-uses">{v.uses}/{v.max_uses}</td>
    <td className="pg-c-status"><span className={`badge ${v.active?"badge-lunas":"badge-belum"}`}>{v.active?"Aktif":"Nonaktif"}</span></td>
    <td className="pg-c-aksi">{v.active?<ActionMenu items={[{label:"Nonaktifkan",danger:true,disabled:busy,onSelect:()=>void action({action:"revoke",id:v.id})}]}/>:null}</td>
   </tr>)}</tbody></table></div></div></>
  :<div className="pg-cards">{data.grants.length===0&&<p className="card pg-form">Belum ada akun Asatidz.</p>}{data.grants.map(g=><form key={g.id+g.roles.join(",")} className="card pg-form form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action({action:"grants",userId:g.id,roles:f.getAll("roles"),jenjang:f.get("jenjang")})}}>
   <div className="pg-card-head"><strong>{g.display_name}</strong><span className={`badge ${g.active?"badge-lunas":"badge-belum"}`}>{g.active?"Aktif":"Nonaktif"}</span></div>
   <div className="pg-checks">{[["operator","Operator"],["bendahara","Bendahara"],["kepala_madrasah","Kepala Madrasah"]].map(([r,l])=><label key={r} className="pg-check"><input type="checkbox" name="roles" value={r} defaultChecked={g.roles.includes(r)}/>{l}</label>)}</div>
   <label>Jenjang kepala<select name="jenjang" defaultValue={g.jenjang_id??""}><option value="">Pilih</option><option value="ula">Ula</option><option value="wustho">Wustho</option></select></label>
   <button disabled={busy||!g.active} className="btn">Simpan kewenangan</button></form>)}</div>}
  </div>
  {approving?<Dialog title="Terima pendaftaran" description={false} onClose={()=>setApproving(null)} footer={<div className="dialog-actions"><button type="button" className="btn outline" onClick={()=>setApproving(null)}>Batal</button><button type="submit" form="pg-approve-form" className="btn" disabled={busy}>Terima</button></div>}>
   <form id="pg-approve-form" className="form-grid" onSubmit={e=>void approve(e)}><p><strong>{approving.nama}</strong><small className="pg-sub">{approving.username}</small></p><label>Hubungkan master Asatidz<select name="teacherId" defaultValue=""><option value="">Buat master baru</option>{freeTeachers.map(t=><option key={t.id} value={t.id}>{t.nama}</option>)}</select></label><p className="pg-hint">Pilih master yang sudah ada jika guru ini sudah terdata, atau buat master baru.</p></form>
  </Dialog>:null}
 </section>}
