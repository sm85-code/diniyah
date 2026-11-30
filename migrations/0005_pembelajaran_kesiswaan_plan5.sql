-- Diniyah: stabilisasi Plan 1-4 dan pembelajaran/kesiswaan Plan 5.
-- Additive migration. Semua data santri, jurnal, presensi, dan nilai tetap berasal dari input resmi.
CREATE TABLE IF NOT EXISTS asatidz_akun (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  asatidz_id uuid NOT NULL UNIQUE REFERENCES asatidz(id) ON DELETE RESTRICT,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wali_akun (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  wali_id uuid NOT NULL UNIQUE REFERENCES wali_santri(id) ON DELETE RESTRICT,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS asatidz_penugasan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
  wali_kelas boolean NOT NULL DEFAULT false,
  aktif boolean NOT NULL DEFAULT true,
  dibuat timestamptz NOT NULL DEFAULT now(),
  UNIQUE(asatidz_id,kelas_id,semester_id)
);
CREATE INDEX IF NOT EXISTS penugasan_semester_kelas_idx ON asatidz_penugasan(semester_id,kelas_id) WHERE aktif;
CREATE UNIQUE INDEX IF NOT EXISTS satu_wali_kelas_aktif ON asatidz_penugasan(kelas_id,semester_id)
  WHERE wali_kelas AND aktif;

CREATE TABLE IF NOT EXISTS presensi_harian (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
  tanggal date NOT NULL,
  status varchar(12) NOT NULL CHECK(status IN ('Hadir','Sakit','Izin','Alpa')),
  catatan varchar(400) NOT NULL DEFAULT '',
  dicatat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  diubah timestamptz NOT NULL DEFAULT now(),
  UNIQUE(santri_id,kelas_id,semester_id,tanggal)
);
CREATE INDEX IF NOT EXISTS presensi_harian_kelas_tgl_idx ON presensi_harian(kelas_id,semester_id,tanggal);
CREATE INDEX IF NOT EXISTS presensi_harian_santri_idx ON presensi_harian(santri_id,semester_id);

CREATE TABLE IF NOT EXISTS jurnal_pembelajaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jadwal_id uuid NOT NULL REFERENCES jadwal_pelajaran(id) ON DELETE RESTRICT,
  tanggal date NOT NULL,
  topik varchar(240) NOT NULL,
  tujuan text NOT NULL DEFAULT '',
  kegiatan text NOT NULL DEFAULT '',
  metode varchar(160) NOT NULL DEFAULT '',
  materi text NOT NULL DEFAULT '',
  evaluasi text NOT NULL DEFAULT '',
  kendala text NOT NULL DEFAULT '',
  dicatat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  diubah timestamptz NOT NULL DEFAULT now(),
  UNIQUE(jadwal_id,tanggal)
);
CREATE INDEX IF NOT EXISTS jurnal_tanggal_idx ON jurnal_pembelajaran(tanggal,jadwal_id);

CREATE TABLE IF NOT EXISTS capaian_santri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
  tanggal date NOT NULL,
  bidang varchar(30) NOT NULL CHECK(bidang IN ('Hafalan','Bacaan','Adab','Keterampilan','Lainnya')),
  target varchar(300) NOT NULL,
  capaian varchar(600) NOT NULL DEFAULT '',
  perkembangan varchar(30) NOT NULL DEFAULT 'Proses' CHECK(perkembangan IN ('Belum Mulai','Proses','Tercapai','Perlu Bimbingan')),
  catatan text NOT NULL DEFAULT '',
  dicatat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  diubah timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS capaian_santri_idx ON capaian_santri(santri_id,semester_id,tanggal DESC);
CREATE INDEX IF NOT EXISTS capaian_kelas_idx ON capaian_santri(kelas_id,semester_id,tanggal DESC);

CREATE TABLE IF NOT EXISTS catatan_kesiswaan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
  tanggal date NOT NULL,
  kategori varchar(25) NOT NULL CHECK(kategori IN ('Pembinaan','Prestasi','Pelanggaran')),
  uraian text NOT NULL,
  tindak_lanjut text NOT NULL DEFAULT '',
  status varchar(20) NOT NULL DEFAULT 'Proses' CHECK(status IN ('Proses','Selesai','Ditindaklanjuti')),
  dicatat_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  diubah timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kesiswaan_santri_idx ON catatan_kesiswaan(santri_id,semester_id,tanggal DESC);

-- Stabilisasi: satu berita acara tanpa ruang per jadwal; tidak mengubah arsip lama.
CREATE UNIQUE INDEX IF NOT EXISTS berita_acara_satu_tanpa_ruang ON ujian_berita_acara(jadwal_id)
  WHERE ruang_id IS NULL;
