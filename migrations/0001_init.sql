CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'bendahara_khataman', 'bendahara_non_khataman')),
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_login_attempts_user ON login_attempts(username, created_at);
CREATE INDEX idx_login_attempts_ip ON login_attempts(ip, created_at);

CREATE TABLE santri (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  tingkat TEXT NOT NULL CHECK (tingkat IN ('Juz ''Amma', 'Bin-Nazhri')),
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_santri_nama ON santri(nama);

CREATE TABLE cicilan (
  id TEXT PRIMARY KEY,
  santri_id TEXT NOT NULL REFERENCES santri(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_cicilan_santri ON cicilan(santri_id, tanggal);
