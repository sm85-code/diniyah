"use client";
import {useState} from "react";
type Row={nama:string;periode:string;jenjang:string;kelas:string;mapel:string;nilai:number|null};
type History={revisi:number;status:string;actor_id:string|null;pelaksana?:string|null;alasan:string;diubah:string;jumlah:number};
export function PublicationPreview({preview,history,status,dirty}:{preview:{key:string;rows:Row[]}[];history:History[];status:string;dirty:boolean}){
 const [selected,setSelected]=useState("");
 const rows=preview.find(p=>p.key===selected)?.rows??[];
 return <section className="pg-section pn-preview"><h2>Pratinjau hasil publik</h2>
  <p className="pn-note">Simulasi internal per santri. Tidak membuka akses publik. {status==="Dipublikasikan"?"Menampilkan snapshot yang sedang dipublikasikan.":status==="Terverifikasi"?"Menampilkan snapshot terverifikasi.":"Menampilkan calon hasil dari nilai tersimpan."}</p>
  {dirty&&<p className="alert" role="alert">Ada perubahan belum disimpan; pratinjau belum memuat perubahan tersebut.</p>}
  <div className="card pn-pick"><label>Santri untuk pratinjau<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Pilih santri</option>{preview.map(p=><option key={p.key} value={p.key}>{p.rows[0]?.nama}</option>)}</select></label>{!preview.length&&<p className="pn-empty">Belum ada hasil untuk ditampilkan.</p>}</div>
  {rows.length>0&&<div className="card"><h3 className="pn-h3">{rows[0].nama}</h3><div className="table-shell" tabIndex={0} role="region" aria-label="Pratinjau nilai"><table className="data pg-table"><thead><tr><th className="col-no">No.</th><th>Mata pelajaran</th><th className="pg-c-uses">Nilai</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td className="col-no num">{i+1}</td><td><strong>{r.mapel}</strong><small className="pg-sub">{r.periode} · {r.jenjang} / {r.kelas}</small></td><td className="num">{r.nilai??"—"}</td></tr>)}</tbody></table></div></div>}
  <h2>Riwayat publikasi</h2>
  {!history.length?<p className="pn-empty">Belum ada riwayat.</p>:<div className="card"><div className="table-shell" tabIndex={0} role="region" aria-label="Riwayat publikasi"><table className="data pg-table"><thead><tr><th className="col-no">Rev</th><th>Status dan pelaksana</th><th className="pg-c-uses">Peserta</th></tr></thead><tbody>{history.map(h=><tr key={h.revisi}><td className="col-no num">{h.revisi}</td><td><strong>{h.status}</strong><small className="pg-sub">{new Date(h.diubah).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} WIB · {h.pelaksana??"—"}</small><small className="pg-sub">{h.alasan}</small></td><td className="num">{h.jumlah}</td></tr>)}</tbody></table></div></div>}
 </section>
}
