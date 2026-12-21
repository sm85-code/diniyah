export type FieldKind="text"|"date"|"time"|"bool"|"integer"|"choice"|"select";
export type UIField={name:string;label:string;kind:FieldKind;required?:boolean;options?:{value:string;label:string}[]};
export type MasterConfig={title:string;subtitle:string;fields:UIField[];canAdd?:boolean;excel?:boolean};
const text=(name:string,label:string,required=false):UIField=>({name,label,kind:"text",required});
const select=(name:string,label:string,options?:{value:string;label:string}[]):UIField=>({name,label,kind:"select",required:true,options});
const optionalSelect=(name:string,label:string,options?:{value:string;label:string}[]):UIField=>({name,label,kind:"select",required:false,options});
const yes=(name="aktif",label="Aktif"):UIField=>({name,label,kind:"bool"});
const jenjang=[{value:"ula",label:"Ula"},{value:"wustho",label:"Wustho"}];
export const MASTER_CONFIG:Record<string,MasterConfig>={
 santri:{title:"Data Santri",subtitle:"Satu identitas santri untuk riwayat Ula dan Wustho; tidak digandakan saat naik jenjang.",excel:true,fields:[
  text("nis","NIS",true),text("nama","Nama santri",true),select("jenis_kelamin","Jenis kelamin",[{value:"L",label:"Laki-laki"},{value:"P",label:"Perempuan"},{value:"Belum Terverifikasi",label:"Belum Terverifikasi"}]),
  text("tempat_lahir","Tempat lahir"),{name:"tanggal_lahir",label:"Tanggal lahir",kind:"date"},
  text("alamat","Alamat"),yes(),
  text("nisn","NISN"),text("nik","NIK"),text("nomor_kk","Nomor KK"),text("agama","Agama"),
  {name:"anak_ke",label:"Anak ke",kind:"integer"},{name:"jumlah_saudara",label:"Jumlah saudara",kind:"integer"},
  text("rt","RT"),text("rw","RW"),text("dusun","Dusun"),text("desa_kelurahan","Desa / kelurahan"),
  text("kecamatan","Kecamatan"),text("kabupaten_kota","Kabupaten / kota"),text("provinsi","Provinsi"),text("kode_pos","Kode pos"),
  optionalSelect("jenis_tempat_tinggal","Jenis tempat tinggal",["Orang Tua","Wali","Pesantren","Lainnya"].map(x=>({value:x,label:x}))),
  optionalSelect("status_mukim","Status mukim",["Mukim","Nonmukim"].map(x=>({value:x,label:x}))),
  text("telepon","Nomor HP"),text("email","Email"),text("kebutuhan_khusus","Kebutuhan khusus"),
  text("keterangan_kebutuhan_khusus","Keterangan kebutuhan khusus")]},
 wali:{title:"Data Orang Tua/Wali",subtitle:"Data kontak wali disimpan satu kali dan dapat dihubungkan ke beberapa santri.",excel:true,fields:[
  text("nama","Nama orang tua/wali",true),text("telepon","Nomor HP"),text("alamat","Alamat"),text("pekerjaan","Pekerjaan"),yes(),text("nik","NIK"),text("tempat_lahir","Tempat lahir"),text("pendidikan_terakhir","Pendidikan terakhir"),text("penghasilan","Penghasilan"),text("rt","RT"),text("rw","RW"),text("dusun","Dusun"),text("desa_kelurahan","Desa / kelurahan"),text("kecamatan","Kecamatan"),text("kabupaten_kota","Kabupaten / kota"),text("provinsi","Provinsi"),text("kode_pos","Kode pos"),{name:"tanggal_lahir",label:"Tanggal lahir",kind:"date"}]},
 asatidz:{title:"Data Asatidz",subtitle:"Daftar tenaga pendidik aktif dan riwayat identitasnya.",excel:true,fields:[
  text("nama","Nama asatidz",true),text("nomor_induk","Nomor induk"),text("telepon","Nomor HP"),text("alamat","Alamat"),yes(),
  text("nik","NIK"),optionalSelect("jenis_kelamin","Jenis kelamin",[{value:"L",label:"Laki-laki"},{value:"P",label:"Perempuan"}]),
  text("tempat_lahir","Tempat lahir"),{name:"tanggal_lahir",label:"Tanggal lahir",kind:"date"},text("agama","Agama"),
  optionalSelect("status_perkawinan","Status perkawinan",["Belum Kawin","Kawin","Cerai Hidup","Cerai Mati"].map(x=>({value:x,label:x}))),
  text("email","Email"),text("rt","RT"),text("rw","RW"),text("dusun","Dusun"),text("desa_kelurahan","Desa / kelurahan"),
  text("kecamatan","Kecamatan"),text("kabupaten_kota","Kabupaten / kota"),text("provinsi","Provinsi"),text("kode_pos","Kode pos"),
  text("status_kepegawaian","Status kepegawaian"),{name:"tmt",label:"TMT mengabdi",kind:"date"},text("nomor_sk","Nomor SK pengangkatan")]},
 kelas:{title:"Master Kelas",subtitle:"Satu kelas satu rombongan belajar; data kelas berelasi dengan santri, kurikulum, jadwal, dan wali kelas.",fields:[
  select("jenjang_id","Jenjang",jenjang),text("nama","Nama kelas",true),text("kode","Kode kelas"),
  {name:"tingkat",label:"Tingkat",kind:"integer"},{name:"urutan",label:"Urutan",kind:"integer"},
  {name:"kapasitas",label:"Kapasitas (opsional)",kind:"integer"},optionalSelect("wali_kelas_id","Wali kelas (opsional)"),yes()]},
 riwayat:{title:"Riwayat Pendidikan",subtitle:"Penempatan santri pada kelas dan tahun ajaran; riwayat pindah atau lulus tetap tersimpan.",fields:[
  select("santri_id","Santri"),select("kelas_id","Kelas"),select("tahun_ajaran_id","Tahun ajaran"),
  {name:"tanggal_masuk",label:"Tanggal masuk",kind:"date"},{name:"tanggal_keluar",label:"Tanggal keluar",kind:"date"},
  select("status","Status",["Aktif","Naik Kelas","Lulus","Pindah","Nonaktif"].map(x=>({value:x,label:x}))),
  text("catatan","Catatan"),optionalSelect("jenis_pendaftaran","Jenis pendaftaran",["Baru","Pindahan"].map(x=>({value:x,label:x}))),
  text("sekolah_formal","Sekolah formal"),text("npsn_sekolah_formal","NPSN sekolah formal"),text("kelas_sekolah_formal","Kelas sekolah formal"),
  text("asal_madrasah","Asal madrasah"),text("madrasah_tujuan","Tujuan mutasi"),text("alasan_mutasi","Alasan mutasi"),
  {name:"tanggal_lulus",label:"Tanggal lulus",kind:"date"},text("nomor_syahadah","Nomor syahadah")]},
 "tahun-ajaran":{title:"Tahun Ajaran",subtitle:"Periode, status aktif, jumlah penerimaan, kenaikan kelas, kelulusan, dan histori tersimpan.",fields:[
  text("nama","Tahun ajaran",true),{name:"mulai",label:"Tanggal mulai",kind:"date"},{name:"selesai",label:"Tanggal selesai",kind:"date"},yes("aktif","Tahun berjalan")]},
 semester:{title:"Semester",subtitle:"Semester 1 dan 2 terhubung ke tahun ajaran dan memiliki riwayat perubahan.",fields:[
  select("tahun_ajaran_id","Tahun ajaran"),select("nomor","Semester",[{value:"1",label:"Semester 1"},{value:"2",label:"Semester 2"}]),
  {name:"mulai",label:"Tanggal mulai",kind:"date"},{name:"selesai",label:"Tanggal selesai",kind:"date"},yes("aktif","Semester berjalan")]},
 "jabatan-organisasi":{title:"Master Jabatan Organisasi",subtitle:"Katalog jabatan terpisah dari akun serta hak akses. Penugasan orang dan SK dikelola di Profil Madrasah.",fields:[
   text("nama","Nama jabatan",true),select("jenis_tugas","Jenis tugas",[{value:"Pokok",label:"Pokok"},{value:"Tambahan",label:"Tambahan"}]),text("uraian","Uraian tugas"),yes()]},
 jenjang:{title:"Pengaturan Jenjang",subtitle:"Data jenjang Ula dan Wustho beserta kepala, kelas, mata pelajaran, kurikulum, dan status aktif.",canAdd:false,fields:[
  text("nama","Nama jenjang",true),{name:"urutan",label:"Urutan",kind:"integer"},yes()]},
 "mata-pelajaran":{title:"Mata Pelajaran",subtitle:"Daftar pelajaran disusun terpisah per jenjang Ula dan Wustho, tanpa contoh mapel fiktif.",fields:[
   text("kode","Kode mapel",true),text("nama","Nama mata pelajaran",true),select("jenjang_id","Jenjang",jenjang),
   text("kelompok","Kelompok"),text("deskripsi","Deskripsi"),{name:"urutan",label:"Urutan",kind:"integer"},yes()]},
 kurikulum:{title:"Kurikulum",subtitle:"Kurikulum per jenjang dan tahun ajaran, dengan rincian JP, capaian pembelajaran dan histori revisi.",fields:[
   text("nama","Nama kurikulum",true),select("jenjang_id","Jenjang",jenjang),
   select("tahun_ajaran_id","Tahun ajaran"),text("keterangan","Keterangan"),yes()]},
 "alokasi-mapel":{title:"Alokasi Mata Pelajaran",subtitle:"Hubungkan kurikulum, kelas, dan pelajaran. Satuan jam per minggu dapat disesuaikan.",fields:[
   select("kurikulum_id","Kurikulum"),select("mata_pelajaran_id","Mata pelajaran"),
   select("kelas_id","Kelas"),{name:"jam_per_minggu",label:"Jam per minggu",kind:"integer"},
   {name:"urutan",label:"Urutan",kind:"integer"},text("capaian_pembelajaran","Capaian pembelajaran (opsional)") ]},
 jadwal:{title:"Jadwal Pelajaran",subtitle:"Atur hari, jam, kelas, mapel dan asatidz. Sistem menolak jadwal guru/kelas yang berbenturan.",fields:[
   select("kelas_id","Kelas"),select("mata_pelajaran_id","Mata pelajaran"),
   select("asatidz_id","Asatidz"),select("semester_id","Semester"),
   select("hari","Hari",["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"].map((x,i)=>({value:String(i+1),label:x}))),
   {name:"mulai",label:"Jam mulai",kind:"time",required:true},{name:"selesai",label:"Jam selesai",kind:"time",required:true},
   text("ruang","Ruang / tempat"),yes()]},
 kalender:{title:"Kalender Akademik",subtitle:"Catat agenda ujian, libur, kegiatan, penerimaan dan rapat per jenjang atau untuk semua jenjang.",fields:[
   select("tahun_ajaran_id","Tahun ajaran"),optionalSelect("semester_id","Semester"),
   optionalSelect("jenjang_id","Jenjang (kosong = semua)",jenjang),
   text("judul","Judul kegiatan",true),
   select("kategori","Kategori",["Kegiatan","Ujian","Libur","Rapat","Penerimaan","Lainnya"].map(x=>({value:x,label:x}))),
   {name:"mulai",label:"Tanggal mulai",kind:"date",required:true},{name:"selesai",label:"Tanggal selesai",kind:"date",required:true},
   text("keterangan","Keterangan")]}
};
export type MasterKey=keyof typeof MASTER_CONFIG;

/** Optional whole-number fields that must stay empty (not 0) when the form leaves them blank. */
export function blankIntegerIsNull(resource:string,name:string):boolean{
 return resource==="santri"||(resource==="kelas"&&(name==="tingkat"||name==="kapasitas"));
}
/** The value MasterBoard sends for one form field: blank optional fields go out as null. */
export function masterPayloadValue(resource:string,field:UIField,v:string|boolean|undefined):unknown{
 if(field.kind==="bool")return Boolean(v);
 if(field.kind==="integer")return blankIntegerIsNull(resource,field.name)&&(v===""||v===undefined)?null:Number(v||0);
 return v||null;
}
