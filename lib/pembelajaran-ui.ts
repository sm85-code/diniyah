export type LearningField={name:string;label:string;type:"text"|"memo"|"date"|"number"|"boolean"|"select";options?:{value:string;label:string}[];lookup?:string;required?:boolean;hideInTable?:boolean};
export type LearningSchema={title:string;fields:LearningField[];description:string;managerOnly?:boolean;adminOnly?:boolean;filter?:boolean};
const t=(name:string,label:string,required=true,hideInTable=false):LearningField=>({name,label,type:"text",required,hideInTable});
const memo=(name:string,label:string,required=false):LearningField=>({name,label,type:"memo",required,hideInTable:true});
const select=(name:string,label:string,list:string[]):LearningField=>({name,label,type:"select",required:true,options:list.map(x=>({label:x,value:x}))});
const ref=(name:string,label:string,lookup:string):LearningField=>({name,label,type:"select",lookup,required:true});
const date=(name="tanggal",label="Tanggal"):LearningField=>({name,label,type:"date",required:true});
export const LEARNING_SCHEMA:Record<string,LearningSchema>={
 jurnal:{title:"Jurnal Mengajar",description:"Jurnal kegiatan pembelajaran berdasarkan jadwal asatidz.",filter:true,fields:[
  ref("jadwal_id","Jadwal Pelajaran","jadwal"),date(),t("topik","Topik / Pokok Bahasan"),memo("tujuan","Tujuan"),memo("kegiatan","Kegiatan"),t("metode","Metode",false),
  memo("materi","Materi"),memo("evaluasi","Evaluasi"),memo("kendala","Catatan / Kendala")]},
 capaian:{title:"Capaian Santri",description:"Perkembangan hafalan, bacaan, adab, dan keterampilan santri.",filter:true,fields:[
  ref("semester_id","Semester","semesters"),ref("kelas_id","Kelas","kelas"),ref("santri_id","Santri","santri"),date(),
  select("bidang","Bidang",["Hafalan","Bacaan","Adab","Keterampilan","Lainnya"]),t("target","Target"),memo("capaian","Hasil / Capaian"),
  select("perkembangan","Perkembangan",["Belum Mulai","Proses","Tercapai","Perlu Bimbingan"]),memo("catatan","Catatan")]},
 catatan:{title:"Pembinaan & Prestasi",description:"Catatan pembinaan, prestasi, dan pelanggaran santri secara tertib.",filter:true,fields:[
  ref("semester_id","Semester","semesters"),ref("kelas_id","Kelas","kelas"),ref("santri_id","Santri","santri"),date(),
  select("kategori","Kategori",["Pembinaan","Prestasi","Pelanggaran"]),memo("uraian","Uraian",true),
  memo("tindak_lanjut","Tindak Lanjut"),select("status","Status",["Proses","Ditindaklanjuti","Selesai"])]},
 penugasan:{title:"Wali Kelas",description:"Catat wali kelas per kelas dan semester. Siapa mengajar mapel apa diatur hanya di Jadwal Pelajaran.",managerOnly:true,filter:true,fields:[
  ref("asatidz_id","Asatidz","asatidz"),ref("kelas_id","Kelas","kelas"),ref("semester_id","Semester","semesters"),
  {name:"wali_kelas",label:"Wali Kelas",type:"boolean"},{name:"aktif",label:"Aktif",type:"boolean"}]}
};
export const LEARNING_LINKS=[
 {label:"Presensi Harian",href:"/pembelajaran/presensi"},
 {label:"Jurnal Mengajar",href:"/pembelajaran/jurnal"},
 {label:"Capaian Santri",href:"/pembelajaran/capaian"},
 {label:"Pembinaan & Prestasi",href:"/pembelajaran/catatan"},
 {label:"Rekap Perkembangan",href:"/pembelajaran/rekap"}
];
