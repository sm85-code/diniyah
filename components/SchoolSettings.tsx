"use client";
import {useEffect,useState,type FormEvent} from "react";
import {api,ApiError} from "@/lib/api";
import {useToast} from "./Providers";
type Profile={nama:string;alamat:string;telepon:string;email:string;kepala_madrasah:string};
export function SchoolSettings(){
 const [profile,setProfile]=useState<Profile>({nama:"Madrasah Diniyah Bani Husen",alamat:"",telepon:"",email:"",kepala_madrasah:""});
 const [logoVersion,setLogoVersion]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const notify=useToast();
 useEffect(()=>{void api<{item:Profile}>("/api/madrasah/profil").then(r=>setProfile(r.item)).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat profil."));},[]);
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");
  try{await api("/api/madrasah/profil",{method:"PATCH",body:JSON.stringify(profile)});notify("Profil madrasah disimpan.");}
  catch(e){setError(e instanceof ApiError?e.message:"Gagal menyimpan.");}finally{setBusy(false);}
 }
 async function upload(file:File){if(!file)return;setBusy(true);
  const body=new FormData();body.append("file",file);
  try{
   const response=await fetch("/api/madrasah/logo",{method:"POST",body});
   const data=await response.json() as {error?:string};
   if(!response.ok)throw new Error(data.error??"Unggah gagal.");
   setLogoVersion(v=>v+1);notify("Logo berhasil diperbarui. Muat ulang halaman untuk melihat logo di header.");
  }catch(e){setError(e instanceof Error?e.message:"Unggah gagal.");}finally{setBusy(false);}
 }
 return <section className="page school-page">
  <p className="school-eyebrow">PENGATURAN · IDENTITAS</p><h1>Profil Madrasah</h1>
  <p className="lede">Profil dan logo dapat diganti tanpa mengubah kode atau deployment.</p>
  {error?<p className="alert">{error}</p>:null}
  <div className="school-settings-grid">
   <form className="school-panel form-grid" onSubmit={e=>void save(e)}>
    <h2>Identitas lembaga</h2>
    {([["nama","Nama madrasah"],["alamat","Alamat"],["telepon","Nomor telepon"],["email","Email"],["kepala_madrasah","Kepala madrasah"]] as const).map(([key,label])=>
    <label key={key}>{label}<input maxLength={key==="alamat"?500:120} value={profile[key]??""} required={key==="nama"} onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}/></label>)}
    <button type="submit" disabled={busy} className="btn">Simpan Profil</button>
   </form>
   <div className="school-panel"><h2>Logo madrasah</h2>
    <div className="school-logo-preview"><img key={logoVersion} src={"/api/madrasah/logo?version="+logoVersion} alt="Pratinjau logo madrasah" onError={e=>{e.currentTarget.style.display="none";}}/></div>
    <p>Unggah PNG, JPEG atau WebP maksimal 2 MB. Logo diterapkan pada header dan dapat diganti kapan saja.</p>
    <label className="btn" style={{cursor:"pointer",display:"inline-flex"}}>Pilih logo<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value="";}}/></label>
   </div>
  </div>
 </section>;
}
