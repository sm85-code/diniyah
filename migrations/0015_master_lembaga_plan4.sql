-- Plan 4: additive institutional master fields. Existing profile and leadership history remain unchanged.
ALTER TABLE madrasah_profile
 ADD COLUMN IF NOT EXISTS nomor_statistik text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS npsn text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS nomor_izin text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS tanggal_izin date,
 ADD COLUMN IF NOT EXISTS instansi_penerbit text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS nomor_sk_pendirian text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS tanggal_pendirian date,
 ADD COLUMN IF NOT EXISTS nama_yayasan text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS nama_pimpinan text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS madrasah_dokumen (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kategori text NOT NULL CHECK (kategori IN ('Izin Operasional','SK Pendirian','Legalitas','Struktur Organisasi','Lainnya')),
 nama_berkas text NOT NULL,
 mime text NOT NULL CHECK (mime IN ('application/pdf','image/jpeg','image/png','image/webp')),
 ukuran integer NOT NULL CHECK (ukuran > 0 AND ukuran <= 3145728),
 data bytea NOT NULL,
 dibuat timestamptz NOT NULL DEFAULT now(),
 diunggah_oleh text REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS madrasah_dokumen_dibuat_idx ON madrasah_dokumen(dibuat DESC);
CREATE TABLE IF NOT EXISTS madrasah_organisasi (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 jenjang_id text REFERENCES jenjang(id) ON DELETE RESTRICT,
 jabatan text NOT NULL CHECK (jabatan IN ('Penanggung Jawab','Pimpinan Lembaga','Kepala Madrasah','Sekretaris','Bendahara','Operator','Asatidz','Staf')),
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 tanggal_mulai date,
 tanggal_selesai date,
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK (tanggal_selesai IS NULL OR tanggal_mulai IS NULL OR tanggal_selesai>=tanggal_mulai)
);
CREATE INDEX IF NOT EXISTS madrasah_organisasi_jenjang_idx ON madrasah_organisasi(jenjang_id,aktif);
