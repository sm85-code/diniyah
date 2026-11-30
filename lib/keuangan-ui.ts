export type MoneyField={name:string;label:string;type:"text"|"number"|"date"|"month"|"select"|"boolean";options?:string[];lookup?:"akun"|"tahun"|"santri"|"asatidz"|"kalender"|"kegiatan";required?:boolean;min?:number};
export type MoneyConfig={title:string;description:string;fields:MoneyField[];readOnlyAfterPost?:boolean};
const f=(name:string,label:string,type:MoneyField["type"],required=true,lookup?:MoneyField["lookup"],options?:string[]):MoneyField=>({name,label,type,required,lookup,options});
export const MONEY_CONFIG:Record<string,MoneyConfig>={
 akun:{title:"Bagan Akun",description:"Kode akun, Kas/Bank, Pendapatan, Beban dan Kewajiban.",fields:[f("kode","Kode","text"),f("nama","Nama akun","text"),f("jenis","Jenis","select",true,undefined,["Kas","Bank","Pendapatan","Beban","Kewajiban"]),f("aktif","Aktif","boolean",false)]},
 anggaran:{title:"Anggaran Madrasah",description:"Rencana pendapatan dan beban per tahun ajaran.",fields:[f("tahun_ajaran_id","Tahun Ajaran","select",true,"tahun"),f("akun_id","Akun","select",true,"akun"),f("nilai","Anggaran (Rp)","number"),f("catatan","Catatan","text",false)]},
 tagihan:{title:"Tagihan & Iuran Santri",description:"Tagihan resmi per santri dan pembayaran sebagian maupun lunas.",fields:[f("santri_id","Nama Santri","select",true,"santri"),f("tahun_ajaran_id","Tahun Ajaran","select",true,"tahun"),f("nama","Nama iuran/tagihan","text"),f("jatuh_tempo","Jatuh Tempo","date",false),f("nominal","Nominal Tagihan (Rp)","number"),f("keterangan","Keterangan","text",false)]},
 transaksi:{title:"Buku Kas & Bank",description:"Penerimaan/pengeluaran; pembatalan beralasan menjaga jejak audit.",readOnlyAfterPost:true,fields:[f("tanggal","Tanggal","date"),f("nomor","Nomor Bukti","text",false),f("uraian","Uraian","text"),f("jenis","Arus","select",true,undefined,["Masuk","Keluar"]),f("akun_id","Kategori","select",true,"akun"),f("kas_id","Kas/Bank","select",true,"akun"),f("tahun_ajaran_id","Tahun Ajaran","select",false,"tahun"),f("kegiatan_id","Kegiatan Madrasah","select",false,"kegiatan"),f("jumlah","Nominal (Rp)","number"),f("referensi","Referensi","text",false)]},
 bisyarah:{title:"Bisyarah Asatidz",description:"Honor asatidz per bulan dengan rekam bukti pembayaran.",fields:[f("asatidz_id","Asatidz","select",true,"asatidz"),f("tahun_ajaran_id","Tahun Ajaran","select",true,"tahun"),f("bulan","Bulan","month"),f("nominal","Bisyarah (Rp)","number"),f("catatan","Catatan","text",false)]},
 kegiatan:{title:"Anggaran Kegiatan",description:"Anggaran kegiatan dari kalender akademik; belanja dilacak lewat Buku Kas.",fields:[f("kalender_id","Kegiatan Kalender","select",true,"kalender"),f("nilai","Anggaran Kegiatan (Rp)","number"),f("catatan","Catatan","text",false)]}
};
export const FINANCE_LINKS=[
 {label:"Ringkasan Keuangan",href:"/keuangan"},
 {label:"Buku Kas & Bank",href:"/keuangan/transaksi"},
 {label:"Tagihan & Iuran",href:"/keuangan/tagihan"},
 {label:"Bisyarah Asatidz",href:"/keuangan/bisyarah"},
 {label:"Anggaran Madrasah",href:"/keuangan/anggaran"},
 {label:"Anggaran Kegiatan",href:"/keuangan/kegiatan"},
 {label:"Bagan Akun",href:"/keuangan/akun"}
];
