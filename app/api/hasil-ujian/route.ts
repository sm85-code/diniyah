import {pool} from "@/lib/db";
import {createHash} from "node:crypto";
import {validCode,publicRows} from "@/lib/publikasi-core";
import {safePrivateReport} from "@/lib/private-exam-report";
import {getPublicSummary} from "@/lib/public-summary-cache";
import {allowPublicAccess} from "@/lib/public-access-limit";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
export async function GET(r:Request){
 try{
 if(!await allowPublicAccess(r,"summary"))return reply({error:"Terlalu banyak permintaan, coba lagi nanti"},429);
 const [items,active]=await Promise.all([getPublicSummary(),pool.query("SELECT DISTINCT p.nama FROM ujian_periode p JOIN semester s ON s.id=p.semester_id JOIN tahun_ajaran t ON t.id=p.tahun_ajaran_id WHERE s.aktif AND t.aktif AND p.jenis='Semester' ORDER BY p.nama")]);
 return reply({items,activePeriods:active.rows.map(r=>r.nama)});
 }catch{return reply({error:"Layanan sementara tidak tersedia"},503)}
}
export async function POST(r:Request){
 try{
 const body=await r.text();if(body.length>256)return reply({error:"Permintaan tidak valid"},400);
 let code:unknown;try{code=JSON.parse(body).kode}catch{return reply({error:"Permintaan tidak valid"},400)}
 if(!validCode(code))return reply({error:"Kode tidak valid atau hasil belum tersedia"},404);
 if(!await allowPublicAccess(r,"code"))return reply({error:"Terlalu banyak permintaan, coba lagi nanti"},429);
 const hash=createHash("sha256").update(code).digest("hex");
 const result=await pool.query("SELECT a.peserta_id,p.snapshot,j.tanggal::text AS tanggal,j.mulai::text AS mulai,j.selesai::text AS selesai,t.nama AS tahun_ajaran,d.detail AS report FROM ujian_akses_hasil a JOIN ujian_peserta u ON u.id=a.peserta_id JOIN ujian_jadwal j ON j.periode_id=u.periode_id AND j.kelas_id=u.kelas_id JOIN ujian_publikasi p ON p.jadwal_id=j.id JOIN ujian_periode up ON up.id=u.periode_id JOIN tahun_ajaran t ON t.id=up.tahun_ajaran_id LEFT JOIN ujian_laporan_koreksi d ON d.jadwal_id=j.id AND d.peserta_id=u.id AND d.revisi=p.revisi WHERE a.kode_hash=$1 AND u.status='Terdaftar' AND p.status='Dipublikasikan'",[hash]);
 const rows=result.rows.flatMap(x=>publicRows(x.snapshot,x.peserta_id).map(row=>safePrivateReport(row,x)));
 return rows.length?reply({items:rows}):reply({error:"Kode tidak valid atau hasil belum tersedia"},404);
 }catch{return reply({error:"Layanan sementara tidak tersedia"},503)}
}
