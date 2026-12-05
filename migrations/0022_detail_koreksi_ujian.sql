-- Detail koreksi internal, terikat pada jadwal dan peserta resmi; bukan sumber rumus rapor.
CREATE TABLE IF NOT EXISTS ujian_detail_koreksi (
 jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
 peserta_id uuid NOT NULL REFERENCES ujian_peserta(id) ON DELETE RESTRICT,
 pg_benar integer CHECK(pg_benar BETWEEN 0 AND 10000),
 pg_salah integer CHECK(pg_salah BETWEEN 0 AND 10000),
 pg_kosong integer CHECK(pg_kosong BETWEEN 0 AND 10000),
 esai numeric(5,2) CHECK(esai BETWEEN 0 AND 100),
 catatan varchar(400) NOT NULL DEFAULT '',
 actor_id text REFERENCES users(id) ON DELETE SET NULL,
 diubah timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(jadwal_id,peserta_id)
);
