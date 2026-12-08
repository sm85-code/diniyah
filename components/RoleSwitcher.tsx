"use client";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {ROLE_LABEL,type Role} from "@/lib/validate";
export function RoleSwitcher(){const [roles,setRoles]=useState<Role[]>([]),[active,setActive]=useState<Role>("asatidz"),[error,setError]=useState("");useEffect(()=>{api<{roles:Role[],active:Role}>("/api/peran").then(d=>{setRoles(d.roles);setActive(d.active)}).catch(()=>{})},[]);if(roles.length<2)return null;return <label className="silk-role-switcher">Peran aktif<select value={active} onChange={async e=>{try{await api("/api/peran",{method:"POST",body:JSON.stringify({role:e.target.value})});window.location.assign("/")}catch{setError("Gagal mengganti peran")}}}>{roles.map(r=><option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>{error&&<small role="alert">{error}</small>}</label>}
