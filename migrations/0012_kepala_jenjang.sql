-- Per-jenjang leadership. History is retained when an assignment is replaced.
CREATE TABLE IF NOT EXISTS kepala_jenjang (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 jenjang_id text NOT NULL REFERENCES jenjang(id) ON DELETE RESTRICT,
 asatidz_id uuid NOT NULL REFERENCES asatidz(id) ON DELETE RESTRICT,
 user_id text REFERENCES users(id) ON DELETE SET NULL,
 tanggal_mulai date,
 tanggal_selesai date,
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now(),
 CHECK (tanggal_selesai IS NULL OR tanggal_mulai IS NULL OR tanggal_selesai>=tanggal_mulai)
);
CREATE UNIQUE INDEX IF NOT EXISTS kepala_jenjang_one_active ON kepala_jenjang(jenjang_id) WHERE aktif;
CREATE UNIQUE INDEX IF NOT EXISTS kepala_jenjang_one_account ON kepala_jenjang(user_id) WHERE aktif AND user_id IS NOT NULL;
INSERT INTO kepala_jenjang(jenjang_id,asatidz_id,aktif)
SELECT x.jenjang_id,a.id,true FROM
 (VALUES ('ula','SITI MASKUROTUN'),('wustho','SYAMSUR RIDLO')) AS x(jenjang_id,nama)
 JOIN asatidz a ON a.nama=x.nama AND a.aktif
WHERE NOT EXISTS(SELECT 1 FROM kepala_jenjang k WHERE k.jenjang_id=x.jenjang_id AND k.aktif);
