"use client";
import {useEffect,useState,type FormEvent} from "react";
import {api,ApiError} from "@/lib/api";
import {useAuth} from "./Providers";
import {useToast} from "./Providers";
import {InstitutionManagement} from "./InstitutionManagement";
type Profile={nama:string;alamat:string;telepon:string;email:string;nomor_statistik:string;npsn:string;nomor_izin:string;tanggal_izin:string;instansi_penerbit:string;nomor_sk_pendirian:string;tanggal_pendirian:string;nama_yayasan:string;nama_pimpinan:string};
const emptyProfile:Profile={nama:"Madrasah Diniyah Bani Husen",alamat:"",telepon:"",email:"",nomor_statistik:"",npsn:"",nomor_izin:"",tanggal_izin:"",instansi_penerbit:"",nomor_sk_pendirian:"",tanggal_pendirian:"",nama_yayasan:"",nama_pimpinan:""};
const legalFields:[keyof Profile,string,string][]= [["nomor_statistik","Nomor Statistik Madrasah (NSM)","text"],["npsn","NPSN","text"],["nomor_izin","Nomor izin operasional","text"],["tanggal_izin","Tanggal izin operasional","date"],["instansi_penerbit","Instansi penerbit izin","text"],["nomor_sk_pendirian","Nomor SK pendirian","text"],["tanggal_pendirian","Tanggal pendirian","date"],["nama_yayasan","Yayasan / penyelenggara","text"],["nama_pimpinan","Pimpinan / penanggung jawab lembaga","text"]];
type Head={id:string;jenjang_id:string;asatidz_id:string;kepala:string;user_id:string|null;tanggal_mulai:string|null;tanggal_selesai:string|null;aktif:boolean};
type HeadsResponse={items:Head[];asatidz:{id:string;nama:string}[];akun:{id:string;display_name:string}[]};
export function SchoolSettings(){
 const [profile,setProfile]=useState<Profile>(emptyProfile);
 const [logoVersion,setLogoVersion]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const notify=useToast(),{user}=useAuth();
 const [heads,setHeads]=useState<HeadsResponse>({items:[],asatidz:[],akun:[]});
 const [headHistory,setHeadHistory]=useState<Head[]>([]);
 const [assignments,setAssignments]=useState<Record<string,{asatidz_id:string;user_id:string;tanggal_mulai:string}>>({});
 const loadHeads=async()=>{const r=await api<HeadsResponse>("/api/madrasah/kepala-jenjang");setHeads(r);setAssignments(Object.fromEntries(r.items.map(i=>[i.jenjang_id,{asatidz_id:i.asatidz_id,user_id:i.user_id??"",tanggal_mulai:i.tanggal_mulai?String(i.tanggal_mulai).slice(0,10):""}])));};
 useEffect(()=>{void loadHeads().catch(e=>setError(e instanceof Error?e.message:"Data kepala madrasah gagal dimuat."));},[]);
 useEffect(()=>{if(user?.role!=="admin")return;void api<HeadsResponse>("/api/madrasah/kepala-jenjang?riwayat=1").then(r=>setHeadHistory(r.items)).catch(e=>setError(e instanceof Error?e.message:"Riwayat kepala gagal dimuat."));},[user?.role]);
 async function saveHead(jenjang_id:string){
  const input=assignments[jenjang_id];if(!input?.asatidz_id){setError("Pilih nama guru untuk kepala jenjang.");return;}
  setBusy(true);setError("");
  try{await api("/api/madrasah/kepala-jenjang",{method:"PATCH",body:JSON.stringify({jenjang_id,asatidz_id:input.asatidz_id,user_id:input.user_id||null,tanggal_mulai:input.tanggal_mulai||null})});await loadHeads();if(user?.role==="admin"){const history=await api<HeadsResponse>("/api/madrasah/kepala-jenjang?riwayat=1");setHeadHistory(history.items);}notify("Kepala jenjang "+jenjang_id.toUpperCase()+" berhasil disimpan.");}
  catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan kepala jenjang.");}finally{setBusy(false);}
 }
 useEffect(()=>{void api<{item:Profile}>("/api/madrasah/profil").then(r=>setProfile({...emptyProfile,...Object.fromEntries(Object.keys(emptyProfile).map(k=>[k,k==="tanggal_izin"||k==="tanggal_pendirian"?String(r.item[k as keyof Profile]??"").slice(0,10):r.item[k as keyof Profile]??""]))} as Profile)).catch(e=>setError(e instanceof Error?e.message:"Tidak dapat memuat profil."));},[]);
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
  <h1>Profil Madrasah</h1>
  {error?<p className="alert">{error}</p>:null}
  <div className="school-settings-grid">
   {user?.role==="admin"?<form className="school-panel form-grid" onSubmit={e=>void save(e)}>
    <h2>Identitas lembaga</h2>
    {([["nama","Nama madrasah"],["alamat","Alamat"],["telepon","Nomor telepon"],["email","Email"]] as const).map(([key,label])=>
    <label key={key}>{label}<input maxLength={key==="alamat"?500:120} value={profile[key]??""} required={key==="nama"} onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}/></label>)}
    <h3>Legalitas & Penyelenggara</h3>
    {legalFields.map(([key,label,type])=><label key={key}>{label}<input type={type} maxLength={key==="npsn"?8:key==="nomor_statistik"?40:160} value={profile[key]??""} onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}/></label>)}
    <button type="submit" disabled={busy} className="btn">Simpan Profil</button>
   </form>:null}
   {user?.role!=="admin"?<div className="school-panel"><h2>Identitas & Legalitas Lembaga</h2><div className="form-grid">{([...([["nama","Nama madrasah"],["alamat","Alamat"],["telepon","Telepon"],["email","Email"]] as [keyof Profile,string][]),...legalFields.map(([k,l])=>[k,l] as [keyof Profile,string])]).map(([key,label])=><div className="school-relation-row" key={key}><span>{label}</span><strong>{profile[key]||"—"}</strong></div>)}</div></div>:null}
   {user?.role==="admin"?<div className="school-panel"><h2>Logo madrasah</h2>
    <div className="school-logo-preview"><img key={logoVersion} src={"/api/madrasah/logo?version="+logoVersion} alt="Pratinjau logo madrasah" onError={e=>{e.currentTarget.style.display="none";}}/></div>
    <p>Logo resmi digunakan secara konsisten pada header HP dan desktop, halaman masuk, ikon situs, kop dokumen ujian, serta rapor. Anda dapat menggantinya melalui PNG, JPEG, atau WebP maksimal 2 MB.</p>
    <label className="btn" style={{cursor:"pointer",display:"inline-flex"}}>Pilih logo<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value="";}}/></label>
   </div>:null}
  </div>
  <div className="school-panel">
   <h2>Kepala Madrasah per Jenjang</h2>
   <p>Penetapan kepala dilakukan menurut jenjang. Riwayat jabatan disimpan saat kepala diganti; kolom ini tidak mengubah guru pengampu.</p>
   <div className="school-settings-grid">
   {(["ula","wustho"] as const).filter(j=>user?.role==="admin"||heads.items.some(x=>x.jenjang_id===j)).map(j=>{
    const existing=heads.items.find(x=>x.jenjang_id===j),selected=assignments[j]??{asatidz_id:existing?.asatidz_id??"",user_id:existing?.user_id??"",tanggal_mulai:existing?.tanggal_mulai?String(existing.tanggal_mulai).slice(0,10):""};
    return <div className="school-panel form-grid" key={j}>
     <h3>Jenjang {j==="ula"?"Ula":"Wustho"}</h3>
     {user?.role==="admin"?<>
      <label>Guru yang menjabat
       <select value={selected.asatidz_id} onChange={e=>setAssignments(x=>({...x,[j]:{...selected,asatidz_id:e.target.value}}))}>
        <option value="">Pilih guru</option>{heads.asatidz.map(a=><option key={a.id} value={a.id}>{a.nama}</option>)}
       </select>
      </label>
      <label>Akun kepala jenjang (opsional)
       <select value={selected.user_id} onChange={e=>setAssignments(x=>({...x,[j]:{...selected,user_id:e.target.value}}))}>
        <option value="">Belum dihubungkan</option>{heads.akun.filter(a=>!heads.items.some(h=>h.jenjang_id!==j&&h.user_id===a.id)).map(a=><option key={a.id} value={a.id}>{a.display_name}</option>)}
       </select>
      </label>
      <label>Tanggal mulai jabatan (opsional)
       <input type="date" value={selected.tanggal_mulai} readOnly={Boolean(existing?.tanggal_mulai&&existing?.asatidz_id===selected.asatidz_id)} onChange={e=>setAssignments(x=>({...x,[j]:{...selected,tanggal_mulai:e.target.value}}))}/>
      </label>
      {existing?.asatidz_id!==selected.asatidz_id?<p className="desc">Penggantian kepala mengakhiri riwayat sebelumnya; wajib isi tanggal mulai kepala pengganti. Tanggal tidak diisi otomatis.</p>:null}
      <button type="button" className="btn" disabled={busy||!selected.asatidz_id} onClick={()=>void saveHead(j)}>Simpan Kepala {j==="ula"?"Ula":"Wustho"}</button>
     </>:<p><strong>{existing?.kepala??"Belum ditetapkan"}</strong></p>}
     <small>Akun: {existing?.user_id?"Terhubung":"Belum terhubung"} · Masa jabatan: {existing?.tanggal_mulai?String(existing.tanggal_mulai).slice(0,10):"Belum ditentukan"}</small>
    </div>;
   })}
   </div>
  </div>
  {user?.role==="admin"&&headHistory.some(h=>!h.aktif)?<div className="school-panel"><h2>Riwayat Kepala Jenjang</h2><div className="table-shell" role="region" aria-label="Riwayat kepala jenjang" tabIndex={0}><table className="data school-table"><thead><tr><th>Jenjang</th><th>Nama</th><th>Mulai</th><th>Selesai</th><th>Status</th></tr></thead><tbody>{headHistory.map(h=><tr key={h.id}><td>{h.jenjang_id.toUpperCase()}</td><td>{h.kepala}</td><td>{h.tanggal_mulai?String(h.tanggal_mulai).slice(0,10):"—"}</td><td>{h.tanggal_selesai?String(h.tanggal_selesai).slice(0,10):"—"}</td><td>{h.aktif?"Aktif":"Selesai"}</td></tr>)}</tbody></table></div></div>:null}
  <InstitutionManagement teachers={heads.asatidz}/>
 </section>;
}
