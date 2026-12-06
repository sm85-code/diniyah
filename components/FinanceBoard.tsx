"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import Link from "next/link";
import {useAuth,useToast,useConfirm} from "./Providers";
import {api} from "@/lib/api";
import {Dialog} from "./Dialog";
import {Icon} from "./Icons";
import {MONEY_CONFIG,type MoneyField} from "@/lib/keuangan-ui";
import {rupiah} from "@/lib/plan6-8-core";
type Row={id:string;[key:string]:any};
type Meta={akun:Row[];tahun:Row[];santri:Row[];asatidz:Row[];kalender:Row[];kegiatan:Row[]};
type List={items:Row[];total:number};
function today(){return new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Jakarta"})}
const money=(x:any)=>rupiah(Number(x??0));
const writable=(role?:string)=>["admin","bendahara"].includes(role??"");
function format(row:Row,f:MoneyField,m:Meta|null):string{
 const v=row[f.name];if(v===undefined||v===null||v==="")return "—";
 if(f.type==="boolean")return v?"Aktif":"Nonaktif";
 if(f.type==="date")return String(v).slice(0,10);
 if(f.type==="number")return money(v);
 if(f.lookup){const x=m?.[f.lookup]?.find((z:Row)=>z.id===v);return x?String(x.nama??x.kode)+" "+(f.lookup==="akun"?"("+x.kode+")":""):String(v).slice(0,8)}
 return String(v);
}
export function FinanceBoard({resource}:{resource:string}){
 const {user,loading}=useAuth(),toast=useToast(),confirm=useConfirm(),conf=MONEY_CONFIG[resource];
 const [meta,setMeta]=useState<Meta|null>(null),[items,setItems]=useState<Row[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState(0),[year,setYear]=useState("");
 const [revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [editing,setEditing]=useState<Row|"new"|null>(null),[paying,setPaying]=useState<Row|null>(null),[cancelling,setCancelling]=useState<Row|null>(null),[reason,setReason]=useState("");
 const canRead=writable(user?.role)||user?.role==="kepala_madrasah",canWrite=writable(user?.role);
 const load=useCallback(async()=>{
  if(!canRead)return;setBusy(true);setError("");
  try{const q=new URLSearchParams({page:String(page),size:"50"});if(year&&resource!=="akun")q.set("tahun_ajaran_id",year);
   const data=await api<List>("/api/keuangan/"+resource+"?"+q.toString());setItems(data.items);setTotal(data.total)}
  catch(e){setError(e instanceof Error?e.message:"Daftar gagal dimuat")}finally{setBusy(false)}
 },[resource,page,year,revision,canRead]);
 useEffect(()=>{if(!canRead)return;void api<Meta>("/api/keuangan/meta").then(setMeta).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat referensi"))},[canRead,revision]);
 useEffect(()=>{void load()},[load]);
 const columns=useMemo(()=>conf.fields.filter(f=>!["referensi","catatan","keterangan"].includes(f.name)),[conf]);
 function afterSave(){toast("Data berhasil disimpan");setEditing(null);setPaying(null);setRevision(x=>x+1)}
 async function cancel(e:FormEvent){
  e.preventDefault();if(!cancelling)return;
  try{await api("/api/keuangan/transaksi/"+cancelling.id+"/batalkan",{method:"POST",body:JSON.stringify({alasan:reason})});
    toast("Transaksi dibatalkan dengan jejak audit");setCancelling(null);setReason("");setRevision(n=>n+1)}
  catch(e){toast(e instanceof Error?e.message:"Tidak dapat membatalkan")}
 }
 async function remove(row:Row){
  const extra=resource==="transaksi"?" Jika transaksi ini pembayaran tagihan atau bisyarah, tagihan/bisyarah tersebut kembali belum dibayar.":"";
  if(!(await confirm({title:"Hapus "+conf.title+"?",description:"Data akan dihapus permanen (tercatat di Log Aktivitas)."+extra+" Data yang masih dipakai data lain tidak dapat dihapus.",confirmLabel:"Hapus",destructive:true})))return;
  try{await api("/api/keuangan/"+resource+"/"+row.id,{method:"DELETE"});toast("Data dihapus");setRevision(n=>n+1)}
  catch(e){toast(e instanceof Error?e.message:"Gagal menghapus")}
 }
 if(loading)return <section className="page">Memuat…</section>;
 if(!canRead)return <section className="page"><h1>Akses ditolak</h1></section>;
 return <section className="page school-page">
  <div className="section-head"><div><h1>{conf.title}</h1></div><div className="school-toolbar-actions">
   <Link href="/keuangan" className="btn outline sm">Ringkasan</Link>{!canWrite?<span className="pn-note">Lihat saja</span>:null}
   {canWrite?<button className="btn sm" type="button" onClick={()=>setEditing("new")}>Tambah Data</button>:null}</div></div>
  <div className="school-toolbar"><label className="school-filter">Tahun Ajaran
   <select value={year} onChange={e=>{setYear(e.target.value);setPage(1)}}><option value="">Semua Tahun</option>{meta?.tahun.map(y=><option key={y.id} value={y.id}>{y.nama}</option>)}</select></label></div>
  {error?<p role="alert" className="alert">{error}</p>:null}
  <div className="card"><div className="table-shell" role="region" aria-label={conf.title} tabIndex={0}>
   <table className="data school-table"><thead><tr><th className="col-no">No.</th>{columns.map(f=><th key={f.name}>{f.label}</th>)}
    {resource==="tagihan"?<><th>Dibayar</th><th>Sisa</th></>:null}
    {resource==="bisyarah"?<th>Status</th>:null}
    {resource==="transaksi"?<th>Status</th>:null}
    {canWrite?<th>Aksi</th>:null}</tr></thead><tbody>
    {busy?<tr><td colSpan={columns.length+4}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={columns.length+4}>Belum ada data.</td></tr>:
     items.map((row,i)=><tr key={row.id}><td>{(page-1)*50+i+1}</td>{columns.map(f=><td key={f.name}>{format(row,f,meta)}</td>)}
      {resource==="tagihan"?<><td>{money(row.dibayar)}</td><td>{money(row.sisa)}</td></>:null}
      {resource==="bisyarah"||resource==="transaksi"?<td>{row.status}</td>:null}
      {canWrite?<td><div className="actions">
       {resource!=="transaksi"&&!(resource==="bisyarah"&&row.status==="Dibayar")?<button type="button" className="btn outline sm" onClick={()=>setEditing(row)}>Ubah</button>:null}
       {(resource==="tagihan"&&Number(row.sisa)>0||resource==="bisyarah"&&row.status==="Terutang")?<button className="btn sm" type="button" onClick={()=>setPaying(row)}>Bayar</button>:null}
       {resource==="transaksi"&&row.status==="Aktif"?<button type="button" className="btn outline sm" onClick={()=>setCancelling(row)}>Batalkan</button>:null}
       <button className="icon-btn danger" title="Hapus" aria-label="Hapus" type="button" onClick={()=>void remove(row)}><Icon name="trash"/></button>
       </div></td>:null}</tr>)}
    </tbody></table>
  </div></div>
  <div className="school-pagination"><span>{total} data · Halaman {page} / {Math.max(1,Math.ceil(total/50))}</span><div className="actions">
   <button type="button" className="btn outline sm" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</button>
   <button type="button" className="btn outline sm" disabled={page*50>=total} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div></div>
  {editing&&meta?<FinanceEditor key={editing==="new"?"new":editing.id} resource={resource} row={editing==="new"?null:editing} meta={meta} onClose={()=>setEditing(null)} onSaved={afterSave}/>:null}
  {paying&&meta?<PaymentDialog key={paying.id} kind={resource as "tagihan"|"bisyarah"} row={paying} meta={meta} onClose={()=>setPaying(null)} onSaved={afterSave}/>:null}
  {cancelling?<Dialog title="Batalkan Transaksi" onClose={()=>setCancelling(null)}><form className="form-grid school-form" onSubmit={e=>void cancel(e)}>
   <p>Transaksi tidak dihapus; status akan berubah menjadi Batal. Tagihan dan bisyarah terkait dipulihkan.</p>
   <label>Alasan Pembatalan<textarea required value={reason} maxLength={500} onChange={e=>setReason(e.target.value)} rows={3}/></label>
   <div className="dialog-actions"><button className="btn outline" type="button" onClick={()=>setCancelling(null)}>Kembali</button><button type="submit" className="btn danger">Batalkan Transaksi</button></div>
  </form></Dialog>:null}
 </section>;
}
function FinanceEditor({resource,row,meta,onClose,onSaved}:{resource:string;row:Row|null;meta:Meta;onClose:()=>void;onSaved:()=>void}){
 const conf=MONEY_CONFIG[resource],fields=conf.fields;
 const [value,setValue]=useState<Record<string,string|boolean>>(()=>{
  const v:Record<string,string|boolean>={};for(const f of fields){const x=row?.[f.name];v[f.name]=f.type==="boolean"?(x??true):x!=null?(f.type==="date"?String(x).slice(0,10):String(x)):f.name==="tanggal"?today():f.name==="tahun_ajaran_id"?(meta.tahun.find(t=>t.aktif)?.id??""):""}return v
 });
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const opt=(field:MoneyField)=>{
  let list=field.lookup?(meta[field.lookup] as Row[]):[];
  if(field.lookup==="akun"){
   if(resource==="transaksi"&&field.name==="kas_id")list=list.filter(x=>["Kas","Bank"].includes(x.jenis)&&x.aktif);
   else if(resource==="transaksi"&&field.name==="akun_id")list=list.filter(x=>x.jenis===(value.jenis==="Keluar"?"Beban":"Pendapatan")&&x.aktif);
   else if(resource==="anggaran")list=list.filter(x=>["Pendapatan","Beban"].includes(x.jenis)&&x.aktif);
  }
  return list.map(x=>({value:x.id,label:x.kode?x.kode+" · "+x.nama:x.nama}));
 };
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  const payload:Record<string,any>={};
  for(const f of fields){const v=value[f.name];payload[f.name]=f.type==="boolean"?v===true:f.type==="number"?Number(v):v||null}
  try{await api("/api/keuangan/"+resource+(row?"/"+row.id:""),{method:row?"PATCH":"POST",body:JSON.stringify(payload)});onSaved()}
  catch(e){setError(e instanceof Error?e.message:"Penyimpanan gagal");setBusy(false)}
 }
 return <Dialog title={(row?"Ubah ":"Tambah ")+conf.title} onClose={onClose}>
  <form className="form-grid school-form" onSubmit={e=>void save(e)}>
   {error?<p className="alert" role="alert">{error}</p>:null}
   {fields.map(f=><label key={f.name}>{f.label}
    {f.type==="boolean"?<input type="checkbox" checked={value[f.name]===true} onChange={e=>setValue(v=>({...v,[f.name]:e.target.checked}))}/>:
     f.type==="select"?<select required={f.required} value={String(value[f.name]??"")} onChange={e=>setValue(v=>({...v,[f.name]:e.target.value,...(f.name==="jenis"?{akun_id:""}:{})}))}>
      <option value="">Pilih…</option>{f.options?f.options.map(o=><option key={o}>{o}</option>):opt(f).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
     <input type={f.type==="number"?"number":f.type==="date"?"date":f.type==="month"?"month":"text"} min={f.type==="number"?(f.name==="nilai"?"0":"1"):undefined}
      required={f.required} value={String(value[f.name]??"")} onChange={e=>setValue(v=>({...v,[f.name]:e.target.value}))}/>}
   </label>)}
   <div className="dialog-actions"><button type="button" className="btn outline" disabled={busy} onClick={onClose}>Batal</button>
    <button type="submit" className="btn" disabled={busy}>{busy?"Menyimpan…":"Simpan"}</button></div>
  </form>
 </Dialog>;
}
function PaymentDialog({kind,row,meta,onClose,onSaved}:{kind:"tagihan"|"bisyarah";row:Row;meta:Meta;onClose:()=>void;onSaved:()=>void}){
 const [kas,setKas]=useState(""),[akun,setAkun]=useState(""),[tanggal,setTanggal]=useState(today());
 const [jumlah,setJumlah]=useState(String(kind==="tagihan"?row.sisa:row.nominal)),[referensi,setReferensi]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const category=kind==="tagihan"?"Pendapatan":"Beban";
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{await api("/api/keuangan/"+kind+"/"+row.id+"/bayar",{method:"POST",body:JSON.stringify({kas_id:kas,akun_id:akun,tanggal,jumlah:Number(jumlah),referensi})});onSaved()}
  catch(e){setError(e instanceof Error?e.message:"Pembayaran gagal");setBusy(false)}
 }
 return <Dialog title={"Pembayaran "+(kind==="tagihan"?"Tagihan":"Bisyarah")} onClose={onClose}>
  <form className="form-grid school-form" onSubmit={e=>void save(e)}>
   <p>Nominal {kind==="tagihan"?"sisa tagihan":"bisyarah"}: <strong>{money(kind==="tagihan"?row.sisa:row.nominal)}</strong></p>
   {error?<p className="alert">{error}</p>:null}
   <label>Tanggal Bayar<input type="date" required value={tanggal} onChange={e=>setTanggal(e.target.value)}/></label>
   <label>Kas/Bank<select required value={kas} onChange={e=>setKas(e.target.value)}><option value="">Pilih…</option>{meta.akun.filter(a=>["Kas","Bank"].includes(a.jenis)&&a.aktif).map(a=><option value={a.id} key={a.id}>{a.kode} · {a.nama}</option>)}</select></label>
   <label>Akun {category}<select required value={akun} onChange={e=>setAkun(e.target.value)}><option value="">Pilih…</option>{meta.akun.filter(a=>a.jenis===category&&a.aktif).map(a=><option value={a.id} key={a.id}>{a.kode} · {a.nama}</option>)}</select></label>
   <label>Jumlah (Rp)<input type="number" min="1" max={Number(kind==="tagihan"?row.sisa:row.nominal)} required readOnly={kind==="bisyarah"} value={jumlah} onChange={e=>setJumlah(e.target.value)}/></label>
   <label>Nomor Referensi (opsional)<input maxLength={120} value={referensi} onChange={e=>setReferensi(e.target.value)}/></label>
   <div className="dialog-actions"><button className="btn outline" type="button" onClick={onClose}>Batal</button><button className="btn" type="submit" disabled={busy}>{busy?"Menyimpan…":"Catat Pembayaran"}</button></div>
  </form>
 </Dialog>;
}
