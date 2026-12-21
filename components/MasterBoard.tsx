"use client";
import {scopedLevelOptions,scopedLevelValue} from "@/lib/jenjang-permissions";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {MASTER_CONFIG,masterPayloadValue,type MasterKey,type UIField} from "@/lib/master-ui";
import {ApiError,api} from "@/lib/api";
import {useAuth,useConfirm,useToast} from "./Providers";
import {Dialog} from "./Dialog";
import {Icon} from "./Icons";
import {SantriDetail} from "./SantriDetail";
import {AsatidzDetail} from "./AsatidzDetail";
import {CurriculumDetail} from "./CurriculumDetail";

type Row=Record<string,unknown>&{id:string};
type ListResult={items:Row[];total:number;page:number};
type SelectOption={value:string;label:string};
const LOOKUP:Record<string,string>={
 santri_id:"santri",kelas_id:"kelas",tahun_ajaran_id:"tahun-ajaran",wali_id:"wali",
 semester_id:"semester",kurikulum_id:"kurikulum",mata_pelajaran_id:"mata-pelajaran",asatidz_id:"asatidz",wali_kelas_id:"asatidz"
};
function valueOf(row:Row|undefined,field:UIField):string|boolean{
 const v=row?.[field.name];
 if(field.kind==="bool")return typeof v==="boolean"?v:true;
 if(v===null||v===undefined)return "";
 if(field.kind==="date")return String(v).slice(0,10);
 if(field.kind==="time")return String(v).slice(0,5);
 return String(v);
}
function format(row:Row,field:UIField,lookups:Record<string,SelectOption[]>):string{
 const v=row[field.name];
 if(field.kind==="bool")return v===true?"Ya":"Tidak";
 if(v===null||v===undefined||v==="")return "—";
 if(field.kind==="select") {
  const list=field.options??lookups[field.name]??[];
  return list.find(x=>x.value===String(v))?.label??String(v);
 }
 if(field.kind==="date")return String(v).slice(0,10);
 if(field.kind==="time")return String(v).slice(0,5);
 return String(v);
}
function canWrite(role:string|undefined,key:string):boolean{
 if(!role)return false;
 if(["santri","wali","asatidz","riwayat"].includes(key))return role==="admin"||role==="operator";
 if(["jenjang","tahun-ajaran","semester","jabatan-organisasi"].includes(key))return role==="admin";
 if(key==="kurikulum"||key==="alokasi-mapel")return role==="admin"||role==="kepala_madrasah";
 return ["admin","kepala_madrasah","operator"].includes(role);
}
function canRead(role:string|undefined,key:string):boolean{
 if(!role)return false;
 if(["admin","kepala_madrasah","operator"].includes(role))return true;
 if(role==="wali")return ["santri","asatidz"].includes(key);
 if(role==="bendahara")return ["santri","wali","asatidz","kelas","tahun-ajaran","semester","jenjang","mata-pelajaran","alokasi-mapel","jadwal","kalender"].includes(key);
 if(role==="asatidz")return ["santri","wali","asatidz","kelas","tahun-ajaran","semester","jenjang","mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"].includes(key);
 return false;
}
export function MasterBoard({resource}:{resource:MasterKey}) {
 const config=MASTER_CONFIG[resource];
 const {user,loading}=useAuth(),notify=useToast(),confirm=useConfirm();
 const [items,setItems]=useState<Row[]>([]);
 const [total,setTotal]=useState(0),[page,setPage]=useState(1);
 const [search,setSearch]=useState(""),[keyword,setKeyword]=useState("");
 const [filterJenjang,setFilterJenjang]=useState(""),[filterKelas,setFilterKelas]=useState("");
 const [summary,setSummary]=useState<{jumlah:number;persen:number;kelas:{jenjang:string;kelas:string;jumlah:number;persen:number}[]}|null>(null);
 const [showSummary,setShowSummary]=useState(false);
 const [teacherSummary,setTeacherSummary]=useState<{jumlah:number;persen:number;ula:number;wustho:number;belum:number}|null>(null);
 const [showTeacherSummary,setShowTeacherSummary]=useState(false);
 const [busy,setBusy]=useState(true),[error,setError]=useState("");
 const [editing,setEditing]=useState<Row|"new"|null>(null);
 const [lookups,setLookups]=useState<Record<string,SelectOption[]>>({});
 const [relation,setRelation]=useState<Row|null>(null);
 const [detail,setDetail]=useState<Row|null>(null);
 const [teacherDetail,setTeacherDetail]=useState<Row|null>(null);
 const [curriculumDetail,setCurriculumDetail]=useState<Row|null>(null);
 const [periodDetail,setPeriodDetail]=useState<Row|null>(null);
 const [filterTahun,setFilterTahun]=useState("");
 const [importFile,setImportFile]=useState<File|null>(null),[importPreview,setImportPreview]=useState<{created:number;updated:number;rows:number}|null>(null);
 const allowed=canRead(user?.role,resource),writable=canWrite(user?.role,resource);
 const load=useCallback(async()=>{
  if(!allowed)return;
  setBusy(true);setError("");
  try {
   const data=await api<ListResult>("/api/madrasah/"+resource+"?page="+page+"&size=50&q="+encodeURIComponent(keyword)+(["santri","asatidz","kelas","mata-pelajaran","kurikulum"].includes(resource)?"&jenjang="+encodeURIComponent(filterJenjang)+(resource==="santri"?"&kelas_id="+encodeURIComponent(filterKelas):"")+(resource==="kurikulum"?"&tahun_ajaran_id="+encodeURIComponent(filterTahun):""):""));
   setItems(data.items);setTotal(data.total);
  }catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");}
  finally{setBusy(false);}
 },[resource,page,keyword,filterJenjang,filterKelas,filterTahun,allowed]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(resource!=="asatidz"||!allowed)return;let alive=true;void api<{jumlah:number;persen:number;ula:number;wustho:number;belum:number}>("/api/madrasah/asatidz-rekap").then(x=>{if(alive)setTeacherSummary(x);}).catch(()=>{});return()=>{alive=false;};},[resource,allowed,total]);
 useEffect(()=>{if(resource!=="santri"||!allowed)return;let live=true;void api<{jumlah:number;persen:number;kelas:{jenjang:string;kelas:string;jumlah:number;persen:number}[]}>("/api/madrasah/santri-kelengkapan").then(r=>{if(live)setSummary(r);}).catch(()=>{});return()=>{live=false;};},[resource,allowed,total]);

 useEffect(()=>{
  if(!allowed)return;
  let live=true;
  const needed=[...new Set([...config.fields.map(f=>LOOKUP[f.name]).filter(Boolean),...(resource==="santri"?["kelas"]:[])])];
  void Promise.all(needed.map(async key=>{
   try {const d=await api<ListResult>("/api/madrasah/"+key+"?page=1&size=100");return {key,rows:d.items};}
   catch{return {key,rows:[] as Row[]};}
  })).then(results=>{
   if(!live)return;
   const mapped:Record<string,SelectOption[]>={};
   for(const result of results)for(const [field,key] of Object.entries(LOOKUP)){
    if(key===result.key)mapped[field]=result.rows.map(r=>({value:r.id,label:result.key==="semester"?"Semester "+String(r.nomor)+" · "+String(r.tahun_ajaran_id).slice(0,8):result.key==="kelas"?String(r.nama)+" ("+String(r.jenjang_id).toUpperCase()+")":result.key==="mata-pelajaran"?String(r.kode)+" · "+String(r.nama)+" ("+String(r.jenjang_id)+")":String(r.nama??r.id)}));
   }
   setLookups(mapped);
  });
  return()=>{live=false;};
 },[resource,allowed,config]);
 const columns=useMemo(()=>resource==="tahun-ajaran"?([...config.fields,{name:"jumlah_semester",label:"Semester",kind:"integer" as const},{name:"jumlah_santri",label:"Riwayat santri",kind:"integer" as const},{name:"jumlah_pendaftaran",label:"Pendaftaran",kind:"integer" as const},{name:"jumlah_kurikulum",label:"Kurikulum",kind:"integer" as const}]):resource==="semester"?([...config.fields.filter(x=>x.name!=="tahun_ajaran_id"),{name:"tahun_ajaran_nama",label:"Tahun ajaran",kind:"text" as const},{name:"jumlah_jadwal",label:"Jadwal",kind:"integer" as const},{name:"jumlah_ujian",label:"Ujian",kind:"integer" as const},{name:"jumlah_presensi",label:"Presensi",kind:"integer" as const}]):resource==="jabatan-organisasi"?([...config.fields,{name:"jumlah_penugasan",label:"Penugasan aktif",kind:"integer" as const}]):resource==="kurikulum"?([...config.fields.filter(f=>["nama","jenjang_id","tahun_ajaran_id","aktif"].includes(f.name)),{name:"jumlah_kelas",label:"Kelas",kind:"integer" as const},{name:"jumlah_mapel",label:"Mapel",kind:"integer" as const},{name:"total_jp",label:"JP/minggu",kind:"integer" as const},{name:"jumlah_revisi",label:"Riwayat",kind:"integer" as const}]):resource==="mata-pelajaran"?([...config.fields.filter(f=>f.name!=="deskripsi"),{name:"jumlah_guru",label:"Guru terjadwal",kind:"integer" as const},{name:"jumlah_kurikulum",label:"Kurikulum",kind:"integer" as const},{name:"jumlah_jadwal",label:"Jadwal aktif",kind:"integer" as const}]):resource==="kelas"?([{name:"kode",label:"Kode",kind:"text" as const},...config.fields.filter(f=>["nama","jenjang_id","tingkat","urutan"].includes(f.name)),{name:"wali_kelas",label:"Wali kelas",kind:"text" as const},{name:"kapasitas",label:"Kapasitas",kind:"integer" as const},{name:"jumlah_santri",label:"Santri aktif",kind:"integer" as const},{name:"jumlah_mapel",label:"Alokasi mapel",kind:"integer" as const},{name:"jumlah_jadwal",label:"Jadwal aktif",kind:"integer" as const},...config.fields.filter(f=>f.name==="aktif")]):resource==="jenjang"?([{name:"kode",label:"Kode",kind:"text" as const},{name:"nama",label:"Nama Jenjang",kind:"text" as const},{name:"kepala",label:"Kepala Jenjang",kind:"text" as const},{name:"jumlah_kelas",label:"Kelas Aktif",kind:"integer" as const},{name:"jumlah_mapel",label:"Mata Pelajaran Aktif",kind:"integer" as const},{name:"jumlah_kurikulum",label:"Kurikulum Aktif",kind:"integer" as const},...config.fields.filter(f=>["urutan","aktif"].includes(f.name))]):resource==="wali"?config.fields.filter(f=>["nama","telepon","pekerjaan","aktif"].includes(f.name)):resource==="asatidz"?config.fields.filter(f=>["nama","nomor_induk","nik","telepon","aktif"].includes(f.name)):resource==="santri"?[...config.fields.filter(f=>["nis","nama","jenis_kelamin","nik","aktif"].includes(f.name)),{name:"kelas",label:"Kelas",kind:"text" as const}]:config.fields.filter(f=>f.name!=="alamat"&&f.name!=="catatan"&&f.name!=="pekerjaan"&&f.name!=="tempat_lahir"),[config,resource]);
 async function remove(row:Row){
  if(!(await confirm({title:"Hapus data?",description:"Hapus "+String(row.nama??row.judul??row.kode??"data ini")+" secara permanen? Penghapusan tercatat di Log Aktivitas. Data yang masih dipakai (misalnya kelas yang masih berisi santri) akan ditolak dengan penjelasannya.",confirmLabel:"Hapus",destructive:true})))return;
  try{await api("/api/madrasah/"+resource+"/"+row.id,{method:"DELETE"});notify("Data dihapus.");void load();}
  catch(e){notify(e instanceof Error?e.message:"Gagal menghapus.");}
 }
 async function exportExcel(){
  try{
   const response=await fetch("/api/madrasah/"+resource+"?excel=1");
   if(!response.ok){notify("Ekspor gagal.");return;}
   const blob=await response.blob(),url=URL.createObjectURL(blob);
   const link=document.createElement("a");link.href=url;link.download=resource+"-diniyah.xlsx";link.click();URL.revokeObjectURL(url);
  }catch{notify("Gagal mengunduh Excel.");}
 }
 async function importExcel(file:File,preview:boolean){
  const form=new FormData();form.append("file",file);
  try {
   const response=await fetch("/api/madrasah/"+resource+"?excel=1"+(preview?"&preview=1":""),{method:"POST",body:form});
   const data=await response.json() as {imported?:number;created?:number;updated?:number;rows?:number;error?:string;errors?:string[]};
   if(!response.ok){notify(data.errors?.join("; ")||data.error||"Impor gagal.");return;}
   if(preview){setImportFile(file);setImportPreview({created:data.created??0,updated:data.updated??0,rows:data.rows??0});return;}
   notify((data.imported??0)+" baris berhasil diproses.");setImportFile(null);setImportPreview(null);void load();
  }catch{notify("Impor Excel gagal.");}
 }
 if(loading)return <div className="page">Memuat pengguna…</div>;
 if(!allowed)return <div className="page"><h1>Akses ditolak</h1><p>Anda tidak memiliki akses ke data ini.</p></div>;
 return <section className="page school-page silk-master-page">
  <div className="section-head">
   <div><h1>{config.title}</h1></div>
   {writable&&config.canAdd!==false?<button className="btn" type="button" onClick={()=>setEditing("new")}><Icon name="plus"/> Tambah</button>:null}
  </div>
  {resource==="kurikulum"?<div className="school-panel"><p>Kurikulum disusun per jenjang dan tahun ajaran. Rincian memperlihatkan alokasi mata pelajaran per kelas, JP mingguan, capaian pembelajaran, hubungan jadwal/ujian/rapor, dan riwayat perubahan.</p><div className="actions silk-curriculum-actions"><a className="btn outline sm" href="/master/alokasi-mapel">Kelola Alokasi & Capaian</a><a className="btn outline sm" href="/master/jadwal">Jadwal Pelajaran</a><a className="btn outline sm" href="/ujian">Ujian</a><a className="btn outline sm" href="/rapor">Rapor</a></div></div>:null}
  {resource==="kelas"?<div className="school-panel"><p>Setiap kelas adalah satu rombongan belajar. Kode kelas tetap setelah ditetapkan; kelas yang telah dipakai tidak dapat dipindahkan jenjang atau dinonaktifkan.</p></div>:null}
  {resource==="jenjang"?<div className="school-panel"><p>Dua jenjang utama menggunakan kode tetap <strong>ula</strong> dan <strong>wustho</strong>. Perubahan nama, urutan, dan status hanya oleh Admin. Jenjang yang sudah terhubung dengan data tidak dapat dinonaktifkan.</p><div className="actions"><a className="btn outline sm" href="/pengaturan/profil">Kelola Kepala Jenjang</a><a className="btn outline sm" href="/master/kelas">Lihat Kelas</a><a className="btn outline sm" href="/akademik/kurikulum">Lihat Kurikulum</a></div></div>:null}
  {resource==="asatidz"?<div className="school-kpis">{[{title:"Total Guru",n:teacherSummary?.jumlah},{title:"Ula",n:teacherSummary?.ula},{title:"Wustho",n:teacherSummary?.wustho},{title:"Belum ditugaskan",n:teacherSummary?.belum}].map(x=><div className="school-kpi" key={x.title}><div className="school-kpi-head"><span>{x.title}</span></div><strong>{x.n??"—"}</strong></div>)}</div>:null}
  {resource==="santri"?<div className="school-kpis">
   {[{title:"Total Santri",n:summary?.jumlah??null,info:"Seluruh master santri"},{title:"Ula",n:summary?summary.kelas.filter(c=>c.jenjang==="ula").reduce((a,c)=>a+c.jumlah,0):null,info:"Santri jenjang Ula"},{title:"Wustho",n:summary?summary.kelas.filter(c=>c.jenjang==="wustho").reduce((a,c)=>a+c.jumlah,0):null,info:"Santri jenjang Wustho"}].map(c=><div className="school-kpi" key={c.title}><div className="school-kpi-head"><span>{c.title}</span></div><strong>{c.n===null?"—":c.n}</strong><div className="school-kpi-foot"><small>{c.info}</small></div></div>)}
  </div>:null}
  <div className="school-toolbar">
   <form className="school-search" onSubmit={e=>{e.preventDefault();setPage(1);setKeyword(search);}}>
    <input aria-label="Cari data" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama…" />
    <button className="btn sm" type="submit">Cari</button>
    {keyword?<button className="btn outline sm" type="button" onClick={()=>{setSearch("");setKeyword("");setPage(1);}}>Reset</button>:null}
   </form>
   {["kelas","mata-pelajaran","kurikulum"].includes(resource)?<div className="school-toolbar-actions"><select aria-label="Filter jenjang" value={filterJenjang} onChange={e=>{setFilterJenjang(e.target.value);setPage(1);}}><option value="">Semua jenjang</option><option value="ula">Ula</option><option value="wustho">Wustho</option></select>{resource==="kurikulum"?<select aria-label="Filter tahun ajaran" value={filterTahun} onChange={e=>{setFilterTahun(e.target.value);setPage(1);}}><option value="">Semua tahun ajaran</option>{(lookups.tahun_ajaran_id??[]).map(y=><option key={y.value} value={y.value}>{y.label}</option>)}</select>:null}</div>:null}
   {resource==="asatidz"?<div className="school-toolbar-actions"><select aria-label="Filter jenjang guru" value={filterJenjang} onChange={e=>{setFilterJenjang(e.target.value);setPage(1);}}><option value="">Semua jenjang</option><option value="ula">Ula</option><option value="wustho">Wustho</option><option value="belum">Belum ada penugasan</option></select></div>:null}
   {resource==="santri"?<div className="school-toolbar-actions"><select aria-label="Filter jenjang" value={filterJenjang} onChange={e=>{setFilterJenjang(e.target.value);setFilterKelas("");setPage(1);}}><option value="">Semua jenjang</option><option value="ula">Ula</option><option value="wustho">Wustho</option></select><select aria-label="Filter kelas" value={filterKelas} onChange={e=>{setFilterKelas(e.target.value);setPage(1);}}><option value="">Semua kelas</option>{(lookups.kelas_id??[]).filter(c=>!filterJenjang||c.label.toLowerCase().includes("("+filterJenjang+")")).map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></div>:null}
   {config.excel&&(!["santri","asatidz","wali"].includes(resource)||["admin","operator"].includes(user?.role??""))?<div className="school-toolbar-actions">
    <button type="button" className="btn outline sm" onClick={()=>void exportExcel()}>Ekspor Excel</button>
    {writable?<label className="btn outline sm" style={{cursor:"pointer"}}>Impor Excel<input type="file" accept=".xlsx" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void importExcel(f,["santri","asatidz","wali"].includes(resource));e.target.value="";}}/></label>:null}
   </div>:null}
  </div>
  {error?<p className="alert" role="alert">{error}</p>:null}
  {resource==="asatidz"?<div className="school-toolbar-actions"><button className="btn outline sm" type="button" onClick={()=>setShowTeacherSummary(x=>!x)}>Kelengkapan Guru</button></div>:null}
  {resource==="asatidz"&&showTeacherSummary&&teacherSummary?<div className="school-panel"><strong>Kelengkapan rata-rata guru: {teacherSummary.persen}%</strong><p>{teacherSummary.jumlah} guru terdaftar. Atribut yang belum diketahui tidak wajib diisi.</p></div>:null}
  {resource==="santri"?<div className="school-toolbar-actions"><button className="btn outline sm" type="button" onClick={()=>{if(showSummary){setShowSummary(false);return;}void api<{jumlah:number;persen:number;kelas:{jenjang:string;kelas:string;jumlah:number;persen:number}[]}>("/api/madrasah/santri-kelengkapan").then(s=>{setSummary(s);setShowSummary(true);}).catch(e=>notify(e instanceof Error?e.message:"Kelengkapan gagal dimuat."));}}>Kelengkapan Data</button></div>:null}
  {resource==="santri"&&showSummary&&summary?<div className="school-panel"><h3>Kelengkapan Data Santri</h3><p>{summary.jumlah} santri · rata-rata {summary.persen}% dari atribut pendataan utama. Atribut opsional tidak menghalangi proses belajar.</p><div className="table-shell"><table className="data school-table"><thead><tr><th>Jenjang</th><th>Kelas</th><th>Santri</th><th>Kelengkapan</th></tr></thead><tbody>{summary.kelas.map(x=><tr key={x.jenjang+":"+x.kelas}><td>{x.jenjang.toUpperCase()}</td><td>{x.kelas}</td><td>{x.jumlah}</td><td>{x.persen}%</td></tr>)}</tbody></table></div></div>:null}
  {resource==="santri"?<p className="desc">Buka nama santri untuk identitas lengkap. NIK dapat dilihat pengguna yang sudah masuk; hak ubah tetap sesuai peran.</p>:null}
  {["santri","wali"].includes(resource)&&importPreview&&importFile?<div className="school-panel"><strong>Pratinjau impor Excel</strong><p>{importPreview.rows} baris: {importPreview.created} {resource==="wali"?"orang tua/wali":"santri"} baru dan {importPreview.updated} pembaruan. Kolom kosong tidak menghapus data lama.</p><div className="actions"><button className="btn" onClick={()=>void importExcel(importFile,false)}>Konfirmasi Impor</button><button className="btn outline" onClick={()=>{setImportPreview(null);setImportFile(null);}}>Batal</button></div></div>:null}
  <div className="card"><div className="table-shell" role="region" aria-label={config.title} tabIndex={0}>
   <table className="data school-table"><thead><tr><th className="col-no">No.</th>{columns.map(f=><th key={f.name}>{f.label}</th>)}{(writable||resource==="kurikulum")?<th>Aksi</th>:null}</tr></thead><tbody>
   {busy?<tr><td colSpan={columns.length+2}>Memuat…</td></tr>:items.length===0?<tr><td colSpan={columns.length+2}>Belum ada data.</td></tr>:items.map((row,i)=><tr key={row.id}>
    <td>{(page-1)*50+i+1}</td>{columns.map(f=><td key={f.name}>{resource==="santri"&&f.name==="nama"?<button type="button" className="btn outline sm" onClick={()=>setDetail(row)}>{String(row.nama)}</button>:resource==="asatidz"&&f.name==="nama"?<button className="btn outline sm" type="button" onClick={()=>setTeacherDetail(row)}>{String(row.nama)}</button>:resource==="santri"&&f.name==="aktif"?(row.aktif?"Aktif":"Nonaktif"):format(row,f,lookups)}</td>)}
    {(writable||resource==="kurikulum")?<td><div className="actions">{writable?<button className="icon-btn" type="button" title="Ubah" onClick={()=>setEditing(row)}><Icon name="pencil"/></button>:null}
     {resource==="kurikulum"?<button className="btn outline sm" type="button" onClick={()=>setCurriculumDetail(row)}>Rincian & Riwayat</button>:null}
     {["tahun-ajaran","semester","jabatan-organisasi"].includes(resource)?<button className="btn outline sm" type="button" onClick={()=>setPeriodDetail(row)}>Riwayat</button>:null}
     {resource==="santri"?<button className="btn outline sm" type="button" onClick={()=>setDetail(row)}>Detail</button>:resource==="asatidz"?<button className="btn outline sm" type="button" onClick={()=>setTeacherDetail(row)}>Detail</button>:null}
     {writable&&resource!=="jenjang"?<button className="icon-btn danger" title="Hapus" type="button" onClick={()=>void remove(row)}><Icon name="trash"/></button>:null}
    </div></td>:null}
   </tr>)}
   </tbody></table>
  </div></div>
  <div className="school-pagination"><span>{total} data · halaman {page} dari {Math.max(1,Math.ceil(total/50))}</span>
   <div className="actions"><button className="btn outline sm" type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Sebelumnya</button>
   <button className="btn outline sm" type="button" disabled={page*50>=total} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div>
  </div>
  {editing?<EditMaster resource={resource} item={editing==="new"?null:editing} config={config} lookups={lookups}
     onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);notify("Data berhasil disimpan.");void load();}}/>:null}
  {curriculumDetail?<CurriculumDetail item={curriculumDetail} onClose={()=>setCurriculumDetail(null)}/>:null}
  {periodDetail?<MasterHistory resource={resource} item={periodDetail} onClose={()=>setPeriodDetail(null)}/>:null}
  {teacherDetail?<AsatidzDetail teacher={teacherDetail} canManage={user?.role==="admin"||user?.role==="operator"} onClose={()=>setTeacherDetail(null)} onEdit={r=>{setTeacherDetail(null);setEditing(r);}}/>:null}
  {detail?<SantriDetail student={detail} canManage={user?.role==="admin"||user?.role==="operator"} onClose={()=>setDetail(null)} onEdit={r=>{setDetail(null);setEditing(r);}} onGuardians={r=>{setDetail(null);setRelation(r);}}/>:null}
  {relation?<StudentGuardians student={relation} onClose={()=>setRelation(null)}/>:null}
 </section>;
}
function MasterHistory({resource,item,onClose}:{resource:string;item:Row;onClose:()=>void}){
 const [data,setData]=useState<{riwayat:{id:number;aksi:string;dibuat:string;sebelum:unknown;sesudah:unknown}[]}|null>(null),[error,setError]=useState("");
 useEffect(()=>{let live=true;void api<{riwayat:{id:number;aksi:string;dibuat:string;sebelum:unknown;sesudah:unknown}[]}>("/api/madrasah/"+resource+"/"+item.id+"?detail=1").then(x=>{if(live)setData(x);}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Riwayat gagal dimuat.");});return()=>{live=false;};},[resource,item.id]);
 return <Dialog title={"Riwayat — "+String(item.nama??item.tahun_ajaran_nama??item.nomor)} onClose={onClose} description={false}>
  <p>Snapshot awal adalah kondisi saat pencatatan histori diaktifkan, bukan rekonstruksi perubahan sebelumnya.</p>
  {error?<p className="alert" role="alert">{error}</p>:!data?<p>Memuat riwayat…</p>:<div className="school-relation">{data.riwayat.length?data.riwayat.map(h=><details className="school-relation-row" key={h.id}><summary>{h.aksi==="BASELINE"?"Snapshot awal":h.aksi==="INSERT"?"Pencatatan baru":"Perubahan"} · {new Date(h.dibuat).toLocaleString("id-ID")}</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify({sebelum:h.sebelum,sesudah:h.sesudah},null,2)}</pre></details>):<p>Belum ada catatan perubahan.</p>}</div>}
 </Dialog>;
}
function EditMaster({resource,item,config,lookups,onClose,onSaved}:{
 resource:string;item:Row|null;config:typeof MASTER_CONFIG[string];lookups:Record<string,SelectOption[]>;onClose:()=>void;onSaved:()=>void;
}) {
 const {user}=useAuth();
 const [values,setValues]=useState<Record<string,string|boolean>>(()=>{
  const base:Record<string,string|boolean>={};
  for(const field of config.fields)base[field.name]=valueOf(item??undefined,field);
  return base;
 });
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [ready,setReady]=useState(!item||!["santri","asatidz","wali"].includes(resource));
 useEffect(()=>{if(!["santri","asatidz","wali"].includes(resource)||!item)return;let live=true;void api<{item:Row}>("/api/madrasah/"+resource+"/"+item.id).then(({item:r})=>{if(live){setValues(Object.fromEntries(config.fields.map(field=>[field.name,valueOf(r,field)])));setReady(true);}}).catch(e=>{setError(e instanceof Error?e.message:"Detail santri gagal dimuat.");});return()=>{live=false;};},[resource,item?.id,config]);
 const optionsFor=(field:UIField)=>scopedLevelOptions(field.name,field.options??lookups[field.name]??[],user?.role,user?.jenjangId);
 const levelValue=(field:UIField)=>scopedLevelValue(field.name,String(values[field.name]??""),user?.role,user?.jenjangId);
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||!ready)return;setBusy(true);setError("");
  const payload:Record<string,unknown>={};
  for(const field of config.fields){
   const v=field.name==="jenjang_id"?levelValue(field):values[field.name];
   // An existing provisional student may not yet have a NIS. Never send its immutable blank NIS as a required edit.
   if(resource==="santri"&&item&&field.name==="nis"&&!String(v??"").trim())continue;
   payload[field.name]=masterPayloadValue(resource,field,v);
  }
  if(resource==="santri"&&!item&&!String(values.nis??"").trim()){setError("NIS wajib diisi untuk santri baru.");setBusy(false);return;}
  try{
   await api("/api/madrasah/"+resource+(item?"/"+item.id:""),{method:item?"PATCH":"POST",body:JSON.stringify(payload)});
   onSaved();
  }catch(e){setError(e instanceof ApiError?e.message:"Tidak dapat menyimpan.");setBusy(false);}
 }
 return <Dialog title={(item?"Ubah ":"Tambah ")+config.title} onClose={onClose}>
  <form className="form-grid school-form" onSubmit={e=>void submit(e)}>
   {error?<p className="alert">{error}</p>:null}
   {["tahun-ajaran","semester"].includes(resource)?<p className="desc">Isi tanggal mulai dan selesai untuk periode baru. Periode berelasi tidak dapat dihapus; riwayat perubahan tetap tersimpan. Aktivasi periode berlaku untuk seluruh jenjang.</p>:null}
   {resource==="jabatan-organisasi"?<p className="desc">Jabatan tidak otomatis memberikan hak akses pengguna. Kepala Madrasah ditetapkan per jenjang. Penugasan, masa jabatan, dan SK dicatat pada Profil Madrasah.</p>:null}
   {resource==="kurikulum"?<p className="desc">Identitas jenjang dan tahun ajaran tidak dapat dipindahkan jika kurikulum sudah memiliki alokasi. Perubahan rincian dicatat dalam riwayat revisi.</p>:null}
   {resource==="alokasi-mapel"?<p className="desc">JP per minggu 1–40. Capaian pembelajaran boleh kosong sampai diketahui. Perubahan JP, urutan dan capaian akan terekam dalam riwayat kurikulum.</p>:null}
   {resource==="kelas"?<p className="desc">Kode kelas opsional, tetapi jika ditetapkan tidak dapat diganti. Kelas yang digunakan oleh data pendidikan tidak dapat dipindah jenjang atau dinonaktifkan. Wali kelas dipilih dari asatidz aktif.</p>:null}
   {resource==="jenjang"?<p className="desc">Kode jenjang tidak dapat diubah. Kepala jenjang diatur pada Profil Madrasah. Menonaktifkan jenjang yang masih digunakan oleh kelas, mata pelajaran, kurikulum, kepala, atau ujian akan ditolak.</p>:null}
   {resource==="wali"?<p className="desc">Data ayah, ibu, dan wali dicatat satu kali. NIK opsional, tepat 16 digit. Hubungkan dengan santri melalui menu hubungan orang tua/wali.</p>:null}
   {resource==="asatidz"?<p className="desc">Tugas pokok setiap asatidz adalah Guru. Tugas tambahan dan pendidikan dicatat pada detail guru. NIK bersifat opsional, harus 16 digit.</p>:null}
   {resource==="santri"?<p className="desc">Identitas, alamat dan kontak santri. Data yang belum diketahui boleh dibiarkan kosong. NIK, NISN, nomor KK harus berupa angka dengan jumlah digit tepat.</p>:null}
   {resource==="santri"&&item?<button type="button" className="btn outline sm" onClick={async()=>{try{const x=await api<{items:{utama:boolean;alamat:string}[]}>("/api/madrasah/santri/"+item.id+"/wali");const address=x.items.find(w=>w.utama)?.alamat??x.items[0]?.alamat;if(address){setValues(v=>({...v,alamat:address}));}else setError("Alamat orang tua/wali belum tersedia.");}catch(e){setError(e instanceof Error?e.message:"Tidak dapat mengambil alamat wali.");}}}>Salin alamat dari wali</button>:null}
   {!ready?<p role="status">Memuat detail santri…</p>:null}
   {config.fields.map(field=><label key={field.name}>{field.label}
    {field.kind==="bool"?<input type="checkbox" checked={Boolean(values[field.name])} onChange={e=>setValues(s=>({...s,[field.name]:e.target.checked}))}/>:
      field.kind==="select"?<select required={field.required} value={levelValue(field)} onChange={e=>setValues(s=>({...s,[field.name]:e.target.value}))}>
       {field.name==="jenjang_id"&&user?.role==="kepala_madrasah"?null:<option value="">Pilih…</option>}{optionsFor(field).map(opt=><option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>:
      field.name==="capaian_pembelajaran"?<textarea rows={4} maxLength={3000} value={String(values[field.name]??"")} onChange={e=>setValues(s=>({...s,[field.name]:e.target.value}))}/>:<input required={field.required||(!item&&["tahun-ajaran","semester"].includes(resource)&&field.kind==="date")} type={field.kind==="date"?"date":field.kind==="time"?"time":field.kind==="integer"?"number":"text"}
       min={field.kind==="integer"?(field.name==="anak_ke"||resource==="kelas"&&["tingkat","urutan"].includes(field.name)?1:0):undefined} readOnly={resource==="santri"&&Boolean(item)&&field.name==="nis"} maxLength={field.name==="nik"&&["asatidz","wali"].includes(resource)?16:field.kind==="text"&&resource==="santri"&&["nik","nomor_kk"].includes(field.name)?16:field.name==="nisn"?10:undefined} value={String(values[field.name]??"")}
       onChange={e=>setValues(s=>({...s,[field.name]:e.target.value}))}/>}
   </label>)}
   <div className="dialog-actions">
    <button className="btn outline" type="button" onClick={onClose} disabled={busy}>Batal</button>
    <button className="btn" disabled={busy||!ready} type="submit">{busy?"Menyimpan…":"Simpan"}</button>
   </div>
  </form>
 </Dialog>;
}
function StudentGuardians({student,onClose}:{student:Row;onClose:()=>void}){
 type Relation={wali_id:string;nama:string;hubungan:string;utama:boolean;telepon:string};
 const notify=useToast(),[relations,setRelations]=useState<Relation[]>([]);
 const [choices,setChoices]=useState<Row[]>([]),[id,setId]=useState(""),[hubungan,setHubungan]=useState("Wali"),[utama,setUtama]=useState(false);
 const load=useCallback(async()=>{
  try{
   const [links,guardian]=await Promise.all([
    api<{items:Relation[]}>("/api/madrasah/santri/"+student.id+"/wali"),
    api<ListResult>("/api/madrasah/wali?page=1&size=100")]);
   setRelations(links.items);setChoices(guardian.items);
  }catch(e){notify(e instanceof Error?e.message:"Gagal memuat wali.");}
 },[student.id,notify]);
 useEffect(()=>{void load();},[load]);

 async function attach(e:FormEvent){
  e.preventDefault();try{
   await api("/api/madrasah/santri/"+student.id+"/wali",{method:"POST",body:JSON.stringify({wali_id:id,hubungan,utama})});
   notify("Wali terhubung.");setId("");void load();
  }catch(e){notify(e instanceof Error?e.message:"Gagal menghubungkan.");}
 }
 async function detach(guardianId:string){
  try{await api("/api/madrasah/santri/"+student.id+"/wali/"+guardianId,{method:"DELETE"});void load();}
  catch(e){notify(e instanceof Error?e.message:"Gagal melepas wali.");}
 }
 return <Dialog title={"Wali Santri — "+String(student.nama)} onClose={onClose}>
  <div className="school-relation">{relations.map(row=><div key={row.wali_id} className="school-relation-row">
   <span><strong>{row.nama}</strong> · {row.hubungan} {row.utama?"(Utama)":""}</span>
   <button className="btn outline sm" onClick={()=>void detach(row.wali_id)}>Lepas</button>
  </div>)}{relations.length===0?<p>Belum ada wali yang dihubungkan.</p>:null}</div>
  <form className="form-grid" onSubmit={e=>void attach(e)}>
   <label>Pilih wali<select value={id} required onChange={e=>setId(e.target.value)}><option value="">Pilih wali terdaftar…</option>{choices.map(w=><option key={w.id} value={w.id}>{String(w.nama)}</option>)}</select></label>
   <label>Hubungan<input list="hubungan-orang-tua-wali" required maxLength={60} value={hubungan} onChange={e=>setHubungan(e.target.value)}/><datalist id="hubungan-orang-tua-wali">{["Ayah Kandung","Ibu Kandung","Wali","Ayah Tiri","Ibu Tiri","Kakek","Nenek"].map(x=><option key={x} value={x}/>)}</datalist></label>
   <label><input type="checkbox" checked={utama} onChange={e=>setUtama(e.target.checked)}/> Wali utama</label>
   <div className="dialog-actions"><button className="btn" type="submit">Hubungkan</button></div>
  </form>
 </Dialog>;
}
