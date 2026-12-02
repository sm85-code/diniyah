"use client";
import {useEffect,useState,type FormEvent} from "react";
import {api} from "@/lib/api";
import {useAuth,useToast} from "./Providers";
import {INSTITUTION_DOCUMENT_CATEGORIES} from "@/lib/master-lembaga";
import {Dialog} from "./Dialog";
type Teacher={id:string;nama:string};
type Organisation={id:string;jenjang_id:string|null;jabatan:string;asatidz_id:string;nama:string;tanggal_mulai:string|null;tanggal_selesai:string|null;nomor_sk:string|null;uraian_tugas:string|null;jenis_tugas:string|null;aktif:boolean};
type Position={id:string;nama:string;jenis_tugas:string;aktif:boolean};
type Document={id:string;kategori:string;nama_berkas:string;mime:string;ukuran:number;dibuat:string};
const blank={jenjang_id:"",jabatan:"Sekretaris",asatidz_id:"",tanggal_mulai:"",tanggal_selesai:"",nomor_sk:"",uraian_tugas:"",jenis_tugas:"Tambahan"};
function OrganisationHistory({id,onClose}:{id:string;onClose:()=>void}){
 const [rows,setRows]=useState<{id:number;aksi:string;dibuat:string;sebelum:unknown;sesudah:unknown}[]>([]),[error,setError]=useState("");
 useEffect(()=>{let mounted=true;void api<{items:typeof rows}>("/api/madrasah/organisasi-riwayat?id="+id).then(r=>{if(mounted)setRows(r.items);}).catch(e=>{if(mounted)setError(e instanceof Error?e.message:"Riwayat gagal dimuat.");});return()=>{mounted=false;};},[id]);
 return <Dialog title="Riwayat penugasan organisasi" onClose={onClose} description={false}>
  <p>Snapshot awal merekam kondisi ketika fitur riwayat diaktifkan, bukan perubahan sebelum tanggal itu.</p>
  {error?<p className="alert">{error}</p>:rows.length?<div className="school-relation">{rows.map(x=><details key={x.id} className="school-relation-row"><summary>{x.aksi==="BASELINE"?"Snapshot awal":x.aksi==="INSERT"?"Penugasan baru":"Revisi / penutupan"} · {new Date(x.dibuat).toLocaleString("id-ID")}</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify({sebelum:x.sebelum,sesudah:x.sesudah},null,2)}</pre></details>)}</div>:<p>Belum ada riwayat untuk penugasan ini.</p>}
 </Dialog>;
}
export function InstitutionManagement({teachers}:{teachers:Teacher[]}){
 const {user}=useAuth(),notify=useToast(),[org,setOrg]=useState<Organisation[]>([]),[docs,setDocs]=useState<Document[]>([]),[roles,setRoles]=useState<Position[]>([]);
 const [historyId,setHistoryId]=useState<string|null>(null);
 const [item,setItem]=useState<typeof blank>(blank),[editing,setEditing]=useState<string|null>(null),[category,setCategory]=useState<string>(INSTITUTION_DOCUMENT_CATEGORIES[0]);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [showHistory,setShowHistory]=useState(false);
 const admin=user?.role==="admin";
 async function refresh(){
  const [a,b,c]=await Promise.all([api<{items:Organisation[]}>("/api/madrasah/organisasi"+(admin&&showHistory?"?riwayat=1":"")),api<{items:Document[]}>("/api/madrasah/dokumen-lembaga"),api<{items:Position[]}>("/api/madrasah/jabatan-organisasi?size=100")]);
  setOrg(a.items);setDocs(b.items);setRoles(c.items);
 }
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof Error?e.message:"Data kelembagaan gagal dimuat."));},[showHistory,admin]);
 async function save(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError("");
  try{await api("/api/madrasah/organisasi"+(editing?"/"+editing:""),{method:editing?"PATCH":"POST",body:JSON.stringify({...item,jenjang_id:item.jenjang_id||null,tanggal_mulai:item.tanggal_mulai||null,tanggal_selesai:item.tanggal_selesai||null})});setItem(blank);setEditing(null);await refresh();notify("Penugasan organisasi disimpan.");}
  catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan penugasan.");}finally{setBusy(false);}
 }
 async function stop(id:string){if(busy)return;setBusy(true);
  try{await api("/api/madrasah/organisasi/"+id,{method:"DELETE"});await refresh();notify("Penugasan diakhiri dan tetap tercatat dalam riwayat.");}
  catch(e){setError(e instanceof Error?e.message:"Gagal mengakhiri penugasan.");}finally{setBusy(false);}
 }
 async function upload(file:File){if(busy)return;setBusy(true);setError("");const body=new FormData();body.set("file",file);body.set("kategori",category);
  try{const r=await fetch("/api/madrasah/dokumen-lembaga",{method:"POST",body});if(!r.ok){const x=await r.json() as {error?:string};throw new Error(x.error||"Unggah gagal.");}await refresh();notify("Dokumen lembaga berhasil diarsipkan.");}
  catch(e){setError(e instanceof Error?e.message:"Unggah gagal.");}finally{setBusy(false);}
 }
 async function remove(id:string){if(busy)return;setBusy(true);
  try{await api("/api/madrasah/dokumen-lembaga/"+id,{method:"DELETE"});await refresh();notify("Dokumen dihapus.");}
  catch(e){setError(e instanceof Error?e.message:"Gagal menghapus dokumen.");}finally{setBusy(false);}
 }
 return <>
 <section className="school-panel" style={{marginTop:16}}>
  <h2>Struktur Organisasi</h2>
  <p>Penugasan per jenjang atau seluruh lembaga. Kepala madrasah Ula dan Wustho ditetapkan pada bagian kepala jenjang agar riwayat tidak ganda. Jabatan tidak otomatis memberi akses aplikasi.</p>
  {admin?<p><a className="btn outline sm" href="/master/jabatan-organisasi">Kelola katalog jabatan</a></p>:null}
  {admin?<label><input type="checkbox" checked={showHistory} onChange={e=>setShowHistory(e.target.checked)}/> Tampilkan riwayat penugasan</label>:null}
  <div className="table-shell" role="region" aria-label="Struktur organisasi" tabIndex={0}><table className="data school-table"><thead><tr><th>Jabatan</th><th>Jenis Tugas</th><th>Nama</th><th>Jenjang</th><th>Mulai</th><th>SK</th>{showHistory&&admin?<th>Status</th>:null}{admin?<th>Aksi</th>:null}</tr></thead><tbody>
  {org.map(x=><tr key={x.id}><td>{x.jabatan}</td><td>{x.jenis_tugas??"—"}</td><td>{x.nama}</td><td>{x.jenjang_id?.toUpperCase()||"Seluruh lembaga"}</td><td>{x.tanggal_mulai?.slice(0,10)||"—"}</td><td>{x.nomor_sk||"—"}</td>{showHistory&&admin?<td>{x.aktif?"Aktif":"Selesai"}{x.tanggal_selesai?" · "+String(x.tanggal_selesai).slice(0,10):""}</td>:null}{admin?<td><div className="actions"><button type="button" className="btn outline sm" disabled={!x.aktif} onClick={()=>{setEditing(x.id);setItem({jenjang_id:x.jenjang_id||"",jabatan:x.jabatan,asatidz_id:x.asatidz_id,tanggal_mulai:x.tanggal_mulai?.slice(0,10)||"",tanggal_selesai:x.tanggal_selesai?.slice(0,10)||"",nomor_sk:x.nomor_sk||"",uraian_tugas:x.uraian_tugas||"",jenis_tugas:x.jenis_tugas||"Tambahan"});}}>Ubah</button><button type="button" className="btn outline sm" disabled={busy||!x.aktif} onClick={()=>void stop(x.id)}>Akhiri</button><button type="button" className="btn outline sm" onClick={()=>setHistoryId(x.id)}>Riwayat</button></div></td>:null}</tr>)}
  {!org.length?<tr><td colSpan={admin?(showHistory?8:7):6}>Belum ada penugasan organisasi tambahan.</td></tr>:null}
  </tbody></table></div>
  {admin?<form className="form-grid" onSubmit={e=>void save(e)} style={{marginTop:16}}>
    <h3>{editing?"Ubah":"Tambah"} penugasan</h3><div className="school-settings-grid">
    <label>Jabatan<select value={item.jabatan} onChange={e=>setItem(x=>({...x,jabatan:e.target.value}))}>{roles.filter(x=>x.aktif&&x.nama!=="Kepala Madrasah").map(x=><option key={x.id} value={x.nama}>{x.nama}</option>)}</select></label>
    <label>Jenis tugas<select value={item.jenis_tugas} onChange={e=>setItem(x=>({...x,jenis_tugas:e.target.value}))}><option value="Pokok">Pokok</option><option value="Tambahan">Tambahan</option></select></label>
    <label>Jenjang<select value={item.jenjang_id} onChange={e=>setItem(x=>({...x,jenjang_id:e.target.value}))}><option value="">Seluruh lembaga</option><option value="ula">Ula</option><option value="wustho">Wustho</option></select></label>
    <label>Asatidz / pengurus<select required value={item.asatidz_id} onChange={e=>setItem(x=>({...x,asatidz_id:e.target.value}))}><option value="">Pilih nama</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.nama}</option>)}</select></label>
    <label>Tanggal mulai<input type="date" value={item.tanggal_mulai} onChange={e=>setItem(x=>({...x,tanggal_mulai:e.target.value}))}/></label>
    <label>Tanggal selesai<input type="date" value={item.tanggal_selesai} onChange={e=>setItem(x=>({...x,tanggal_selesai:e.target.value}))}/></label>
    <label>Nomor SK<input value={item.nomor_sk} maxLength={140} onChange={e=>setItem(x=>({...x,nomor_sk:e.target.value}))}/></label>
    <label>Uraian tugas<input value={item.uraian_tugas} maxLength={1000} onChange={e=>setItem(x=>({...x,uraian_tugas:e.target.value}))}/></label>
    </div><div className="actions"><button disabled={busy||!item.asatidz_id} className="btn" type="submit">Simpan Penugasan</button>{editing?<button className="btn outline" type="button" onClick={()=>{setEditing(null);setItem(blank);}}>Batal</button>:null}</div>
   </form>:null}
 </section>
 <section className="school-panel" style={{marginTop:16}}>
 <h2>Arsip Dokumen Lembaga</h2><p>Dokumen disimpan dalam aplikasi dan hanya tersedia untuk pengguna yang telah masuk. Pengunggahan dan penghapusan khusus Admin.</p>
 <div className="table-shell" role="region" aria-label="Dokumen lembaga" tabIndex={0}><table className="data school-table"><thead><tr><th>Kategori</th><th>Nama berkas</th><th>Tanggal</th><th>Aksi</th></tr></thead><tbody>
 {docs.map(x=><tr key={x.id}><td>{x.kategori}</td><td>{x.nama_berkas}</td><td>{String(x.dibuat).slice(0,10)}</td><td><div className="actions"><a href={"/api/madrasah/dokumen-lembaga/"+x.id} className="btn outline sm">Unduh</a>{admin?<button className="btn outline sm" type="button" disabled={busy} onClick={()=>void remove(x.id)}>Hapus</button>:null}</div></td></tr>)}
 {!docs.length?<tr><td colSpan={4}>Belum ada dokumen yang diarsipkan.</td></tr>:null}
 </tbody></table></div>
 {admin?<div className="form-grid" style={{marginTop:16}}><label>Kategori dokumen<select value={category} onChange={e=>setCategory(e.target.value)}>{INSTITUTION_DOCUMENT_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label><label className="btn outline" style={{cursor:"pointer",display:"inline-flex",alignSelf:"start"}}>Unggah PDF / Gambar (maks. 3 MB)<input hidden type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value="";}}/></label></div>:null}
 </section>
 {historyId?<OrganisationHistory id={historyId} onClose={()=>setHistoryId(null)}/>:null}
 {error?<p className="alert" role="alert">{error}</p>:null}
 </>;
}
