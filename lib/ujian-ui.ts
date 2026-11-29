export type ExamField={name:string;label:string;kind:"text"|"date"|"time"|"number"|"choice"|"relation"|"memo";options?:{value:string;label:string}[];required?:boolean;lookup?:string};
export type ExamConfig={title:string;description:string;fields:ExamField[];filter?:boolean;hidden?:string[]};
const t=(name:string,label:string,required=true):ExamField=>({name,label,kind:"text",required});
const m=(name:string,label:string):ExamField=>({name,label,kind:"memo"});
const n=(name:string,label:string):ExamField=>({name,label,kind:"number",required:true});
const d=(name:string,label:string):ExamField=>({name,label,kind:"date",required:true});
const hour=(name:string,label:string):ExamField=>({name,label,kind:"time",required:true});
const ref=(name:string,label:string,lookup:string,required=true):ExamField=>({name,label,kind:"relation",lookup,required});
const options=(name:string,label:string,items:string[]):ExamField=>({name,label,kind:"choice",required:true,options:items.map(v=>({value:v,label:v}))});
const level=options("jenjang_id","Jenjang",["ula","wustho"]);
const per=ref("periode_id","Periode Ujian","periode");
export const EXAM_CONFIG:Record<string,ExamConfig>={
 periode:{title:"Periode Ujian",description:"Buat periode untuk setiap jenjang dan semester. Atur alur status Draf → Dijadwalkan → Berlangsung → Selesai → Dikunci.",fields:[
  t("nama","Nama Periode"),ref("tahun_ajaran_id","Tahun Ajaran","tahun-ajaran"),ref("semester_id","Semester","semester"),level,
  options("jenis","Jenis Ujian",["Semester","Harian","Tengah Semester","Praktik","Lainnya"]),d("mulai","Tanggal Mulai"),d("selesai","Tanggal Selesai"),m("keterangan","Keterangan")]},
 ruang:{title:"Ruang Ujian",description:"Kelola ruang ujian dan kapasitas agar penempatan peserta tidak melebihi jumlah tempat.",filter:true,fields:[per,t("nama","Nama Ruang"),n("kapasitas","Kapasitas"),t("lokasi","Lokasi",false)]},
 jadwal:{title:"Jadwal Ujian",description:"Jadwal disusun per kelas dan mata pelajaran. Benturan waktu pada kelas yang sama otomatis ditolak.",filter:true,fields:[per,ref("kelas_id","Kelas","kelas"),ref("mata_pelajaran_id","Mata Pelajaran","mata-pelajaran"),
  d("tanggal","Tanggal"),hour("mulai","Mulai"),hour("selesai","Selesai"),
  options("bentuk","Bentuk Ujian",["Tertulis","Lisan","Praktik","Hafalan","Lainnya"]),m("keterangan","Keterangan")]},
 peserta:{title:"Peserta Ujian",description:"Peserta yang terdaftar di kelas aktif. Gunakan Daftarkan Massal dari halaman dashboard untuk mengambil seluruh santri aktif.",filter:true,fields:[
  per,ref("santri_id","Santri","santri"),ref("kelas_id","Kelas","kelas"),t("nomor","Nomor Peserta"),ref("ruang_id","Ruang","ruang",false)]},
 pengawas:{title:"Pengawas & Penguji",description:"Penugasan asatidz untuk jadwal dan ruang ujian.",filter:true,fields:[ref("jadwal_id","Jadwal","jadwal"),ref("asatidz_id","Asatidz","asatidz"),
  ref("ruang_id","Ruang","ruang",false),options("tugas","Jenis Tugas",["Pengawas","Koordinator","Penguji"])]},
 absensi:{title:"Presensi Ujian",description:"Catat kehadiran santri per mata pelajaran sebagai dasar rekap dan pengesahan rapor.",filter:true,fields:[
  ref("jadwal_id","Jadwal","jadwal"),ref("peserta_id","Peserta","peserta"),options("status","Kehadiran",["Hadir","Sakit","Izin","Alpa"]),m("catatan","Catatan")]},
 "berita-acara":{title:"Berita Acara Ujian",description:"Catat jumlah hadir, tidak hadir, dan kejadian penting pelaksanaan ujian.",filter:true,fields:[
  ref("jadwal_id","Jadwal","jadwal"),ref("ruang_id","Ruang","ruang",false),n("jumlah_hadir","Jumlah Hadir"),n("jumlah_tidak_hadir","Jumlah Tidak Hadir"),m("catatan","Keterangan/Kejadian")]},
 soal:{title:"Bank Soal",description:"Penyimpanan butir soal per mata pelajaran; kunci jawaban hanya tampil untuk pengguna berwenang.",fields:[
  ref("mata_pelajaran_id","Mata Pelajaran","mata-pelajaran"),t("tingkat","Tingkat",false),options("tipe","Tipe",["PG","Isian","Uraian","Praktik","Lisan"]),
  m("pertanyaan","Pertanyaan"),m("pilihan","Pilihan Jawaban (satu opsi per baris)"),m("kunci_jawaban","Kunci Jawaban"),n("bobot","Bobot")]},
 naskah:{title:"Naskah Ujian",description:"Buat naskah per jadwal; pilih dan urutkan soal dari bank soal, lalu finalisasi sebelum pencetakan.",filter:true,fields:[
  ref("jadwal_id","Jadwal","jadwal"),t("judul","Judul Naskah"),m("petunjuk","Petunjuk Pengerjaan"),n("waktu_menit","Waktu (menit)") ]},
 komponen:{title:"Komponen Penilaian",description:"Atur komponen nilai per periode. Jumlah bobot komponen aktif harus 100% sebelum rapor dapat disahkan.",filter:true,fields:[
  per,t("nama","Nama Komponen"),n("bobot","Bobot (%)"),options("jenis","Jenis",["Ujian","Harian","Praktik","Sikap","Lainnya"])]},
 nilai:{title:"Input Nilai",description:"Nilai 0–100 tersimpan menurut peserta, mata pelajaran dan komponen; perubahan tercatat dan rapor sah tidak dapat diubah langsung.",filter:true,fields:[
  per,ref("peserta_id","Peserta","peserta"),ref("mata_pelajaran_id","Mata Pelajaran","mata-pelajaran"),
  ref("komponen_id","Komponen","komponen"),n("nilai","Nilai"),m("catatan","Catatan")]},
 catatan:{title:"Catatan & Keputusan Rapor",description:"Masukkan sikap, prestasi, saran, dan keputusan kenaikan/kelulusan sebelum pengesahan.",filter:true,fields:[
  per,ref("peserta_id","Peserta","peserta"),m("sikap","Sikap"),m("prestasi","Prestasi"),m("saran","Saran"),
  options("keputusan","Keputusan",["Belum Ditetapkan","Naik Kelas","Tinggal Kelas","Lulus","Belum Lulus"])]}
};
export const EXAM_MENU=[
 {path:"periode",label:"Periode"}, {path:"peserta",label:"Peserta"}, {path:"jadwal",label:"Jadwal"}, {path:"ruang",label:"Ruang"},
 {path:"pengawas",label:"Pengawas"}, {path:"absensi",label:"Absensi"}, {path:"berita-acara",label:"Berita Acara"},
 {path:"soal",label:"Bank Soal"},{path:"naskah",label:"Naskah"},{path:"komponen",label:"Komponen"},{path:"nilai",label:"Input Nilai"},
 {path:"catatan",label:"Catatan Rapor"}];
