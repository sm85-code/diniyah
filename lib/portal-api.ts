import "server-only";
import {pool} from "./db";
import {getActor,type Actor} from "./school-auth";
class PortalError extends Error{constructor(public status:number,message:string){super(message)}}
const bad=(s:number,m:string):never=>{throw new PortalError(s,m)};
const J=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
const uuid=(v:unknown):string=>{if(typeof v!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))bad(400,"ID tidak valid");return v as string};
async function guardian(r:Request):Promise<{actor:Actor;waliId:string}>{
 const a=await getActor(r.headers.get("cookie")??"");
 if(!a)throw new PortalError(401,"Silakan masuk");
 if(a.role!=="wali")bad(403,"Portal ini hanya untuk Wali Santri");
 const result=await pool.query("SELECT w.id FROM wali_akun m JOIN wali_santri w ON w.id=m.wali_id AND w.aktif WHERE m.user_id=$1",[a.id]);
 if(!result.rowCount)bad(403,"Akun wali belum dipetakan oleh administrator");
 return {actor:a,waliId:result.rows[0].id};
}
async function canView(waliId:string,studentId:string){
 const r=await pool.query("SELECT s.id,s.nama,s.nis,s.jenis_kelamin,s.tempat_lahir,s.tanggal_lahir,s.aktif,sw.hubungan FROM santri_master s JOIN santri_wali sw ON sw.santri_id=s.id WHERE sw.wali_id=$1 AND s.id=$2",[waliId,studentId]);
 if(!r.rowCount)bad(404,"Santri tidak terhubung dengan akun wali ini");
 return r.rows[0];
}
async function children(waliId:string){
 const r=await pool.query("SELECT s.id,s.nama,s.nis,s.aktif,sw.hubungan,c.nama AS kelas,k.jenjang_id,t.nama AS tahun_ajaran FROM santri_wali sw JOIN santri_master s ON s.id=sw.santri_id LEFT JOIN LATERAL (SELECT r.kelas_id,r.tahun_ajaran_id FROM riwayat_pendidikan r WHERE r.santri_id=s.id AND r.status='Aktif' ORDER BY r.dibuat DESC LIMIT 1) p ON true LEFT JOIN kelas c ON c.id=p.kelas_id LEFT JOIN kelas k ON k.id=p.kelas_id LEFT JOIN tahun_ajaran t ON t.id=p.tahun_ajaran_id WHERE sw.wali_id=$1 ORDER BY s.nama",[waliId]);
 return r.rows;
}
async function detail(waliId:string,key:string){
 const child=await canView(waliId,uuid(key));
 const [enroll,attendance,fees,reports,activity]=await Promise.all([
  pool.query("SELECT r.status,r.tanggal_masuk,r.tanggal_keluar,r.catatan,c.nama AS kelas,c.jenjang_id,t.nama AS tahun_ajaran FROM riwayat_pendidikan r JOIN kelas c ON c.id=r.kelas_id JOIN tahun_ajaran t ON t.id=r.tahun_ajaran_id WHERE r.santri_id=$1 ORDER BY t.nama DESC,c.urutan LIMIT 30",[key]),
  pool.query("SELECT p.tanggal,p.status FROM presensi_harian p WHERE p.santri_id=$1 ORDER BY p.tanggal DESC LIMIT 90",[key]),
  pool.query("SELECT g.id,g.nama,g.nominal,g.jatuh_tempo,t.nama AS tahun_ajaran,coalesce(sum(CASE WHEN x.status='Aktif' THEN x.jumlah ELSE 0 END),0)::bigint AS terbayar FROM keuangan_tagihan g JOIN tahun_ajaran t ON t.id=g.tahun_ajaran_id LEFT JOIN keuangan_pembayaran b ON b.tagihan_id=g.id LEFT JOIN keuangan_transaksi x ON x.id=b.transaksi_id WHERE g.santri_id=$1 GROUP BY g.id,t.nama ORDER BY g.jatuh_tempo NULLS LAST,g.dibuat DESC LIMIT 100",[key]),
  pool.query("SELECT p.nama AS ujian,p.jenis,p.semester_id,r.versi,r.disahkan_pada,r.nilai_akhir,r.snapshot FROM rapor_pengesahan r JOIN ujian_peserta up ON up.id=r.peserta_id AND up.periode_id=r.periode_id JOIN ujian_periode p ON p.id=r.periode_id WHERE up.santri_id=$1 AND r.status='Disahkan' ORDER BY r.disahkan_pada DESC LIMIT 20",[key]),
  pool.query("SELECT k.judul,k.kategori,k.mulai,k.selesai,k.keterangan FROM kalender_akademik k WHERE k.selesai>=CURRENT_DATE-INTERVAL '30 days' ORDER BY k.mulai LIMIT 30")
 ]);
 const schedule=await pool.query("SELECT j.hari,j.mulai,j.selesai,m.nama AS mapel,a.nama AS pengajar,c.nama AS kelas FROM jadwal_pelajaran j JOIN mata_pelajaran m ON m.id=j.mata_pelajaran_id JOIN asatidz a ON a.id=j.asatidz_id JOIN kelas c ON c.id=j.kelas_id JOIN semester sem ON sem.id=j.semester_id JOIN riwayat_pendidikan r ON r.kelas_id=j.kelas_id AND r.tahun_ajaran_id=sem.tahun_ajaran_id AND r.santri_id=$1 AND r.status='Aktif' WHERE j.aktif AND sem.aktif ORDER BY j.hari,j.mulai",[key]);
 return J({santri:child,riwayat:enroll.rows,presensi:attendance.rows,tagihan:fees.rows,rapor:reports.rows,jadwal:schedule.rows,kegiatan:activity.rows});
}
async function overview(waliId:string){
 const siswa=await children(waliId);
 const summary=await pool.query("SELECT count(DISTINCT sw.santri_id)::integer AS jumlah_anak,coalesce(sum(g.nominal),0)::bigint AS total_tagihan,coalesce(sum(g.nominal-coalesce(pay.dibayar,0)),0)::bigint AS sisa_tagihan FROM santri_wali sw LEFT JOIN keuangan_tagihan g ON g.santri_id=sw.santri_id LEFT JOIN LATERAL (SELECT sum(t.jumlah)::bigint AS dibayar FROM keuangan_pembayaran x JOIN keuangan_transaksi t ON t.id=x.transaksi_id AND t.status='Aktif' WHERE x.tagihan_id=g.id) pay ON true WHERE sw.wali_id=$1",[waliId]);
 return J({anak:siswa,...summary.rows[0]});
}
export async function handlePortalApi(r:Request):Promise<Response>{
 const path=new URL(r.url).pathname.replace(/^\/api\/portal\/?/,"").split("/").filter(Boolean);
 try{
  if(r.method!=="GET")bad(405,"Portal hanya baca; tidak menerima perubahan");
  const {actor,waliId}=await guardian(r);
  if(path.length===1&&path[0]==="ringkasan")return await overview(waliId);
  if(path.length===1&&path[0]==="anak")return J({items:await children(waliId)});
  if(path.length===2&&path[0]==="anak")return await detail(waliId,path[1]);
  if(path.length===1&&path[0]==="profil"){
   const a=await pool.query("SELECT w.nama,w.telepon,w.alamat,w.pekerjaan FROM wali_santri w WHERE w.id=$1",[waliId]);
   return J({item:a.rows[0],username:actor.username});
  }
  return bad(404,"Layanan portal tidak ditemukan");
 }catch(e){
  if(e instanceof PortalError)return J({error:e.message},e.status);
  console.error("portal wali",e instanceof Error?e.message:String(e));
  return J({error:"Kesalahan server portal"},500);
 }
}
