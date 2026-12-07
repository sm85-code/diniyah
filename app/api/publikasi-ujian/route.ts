import {pool} from "@/lib/db";
import {getActor,scopedJenjang} from "@/lib/school-auth";
import {examResult,publicRows} from "@/lib/publikasi-core";
import {validCorrection} from "@/lib/koreksi-ujian";
import {invalidatePublicSummary} from "@/lib/public-summary-cache";
import {isSameOrigin,ORIGIN_REJECTED} from "@/lib/same-origin";
import {verificationProblem} from "@/lib/ujian-calculation";
export const dynamic="force-dynamic";
const reply=(d:unknown,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"private, no-store"}});
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const allowed=["admin","kepala_madrasah","operator","asatidz"];
const scopeSQL="($1::text IS NOT NULL AND ($2::text IS NULL OR p.jenjang_id=$2)) AND ($3::text <> 'asatidz' OR EXISTS (SELECT 1 FROM asatidz_akun a JOIN asatidz t ON t.id=a.asatidz_id AND t.aktif JOIN jadwal_pelajaran l ON l.asatidz_id=t.id AND l.aktif WHERE a.user_id=$1 AND l.kelas_id=j.kelas_id AND l.mata_pelajaran_id=j.mata_pelajaran_id AND l.semester_id=p.semester_id))";
const base=" FROM ujian_jadwal j JOIN ujian_periode p ON p.id=j.periode_id JOIN kelas c ON c.id=j.kelas_id JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id LEFT JOIN ujian_publikasi pub ON pub.jadwal_id=j.id WHERE "+scopeSQL;
function normalize(v:any):any{if(Array.isArray(v))return v.map(normalize);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])]));return v}
const LOCKED="Periode ujian terkunci. Nilai boleh diubah selama periode belum dikunci; Admin atau Kepala Madrasah dapat membukanya lewat Buka kunci di Dashboard Ujian.";
const SIGNED="Rapor santri ini sudah disahkan. Buka kunci rapor (batalkan pengesahan) di Leger & Rapor sebelum mengubah nilai.";
class Fail extends Error{constructor(public status:number,message:string){super(message)}}
async function handler(r:Request){
 const a=await getActor(r.headers.get("cookie")??"");if(!a)return reply({error:"Silakan masuk"},401);
 if(!allowed.includes(a.role))return reply({error:"Akses ditolak"},403);
 const args=[a.id,scopedJenjang(a),a.role];
 const u=new URL(r.url),id=u.searchParams.get("jadwal");
 const c=await pool.connect();
 try{
 await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
 const isWrite=r.method==="POST";
 if(isWrite){
 if(!isSameOrigin(r))throw new Fail(403,ORIGIN_REJECTED);
 }
 let b:any={};if(isWrite){const raw=await r.text();if(raw.length>120000)throw new Fail(413,"Data terlalu besar");try{b=JSON.parse(raw)}catch{throw new Fail(400,"JSON tidak valid")}}
 const key=isWrite?b.jadwal:id;
 if(!key&&!isWrite){const list=await c.query("SELECT j.id,p.nama AS periode,p.jenjang_id AS jenjang,c.nama AS kelas,m.nama AS mapel,coalesce(pub.status,'Draf') AS status"+base+" ORDER BY p.mulai DESC,c.nama,m.nama",args);let pesan:string|null=null;
 if(!list.rowCount&&a.role==="asatidz"){
 // explain why a teacher sees nothing instead of leaving a blank board
 const g=(await c.query("SELECT t.aktif FROM asatidz_akun k JOIN asatidz t ON t.id=k.asatidz_id WHERE k.user_id=$1",[a.id])).rows[0];
 pesan=!g?"Akun Anda belum terhubung ke data Asatidz. Hubungi Admin.":!g.aktif?"Data Asatidz Anda tidak aktif. Hubungi Admin.":"Belum ada jadwal ujian untuk kelas dan mapel yang Anda ajar. Jika ini keliru, hubungi Admin untuk memeriksa Jadwal Pelajaran Anda."}
 await c.query("COMMIT");return reply({items:list.rows,role:a.role,pesan})}
 if(!uuid(key))throw new Fail(400,"Jadwal tidak valid");
 if(isWrite)await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[key]);
 const j=(await c.query("SELECT j.*,p.nama AS periode,p.jenjang_id AS jenjang,p.status AS periode_status,c.nama AS kelas,m.nama AS mapel,pub.status AS publikasi,pub.revisi,pub.snapshot"+base+" AND j.id=$4",[...args,key])).rows[0];
 if(!j)throw new Fail(403,"Jadwal tidak tersedia atau di luar penugasan");
 const parts=(await c.query("SELECT id,nama,bobot FROM penilaian_komponen WHERE periode_id=$1 AND aktif ORDER BY nama",[j.periode_id])).rows;
 const people=(await c.query("SELECT u.id,s.nama FROM ujian_peserta u JOIN santri_master s ON s.id=u.santri_id WHERE u.periode_id=$1 AND u.kelas_id=$2 AND u.status='Terdaftar' ORDER BY s.nama,u.id",[j.periode_id,j.kelas_id])).rows;
 const marks=(await c.query("SELECT peserta_id,komponen_id,nilai,catatan FROM penilaian_nilai WHERE periode_id=$1 AND mata_pelajaran_id=$2",[j.periode_id,j.mata_pelajaran_id])).rows;
 const correctionRows=(await c.query("SELECT peserta_id,pg_benar,pg_salah,pg_kosong,esai,catatan FROM ujian_detail_koreksi WHERE jadwal_id=$1",[j.id])).rows;
 const snapshot=people.map(p=>{const own=marks.filter(n=>n.peserta_id===p.id);const k=correctionRows.find(n=>n.peserta_id===p.id);const result=examResult(parts,Object.fromEntries(own.map(n=>[n.komponen_id,n.nilai===null?null:Number(n.nilai)])));return {peserta_id:p.id,nama:p.nama,kelas:j.kelas,mapel:j.mapel,periode:j.periode,jenjang:j.jenjang,...result,komponen:result.komponen.map((v,i)=>({...v,catatan:own.find(n=>n.komponen_id===parts[i].id)?.catatan??null})),koreksi:k?{pg_benar:k.pg_benar,pg_salah:k.pg_salah,pg_kosong:k.pg_kosong,esai:k.esai===null?null:Number(k.esai),catatan:k.catatan}:null}}); 
 const correctionSnapshot=Array.isArray(j.snapshot)?j.snapshot.map((x:any)=>{const current=snapshot.find(s=>s.peserta_id===x.peserta_id);return current?{...x,koreksi:current.koreksi}:x}):null;
 const correctionChanged=correctionSnapshot!==null&&JSON.stringify(normalize(correctionSnapshot))!==JSON.stringify(normalize(j.snapshot));
 const lead=["admin","kepala_madrasah"].includes(a.role);
 if(!isWrite){const details=correctionRows.filter(n=>people.some(p=>p.id===n.peserta_id));const source=Array.isArray(j.snapshot)&&(j.publikasi==="Dipublikasikan"||j.publikasi==="Terverifikasi")?j.snapshot:snapshot;const preview=lead?people.map(p=>({key:p.id,rows:publicRows(source,p.id)})).filter(p=>p.rows.length):[];const history=lead?(await c.query("SELECT h.revisi,h.status,h.actor_id,u.display_name AS pelaksana,h.alasan,h.diubah,jsonb_array_length(h.snapshot) AS jumlah FROM ujian_riwayat_publikasi h LEFT JOIN users u ON u.id=h.actor_id WHERE h.jadwal_id=$1 ORDER BY h.revisi DESC",[j.id])).rows:[];await c.query("COMMIT");return reply({perubahan_setelah_publikasi:j.publikasi==="Dipublikasikan"&&JSON.stringify(normalize(j.snapshot))!==JSON.stringify(normalize(snapshot)),koreksi_berubah:j.publikasi==="Dipublikasikan"&&correctionChanged,preview,history,details,jadwal:{id:j.id,periode:j.periode,kelas:j.kelas,mapel:j.mapel,jenjang:j.jenjang,status:j.publikasi??"Draf",revisi:j.revisi??0,periode_status:j.periode_status},disahkan:(await c.query("SELECT peserta_id FROM rapor_pengesahan WHERE periode_id=$1 AND status='Disahkan'",[j.periode_id])).rows.map((x:any)=>x.peserta_id),parts,items:snapshot,marks:marks.filter(n=>people.some(p=>p.id===n.peserta_id)),lead})}
 const action=b.action;
 if(action==="koreksi"){
 if(j.periode_status==="Dikunci")throw new Fail(409,LOCKED);
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw new Fail(400,"Masukkan 1–100 detail koreksi");
 const seen=new Set<string>();
 for(const n of b.items){
 if(!validCorrection(n)||!people.some(p=>p.id===n.peserta_id)||seen.has(n.peserta_id))throw new Fail(400,"Detail koreksi atau peserta tidak valid/duplikat");
 seen.add(n.peserta_id);
 const signed=await c.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[j.periode_id,n.peserta_id]);if(signed.rowCount)throw new Fail(409,SIGNED);
 await c.query("INSERT INTO ujian_detail_koreksi(jadwal_id,peserta_id,pg_benar,pg_salah,pg_kosong,esai,catatan,actor_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(jadwal_id,peserta_id) DO UPDATE SET pg_benar=excluded.pg_benar,pg_salah=excluded.pg_salah,pg_kosong=excluded.pg_kosong,esai=excluded.esai,catatan=excluded.catatan,actor_id=excluded.actor_id,diubah=now()",[j.id,n.peserta_id,n.pg_benar,n.pg_salah,n.pg_kosong,n.esai,n.catatan,a.id]);
 }
 }else if(action==="nilai"){
 if(j.periode_status==="Dikunci")throw new Fail(409,LOCKED);
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw new Fail(400,"Masukkan 1–100 nilai");
 const seen=new Set<string>();
 for(const n of b.items){
 // penilaian_nilai.nilai is numeric(3,0): fractions would be rounded silently, so reject them.
 if(typeof n.nilai==="number"&&Number.isFinite(n.nilai)&&!Number.isInteger(n.nilai))throw new Fail(400,"Nilai harus bilangan bulat 0–100");
 if(!people.some(p=>p.id===n.peserta_id)||!parts.some(p=>p.id===n.komponen_id)||(n.nilai!=="-"&&(typeof n.nilai!=="number"||!Number.isFinite(n.nilai)||n.nilai<0||n.nilai>100))||typeof(n.catatan??"")!=="string"||(n.catatan??"").length>400)throw new Fail(400,"Nilai atau relasi tidak valid");
 const k=n.peserta_id+":"+n.komponen_id;if(seen.has(k))throw new Fail(400,"Nilai duplikat");seen.add(k);
 const signed=await c.query("SELECT 1 FROM rapor_pengesahan WHERE periode_id=$1 AND peserta_id=$2 AND status='Disahkan'",[j.periode_id,n.peserta_id]);if(signed.rowCount)throw new Fail(409,SIGNED);
 await c.query("INSERT INTO penilaian_nilai(periode_id,peserta_id,mata_pelajaran_id,komponen_id,nilai,catatan,diinput_oleh) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(peserta_id,mata_pelajaran_id,komponen_id) DO UPDATE SET nilai=excluded.nilai,catatan=excluded.catatan,diinput_oleh=excluded.diinput_oleh,diubah=now()",[j.periode_id,n.peserta_id,j.mata_pelajaran_id,n.komponen_id,n.nilai==="-"?null:n.nilai,n.catatan??"",a.id]);
 }
 }else{
 if(!lead)throw new Fail(403,"Hanya admin atau kepala madrasah");
 if(b.revisi!==(j.revisi??0))throw new Fail(409,"Data berubah, muat ulang");
 if(action==="kode")throw new Fail(400,"Kode akses dibuat hanya dari menu Kode Akses Santri.");
 if(typeof b.alasan!=="string"||!b.alasan.trim()||b.alasan.length>500)throw new Fail(400,"Alasan wajib");
 let next:string,snap:any;
 if(action==="verifikasi"){const why=verificationProblem(parts,people,marks);if(why)throw new Fail(409,why);next="Terverifikasi";snap=snapshot}
 else if(action==="publikasi"){if(verificationProblem(parts,people,marks)||j.publikasi!=="Terverifikasi"||JSON.stringify(normalize(j.snapshot))!==JSON.stringify(normalize(snapshot)))throw new Fail(409,"Verifikasi ulang nilai terbaru");next="Dipublikasikan";snap=j.snapshot}
 else if(action==="publikasi_koreksi"){if(j.publikasi!=="Dipublikasikan"||!correctionSnapshot)throw new Fail(409,"Publikasikan nilai terlebih dahulu");if(j.periode_status==="Dikunci")throw new Fail(409,LOCKED);if(!correctionChanged)throw new Fail(409,"Tidak ada perubahan koreksi");next="Dipublikasikan";snap=correctionSnapshot;}
 else if(action==="tarik"){if(j.publikasi!=="Dipublikasikan")throw new Fail(409,"Belum dipublikasikan");next="Ditarik";snap=j.snapshot}
 else throw new Fail(400,"Aksi tidak dikenal");
 await c.query("INSERT INTO ujian_publikasi(jadwal_id,status,snapshot,actor_id,alasan) VALUES($1,$2,$3,$4,$5) ON CONFLICT(jadwal_id) DO UPDATE SET status=excluded.status,snapshot=excluded.snapshot,actor_id=excluded.actor_id,alasan=excluded.alasan,revisi=ujian_publikasi.revisi+1,diubah=now()",[j.id,next,JSON.stringify(snap),a.id,b.alasan]);
 if(action==="publikasi_koreksi")await c.query("INSERT INTO ujian_laporan_koreksi(jadwal_id,peserta_id,revisi,detail) SELECT jadwal_id,peserta_id,$2,detail FROM ujian_laporan_koreksi WHERE jadwal_id=$1 AND revisi=$3",[j.id,j.revisi+1,j.revisi]);
 await c.query("INSERT INTO ujian_riwayat_publikasi(jadwal_id,revisi,status,snapshot,actor_id,alasan,diubah) SELECT jadwal_id,revisi,status,snapshot,actor_id,alasan,diubah FROM ujian_publikasi WHERE jadwal_id=$1",[j.id]);
 }
 await c.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,'ujian-publikasi',$3,$4)",[a.id,action,j.id,JSON.stringify({alasan:b.alasan??"",jumlah:b.items?.length??0})]);await c.query("COMMIT");if(["verifikasi","publikasi","publikasi_koreksi","tarik"].includes(action))invalidatePublicSummary();return reply({ok:true});
 }catch(e){await c.query("ROLLBACK");return e instanceof Fail?reply({error:e.message},e.status):reply({error:"Gagal memproses; muat ulang dan coba lagi"},(e as any)?.code==="40001"?409:500)}finally{c.release()}
}
export {handler as GET,handler as POST};
