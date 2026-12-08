"use client";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
import {Dialog} from "./Dialog";
import {useAuth} from "./Providers";

type CurriculumRow=Record<string,unknown>&{id:string};
type CurriculumDetails={
 item:CurriculumRow;
 alokasi:{id:string;kelas:string;kode:string;mata_pelajaran:string;jam_per_minggu:number;urutan:number;capaian_pembelajaran:string|null}[];
 riwayat:{id:number;sumber:string;aksi:string;sebelum:unknown;sesudah:unknown;dibuat:string}[];
 statistik:{jadwal:number;ujian:number;rapor_jenjang_tahun:number};
};
export function CurriculumDetail({item,onClose}:{item:CurriculumRow;onClose:()=>void}){
 const {user}=useAuth(),staff=["admin","kepala_madrasah","operator"].includes(user?.role??"");
 const [data,setData]=useState<CurriculumDetails|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;void api<CurriculumDetails>("/api/madrasah/kurikulum/"+item.id+"?detail=1").then(x=>{if(active)setData(x);}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Rincian kurikulum gagal dimuat.");});return()=>{active=false;};},[item.id]);
 return <Dialog title={"Rincian Kurikulum — "+String(item.nama)} onClose={onClose}>
  {error?<p role="alert" className="alert">{error}</p>:null}
  {!data&&!error?<p>Memuat rincian kurikulum…</p>:null}
  {data?<div className="school-panel">
    <p><strong>{String(data.item.nama)}</strong> · {String(data.item.jenjang_id).toUpperCase()} · {String(data.item.tahun_ajaran_nama??data.item.tahun_ajaran_id)}.</p>
    <p><strong>{data.alokasi.length}</strong> alokasi · <strong>{data.alokasi.reduce((s,x)=>s+Number(x.jam_per_minggu),0)}</strong> JP/minggu (akumulasi seluruh kelas).</p>
    <p>{data.statistik.jadwal} jadwal aktif sesuai alokasi dan tahun · {data.statistik.ujian} jadwal ujian sesuai alokasi dan tahun · {data.statistik.rapor_jenjang_tahun} pengesahan rapor jenjang/tahun yang sama.</p>
    <div className="actions silk-curriculum-actions"><a className="btn outline sm" href="/akademik/alokasi-mapel">Kelola Alokasi & Capaian</a><a className="btn outline sm" href="/akademik/jadwal">Jadwal</a>{staff?<><a className="btn outline sm" href="/ujian">Ujian</a><a className="btn outline sm" href="/rapor">Rapor</a></>:null}</div>
    <h3>Mapel per Kelas & Capaian Pembelajaran</h3>
    <div className="table-shell" role="region" aria-label="Alokasi Kurikulum" tabIndex={0}><table className="data school-table"><thead><tr><th>Kelas</th><th>Mata Pelajaran</th><th>JP/minggu</th><th>Capaian Pembelajaran</th></tr></thead><tbody>
      {data.alokasi.length?data.alokasi.map(x=><tr key={x.id}><td>{x.kelas}</td><td>{x.kode} · {x.mata_pelajaran}</td><td>{x.jam_per_minggu}</td><td>{x.capaian_pembelajaran||"Belum diisi"}</td></tr>):<tr><td colSpan={4}>Belum ada alokasi mata pelajaran.</td></tr>}
    </tbody></table></div>
    <h3>Riwayat Revisi</h3>
    <p>Riwayat dimulai dari snapshot awal saat fitur diaktifkan. Perubahan yang lebih lama tidak direkonstruksi.</p>
    <div className="school-relation">{data.riwayat.length?data.riwayat.map(x=><details key={x.id} className="school-relation-row"><summary>{x.aksi==="BASELINE"?"Snapshot awal":x.aksi==="UPDATE"?"Perubahan":x.aksi==="INSERT"?"Penambahan":"Penghapusan"} · {x.sumber==="kurikulum"?"Kurikulum":"Alokasi"} · {new Date(x.dibuat).toLocaleString("id-ID")}</summary><pre style={{maxWidth:"100%",overflowX:"auto",whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify({sebelum:x.sebelum,sesudah:x.sesudah},null,2)}</pre></details>):<p>Belum ada riwayat revisi.</p>}</div>
  </div>:null}
 </Dialog>;
}
