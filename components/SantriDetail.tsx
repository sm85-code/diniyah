"use client";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import {Dialog} from "./Dialog";
import {api} from "@/lib/api";
import {useToast} from "./Providers";
import {MASTER_CONFIG} from "@/lib/master-ui";
import {SANTRI_DOCUMENT_CATEGORIES} from "@/lib/santri-plan1";
type Row=Record<string,unknown>&{id:string};
type Completion={sections:{name:string;filled:number;total:number}[];filled:number;total:number};
type Document={id:string;kategori:string;nama_berkas:string;ukuran:number};
type Guardian={wali_id:string;nama:string;hubungan:string;utama:boolean;telepon:string;alamat:string};
type Education={id:string;status:string;kelas:string;jenjang_id:string;tahun_ajaran:string;tanggal_masuk:string|null;tanggal_keluar:string|null;tanggal_lulus:string|null;jenis_pendaftaran:string|null;sekolah_formal:string|null;kelas_sekolah_formal:string|null;nomor_syahadah:string|null};
const groups:{key:string;label:string;fields:string[]}[]=[
 {key:"identitas",label:"Identitas",fields:["nis","nisn","nik","nomor_kk","nama","jenis_kelamin","tempat_lahir","tanggal_lahir","agama","anak_ke","jumlah_saudara","aktif"]},
 {key:"alamat",label:"Alamat",fields:["alamat","rt","rw","dusun","desa_kelurahan","kecamatan","kabupaten_kota","provinsi","kode_pos","jenis_tempat_tinggal","status_mukim","telepon","email","kebutuhan_khusus","keterangan_kebutuhan_khusus"]}
];
const date=(value:unknown)=>value?String(value).slice(0,10):"—";
function age(birth:unknown):string{
 if(!birth)return "—";
 const dob=new Date(String(birth).slice(0,10)+"T00:00:00Z");if(!Number.isFinite(dob.getTime()))return "—";
 const now=new Date();let years=now.getFullYear()-dob.getUTCFullYear();
 if(now.getMonth()<dob.getUTCMonth()||(now.getMonth()===dob.getUTCMonth()&&now.getDate()<dob.getUTCDate()))years--;
 return years>=0&&years<130?years+" tahun":"—";
}
export function SantriDetail({student,onClose,onEdit,onGuardians,canManage}:{student:Row;onClose:()=>void;onEdit:(r:Row)=>void;onGuardians:(r:Row)=>void;canManage:boolean}){
 const notify=useToast(),[row,setRow]=useState<Row>(student),[completion,setCompletion]=useState<Completion|null>(null);
 const [documents,setDocuments]=useState<Document[]>([]),[guardians,setGuardians]=useState<Guardian[]>([]),[education,setEducation]=useState<Education[]>([]);
 const [tab,setTab]=useState("identitas"),[busy,setBusy]=useState(false),[category,setCategory]=useState<string>(SANTRI_DOCUMENT_CATEGORIES[0]);
 const [photoVersion,setPhotoVersion]=useState(0);
 const load=useCallback(async()=>{
  const [d,parents,history]=await Promise.allSettled([api<{item:Row;kelengkapan:Completion}>("/api/madrasah/santri/"+student.id),api<{items:Guardian[]}>("/api/madrasah/santri/"+student.id+"/wali"),api<{items:Education[]}>("/api/madrasah/santri/"+student.id+"/pendidikan")]);
  if(d.status==="rejected")throw d.reason;
  setRow(d.value.item);setCompletion(d.value.kelengkapan);setGuardians(parents.status==="fulfilled"?parents.value.items:[]);setEducation(history.status==="fulfilled"?history.value.items:[]);
  if(canManage){const docs=await api<{items:Document[]}>("/api/madrasah/santri/"+student.id+"/dokumen");setDocuments(docs.items);}
 },[student.id,canManage]);
 useEffect(()=>{void load().catch(e=>notify(e instanceof Error?e.message:"Detail gagal dibuka."));},[load,notify]);
 async function upload(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;const element=e.currentTarget;const form=new FormData(element),file=form.get("file");if(!(file instanceof File)||!file.size)return;setBusy(true);
  try{const response=await fetch("/api/madrasah/santri/"+student.id+"/dokumen",{method:"POST",body:form});if(!response.ok){const d=await response.json() as {error?:string};throw new Error(d.error??"Unggah gagal.");}notify("Dokumen ditambahkan.");element.reset();await load();}
  catch(e){notify(e instanceof Error?e.message:"Unggah gagal.");}finally{setBusy(false);}}
 async function uploadPhoto(file:File){setBusy(true);const form=new FormData();form.set("file",file);
  try{const response=await fetch("/api/madrasah/santri/"+student.id+"/foto",{method:"POST",body:form});if(!response.ok){const r=await response.json() as {error?:string};throw new Error(r.error??"Foto gagal diunggah.");}setPhotoVersion(n=>n+1);await load();notify("Foto santri diperbarui.");}
  catch(e){notify(e instanceof Error?e.message:"Foto gagal diunggah.");}finally{setBusy(false);}}
 async function removePhoto(){setBusy(true);try{await api("/api/madrasah/santri/"+student.id+"/foto",{method:"DELETE"});setPhotoVersion(x=>x+1);await load();notify("Foto santri dihapus.");}catch(e){notify(e instanceof Error?e.message:"Gagal menghapus foto.");}finally{setBusy(false);}}
 async function remove(id:string){setBusy(true);try{await api("/api/madrasah/santri/"+student.id+"/dokumen/"+id,{method:"DELETE"});await load();notify("Dokumen dihapus.");}catch(e){notify(e instanceof Error?e.message:"Gagal menghapus.");}finally{setBusy(false);}}
 const fields=MASTER_CONFIG.santri.fields;
 const tabs=[...groups.map(x=>({key:x.key,label:x.label})),{key:"orangtua",label:"Orang Tua"},{key:"pendidikan",label:"Pendidikan"},...(canManage?[{key:"dokumen",label:"Dokumen"}]:[])];
 return <Dialog title={String(row.nama??"Santri")} onClose={onClose} description={false} footer={<div className="dialog-actions"><button className="btn outline" onClick={onClose}>Tutup</button>{canManage?<button className="btn" onClick={()=>onEdit(row)}>Ubah Data</button>:null}</div>}>
  <div className="school-relation-row" style={{gap:12,alignItems:"center"}}>
   {canManage&&row.foto_tersedia?<img width="66" height="78" alt="Foto santri" style={{objectFit:"cover",borderRadius:8}} src={"/api/madrasah/santri/"+student.id+"/foto?v="+photoVersion}/>:null}
   <span><strong>NIS {String(row.nis??"—")}</strong><small style={{display:"block"}}>{row.aktif?"Aktif":"Nonaktif"} · Umur: {age(row.tanggal_lahir)}</small></span>
  </div>
  {canManage?<label className="btn outline sm" style={{display:"inline-flex",cursor:"pointer",margin:"8px 0"}}>Unggah Foto (maks. 1 MB)<input hidden type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadPhoto(file);e.target.value="";}}/></label>:null}
  {canManage&&row.foto_tersedia?<button type="button" className="btn outline sm" disabled={busy} onClick={()=>void removePhoto()}>Hapus Foto</button>:null}
  {completion?<div className="school-panel"><strong>Kelengkapan data: {completion.filled}/{completion.total} ({Math.round(100*completion.filled/completion.total)}%)</strong>
   {completion.sections.map(x=><div key={x.name}><small>{({identitas:"Identitas",alamat:"Alamat",orang_tua:"Orang tua",pendidikan:"Pendidikan"} as Record<string,string>)[x.name]??x.name}: {x.filled}/{x.total}</small><progress value={x.filled} max={x.total} style={{width:"100%"}}/></div>)}
  </div>:null}
  <div className="actions" style={{flexWrap:"wrap",margin:"12px 0"}}>{tabs.map(x=><button key={x.key} type="button" className={"btn sm "+(tab===x.key?"":"outline")} onClick={()=>setTab(x.key)}>{x.label}</button>)}</div>
  {groups.filter(x=>x.key===tab).map(g=><div key={g.key} className="school-panel form-grid">{g.fields.map(field=>{
   const label=fields.find(x=>x.name===field)?.label??field;const value=row[field];
   return <div className="school-relation-row" key={field}><span>{label}</span><strong>{field==="tanggal_lahir"?date(value):typeof value==="boolean"?(value?"Ya":"Tidak"):String(value??"—")}</strong></div>;
  })}</div>)}
  {tab==="orangtua"?<div className="school-panel form-grid"><h3>Orang Tua / Wali</h3>
   {guardians.length?guardians.map(g=><div className="school-relation-row" key={g.wali_id}><span><strong>{g.nama}</strong><small style={{display:"block"}}>{g.hubungan}{g.utama?" · Wali utama":""}</small></span><span>{g.telepon||"—"}</span></div>):<p>Belum ada wali terhubung.</p>}
   {canManage?<button className="btn" onClick={()=>onGuardians(row)}>Kelola Hubungan Orang Tua / Wali</button>:null}
  </div>:null}
  {tab==="pendidikan"?<div className="school-panel form-grid"><h3>Riwayat Pendidikan</h3>
   {education.length?education.map(e=><div className="school-relation-row" key={e.id}><span><strong>{e.kelas} · {e.tahun_ajaran}</strong><small style={{display:"block"}}>{e.jenjang_id.toUpperCase()} · {e.status} · Masuk {date(e.tanggal_masuk)}{e.tanggal_keluar?" · Keluar "+date(e.tanggal_keluar):""}</small><small style={{display:"block"}}>{e.sekolah_formal?"Sekolah formal: "+e.sekolah_formal:""}{e.nomor_syahadah?" · Syahadah: "+e.nomor_syahadah:""}</small></span></div>):<p>Riwayat pendidikan belum tercatat.</p>}
   <p>Pengubahan riwayat kelas, mutasi dan kelulusan dilakukan melalui menu Riwayat Pendidikan agar histori tidak hilang.</p>
  </div>:null}
  {tab==="dokumen"&&canManage?<div className="school-panel form-grid"><h3>Dokumen Santri</h3>
   {documents.map(d=><div key={d.id} className="school-relation-row"><span>{d.kategori} · {d.nama_berkas} ({Math.ceil(d.ukuran/1024)} KB)</span><span className="actions"><a className="btn outline sm" href={"/api/madrasah/santri/"+student.id+"/dokumen/"+d.id}>Unduh</a><button className="btn danger sm" disabled={busy} onClick={()=>void remove(d.id)}>Hapus</button></span></div>)}
   <form onSubmit={e=>void upload(e)} className="form-grid"><label>Kategori<select name="kategori" value={category} onChange={e=>setCategory(e.target.value)}>{SANTRI_DOCUMENT_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label><label>Pilih PDF atau gambar (maks. 3 MB)<input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required/></label><button className="btn" disabled={busy}>Unggah Dokumen</button></form></div>:null}

 </Dialog>;
}
