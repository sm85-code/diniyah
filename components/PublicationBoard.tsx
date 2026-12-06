"use client";
import {useEffect,useState} from "react";
import {ActionMenu} from "./ActionMenu";
import {CorrectionInputs} from "./CorrectionInputs";
import {PublicationPreview} from "./PublicationPreview";
import {useAuth} from "./Providers";
// Shared page: teachers see it as "Input Nilai" (own class + subject only, enforced by the API); admin, head and operator keep the publication tools.
export function PublicationBoard(){
 const {user}=useAuth(),teacher=user?.role==="asatidz";
 const [list,setList]=useState<any[]>([]),[id,setId]=useState(""),[data,setData]=useState<any>(null),[error,setError]=useState(""),[reason,setReason]=useState(""),[changes,setChanges]=useState<Record<string,string>>({}),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[notice,setNotice]=useState("");
 async function request(url:string,body?:any){const r=await fetch(url,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
 async function load(key:string){setData(null);setChanges({});setCode("");if(key)try{setData(await request("/api/publikasi-ujian?jadwal="+encodeURIComponent(key)))}catch(e){setError(String(e))}}
 useEffect(()=>{request("/api/publikasi-ujian").then(d=>{setList(d.items);setNotice(d.pesan??"")}).catch(e=>setError(String(e))).finally(()=>setLoaded(true))},[]);
 async function act(action:string,extra:any={}){setBusy(true);setError("");try{const d=await request("/api/publikasi-ujian",{jadwal:id,revisi:data.jadwal.revisi,action,alasan:reason,...extra});if(d.kode)setCode(d.kode);else{await load(id);setList((await request("/api/publikasi-ujian")).items)}}catch(e){setError(String(e))}finally{setBusy(false)}}
 const changed=Object.keys(changes).length;
 const current=(pid:string,kid:string)=>data.marks.find((n:any)=>n.peserta_id===pid&&n.komponen_id===kid);
 function saveScores(){const items=Object.entries(changes).filter(([,v])=>v!=="").map(([k,v])=>{const [peserta_id,komponen_id]=k.split(":");return {peserta_id,komponen_id,nilai:Number(v),catatan:current(peserta_id,komponen_id)?.catatan??""}});if(!items.length){setError("Nilai kosong tidak disimpan");return}void act("nilai",{items})}
 return <section className="page school-page pn-page">
  <div className="section-head"><div><h1>{teacher?"Input Nilai":"Publikasi Hasil Ujian"}</h1><p className="lede">{teacher?"Isi nilai santri per komponen untuk kelas dan mapel yang Anda ajar.":"Nilai resmi, verifikasi, dan publikasi bertahap per kelas dan mapel."}</p></div>{!teacher&&<a className="btn outline sm" href="/hasil-ujian" target="_blank" rel="noreferrer">Buka halaman publik</a>}</div>
  <div className="card pn-pick"><label>{teacher?"Kelas dan mapel":"Periode / Jenjang / Kelas / Mapel"}
   <select value={id} onChange={e=>{setId(e.target.value);setError("");void load(e.target.value)}}><option value="">{teacher?"Pilih kelas dan mapel":"Pilih jadwal ujian"}</option>{list.map(j=><option key={j.id} value={j.id}>{teacher?j.periode+" · "+j.kelas+" · "+j.mapel+" ("+j.status+")":j.periode+" · "+j.jenjang+" · "+j.kelas+" · "+j.mapel+" ("+j.status+")"}</option>)}</select></label>
   {loaded&&!list.length&&!error&&<p className="pn-empty">{notice||"Belum ada jadwal ujian yang tersedia untuk akun ini."}</p>}
   {error&&<p className="alert" role="alert">{error}</p>}</div>
  {data&&<>
   <p className="pn-meta">Peserta: {data.items.length} · Lengkap: {data.items.filter((p:any)=>p.akhir!==null).length} · Status: {data.jadwal.status}</p>
   {data.perubahan_setelah_publikasi&&<p className="pn-flag" role="status">Ada perubahan nilai setelah publikasi, perlu verifikasi dan publikasi ulang.</p>}
   <p className="pn-note">Catatan per komponen nilai dapat dibaca wali santri melalui kode akses pribadi setelah dipublikasikan. Gunakan catatan yang layak disampaikan kepada wali.</p>
   <div className="card"><div className="table-shell" role="region" aria-label="Nilai santri" tabIndex={0}>
    <table className="data pg-table pn-nilai" style={{minWidth:150+data.parts.length*44}}>
     <thead><tr><th className="col-no">No.</th><th className="pn-c-nama">Santri</th>{data.parts.map((p:any)=><th key={p.id} className="pn-c-in" title={p.nama+" ("+Number(p.bobot)+"%)"}>{p.nama}<small className="pg-sub">{Number(p.bobot)}%</small></th>)}<th className="pn-c-akhir">Akhir</th></tr></thead>
     <tbody>{data.items.map((p:any,i:number)=><tr key={p.peserta_id}><td className="col-no num">{i+1}</td><td className="pn-c-nama"><div className="pn-namerow"><strong>{p.nama}</strong>{data.lead&&<ActionMenu label={"Aksi untuk "+p.nama} items={[{label:"Buat kode akses",disabled:busy,onSelect:()=>{if(window.confirm("Buat kode baru? Kode sebelumnya tidak berlaku."))void act("kode",{peserta_id:p.peserta_id})}}]}/>}</div></td>
      {data.parts.map((part:any)=>{const k=p.peserta_id+":"+part.id;return <td key={k} className="pn-c-in"><input className="pn-in" aria-label={p.nama+" "+part.nama} type="number" inputMode="numeric" min="0" max="100" step="1" value={changes[k]??current(p.peserta_id,part.id)?.nilai??""} onChange={e=>setChanges(v=>({...v,[k]:e.target.value}))}/></td>})}
      <td className="pn-c-akhir num">{p.akhir??"—"}</td>
     </tr>)}</tbody>
    </table></div></div>
   <div className="pn-savebar"><span>{changed?changed+" perubahan belum disimpan":"Tidak ada perubahan"}</span><button className="btn" disabled={busy||!changed} onClick={saveScores}>Simpan nilai</button></div>
   {data.lead&&<div className="card pn-actions"><label>Alasan tindakan<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label><div className="pn-action-row">{["verifikasi","publikasi","tarik"].map(a=><button key={a} className={a==="tarik"?"btn outline sm":"btn sm"} disabled={busy||!reason.trim()||changed>0} onClick={()=>void act(a)}>{a}</button>)}</div></div>}
   {code&&<p className="pn-flag" role="status">Kode baru (simpan dan berikan hanya kepada wali terkait): <code>{code}</code></p>}
   {data.lead&&<PublicationPreview key={"pratinjau-"+id} preview={data.preview??[]} history={data.history??[]} status={data.jadwal.status} dirty={changed>0}/>}
   <CorrectionInputs key={"koreksi-"+id} people={data.items} details={data.details??[]} busy={busy} save={items=>void act("koreksi",{items})}/>
  </>}
 </section>
}
