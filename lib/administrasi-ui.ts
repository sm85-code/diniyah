export type AdminField={name:string;label:string;type:"text"|"memo"|"date"|"select";lookup?:"tahun"|"kelas"|"wali"|"surat";options?:string[];required?:boolean};
export type AdminSchema={title:string;fields:AdminField[];description:string};
const f=(name:string,label:string,type:AdminField["type"]="text",required=true,lookup?:AdminField["lookup"],options?:string[]):AdminField=>({name,label,type,required,lookup,options});
export const ADMIN_SCHEMA:Record<string,AdminSchema>={
 pendaftaran:{title:"Pendaftaran Santri (PPDB)",description:"Verifikasi dan terima santri baru secara resmi. Data calon tidak otomatis menjadi santri.",fields:[
 f("nomor","Nomor Pendaftaran","text",false),f("nama","Nama Calon Santri"),f("jenis_kelamin","Jenis Kelamin","select",true,undefined,["L","P"]),
 f("tempat_lahir","Tempat Lahir","text",false),f("tanggal_lahir","Tanggal Lahir","date",false),
 f("nama_wali","Nama Wali"),f("telepon_wali","Telepon Wali","text",false),f("alamat","Alamat","memo",false),
 f("jenjang_id","Jenjang","select",true,undefined,["ula","wustho"]),
 f("tahun_ajaran_id","Tahun Ajaran","select",true,"tahun"),f("catatan","Catatan","memo",false)]},
 surat:{title:"Surat Madrasah",description:"Surat resmi draf/terbit; surat terbit tidak bisa diubah tanpa nomor baru.",fields:[
 f("nomor","Nomor Surat"),f("jenis","Jenis Surat","select",true,undefined,["Keterangan Aktif","Keterangan Lulus","Undangan","Tugas","Lainnya"]),
 f("tanggal","Tanggal","date"),f("perihal","Perihal"),f("tujuan","Tujuan"),f("isi","Isi Surat","memo")]},
 arsip:{title:"Arsip Administrasi",description:"Register dokumen dan surat yang sudah diproses (metadata arsip).",fields:[
 f("kode","Kode Arsip"),f("judul","Judul Arsip"),f("kategori","Kategori"),f("tanggal","Tanggal","date"),
 f("keterangan","Keterangan","memo",false),f("surat_id","Surat Terkait","select",false,"surat")]}
};
export const ADMIN_LINKS=[
 {label:"Dashboard Administrasi",href:"/administrasi"},
 {label:"PPDB / Pendaftaran",href:"/administrasi/pendaftaran"},
 {label:"Surat Madrasah",href:"/administrasi/surat"},
 {label:"Arsip Administrasi",href:"/administrasi/arsip"}
];
