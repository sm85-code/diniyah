"use client";
import {useState} from "react";
import {correctionFields,correctionValue,type CorrectionField} from "@/lib/koreksi-ujian";
const labels:Record<CorrectionField,string>={pg_benar:"PG benar",pg_salah:"PG salah",pg_kosong:"PG kosong",esai:"Nilai esai"};
export function CorrectionInputs({people,details,save,busy}:{people:any[];details:any[];save:(items:any[])=>void;busy:boolean}){
 const [draft,setDraft]=useState<Record<string,Record<string,string>>>({});
 const value=(id:string,k:string)=>draft[id]?.[k]??String(details.find(d=>d.peserta_id===id)?.[k]??"");
 const change=(id:string,k:string,v:string)=>setDraft(prev=>({...prev,[id]:{...prev[id],[k]:v}}));
 return <section style={{marginTop:20}}><h2>Detail koreksi</h2><p>Isian kosong berarti belum dicatat; angka 0 adalah nilai aktual. Detail ini tidak mengubah bobot atau nilai resmi otomatis.</p><form onSubmit={e=>{e.preventDefault();save(Object.keys(draft).map(id=>({peserta_id:id,...Object.fromEntries(correctionFields.map(k=>[k,correctionValue(value(id,k))])),catatan:value(id,"catatan")})))}}><div style={{overflowX:"auto"}}><table><thead><tr><th>Santri</th>{correctionFields.map(k=><th key={k}>{labels[k]}</th>)}<th>Catatan koreksi</th></tr></thead><tbody>{people.map(p=><tr key={p.peserta_id}><td>{p.nama}</td>{correctionFields.map(k=><td key={k}><input aria-label={p.nama+" "+labels[k]} type="number" min={0} max={k==="esai"?100:10000} step={k==="esai"?"0.01":"1"} value={value(p.peserta_id,k)} onChange={e=>change(p.peserta_id,k,e.target.value)} style={{width:82}}/></td>)}<td><input aria-label={p.nama+" catatan koreksi"} maxLength={400} value={value(p.peserta_id,"catatan")} onChange={e=>change(p.peserta_id,"catatan",e.target.value)}/></td></tr>)}</tbody></table></div><button className="btn" disabled={busy||!Object.keys(draft).length}>Simpan detail koreksi</button></form></section>
}
