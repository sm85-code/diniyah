"use client";
import {scopedLevelOptions,scopedLevelValue} from "@/lib/jenjang-permissions";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {useSearchParams} from "next/navigation";
import Link from "next/link";
import {api,ApiError} from "@/lib/api";
import {EXAM_CONFIG,type ExamField} from "@/lib/ujian-ui";
import {Dialog} from "./Dialog";
import {AttendanceSheet} from "./AttendanceSheet";
import {useAuth,useConfirm,useToast} from "./Providers";
type RecordRow={id:string;[key:string]:unknown};
type Lookup={value:string;label:string};
type List={items:RecordRow[];total:number};
const master=new Set(["tahun-ajaran","semester","kelas","santri","asatidz","mata-pelajaran"]);
const examFetch=(key:string,query="")=>api<List>("/api/"+(master.has(key)?"madrasah/":"ujian/")+key+"?size=100"+query);
const who=(role?:string)=>["admin","kepala_madrasah","operator"].includes(role??"");
function stringify(v:unknown,kind:ExamField["kind"]):string{
 if(v==null||v==="")return "—";
 if(kind==="date")return String(v).slice(0,10);
 if(kind==="time")return String(v).slice(0,5);
 return String(v);
}
const lookupLabel=(key:string,r:RecordRow)=>{
 if(key==="periode")return String(r.nama)+" · "+String(r.jenjang_id).toUpperCase();
 if(key==="semester")return "Semester "+r.nomor+" · "+String(r.tahun_ajaran_id).slice(0,8);
 if(key==="jadwal")return String(r.tanggal).slice(0,10)+" · "+String(r.mulai).slice(0,5)+" · "+String(r.kelas_id).slice(0,8);
 if(key==="peserta")return String(r.nomor);
 if(key==="komponen")return String(r.nama)+" ("+r.bobot+"%)";
 if(key==="mata-pelajaran")return String(r.nama)+" · "+String(r.jenjang_id).toUpperCase();
 if(key==="kelas")return String(r.nama)+" · "+String(r.jenjang_id).toUpperCase();
 return String(r.nama??r.judul??r.nomor??r.id);
};
export function ExamBoard({resource}:{resource:string}){
 const config=EXAM_CONFIG[resource],params=useSearchParams(),{user,loading}=useAuth();
 const notify=useToast(),confirm=useConfirm();
 const [items,setItems]=useState<RecordRow[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1);
 const [selected,setSelected]=useState(params.get("periode_id")??""),[periods,setPeriods]=useState<RecordRow[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[edit,setEdit]=useState<RecordRow|"new"|null>(null);
 const [revision,setRevision]=useState(0),[lookups,setLookups]=useState<Record<string,Lookup[]>>({});
 const allowed=who(user?.role),isLead=["admin","kepala_madrasah"].includes(user?.role??"");
 const writable=allowed&&(resource!=="periode"||isLead);
 useEffect(()=>{void examFetch("periode").then(r=>setPeriods(r.items)).catch(()=>{});},[]);
 const load=useCallback(async()=>{
  if(!user||!config)return;
  setBusy(true);setError("");
  try{
   const q=config.filter&&selected?"&periode_id="+encodeURIComponent(selected):"";
   const url="/api/ujian/"+resource+"?size=50&page="+page+q;
   const r=await api<List>(url);setItems(r.items);setTotal(r.total);
  }catch(e){setError(e instanceof Error?e.message:"Gagal memuat data");}
  finally{setBusy(false)}
 },[user,resource,selected,page,revision,config]);
 useEffect(()=>{void load()},[load]);
 const fields=config?.fields??[];
 useEffect(()=>{
  if(!user)return;
  let active=true;
  const refs=[...new Set(fields.filter(x=>x.kind==="relation"&&x.lookup).map(x=>x.lookup!))];
  void Promise.all(refs.map(async key=>{
   try{const q=selected&&!master.has(key)&&!["periode","soal"].includes(key)?"&periode_id="+selected:"";
    const res=await examFetch(key,q);return {key,rows:res.items};
   }catch{return {key,rows:[] as RecordRow[]}};
  })).then(rows=>{if(!active)return;const dictionary:Record<string,Lookup[]>={};
   for(const r of rows)dictionary[r.key]=r.rows.map(x=>({value:x.id,label:lookupLabel(r.key,x)}));
   setLookups(dictionary);
  });
  return()=>{active=false};
 },[selected,resource,fields,user,revision]);
 const options=(field:ExamField)=>field.options??lookups[field.lookup??""]??[];
 async function destroy(item:RecordRow){
  const yes=await confirm({title:"Hapus data?",description:"Data terkait yang masih digunakan akan dilindungi database.",confirmLabel:"Hapus",destructive:true});
  if(!yes)return;
  try{await api("/api/ujian/"+resource+"/"+item.id,{method:"DELETE"});notify("Data dihapus");setRevision(r=>r+1)}
  catch(e){notify(e instanceof Error?e.message:"Tidak dapat menghapus")}
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!user||!["admin","kepala_madrasah","operator"].includes(user.role))return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <div className="section-head"><div><h1>{config.title}</h1></div>
  {writable?<button className="btn" type="button" onClick={()=>setEdit("new")}>Tambah Data</button>:null}</div>
  <div className="school-toolbar">
    {config.filter?<label className="school-filter">Periode ujian
     <select value={selected} onChange={e=>{setSelected(e.target.value);setPage(1)}}><option value="">Semua periode</option>{periods.map(p=><option key={p.id} value={p.id}>{String(p.nama)} ({String(p.jenjang_id)})</option>)}</select>
    </label>:null}
    <div className="school-toolbar-actions"><Link className="btn outline sm" href="/ujian">Dashboard Ujian</Link><Link className="btn outline sm" href="/rapor">Leger & Rapor</Link></div>
  </div>
  {error?<p role="alert" className="alert">{error}</p>:null}
  <div className="card"><div className="table-shell" tabIndex={0} role="region" aria-label={config.title}>
   <table className="data school-table"><thead><tr><th className="col-no">No.</th>{fields.filter(f=>!["keterangan","catatan","pertanyaan","pilihan","kunci_jawaban","petunjuk","sikap","prestasi","saran","lokasi"].includes(f.name)).map(f=><th key={f.name}>{f.label}</th>)}{writable?<th>Tindakan</th>:null}</tr></thead>
   <tbody>{busy?<tr><td colSpan={fields.length+2}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={fields.length+2}>Belum ada data.</td></tr>:items.map((item,i)=><tr key={item.id}>
    <td>{(page-1)*50+i+1}</td>
    {fields.filter(f=>!["keterangan","catatan","pertanyaan","pilihan","kunci_jawaban","petunjuk","sikap","prestasi","saran","lokasi"].includes(f.name)).map(f=><td key={f.name}>
      {f.kind==="relation"&&item[f.name]!=null?(options(f).find(o=>o.value===String(item[f.name]))?.label??String(item[f.name]).slice(0,8)):stringify(item[f.name],f.kind)}
     </td>)}
    {writable?<td><div className="actions"><button type="button" className="btn outline sm" onClick={()=>setEdit(item)}>Ubah</button>
      <button type="button" className="btn outline sm" onClick={()=>void destroy(item)}>Hapus</button>
      {resource==="naskah"?<Link className="btn outline sm" href={"/ujian/cetak/naskah?uid="+item.id}>Cetak</Link>:null}
    </div></td>:null}
   </tr>)}</tbody></table>
  </div></div>
  <div className="school-pagination"><span>{total} data · Halaman {page} / {Math.max(1,Math.ceil(total/50))}</span>
   <div className="actions"><button className="btn outline sm" type="button" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Sebelumnya</button>
   <button className="btn outline sm" type="button" disabled={page*50>=total} onClick={()=>setPage(x=>x+1)}>Berikutnya</button></div>
  </div>
  {edit?<Editor key={edit==="new"?"new":edit.id} resource={resource} item={edit==="new"?null:edit} selected={selected} fields={fields} lookups={lookups}
    onClose={()=>setEdit(null)} onSaved={()=>{setEdit(null);notify("Data berhasil disimpan");setRevision(x=>x+1)}}/>:null}
  {resource==="absensi"&&selected?<AttendanceSheet periodeId={selected}/>:null}
  {resource==="naskah"&&selected?<NaskahAttachment naskah={items} notify={notify} onSaved={()=>setRevision(x=>x+1)}/>:null}
 </section>;
}
function Editor({resource,item,selected,fields,lookups,onClose,onSaved}:{resource:string;item:RecordRow|null;selected:string;fields:ExamField[];lookups:Record<string,Lookup[]>;onClose:()=>void;onSaved:()=>void}){
 const {user}=useAuth();
 const [data,setData]=useState<Record<string,string>>(()=>{
  const out:Record<string,string>={};
  for(const f of fields){const val=item?.[f.name];if(f.name==="pilihan"&&Array.isArray(val)){out[f.name]=val.map(x=>String(x)).join("\n");continue}out[f.name]=val==null?(f.name==="periode_id"?selected:f.name==="jenis"?"Semester":f.name==="bentuk"?"Tertulis":f.name==="status"?"Hadir":f.name==="tipe"?"PG":f.name==="tugas"?"Pengawas":f.name==="keputusan"?"Belum Ditetapkan":f.name==="bobot"?"100":f.name==="waktu_menit"?"60":""):f.kind==="date"?String(val).slice(0,10):f.kind==="time"?String(val).slice(0,5):String(val)}
  return out;
 });
 const [saving,setSaving]=useState(false),[error,setError]=useState("");
 async function submit(event:FormEvent){
  event.preventDefault();if(saving)return;setSaving(true);setError("");
  const payload:Record<string,unknown>={};
  for(const f of fields){const value=scopedLevelValue(f.name,data[f.name]??"",user?.role,user?.jenjangId);payload[f.name]=f.kind==="number"?Number(value):value||null;
   if(f.kind==="choice"&&(!value||value===""))payload[f.name]=null;
  }
  if(resource==="soal")payload.pilihan=(data.pilihan??"").trim()?(data.pilihan??"").split("\n").map(x=>x.trim()).filter(Boolean):null;
  try{await api("/api/ujian/"+resource+(item?"/"+item.id:""),{method:item?"PATCH":"POST",body:JSON.stringify(payload)});onSaved()}
  catch(e){setError(e instanceof ApiError?e.message:"Gagal menyimpan");setSaving(false)}
 }
 return <Dialog title={(item?"Ubah ":"Tambah ")+EXAM_CONFIG[resource].title} onClose={onClose}>
  <form className="form-grid exam-form" onSubmit={e=>void submit(e)}>
   {error?<p role="alert" className="alert">{error}</p>:null}
   {fields.map(f=><label key={f.name}>{f.label}
    {f.kind==="choice"||f.kind==="relation"?<select required={f.required} value={scopedLevelValue(f.name,data[f.name]??"",user?.role,user?.jenjangId)} onChange={e=>setData(s=>({...s,[f.name]:e.target.value}))}>
      {f.name==="jenjang_id"&&user?.role==="kepala_madrasah"?null:<option value="">Pilih…</option>}{scopedLevelOptions(f.name,f.options??lookups[f.lookup??""]??[],user?.role,user?.jenjangId).map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select>:
     f.kind==="memo"?<textarea rows={3} value={data[f.name]??""} onChange={e=>setData(s=>({...s,[f.name]:e.target.value}))}/>:
     <input required={f.required} type={f.kind==="number"?"number":f.kind==="date"?"date":f.kind==="time"?"time":"text"}
      step={f.kind==="number"?(resource==="nilai"?"1":"0.01"):undefined} min={f.kind==="number"?0:undefined} value={data[f.name]??""} onChange={e=>setData(s=>({...s,[f.name]:e.target.value}))}/>}
    </label>)}
   <div className="dialog-actions"><button className="btn outline" type="button" disabled={saving} onClick={onClose}>Batal</button>
     <button className="btn" disabled={saving} type="submit">{saving?"Menyimpan…":"Simpan"}</button></div>
  </form>
 </Dialog>;
}
function NaskahAttachment({naskah,notify,onSaved}:{naskah:RecordRow[];notify:(s:string)=>void;onSaved:()=>void}){
 const [naskahId,setNaskahId]=useState(""),[soalId,setSoalId]=useState(""),[nomor,setNomor]=useState("1"),[soal,setSoal]=useState<RecordRow[]>([]);
 useEffect(()=>{void examFetch("soal").then(r=>setSoal(r.items)).catch(()=>{})},[]);
 async function attach(e:FormEvent){e.preventDefault();
  try{await api("/api/ujian/naskah-soal",{method:"POST",body:JSON.stringify({naskah_id:naskahId,soal_id:soalId,nomor:Number(nomor)})});notify("Soal ditambahkan");onSaved()}
  catch(e){notify(e instanceof Error?e.message:"Gagal menambah soal")}}
 async function finalize(){
  try{await api("/api/ujian/naskah-final/"+naskahId,{method:"POST",body:JSON.stringify({})});notify("Naskah telah difinalkan");onSaved()}
  catch(e){notify(e instanceof Error?e.message:"Finalisasi gagal")}
 }
 return <section className="school-panel exam-attach"><h2>Susun & Finalisasi Naskah</h2>
  <form onSubmit={e=>void attach(e)} className="school-toolbar">
   <label>Naskah<select required value={naskahId} onChange={e=>setNaskahId(e.target.value)}><option value="">Pilih naskah…</option>{naskah.map(n=><option key={n.id} value={n.id}>{String(n.judul)}</option>)}</select></label>
   <label>Soal<select required value={soalId} onChange={e=>setSoalId(e.target.value)}><option value="">Pilih soal…</option>{soal.map(q=><option key={q.id} value={q.id}>{String(q.pertanyaan).slice(0,70)}</option>)}</select></label>
   <label>Nomor<input type="number" min="1" value={nomor} onChange={e=>setNomor(e.target.value)}/></label>
   <button className="btn sm" type="submit">Tambahkan Soal</button>
   <button className="btn outline sm" type="button" disabled={!naskahId} onClick={()=>void finalize()}>Finalisasi</button>
  </form>
 </section>;
}
