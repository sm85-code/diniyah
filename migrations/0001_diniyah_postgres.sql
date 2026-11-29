-- Dedicated PostgreSQL 18 schema for Diniyah. Does not import any other application's records.
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','bendahara_khataman','bendahara_non_khataman')),
  created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at bigint NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  ip text NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_user ON login_attempts(username, created_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip, created_at);
CREATE TABLE IF NOT EXISTS santri (
  id text PRIMARY KEY,
  nama text NOT NULL,
  jenis_kelamin text CHECK (jenis_kelamin IS NULL OR jenis_kelamin IN ('L','P')),
  tingkat text CHECK (tingkat IS NULL OR tingkat IN ('Juz ''Amma','Bin-Nazhri')),
  urutan integer NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_santri_nama ON santri(nama);
CREATE INDEX IF NOT EXISTS idx_santri_urutan ON santri(urutan);
CREATE TABLE IF NOT EXISTS cicilan (
  id text PRIMARY KEY,
  santri_id text NOT NULL REFERENCES santri(id) ON DELETE CASCADE,
  tanggal text NOT NULL,
  jumlah integer NOT NULL CHECK(jumlah > 0),
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cicilan_santri ON cicilan(santri_id,tanggal);
CREATE TABLE IF NOT EXISTS non_khataman_santri (
  id text PRIMARY KEY,
  urutan integer NOT NULL UNIQUE,
  nama text,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_non_khataman_nama ON non_khataman_santri(nama);
CREATE TABLE IF NOT EXISTS non_khataman_cicilan (
  id text PRIMARY KEY,
  santri_id text NOT NULL REFERENCES non_khataman_santri(id) ON DELETE CASCADE,
  tanggal text NOT NULL,
  jumlah integer NOT NULL CHECK(jumlah > 0),
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_non_khataman_cicilan_santri ON non_khataman_cicilan(santri_id,tanggal);
-- Exactly 50 initial empty slots; no identities or transactions imported.
INSERT INTO non_khataman_santri(id,urutan,nama,created_at)
SELECT 'non-slot-' || lpad(n::text,2,'0'),n,NULL,extract(epoch from now())::bigint
FROM generate_series(1,50) AS n
ON CONFLICT (urutan) DO NOTHING;
