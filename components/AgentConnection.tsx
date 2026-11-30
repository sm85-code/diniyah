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
  if(state?.owner_key_generated&&!window.confirm("Kunci API lama akan dinonaktifkan. Lanjutkan?"))return;
  setBusy(true);setMessage("");setToken("");
  try{
   const response=await fetch("/api/ai-agent/connection",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Pembuatan kunci gagal");
   setToken(data.token);
   setState({configured:true,owner_key_generated:true,rotated_at:data.rotated_at});
   setVisible(false);
   setMessage("Kunci API baru aktif. Kunci ini untuk klien MCP lain yang mendukung API Key, BUKAN untuk ChatGPT.");
  }catch(e){setMessage(e instanceof Error?e.message:"Gagal membuat kunci")}
  finally{setBusy(false)}
 }
 return <section className="panel" style={{padding:"1.25rem",marginTop:"1rem"}}>
  <h2 style={{margin:"0 0 .5rem"}}>Koneksi Privat ChatGPT (OAuth)</h2>
  <p>ChatGPT membutuhkan autentikasi OAuth. <strong>Tidak perlu membuat kunci API pemilik</strong> untuk koneksi ChatGPT.</p>
  <p>Di ChatGPT versi web, buka <a href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer">Plugins</a>, tekan <strong>+</strong>, lalu pilih <strong>Add custom MCP server</strong>. Daftarkan alamat server berikut dan pilih autentikasi OAuth dengan pendaftaran klien otomatis (DCR) bila diminta.</p>
  <p style={{overflowWrap:"anywhere"}}><strong>Alamat server MCP:</strong> <code>https://diniyah.banihusen.web.id/mcp</code></p>
  <p>Saat menghubungkan, ChatGPT akan membuka halaman login Diniyah. Masuk sebagai administrator dan tekan <strong>Izinkan koneksi privat</strong>. Jangan membagikan kata sandi maupun token melalui chat.</p>
  <p>Plugin utama yang tetap dipertahankan: <a href="https://chatgpt.com/plugins/plugins_6b0d393e36988191a0c067cdaf633172" target="_blank" rel="noopener noreferrer">AI Diniyah Agent</a>. Setelah App terdaftar, App ID koneksinya dapat ditautkan ke plugin yang sama.</p>
  <details style={{marginTop:"1rem"}}>
   <summary>Koneksi API Key lama (untuk klien selain ChatGPT)</summary>
   <p>Kunci API lama opsional. Pembuatan ulang kunci mencabut kunci sebelumnya.</p>
   <p>Status: {state===null?"Memuat…":state.owner_key_generated?"Kunci aktif":state.configured?"Kunci lingkungan lama tersedia":"Belum ada kunci"}{state?.rotated_at?" · "+new Date(state.rotated_at*1000).toLocaleString("id-ID"):""}</p>
   <button type="button" className="btn sm" disabled={busy} onClick={()=>void rotate()}>{busy?"Memproses…":"Buat / Ganti Kunci API Lama"}</button>
   {token?<div style={{marginTop:"1rem",padding:".85rem",border:"1px solid #cad4ce",borderRadius:".6rem"}}>
    <p><strong>Rahasia, hanya tampil sekali.</strong></p>
    <div style={{display:"flex",gap:".5rem",alignItems:"center",flexWrap:"wrap"}}>
     <input aria-label="Kunci MCP lama sekali tampil" type={visible?"text":"password"} value={token} readOnly autoComplete="off" style={{flex:"1 1 200px",minWidth:0}}/>
     <button type="button" className="btn sm" onClick={()=>setVisible(v=>!v)}>{visible?"Sembunyikan":"Lihat"}</button>
     <button type="button" className="btn sm" onClick={()=>{void navigator.clipboard.writeText(token).then(()=>setMessage("Kunci disalin."),()=>setMessage("Penyalinan otomatis gagal."))}}>Salin</button>
    </div>
   </div>:null}
  </details>
  {message?<p role="status" style={{marginTop:".8rem"}}>{message}</p>:null}
 </section>;
}
