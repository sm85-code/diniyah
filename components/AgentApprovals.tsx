"use client";
import {useEffect,useState} from "react";
type Approval={id:string;tool:string;arguments:Record<string,unknown>;state:string;expires_at:number;created_at:number;decided_at:number|null};
export function AgentApprovals(){
 const [items,setItems]=useState<Approval[]>([]);
 const [busy,setBusy]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 async function refresh(){
  try{
   const res=await fetch("/api/ai-agent/approvals",{cache:"no-store",credentials:"same-origin"});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error??"Gagal memuat");
   setItems(data.items??[]);
  }catch(e){setMessage(e instanceof Error?e.message:"Gagal memuat permintaan")}
 }
 useEffect(()=>{void refresh()},[]);
 async function decision(id:string,approve:boolean){
  setBusy(id);setMessage("");
  try{
   const res=await fetch("/api/ai-agent/approvals",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,approve})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error??"Persetujuan gagal");
   setMessage(approve?"Permintaan disetujui. AI harus melanjutkan dengan approval_id yang sama.":"Permintaan ditolak.");
   await refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"Tidak dapat menyimpan keputusan")}
  finally{setBusy(null)}
 }
 const now=Math.floor(Date.now()/1000);
 return <section className="panel" style={{padding:"1.25rem",marginTop:"1rem"}}>
  <div style={{display:"flex",alignItems:"center",gap:"1rem",flexWrap:"wrap",justifyContent:"space-between"}}>
   <div><h2 style={{margin:"0 0 .4rem"}}>Persetujuan Operasi Sensitif</h2><p style={{margin:0}}>Hanya Administrator. Permintaan berlaku 15 menit, sekali pakai, dan terikat data yang disetujui.</p></div>
   <button className="btn sm" type="button" onClick={()=>void refresh()}>Muat ulang</button>
  </div>
  {message?<p role="status" style={{marginTop:".8rem"}}>{message}</p>:null}
  <div style={{overflowX:"auto",marginTop:"1rem"}}>
   <table className="data" style={{width:"100%",minWidth:"720px"}}>
    <thead><tr><th>Waktu</th><th>Alat</th><th>Parameter yang diminta AI</th><th>Status</th><th>Tindakan</th></tr></thead>
    <tbody>{items.map(item=>{
      const pending=item.state==="pending"&&item.expires_at>now;
      return <tr key={item.id}><td>{new Date(item.created_at*1000).toLocaleString("id-ID")}</td><td><strong>{item.tool}</strong></td>
       <td><details><summary>Lihat detail</summary><pre style={{maxWidth:"420px",maxHeight:"240px",overflow:"auto",whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:".75rem"}}>{JSON.stringify(item.arguments,null,2)}</pre><small>ID: {item.id}</small></details></td>
       <td>{pending?"Menunggu":item.state==="pending"?"Kedaluwarsa":item.state==="approved"?"Disetujui":item.state==="rejected"?"Ditolak":"Sudah dipakai"}</td>
       <td>{pending?<span style={{display:"flex",gap:".5rem"}}><button type="button" className="btn sm" disabled={busy!==null} onClick={()=>void decision(item.id,true)}>Setujui</button><button type="button" className="btn sm" disabled={busy!==null} onClick={()=>void decision(item.id,false)}>Tolak</button></span>:"—"}</td></tr>
    })}
    {!items.length?<tr><td colSpan={5}>Belum ada permintaan persetujuan.</td></tr>:null}</tbody>
   </table>
  </div>
 </section>;
}
