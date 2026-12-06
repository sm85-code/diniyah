"use client";
import {useRouter,useSearchParams} from "next/navigation";
import {useState,type FormEvent} from "react";
import {ApiError,api} from "@/lib/api";
import type {SessionUser} from "@/lib/types";
import {useAuth} from "./Providers";
function safeNext(v:string|null){return v&&v.startsWith("/")&&!v.startsWith("//")?v:"/";}
export function LoginForm(){
 const router=useRouter(),params=useSearchParams(),{setUser}=useAuth();
 const [username,setUsername]=useState(""),[password,setPassword]=useState("");
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{const data=await api<{user:SessionUser}>("/api/masuk",{method:"POST",body:JSON.stringify({username,password})});
   setUser(data.user);router.push(safeNext(params.get("next")));router.refresh();
  }catch(e){setError(e instanceof ApiError?e.message:"Tidak dapat masuk.");setBusy(false);}
 }
 return <div className="page auth-page"><div className="login-wrap">
  <aside className="login-showcase" aria-label="Madrasah Diniyah Bani Husen">
   <span className="login-showcase-kicker">MADRASAH DINIYAH BANI HUSEN</span>
   <div className="login-showcase-message"><span className="login-showcase-mark" aria-hidden="true">✦</span><h2>Ilmu yang tumbuh, <br/>adab yang terjaga.</h2><p>Ruang administrasi pendidikan Madrasah Diniyah Bani Husen, Pangandaran.</p></div>
   <span className="login-showcase-foot">PANGANDARAN · JAWA BARAT</span>
  </aside>
  <form className="login-card form-grid" onSubmit={e=>void submit(e)}>
   <div className="login-intro"><img className="school-login-logo" src="/api/madrasah/logo" alt="Logo Madrasah Diniyah Bani Husen"/><p className="school-eyebrow">PORTAL MADRASAH</p><h1>Selamat datang</h1><p className="lede">Masuk untuk mengakses administrasi dan data akademik madrasah.</p></div>
   {error?<p className="alert" role="alert">{error}</p>:null}
   <label>Nama pengguna<input autoComplete="username" value={username} required onChange={e=>setUsername(e.target.value)} placeholder="Nama pengguna"/></label>
   <label>Kata sandi<input type="password" autoComplete="current-password" value={password} required onChange={e=>setPassword(e.target.value)} placeholder="Kata sandi"/></label>
   <button className="btn" disabled={busy} type="submit">{busy?"Memproses…":"Masuk ke Sistem"}<span aria-hidden="true">→</span></button>
   <p className="login-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg> Akses khusus pengguna terdaftar.</p>
  </form>
 </div></div>;
}