-- Master 02: additive guardian profile, existing relationships retained.
ALTER TABLE wali_santri
 ADD COLUMN IF NOT EXISTS nik text,
 ADD COLUMN IF NOT EXISTS tempat_lahir text,
 ADD COLUMN IF NOT EXISTS pendidikan_terakhir text,
 ADD COLUMN IF NOT EXISTS penghasilan text,
 ADD COLUMN IF NOT EXISTS rt text,
 ADD COLUMN IF NOT EXISTS rw text,
 ADD COLUMN IF NOT EXISTS dusun text,
 ADD COLUMN IF NOT EXISTS desa_kelurahan text,
 ADD COLUMN IF NOT EXISTS kecamatan text,
 ADD COLUMN IF NOT EXISTS kabupaten_kota text,
 ADD COLUMN IF NOT EXISTS provinsi text,
 ADD COLUMN IF NOT EXISTS kode_pos text,
 ADD COLUMN IF NOT EXISTS tanggal_lahir date;
ALTER TABLE wali_santri ADD CONSTRAINT wali_nik_format CHECK (nik IS NULL OR nik ~ '^[0-9]{16}$');
CREATE UNIQUE INDEX IF NOT EXISTS wali_nik_unique ON wali_santri(nik) WHERE nik IS NOT NULL;
