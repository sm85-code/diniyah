"use client";
import {useState} from "react";
import {correctionFields,correctionValue,type CorrectionField} from "@/lib/koreksi-ujian";
const labels:Record<CorrectionField,string>={pg_benar:"PG benar",pg_salah:"PG salah",pg_kosong:"PG kosong",esai:"Nilai esai"};
const short:Record<CorrectionField,string>={pg_benar:"Benar",pg_salah:"Salah",pg_kosong:"Kosong",esai:"Esai"};
export function CorrectionInputs({people,details,save,busy,publication}:{people:any[];details:any[];save:(items:any[])=>void;busy:boolean;publication? : {status:string;changed:boolean;reason:string;setReason:(v:string)=>void;publish:()=>void}}){
 const [draft,setDraft]=useState<Record<string,Record<string,string>>>({});
 const value=(id:string,k:string)=>draft[id]?.[k]??String(details.find(d=>d.peserta_id===id)?.[k]??"");
 const change=(id:string,k:string,v:string)=>setDraft(prev=>({...prev,[id]:{...prev[id],[k]:v}}));
 const dirty=Object.keys(draft).length;
 return <section className="pg-section pn-koreksi"><h2>Detail koreksi</h2>
  <p className="pn-note">Isian kosong berarti belum dicatat; angka 0 adalah nilai aktual. Detail ini tidak mengubah bobot atau nilai resmi otomatis. Catatan koreksi dapat dibaca wali santri melalui kode akses pribadi setelah dipublikasikan, jadi jangan memasukkan catatan internal.</p>
  <form onSubmit={e=>{e.preventDefault();save(Object.keys(draft).map(id=>({peserta_id:id,...Object.fromEntries(correctionFields.map(k=>[k,correctionValue(value(id,k))])),catatan:value(id,"catatan")})))}}>
   <div className="card"><div className="table-shell" role="region" aria-label="Detail koreksi" tabIndex={0}>
    <table className="data pg-table pn-nilai pn-kor" style={{minWidth:300}}>
     <thead><tr><th className="col-no">No.</th><th className="pn-c-nama">Santri</th>{correctionFields.map(k=><th key={k} className="pn-c-in" title={labels[k]}>{short[k]}</th>)}</tr></thead>
     {people.map((p,i)=><tbody key={p.peserta_id}>
      <tr className="pn-r1"><td className="col-no num">{i+1}</td><td className="pn-c-nama"><strong>{p.nama}</strong></td>{correctionFields.map(k=><td key={k} className="pn-c-in"><input className="pn-in" aria-label={p.nama+" "+labels[k]} type="number" inputMode={k==="esai"?"decimal":"numeric"} min={0} max={k==="esai"?100:10000} step={k==="esai"?"0.01":"1"} value={value(p.peserta_id,k)} onChange={e=>change(p.peserta_id,k,e.target.value)}/></td>)}</tr>
      <tr className="pn-r2"><td/><td colSpan={correctionFields.length+1}><input className="pn-note-in" aria-label={p.nama+" catatan koreksi"} placeholder="Catatan koreksi (opsional)" maxLength={400} value={value(p.peserta_id,"catatan")} onChange={e=>change(p.peserta_id,"catatan",e.target.value)}/></td></tr>
     </tbody>)}
    </table></div></div>
   <div className="pn-savebar"><span>{dirty?dirty+" santri diubah":"Tidak ada perubahan"}</span><button className="btn" disabled={busy||!dirty}>Simpan detail koreksi</button></div>
  </form>{publication&&<div className="card pn-actions"><p role="status">{publication.status!=="Dipublikasikan"?"Belum dipublikasikan — publikasikan nilai terlebih dahulu.":publication.changed?"Ada perubahan detail koreksi yang belum dipublikasikan.":"Detail koreksi tersinkron dengan publikasi."}</p><label>Alasan publikasi koreksi<input value={publication.reason} maxLength={500} onChange={e=>publication.setReason(e.target.value)}/></label><button type="button" className="btn" disabled={busy||dirty>0||publication.status!=="Dipublikasikan"||!publication.changed||!publication.reason.trim()} onClick={publication.publish}>Publikasi Detail Koreksi</button></div>}</section>
}
