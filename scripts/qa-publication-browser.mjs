import {Pool} from "pg";
import {createHash} from "node:crypto";
const url=process.env.DATABASE_URL;
if(!url||new URL(url).pathname!=="/diniyah_browser_test"||!["127.0.0.1","localhost"].includes(new URL(url).hostname))throw Error("Only isolated browser QA database permitted");
const db=new Pool({connectionString:url});
const hash=x=>createHash("sha256").update(x).digest("hex");
async function id(sql,args=[]){return (await db.query(sql+" RETURNING id",args)).rows[0].id}
let year,sem,cls,other,subject,subject2,period,jadwal,crossClass,crossMapel,student,participant,component,teacher;
try{
 if((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n!==0)throw Error("Browser fixture database must be empty");
  for(const role of ["admin","asatidz","wali","operator","bendahara","kepala_madrasah"]){
   await db.query("INSERT INTO users(id,username,password_hash,display_name,role,created_at) VALUES($1,$1,'fixture-only',$1,$1,0)",[role]);
   await db.query("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$1,$2,$3,0)",[role,hash("fixture-"+role),Math.floor(Date.now()/1000)+3600]);
  }
  // Synthetic 1px PNG for the isolated fixture only; never copy or replace the production logo.
  await db.query("INSERT INTO madrasah_logo(id,mime,data) VALUES('primary','image/png',$1)",[Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=","base64")]);
  year=await id("INSERT INTO tahun_ajaran(nama,mulai,selesai,aktif) VALUES('2099/2100','2099-07-01','2100-06-30',true)");
  sem=await id("INSERT INTO semester(tahun_ajaran_id,nomor,mulai,selesai,aktif) VALUES($1,1,'2099-07-01','2099-12-31',true)",[year]);
  cls=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','QA A')");
  other=await id("INSERT INTO kelas(jenjang_id,nama) VALUES('ula','QA B')");
  subject=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-A','QA Mapel A','ula')");
  subject2=await id("INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-B','QA Mapel B','ula')");
  teacher=await id("INSERT INTO asatidz(nama) VALUES('QA Guru')");
  await db.query("INSERT INTO kepala_jenjang(jenjang_id,asatidz_id,user_id) VALUES('ula',$1,'kepala_madrasah')",[teacher]);
  await db.query("INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES('asatidz',$1)",[teacher]);
  await db.query("INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai) VALUES($1,$2,$3,$4,1,'08:00','09:00')",[cls,subject,teacher,sem]);
  student=await id("INSERT INTO santri_master(nama,jenis_kelamin) VALUES('QA Santri','L')");
  await db.query("INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES($1,$2,$3,'Aktif')",[student,cls,year]);
  period=await id("INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai,status) VALUES('QA Ujian',$1,$2,'ula','2099-11-01','2099-11-10','Berlangsung')",[year,sem]);
  const schedule=(c,m,t,end)=>id("INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai) VALUES($1,$2,$3,'2099-11-01',$4,$5)",[period,c,m,t,end]);
  jadwal=await schedule(cls,subject,"08:00","09:00");crossClass=await schedule(other,subject,"08:00","09:00");crossMapel=await schedule(cls,subject2,"09:00","10:00");
  participant=await id("INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor) VALUES($1,$2,$3,'QA-001')",[period,student,cls]);
  const curriculum=await id("INSERT INTO kurikulum(nama,jenjang_id,tahun_ajaran_id) VALUES('QA Kurikulum','ula',$1)",[year]);
  await db.query("INSERT INTO kurikulum_mapel(kurikulum_id,mata_pelajaran_id,kelas_id,jam_per_minggu) VALUES($1,$2,$3,2)",[curriculum,subject,cls]);
  component=await id("INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES($1,'Ujian',100)",[period]);

}finally{await db.end()}
