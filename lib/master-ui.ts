export type FieldKind="text"|"date"|"bool"|"integer"|"choice"|"select";
export type UIField={name:string;label:string;kind:FieldKind;required?:boolean;options?:{value:string;label:string}[]};
export type MasterConfig={title:string;subtitle:string;fields:UIField[];canAdd?:boolean;excel?:boolean};
const text=(name:string,label:string,required=false):UIField=>({name,label,kind:"text",required});
const select=(name:string,label:string,options?:{value:string;label:string}[]):UIField=>({name,label,kind:"select",required:true,options});
const yes=(name="aktif",label="Aktif"):UIField=>({name,label,kind:"bool"});
export const MASTER_CONFIG:Record<string,MasterConfig>={
 santri:{title:"Data Santri",subtitle:"Satu identitas santri untuk riwayat Ula dan Wustho; tidak digandakan saat naik jenjang.",excel:true,fields:[
  text("nis","NIS"),text("nama","Nama santri",true),select("jenis_kelamin","Jenis kelamin",[{value:"L",label:"Laki-laki"},{value:"P",label:"Perempuan"}]),
  text("tempat_lahir","Tempat lahir"),{name:"tanggal_lahir",label:"Tanggal lahir",kind:"date"},
  text("alamat","Alamat"),yes()]},
 wali:{title:"Data Wali Santri",subtitle:"Data kontak wali disimpan satu kali dan dapat dihubungkan ke beberapa santri.",excel:true,fields:[
  text("nama","Nama wali",true),text("telepon","Nomor HP"),text("alamat","Alamat"),text("pekerjaan","Pekerjaan"),yes()]},
 asatidz:{title:"Data Asatidz",subtitle:"Daftar tenaga pendidik aktif dan riwayat identitasnya.",excel:true,fields:[
  text("nama","Nama asatidz",true),text("nomor_induk","Nomor induk"),text("telepon","Nomor HP"),text("alamat","Alamat"),yes()]},
 kelas:{title:"Kelas & Rombel",subtitle:"Kelas dikelola per jenjang tanpa mengunci jumlah atau pola kelas.",fields:[
  select("jenjang_id","Jenjang",[{value:"ula",label:"Ula"},{value:"wustho",label:"Wustho"}]),
  text("nama","Nama kelas",true),{name:"urutan",label:"Urutan",kind:"integer"},yes()]},
 riwayat:{title:"Riwayat Pendidikan",subtitle:"Penempatan santri pada kelas dan tahun ajaran; riwayat pindah atau lulus tetap tersimpan.",fields:[
  select("santri_id","Santri"),select("kelas_id","Kelas"),select("tahun_ajaran_id","Tahun ajaran"),
  {name:"tanggal_masuk",label:"Tanggal masuk",kind:"date"},{name:"tanggal_keluar",label:"Tanggal keluar",kind:"date"},
  select("status","Status",["Aktif","Naik Kelas","Lulus","Pindah","Nonaktif"].map(x=>({value:x,label:x}))),
  text("catatan","Catatan")]},
 "tahun-ajaran":{title:"Tahun Ajaran",subtitle:"Aktifkan satu tahun ajaran; periode lain tetap tercatat.",fields:[
  text("nama","Tahun ajaran",true),{name:"mulai",label:"Tanggal mulai",kind:"date"},{name:"selesai",label:"Tanggal selesai",kind:"date"},yes("aktif","Tahun berjalan")]},
 semester:{title:"Semester",subtitle:"Semester 1 dan 2 mengikuti tahun ajaran yang dipilih.",fields:[
  select("tahun_ajaran_id","Tahun ajaran"),select("nomor","Semester",[{value:"1",label:"Semester 1"},{value:"2",label:"Semester 2"}]),
  {name:"mulai",label:"Tanggal mulai",kind:"date"},{name:"selesai",label:"Tanggal selesai",kind:"date"},yes("aktif","Semester berjalan")]},
 jenjang:{title:"Pengaturan Jenjang",subtitle:"Dua jenjang utama: Ula dan Wustho. Keduanya berbagi data master santri.",canAdd:false,fields:[
  text("nama","Nama jenjang",true),{name:"urutan",label:"Urutan",kind:"integer"},yes()]}
};
export type MasterKey=keyof typeof MASTER_CONFIG;
