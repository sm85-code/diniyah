-- Diniyah Plans 3 + 4: exams, assessment, gradebook and report cards.
-- Additive migration; no fabricated students, subjects or results.
CREATE TABLE IF NOT EXISTS ujian_periode (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama varchar(160) NOT NULL,
  tahun_ajaran_id uuid NOT NULL REFERENCES tahun_ajaran(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semester(id) ON DELETE RESTRICT,
  jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
  jenis varchar(40) NOT NULL DEFAULT 'Semester' CHECK(jenis IN ('Semester','Harian','Tengah Semester','Praktik','Lainnya')),
  mulai date NOT NULL,
  selesai date NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'Draf' CHECK(status IN ('Draf','Dijadwalkan','Berlangsung','Selesai','Dikunci')),
  keterangan text NOT NULL DEFAULT '',
  dibuat timestamptz NOT NULL DEFAULT now(),
  CHECK (mulai<=selesai)
);
CREATE INDEX IF NOT EXISTS ujian_periode_lookup ON ujian_periode(tahun_ajaran_id,semester_id,jenjang_id);

CREATE TABLE IF NOT EXISTS ujian_ruang (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  nama varchar(100) NOT NULL,
  kapasitas integer NOT NULL CHECK(kapasitas BETWEEN 1 AND 500),
  lokasi varchar(180) NOT NULL DEFAULT '',
  UNIQUE(periode_id,nama),
  UNIQUE(id,periode_id)
);
CREATE TABLE IF NOT EXISTS ujian_jadwal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  tanggal date NOT NULL,
  mulai time NOT NULL,
  selesai time NOT NULL,
  bentuk varchar(30) NOT NULL DEFAULT 'Tertulis' CHECK(bentuk IN ('Tertulis','Lisan','Praktik','Hafalan','Lainnya')),
  keterangan text NOT NULL DEFAULT '',
  UNIQUE (periode_id,kelas_id,mata_pelajaran_id),
  UNIQUE (id,periode_id),
  CHECK (mulai<selesai)
);
-- Same class cannot sit two overlapping exams, even with different subjects.
ALTER TABLE ujian_jadwal ADD CONSTRAINT ujian_jadwal_kelas_bentrok EXCLUDE USING gist (
  periode_id WITH =,kelas_id WITH =,
  tsrange(tanggal::timestamp+mulai,tanggal::timestamp+selesai,'[)') WITH &&
);
CREATE INDEX IF NOT EXISTS ujian_jadwal_date ON ujian_jadwal(periode_id,tanggal,mulai);

CREATE TABLE IF NOT EXISTS ujian_peserta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  santri_id uuid NOT NULL REFERENCES santri_master(id) ON DELETE RESTRICT,
  kelas_id uuid NOT NULL REFERENCES kelas(id) ON DELETE RESTRICT,
  nomor varchar(40) NOT NULL,
  ruang_id uuid NULL,
  status varchar(25) NOT NULL DEFAULT 'Terdaftar' CHECK(status IN ('Terdaftar','Mengundurkan Diri','Diskualifikasi')),
  dibuat timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (ruang_id,periode_id) REFERENCES ujian_ruang(id,periode_id) ON DELETE RESTRICT,
  UNIQUE(periode_id,santri_id),
  UNIQUE(periode_id,nomor),
  UNIQUE(id,periode_id)
);
CREATE INDEX IF NOT EXISTS ujian_peserta_kelas ON ujian_peserta(periode_id,kelas_id,nomor);

CREATE TABLE IF NOT EXISTS ujian_pengawas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
  asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
  ruang_id uuid NULL REFERENCES ujian_ruang(id) ON DELETE RESTRICT,
  tugas varchar(25) NOT NULL DEFAULT 'Pengawas' CHECK (tugas IN ('Pengawas','Koordinator','Penguji')),
  UNIQUE(jadwal_id,asatidz_id)
);
CREATE TABLE IF NOT EXISTS ujian_absensi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
  peserta_id uuid NOT NULL REFERENCES ujian_peserta(id) ON DELETE RESTRICT,
  status varchar(20) NOT NULL CHECK(status IN ('Hadir','Sakit','Izin','Alpa')),
  catatan varchar(300) NOT NULL DEFAULT '',
  dicatat timestamptz NOT NULL DEFAULT now(),
  UNIQUE(jadwal_id,peserta_id)
);
CREATE TABLE IF NOT EXISTS ujian_berita_acara (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
  ruang_id uuid NULL REFERENCES ujian_ruang(id) ON DELETE RESTRICT,
  jumlah_hadir integer NOT NULL DEFAULT 0 CHECK(jumlah_hadir>=0),
  jumlah_tidak_hadir integer NOT NULL DEFAULT 0 CHECK(jumlah_tidak_hadir>=0),
  catatan text NOT NULL DEFAULT '',
  dibuat_oleh text REFERENCES users(id) ON DELETE SET NULL,
  dibuat timestamptz NOT NULL DEFAULT now(),
  UNIQUE(jadwal_id,ruang_id)
);
CREATE TABLE IF NOT EXISTS bank_soal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  tingkat varchar(60) NOT NULL DEFAULT '',
  tipe varchar(25) NOT NULL CHECK(tipe IN ('PG','Isian','Uraian','Praktik','Lisan')),
  pertanyaan text NOT NULL,
  pilihan jsonb NULL,
  kunci_jawaban text NOT NULL DEFAULT '',
  bobot numeric(8,2) NOT NULL DEFAULT 1 CHECK (bobot>0),
  aktif boolean NOT NULL DEFAULT true,
  dibuat_oleh text REFERENCES users(id) ON DELETE SET NULL,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ujian_naskah (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
  judul varchar(200) NOT NULL,
  petunjuk text NOT NULL DEFAULT '',
  waktu_menit integer CHECK(waktu_menit BETWEEN 1 AND 600),
  status varchar(20) NOT NULL DEFAULT 'Draf' CHECK(status IN ('Draf','Final')),
  dibuat timestamptz NOT NULL DEFAULT now(),
  UNIQUE(jadwal_id)
);
CREATE TABLE IF NOT EXISTS ujian_naskah_soal (
  naskah_id uuid NOT NULL REFERENCES ujian_naskah(id) ON DELETE CASCADE,
  soal_id uuid NOT NULL REFERENCES bank_soal(id) ON DELETE RESTRICT,
  nomor integer NOT NULL CHECK(nomor>0),
  PRIMARY KEY(naskah_id,soal_id),
  UNIQUE(naskah_id,nomor)
);

