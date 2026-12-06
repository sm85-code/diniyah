/** Translate PostgreSQL errors into clear Indonesian API errors instead of a bare 500. */
type PgError={code?:string;constraint?:string;table?:string;column?:string};
const UNIQUE:Record<string,string>={
 administrasi_arsip_kode_key:"Kode arsip sudah dipakai.",
 administrasi_pendaftaran_nomor_key:"Nomor pendaftaran sudah dipakai.",
 administrasi_pendaftaran_santri_id_key:"Santri ini sudah memiliki data pendaftaran.",
 administrasi_surat_nomor_key:"Nomor surat sudah dipakai.",
 asatidz_akun_asatidz_id_key:"Data asatidz ini sudah terhubung ke akun lain.",
 wali_akun_wali_id_key:"Data wali ini sudah terhubung ke akun lain.",
 asatidz_penugasan_asatidz_id_kelas_id_semester_id_key:"Asatidz ini sudah ditugaskan di kelas dan semester tersebut.",
 satu_wali_kelas_aktif:"Kelas ini sudah memiliki wali kelas aktif pada semester tersebut.",
 jurnal_pembelajaran_jadwal_id_tanggal_key:"Jurnal untuk jadwal ini pada tanggal tersebut sudah ada. Buka jurnal yang ada untuk mengubahnya.",
 presensi_harian_santri_id_kelas_id_semester_id_tanggal_key:"Presensi santri ini pada tanggal tersebut sudah tercatat.",
 keuangan_akun_kode_key:"Kode akun sudah dipakai.",
 keuangan_anggaran_tahun_ajaran_id_akun_id_key:"Anggaran untuk akun ini pada tahun ajaran tersebut sudah ada.",
 keuangan_bisyarah_asatidz_id_bulan_key:"Bisyarah asatidz ini untuk bulan tersebut sudah ada.",
 keuangan_bisyarah_transaksi_id_key:"Transaksi ini sudah dipakai untuk pembayaran bisyarah.",
 keuangan_kegiatan_kalender_id_key:"Kegiatan kalender ini sudah memiliki anggaran.",
 keuangan_pembayaran_transaksi_id_key:"Transaksi ini sudah dipakai untuk pembayaran tagihan.",
 keuangan_transaksi_nomor_key:"Nomor transaksi sudah dipakai.",
 penilaian_komponen_periode_id_nama_key:"Nama komponen nilai sudah dipakai pada periode ini.",
 penilaian_nilai_peserta_id_mata_pelajaran_id_komponen_id_key:"Nilai santri ini untuk mapel dan komponen tersebut sudah ada. Ubah nilai yang sudah ada.",
 rapor_catatan_periode_id_peserta_id_key:"Catatan rapor santri ini untuk periode tersebut sudah ada. Ubah catatan yang sudah ada.",
 ujian_absensi_jadwal_id_peserta_id_key:"Absensi peserta ini untuk jadwal tersebut sudah dicatat.",
 ujian_berita_acara_jadwal_id_ruang_id_key:"Berita acara untuk jadwal dan ruang ini sudah ada.",
 berita_acara_satu_tanpa_ruang:"Berita acara untuk jadwal ini sudah ada.",
 ujian_jadwal_periode_id_kelas_id_mata_pelajaran_id_key:"Jadwal ujian untuk kelas dan mapel ini sudah ada pada periode tersebut.",
 ujian_naskah_jadwal_id_key:"Naskah untuk jadwal ujian ini sudah ada.",
 ujian_naskah_soal_naskah_id_nomor_key:"Nomor soal sudah dipakai dalam naskah ini.",
 ujian_pengawas_jadwal_id_asatidz_id_key:"Asatidz ini sudah menjadi pengawas pada jadwal tersebut.",
 ujian_peserta_periode_id_nomor_key:"Nomor peserta sudah dipakai pada periode ini.",
 ujian_peserta_periode_id_santri_id_key:"Santri ini sudah terdaftar sebagai peserta periode ini.",
 ujian_ruang_periode_id_nama_key:"Nama ruang sudah dipakai pada periode ini.",
 rapor_konfigurasi_periode_id_key:"Konfigurasi rapor periode ini sudah ada.",
 satu_rapor_aktif:"Rapor santri ini sudah disahkan.",
};
const EXCLUDE:Record<string,string>={
 jadwal_guru_no_overlap:"Asatidz sudah mengajar di jam tersebut pada hari yang sama.",
 jadwal_kelas_no_overlap:"Kelas sudah memiliki pelajaran lain di jam tersebut.",
 ujian_jadwal_kelas_bentrok:"Jadwal ujian bentrok dengan jadwal lain di kelas yang sama.",
};
export type DbErrorReply={status:number;error:string};
/** Returns null when the error is not a recognised database error (caller logs and answers 500). */
export function dbErrorReply(e:unknown,fallbackDuplicate="Data yang sama sudah ada."):DbErrorReply|null{
 if(!e||typeof e!=="object")return null;
 const {code,constraint}=e as PgError;
 if(!code)return null;
 if(code==="23505")return {status:409,error:(constraint&&UNIQUE[constraint])||fallbackDuplicate};
 if(code==="23P01")return {status:409,error:(constraint&&EXCLUDE[constraint])||"Jadwal bentrok dengan jadwal lain."};
 if(code==="23503")return {status:409,error:"Data masih dipakai oleh data lain, atau data rujukan tidak ditemukan."};
 if(code==="23502")return {status:400,error:"Ada isian wajib yang masih kosong."};
 if(code==="23514")return {status:400,error:"Isian tidak memenuhi aturan data."};
 if(code==="22007"||code==="22008")return {status:400,error:"Format tanggal atau jam tidak valid."};
 if(code==="22P02")return {status:400,error:"Format isian tidak valid."};
 if(code==="22001")return {status:400,error:"Isian terlalu panjang."};
 if(code==="22003")return {status:400,error:"Angka di luar batas yang diizinkan."};
 if(code==="40001"||code==="40P01")return {status:409,error:"Data sedang diubah pengguna lain. Coba lagi."};
 return null;
}
