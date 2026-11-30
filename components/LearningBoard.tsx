"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {api} from "@/lib/api";
import {LEARNING_SCHEMA,type LearningField} from "@/lib/pembelajaran-ui";
import {Dialog} from "./Dialog";
import {useAuth,useToast,useConfirm} from "./Providers";
type Row={id:string;[key:string]:any};
type List={items:Row[];total:number};
type Meta={semesters:Row[];kelas:Row[];jadwal:Row[];santri:Row[];asatidz:Row[];wali:Row[];pengguna:Row[];role:string};
type Opt={value:string;label:string};
const manager=(role?:string)=>role==="admin"||role==="kepala_madrasah";
const editor=(role?:string)=>["admin","kepala_madrasah","operator","asatidz"].includes(role??"");
const dateValue=(v:any)=>v==null?"":String(v).slice(0,10);
function label(kind:string,record:Row){
 if(kind==="semesters")return "Semester "+record.nomor+" · "+record.tahun_ajaran;
 if(kind==="kelas")return String(record.nama)+" · "+String(record.jenjang_id).toUpperCase();
 if(kind==="jadwal")return "Hari "+record.hari+" · "+String(record.mulai).slice(0,5)+" · "+record.mapel+" · "+record.kelas;
 if(kind==="pengguna")return String(record.display_name)+" ("+record.username+")";
 return String(record.nama??record.display_name??record.id);
}
function choices(meta:Meta|null,key:string):Opt[]{
 if(!meta)return [];
 const rows=(meta as unknown as Record<string,Row[]>)[key]??[];
 return rows.map(r=>({value:r.id,label:label(key,r)}));
}
function visibleField(field:LearningField){return !field.hideInTable&&field.name!=="tujuan"&&field.name!=="kegiatan"&&field.name!=="materi"&&field.name!=="evaluasi"&&field.name!=="kendala";}
export function LearningBoard({resource}:{resource:string}){
 const conf=LEARNING_SCHEMA[resource],q=useSearchParams(),{user,loading}=useAuth(),toast=useToast(),confirm=useConfirm();
 const [meta,setMeta]=useState<Meta|null>(null),[semester,setSemester]=useState(q.get("semester_id")??""),[kelas,setKelas]=useState(q.get("kelas_id")??"");
 const [items,setItems]=useState<Row[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[edit,setEdit]=useState<Row|"new"|null>(null);
 const canView=editor(user?.role)&&(!conf.managerOnly||manager(user?.role));
 const canEdit=canView&&(resource!=="penugasan"||manager(user?.role));
 useEffect(()=>{if(!user||!canView)return;void api<Meta>("/api/pembelajaran/meta").then(setMeta).catch(e=>setError(e instanceof Error?e.message:"Data referensi gagal dimuat"))},[user,canView]);
 const load=useCallback(async()=>{
  if(!canView)return;
  setBusy(true);setError("");
  try{
   const filter=new URLSearchParams({size:"50",page:String(page)});
   if(semester)filter.set("semester_id",semester);
   if(kelas)filter.set("kelas_id",kelas);
   const d=await api<List>("/api/pembelajaran/"+resource+"?"+filter.toString());setItems(d.items);setTotal(d.total);
  }catch(e){setError(e instanceof Error?e.message:"Gagal memuat data")}
  finally{setBusy(false)}
 },[canView,page,semester,kelas,resource,revision]);
 useEffect(()=>{void load()},[load]);
 const columns=useMemo(()=>conf.fields.filter(visibleField),[conf]);
 const opt=(field:LearningField)=>field.options??choices(meta,field.lookup??"");
 const view=(row:Row,field:LearningField)=>{
  const v=row[field.name];if(v==null||v==="")return "—";
  if(field.type==="boolean")return v?"Ya":"Tidak";
  if(field.type==="date")return dateValue(v);
  if(field.type==="select")return opt(field).find(o=>o.value===String(v))?.label??String(v).slice(0,20);
  return String(v).length>95?String(v).slice(0,95)+"…":String(v);
 };
 async function remove(item:Row){
  if(!(await confirm({title:"Hapus data?",description:"Data yang dihapus tidak bisa dikembalikan melalui halaman ini.",confirmLabel:"Hapus",destructive:true})))return;
  try{await api("/api/pembelajaran/"+resource+"/"+item.id,{method:"DELETE"});toast("Data berhasil dihapus");setRevision(n=>n+1)}
  catch(e){toast(e instanceof Error?e.message:"Gagal menghapus")}
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!canView)return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <div className="section-head"><div><h1>{conf.title}</h1></div>
   {canEdit?<button type="button" className="btn" onClick={()=>setEdit("new")}>Tambah Data</button>:null}</div>
  <div className="school-toolbar">
   {conf.filter?<><label className="school-filter">Semester<select value={semester} onChange={e=>{setSemester(e.target.value);setPage(1)}}><option value="">Semua Semester</option>
    {(meta?.semesters??[]).map(s=><option key={s.id} value={s.id}>{label("semesters",s)}</option>)}</select></label>
    <label className="school-filter">Kelas<select value={kelas} onChange={e=>{setKelas(e.target.value);setPage(1)}}><option value="">Semua Kelas</option>
     {(meta?.kelas??[]).map(k=><option key={k.id} value={k.id}>{label("kelas",k)}</option>)}</select></label></>:null}
   <div className="school-toolbar-actions"><Link className="btn outline sm" href="/pembelajaran">Pembelajaran</Link><Link className="btn outline sm" href="/pembelajaran/rekap">Rekap</Link></div>
  </div>
  {error?<p role="alert" className="alert">{error}</p>:null}
  <div className="card"><div className="table-shell" role="region" aria-label={conf.title} tabIndex={0}>
   <table className="data school-table"><thead><tr><th className="col-no">No.</th>{columns.map(f=><th key={f.name}>{f.label}</th>)}{canEdit?<th>Aksi</th>:null}</tr></thead><tbody>
    {busy?<tr><td colSpan={columns.length+2}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={columns.length+2}>Belum ada data.</td></tr>:
     items.map((item,i)=><tr key={item.id}><td>{(page-1)*50+i+1}</td>{columns.map(f=><td key={f.name}>{view(item,f)}</td>)}
      {canEdit?<td><div className="actions"><button type="button" className="btn outline sm" onClick={()=>setEdit(item)}>Ubah</button><button type="button" className="btn outline sm" onClick={()=>void remove(item)}>Hapus</button></div></td>:null}</tr>)}
   </tbody></table></div></div>
  <div className="school-pagination"><span>{total} data · Halaman {page} / {Math.max(1,Math.ceil(total/50))}</span><div className="actions">
   <button className="btn outline sm" type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</button>
   <button className="btn outline sm" type="button" disabled={page*50>=total} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div></div>
  {edit&&meta?<LearningEditor key={edit==="new"?"new":edit.id} resource={resource} fields={conf.fields} row={edit==="new"?null:edit}
    semesterId={semester} kelasId={kelas} meta={meta} onClose={()=>setEdit(null)}
    onSaved={()=>{setEdit(null);toast("Data disimpan");setRevision(x=>x+1)}}/>:null}
 </section>;
}
function LearningEditor({resource,fields,row,semesterId,kelasId,meta,onClose,onSaved}:{resource:string;fields:LearningField[];row:Row|null;semesterId:string;kelasId:string;meta:Meta;onClose:()=>void;onSaved:()=>void}){
 const [values,setValues]=useState<Record<string,string|boolean>>(()=>{
  const data:Record<string,string|boolean>={};
  for(const f of fields){const x=row?.[f.name];
   if(f.type==="boolean")data[f.name]=typeof x==="boolean"?x:f.name==="aktif";
   else if(x!=null)data[f.name]=f.type==="date"?dateValue(x):String(x);
   else data[f.name]=f.name==="semester_id"?semesterId:f.name==="kelas_id"?kelasId:f.name==="status"?"Proses":f.name==="perkembangan"?"Proses":"";
  }
  return data;
 });
 const [students,setStudents]=useState<Opt[]>([]),[saving,setSaving]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  if(!fields.some(f=>f.name==="santri_id"))return;
  const kelas=String(values.kelas_id??""),semester=String(values.semester_id??""),date=String(values.tanggal??"");
  if(!kelas||!semester||!date){setStudents([]);return}
  let active=true;const query=new URLSearchParams({kelas_id:kelas,semester_id:semester,tanggal:date});
  void api<{items:Row[]}>("/api/pembelajaran/daftar-hadir?"+query.toString()).then(r=>{
   if(active)setStudents(r.items.map(s=>({value:s.id,label:String(s.nama)+(s.nis?" · "+s.nis:"")})));
  }).catch(()=>{if(active)setStudents([])});
  return()=>{active=false}
 },[values.kelas_id,values.semester_id,values.tanggal,fields]);
 const fieldOpts=(f:LearningField)=>{
  if(f.name==="santri_id")return students;
  if(f.name==="jadwal_id"&&values.semester_id)return choices(meta,"jadwal").filter(v=>meta.jadwal.find(j=>j.id===v.value)?.semester_id===values.semester_id);
  return f.options??choices(meta,f.lookup??"");
 };
 async function submit(e:FormEvent){
  e.preventDefault();setSaving(true);setError("");
  const data:Record<string,unknown>={};
  for(const field of fields)data[field.name]=field.type==="boolean"?values[field.name]===true:values[field.name]||"";
  try{await api("/api/pembelajaran/"+resource+(row?"/"+row.id:""),{method:row?"PATCH":"POST",body:JSON.stringify(data)});onSaved()}
  catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan");setSaving(false)}
 }
 return <Dialog title={(row?"Ubah ":"Tambah ")+LEARNING_SCHEMA[resource].title} onClose={onClose}>
  <form className="form-grid school-form" onSubmit={e=>void submit(e)}>
   {error?<p className="alert" role="alert">{error}</p>:null}
   {fields.map(f=><label key={f.name}>{f.label}
    {f.type==="boolean"?<input type="checkbox" checked={values[f.name]===true} onChange={e=>setValues(v=>({...v,[f.name]:e.target.checked}))}/>:
     f.type==="select"?<select value={String(values[f.name]??"")} required={f.required} onChange={e=>setValues(v=>({...v,[f.name]:e.target.value}))}>
      <option value="">Pilih…</option>{fieldOpts(f).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
     f.type==="memo"?<textarea rows={3} maxLength={6000} required={f.required} value={String(values[f.name]??"")} onChange={e=>setValues(v=>({...v,[f.name]:e.target.value}))}/>:
     <input type={f.type==="date"?"date":f.type==="number"?"number":"text"} required={f.required} value={String(values[f.name]??"")}
      onChange={e=>setValues(v=>({...v,[f.name]:e.target.value}))}/>}
    </label>)}
   <div className="dialog-actions"><button className="btn outline" type="button" disabled={saving} onClick={onClose}>Batal</button>
    <button className="btn" type="submit" disabled={saving}>{saving?"Menyimpan…":"Simpan"}</button></div>
  </form>
 </Dialog>;
}
