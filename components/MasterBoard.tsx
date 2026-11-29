"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {MASTER_CONFIG,type MasterKey,type UIField} from "@/lib/master-ui";
import {ApiError,api} from "@/lib/api";
import {useAuth,useConfirm,useToast} from "./Providers";
import {Dialog} from "./Dialog";
import {Icon} from "./Icons";

type Row=Record<string,unknown>&{id:string};
type ListResult={items:Row[];total:number;page:number};
type SelectOption={value:string;label:string};
const LOOKUP:Record<string,string>={
 santri_id:"santri",kelas_id:"kelas",tahun_ajaran_id:"tahun-ajaran",wali_id:"wali",
 semester_id:"semester",kurikulum_id:"kurikulum",mata_pelajaran_id:"mata-pelajaran",asatidz_id:"asatidz"
};
function valueOf(row:Row|undefined,field:UIField):string|boolean{
 const v=row?.[field.name];
 if(field.kind==="bool")return typeof v==="boolean"?v:true;
 if(v===null||v===undefined)return "";
 if(field.kind==="date")return String(v).slice(0,10);
 if(field.kind==="time")return String(v).slice(0,5);
 return String(v);
}
function format(row:Row,field:UIField,lookups:Record<string,SelectOption[]>):string{
 const v=row[field.name];
 if(field.kind==="bool")return v===true?"Ya":"Tidak";
 if(v===null||v===undefined||v==="")return "—";
 if(field.kind==="select") {
  const list=field.options??lookups[field.name]??[];
  return list.find(x=>x.value===String(v))?.label??String(v);
 }
 if(field.kind==="date")return String(v).slice(0,10);
 if(field.kind==="time")return String(v).slice(0,5);
 return String(v);
}
function canWrite(role:string|undefined,key:string):boolean{
 if(!role)return false;
 if(key==="jenjang"||key==="tahun-ajaran"||key==="semester"||key==="kurikulum")return role==="admin"||role==="kepala_madrasah";
 return ["admin","kepala_madrasah","operator"].includes(role);
}
function canRead(role:string|undefined,key:string):boolean{
 if(!role)return false;
 if(["admin","kepala_madrasah","operator"].includes(role))return true;
 if(role==="bendahara")return !["wali","asatidz","riwayat","kurikulum"].includes(key);
 if(role==="asatidz")return ["kelas","tahun-ajaran","semester","jenjang","mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"].includes(key);
 return false;
}
export function MasterBoard({resource}:{resource:MasterKey}) {
 const config=MASTER_CONFIG[resource];
 const {user,loading}=useAuth(),notify=useToast(),confirm=useConfirm();
 const [items,setItems]=useState<Row[]>([]);
 const [total,setTotal]=useState(0),[page,setPage]=useState(1);
 const [search,setSearch]=useState(""),[keyword,setKeyword]=useState("");
 const [busy,setBusy]=useState(true),[error,setError]=useState("");
 const [editing,setEditing]=useState<Row|"new"|null>(null);
 const [lookups,setLookups]=useState<Record<string,SelectOption[]>>({});
 const [relation,setRelation]=useState<Row|null>(null);
 const allowed=canRead(user?.role,resource),writable=canWrite(user?.role,resource);
 const load=useCallback(async()=>{
  if(!allowed)return;
  setBusy(true);setError("");
  try {
   const data=await api<ListResult>("/api/madrasah/"+resource+"?page="+page+"&size=50&q="+encodeURIComponent(keyword));
   setItems(data.items);setTotal(data.total);
  }catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");}
  finally{setBusy(false);}
 },[resource,page,keyword,allowed]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  if(!allowed)return;
  let live=true;
  const needed=[...new Set(config.fields.map(f=>LOOKUP[f.name]).filter(Boolean))];
  void Promise.all(needed.map(async key=>{
   try {const d=await api<ListResult>("/api/madrasah/"+key+"?page=1&size=100");return {key,rows:d.items};}
   catch{return {key,rows:[] as Row[]};}
  })).then(results=>{
   if(!live)return;
   const mapped:Record<string,SelectOption[]>={};
   for(const result of results)for(const [field,key] of Object.entries(LOOKUP)){
    if(key===result.key)mapped[field]=result.rows.map(r=>({value:r.id,label:result.key==="semester"?"Semester "+String(r.nomor)+" · "+String(r.tahun_ajaran_id).slice(0,8):result.key==="kelas"?String(r.nama)+" ("+String(r.jenjang_id).toUpperCase()+")":result.key==="mata-pelajaran"?String(r.kode)+" · "+String(r.nama)+" ("+String(r.jenjang_id)+")":String(r.nama??r.id)}));
   }
   setLookups(mapped);
  });
  return()=>{live=false;};
 },[resource,allowed,config]);
 const columns=useMemo(()=>config.fields.filter(f=>f.name!=="alamat"&&f.name!=="catatan"&&f.name!=="pekerjaan"&&f.name!=="tempat_lahir"),[config]);
 async function remove(row:Row){
  if(!(await confirm({title:"Hapus data?",description:"Data yang masih memiliki relasi tidak dapat dihapus. Hapus "+String(row.nama??row.id)+"?",confirmLabel:"Hapus",destructive:true})))return;
  try{await api("/api/madrasah/"+resource+"/"+row.id,{method:"DELETE"});notify("Data dihapus.");void load();}
  catch(e){notify(e instanceof Error?e.message:"Gagal menghapus.");}
 }
 async function exportExcel(){
  try{
   const response=await fetch("/api/madrasah/"+resource+"?excel=1");
   if(!response.ok){notify("Ekspor gagal.");return;}
   const blob=await response.blob(),url=URL.createObjectURL(blob);
   const link=document.createElement("a");link.href=url;link.download=resource+"-diniyah.xlsx";link.click();URL.revokeObjectURL(url);
  }catch{notify("Gagal mengunduh Excel.");}
 }
 async function importExcel(file:File){
  const form=new FormData();form.append("file",file);
  try {
   const response=await fetch("/api/madrasah/"+resource+"?excel=1",{method:"POST",body:form});
   const data=await response.json() as {imported?:number;error?:string};
   if(!response.ok){notify(data.error??"Impor gagal.");return;}
   notify((data.imported??0)+" baris berhasil diimpor.");void load();
  }catch{notify("Impor Excel gagal.");}
 }
 if(loading)return <div className="page">Memuat pengguna…</div>;
 if(!allowed)return <div className="page"><h1>Akses ditolak</h1><p>Anda tidak memiliki akses ke data ini.</p></div>;
 return <section className="page school-page">
  <div className="section-head">
   <div><p className="school-eyebrow">DATA MASTER · DINIYAH</p><h1>{config.title}</h1><p className="lede">{config.subtitle}</p></div>
   {writable&&config.canAdd!==false?<button className="btn" type="button" onClick={()=>setEditing("new")}><Icon name="plus"/> Tambah</button>:null}
  </div>
  <div className="school-toolbar">
   <form className="school-search" onSubmit={e=>{e.preventDefault();setPage(1);setKeyword(search);}}>
    <input aria-label="Cari data" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama…" />
    <button className="btn sm" type="submit">Cari</button>
    {keyword?<button className="btn outline sm" type="button" onClick={()=>{setSearch("");setKeyword("");setPage(1);}}>Reset</button>:null}
   </form>
   {config.excel?<div className="school-toolbar-actions">
    <button type="button" className="btn outline sm" onClick={()=>void exportExcel()}>Ekspor Excel</button>
    {writable?<label className="btn outline sm" style={{cursor:"pointer"}}>Impor Excel<input type="file" accept=".xlsx" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void importExcel(f);e.target.value="";}}/></label>:null}
   </div>:null}
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  <div className="card"><div className="table-shell" role="region" aria-label={config.title} tabIndex={0}>
   <table className="data school-table"><thead><tr><th>No.</th>{columns.map(f=><th key={f.name}>{f.label}</th>)}{writable?<th>Aksi</th>:null}</tr></thead><tbody>
   {busy?<tr><td colSpan={columns.length+2}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={columns.length+2}>Belum ada data.</td></tr>:items.map((row,i)=><tr key={row.id}>
    <td>{(page-1)*50+i+1}</td>{columns.map(f=><td key={f.name}>{format(row,f,lookups)}</td>)}
    {writable?<td><div className="actions"><button className="icon-btn" type="button" title="Ubah" onClick={()=>setEditing(row)}><Icon name="pencil"/></button>
     {resource==="santri"?<button className="btn outline sm" type="button" onClick={()=>setRelation(row)}>Wali</button>:null}
     {resource!=="jenjang"?<button className="icon-btn danger" title="Hapus" type="button" onClick={()=>void remove(row)}><Icon name="trash"/></button>:null}
    </div></td>:null}
   </tr>)}
   </tbody></table>
  </div></div>
  <div className="school-pagination"><span>{total} data · halaman {page} dari {Math.max(1,Math.ceil(total/50))}</span>
   <div className="actions"><button className="btn outline sm" type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</button>
   <button className="btn outline sm" type="button" disabled={page*50>=total} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div>
  </div>
  {editing?<EditMaster resource={resource} item={editing==="new"?null:editing} config={config} lookups={lookups}
     onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);notify("Data berhasil disimpan.");void load();}}/>:null}
  {relation?<StudentGuardians student={relation} onClose={()=>setRelation(null)}/>:null}
 </section>;
}
function EditMaster({resource,item,config,lookups,onClose,onSaved}:{
 resource:string;item:Row|null;config:typeof MASTER_CONFIG[string];lookups:Record<string,SelectOption[]>;onClose:()=>void;onSaved:()=>void;
}) {
 const [values,setValues]=useState<Record<string,string|boolean>>(()=>{
  const base:Record<string,string|boolean>={};
  for(const field of config.fields)base[field.name]=valueOf(item??undefined,field);
  return base;
 });
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const optionsFor=(field:UIField)=>field.options??lookups[field.name]??[];
 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return;setBusy(true);setError("");
  const payload:Record<string,unknown>={};
  for(const field of config.fields){
   const v=values[field.name];
   payload[field.name]=field.kind==="bool"?Boolean(v):field.kind==="integer"?Number(v||0):field.kind==="date"||field.kind==="select"?v||null:v||null;
  }
  try{
   await api("/api/madrasah/"+resource+(item?"/"+item.id:""),{method:item?"PATCH":"POST",body:JSON.stringify(payload)});
   onSaved();
  }catch(e){setError(e instanceof ApiError?e.message:"Tidak dapat menyimpan.");setBusy(false);}
 }
 return <Dialog title={(item?"Ubah ":"Tambah ")+config.title} onClose={onClose}>
  <form className="form-grid school-form" onSubmit={e=>void submit(e)}>
   {error?<p className="alert">{error}</p>:null}
   {config.fields.map(field=><label key={field.name}>{field.label}
    {field.kind==="bool"?<input type="checkbox" checked={Boolean(values[field.name])} onChange={e=>setValues(s=>({...s,[field.name]:e.target.checked}))}/>:
      field.kind==="select"?<select required={field.required} value={String(values[field.name]??"")} onChange={e=>setValues(s=>({...s,[field.name]:e.target.value}))}>
       <option value="">Pilih…</option>{optionsFor(field).map(opt=><option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>:
      <input required={field.required} type={field.kind==="date"?"date":field.kind==="time"?"time":field.kind==="integer"?"number":"text"}
       min={field.kind==="integer"?0:undefined} value={String(values[field.name]??"")}
       onChange={e=>setValues(s=>({...s,[field.name]:e.target.value}))}/>}
   </label>)}
   <div className="dialog-actions">
    <button className="btn outline" type="button" onClick={onClose} disabled={busy}>Batal</button>
    <button className="btn" disabled={busy} type="submit">{busy?"Menyimpan…":"Simpan"}</button>
   </div>
  </form>
 </Dialog>;
}
function StudentGuardians({student,onClose}:{student:Row;onClose:()=>void}){
 type Relation={wali_id:string;nama:string;hubungan:string;utama:boolean;telepon:string};
 const notify=useToast(),[relations,setRelations]=useState<Relation[]>([]);
 const [choices,setChoices]=useState<Row[]>([]),[id,setId]=useState(""),[hubungan,setHubungan]=useState("Orang Tua"),[utama,setUtama]=useState(false);
 const load=useCallback(async()=>{
  try{
   const [links,guardian]=await Promise.all([
    api<{items:Relation[]}>("/api/madrasah/santri/"+student.id+"/wali"),
    api<ListResult>("/api/madrasah/wali?page=1&size=100")]);
   setRelations(links.items);setChoices(guardian.items);
  }catch(e){notify(e instanceof Error?e.message:"Gagal memuat wali.");}
 },[student.id,notify]);
 useEffect(()=>{void load();},[load]);
 async function attach(e:FormEvent){
  e.preventDefault();try{
   await api("/api/madrasah/santri/"+student.id+"/wali",{method:"POST",body:JSON.stringify({wali_id:id,hubungan,utama})});
   notify("Wali terhubung.");setId("");void load();
  }catch(e){notify(e instanceof Error?e.message:"Gagal menghubungkan.");}
 }
 async function detach(guardianId:string){
  try{await api("/api/madrasah/santri/"+student.id+"/wali/"+guardianId,{method:"DELETE"});void load();}
  catch(e){notify(e instanceof Error?e.message:"Gagal melepas wali.");}
 }
 return <Dialog title={"Wali Santri — "+String(student.nama)} onClose={onClose}>
  <div className="school-relation">{relations.map(row=><div key={row.wali_id} className="school-relation-row">
   <span><strong>{row.nama}</strong> · {row.hubungan} {row.utama?"(Utama)":""}</span>
   <button className="btn outline sm" onClick={()=>void detach(row.wali_id)}>Lepas</button>
  </div>)}{relations.length===0?<p>Belum ada wali yang dihubungkan.</p>:null}</div>
  <form className="form-grid" onSubmit={e=>void attach(e)}>
   <label>Pilih wali<select value={id} required onChange={e=>setId(e.target.value)}><option value="">Pilih wali terdaftar…</option>{choices.map(w=><option key={w.id} value={w.id}>{String(w.nama)}</option>)}</select></label>
   <label>Hubungan<input value={hubungan} onChange={e=>setHubungan(e.target.value)}/></label>
   <label><input type="checkbox" checked={utama} onChange={e=>setUtama(e.target.checked)}/> Wali utama</label>
   <div className="dialog-actions"><button className="btn" type="submit">Hubungkan</button></div>
  </form>
 </Dialog>;
}
