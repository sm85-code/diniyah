-- Master 6: metadata addition, preserve all existing kelas IDs and links.
ALTER TABLE kelas ADD COLUMN IF NOT EXISTS kode varchar(30);
ALTER TABLE kelas ADD COLUMN IF NOT EXISTS tingkat integer;
ALTER TABLE kelas ADD COLUMN IF NOT EXISTS kapasitas integer;
ALTER TABLE kelas ADD COLUMN IF NOT EXISTS wali_kelas_id uuid REFERENCES asatidz(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS kelas_jenjang_kode_unique ON kelas(jenjang_id,kode) WHERE kode IS NOT NULL;
ALTER TABLE kelas ADD CONSTRAINT kelas_tingkat_positive CHECK (tingkat IS NULL OR tingkat BETWEEN 1 AND 100);
ALTER TABLE kelas ADD CONSTRAINT kelas_kapasitas_positive CHECK (kapasitas IS NULL OR kapasitas BETWEEN 1 AND 10000);
