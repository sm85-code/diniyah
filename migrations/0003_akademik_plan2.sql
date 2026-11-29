-- Plan #2 Diniyah — akademik; additive; no dummy data
CREATE TABLE IF NOT EXISTS mata_pelajaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kode varchar(24) UNIQUE NOT NULL,
 nama varchar(120) NOT NULL,
 jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
 deskripsi text NOT NULL DEFAULT '',
 urutan integer NOT NULL DEFAULT 0 CHECK (urutan BETWEEN 0 AND 9999),
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 UNIQUE (nama,jenjang_id)
);
CREATE INDEX IF NOT EXISTS mapel_jenjang_idx ON mata_pelajaran(jenjang_id,urutan,nama);

CREATE TABLE IF NOT EXISTS kurikulum (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nama varchar(120) NOT NULL,
 jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 keterangan text NOT NULL DEFAULT '',
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 UNIQUE(nama,jenjang_id,tahun_ajaran_id)
);
CREATE INDEX IF NOT EXISTS kurikulum_tahun_idx ON kurikulum(tahun_ajaran_id,jenjang_id);

CREATE TABLE IF NOT EXISTS kurikulum_mapel (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kurikulum_id uuid NOT NULL REFERENCES kurikulum(id) ON DELETE CASCADE,
 mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
 kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
 jam_per_minggu integer NOT NULL DEFAULT 1 CHECK (jam_per_minggu BETWEEN 1 AND 40),
 urutan integer NOT NULL DEFAULT 0 CHECK (urutan BETWEEN 0 AND 9999),
 UNIQUE (kurikulum_id,mata_pelajaran_id,kelas_id)
);

CREATE TABLE IF NOT EXISTS jadwal_pelajaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
 mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
 hari integer NOT NULL CHECK(hari BETWEEN 1 AND 7),
 mulai time NOT NULL,
 selesai time NOT NULL,
 ruang varchar(80) NOT NULL DEFAULT '',
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK(mulai < selesai)
);
CREATE INDEX IF NOT EXISTS jadwal_pelajaran_periode ON jadwal_pelajaran(semester_id,hari,mulai);
CREATE INDEX IF NOT EXISTS jadwal_pelajaran_asatidz ON jadwal_pelajaran(asatidz_id,semester_id,hari,mulai);
-- Prevent simultaneous active lessons for one teacher or one class (validated in API as well).
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE jadwal_pelajaran
 ADD CONSTRAINT jadwal_kelas_no_overlap EXCLUDE USING gist (
   kelas_id WITH =, semester_id WITH =, hari WITH =,
   tsrange('2000-01-01'::timestamp + mulai,'2000-01-01'::timestamp + selesai,'[)') WITH &&
 ) WHERE (aktif);
ALTER TABLE jadwal_pelajaran
 ADD CONSTRAINT jadwal_guru_no_overlap EXCLUDE USING gist (
   asatidz_id WITH =, semester_id WITH =, hari WITH =,
   tsrange('2000-01-01'::timestamp + mulai,'2000-01-01'::timestamp + selesai,'[)') WITH &&
 ) WHERE (aktif);

CREATE TABLE IF NOT EXISTS kalender_akademik (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
 semester_id uuid REFERENCES semester(id) ON DELETE RESTRICT,
 jenjang_id text REFERENCES jenjang(id) ON DELETE RESTRICT,
 judul varchar(160) NOT NULL,
 kategori varchar(30) NOT NULL DEFAULT 'Kegiatan'
   CHECK(kategori IN ('Kegiatan','Ujian','Libur','Rapat','Penerimaan','Lainnya')),
 mulai date NOT NULL,
 selesai date NOT NULL,
 keterangan text NOT NULL DEFAULT '',
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK(mulai <= selesai)
);
CREATE INDEX IF NOT EXISTS kalender_tanggal_idx ON kalender_akademik(mulai,selesai);
