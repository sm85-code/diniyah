ALTER TABLE mata_pelajaran ADD COLUMN IF NOT EXISTS kelompok varchar(120);
CREATE UNIQUE INDEX IF NOT EXISTS mapel_jenjang_kode_lower_unique ON mata_pelajaran(jenjang_id,lower(kode));
