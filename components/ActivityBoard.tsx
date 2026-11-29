"use client";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
type Activity={id:number;pengguna:string|null;aksi:string;entitas:string;entitas_id:string|null;waktu:string;rincian:unknown};
export function ActivityBoard(){
 const [items,setItems]=useState<Activity[]>([]),[error,setError]=useState("");
 useEffect(()=>{void api<{items:Activity[]}>("/api/madrasah/aktivitas").then(d=>setItems(d.items)).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat."));},[]);
 return <section className="page school-page"><p className="school-eyebrow">KEAMANAN & AUDIT</p><h1>Log Aktivitas</h1>
  <p className="lede">100 perubahan data terakhir. Catatan audit tidak bisa diubah dari aplikasi.</p>
  {error?<p className="alert">{error}</p>:null}
  <div className="card"><div className="table-shell"><table className="data"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Data</th></tr></thead>
   <tbody>{items.map(item=><tr key={item.id}><td>{new Date(item.waktu).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})}</td><td>{item.pengguna??"Sistem"}</td><td>{item.aksi}</td><td>{item.entitas}</td></tr>)}
   {!items.length?<tr><td colSpan={4}>Belum ada aktivitas.</td></tr>:null}</tbody></table></div></div>
 </section>;
}
