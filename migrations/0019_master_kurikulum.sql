-- Master 9: additive curriculum learning objectives and append-only revision journal.
-- Existing curricula and allocations are preserved without invented values.
ALTER TABLE kurikulum_mapel ADD COLUMN IF NOT EXISTS capaian_pembelajaran text;
ALTER TABLE kurikulum_mapel
  ADD CONSTRAINT kurikulum_mapel_capaian_length CHECK
  (capaian_pembelajaran IS NULL OR char_length(capaian_pembelajaran)<=3000);
CREATE TABLE IF NOT EXISTS kurikulum_riwayat (
  id bigserial PRIMARY KEY,
  kurikulum_id uuid NOT NULL REFERENCES kurikulum(id) ON DELETE RESTRICT,
  sumber varchar(32) NOT NULL,
  aksi varchar(20) NOT NULL,
  sebelum jsonb,
  sesudah jsonb,
  dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kurikulum_riwayat_per_kurikulum ON kurikulum_riwayat(kurikulum_id,id DESC);
-- Capture the baseline (including existing allocations) BEFORE installing write triggers.
INSERT INTO kurikulum_riwayat(kurikulum_id,sumber,aksi,sesudah)
SELECT k.id,'kurikulum','BASELINE',jsonb_build_object(
 'kurikulum',to_jsonb(k),
 'alokasi',COALESCE((SELECT jsonb_agg(to_jsonb(km) ORDER BY km.id) FROM kurikulum_mapel km WHERE km.kurikulum_id=k.id),'[]'::jsonb)
)
FROM kurikulum k
WHERE NOT EXISTS(SELECT 1 FROM kurikulum_riwayat r WHERE r.kurikulum_id=k.id AND r.aksi='BASELINE');
CREATE OR REPLACE FUNCTION catat_perubahan_kurikulum_master9() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE id_kurikulum uuid;
BEGIN
  IF TG_TABLE_NAME='kurikulum' THEN
    IF TG_OP='UPDATE' AND OLD IS NOT DISTINCT FROM NEW THEN RETURN NEW; END IF;
    id_kurikulum:=NEW.id;
  ELSE
    IF TG_OP='UPDATE' AND OLD IS NOT DISTINCT FROM NEW THEN RETURN NEW; END IF;
    IF TG_OP='UPDATE' AND OLD.kurikulum_id<>NEW.kurikulum_id THEN
      RAISE EXCEPTION 'Alokasi tidak dapat dipindah ke kurikulum lain; buat alokasi baru';
    END IF;
    IF TG_OP='DELETE' THEN id_kurikulum:=OLD.kurikulum_id;
    ELSE id_kurikulum:=NEW.kurikulum_id; END IF;
  END IF;
  INSERT INTO kurikulum_riwayat(kurikulum_id,sumber,aksi,sebelum,sesudah)
  VALUES(id_kurikulum,TG_TABLE_NAME,TG_OP,
    CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END);
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DROP TRIGGER IF EXISTS kurikulum_catat_master9 ON kurikulum;
CREATE TRIGGER kurikulum_catat_master9 AFTER INSERT OR UPDATE ON kurikulum
FOR EACH ROW EXECUTE FUNCTION catat_perubahan_kurikulum_master9();
DROP TRIGGER IF EXISTS kurikulum_mapel_catat_master9 ON kurikulum_mapel;
CREATE TRIGGER kurikulum_mapel_catat_master9 AFTER INSERT OR UPDATE OR DELETE ON kurikulum_mapel
FOR EACH ROW EXECUTE FUNCTION catat_perubahan_kurikulum_master9();