CREATE TABLE IF NOT EXISTS penilaian_komponen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  nama varchar(100) NOT NULL,
  bobot numeric(7,2) NOT NULL CHECK(bobot>=0 AND bobot<=100),
  jenis varchar(25) NOT NULL DEFAULT 'Ujian' CHECK(jenis IN ('Ujian','Harian','Praktik','Sikap','Lainnya')),
  aktif boolean NOT NULL DEFAULT true,
  UNIQUE(periode_id,nama)
);
CREATE TABLE IF NOT EXISTS penilaian_nilai (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  peserta_id uuid NOT NULL,
  mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  komponen_id uuid NOT NULL REFERENCES penilaian_komponen(id) ON DELETE RESTRICT,
  nilai numeric(5,2) NOT NULL CHECK(nilai BETWEEN 0 AND 100),
  catatan varchar(400) NOT NULL DEFAULT '',
  diinput_oleh text REFERENCES users(id) ON DELETE SET NULL,
  diubah timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (peserta_id,periode_id) REFERENCES ujian_peserta(id,periode_id) ON DELETE RESTRICT,
  UNIQUE(peserta_id,mata_pelajaran_id,komponen_id)
);
CREATE INDEX IF NOT EXISTS nilai_periode_idx ON penilaian_nilai(periode_id,mata_pelajaran_id);

CREATE TABLE IF NOT EXISTS rapor_konfigurasi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL UNIQUE REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  kkm numeric(5,2) NOT NULL DEFAULT 75 CHECK(kkm BETWEEN 0 AND 100),
  minimal_kehadiran numeric(5,2) NOT NULL DEFAULT 0 CHECK(minimal_kehadiran BETWEEN 0 AND 100),
  rumus varchar(30) NOT NULL DEFAULT 'Rata Tertimbang' CHECK (rumus IN ('Rata Tertimbang')),
  catatan text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rapor_catatan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  peserta_id uuid NOT NULL,
  sikap varchar(400) NOT NULL DEFAULT '',
  prestasi varchar(400) NOT NULL DEFAULT '',
  saran varchar(400) NOT NULL DEFAULT '',
  keputusan varchar(35) NOT NULL DEFAULT 'Belum Ditetapkan'
    CHECK(keputusan IN ('Belum Ditetapkan','Naik Kelas','Tinggal Kelas','Lulus','Belum Lulus')),
  diubah timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (peserta_id,periode_id) REFERENCES ujian_peserta(id,periode_id) ON DELETE RESTRICT,
  UNIQUE(periode_id,peserta_id)
);
CREATE TABLE IF NOT EXISTS rapor_pengesahan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  peserta_id uuid NOT NULL,
  versi integer NOT NULL DEFAULT 1 CHECK(versi>=1),
  snapshot jsonb NOT NULL,
  nilai_akhir numeric(6,2),
  status varchar(20) NOT NULL DEFAULT 'Disahkan' CHECK(status IN ('Disahkan','Dibatalkan')),
  disahkan_oleh text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  disahkan_pada timestamptz NOT NULL DEFAULT now(),
  batal_oleh text REFERENCES users(id) ON DELETE SET NULL,
  batal_pada timestamptz,
  alasan_batal text NOT NULL DEFAULT '',
  FOREIGN KEY (peserta_id,periode_id) REFERENCES ujian_peserta(id,periode_id) ON DELETE RESTRICT,
  UNIQUE(periode_id,peserta_id,versi)
);
CREATE UNIQUE INDEX IF NOT EXISTS satu_rapor_aktif ON rapor_pengesahan(periode_id,peserta_id) WHERE status='Disahkan';
CREATE INDEX IF NOT EXISTS rapor_pengesahan_lookup ON rapor_pengesahan(periode_id,status);
