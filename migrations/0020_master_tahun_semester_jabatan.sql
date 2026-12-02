-- Master 10–12: preserve academic and organisation history without fabricating legacy dates.
CREATE TABLE IF NOT EXISTS master_periode_riwayat (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 entitas text NOT NULL CHECK (entitas IN ('tahun-ajaran','semester')),
 record_id uuid NOT NULL,
 aksi text NOT NULL,
 sebelum jsonb,
 sesudah jsonb,
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS master_periode_riwayat_record_idx ON master_periode_riwayat(entitas,record_id,id DESC);
CREATE OR REPLACE FUNCTION master_periode_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO master_periode_riwayat(entitas,record_id,aksi,sesudah)
  VALUES (TG_ARGV[0],NEW.id,'INSERT',to_jsonb(NEW)); RETURN NEW;
 END IF;
 IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
  INSERT INTO master_periode_riwayat(entitas,record_id,aksi,sebelum,sesudah)
  VALUES (TG_ARGV[0],NEW.id,'UPDATE',to_jsonb(OLD),to_jsonb(NEW));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tahun_ajaran_audit ON tahun_ajaran;
CREATE TRIGGER tahun_ajaran_audit AFTER INSERT OR UPDATE ON tahun_ajaran
 FOR EACH ROW EXECUTE FUNCTION master_periode_audit('tahun-ajaran');
DROP TRIGGER IF EXISTS semester_audit ON semester;
CREATE TRIGGER semester_audit AFTER INSERT OR UPDATE ON semester
 FOR EACH ROW EXECUTE FUNCTION master_periode_audit('semester');
INSERT INTO master_periode_riwayat(entitas,record_id,aksi,sesudah)
 SELECT 'tahun-ajaran',t.id,'BASELINE',to_jsonb(t) FROM tahun_ajaran t
 WHERE NOT EXISTS (SELECT 1 FROM master_periode_riwayat h WHERE h.entitas='tahun-ajaran' AND h.record_id=t.id);
INSERT INTO master_periode_riwayat(entitas,record_id,aksi,sesudah)
 SELECT 'semester',s.id,'BASELINE',to_jsonb(s) FROM semester s
 WHERE NOT EXISTS (SELECT 1 FROM master_periode_riwayat h WHERE h.entitas='semester' AND h.record_id=s.id);

CREATE TABLE IF NOT EXISTS madrasah_jabatan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nama text NOT NULL UNIQUE CHECK(length(trim(nama)) BETWEEN 2 AND 100),
 jenis_tugas text NOT NULL DEFAULT 'Tambahan' CHECK(jenis_tugas IN ('Pokok','Tambahan')),
 uraian text,
 aktif boolean NOT NULL DEFAULT true,
 dibuat timestamptz NOT NULL DEFAULT now()
);
INSERT INTO madrasah_jabatan(nama,jenis_tugas)
 SELECT nama,CASE WHEN nama='Asatidz' THEN 'Pokok' ELSE 'Tambahan' END
 FROM (VALUES ('Penanggung Jawab'),('Pimpinan Lembaga'),('Kepala Madrasah'),('Sekretaris'),('Bendahara'),('Operator'),('Asatidz'),('Staf')) AS r(nama)
 ON CONFLICT(nama) DO NOTHING;
ALTER TABLE madrasah_organisasi DROP CONSTRAINT IF EXISTS madrasah_organisasi_jabatan_check;
ALTER TABLE madrasah_organisasi ADD CONSTRAINT madrasah_organisasi_jabatan_fk
 FOREIGN KEY(jabatan) REFERENCES madrasah_jabatan(nama) ON UPDATE RESTRICT ON DELETE RESTRICT;
ALTER TABLE madrasah_organisasi ADD COLUMN IF NOT EXISTS nomor_sk text;
ALTER TABLE madrasah_organisasi ADD COLUMN IF NOT EXISTS uraian_tugas text;
ALTER TABLE madrasah_organisasi ADD COLUMN IF NOT EXISTS jenis_tugas text;
ALTER TABLE madrasah_organisasi ADD CONSTRAINT madrasah_organisasi_jenis_tugas_check
 CHECK(jenis_tugas IS NULL OR jenis_tugas IN ('Pokok','Tambahan'));
CREATE TABLE IF NOT EXISTS master_organisasi_riwayat (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 entitas text NOT NULL CHECK(entitas IN ('jabatan','penugasan')),
 record_id uuid NOT NULL,
 aksi text NOT NULL,
 sebelum jsonb,
 sesudah jsonb,
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS master_organisasi_riwayat_record_idx ON master_organisasi_riwayat(entitas,record_id,id DESC);
CREATE OR REPLACE FUNCTION master_organisasi_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO master_organisasi_riwayat(entitas,record_id,aksi,sesudah)
  VALUES(TG_ARGV[0],NEW.id,'INSERT',to_jsonb(NEW)); RETURN NEW;
 END IF;
 IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
  INSERT INTO master_organisasi_riwayat(entitas,record_id,aksi,sebelum,sesudah)
  VALUES(TG_ARGV[0],NEW.id,'UPDATE',to_jsonb(OLD),to_jsonb(NEW));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS master_jabatan_audit ON madrasah_jabatan;
CREATE TRIGGER master_jabatan_audit AFTER INSERT OR UPDATE ON madrasah_jabatan
 FOR EACH ROW EXECUTE FUNCTION master_organisasi_audit('jabatan');
DROP TRIGGER IF EXISTS master_penugasan_audit ON madrasah_organisasi;
CREATE TRIGGER master_penugasan_audit AFTER INSERT OR UPDATE ON madrasah_organisasi
 FOR EACH ROW EXECUTE FUNCTION master_organisasi_audit('penugasan');
INSERT INTO master_organisasi_riwayat(entitas,record_id,aksi,sesudah)
 SELECT 'jabatan',j.id,'BASELINE',to_jsonb(j) FROM madrasah_jabatan j
 WHERE NOT EXISTS(SELECT 1 FROM master_organisasi_riwayat h WHERE h.entitas='jabatan' AND h.record_id=j.id);
INSERT INTO master_organisasi_riwayat(entitas,record_id,aksi,sesudah)
 SELECT 'penugasan',o.id,'BASELINE',to_jsonb(o) FROM madrasah_organisasi o
 WHERE NOT EXISTS(SELECT 1 FROM master_organisasi_riwayat h WHERE h.entitas='penugasan' AND h.record_id=o.id);
