"use client";
import {useEffect,useState} from "react";
import {useSearchParams} from "next/navigation";
import {api} from "@/lib/api";
import Link from "next/link";
type Obj=Record<string,any>;
const date=(x:any)=>x?String(x).slice(0,10):"—";
const hour=(x:any)=>x?String(x).slice(0,5):"";
const score=(n:any)=>n==null?"—":Number(n).toLocaleString("id-ID",{maximumFractionDigits:2});
function Letterhead(){return <header className="exam-letterhead">
 <img src="/api/madrasah/logo" alt="" onError={e=>{e.currentTarget.style.display="none"}}/>
 <div><strong>MADRASAH DINIYAH BANI HUSEN</strong><span>PANGANDARAN · JENJANG ULA & WUSTHO</span></div>
 </header>}
export function ExamPrint({kind}:{kind:"kartu"|"rekap"|"leger"|"naskah"}){
 const q=useSearchParams(),periodId=q.get("periode_id")??"",naskahId=q.get("uid")??"";
 const [data,setData]=useState<Obj|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  const token=kind==="naskah"?naskahId:periodId;
  if(!token){setError("Periode atau naskah belum dipilih.");return}
  void api<Obj>("/api/ujian/"+(kind==="naskah"?"naskah-soal":kind)+"/"+token).then(setData).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat data"));
 },[kind,periodId,naskahId]);
 return <section className="page exam-print">
  <div className="exam-print-toolbar">
   <Link className="btn outline sm" href={kind==="naskah"?"/ujian/naskah":"/ujian"}>Kembali</Link>
   <button className="btn sm" type="button" disabled={!data} onClick={()=>window.print()}>Cetak / Simpan PDF</button>
  </div>
  {error?<p className="alert">{error}</p>:null}
  {!data&&!error?<p>Memuat dokumen…</p>:null}
  {data&&kind==="kartu"?<>
   <h1>Kartu Peserta Ujian</h1>
   <div className="exam-card-grid">
    {(data.peserta??[]).filter((p:Obj)=>p.status==="Terdaftar").map((p:Obj)=><article className="exam-paper-card" key={p.id}>
     <Letterhead/><h2>KARTU PESERTA UJIAN</h2>
     <dl><dt>Nama</dt><dd>{p.santri}</dd><dt>NIS</dt><dd>{p.nis??"—"}</dd>
       <dt>Nomor Peserta</dt><dd>{p.nomor}</dd><dt>Kelas</dt><dd>{p.kelas}</dd><dt>Ruang</dt><dd>{p.ruang??"Belum ditentukan"}</dd></dl>
     <div className="table-shell"><table className="data"><thead><tr><th>Hari/Tanggal</th><th>Waktu</th><th>Mata Pelajaran</th></tr></thead><tbody>
     {(data.jadwal??[]).filter((j:Obj)=>j.kelas_id===p.kelas_id).map((j:Obj,i:number)=><tr key={i}><td>{date(j.tanggal)}</td><td>{hour(j.mulai)}–{hour(j.selesai)}</td><td>{j.mapel}</td></tr>)}
     </tbody></table></div><div className="exam-signature">Panitia Ujian<br/><br/><br/>________________________</div>
    </article>)}
   </div>
   {data.peserta?.length===0?<p>Belum ada peserta ujian.</p>:null}
  </>:null}
  {data&&kind==="rekap"?<article className="exam-sheet"><Letterhead/><h1>Rekap Pelaksanaan Ujian</h1>
   <p>{data.periode?.nama} · {String(data.periode?.jenjang_id).toUpperCase()}</p>
   <table className="data"><thead><tr><th className="col-no">No.</th><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Mapel</th><th>Peserta</th><th>Hadir</th><th>Belum Absen</th></tr></thead>
    <tbody>{(data.jadwal??[]).map((r:Obj,i:number)=><tr key={r.id}><td>{i+1}</td><td>{date(r.tanggal)}</td><td>{hour(r.mulai)}–{hour(r.selesai)}</td><td>{r.kelas}</td><td>{r.mapel}</td><td>{r.peserta}</td><td>{r.hadir}</td><td>{r.peserta-r.tercatat}</td></tr>)}</tbody></table>
   <div className="exam-signature">Kepala Madrasah {String(data.periode?.jenjang_id??"").toUpperCase()}<br/><br/><br/>{data.kepala_madrasah||"________________________"}</div></article>:null}
  {data&&kind==="leger"?<article className="exam-sheet exam-wide"><Letterhead/><h1>Leger Nilai Semester</h1>
   <p>{data.periode?.nama} · {String(data.periode?.jenjang_id).toUpperCase()} · Bobot: {score(data.total_bobot)}%</p>
   <div className="table-shell"><table className="data"><thead><tr><th className="col-no">No.</th><th>Nama Santri</th><th>Kelas</th>{(data.mapel??[]).map((m:Obj)=><th key={m.id}>{m.nama}</th>)}<th>Rerata</th><th>Peringkat</th><th>Keputusan</th></tr></thead>
    <tbody>{(data.peserta??[]).map((p:Obj,i:number)=><tr key={p.id}><td>{i+1}</td><td>{p.santri}</td><td>{p.kelas}</td>
     {(data.mapel??[]).map((m:Obj)=><td key={m.id}>{score((p.mapel??[]).find((x:Obj)=>x.id===m.id)?.akhir)}</td>)}
     <td>{score(p.rerata)}</td><td>{p.peringkat??"—"}</td><td>{p.keputusan??"—"}</td></tr>)}</tbody></table></div>
   <div className="exam-signature">Kepala Madrasah {String(data.periode?.jenjang_id??"").toUpperCase()}<br/><br/><br/>{data.kepala_madrasah??"________________________"}</div></article>:null}
  {data&&kind==="naskah"?<article className="exam-sheet"><Letterhead/><h1>{data.naskah?.judul}</h1>
   <p>Waktu: {data.naskah?.waktu_menit} menit · Status: {data.naskah?.status}</p>
   <p>Nama: _______________________ &nbsp; Kelas: __________ &nbsp; Nomor: __________</p>
   <p className="exam-instructions">{data.naskah?.petunjuk}</p>
   <ol className="exam-questions">{(data.soal??[]).map((s:Obj)=><li key={s.nomor}><div>{s.pertanyaan}</div>
    {Array.isArray(s.pilihan)?<ol type="A">{s.pilihan.map((o:any,i:number)=><li key={i}>{typeof o==="string"?o:String(o?.teks??o)}</li>)}</ol>:null}
    <div className="exam-answer">Jawaban: ____________________________________________________________</div>
    </li>)}</ol>
   {data.soal?.length===0?<p>Belum ada soal pada naskah.</p>:null}
  </article>:null}
 </section>;
}
export function RaporPrint(){
 const q=useSearchParams(),periodId=q.get("periode_id")??"",studentId=q.get("peserta_id")??"";
 const [result,setResult]=useState<Obj|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  if(!periodId||!studentId){setError("Pilih periode dan peserta terlebih dahulu.");return}
  void api<Obj>("/api/ujian/rapor/"+periodId+"/"+studentId+"?mode=signed")
   .then(v=>setResult(v)).catch(()=>api<Obj>("/api/ujian/rapor/"+periodId+"/"+studentId).then(setResult).catch(e=>setError(e instanceof Error?e.message:"Rapor gagal dimuat")));
 },[periodId,studentId]);
 const r=result?.rapor as Obj|undefined;
 return <section className="page exam-print">
  <div className="exam-print-toolbar"><Link className="btn outline sm" href={"/rapor?periode_id="+periodId}>Kembali</Link>
   <button className="btn sm" type="button" disabled={!r} onClick={()=>window.print()}>Cetak / Simpan PDF</button></div>
  {error?<p className="alert">{error}</p>:null}
  {!result&&!error?<p>Memuat rapor…</p>:null}
  {r?<article className="exam-sheet exam-report">
   <Letterhead/><h1>RAPOR MADRASAH DINIYAH</h1>
   {!result?.signed?<p className="exam-draft">DRAF — BELUM DISAHKAN</p>:<p className="exam-approved">Rapor Disahkan · Versi {result.versi} · {date(result.disahkan_pada)}</p>}
   <table className="exam-details"><tbody>
    <tr><th>Nama Santri</th><td>{r.peserta?.nama}</td><th>NIS</th><td>{r.peserta?.nis??"—"}</td></tr>
    <tr><th>Nomor Ujian</th><td>{r.peserta?.nomor}</td><th>Kelas</th><td>{r.peserta?.kelas}</td></tr>
    <tr><th>Periode</th><td colSpan={3}>{r.periode?.nama} · {String(r.periode?.jenjang_id).toUpperCase()}</td></tr>
   </tbody></table>
   <h2>Hasil Penilaian</h2>
   <table className="data"><thead><tr><th className="col-no">No.</th><th>Mata Pelajaran</th>{(r.komponen??[]).map((c:Obj)=><th key={c.id}>{c.nama} ({score(c.bobot)}%)</th>)}<th>Nilai Akhir</th><th>KKM</th></tr></thead>
    <tbody>{(r.mata_pelajaran??[]).map((m:Obj,i:number)=><tr key={m.id}><td>{i+1}</td><td>{m.nama}</td>
     {(r.komponen??[]).map((c:Obj)=><td key={c.id}>{score(m.nilai?.[c.id])}</td>)}
     <td><strong>{score(m.nilai_akhir??m.akhir)}</strong></td><td>{score(m.kkm??r.kkm)}</td></tr>)}
     <tr><td colSpan={2+(r.komponen??[]).length}><strong>Rata-rata</strong></td><td><strong>{score(r.rerata)}</strong></td><td/></tr>
    </tbody></table>
   <div className="exam-report-notes"><h2>Perkembangan & Catatan</h2>
    <p><strong>Sikap:</strong> {r.catatan?.sikap??"—"}</p><p><strong>Prestasi:</strong> {r.catatan?.prestasi??"—"}</p>
    <p><strong>Saran:</strong> {r.catatan?.saran??"—"}</p>
    <p><strong>Kehadiran Ujian:</strong> Hadir {r.absensi?.Hadir??0}, Sakit {r.absensi?.Sakit??0}, Izin {r.absensi?.Izin??0}, Alpa {r.absensi?.Alpa??0} dari {r.absensi?.terjadwal??0} jadwal.</p>
    <p><strong>Keputusan:</strong> {r.catatan?.keputusan??"Belum Ditetapkan"}</p>
   </div>
   <div className="exam-signatures"><div>Wali Santri<br/><br/><br/>________________________</div><div>Kepala Madrasah {String(r.periode?.jenjang_id??"").toUpperCase()}<br/><br/><br/>{r.profil?.kepala_madrasah||"________________________"}</div></div>
  </article>:null}
 </section>;
}
