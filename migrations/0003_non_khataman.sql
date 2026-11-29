-- Non-Khataman is isolated from existing Khataman records and payments.
-- Keep exactly 50 initial numbered empty slots without inventing santri.
CREATE TABLE non_khataman_santri (
  id TEXT PRIMARY KEY,
  urutan INTEGER NOT NULL UNIQUE,
  nama TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_non_khataman_nama ON non_khataman_santri(nama);

CREATE TABLE non_khataman_cicilan (
  id TEXT PRIMARY KEY,
  santri_id TEXT NOT NULL REFERENCES non_khataman_santri(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_non_khataman_cicilan_santri ON non_khataman_cicilan(santri_id, tanggal);

WITH RECURSIVE slots(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM slots WHERE n < 50
)
INSERT INTO non_khataman_santri(id, urutan, nama, created_at)
SELECT printf('non-slot-%02d', n), n, NULL, 1764435600
FROM slots;
