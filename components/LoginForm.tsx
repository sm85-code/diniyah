"use client";
import Link from "next/link";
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
 return <div className="page"><div className="login-wrap"><form className="login-card form-grid" onSubmit={e=>void submit(e)}>
  <div><img className="school-login-logo" src="/api/madrasah/logo" alt="Logo Madrasah Diniyah Bani Husen" /><p className="school-eyebrow">MADRASAH DINIYAH BANI HUSEN</p><h1>Masuk</h1><p className="lede">Gunakan akun administrasi madrasah Anda. Data santri hanya dapat diakses setelah masuk.</p></div>
  {error?<p className="alert">{error}</p>:null}
  <label>Nama pengguna<input autoComplete="username" value={username} required onChange={e=>setUsername(e.target.value)}/></label>
  <label>Kata sandi<input type="password" autoComplete="current-password" value={password} required onChange={e=>setPassword(e.target.value)}/></label>
  <button className="btn" disabled={busy} type="submit">{busy?"Memproses…":"Masuk"}</button>
  <Link href="/" className="text-link">Kembali</Link>
 </form></div></div>;
}
