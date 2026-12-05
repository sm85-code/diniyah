CREATE TABLE IF NOT EXISTS ujian_riwayat_publikasi (
 jadwal_id uuid NOT NULL REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
 revisi integer NOT NULL CHECK(revisi>0),
 status text NOT NULL CHECK(status IN ('Terverifikasi','Dipublikasikan','Ditarik')),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='array'),
 actor_id text REFERENCES users(id) ON DELETE SET NULL,
 alasan text NOT NULL,
 diubah timestamptz NOT NULL,
 PRIMARY KEY(jadwal_id,revisi)
);
INSERT INTO ujian_riwayat_publikasi(jadwal_id,revisi,status,snapshot,actor_id,alasan,diubah)
 SELECT jadwal_id,revisi,status,snapshot,actor_id,alasan,diubah FROM ujian_publikasi
 ON CONFLICT DO NOTHING;
