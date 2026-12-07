"use client";
import {scopedLevelOptions,scopedLevelValue} from "@/lib/jenjang-permissions";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {useAuth,useToast,useConfirm} from "./Providers";
import {Icon} from "./Icons";
import {api} from "@/lib/api";
import {Dialog} from "./Dialog";
import {ADMIN_SCHEMA,type AdminField} from "@/lib/administrasi-ui";
type Row={id:string;[key:string]:any};
type Meta={tahun:Row[];kelas:Row[];wali:Row[]};
type List={items:Row[];total:number};
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Jakarta"});
function dateVal(v:any){return v?String(v).slice(0,10):"—"}
function getLabel(item:Row|undefined,field:AdminField,meta:Meta|null){
 if(!item)return "—";const x=item[field.name];if(x===null||x===undefined||x==="")return "—";
 if(field.type==="date")return dateVal(x);
 if(field.lookup){const e=(meta?.[field.lookup as "tahun"|"kelas"|"wali"]??[]).find((y:Row)=>y.id===x);return String(e?.nama??x).slice(0,100)}
 return String(x).length>90?String(x).slice(0,90)+"…":String(x);
}
export function AdministrationBoard({resource}:{resource:string}){
 const {user,loading}=useAuth(),toast=useToast(),confirm=useConfirm(),config=ADMIN_SCHEMA[resource];
 async function removeItem(item:Row){
  const note=resource==="pendaftaran"&&item.status==="Diterima"?" Data santri yang sudah dibuat dari pendaftaran ini tidak ikut terhapus.":"";
  if(!(await confirm({title:"Hapus "+config.title+"?",description:"Hapus "+String(item.nomor??item.kode??item.nama??"data ini")+" secara permanen? Penghapusan tercatat di Log Aktivitas."+note,confirmLabel:"Hapus",destructive:true})))return;
  try{await api("/api/administrasi/"+resource+"/"+item.id,{method:"DELETE"});toast("Data dihapus");setRevision(x=>x+1)}
  catch(e){toast(e instanceof Error?e.message:"Gagal menghapus")}
 }
 const [meta,setMeta]=useState<Meta|null>(null),[items,setItems]=useState<Row[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1);
 const [year,setYear]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [edit,setEdit]=useState<Row|"new"|null>(null),[accept,setAccept]=useState<Row|null>(null);
 const [kelas,setKelas]=useState(""),[wali,setWali]=useState(""),[tanggal,setTanggal]=useState(today()),[acceptError,setAcceptError]=useState("");
 const canWrite=["admin","operator"].includes(user?.role??""),authorized=canWrite||user?.role==="kepala_madrasah";
 const load=useCallback(async()=>{
  if(!authorized)return;setBusy(true);setError("");
  const query=new URLSearchParams({page:String(page),size:"50"});if(resource==="pendaftaran"&&year)query.set("tahun_ajaran_id",year);
  try{const data=await api<List>("/api/administrasi/"+resource+"?"+query.toString());setItems(data.items);setTotal(data.total)}
  catch(e){setError(e instanceof Error?e.message:"Daftar gagal dimuat")}finally{setBusy(false)}
 },[authorized,resource,revision,page,year]);
 useEffect(()=>{if(!authorized)return;void api<Meta>("/api/administrasi/meta").then(setMeta).catch(e=>setError(e instanceof Error?e.message:"Referensi tidak tersedia"))},[authorized]);
 useEffect(()=>{void load()},[load]);
 async function transition(row:Row,status:"Diajukan"|"Diverifikasi"|"Ditolak"){
  const ok=await confirm({title:"Ubah status pendaftaran?",description:"Dari "+row.status+" menjadi "+status+".",confirmLabel:"Ya, Ubah"});
  if(!ok)return;
  try{await api("/api/administrasi/pendaftaran/"+row.id+"/status",{method:"POST",body:JSON.stringify({status})});
   toast("Status pendaftaran diperbarui");setRevision(x=>x+1)}
  catch(e){toast(e instanceof Error?e.message:"Gagal mengubah status")}
 }
 async function publish(row:Row){
  const ok=await confirm({title:"Terbitkan Surat?",description:"Setelah diterbitkan, isi dan nomor surat ini dikunci. Pastikan telah diperiksa.",confirmLabel:"Terbitkan"});
  if(!ok)return;
  try{await api("/api/administrasi/surat/"+row.id+"/terbit",{method:"POST"});toast("Surat diterbitkan");setRevision(x=>x+1)}
  catch(e){toast(e instanceof Error?e.message:"Gagal menerbitkan")}
 }
 async function acceptSubmit(e:FormEvent){
  e.preventDefault();if(!accept)return;setAcceptError("");
  try{await api("/api/administrasi/pendaftaran/"+accept.id+"/terima",{method:"POST",body:JSON.stringify({kelas_id:kelas,wali_id:wali||null,tanggal_masuk:tanggal})});
   toast("Calon santri diterima dan tercatat di Master Santri");setAccept(null);setRevision(n=>n+1)}
  catch(e){setAcceptError(e instanceof Error?e.message:"Penerimaan gagal")}
 }
 function printLetter(row:Row){
  const win=window.open("","_blank","width=800,height=1000");
  if(win)win.opener=null;
  if(!win){toast("Pop-up cetak diblokir; izinkan jendela baru");return}
  const escape=(v:unknown)=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]??x));
  const content='<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Surat '+escape(row.nomor)+'</title><style>body{font:15px Georgia,serif;max-width:760px;margin:45px auto;line-height:1.6;padding:25px;color:#111}header{text-align:center;border-bottom:3px double #333;margin-bottom:32px}h1{font-size:19px;margin:0}.subtitle{font-size:13px}.metadata{margin:22px 0}article{white-space:pre-wrap}footer{margin-top:60px;text-align:right}@media print{body{margin:0;padding:8mm}}</style></head><body><header><h1>MADRASAH DINIYAH BANI HUSEN</h1><div class="subtitle">Pangandaran</div></header><div class="metadata">Nomor: '+escape(row.nomor)+'<br>Tanggal: '+escape(dateVal(row.tanggal))+'<br>Jenis: '+escape(row.jenis)+'<br>Perihal: '+escape(row.perihal)+'<br>Kepada: '+escape(row.tujuan)+'</div><article>'+escape(row.isi)+'</article><footer>Madrasah Diniyah Bani Husen<br><small>Dokumen '+(row.status==="Terbit"?"Diterbitkan":"Draf (belum disahkan)")+'</small></footer><script>window.addEventListener("load",()=>window.print())<\/script></body></html>';
  win.document.open();win.document.write(content);win.document.close();
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!authorized)return <section className="page"><h1>Akses ditolak</h1></section>;
 const cols=config.fields.filter(f=>f.type!=="memo"&&f.name!=="tempat_lahir"&&f.name!=="telepon_wali");
 return <section className="page school-page">
  <div className="section-head"><div><h1>{config.title}</h1></div><div className="school-toolbar-actions"><Link href="/administrasi" className="btn outline sm">Dashboard</Link>
   {canWrite?<button className="btn sm" type="button" onClick={()=>setEdit("new")}>Tambah Data</button>:null}</div></div>
  {!canWrite?<p className="pn-note">Mode lihat saja untuk Kepala Madrasah.</p>:null}
  {resource==="pendaftaran"?<div className="school-toolbar"><label className="school-filter">Tahun Ajaran<select value={year} onChange={e=>{setYear(e.target.value);setPage(1)}}>
   <option value="">Semua Tahun</option>{meta?.tahun.map(x=><option value={x.id} key={x.id}>{x.nama}</option>)}</select></label></div>:null}
  {error?<p className="alert" role="alert">{error}</p>:null}
  <div className="card"><div className="table-shell" role="region" aria-label={config.title} tabIndex={0}><table className="data school-table">
   <thead><tr><th className="col-no">No.</th>{cols.map(x=><th key={x.name}>{x.label}</th>)}{resource!=="arsip"?<th>Status</th>:null}<th>Aksi</th></tr></thead><tbody>
    {busy?<tr><td colSpan={cols.length+3}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={cols.length+3}>Belum ada data.</td></tr>:
     items.map((item,i)=><tr key={item.id}><td>{(page-1)*50+i+1}</td>{cols.map(f=><td key={f.name}>{getLabel(item,f,meta)}</td>)}
      {resource!=="arsip"?<td>{item.status}</td>:null}
      <td><div className="actions">{canWrite?<>
       {(resource==="arsip"||resource==="surat"&&item.status==="Draf"||resource==="pendaftaran"&&item.status==="Diajukan")?<button className="btn outline sm" type="button" onClick={()=>setEdit(item)}>Ubah</button>:null}
       {resource==="pendaftaran"&&item.status==="Diajukan"?<button className="btn sm" type="button" onClick={()=>void transition(item,"Diverifikasi")}>Verifikasi</button>:null}
       {resource==="pendaftaran"&&item.status==="Diverifikasi"?<><button className="btn sm" type="button" onClick={()=>{setAccept(item);setKelas("");setWali("");setAcceptError("")}}>Terima</button><button className="btn outline sm" type="button" onClick={()=>void transition(item,"Diajukan")}>Revisi Data</button></>:null}
       {resource==="pendaftaran"&&["Diajukan","Diverifikasi"].includes(item.status)?<button className="btn outline sm" type="button" onClick={()=>void transition(item,"Ditolak")}>Tolak</button>:null}
       {resource==="surat"&&item.status==="Draf"?<button className="btn sm" type="button" onClick={()=>void publish(item)}>Terbitkan</button>:null}
       {!(resource==="surat"&&item.status==="Terbit"&&user?.role!=="admin")?<button className="icon-btn danger" title="Hapus" aria-label="Hapus" type="button" onClick={()=>void removeItem(item)}><Icon name="trash"/></button>:null}</>:null}
       {resource==="surat"?<button className="btn outline sm" type="button" onClick={()=>printLetter(item)}>Cetak</button>:null}
      </div></td></tr>)}
   </tbody></table></div></div>
  <div className="school-pagination"><span>{total} data · Halaman {page} / {Math.max(1,Math.ceil(total/50))}</span><div className="actions">
   <button className="btn outline sm" type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</button><button className="btn outline sm" type="button" disabled={page*50>=total} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div></div>
  {edit&&meta?<AdminEditor key={edit==="new"?"new":edit.id} resource={resource} item={edit==="new"?null:edit} meta={meta} onClose={()=>setEdit(null)} onSaved={()=>{setEdit(null);toast("Data disimpan");setRevision(n=>n+1)}}/>:null}
  {accept?<Dialog title={"Terima Santri — "+accept.nama} onClose={()=>setAccept(null)}><form className="form-grid school-form" onSubmit={e=>void acceptSubmit(e)}>
   <p>Setelah diterima, santri dan riwayat pendidikan dibuat secara atomik. Identitas yang sudah ada akan ditolak untuk menghindari duplikasi.</p>
   {acceptError?<p className="alert" role="alert">{acceptError}</p>:null}
   <label>Kelas<select required value={kelas} onChange={e=>setKelas(e.target.value)}><option value="">Pilih kelas tujuan…</option>
    {(meta?.kelas??[]).filter(c=>c.jenjang_id===accept.jenjang_id).map(c=><option key={c.id} value={c.id}>{c.nama}</option>)}</select></label>
   <label>Wali Santri yang Sudah Ada (opsional)<select value={wali} onChange={e=>setWali(e.target.value)}><option value="">Buat/cari wali sesuai pendaftaran…</option>{meta?.wali.map(w=><option key={w.id} value={w.id}>{w.nama}</option>)}</select></label>
   <label>Tanggal Masuk<input type="date" required value={tanggal} onChange={e=>setTanggal(e.target.value)}/></label>
   <div className="dialog-actions"><button className="btn outline" type="button" onClick={()=>setAccept(null)}>Batal</button><button className="btn" type="submit">Terima Santri</button></div>
  </form></Dialog>:null}
 </section>;
}
function AdminEditor({resource,item,meta,onClose,onSaved}:{resource:string;item:Row|null;meta:Meta;onClose:()=>void;onSaved:()=>void}){
 const {user}=useAuth();
 const schema=ADMIN_SCHEMA[resource];
 const [value,setValue]=useState<Record<string,string>>(()=>{
  const init:Record<string,string>={};
  for(const f of schema.fields){const x=item?.[f.name];init[f.name]=x==null?f.name==="tanggal"?today():f.name==="tahun_ajaran_id"?meta.tahun.find(y=>y.aktif)?.id??"":"":
   f.type==="date"?dateVal(x):String(x)}
  return init;
 });
 const [letters,setLetters]=useState<Row[]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{if(resource!=="arsip")return;void api<List>("/api/administrasi/surat?size=100").then(data=>setLetters(data.items)).catch(()=>setLetters([]))},[resource]);
 function opts(f:AdminField){if(f.options)return scopedLevelOptions(f.name,f.options.map(x=>({value:x,label:x})),user?.role,user?.jenjangId);
  const rows=f.lookup==="surat"?letters:(meta[f.lookup as "tahun"|"kelas"|"wali"]??[]);
  return rows.map(x=>({value:x.id,label:String(x.nomor?x.nomor+" · "+x.perihal:x.nama)}));
 }
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  const payload:Record<string,any>={};for(const f of schema.fields)payload[f.name]=scopedLevelValue(f.name,value[f.name]??"",user?.role,user?.jenjangId)||null;
  try{await api("/api/administrasi/"+resource+(item?"/"+item.id:""),{method:item?"PATCH":"POST",body:JSON.stringify(payload)});onSaved()}
  catch(e){setError(e instanceof Error?e.message:"Penyimpanan gagal");setBusy(false)}
 }
 return <Dialog title={(item?"Ubah ":"Tambah ")+schema.title} onClose={onClose}><form className="form-grid school-form" onSubmit={e=>void save(e)}>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {schema.fields.map(f=><label key={f.name}>{f.label}
   {f.type==="select"?<select required={f.required} value={scopedLevelValue(f.name,value[f.name]??"",user?.role,user?.jenjangId)} onChange={e=>setValue(v=>({...v,[f.name]:e.target.value}))}>
     {f.name==="jenjang_id"&&user?.role==="kepala_madrasah"?null:<option value="">Pilih…</option>}{opts(f).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
    f.type==="memo"?<textarea rows={4} required={f.required} maxLength={25000} value={value[f.name]??""} onChange={e=>setValue(v=>({...v,[f.name]:e.target.value}))}/>:
    <input type={f.type==="date"?"date":"text"} required={f.required} value={value[f.name]??""} onChange={e=>setValue(v=>({...v,[f.name]:e.target.value}))}/>}
  </label>)}
  <div className="dialog-actions"><button className="btn outline" type="button" onClick={onClose} disabled={busy}>Batal</button><button className="btn" type="submit" disabled={busy}>{busy?"Menyimpan…":"Simpan"}</button></div>
 </form></Dialog>;
}
