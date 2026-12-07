"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {CorrectionInputs} from "./CorrectionInputs";
import {PublicationPreview} from "./PublicationPreview";
import {useAuth} from "./Providers";
// Shared page: teachers see it as "Input Nilai" (own class + subject only, enforced by the API); admin, head and operator keep the publication tools.
export function PublicationBoard(){
 const {user}=useAuth(),teacher=user?.role==="asatidz";
 const [list,setList]=useState<any[]>([]),[id,setId]=useState(""),[data,setData]=useState<any>(null),[error,setError]=useState(""),[reason,setReason]=useState(""),[changes,setChanges]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[notice,setNotice]=useState("");
 async function request(url:string,body?:any){const r=await fetch(url,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
 async function load(key:string){setData(null);setChanges({});if(key)try{setData(await request("/api/publikasi-ujian?jadwal="+encodeURIComponent(key)))}catch(e){setError(String(e))}}
 useEffect(()=>{request("/api/publikasi-ujian").then(d=>{setList(d.items);setNotice(d.pesan??"")}).catch(e=>setError(String(e))).finally(()=>setLoaded(true))},[]);
 async function act(action:string,extra:any={}){setBusy(true);setError("");try{await request("/api/publikasi-ujian",{jadwal:id,revisi:data.jadwal.revisi,action,alasan:reason,...extra});await load(id);setList((await request("/api/publikasi-ujian")).items)}catch(e){setError(String(e))}finally{setBusy(false)}}
 const changed=Object.keys(changes).length;
 const locked=data?.jadwal?.periode_status==="Dikunci",signed=new Set<string>(data?.disahkan??[]);
 const current=(pid:string,kid:string)=>data.marks.find((n:any)=>n.peserta_id===pid&&n.komponen_id===kid);
 function saveScores(){const entries=Object.entries(changes).filter(([,v])=>v.trim()!=="");if(entries.some(([,v])=>!(/^(?:-|[0-9]{1,3})$/.test(v.trim()))||(v.trim()!=="-"&&Number(v)>100))){setError("Masukkan nilai bulat 0–100 atau - untuk santri belum ujian.");return}const items=entries.map(([k,v])=>{const [peserta_id,komponen_id]=k.split(":");return {peserta_id,komponen_id,nilai:v.trim()==="-"?"-":Number(v),catatan:current(peserta_id,komponen_id)?.catatan??""}});if(!items.length){setError("Nilai kosong tidak disimpan");return}void act("nilai",{items})}
 return <section className="page school-page pn-page">
  <div className="section-head"><div><h1>{teacher?"Input Nilai":"Input Nilai & Publikasi"}</h1><p className="lede">{teacher?"Isi nilai santri per komponen untuk kelas dan mapel yang Anda ajar.":"Satu tempat untuk mengisi nilai, verifikasi, dan publikasi per kelas dan mapel."} Ketik - untuk santri yang belum ujian. Nilai boleh diubah selama periode belum dikunci.</p></div>{!teacher&&<div className="actions">{user&&["admin","kepala_madrasah"].includes(user.role)?<Link className="btn outline sm" href="/ujian/kode-akses">Kode Akses Santri</Link>:null}<a className="btn outline sm" href="/hasil-ujian" target="_blank" rel="noreferrer">Buka halaman publik</a></div>}</div>
  <div className="card pn-pick"><label>{teacher?"Kelas dan mapel":"Periode / Jenjang / Kelas / Mapel"}
   <select value={id} onChange={e=>{setId(e.target.value);setError("");void load(e.target.value)}}><option value="">{teacher?"Pilih kelas dan mapel":"Pilih jadwal ujian"}</option>{list.map(j=><option key={j.id} value={j.id}>{teacher?j.periode+" · "+j.kelas+" · "+j.mapel+" ("+j.status+")":j.periode+" · "+j.jenjang+" · "+j.kelas+" · "+j.mapel+" ("+j.status+")"}</option>)}</select></label>
   {loaded&&!list.length&&!error&&<p className="pn-empty">{notice||"Belum ada jadwal ujian yang tersedia untuk akun ini."}</p>}
   {error&&<p className="alert" role="alert">{error}</p>}</div>
  {data&&<>
   {locked?<p className="pn-flag" role="status">Periode ujian terkunci, jadi nilai tidak dapat diubah. Admin atau Kepala Madrasah dapat membukanya lewat Buka kunci di <Link href="/ujian">Dashboard Ujian</Link>.</p>:null}
   <p className="pn-meta">Peserta: {data.items.length} · Lengkap: {data.items.filter((p:any)=>p.akhir!==null).length} · Status: {data.jadwal.status}</p>
   {data.perubahan_setelah_publikasi&&<p className="pn-flag" role="status">Ada perubahan nilai setelah publikasi, perlu verifikasi dan publikasi ulang.</p>}
   <p className="pn-note">Catatan per komponen nilai dapat dibaca wali santri melalui kode akses pribadi setelah dipublikasikan. Gunakan catatan yang layak disampaikan kepada wali.</p>
   <div className="card"><div className="table-shell" role="region" aria-label="Nilai santri" tabIndex={0}>
    <table className="data pg-table pn-nilai" style={{minWidth:150+data.parts.length*44}}>
     <thead><tr><th className="col-no">No.</th><th className="pn-c-nama">Santri</th>{data.parts.map((p:any)=><th key={p.id} className="pn-c-in" title={p.nama+" ("+Number(p.bobot)+"%)"}>{p.nama}<small className="pg-sub">{Number(p.bobot)}%</small></th>)}<th className="pn-c-akhir">Akhir</th></tr></thead>
     <tbody>{data.items.map((p:any,i:number)=><tr key={p.peserta_id}><td className="col-no num">{i+1}</td><td className="pn-c-nama"><div className="pn-namerow"><strong>{p.nama}</strong>{signed.has(p.peserta_id)?<small className="pg-sub">Rapor disahkan</small>:null}</div></td>
      {data.parts.map((part:any)=>{const k=p.peserta_id+":"+part.id;return <td key={k} className="pn-c-in"><input className="pn-in" disabled={locked||signed.has(p.peserta_id)} aria-label={p.nama+" "+part.nama} type="text" inputMode="text" maxLength={3} placeholder="" value={changes[k]??(current(p.peserta_id,part.id)?current(p.peserta_id,part.id).nilai??"-":"")} onChange={e=>setChanges(v=>({...v,[k]:e.target.value}))}/></td>})}
      <td className="pn-c-akhir num">{p.akhir??"-"}</td>
     </tr>)}</tbody>
    </table></div></div>
   <div className="pn-savebar"><span>{changed?changed+" perubahan belum disimpan":"Tidak ada perubahan"}</span><button className="btn" disabled={busy||!changed||locked} onClick={saveScores}>Simpan nilai</button></div>
   {data.lead&&<div className="card pn-actions"><label>Alasan tindakan<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label><div className="pn-action-row">{["verifikasi","publikasi","tarik"].map(a=><button key={a} className={a==="tarik"?"btn outline sm":"btn sm"} disabled={busy||!reason.trim()||changed>0} onClick={()=>void act(a)}>{a}</button>)}</div></div>}
   {data.lead&&<p className="pn-note">Kode akses wali dibuat dan dilihat di menu <Link href="/ujian/kode-akses">Kode Akses Santri</Link>.</p>}
   {data.lead&&<PublicationPreview key={"pratinjau-"+id} preview={data.preview??[]} history={data.history??[]} status={data.jadwal.status} dirty={changed>0}/>}
   <CorrectionInputs key={"koreksi-"+id} people={data.items} details={data.details??[]} busy={busy||locked} save={items=>void act("koreksi",{items})} publication={data.lead?{status:data.jadwal.status,changed:!!data.koreksi_berubah,reason,setReason,publish:()=>void act("publikasi_koreksi")}:undefined}/>
  </>}
 </section>
}
