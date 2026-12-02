-- Master Santri Plan 1: additive, nullable metadata. Preserve all historical NIS and enrollment.
ALTER TABLE santri_master
 ADD COLUMN IF NOT EXISTS nisn text,
 ADD COLUMN IF NOT EXISTS nik text,
 ADD COLUMN IF NOT EXISTS nomor_kk text,
 ADD COLUMN IF NOT EXISTS agama text DEFAULT 'Islam',
 ADD COLUMN IF NOT EXISTS anak_ke integer,
 ADD COLUMN IF NOT EXISTS jumlah_saudara integer,
 ADD COLUMN IF NOT EXISTS rt text,
 ADD COLUMN IF NOT EXISTS rw text,
 ADD COLUMN IF NOT EXISTS dusun text,
 ADD COLUMN IF NOT EXISTS desa_kelurahan text,
 ADD COLUMN IF NOT EXISTS kecamatan text,
 ADD COLUMN IF NOT EXISTS kabupaten_kota text,
 ADD COLUMN IF NOT EXISTS provinsi text,
 ADD COLUMN IF NOT EXISTS kode_pos text,
 ADD COLUMN IF NOT EXISTS jenis_tempat_tinggal text,
 ADD COLUMN IF NOT EXISTS status_mukim text,
 ADD COLUMN IF NOT EXISTS telepon text,
 ADD COLUMN IF NOT EXISTS email text,
 ADD COLUMN IF NOT EXISTS kebutuhan_khusus text,
 ADD COLUMN IF NOT EXISTS keterangan_kebutuhan_khusus text,
 ADD COLUMN IF NOT EXISTS foto_mime text,
 ADD COLUMN IF NOT EXISTS foto_data bytea;
CREATE UNIQUE INDEX IF NOT EXISTS santri_master_nik_unique ON santri_master(nik) WHERE nik IS NOT NULL AND nik<>'';
CREATE UNIQUE INDEX IF NOT EXISTS santri_master_nisn_unique ON santri_master(nisn) WHERE nisn IS NOT NULL AND nisn<>'';
ALTER TABLE santri_master ADD CONSTRAINT santri_master_anak_ke_valid CHECK (anak_ke IS NULL OR anak_ke BETWEEN 1 AND 30);
ALTER TABLE santri_master ADD CONSTRAINT santri_master_saudara_valid CHECK (jumlah_saudara IS NULL OR jumlah_saudara BETWEEN 0 AND 30);
ALTER TABLE santri_master ADD CONSTRAINT santri_master_nik_format CHECK (nik IS NULL OR nik ~ '^[0-9]{16}$');
ALTER TABLE santri_master ADD CONSTRAINT santri_master_nisn_format CHECK (nisn IS NULL OR nisn ~ '^[0-9]{10}$');
ALTER TABLE santri_master ADD CONSTRAINT santri_master_kk_format CHECK (nomor_kk IS NULL OR nomor_kk ~ '^[0-9]{16}$');
CREATE TABLE IF NOT EXISTS santri_dokumen (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE CASCADE,
 kategori text NOT NULL CHECK (kategori IN ('Kartu Keluarga','Akta Kelahiran','Ijazah Sebelumnya','Surat Pindah','Syahadah','Lainnya')),
 nama_berkas text NOT NULL,
 mime text NOT NULL CHECK (mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
 data bytea NOT NULL,
 ukuran integer NOT NULL CHECK (ukuran BETWEEN 1 AND 3145728),
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS santri_dokumen_santri_idx ON santri_dokumen(santri_id);
ALTER TABLE riwayat_pendidikan
 ADD COLUMN IF NOT EXISTS jenis_pendaftaran text,
 ADD COLUMN IF NOT EXISTS sekolah_formal text,
 ADD COLUMN IF NOT EXISTS npsn_sekolah_formal text,
 ADD COLUMN IF NOT EXISTS kelas_sekolah_formal text,
 ADD COLUMN IF NOT EXISTS asal_madrasah text,
 ADD COLUMN IF NOT EXISTS madrasah_tujuan text,
 ADD COLUMN IF NOT EXISTS alasan_mutasi text,
 ADD COLUMN IF NOT EXISTS tanggal_lulus date,
 ADD COLUMN IF NOT EXISTS nomor_syahadah text;
