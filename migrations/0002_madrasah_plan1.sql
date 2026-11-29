-- Plan #1: additive school master schema. Legacy tables remain untouched for rollback.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin','kepala_madrasah','operator','bendahara','asatidz','wali','bendahara_khataman','bendahara_non_khataman'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS madrasah_profile (
  id text PRIMARY KEY DEFAULT 'primary' CHECK (id='primary'),
  nama text NOT NULL DEFAULT 'Madrasah Diniyah Bani Husen',
  alamat text NOT NULL DEFAULT 'Pangandaran',
  telepon text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  kepala_madrasah text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO madrasah_profile(id) VALUES ('primary') ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS madrasah_logo (
  id text PRIMARY KEY DEFAULT 'primary' CHECK (id='primary'),
  mime text NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp')),
  data bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS jenjang (
  id text PRIMARY KEY,
  nama text NOT NULL UNIQUE,
  urutan integer NOT NULL DEFAULT 0,
  aktif boolean NOT NULL DEFAULT true
);
INSERT INTO jenjang(id,nama,urutan) VALUES ('ula','Ula',1),('wustho','Wustho',2)
  ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS tahun_ajaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL UNIQUE,
  mulai date,
  selesai date,
  aktif boolean NOT NULL DEFAULT false,
  dibuat timestamptz NOT NULL DEFAULT now(),
  CHECK (mulai IS NULL OR selesai IS NULL OR mulai <= selesai)
);
CREATE UNIQUE INDEX IF NOT EXISTS tahun_ajaran_satu_aktif ON tahun_ajaran(aktif) WHERE aktif=true;
CREATE TABLE IF NOT EXISTS semester (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
  nomor integer NOT NULL CHECK (nomor IN (1,2)),
  mulai date,
  selesai date,
  aktif boolean NOT NULL DEFAULT false,
  UNIQUE (tahun_ajaran_id,nomor),
  CHECK (mulai IS NULL OR selesai IS NULL OR mulai <= selesai)
);
CREATE UNIQUE INDEX IF NOT EXISTS semester_satu_aktif ON semester(aktif) WHERE aktif=true;

CREATE TABLE IF NOT EXISTS kelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
  nama text NOT NULL,
  urutan integer NOT NULL DEFAULT 0,
  aktif boolean NOT NULL DEFAULT true,
  UNIQUE (jenjang_id,nama)
);
CREATE TABLE IF NOT EXISTS wali_santri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  telepon text NOT NULL DEFAULT '',
  alamat text NOT NULL DEFAULT '',
  pekerjaan text NOT NULL DEFAULT '',
  aktif boolean NOT NULL DEFAULT true,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS asatidz (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  nomor_induk text UNIQUE,
  telepon text NOT NULL DEFAULT '',
  alamat text NOT NULL DEFAULT '',
  aktif boolean NOT NULL DEFAULT true,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS santri_master (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nis text UNIQUE,
  nama text NOT NULL,
  jenis_kelamin text NOT NULL CHECK (jenis_kelamin IN ('L','P')),
  tempat_lahir text NOT NULL DEFAULT '',
  tanggal_lahir date,
  alamat text NOT NULL DEFAULT '',
  aktif boolean NOT NULL DEFAULT true,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS santri_master_nama_idx ON santri_master(nama);
CREATE TABLE IF NOT EXISTS santri_wali (
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE CASCADE,
  wali_id uuid NOT NULL REFERENCES wali_santri(id) ON DELETE RESTRICT,
  hubungan text NOT NULL DEFAULT 'Wali',
  utama boolean NOT NULL DEFAULT false,
  PRIMARY KEY (santri_id,wali_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS santri_wali_satu_utama ON santri_wali(santri_id) WHERE utama=true;
CREATE TABLE IF NOT EXISTS riwayat_pendidikan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
  tanggal_masuk date,
  tanggal_keluar date,
  status text NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Naik Kelas','Lulus','Pindah','Nonaktif')),
  catatan text NOT NULL DEFAULT '',
  dibuat timestamptz NOT NULL DEFAULT now(),
  CHECK (tanggal_masuk IS NULL OR tanggal_keluar IS NULL OR tanggal_masuk <= tanggal_keluar)
);
CREATE UNIQUE INDEX IF NOT EXISTS riwayat_pendidikan_satu_aktif ON riwayat_pendidikan(santri_id) WHERE status='Aktif';
CREATE INDEX IF NOT EXISTS riwayat_pendidikan_kelas_idx ON riwayat_pendidikan(kelas_id,tahun_ajaran_id);

CREATE TABLE IF NOT EXISTS aktivitas_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text REFERENCES users(id) ON DELETE SET NULL,
  aksi text NOT NULL,
  entitas text NOT NULL,
  entitas_id text,
  rincian jsonb NOT NULL DEFAULT '{}'::jsonb,
  waktu timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aktivitas_log_waktu_idx ON aktivitas_log(waktu DESC);
