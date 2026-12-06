"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {EXAM_MENU} from "@/lib/ujian-ui";
import {useAuth,useToast,useConfirm} from "./Providers";
import {Dialog} from "./Dialog";
type Period={id:string;nama:string;status:string;jenjang_id:string;mulai:string;selesai:string;peserta:number;jadwal:number};
const flow:Record<string,string[]>={Draf:["Dijadwalkan"],Dijadwalkan:["Draf","Berlangsung"],Berlangsung:["Selesai"],Selesai:["Berlangsung","Dikunci"],Dikunci:[]};
export function ExamDashboard(){
 const {user}=useAuth(),notify=useToast(),confirm=useConfirm();
 const [items,setItems]=useState<Period[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 const [unlocking,setUnlocking]=useState<Period|null>(null),[reason,setReason]=useState("");
 async function unlock(e:React.FormEvent){
  e.preventDefault();if(!unlocking)return;setBusy(true);
  try{await api("/api/ujian/status",{method:"POST",body:JSON.stringify({periode_id:unlocking.id,status:"Selesai",alasan:reason})});notify("Kunci periode dibuka");setUnlocking(null);setReason("");setRevision(x=>x+1)}
  catch(err){notify(err instanceof Error?err.message:"Tidak dapat membuka kunci")}
  finally{setBusy(false)}
 }
 const canManage=user?.role==="admin"||user?.role==="kepala_madrasah";
 const canEdit=canManage||user?.role==="operator";
 useEffect(()=>{void api<{items:Period[]}>("/api/ujian/dashboard").then(r=>setItems(r.items)).catch(e=>setError(e instanceof Error?e.message:"Data gagal dimuat"))},[revision]);
 async function change(p:Period,status:string){
  if(!(await confirm({title:"Ubah status periode",description:"Ubah "+p.nama+" menjadi "+status+"?",confirmLabel:"Ubah"})))return;
  setBusy(true);try{await api("/api/ujian/status",{method:"POST",body:JSON.stringify({periode_id:p.id,status})});notify("Status diperbarui");setRevision(x=>x+1)}
  catch(e){notify(e instanceof Error?e.message:"Tidak dapat mengubah status")}
  finally{setBusy(false)}
 }
 async function register(p:Period){
  if(!(await confirm({title:"Daftarkan peserta otomatis",description:"Tambahkan santri aktif yang telah mempunyai riwayat kelas pada tahun ajaran dan jenjang periode ini. Peserta yang sudah terdaftar tidak digandakan.",confirmLabel:"Daftarkan"})))return;
  setBusy(true);try{const r=await api<{created:number}>("/api/ujian/daftar-massal",{method:"POST",body:JSON.stringify({periode_id:p.id})});notify(r.created+" peserta baru terdaftar");setRevision(x=>x+1)}
  catch(e){notify(e instanceof Error?e.message:"Pendaftaran peserta gagal")}
  finally{setBusy(false)}
 }
 return <section className="page school-page">
  <div className="section-head"><div><h1>Dashboard Ujian</h1></div>
   {canManage?<Link className="btn" href="/ujian/periode">Kelola Periode</Link>:null}</div>
  {error?<p className="alert">{error}</p>:null}
  <div className="school-kpis">
   {[["Periode Ujian",items.length],["Peserta Terdaftar",items.reduce((a,b)=>a+Number(b.peserta),0)],["Jadwal Ujian",items.reduce((a,b)=>a+Number(b.jadwal),0)],["Periode Selesai",items.filter(x=>["Selesai","Dikunci"].includes(x.status)).length]].map(([title,count])=>
    <div className="school-kpi" key={String(title)}><span>{title}</span><strong>{count}</strong></div>)}
  </div>
  <div className="school-panel"><h2>Periode Aktif & Riwayat Ujian</h2>
   <div className="table-shell"><table className="data school-table"><thead><tr><th>Periode</th><th>Jenjang</th><th>Pelaksanaan</th><th>Peserta</th><th>Jadwal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
   {items.map(p=><tr key={p.id}>
    <td><strong>{p.nama}</strong></td><td>{p.jenjang_id.toUpperCase()}</td><td>{String(p.mulai).slice(0,10)} — {String(p.selesai).slice(0,10)}</td>
    <td>{p.peserta}</td><td>{p.jadwal}</td><td>{p.status}</td>
    <td><div className="actions exam-actions">
     {canEdit?<button className="btn outline sm" disabled={busy||p.status==="Dikunci"} type="button" onClick={()=>void register(p)}>Daftarkan Peserta</button>:null}
     <Link className="btn outline sm" href={"/ujian/jadwal?periode_id="+p.id}>Jadwal</Link>
     <Link className="btn outline sm" href={"/ujian/cetak/kartu?periode_id="+p.id}>Kartu Ujian</Link>
     <Link className="btn outline sm" href={"/ujian/cetak/rekap?periode_id="+p.id}>Rekap</Link>
     <Link className="btn outline sm" href={"/rapor?periode_id="+p.id}>Leger & Rapor</Link>
     {canManage?(flow[p.status]??[]).map(state=><button className="btn sm" disabled={busy} type="button" key={state} onClick={()=>void change(p,state)}>{state}</button>):null}
     {canManage&&p.status==="Dikunci"?<button className="btn outline sm" disabled={busy} type="button" onClick={()=>{setUnlocking(p);setReason("")}}>Buka kunci</button>:null}
    </div></td></tr>)}
   {items.length===0?<tr><td colSpan={7}>Belum ada periode ujian. Buat periode terlebih dahulu, kemudian isi peserta dan jadwal.</td></tr>:null}
   </tbody></table></div>
  </div>
  <div className="school-panel exam-panel"><h2>Menu Ujian & Penilaian</h2>
    <div className="exam-nav-grid">{EXAM_MENU.map(m=><Link key={m.path} href={"/ujian/"+m.path}>{m.label}</Link>)}
    {canManage&&<Link href="/ujian/kode-akses">Kode Akses Santri</Link>}<Link href="/rapor">Leger & Rapor</Link></div>
  </div>
  {unlocking?<Dialog title={"Buka kunci "+unlocking.nama} onClose={()=>setUnlocking(null)}><form className="form-grid school-form" onSubmit={e=>void unlock(e)}>
   <p>Status kembali menjadi Selesai sehingga nilai, peserta, dan rapor dapat diubah lagi. Hasil yang sudah dipublikasikan di halaman Hasil Ujian tidak berubah; untuk menariknya gunakan Tarik di Publikasi.</p>
   <label>Alasan membuka kunci<textarea required maxLength={500} rows={3} value={reason} onChange={e=>setReason(e.target.value)}/></label>
   <div className="dialog-actions"><button className="btn outline" type="button" onClick={()=>setUnlocking(null)}>Kembali</button><button className="btn" type="submit" disabled={busy}>Buka kunci</button></div>
  </form></Dialog>:null}
 </section>;
}
