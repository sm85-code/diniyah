-- Plan 2 Master Asatidz: additive, preserve existing personnel and assignments.
ALTER TABLE asatidz
 ADD COLUMN IF NOT EXISTS nik text,
 ADD COLUMN IF NOT EXISTS jenis_kelamin text,
 ADD COLUMN IF NOT EXISTS tempat_lahir text,
 ADD COLUMN IF NOT EXISTS tanggal_lahir date,
 ADD COLUMN IF NOT EXISTS agama text DEFAULT 'Islam',
 ADD COLUMN IF NOT EXISTS status_perkawinan text,
 ADD COLUMN IF NOT EXISTS email text,
 ADD COLUMN IF NOT EXISTS rt text,
 ADD COLUMN IF NOT EXISTS rw text,
 ADD COLUMN IF NOT EXISTS dusun text,
 ADD COLUMN IF NOT EXISTS desa_kelurahan text,
 ADD COLUMN IF NOT EXISTS kecamatan text,
 ADD COLUMN IF NOT EXISTS kabupaten_kota text,
 ADD COLUMN IF NOT EXISTS provinsi text,
 ADD COLUMN IF NOT EXISTS kode_pos text,
 ADD COLUMN IF NOT EXISTS status_kepegawaian text,
 ADD COLUMN IF NOT EXISTS tmt date,
 ADD COLUMN IF NOT EXISTS nomor_sk text,
 ADD COLUMN IF NOT EXISTS foto_mime text,
 ADD COLUMN IF NOT EXISTS foto_data bytea;
CREATE UNIQUE INDEX IF NOT EXISTS asatidz_nik_unique ON asatidz(nik) WHERE nik IS NOT NULL AND nik<>'';
ALTER TABLE asatidz ADD CONSTRAINT asatidz_nik_format CHECK (nik IS NULL OR nik ~ '^[0-9]{16}$');
ALTER TABLE asatidz ADD CONSTRAINT asatidz_gender_format CHECK (jenis_kelamin IS NULL OR jenis_kelamin IN ('L','P'));
CREATE TABLE IF NOT EXISTS asatidz_pendidikan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 jenis text NOT NULL CHECK(jenis IN ('Formal','Pesantren')),
 jenjang text,
 nama_lembaga text NOT NULL,
 jurusan_bidang text,
 tahun_mulai integer CHECK(tahun_mulai IS NULL OR tahun_mulai BETWEEN 1900 AND 2200),
 tahun_lulus integer CHECK(tahun_lulus IS NULL OR tahun_lulus BETWEEN 1900 AND 2200),
 keterangan text,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK(tahun_mulai IS NULL OR tahun_lulus IS NULL OR tahun_lulus>=tahun_mulai)
);
CREATE INDEX IF NOT EXISTS asatidz_pendidikan_idx ON asatidz_pendidikan(asatidz_id,jenis);
CREATE TABLE IF NOT EXISTS asatidz_tugas_tambahan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 tugas text NOT NULL CHECK(tugas IN ('Bendahara','Operator','Tata Usaha')),
 jenjang_id text REFERENCES jenjang(id),
 tanggal_mulai date,
 tanggal_selesai date,
 nomor_sk text,
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK(tanggal_mulai IS NULL OR tanggal_selesai IS NULL OR tanggal_selesai>=tanggal_mulai)
);
CREATE UNIQUE INDEX IF NOT EXISTS asatidz_tugas_aktif_unique ON asatidz_tugas_tambahan(asatidz_id,tugas,coalesce(jenjang_id,'')) WHERE aktif;
CREATE INDEX IF NOT EXISTS asatidz_tugas_idx ON asatidz_tugas_tambahan(asatidz_id);
CREATE TABLE IF NOT EXISTS asatidz_dokumen (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE CASCADE,
 kategori text NOT NULL CHECK(kategori IN ('KTP','Ijazah','SK','Lainnya')),
 nama_berkas text NOT NULL,
 mime text NOT NULL CHECK(mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
 data bytea NOT NULL,
 ukuran integer NOT NULL CHECK(ukuran BETWEEN 1 AND 3145728),
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS asatidz_dokumen_idx ON asatidz_dokumen(asatidz_id);
