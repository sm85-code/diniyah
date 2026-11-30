"use client";
import {useEffect,useState} from "react";
type Status={configured:boolean;owner_key_generated:boolean;rotated_at:number|null};
export function AgentConnection(){
 const [state,setState]=useState<Status|null>(null);
 const [token,setToken]=useState("");
 const [visible,setVisible]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  let active=true;
  fetch("/api/ai-agent/connection",{credentials:"same-origin",cache:"no-store"}).then(async response=>{
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Gagal memuat status");
   if(active)setState(data);
  }).catch(e=>{if(active)setMessage(e instanceof Error?e.message:"Gagal memuat status")});
  return ()=>{active=false};
 },[]);
 async function rotate(){
  if(state?.owner_key_generated&&!window.confirm("Kunci saat ini akan dinonaktifkan. Lanjutkan membuat kunci baru?"))return;
  setBusy(true);setMessage("");setToken("");
  try{
   const response=await fetch("/api/ai-agent/connection",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Pembuatan kunci gagal");
   setToken(data.token);
   setState({configured:true,owner_key_generated:true,rotated_at:data.rotated_at});
   setVisible(false);
   setMessage("Kunci baru aktif. Salin sekarang ke pengaturan koneksi AI Diniyah Agent di ChatGPT; kunci tidak bisa ditampilkan ulang.");
  }catch(e){setMessage(e instanceof Error?e.message:"Gagal membuat kunci")}
  finally{setBusy(false)}
 }
 return <section className="panel" style={{padding:"1.25rem",marginTop:"1rem"}}>
  <h2 style={{margin:"0 0 .4rem"}}>Koneksi Privat ChatGPT</h2>
  <p style={{margin:0}}>Buka plugin <a href="https://chatgpt.com/plugins/plugins_6b0d5b09596c8191907f3ba3e558cd14" target="_blank" rel="noopener noreferrer">AI Diniyah Agent</a> di akun ChatGPT Anda. Hubungkan MCP menggunakan API Key / Bearer di pengaturan plugin. Kunci hanya dapat dibuat oleh Administrator.</p>
  <p style={{marginTop:".75rem"}}>Status: {state===null?"Memuat…":state.owner_key_generated?"Kunci koneksi admin aktif":state.configured?"Koneksi lama tersedia; buat kunci baru untuk ChatGPT":"Belum dikonfigurasi"}{state?.rotated_at?" · Dibuat "+new Date(state.rotated_at*1000).toLocaleString("id-ID"):""}</p>
  <button type="button" className="btn sm" disabled={busy} onClick={()=>void rotate()}>{busy?"Memproses…":"Buat / Ganti Kunci Koneksi"}</button>
  {token?<div style={{marginTop:"1rem",padding:".85rem",border:"1px solid var(--border, #cad4ce)",borderRadius:".6rem"}}>
   <p style={{marginTop:0}}><strong>Rahasia — hanya tampil satu kali.</strong> Jangan kirim lewat chat atau grup.</p>
   <div style={{display:"flex",gap:".5rem",alignItems:"center",flexWrap:"wrap"}}>
    <input aria-label="Kunci MCP sekali tampil" type={visible?"text":"password"} value={token} readOnly autoComplete="off" style={{flex:"1 1 200px",minWidth:0}}/>
    <button type="button" className="btn sm" onClick={()=>setVisible(v=>!v)}>{visible?"Sembunyikan":"Lihat"}</button>
    <button type="button" className="btn sm" onClick={()=>{void navigator.clipboard.writeText(token).then(()=>setMessage("Kunci disalin. Masukkan di pengaturan plugin ChatGPT."),()=>setMessage("Tidak dapat menyalin otomatis; gunakan tombol Lihat."))}}>Salin</button>
   </div>
  </div>:null}
  {message?<p role="status" style={{marginTop:".8rem"}}>{message}</p>:null}
 </section>;
}
