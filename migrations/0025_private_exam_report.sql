CREATE TABLE IF NOT EXISTS ujian_laporan_koreksi (
 jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
 peserta_id uuid NOT NULL REFERENCES ujian_peserta(id) ON DELETE RESTRICT,
 revisi integer NOT NULL CHECK(revisi>0),
 detail jsonb NOT NULL CHECK(jsonb_typeof(detail)='object'),
 dibuat timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(jadwal_id,peserta_id,revisi)
);
