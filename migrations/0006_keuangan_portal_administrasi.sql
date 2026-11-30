-- Additive schema: finances, family portal, admissions and school letters.
CREATE TABLE IF NOT EXISTS keuangan_akun (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kode varchar(24) NOT NULL UNIQUE,
 nama varchar(120) NOT NULL,
 jenis varchar(12) NOT NULL CHECK(jenis IN ('Kas','Bank','Pendapatan','Beban','Kewajiban')),
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS keuangan_anggaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 akun_id uuid NOT NULL REFERENCES keuangan_akun(id) ON DELETE RESTRICT,
 nilai bigint NOT NULL CHECK(nilai>=0 AND nilai<=1000000000000),
 catatan varchar(500) NOT NULL DEFAULT '',
 dibuat timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tahun_ajaran_id,akun_id)
);
CREATE TABLE IF NOT EXISTS keuangan_transaksi (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tanggal date NOT NULL,
 nomor varchar(50) NOT NULL UNIQUE,
 uraian varchar(500) NOT NULL,
 jenis varchar(12) NOT NULL CHECK(jenis IN ('Masuk','Keluar')),
 akun_id uuid NOT NULL REFERENCES keuangan_akun(id) ON DELETE RESTRICT,
 kas_id uuid NOT NULL REFERENCES keuangan_akun(id) ON DELETE RESTRICT,
 tahun_ajaran_id uuid REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 jumlah bigint NOT NULL CHECK(jumlah>0 AND jumlah<=1000000000000),
 referensi varchar(120) NOT NULL DEFAULT '',
 status varchar(10) NOT NULL DEFAULT 'Aktif' CHECK(status IN ('Aktif','Batal')),
 alasan_batal varchar(500),
 dibatalkan_oleh text REFERENCES users(id) ON DELETE RESTRICT,
 dibatalkan_pada timestamptz,
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK(akun_id<>kas_id),
 CHECK((status='Batal')=(dibatalkan_pada IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS transaksi_kas_tanggal ON keuangan_transaksi(kas_id,tanggal);
CREATE INDEX IF NOT EXISTS transaksi_akun_tanggal ON keuangan_transaksi(akun_id,tanggal);
CREATE TABLE IF NOT EXISTS keuangan_tagihan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 nama varchar(160) NOT NULL,
 jatuh_tempo date,
 nominal bigint NOT NULL CHECK(nominal>0 AND nominal<=1000000000000),
 keterangan varchar(500) NOT NULL DEFAULT '',
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tagihan_santri ON keuangan_tagihan(santri_id,tahun_ajaran_id);
CREATE TABLE IF NOT EXISTS keuangan_pembayaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tagihan_id uuid NOT NULL REFERENCES keuangan_tagihan(id) ON DELETE RESTRICT,
 transaksi_id uuid NOT NULL UNIQUE REFERENCES keuangan_transaksi(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS keuangan_bisyarah (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 bulan varchar(7) NOT NULL CHECK(bulan ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
 nominal bigint NOT NULL CHECK(nominal>0 AND nominal<=1000000000000),
 status varchar(12) NOT NULL DEFAULT 'Terutang' CHECK(status IN ('Terutang','Dibayar')),
 transaksi_id uuid UNIQUE REFERENCES keuangan_transaksi(id) ON DELETE RESTRICT,
 catatan varchar(500) NOT NULL DEFAULT '',
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now(),
 UNIQUE(asatidz_id,bulan),
 CHECK((status='Dibayar')=(transaksi_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS administrasi_pendaftaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nomor varchar(40) NOT NULL UNIQUE,
 nama varchar(120) NOT NULL,
 jenis_kelamin varchar(1) NOT NULL CHECK(jenis_kelamin IN ('L','P')),
 tempat_lahir varchar(100) NOT NULL DEFAULT '',
 tanggal_lahir date,
 nama_wali varchar(120) NOT NULL,
 telepon_wali varchar(30) NOT NULL DEFAULT '',
 alamat varchar(500) NOT NULL DEFAULT '',
 jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 status varchar(14) NOT NULL DEFAULT 'Diajukan' CHECK(status IN ('Diajukan','Diverifikasi','Diterima','Ditolak')),
 catatan varchar(1000) NOT NULL DEFAULT '',
 santri_id uuid UNIQUE REFERENCES santri_master(id) ON DELETE RESTRICT,
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now(),
 diubah timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pendaftaran_tahun_status ON administrasi_pendaftaran(tahun_ajaran_id,status);
CREATE TABLE IF NOT EXISTS administrasi_surat (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nomor varchar(60) NOT NULL UNIQUE,
 jenis varchar(40) NOT NULL CHECK(jenis IN ('Keterangan Aktif','Keterangan Lulus','Undangan','Tugas','Lainnya')),
 tanggal date NOT NULL,
 perihal varchar(200) NOT NULL,
 tujuan varchar(240) NOT NULL,
 isi text NOT NULL,
 status varchar(10) NOT NULL DEFAULT 'Draf' CHECK(status IN ('Draf','Terbit')),
 diterbitkan timestamptz,
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK ((status='Terbit')=(diterbitkan IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS administrasi_arsip (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kode varchar(60) NOT NULL UNIQUE,
 judul varchar(240) NOT NULL,
 kategori varchar(80) NOT NULL,
 tanggal date NOT NULL,
 keterangan text NOT NULL DEFAULT '',
 surat_id uuid REFERENCES administrasi_surat(id) ON DELETE RESTRICT,
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now()
);


-- Plan #6: anggaran kegiatan terhubung dengan kalender akademik yang sudah ada.
CREATE TABLE IF NOT EXISTS keuangan_kegiatan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kalender_id uuid NOT NULL UNIQUE REFERENCES kalender_akademik(id) ON DELETE RESTRICT,
 nilai bigint NOT NULL DEFAULT 0 CHECK(nilai>=0 AND nilai<=1000000000000),
 catatan varchar(500) NOT NULL DEFAULT '',
 dibuat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 dibuat timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE keuangan_transaksi ADD COLUMN IF NOT EXISTS kegiatan_id uuid REFERENCES keuangan_kegiatan(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS keuangan_transaksi_kegiatan_idx ON keuangan_transaksi(kegiatan_id) WHERE kegiatan_id IS NOT NULL;
