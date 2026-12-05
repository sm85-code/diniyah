-- Additive: never changes existing marks or report approvals.
CREATE TABLE IF NOT EXISTS ujian_publikasi (
 jadwal_id uuid PRIMARY KEY REFERENCES ujian_jadwal(id) ON DELETE RESTRICT,
 revisi integer NOT NULL DEFAULT 1 CHECK(revisi > 0),
 status text NOT NULL CHECK(status IN ('Terverifikasi','Dipublikasikan','Ditarik')),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='array'),
 actor_id text REFERENCES users(id) ON DELETE SET NULL,
 alasan text NOT NULL DEFAULT '',
 diubah timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ujian_akses_hasil (
 peserta_id uuid PRIMARY KEY REFERENCES ujian_peserta(id) ON DELETE RESTRICT,
 kode_hash text NOT NULL UNIQUE CHECK(kode_hash ~ '^[0-9a-f]{64}$'),
 dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ujian_akses_limit (
 bucket text PRIMARY KEY,
 hits integer NOT NULL CHECK(hits > 0),
 expires_at timestamptz NOT NULL
);
